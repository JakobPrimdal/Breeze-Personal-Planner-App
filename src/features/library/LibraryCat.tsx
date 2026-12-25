import { useEffect, useRef } from "react";

type Pose = "walk" | "hop" | "sleep";
type Facing = "left" | "right";

interface Route {
  y: number;
  x1: number;
  x2: number;
}

const WALK_SPEED = 72; // px per second

// Build horizontal paths: top of the bookshelf, each shelf plank, and the floor below
function measureRoutes(cat: HTMLElement, stage: HTMLElement): Route[] {
  const sr = stage.getBoundingClientRect();
  const cw = cat.offsetWidth || 76;
  const ch = cat.offsetHeight || 61;
  const routes: Route[] = [];

  const add = (top: number, left: number, right: number, inset: number, footOffset: number) => {
    const x1 = Math.max(4, left - sr.left + inset);
    const x2 = Math.max(x1, right - sr.left - cw - inset);
    routes.push({ y: top - sr.top - ch + footOffset, x1, x2 });
  };

  const bookshelf = stage.querySelector<HTMLElement>(".bookshelf");
  if (bookshelf) {
    const r = bookshelf.getBoundingClientRect();
    add(r.top, r.left, r.right, 12, 0);
  }

  stage.querySelectorAll<HTMLElement>(".shelf-plank").forEach((plank) => {
    const r = plank.getBoundingClientRect();
    add(r.top, r.left, r.right, 10, 2);
  });

  // Floor below the bookshelf (uses the stage's bottom padding)
  const floorY = sr.height - ch - 4;
  const lowest = routes.length ? routes[routes.length - 1].y : -Infinity;
  if (sr.height > 0 && floorY > lowest + 20) {
    routes.push({ y: floorY, x1: 14, x2: Math.max(14, sr.width - cw - 14) });
  }

  if (!routes.length) {
    routes.push({ y: 0, x1: 4, x2: Math.max(4, sr.width - cw - 4) });
  }
  return routes;
}

