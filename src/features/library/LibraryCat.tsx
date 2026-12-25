import { useEffect, useRef } from "react";

type State = "sleep" | "crouch" | "hop" | "land" | "walk" | "pause";
type Facing = "left" | "right";

interface Route {
  y: number;
  x1: number;
  x2: number;
}

const CAT_W = 108;
const CAT_H = 80;

const LEG_JOINTS = {
  farHind: { hx: 47, hy: 54, kx: 49.5, ky: 69 },
  farFront: { hx: 88, hy: 55, kx: 90, ky: 69 },
  nearHind: { hx: 39, hy: 54, kx: 41.5, ky: 69 },
  nearFront: { hx: 81.5, hy: 55, kx: 83.5, ky: 69 },
} as const;
type LegKey = keyof typeof LEG_JOINTS;
const LEG_KEYS: LegKey[] = ["farHind", "farFront", "nearHind", "nearFront"];

const EAR_NEAR = "109 21";
const EAR_FAR = "95 21";
const SLEEP_EAR_NEAR = "100 62";
const SLEEP_EAR_FAR = "84 60";
const TAIL_BASE = "31 49";
const TAIL_TIP = "9 41";
const HEAD_PIVOT = "90 45";

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Build horizontal paths: top of the bookshelf, each shelf plank, and the floor below
function measureRoutes(cat: HTMLElement, stage: HTMLElement): Route[] {
  const sr = stage.getBoundingClientRect();
  const cw = cat.offsetWidth || CAT_W;
  const ch = cat.offsetHeight || CAT_H;
  const routes: Route[] = [];

  const add = (top: number, left: number, right: number, inset: number) => {
    const x1 = Math.max(4, left - sr.left + inset);
    const x2 = Math.max(x1, right - sr.left - cw - inset);
    routes.push({ y: top - sr.top - ch + 2, x1, x2 });
  };

  const bookshelf = stage.querySelector<HTMLElement>(".bookshelf");
  if (bookshelf) {
    const r = bookshelf.getBoundingClientRect();
    add(r.top, r.left, r.right, 14);
  }

  stage.querySelectorAll<HTMLElement>(".shelf-plank").forEach((plank) => {
    const r = plank.getBoundingClientRect();
    add(r.top, r.left, r.right, 12);
  });

  // Floor below the bookshelf (uses the stage's bottom padding)
  const floorY = sr.height - ch - 6;
  const lowest = routes.length ? routes[routes.length - 1].y : -Infinity;
  if (sr.height > 0 && floorY > lowest + 20) {
    routes.push({ y: floorY, x1: 16, x2: Math.max(16, sr.width - cw - 16) });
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

    const rigEl = catEl.querySelector<SVGGElement>(".cat-rig");
    const shadowEl = catEl.querySelector<SVGEllipseElement>(".cat-shadow");
    const tailBaseEl = catEl.querySelector<SVGGElement>(".tail-base");
    const tailTipEl = catEl.querySelector<SVGGElement>(".tail-tip");
    const headEl = catEl.querySelector<SVGGElement>(".cat-head");
    const earNearEl = catEl.querySelector<SVGGElement>(".ear-near");
    const earFarEl = catEl.querySelector<SVGGElement>(".ear-far");
    const sleepBodyEl = catEl.querySelector<SVGGElement>(".sleep-body");
    const sleepEarNearEl = catEl.querySelector<SVGGElement>(".sleep-ear-near");
    const sleepEarFarEl = catEl.querySelector<SVGGElement>(".sleep-ear-far");
    if (!rigEl || !shadowEl || !tailBaseEl || !tailTipEl || !headEl || !earNearEl ||
      !earFarEl || !sleepBodyEl || !sleepEarNearEl || !sleepEarFarEl) return;

    const legs: Record<LegKey, { hip: SVGGElement; shin: SVGGElement }> = {
      farHind: {
        hip: catEl.querySelector<SVGGElement>(".leg-far-hind")!,
        shin: catEl.querySelector<SVGGElement>(".shin-far-hind")!,
      },
      farFront: {
        hip: catEl.querySelector<SVGGElement>(".leg-far-front")!,
        shin: catEl.querySelector<SVGGElement>(".shin-far-front")!,
      },
      nearHind: {
        hip: catEl.querySelector<SVGGElement>(".leg-near-hind")!,
        shin: catEl.querySelector<SVGGElement>(".shin-near-hind")!,
      },
      nearFront: {
        hip: catEl.querySelector<SVGGElement>(".leg-near-front")!,
        shin: catEl.querySelector<SVGGElement>(".shin-near-front")!,
      },
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let routes: Route[] = [];
    let routeIndex = 0;
    let routeDir: 1 | -1 = 1;
    let walkDir: 1 | -1 = 1;
    let facing: Facing = "right";
    let state: State = "sleep";
    let stateStart = 0;
    let stateDur = 0;
    let pauseAtEnd = true;
    let wakeAfterPause = false;
    let x = 0;
    let y = 0;
    let walkFromX = 0;
    let walkToX = 0;
    let walkPhase = 0;
    let prevWalkX = 0;
    let hopFromX = 0;
    let hopFromY = 0;
    let hopToX = 0;
    let hopToY = 0;
    let hopPeak = 30;
    let nextWalkDir: 1 | -1 = 1;
    let nextBlink = 0;
    let blinkUntil = 0;
    let blinking = false;
    let nextEarTwitch = 0;
    let earTwitchStart = -1000;
    let earTwitchWhich = 0;
    let raf = 0;
    let resizeTimer = 0;
    let cancelled = false;

    const setFacing = (next: Facing) => {
      if (facing === next) return;
      facing = next;
      catEl.dataset.facing = next;
    };

    const setState = (next: State, now: number, dur = 0) => {
      state = next;
      stateStart = now;
      stateDur = dur;
      catEl.dataset.pose = next;
    };

    const routeEnd = (route: Route, dir: 1 | -1) => (dir === 1 ? route.x2 : route.x1);
    const atRouteEnd = () => {
      const route = routes[routeIndex];
      return Math.abs(x - routeEnd(route, walkDir)) < 1.5;
    };

    const enterSleep = (now: number, dur: number) => {
      setState("sleep", now, dur);
    };

    const enterPause = (now: number, dur: number, atEnd: boolean, fromWake = false) => {
      pauseAtEnd = atEnd;
      wakeAfterPause = fromWake;
      setState("pause", now, dur);
    };

    let pendingHopDur = 700;

    const startHop = (now: number) => {
      if (routes.length < 2) {
        walkDir = walkDir === 1 ? -1 : 1;
        startWalk(now, true);
        return;
      }
      let next = routeIndex + routeDir;
      if (next < 0 || next >= routes.length) {
        routeDir = routeDir === 1 ? -1 : 1;
        next = routeIndex + routeDir;
      }
      routeIndex = Math.max(0, Math.min(routes.length - 1, next));
      const target = routes[routeIndex];
      const mid = (target.x1 + target.x2) / 2;
      const landX = x <= mid ? target.x1 : target.x2;
      nextWalkDir = landX === target.x1 ? 1 : -1;
      walkDir = nextWalkDir;
      hopFromX = x;
      hopFromY = y;
      hopToX = landX;
      hopToY = target.y;
      const dx = hopToX - hopFromX;
      const dy = hopToY - hopFromY;
      hopPeak = Math.max(28, -dy * 0.5 + 24);
      const dist = Math.hypot(dx, dy);
      const hopDur = clamp(560 + dist * 1.05, 560, 900);
      if (Math.abs(dx) > 8) setFacing(dx > 0 ? "right" : "left");
      pendingHopDur = hopDur;
      setState("crouch", now, rand(170, 270));
    };

    const startWalk = (now: number, allowMidStop: boolean) => {
      const route = routes[routeIndex];
      const end = routeEnd(route, walkDir);
      const full = Math.abs(end - x);
      let target = end;
      let midStop = false;
      if (allowMidStop && full > 170 && Math.random() < 0.3) {
        target = x + (end - x) * rand(0.35, 0.72);
        midStop = true;
      }
      const dist = Math.abs(target - x);
      if (dist < 1.5) {
        enterPause(now, rand(700, 1200), true);
        return;
      }
      walkFromX = x;
      walkToX = target;
      walkPhase = 0;
      prevWalkX = x;
      const speed = rand(46, 62);
      const dur = Math.max(280, (dist / speed) * 1000);
      pauseAtEnd = !midStop;
      setFacing(target >= x ? "right" : "left");
      setState("walk", now, dur);
    };

    const decideAfterPause = (now: number) => {
      const fromWake = wakeAfterPause;
      wakeAfterPause = false;

      if (!pauseAtEnd) {
        if (!fromWake && Math.random() < 0.1) walkDir = walkDir === 1 ? -1 : 1;
        startWalk(now, false);
        return;
      }

      if (fromWake) {
        if (Math.random() < 0.6) startHop(now);
        else {
          walkDir = walkDir === 1 ? -1 : 1;
          startWalk(now, true);
        }
        return;
      }

      const r = Math.random();
      if (r < 0.14) {
        enterSleep(now, rand(3800, 7800));
        return;
      }
      if (r < 0.24) {
        enterPause(now, rand(900, 1800), true);
        return;
      }
      if (r < 0.44) {
        walkDir = walkDir === 1 ? -1 : 1;
        startWalk(now, true);
        return;
      }
      startHop(now);
    };

    const renderPosition = () => {
      catEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    };

    const reset = (now: number) => {
      routes = measureRoutes(catEl, stage);
      routeIndex = 0;
      routeDir = 1;
      walkDir = 1;
      const first = routes[0];
      x = first.x1;
      y = first.y;
      renderPosition();
      setFacing("right");
      blinking = false;
      catEl.dataset.blink = "false";
      nextBlink = now + rand(1800, 3500);
      nextEarTwitch = now + rand(1200, 3200);
      pauseAtEnd = false;
      wakeAfterPause = false;
      enterSleep(now, rand(1500, 2600));
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const t = now - stateStart;
      const tSec = now / 1000;
      const u = stateDur > 0 ? clamp(t / stateDur, 0, 1) : 1;

      // Blinking (not while asleep)
      if (now >= nextBlink && state !== "sleep") {
        blinkUntil = now + (state === "pause" ? rand(160, 230) : 120);
        nextBlink = now + rand(2400, 6200);
      }
      const shouldBlink = state !== "sleep" && now < blinkUntil;
      if (shouldBlink !== blinking) {
        blinking = shouldBlink;
        catEl.dataset.blink = blinking ? "true" : "false";
      }

      // Ear flicks
      if (now >= nextEarTwitch) {
        earTwitchStart = now;
        earTwitchWhich = Math.random() < 0.5 ? 0 : 1;
        nextEarTwitch = now + rand(1600, 4400);
      }
      const twitchT = (now - earTwitchStart) / 240;
      let earNear = 0;
      let earFar = 0;
      if (twitchT >= 0 && twitchT < 1) {
        const ang = Math.sin(twitchT * Math.PI) * 9 * (earTwitchWhich ? 1 : -1);
        if (earTwitchWhich) earNear += ang;
        else earFar += ang;
      }

      // Defaults (idle / pause)
      let lift = 0;
      let sx = 1;
      let sy = 1;
      let rot = 0;
      let headDeg = Math.sin(tSec * 0.8) * 4 + Math.sin(tSec * 2.1 + 1.7) * 1.1;
      let headShift = Math.sin(tSec * 0.55) * 1.4;
      let tailDeg = Math.sin(tSec * 1.7) * 5 + Math.sin(tSec * 0.8 + 1.2) * 3;
      let tipDeg = Math.sin(tSec * 1.7 - 0.6) * 8 + Math.sin(tSec * 0.8 + 0.4) * 4;
      let shadowOpacity = 0.2;
      let shadowScale = 1;
      const la: Record<LegKey, number> = { farHind: 0, farFront: 0, nearHind: 0, nearFront: 0 };
      const ls: Record<LegKey, number> = { farHind: 0, farFront: 0, nearHind: 0, nearFront: 0 };
      let sleepBreath = 0;

      if (state === "sleep") {
        // Sleeping sprite breathing (anchored to the ground line)
        sleepBreath = Math.sin(tSec * 1.75);
        if (t >= stateDur) {
          enterPause(now, rand(750, 1350), pauseAtEnd, true);
        }
      } else if (state === "walk") {
        const eased = u * u * (3 - 2 * u);
        x = walkFromX + (walkToX - walkFromX) * eased;
        y = routes[routeIndex].y;
        walkPhase += Math.abs(x - prevWalkX) * ((Math.PI * 2) / 44);
        prevWalkX = x;

        const amp = Math.min(1, Math.sin(u * Math.PI) * 2.2);
        const ph = walkPhase;
        const swing = 20 * amp;
        la.farHind = Math.sin(ph) * swing;
        la.farFront = Math.sin(ph + Math.PI * 0.5) * swing;
        la.nearHind = Math.sin(ph + Math.PI) * swing;
        la.nearFront = Math.sin(ph + Math.PI * 1.5) * swing;
        ls.farHind = (3 + Math.max(0, -Math.cos(ph)) * 24) * amp;
        ls.farFront = (3 + Math.max(0, -Math.cos(ph + Math.PI * 0.5)) * 16) * amp;
        ls.nearHind = (3 + Math.max(0, -Math.cos(ph + Math.PI)) * 24) * amp;
        ls.nearFront = (3 + Math.max(0, -Math.cos(ph + Math.PI * 1.5)) * 16) * amp;

        lift = Math.abs(Math.sin(ph)) * 1.1 * amp;
        rot = Math.sin(ph * 2 + 0.4) * 0.7 * amp;
        headDeg = Math.sin(ph * 2 + 0.8) * 1.5 * amp;
        headShift = 0;
        tailDeg += Math.sin(ph + 0.8) * 5 * amp;
        tipDeg += Math.sin(ph - 0.6) * 7 * amp;

        if (u >= 1) {
          x = walkToX;
          enterPause(now, pauseAtEnd ? rand(1100, 2500) : rand(650, 1200), pauseAtEnd);
        }
      } else if (state === "crouch") {
        const e = u * u * (3 - 2 * u);
        sy = 1 - 0.13 * e;
        sx = 1 + 0.065 * e;
        rot = 2.5 * e;
        headDeg = 6 * e;
        headShift = 1.5 * e;
        tailDeg -= 15 * e;
        tipDeg -= 6 * e;
        earNear -= 8 * e;
        earFar -= 8 * e;
        ls.nearHind = 16 * e;
        ls.farHind = 16 * e;
        ls.nearFront = 14 * e;
        ls.farFront = 14 * e;
        if (u >= 1) setState("hop", now, pendingHopDur);
      } else if (state === "hop") {
        const dx = hopToX - hopFromX;
        const dy = hopToY - hopFromY;
        x = hopFromX + dx * u;
        y = hopFromY + dy * u;
        const arc = 4 * u * (1 - u);
        lift = hopPeak * arc;
        const ds = hopPeak * 4 * (1 - 2 * u);
        rot = clamp(-ds * 0.06, -12, 10);

        la.nearFront = -28 - 8 * u;
        la.farFront = -32 - 8 * u;
        la.nearHind = 24;
        la.farHind = 28;
        ls.nearFront = 4;
        ls.farFront = 4;
        ls.nearHind = 10;
        ls.farHind = 12;
        headDeg = -rot * 0.5 + 1;
        headShift = 1;
        tailDeg = -16 - Math.min(12, hopPeak * 0.06) + Math.sin(tSec * 18) * 2.5;
        tipDeg = -6 + Math.sin(tSec * 18 - 0.7) * 5;
        earNear -= 10;
        earFar -= 10;
        shadowOpacity = 0.2 * (1 - Math.min(0.65, lift / 150));
        shadowScale = 1 + Math.min(0.3, lift / 300);

        if (u >= 1) {
          x = hopToX;
          y = hopToY;
          setState("land", now, 300);
        }
      } else if (state === "land") {
        const q = Math.exp(-u * 4.5) * Math.cos(u * 13);
        sy = 1 - 0.13 * q;
        sx = 1 + 0.085 * q;
        rot = 3 * q;
        headDeg = 5 * q;
        headShift = 0;
        const bend = Math.max(0, q);
        ls.nearHind = 12 * bend;
        ls.farHind = 12 * bend;
        ls.nearFront = 10 * bend;
        ls.farFront = 10 * bend;
        tailDeg += Math.sin(u * Math.PI) * 6;
        if (u >= 1) {
          enterPause(now, rand(650, 1400), atRouteEnd());
        }
      } else {
        // pause: standing, looking around, tail swishing, gentle breathing
        sy = 1 + Math.sin(tSec * 1.9) * 0.008;
        sx = 1 - Math.sin(tSec * 1.9) * 0.004;
        if (u >= 1) decideAfterPause(now);
      }

      renderPosition();

      // Apply rig transform: lift, pitch around body centre, squash anchored to the ground
      rigEl.setAttribute(
        "transform",
        `translate(0 ${(-lift).toFixed(2)}) translate(62 90) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) ` +
        `translate(-62 -90) translate(62 62) rotate(${rot.toFixed(2)}) translate(-62 -62)`,
      );

      tailBaseEl.setAttribute("transform", `rotate(${tailDeg.toFixed(2)} ${TAIL_BASE})`);
      tailTipEl.setAttribute("transform", `rotate(${tipDeg.toFixed(2)} ${TAIL_TIP})`);
      headEl.setAttribute("transform", `translate(${headShift.toFixed(2)} 0) rotate(${headDeg.toFixed(2)} ${HEAD_PIVOT})`);
      earNearEl.setAttribute("transform", `rotate(${earNear.toFixed(2)} ${EAR_NEAR})`);
      earFarEl.setAttribute("transform", `rotate(${earFar.toFixed(2)} ${EAR_FAR})`);

      for (const key of LEG_KEYS) {
        const j = LEG_JOINTS[key];
        legs[key].hip.setAttribute("transform", `rotate(${la[key].toFixed(2)} ${j.hx} ${j.hy})`);
        legs[key].shin.setAttribute("transform", `rotate(${ls[key].toFixed(2)} ${j.kx} ${j.ky})`);
      }

      shadowEl.setAttribute("opacity", shadowOpacity.toFixed(3));
      shadowEl.setAttribute(
        "transform",
        `translate(64 89.5) scale(${shadowScale.toFixed(3)} 1) translate(-64 -89.5)`,
      );

      // Sleeping sprite: breathing and ear flicks
      const breath = sleepBreath;
      sleepBodyEl.setAttribute(
        "transform",
        `translate(0 89) scale(${(1 + breath * 0.004).toFixed(4)} ${(1 + breath * 0.028).toFixed(4)}) translate(0 -89)`,
      );
      sleepEarNearEl.setAttribute("transform", `rotate(${earNear.toFixed(2)} ${SLEEP_EAR_NEAR})`);
      sleepEarFarEl.setAttribute("transform", `rotate(${earFar.toFixed(2)} ${SLEEP_EAR_FAR})`);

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
    <div className="library-cat" ref={catRef} data-pose="sleep" data-facing="right" data-blink="false" aria-hidden="true">
      <div className="cat-sprite">
        <svg className="cat-svg" viewBox="0 0 124 92" focusable="false">
          <defs>
            <linearGradient id="lcat-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f0a052" />
              <stop offset="0.55" stopColor="#e58a3a" />
              <stop offset="1" stopColor="#d0722b" />
            </linearGradient>
            <linearGradient id="lcat-head" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f2a65c" />
              <stop offset="1" stopColor="#e2893a" />
            </linearGradient>
          </defs>

          <ellipse className="cat-shadow" cx="64" cy="89.5" rx="39" ry="3.8" fill="#2a1608" opacity="0.2" />

          <g className="cat-rig">
            {/* Tail */}
            <g className="tail-base">
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#e58a3a" strokeWidth="8" strokeLinecap="round" />
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#bf5f1c" strokeWidth="8" strokeDasharray="3.5 9" />
              <g className="tail-tip">
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#e58a3a" strokeWidth="7" strokeLinecap="round" />
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#bf5f1c" strokeWidth="7" strokeDasharray="3.5 8" />
              </g>
            </g>

            {/* Far-side legs (behind the body) */}
            <g className="leg-far-hind">
              <path d="M40 52 C 37 59, 39 66, 44 71 L 53 69 C 55 63, 55 57, 52 52 Z" fill="#cf7a32" />
              <g className="shin-far-hind">
                <path d="M45 68 C 43.5 75, 44 82, 45 87.5 L 51.5 87.5 C 51 81, 52 75, 54 67 Z" fill="#cf7a32" />
                <ellipse cx="49.5" cy="88.2" rx="5" ry="2.7" fill="#e8c193" />
              </g>
            </g>
            <g className="leg-far-front">
              <path d="M84 53 C 82 59, 83 66, 86 71 L 93.5 70 C 95 64, 95 58, 92.5 53 Z" fill="#cf7a32" />
              <g className="shin-far-front">
                <path d="M87 68 C 86 75, 86 82, 87 87.5 L 93 87.5 C 92.5 81, 93.3 75, 94 68 Z" fill="#cf7a32" />
                <ellipse cx="90" cy="88.2" rx="5" ry="2.7" fill="#e8c193" />
              </g>
            </g>

            {/* Body */}
            <g className="cat-body">
              <path d="M28 50 C 29 42, 41 37, 57 37.5 C 73 38, 87 41, 94 47 C 99 51.5, 98 58, 91 62 C 78 67.5, 52 67, 36 62 C 28 59, 25 55, 28 50 Z" fill="url(#lcat-body)" />
              <path d="M42 63 C 56 67, 74 66.5, 88 62.5 C 82 67, 60 69, 43 66 Z" fill="#f8d7ad" opacity="0.8" />
              <path d="M46 38.5 C 44 43, 44.5 48, 46.5 52 M57 37.5 C 54.5 42, 55 47, 57.5 52 M69 38.8 C 66.5 43, 66.5 48, 69 53 M81 41 C 78.5 45, 78.5 50, 80.5 54.5" fill="none" stroke="#bf5f1c" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
              <path d="M84 46 C 88 50.5, 86.5 58, 80.5 61.5 M33 53 C 28.5 57.5, 30.5 62, 35.5 63.5" fill="none" stroke="#a8501a" strokeWidth="1.4" strokeLinecap="round" opacity="0.28" />
            </g>

            {/* Near-side legs */}
            <g className="leg-near-hind">
              <path d="M31 51 C 27 58, 29 66, 35 71.5 L 45 69.5 C 48 63, 48 57, 45 51.5 Z" fill="#e58a3a" />
              <g className="shin-near-hind">
                <path d="M36.5 68.5 C 35 75, 35.5 82, 36.5 87.5 L 44 87.5 C 43.5 81, 44.5 75, 46 68 Z" fill="#e58a3a" />
                <path d="M39.8 70 C 38.8 75, 38.8 80, 39.3 84" fill="none" stroke="#bf5f1c" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
                <ellipse cx="41.5" cy="88.2" rx="5.4" ry="2.8" fill="#f7d0a1" />
                <path d="M39.5 88.6 l0 -1.6 M42.3 88.8 l0 -1.8" fill="none" stroke="#d8a878" strokeWidth="0.9" strokeLinecap="round" />
              </g>
            </g>
            <g className="leg-near-front">
              <path d="M77.5 52 C 75.5 58, 76.5 66, 79.5 71 L 86.5 70 C 88 64, 88 58, 85.5 52.5 Z" fill="#e58a3a" />
              <g className="shin-near-front">
                <path d="M80 68.5 C 79 75, 79 82, 80 87.5 L 86.5 87.5 C 86 81, 86.8 75, 87.5 68 Z" fill="#e58a3a" />
                <path d="M82 70.5 C 81.5 75, 81.5 79, 82 82" fill="none" stroke="#bf5f1c" strokeWidth="1.3" strokeLinecap="round" opacity="0.45" />
                <ellipse cx="83.5" cy="88.2" rx="5.2" ry="2.8" fill="#f7d0a1" />
                <path d="M81.8 88.6 l0 -1.5 M84.5 88.8 l0 -1.7" fill="none" stroke="#d8a878" strokeWidth="0.9" strokeLinecap="round" />
              </g>
            </g>

            {/* Head */}
            <g className="cat-head">
              <g className="ear-far">
                <path d="M89.5 24 L 88.5 9 L 101 18 Z" fill="#d4782d" />
                <path d="M92 20 L 91.5 12.5 L 98 17.5 Z" fill="#eaa3a3" />
              </g>
              <g className="ear-near">
                <path d="M103 19 L 112 6 L 115.5 24 Z" fill="#e58a3a" />
                <path d="M106.5 18 L 111.5 10.5 L 113.5 20.5 Z" fill="#f2b3b2" />
              </g>
              <ellipse cx="99.5" cy="30.5" rx="15" ry="13" fill="url(#lcat-head)" />
              <path d="M96 19 C 95.5 21.5 95.3 23.5 95.7 25.5 M101.3 17.3 C 101.1 20 101.3 22.5 101.9 24.5 M106.5 18.8 C 106.8 21 107.5 23 108.5 24.8" fill="none" stroke="#bf5f1c" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
              <ellipse cx="108" cy="36.5" rx="8" ry="6.6" fill="#fbe0bd" />
              <g className="eyes-open">
                <ellipse cx="95.5" cy="29.5" rx="2.7" ry="3.4" fill="#e3b84b" />
                <ellipse cx="95.9" cy="29.7" rx="1.1" ry="2.9" fill="#2b1a12" />
                <circle cx="95.3" cy="28.2" r="0.6" fill="#ffffff" />
                <ellipse cx="106" cy="29.8" rx="3.2" ry="3.8" fill="#e3b84b" />
                <ellipse cx="106.4" cy="30" rx="1.3" ry="3.2" fill="#2b1a12" />
                <circle cx="105.8" cy="28.3" r="0.7" fill="#ffffff" />
              </g>
              <g className="eyes-closed">
                <path d="M92.6 30.1 q3 2.8 6 0.2 M102.4 30.3 q3.6 3 7.2 -0.2" fill="none" stroke="#4a2a18" strokeWidth="1.6" strokeLinecap="round" />
              </g>
              <path d="M108.8 34.9 q3 -1.6 5.7 0 q-0.8 3.9 -2.9 4.9 q-2 -1 -2.8 -4.9 Z" fill="#c27470" />
              <path d="M111.7 39.8 q-2 2 -4.2 0.8 M111.7 39.8 q2 1.7 3.7 0.3" fill="none" stroke="#6b3d2a" strokeWidth="1" strokeLinecap="round" />
              <g fill="none" stroke="#fff8ee" strokeWidth="0.9" strokeLinecap="round" opacity="0.75">
                <path d="M104.5 38 L 92.5 35.5 M105 40 L 93.5 42 M113.5 38 L 123 36 M113.5 40 L 123 43" />
              </g>
            </g>
          </g>

          {/* Curled-up sleeping cat */}
          <g className="cat-sleeping">
            <g className="sleep-tail">
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#e58a3a" strokeWidth="7.5" strokeLinecap="round" />
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#bf5f1c" strokeWidth="7.5" strokeDasharray="3.5 8" />
            </g>
            <g className="sleep-body">
              <path d="M22 79 C 20 65, 35 55, 58 56 C 78 57, 94 63, 97 74 C 99 84, 87 88, 64 88.5 C 42 88.5, 25 88, 22 79 Z" fill="url(#lcat-body)" />
              <path d="M38 61 C 37 65 37 69 39 73 M49 57.5 C 48 62 48 66 50 71 M60 56.5 C 59 61 59.5 66 61.5 71 M72 58 C 71 62 71.5 66 73.5 71 M83 61 C 82 64.5 82.5 68 84 71" fill="none" stroke="#bf5f1c" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
            </g>
            <ellipse cx="75" cy="85.5" rx="8.8" ry="3.6" fill="#f3c490" />
            <ellipse cx="88" cy="84.5" rx="10" ry="4.2" fill="#f7d0a1" />
            <path d="M84 84 l0 -1.7 M88.5 84.2 l0 -1.9 M93 84 l0 -1.6" fill="none" stroke="#d8a878" strokeWidth="0.9" strokeLinecap="round" />
            <g className="sleep-head">
              <g className="sleep-ear-far">
                <path d="M79 63 L 81 51 L 90 59 Z" fill="#d4782d" />
                <path d="M82 60.5 L 82.8 55 L 87 58.8 Z" fill="#eaa3a3" />
              </g>
              <g className="sleep-ear-near">
                <path d="M95 61 L 104 51 L 106 65 Z" fill="#e58a3a" />
                <path d="M98.5 59.5 L 103 54 L 104.3 62 Z" fill="#f2b3b2" />
              </g>
              <ellipse cx="90" cy="69" rx="14.5" ry="12" fill="url(#lcat-head)" />
              <path d="M84 60 C 83.5 62.5 83.7 64.5 84.5 66.5 M89 58.5 C 88.8 61 89 63 89.7 65 M94 59.5 C 94.3 61.5 94.8 63.5 95.6 65.2" fill="none" stroke="#bf5f1c" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
              <ellipse cx="97.5" cy="75" rx="7.5" ry="5.8" fill="#fbe0bd" />
              <path d="M83 68.5 q3.2 2.6 6.2 0.2 M92 69 q3.2 2.6 6.4 0" fill="none" stroke="#4a2a18" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M97.8 72.6 q2.8 -1.5 5.3 0 q-0.8 3.6 -2.7 4.5 q-1.8 -0.9 -2.6 -4.5 Z" fill="#c27470" />
              <path d="M100.5 77 q-1.8 1.7 -3.7 0.7 M100.5 77 q1.8 1.4 3.3 0.2" fill="none" stroke="#6b3d2a" strokeWidth="0.95" strokeLinecap="round" />
              <g fill="none" stroke="#fff8ee" strokeWidth="0.85" strokeLinecap="round" opacity="0.72">
                <path d="M94 74.5 L 83.5 72.8 M94.5 76.3 L 84.5 78 M102 74.5 L 111 73 M102 76.3 L 111 78.6" />
              </g>
            </g>
          </g>
        </svg>
        <span className="cat-zzz"><i>z</i><i>z</i><i>Z</i></span>
      </div>
    </div>
  );
}