export default function LibraryCat() {
  const catRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const catEl = catRef.current;
    const stage = catEl?.parentElement;
    if (!catEl || !stage) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let routes: Route[] = [];
    let routeIndex = 0;
    let routeDir: 1 | -1 = 1;
    let pose: Pose = "sleep";
    let facing: Facing = "right";
    let x = 0, y = 0;
    let fromX = 0, fromY = 0, toX = 0, toY = 0;
    let start = 0;
    let duration = 0;
    let raf = 0;
    let resizeTimer = 0;
    let cancelled = false;

    const setPose = (next: Pose, face: Facing = facing) => {
      pose = next;
      facing = face;
      catEl.dataset.pose = next;
      catEl.dataset.facing = face;
    };
    const render = (px: number, py: number) => {
      catEl.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    };

    const beginWalk = (route: Route, now: number, dir: 1 | -1) => {
      const targetX = dir === 1 ? route.x2 : route.x1;
      fromX = x; fromY = y; toX = targetX; toY = route.y;
      start = now;
      const dist = Math.abs(toX - fromX);
      duration = dist < 2 ? 0 : Math.max(1500, (dist / WALK_SPEED) * 1000);
      setPose("walk", dir === 1 ? "right" : "left");
    };

    const beginNap = (now: number) => {
      x = toX; y = routes[routeIndex].y;
      render(x, y);
      toX = x;
      start = now;
      duration = 1400 + Math.random() * 1700;
      setPose("sleep");
    };

    const beginHop = (now: number) => {
      if (!routes.length) return;
      let next = routeIndex + routeDir;
      if (next < 0 || next >= routes.length) {
        routeDir = routeDir === 1 ? -1 : 1;
        next = routeIndex + routeDir;
      }
      routeIndex = Math.max(0, Math.min(routes.length - 1, next));
      const target = routes[routeIndex];
      const mid = (target.x1 + target.x2) / 2;
      const landX = x <= mid ? target.x1 : target.x2;
      const dir: 1 | -1 = landX === target.x1 ? 1 : -1;
      fromX = x; fromY = y; toX = landX; toY = target.y;
      start = now;
      const dist = Math.hypot(toX - fromX, toY - fromY);
      duration = Math.min(1500, Math.max(700, (dist / 240) * 1000));
      setPose("hop", dir === 1 ? "right" : "left");
    };

    const reset = (now: number) => {
      routes = measureRoutes(catEl, stage);
      routeIndex = 0;
      routeDir = 1;
      const first = routes[0];
      x = first.x1; y = first.y;
      fromX = x; fromY = y; toX = x; toY = y;
      render(x, y);
      start = now;
      duration = 1300;
      setPose("sleep", "right");
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (pose === "sleep") {
        if (now - start >= duration) beginHop(now);
      } else if (pose === "hop") {
        const t = Math.min(1, (now - start) / Math.max(1, duration));
        const s = t * t * (3 - 2 * t);
        x = fromX + (toX - fromX) * s;
        const baseY = fromY + (toY - fromY) * s;
        const lift = Math.sin(Math.PI * t) *
          Math.min(80, 26 + Math.abs(toY - fromY) * 0.22 + Math.abs(toX - fromX) * 0.05);
        y = baseY - lift;
        render(x, y);
        if (t >= 1) {
          x = toX; y = toY;
          render(x, y);
          beginWalk(routes[routeIndex], now, facing === "right" ? 1 : -1);
        }
      } else {
        const t = Math.min(1, (now - start) / Math.max(1, duration));
        x = fromX + (toX - fromX) * t;
        y = toY;
        render(x, y);
        if (t >= 1) {
          x = toX; y = toY;
          beginNap(now);
        }
      }
      raf = requestAnimationFrame(tick);
    };

    reset(performance.now());
    if (!reduced) raf = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      if (reduced) {
        reset(performance.now());
        return;
      }
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => reset(performance.now()), 150);
    });
    ro.observe(stage);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="library-cat" ref={catRef} data-pose="sleep" data-facing="right" aria-hidden="true">
      <div className="cat-sprite">
        <svg viewBox="0 0 80 64" focusable="false">
          <g className="cat-tail">
            <path d="M18 49 C6 48 2 37 11 31 C15 28 19 31 18 36"
              fill="none" stroke="#e88b3a" strokeWidth="7" strokeLinecap="round" />
          </g>

          <g className="cat-leg leg-b1"><rect x="21" y="45" width="7" height="16" rx="3.5" fill="#d9762b" /></g>
          <g className="cat-leg leg-f2"><rect x="56" y="46" width="6.5" height="15" rx="3.2" fill="#e88b3a" /></g>
          <g className="cat-leg leg-b2"><rect x="29" y="45" width="7" height="16" rx="3.5" fill="#e88b3a" /></g>
          <g className="cat-leg leg-f1"><rect x="48" y="46" width="6.5" height="15" rx="3.2" fill="#d9762b" /></g>

          <ellipse cx="38" cy="42" rx="24" ry="14" fill="#ef9645" />
          <ellipse cx="38" cy="49" rx="13" ry="5" fill="#f8cba8" opacity=".6" />
          <path d="M29 32 q-3 5 -1 10 M37 31 q-3 5 -1 11 M45 32 q-3 5 -1 10"
            fill="none" stroke="#c96a24" strokeWidth="2.4" strokeLinecap="round" />

          <g className="cat-head">
            <path d="M53 18 L64 8 L68 24 Z" fill="#ef9645" />
            <path d="M33 24 L36 8 L46 18 Z" fill="#ef9645" />
            <ellipse cx="51" cy="27" rx="18" ry="15" fill="#f2a154" />
            <path d="M57 17.5 L63 12 L65 20 Z" fill="#f8c1a2" />
            <path d="M36 20 L38 12 L43.5 17.5 Z" fill="#f8c1a2" />
            <path d="M44 14 l1 5 M49 12 l0 6 M55 13 l-1 5"
              fill="none" stroke="#c96a24" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="41" cy="33" r="3" fill="#f4a6b0" opacity=".45" />
            <circle cx="63" cy="33" r="3" fill="#f4a6b0" opacity=".45" />
            <path d="M41 27 q4 4 8 0 M57 27 q4 4 8 0"
              fill="none" stroke="#3a232d" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M50 32 h8 l-4 4 Z" fill="#b8526f" />
            <path d="M50 39 q4 3 8 0" fill="none" stroke="#3a232d" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M36 33 l-7 -1 M36 37 l-7 2 M68 33 l7 -1 M68 37 l7 2"
              fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity=".8" />
          </g>
        </svg>
        <span className="cat-zzz"><i>z</i><i>z</i><i>Z</i></span>
      </div>
    </div>
  );
}
