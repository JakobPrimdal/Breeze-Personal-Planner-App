import { useEffect, useRef } from "react";

type State = "sleep" | "crouch" | "hop" | "land" | "walk" | "pause";
type Facing = "left" | "right";

interface Route {
  y: number;
  x1: number;
  x2: number;
}

interface WalkOpts {
  allowMidStop?: boolean;
  dir?: 1 | -1;
  maxDist?: number;
  speed?: [number, number];
  toEdge?: boolean;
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
const TAIL_BASE = "31 48";
const TAIL_TIP = "9 41";
const HEAD_PIVOT = "90 45";
const SIT_HEAD_PIVOT = "62 41";
const SIT_EAR_LEFT = "49 19";
const SIT_EAR_RIGHT = "74 20";
const SIT_TAIL_ROOT = "45 75";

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
    const sitHeadEl = catEl.querySelector<SVGGElement>(".sit-head");
    const sitBodyEl = catEl.querySelector<SVGGElement>(".sit-body");
    const sitTailEl = catEl.querySelector<SVGGElement>(".sit-tail");
    const sitEarLeftEl = catEl.querySelector<SVGGElement>(".sit-ear-left");
    const sitEarRightEl = catEl.querySelector<SVGGElement>(".sit-ear-right");
    if (!rigEl || !shadowEl || !tailBaseEl || !tailTipEl || !headEl || !earNearEl ||
      !earFarEl || !sleepBodyEl || !sleepEarNearEl || !sleepEarFarEl ||
      !sitHeadEl || !sitBodyEl || !sitTailEl || !sitEarLeftEl || !sitEarRightEl) return;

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
    let startledUntil = -1;
    let pointerWasInside = false;
    let pointerReadyAt = 0;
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

    // Sleepy cat: long naps, short lazy awake spells
    const sleepTime = (initial = false) => (initial ? rand(3000, 5200) : rand(7500, 18000));

    const enterSleep = (now: number, dur: number) => {
      wakeAfterPause = false;
      setState("sleep", now, dur);
    };

    const enterPause = (now: number, dur: number, atEnd: boolean, fromWake = false) => {
      pauseAtEnd = atEnd;
      wakeAfterPause = fromWake;
      setState("pause", now, dur);
    };

    let pendingHopDur = 700;

    const startHop = (now: number, fleeClientX?: number) => {
      if (routes.length < 2) {
        const sr = stage.getBoundingClientRect();
        const catCenter = sr.left + x + (catEl.offsetWidth || CAT_W) / 2;
        const dir: 1 | -1 = fleeClientX != null && fleeClientX < catCenter ? 1 : -1;
        startWalk(now, { dir, speed: [62, 78], maxDist: 220, toEdge: true });
        return;
      }
      let next = routeIndex + routeDir;
      if (next < 0 || next >= routes.length) {
        routeDir = routeDir === 1 ? -1 : 1;
        next = routeIndex + routeDir;
      }
      routeIndex = Math.max(0, Math.min(routes.length - 1, next));
      const target = routes[routeIndex];
      let landX: number;
      if (fleeClientX != null) {
        // Leap to the far side of the shelf, away from the cursor
        const sr = stage.getBoundingClientRect();
        const rangeCenter = (target.x1 + target.x2) / 2 + (catEl.offsetWidth || CAT_W) / 2;
        landX = fleeClientX - sr.left < rangeCenter ? target.x2 : target.x1;
      } else {
        const mid = (target.x1 + target.x2) / 2;
        landX = x <= mid ? target.x1 : target.x2;
      }
      walkDir = landX === target.x1 ? 1 : -1;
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

    const startWalk = (now: number, opts: WalkOpts = {}) => {
      const route = routes[routeIndex];
      const span = route.x2 - route.x1;
      let dir = opts.dir;
      if (!dir) {
        const canLeft = x - route.x1 > 14;
        const canRight = route.x2 - x > 14;
        if (canLeft && canRight) dir = Math.random() < 0.5 ? 1 : -1;
        else dir = canRight ? 1 : -1;
      }
      let target: number;
      if (opts.toEdge) {
        target = dir === 1 ? route.x2 : route.x1;
      } else {
        const maxDist = opts.maxDist ?? Math.min(190, Math.max(52, span * 0.45));
        const dist = rand(Math.min(44, maxDist), maxDist);
        target = clamp(x + dir * dist, route.x1, route.x2);
        if (Math.abs(target - x) < 14) {
          const other = dir === 1 ? route.x1 : route.x2;
          if (Math.abs(other - x) >= 14) {
            dir = dir === 1 ? -1 : 1;
            target = clamp(x + dir * dist, route.x1, route.x2);
          }
        }
      }
      let midStop = false;
      if (opts.allowMidStop && Math.abs(target - x) > 120 && Math.random() < 0.18) {
        target = x + (target - x) * rand(0.38, 0.68);
        midStop = true;
      }
      const dist = Math.abs(target - x);
      if (dist < 1.5) {
        enterSleep(now, sleepTime());
        return;
      }
      walkFromX = x;
      walkToX = target;
      walkPhase = 0;
      prevWalkX = x;
      const [minSpeed, maxSpeed] = opts.speed ?? [27, 40];
      const speed = rand(minSpeed, maxSpeed);
      const dur = Math.max(300, (dist / speed) * 1000);
      pauseAtEnd = !midStop;
      setFacing(target >= x ? "right" : "left");
      walkDir = target >= x ? 1 : -1;
      setState("walk", now, dur);
    };

    const decideAfterPause = (now: number) => {
      const fromWake = wakeAfterPause;
      wakeAfterPause = false;

      if (now < startledUntil) {
        startledUntil = -1;
        if (Math.random() < 0.55) {
          enterSleep(now, sleepTime());
        } else {
          startWalk(now, { maxDist: 90, speed: [34, 48] });
        }
        return;
      }

      if (!pauseAtEnd) {
        const r = Math.random();
        if (r < 0.3) {
          enterSleep(now, sleepTime());
          return;
        }
        if (r < 0.45) {
          enterPause(now, rand(1100, 2200), true);
          return;
        }
        startWalk(now, { dir: walkDir, allowMidStop: true });
        return;
      }

      const r = Math.random();
      if (fromWake) {
        // Just woke up: groggy sit, then mostly doze off again
        if (r < 0.36) {
          enterSleep(now, sleepTime());
          return;
        }
        if (r < 0.6) {
          enterPause(now, rand(1600, 3200), true);
          return;
        }
        if (r < 0.92) {
          startWalk(now, { allowMidStop: true });
          return;
        }
        startHop(now);
        return;
      }

      if (r < 0.48) {
        enterSleep(now, sleepTime());
        return;
      }
      if (r < 0.66) {
        enterPause(now, rand(1600, 3200), true);
        return;
      }
      if (r < 0.9) {
        startWalk(now, { allowMidStop: true });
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
      nextEarTwitch = now + rand(1600, 3800);
      pauseAtEnd = false;
      wakeAfterPause = false;
      startledUntil = -1;
      pointerWasInside = false;
      pointerReadyAt = now + 300;
      enterSleep(now, sleepTime(true));
    };

    // Dragging the cursor over the cat wakes it and sends it scrambling away
    const catHit = (clientX: number, clientY: number) => {
      const r = catEl.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      const sleeping = state === "sleep";
      const padX = r.width * (sleeping ? 0.14 : 0.08);
      const top = r.top + r.height * (sleeping ? 0.44 : 0.06);
      const bottom = r.bottom - r.height * 0.04;
      return clientX >= r.left + padX && clientX <= r.right - padX &&
        clientY >= top && clientY <= bottom;
    };

    const startle = (now: number, clientX: number) => {
      startledUntil = now + 7000;
      if (routes.length >= 2) {
        startHop(now, clientX);
      } else {
        const sr = stage.getBoundingClientRect();
        const catCenter = sr.left + x + (catEl.offsetWidth || CAT_W) / 2;
        startWalk(now, {
          dir: clientX < catCenter ? 1 : -1,
          speed: [60, 76],
          maxDist: 220,
          toEdge: true,
        });
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (cancelled || reduced) return;
      if (!catHit(e.clientX, e.clientY)) {
        pointerWasInside = false;
        return;
      }
      const entered = !pointerWasInside;
      pointerWasInside = true;
      if (e.type !== "pointerdown" && !entered) return;
      const now = performance.now();
      if (now < pointerReadyAt) return;
      if (state === "crouch" || state === "hop" || state === "land") return;
      pointerReadyAt = now + 1200;
      pointerWasInside = false;
      startle(now, e.clientX);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });

    const tick = (now: number) => {
      if (cancelled) return;
      const t = now - stateStart;
      const tSec = now / 1000;
      const u = stateDur > 0 ? clamp(t / stateDur, 0, 1) : 1;

      // Blinking (not while asleep) — slow, drowsy blinks when sitting
      if (now >= nextBlink && state !== "sleep") {
        const sleepy = state === "pause";
        blinkUntil = now + (sleepy ? rand(260, 520) : rand(110, 150));
        nextBlink = now + (sleepy ? rand(1800, 4200) : rand(2600, 6000));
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
        nextEarTwitch = now + rand(2400, 6000);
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
        sleepBreath = Math.sin(tSec * 1.45);
        if (t >= stateDur) {
          enterPause(now, rand(1000, 1900), pauseAtEnd, true);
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
          enterPause(now, pauseAtEnd ? rand(1300, 2600) : rand(900, 1600), pauseAtEnd);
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
          enterPause(now, rand(700, 1400), atRouteEnd());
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

      // Sitting sprite: slow look-around, tail swish, breathing, ear flicks
      const sitSway = Math.sin(tSec * 0.55) * 11 + Math.sin(tSec * 1.27 + 0.8) * 3.4;
      const sitTilt = Math.sin(tSec * 0.43 + 1.1) * 4.5 + sitSway * 0.34;
      sitHeadEl.setAttribute(
        "transform",
        `translate(${(sitSway * 0.24).toFixed(2)} 0) rotate(${sitTilt.toFixed(2)} ${SIT_HEAD_PIVOT})`,
      );
      sitEarLeftEl.setAttribute("transform", `rotate(${(earFar * 0.85).toFixed(2)} ${SIT_EAR_LEFT})`);
      sitEarRightEl.setAttribute("transform", `rotate(${(earNear * 0.85).toFixed(2)} ${SIT_EAR_RIGHT})`);
      const sitTailDeg = Math.sin(tSec * 1.45) * 9 + Math.sin(tSec * 0.72 + 0.5) * 5 + Math.sin(tSec * 3.1) * 0.8;
      sitTailEl.setAttribute("transform", `rotate(${sitTailDeg.toFixed(2)} ${SIT_TAIL_ROOT})`);
      sitBodyEl.setAttribute(
        "transform",
        `translate(0 89) scale(${(1 - Math.sin(tSec * 1.9) * 0.003).toFixed(4)} ${(1 + Math.sin(tSec * 1.9) * 0.009).toFixed(4)}) translate(0 -89)`,
      );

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
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <div className="library-cat" ref={catRef} data-pose="sleep" data-facing="right" data-blink="false" aria-hidden="true">
      <div className="cat-sprite">
        <svg className="cat-svg" viewBox="0 0 124 92" focusable="false">
          <defs>
            <linearGradient id="lcat-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#efae6c" />
              <stop offset="0.5" stopColor="#e29a55" />
              <stop offset="1" stopColor="#cf8644" />
            </linearGradient>
            <linearGradient id="lcat-head" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f2b678" />
              <stop offset="0.6" stopColor="#e59f5a" />
              <stop offset="1" stopColor="#d18845" />
            </linearGradient>
            <linearGradient id="lcat-sit-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#edab68" />
              <stop offset="0.5" stopColor="#e29a55" />
              <stop offset="1" stopColor="#d18744" />
            </linearGradient>
            <radialGradient id="lcat-sit-head" cx="0.5" cy="0.42" r="0.68">
              <stop offset="0" stopColor="#f2b678" />
              <stop offset="0.62" stopColor="#e59f5a" />
              <stop offset="1" stopColor="#d18845" />
            </radialGradient>
            <linearGradient id="lcat-sit-chest" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fcf2e4" />
              <stop offset="1" stopColor="#f1d8ba" />
            </linearGradient>
          </defs>

          <ellipse className="cat-shadow" cx="64" cy="89.5" rx="39" ry="3.8" fill="#2a1608" opacity="0.2" />

          <g className="cat-rig">
            {/* Tail */}
            <g className="tail-base">
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#e29a55" strokeWidth="9" strokeLinecap="round" />
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#b96f35" strokeWidth="9" strokeDasharray="3.5 8" />
              <g className="tail-tip">
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#e29a55" strokeWidth="8.5" strokeLinecap="round" />
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#b96f35" strokeWidth="8.5" strokeDasharray="3.5 7.5" />
                <path d="M7.6 28.5 C 8.2 24.5, 9.6 21.5, 11 20" fill="none" stroke="#f5dfc0" strokeWidth="6" strokeLinecap="round" />
              </g>
            </g>

            {/* Far-side legs (behind the body) */}
            <g className="leg-far-hind">
              <path d="M40 52 C 37 59, 39 66, 44 71 L 53 69 C 55 63, 55 57, 52 52 Z" fill="#cf8a4a" stroke="#b9733a" strokeWidth="0.5" strokeOpacity="0.35" />
              <g className="shin-far-hind">
                <path d="M45 68 C 43.5 75, 44 82, 45 87.5 L 51.5 87.5 C 51 81, 52 75, 54 67 Z" fill="#cf8a4a" />
                <ellipse cx="49.5" cy="88.2" rx="5" ry="2.7" fill="#ecd4b4" />
              </g>
            </g>
            <g className="leg-far-front">
              <path d="M84 53 C 82 59, 83 66, 86 71 L 93.5 70 C 95 64, 95 58, 92.5 53 Z" fill="#cf8a4a" stroke="#b9733a" strokeWidth="0.5" strokeOpacity="0.35" />
              <g className="shin-far-front">
                <path d="M87 68 C 86 75, 86 82, 87 87.5 L 93 87.5 C 92.5 81, 93.3 75, 94 68 Z" fill="#cf8a4a" />
                <ellipse cx="90" cy="88.2" rx="5" ry="2.7" fill="#ecd4b4" />
              </g>
            </g>

            {/* Body */}
            <g className="cat-body">
              <path d="M28 50 C 29 42, 41 37, 57 37.5 C 73 38, 87 41, 94 47 C 99 51.5, 98 58, 91 62 C 78 67.5, 52 67, 36 62 C 28 59, 25 55, 28 50 Z" fill="url(#lcat-body)" stroke="#b9733a" strokeWidth="0.6" strokeOpacity="0.35" />
              <path d="M42 63 C 56 67, 74 66.5, 88 62.5 C 82 67, 60 69, 43 66 Z" fill="#f6e2c8" opacity="0.65" />
              <path d="M46 38.5 C 44 43, 44.5 48, 46.5 52 M57 37.5 C 54.5 42, 55 47, 57.5 52 M69 38.8 C 66.5 43, 66.5 48, 69 53 M81 41 C 78.5 45, 78.5 50, 80.5 54.5" fill="none" stroke="#b96f35" strokeWidth="2.8" strokeLinecap="round" opacity="0.82" />
              <path d="M84 46 C 88 50.5, 86.5 58, 80.5 61.5 M33 53 C 28.5 57.5, 30.5 62, 35.5 63.5" fill="none" stroke="#a8501a" strokeWidth="1.4" strokeLinecap="round" opacity="0.25" />
            </g>

            {/* Cream chest ruff */}
            <path d="M88 47 C 93 47.5, 98 50.5, 100.5 55.5 C 97.5 54.5, 96 56, 95.5 59.5 C 93.5 57.5, 91.5 57.5, 89.5 59.5 C 89.5 56.5, 88 53, 85.5 51 Z" fill="#fbf0df" opacity="0.92" />

            {/* Near-side legs */}
            <g className="leg-near-hind">
              <path d="M31 51 C 27 58, 29 66, 35 71.5 L 45 69.5 C 48 63, 48 57, 45 51.5 Z" fill="#e29a55" stroke="#b9733a" strokeWidth="0.55" strokeOpacity="0.4" />
              <g className="shin-near-hind">
                <path d="M36.5 68.5 C 35 75, 35.5 82, 36.5 87.5 L 44 87.5 C 43.5 81, 44.5 75, 46 68 Z" fill="#e29a55" />
                <path d="M39.8 70 C 38.8 75, 38.8 80, 39.3 84" fill="none" stroke="#b96f35" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
                <ellipse cx="41.5" cy="88.2" rx="5.4" ry="2.8" fill="#fcf3e6" stroke="#cba47d" strokeWidth="0.45" />
                <path d="M39.5 88.6 l0 -1.6 M42.3 88.8 l0 -1.8" fill="none" stroke="#c39b73" strokeWidth="0.8" strokeLinecap="round" />
              </g>
            </g>
            <g className="leg-near-front">
              <path d="M77.5 52 C 75.5 58, 76.5 66, 79.5 71 L 86.5 70 C 88 64, 88 58, 85.5 52.5 Z" fill="#e29a55" stroke="#b9733a" strokeWidth="0.55" strokeOpacity="0.4" />
              <g className="shin-near-front">
                <path d="M80 68.5 C 79 75, 79 82, 80 87.5 L 86.5 87.5 C 86 81, 86.8 75, 87.5 68 Z" fill="#e29a55" />
                <path d="M82 70.5 C 81.5 75, 81.5 79, 82 82" fill="none" stroke="#b96f35" strokeWidth="1.3" strokeLinecap="round" opacity="0.45" />
                <ellipse cx="83.5" cy="88.2" rx="5.2" ry="2.8" fill="#fcf3e6" stroke="#cba47d" strokeWidth="0.45" />
                <path d="M81.8 88.6 l0 -1.5 M84.5 88.8 l0 -1.7" fill="none" stroke="#c39b73" strokeWidth="0.8" strokeLinecap="round" />
              </g>
            </g>

            {/* Head */}
            <g className="cat-head">
              <g className="ear-far">
                <path d="M89.5 24 L 88.5 9 L 101 18 Z" fill="#dd9655" stroke="#ba7438" strokeWidth="0.5" />
                <path d="M92 20 L 91.5 12.5 L 98 17.5 Z" fill="#e7b7a1" />
              </g>
              <g className="ear-near">
                <path d="M103 19 L 112 6 L 115.5 24 Z" fill="#e29a55" stroke="#ba7438" strokeWidth="0.5" />
                <path d="M106.5 18 L 111.5 10.5 L 113.5 20.5 Z" fill="#e7b7a1" />
              </g>
              <ellipse cx="99.5" cy="30.5" rx="15" ry="13" fill="url(#lcat-head)" stroke="#b9733a" strokeWidth="0.55" strokeOpacity="0.45" />
              <path d="M96 19 C 95.5 21.5 95.3 23.5 95.7 25.5 M101.3 17.3 C 101.1 20 101.3 22.5 101.9 24.5 M106.5 18.8 C 106.8 21 107.5 23 108.5 24.8" fill="none" stroke="#b96f35" strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
              <ellipse cx="108" cy="36.5" rx="8" ry="6.6" fill="#fbf2e5" />
              <ellipse cx="95.7" cy="29.8" rx="4.6" ry="3.6" fill="#f4cd9b" opacity="0.5" />
              <ellipse cx="106.4" cy="30" rx="4.8" ry="3.8" fill="#f4cd9b" opacity="0.5" />
              <g className="eyes-open">
                <path d="M92.8 29.6 C 94 27.5, 97.2 27.4, 98.4 29.3 C 97.2 31.3, 94 31.4, 92.8 29.6 Z" fill="#93abb3" stroke="#554136" strokeWidth="0.75" />
                <path d="M94 29.7 C 94.7 28.5, 96.4 28.5, 97.2 29.4 C 96.4 30.5, 94.7 30.6, 94 29.7 Z" fill="#a9c0c7" />
                <ellipse cx="95.7" cy="29.5" rx="0.85" ry="1.75" fill="#282426" />
                <circle cx="95.05" cy="28.55" r="0.55" fill="#ffffff" />
                <path d="M102.8 29.8 C 104.2 27.2, 108.2 27.2, 109.6 29.5 C 108.2 32, 104.2 31.9, 102.8 29.8 Z" fill="#93abb3" stroke="#554136" strokeWidth="0.8" />
                <path d="M104.2 29.9 C 105.2 28.3, 107.4 28.4, 108.4 29.8 C 107.4 31.2, 105.2 31.2, 104.2 29.9 Z" fill="#a9c0c7" />
                <ellipse cx="106.4" cy="29.8" rx="0.95" ry="1.95" fill="#282426" />
                <circle cx="105.6" cy="28.7" r="0.62" fill="#ffffff" />
                <path d="M92.6 29.3 C 93.8 27.1, 97.3 27, 98.6 29.2 M102.6 29.5 C 104 26.9, 108.3 26.9, 109.8 29.3" fill="none" stroke="#4a372d" strokeWidth="0.95" strokeLinecap="round" />
              </g>
              <g className="eyes-closed">
                <path d="M93 30 q2.6 2.2 5.5 0.1 M103 30.2 q3.2 2.4 6.5 0" fill="none" stroke="#554136" strokeWidth="1.35" strokeLinecap="round" />
              </g>
              <path d="M108.8 34.9 q3 -1.6 5.7 0 q-0.8 3.9 -2.9 4.9 q-2 -1 -2.8 -4.9 Z" fill="#d9968e" />
              <path d="M111.7 39.8 q-2 2 -4.2 0.8 M111.7 39.8 q2 1.7 3.7 0.3" fill="none" stroke="#7a5d4e" strokeWidth="0.95" strokeLinecap="round" />
              <g fill="none" stroke="#fff8ea" strokeWidth="0.85" strokeLinecap="round" opacity="0.9">
                <path d="M104.5 38 L 92.5 35.5 M105 40 L 93.5 42 M113.5 38 L 123 36 M113.5 40 L 123 43" />
              </g>
            </g>
          </g>
          {/* Sitting cat (idle pauses) */}
          <g className="cat-sit">
            <g className="sit-tail">
            <path d="M45 75 C 38 83, 30 86, 22 85" fill="none" stroke="#e6a05c" strokeWidth="12" strokeLinecap="round"/>
            <path d="M45 75 C 38 83, 30 86, 22 85" fill="none" stroke="#bd7437" strokeWidth="12" strokeDasharray="4 8" strokeDashoffset="2"/>
            <path d="M22 85 C 14 84, 9 79, 10 73 C 11 68, 16 65, 21 67" fill="none" stroke="#e6a05c" strokeWidth="9.5" strokeLinecap="round"/>
            <path d="M22 85 C 14 84, 9 79, 10 73 C 11 68, 16 65, 21 67" fill="none" stroke="#bd7437" strokeWidth="9.5" strokeDasharray="3.5 7" strokeDashoffset="1"/>
            <path d="M12 68.2 C 14.5 65.8, 18 65.6, 21 67" fill="none" stroke="#f5dfc0" strokeWidth="6.5" strokeLinecap="round"/>
            <path d="M31 87.2 l2.2 2.1 l1.6 -2.4 M19.5 86.9 l1.4 2.2 l1.9 -2.1" fill="#e6a05c"/>
            </g>

            <g className="sit-body">
            <path d="M62 42 C 52 42, 43 46, 39 56 C 36 64, 35 75, 39 83 C 42 88.5, 48 90, 53 87 L 71 87 C 76 90, 82 88.5, 85 83 C 89 75, 88 64, 85 56 C 81 46, 72 42, 62 42 Z" fill="url(#lcat-sit-body)" stroke="#b9733a" strokeWidth="0.7" strokeOpacity="0.35"/>
            <path d="M39 56 C 36 64, 35 75, 39 83 C 41 86.5, 45 88.5, 49 88 C 43.5 84, 40.5 75, 41.5 64 C 42.5 58, 45 52, 49 47 C 44 50, 41 53, 39 56 Z" fill="#bf7638" opacity="0.42"/>
            <path d="M85 56 C 88 64, 89 75, 85 83 C 83 86.5, 79 88.5, 75 88 C 80.5 84, 83.5 75, 82.5 64 C 81.5 58, 79 52, 75 47 C 80 50, 83 53, 85 56 Z" fill="#bf7638" opacity="0.28"/>
            <path d="M46 52 C 43 56, 42 61, 43 66 C 45 61, 47 57, 50 53 Z" fill="#f5c389" opacity="0.5"/>
            <path d="M78 52 C 81 56, 82 61, 81 66 C 79 61, 77 57, 74 53 Z" fill="#f5c389" opacity="0.45"/>
            {/* side stripes */}
            <g fill="none" stroke="#b86f33" strokeWidth="2.1" strokeLinecap="round" opacity="0.8">
            <path d="M45 50 C 43 54, 42.5 58, 44 62"/>
            <path d="M40.5 63 C 38.5 67, 38.5 71, 40 75"/>
            <path d="M40 77 C 39 80.5, 40 83.5, 42 86"/>
            <path d="M79 50 C 81 54, 81.5 58, 80 62"/>
            <path d="M83.5 63 C 85.5 67, 85.5 71, 84 75"/>
            <path d="M84 77 C 85 80.5, 84 83.5, 82 86"/>
            </g>
            {/* hind paws */}
            <ellipse cx="42.5" cy="87.2" rx="5.6" ry="3.2" fill="#f8ecdc" stroke="#cba47d" strokeWidth="0.5"/>
            <path d="M40.6 88.6 l0 -1.8 M42.8 88.9 l0 -2" fill="none" stroke="#c39b73" strokeWidth="0.8" strokeLinecap="round"/>
            <ellipse cx="81.5" cy="87.2" rx="5.6" ry="3.2" fill="#f8ecdc" stroke="#cba47d" strokeWidth="0.5"/>
            <path d="M80.2 88.9 l0 -2 M82.4 88.6 l0 -1.8" fill="none" stroke="#c39b73" strokeWidth="0.8" strokeLinecap="round"/>

            {/* chest bib */}
            <path d="M53 42 C 50 45, 48 50, 48.5 55 C 50 54, 51.2 55.2, 52 57.5 C 53.5 56, 55 57.5, 56 60.5 C 58 58.5, 60 59.8, 61.2 63 C 61.6 60, 62.4 60, 62.8 63 C 64 59.8, 66 58.5, 68 60.5 C 69 57.5, 70.5 56, 72 57.5 C 72.8 55.2, 74 54, 75.5 55 C 76 50, 74 45, 71 42 C 67.5 45.6, 64.8 46.8, 62 46.8 C 59.2 46.8, 56.5 45.6, 53 42 Z" fill="url(#lcat-sit-chest)"/>
            <g fill="none" stroke="#d6b28a" strokeWidth="1.1" strokeLinecap="round" opacity="0.55">
            <path d="M55.5 49 C 54.8 52.5, 54.8 55.5, 56.2 58"/>
            <path d="M62 48 C 61.3 52, 61.3 55, 62 58"/>
            <path d="M68.5 49 C 69.2 52.5, 69.2 55.5, 67.8 58"/>
            </g>

            {/* front legs */}
            <path d="M50 56.5 C 49.2 65, 49.2 76, 50 84.5 L 59.8 84.5 C 60.7 76, 60.7 65, 59.6 56.5 Z" fill="#e59e59" stroke="#bb753a" strokeWidth="0.55" strokeOpacity="0.45"/>
            <path d="M64.4 56.5 C 63.3 65, 63.3 76, 64.2 84.5 L 74 84.5 C 74.8 76, 74.8 65, 74 56.5 Z" fill="#e59e59" stroke="#bb753a" strokeWidth="0.55" strokeOpacity="0.45"/>
            <path d="M50 56.5 C 49.2 65, 49.2 76, 50 84.5 L 52.2 84.5 C 51.4 76, 51.4 65, 52.2 57 Z" fill="#c57d3d" opacity="0.35"/>
            <path d="M74 56.5 C 74.8 65, 74.8 76, 74 84.5 L 71.8 84.5 C 72.6 76, 72.6 65, 71.8 57 Z" fill="#c57d3d" opacity="0.35"/>
            <g fill="none" stroke="#b86f33" strokeWidth="1.9" strokeLinecap="round" opacity="0.78">
            <path d="M50.8 65.5 C 54 66.7, 57.2 66.7, 59.6 65.5"/>
            <path d="M50.2 75.5 C 53.8 76.7, 57.2 76.7, 60.2 75.5"/>
            <path d="M64.4 65.5 C 66.8 66.7, 70 66.7, 73.2 65.5"/>
            <path d="M63.8 75.5 C 66.8 76.7, 70.2 76.7, 73.8 75.5"/>
            </g>
            {/* chest fluff over legs */}
            <path d="M58.2 53.5 C 59 56.5, 60 59, 61.2 61.5 C 61.6 59, 61.9 57, 62 55.5 C 62.1 57, 62.4 59, 62.8 61.5 C 64 59, 65 56.5, 65.8 53.5 C 63.6 54.8, 60.4 54.8, 58.2 53.5 Z" fill="#fbf1e0"/>

            {/* front paws */}
            <ellipse cx="54.9" cy="86.7" rx="6.1" ry="3.7" fill="#fcf3e6" stroke="#cba47d" strokeWidth="0.5"/>
            <path d="M52.5 88.4 l0 -2 M54.9 88.8 l0 -2.2 M57.3 88.4 l0 -2" fill="none" stroke="#c39b73" strokeWidth="0.75" strokeLinecap="round"/>
            <ellipse cx="69.1" cy="86.7" rx="6.1" ry="3.7" fill="#fcf3e6" stroke="#cba47d" strokeWidth="0.5"/>
            <path d="M66.7 88.4 l0 -2 M69.1 88.8 l0 -2.2 M71.5 88.4 l0 -2" fill="none" stroke="#c39b73" strokeWidth="0.75" strokeLinecap="round"/>
            </g>

            <ellipse cx="62" cy="43" rx="12" ry="3.6" fill="#b97943" opacity="0.2"/>
            <g className="sit-head">
            <g className="sit-ear-left">
            <path d="M45.5 22 C 43.8 17, 43.8 10, 44.8 5 C 47 5.6, 48.8 6.8, 50.4 8.2 C 53.6 10.7, 56.5 13.8, 58.5 17.2 Z" fill="#e39c58" stroke="#ba7438" strokeWidth="0.6"/>
            <path d="M48 19 C 47.3 14.5, 47.5 10.5, 48 8.5 C 51.5 11, 54.5 14, 56.5 17.5 Z" fill="#e7b7a1"/>
            <path d="M48.6 18 C 48.2 14.2, 48.4 11.4, 48.8 9.8 C 50.8 11.6, 52.8 13.6, 54.6 16.4 Z" fill="#d69983" opacity="0.55"/>
            <path d="M47 11 C 46.4 14, 46.5 17, 47 19 M49 9.5 C 48.8 11, 48.8 12.5, 49 14" fill="none" stroke="#f7e2c2" strokeWidth="0.7" strokeLinecap="round" opacity="0.75"/>
            </g>
            <g className="sit-ear-right">
            <path d="M78.5 22 C 80.2 17, 80.2 10, 79.2 5 C 77 5.6, 75.2 6.8, 73.6 8.2 C 70.4 10.7, 67.5 13.8, 65.5 17.2 Z" fill="#e39c58" stroke="#ba7438" strokeWidth="0.6"/>
            <path d="M76 19 C 76.7 14.5, 76.5 10.5, 76 8.5 C 72.5 11, 69.5 14, 67.5 17.5 Z" fill="#e7b7a1"/>
            <path d="M75.4 18 C 75.8 14.2, 75.6 11.4, 75.2 9.8 C 73.2 11.6, 71.2 13.6, 69.4 16.4 Z" fill="#d69983" opacity="0.55"/>
            <path d="M77 11 C 77.6 14, 77.5 17, 77 19 M75 9.5 C 75.2 11, 75.2 12.5, 75 14" fill="none" stroke="#f7e2c2" strokeWidth="0.7" strokeLinecap="round" opacity="0.75"/>
            </g>
            <path d="M62 11.5 C 53 11.5, 46 15, 43 21 C 40.5 26, 41 31.5, 44.5 35 C 45.5 37.5, 48.5 39.5, 52 40 C 54 42, 57 42.5, 59.5 41.5 C 60.5 42.5, 63.5 42.5, 64.5 41.5 C 67 42.5, 70 42, 72 40 C 75.5 39.5, 78.5 37.5, 79.5 35 C 83 31.5, 83.5 26, 81 21 C 78 15, 71 11.5, 62 11.5 Z" fill="url(#lcat-sit-head)" stroke="#b9733a" strokeWidth="0.6" strokeOpacity="0.5"/>
            <path d="M62 11.5 C 53 11.5, 46 15, 43 21 C 47 17.5, 53 15.8, 62 15.8 C 71 15.8, 77 17.5, 81 21 C 78 15, 71 11.5, 62 11.5 Z" fill="#cf8440" opacity="0.42"/>
            <path d="M44 29 C 42 30.5, 40.5 32.5, 39.8 35 C 41.6 34.4, 43.4 34.4, 45 35 Z" fill="#e59f5a"/>
            <path d="M80 29 C 82 30.5, 83.5 32.5, 84.2 35 C 82.4 34.4, 80.6 34.4, 79 35 Z" fill="#e59f5a"/>
            <g fill="none" stroke="#b86f33" strokeLinecap="round">
            <path d="M56 13.5 C 57.5 16, 58 19, 57.5 22" strokeWidth="2.1"/>
            <path d="M62 12.5 C 61 15.5, 61 18.5, 61.8 21.5" strokeWidth="2.1"/>
            <path d="M68 13.5 C 66.5 16, 66 19, 66.5 22" strokeWidth="2.1"/>
            <path d="M49 15.5 C 51 17, 52.5 18.5, 53.5 20.5" strokeWidth="1.7" opacity="0.78"/>
            <path d="M75 15.5 C 73 17, 71.5 18.5, 70.5 20.5" strokeWidth="1.7" opacity="0.78"/>
            <path d="M43.5 25.5 C 46 26, 49 26.8, 51.5 28" strokeWidth="1.6" opacity="0.68"/>
            <path d="M42.5 30 C 45 30.2, 47.8 30.8, 50 32" strokeWidth="1.6" opacity="0.68"/>
            <path d="M80.5 25.5 C 78 26, 75 26.8, 72.5 28" strokeWidth="1.6" opacity="0.68"/>
            <path d="M81.5 30 C 79 30.2, 76.2 30.8, 74 32" strokeWidth="1.6" opacity="0.68"/>
            </g>
            <ellipse cx="53.5" cy="27.3" rx="6.2" ry="4.4" fill="#f4cd9b" opacity="0.5"/>
            <ellipse cx="70.5" cy="27.3" rx="6.2" ry="4.4" fill="#f4cd9b" opacity="0.5"/>
            <g className="eyes-open">
            <path d="M49.6 27.3 C 51 24.9, 56 24.9, 57.5 27.1 C 56 29.6, 51.1 29.8, 49.6 27.3 Z" fill="#93abb3" stroke="#554136" strokeWidth="0.85"/>
            <path d="M51 27.4 C 52.4 25.9, 55 25.9, 56.2 27.2 C 55 28.7, 52.4 28.8, 51 27.4 Z" fill="#a9c0c7"/>
            <ellipse cx="53.6" cy="27.2" rx="1.05" ry="2.15" fill="#282426"/>
            <circle cx="52.7" cy="26.2" r="0.7" fill="#ffffff"/>
            <circle cx="54.3" cy="28.2" r="0.38" fill="#eef5f6" opacity="0.85"/>
            <path d="M66.5 27.1 C 68 24.9, 73 24.9, 74.4 27.3 C 72.9 29.8, 68 29.6, 66.5 27.1 Z" fill="#93abb3" stroke="#554136" strokeWidth="0.85"/>
            <path d="M67.8 27.2 C 69 25.9, 71.6 25.9, 73 27.4 C 71.6 28.8, 69 28.7, 67.8 27.2 Z" fill="#a9c0c7"/>
            <ellipse cx="70.4" cy="27.2" rx="1.05" ry="2.15" fill="#282426"/>
            <circle cx="69.5" cy="26.2" r="0.7" fill="#ffffff"/>
            <circle cx="71.1" cy="28.2" r="0.38" fill="#eef5f6" opacity="0.85"/>
            <path d="M49.4 27 C 50.8 24.4, 55.9 24.3, 57.7 27" fill="none" stroke="#4a372d" strokeWidth="1.05" strokeLinecap="round"/>
            <path d="M66.3 27 C 68.1 24.3, 73.2 24.4, 74.6 27" fill="none" stroke="#4a372d" strokeWidth="1.05" strokeLinecap="round"/>
            </g>
            <g className="eyes-closed">
            <path d="M49.9 27.4 q3.6 2.4 7.3 0 M66.8 27.4 q3.6 2.4 7.3 0" fill="none" stroke="#554136" strokeWidth="1.35" strokeLinecap="round"/>
            </g>
            <ellipse cx="57.5" cy="37.4" rx="5.5" ry="4.3" fill="#fbf2e5"/>
            <ellipse cx="66.5" cy="37.4" rx="5.5" ry="4.3" fill="#fbf2e5"/>
            <ellipse cx="62" cy="40" rx="4.2" ry="2.6" fill="#fbf2e5"/>
            <path d="M59.2 33.3 C 60.3 32.3, 63.7 32.3, 64.8 33.3 C 64.3 35.4, 63.2 36.6, 62 37.1 C 60.8 36.6, 59.7 35.4, 59.2 33.3 Z" fill="#d9968e"/>
            <path d="M60.4 34.2 q1.6 0.8 3.2 0" fill="none" stroke="#b9716c" strokeWidth="0.6" strokeLinecap="round" opacity="0.6"/>
            <path d="M62 37.1 L 62 39.5 M62 39.5 C 60.5 41, 58.5 40.9, 57 39.9 M62 39.5 C 63.5 41, 65.5 40.9, 67 39.9" fill="none" stroke="#7a5d4e" strokeWidth="0.9" strokeLinecap="round"/>
            <g fill="none" stroke="#fff8ea" strokeWidth="0.8" strokeLinecap="round" opacity="0.9">
            <path d="M50 36.5 C 45 34.5, 40 33.5, 35 33.5"/>
            <path d="M50 38.5 C 44.5 38.2, 39.5 38.8, 35.5 40"/>
            <path d="M51 40.5 C 46 41.3, 42 42.8, 39 44.8"/>
            <path d="M74 36.5 C 79 34.5, 84 33.5, 89 33.5"/>
            <path d="M74 38.5 C 79.5 38.2, 84.5 38.8, 88.5 40"/>
            <path d="M73 40.5 C 78 41.3, 82 42.8, 85 44.8"/>
            </g>
            <g fill="#c79a78" opacity="0.65">
            <circle cx="52.6" cy="36.4" r="0.5"/><circle cx="51.6" cy="38" r="0.5"/><circle cx="52.6" cy="39.4" r="0.5"/>
            <circle cx="71.4" cy="36.4" r="0.5"/><circle cx="72.4" cy="38" r="0.5"/><circle cx="71.4" cy="39.4" r="0.5"/>
            </g>
            </g>
          </g>

          {/* Curled-up sleeping cat */}
          <g className="cat-sleeping">
            <g className="sleep-tail">
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#e29a55" strokeWidth="8" strokeLinecap="round" />
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#b96f35" strokeWidth="8" strokeDasharray="3.5 7.5" />
              <path d="M72 88.2 C 75 87.6, 77.5 86.5, 79 85" fill="none" stroke="#f5dfc0" strokeWidth="6.5" strokeLinecap="round" />
            </g>
            <g className="sleep-body">
              <path d="M22 79 C 20 65, 35 55, 58 56 C 78 57, 94 63, 97 74 C 99 84, 87 88, 64 88.5 C 42 88.5, 25 88, 22 79 Z" fill="url(#lcat-body)" stroke="#b9733a" strokeWidth="0.6" strokeOpacity="0.35" />
              <path d="M38 61 C 37 65 37 69 39 73 M49 57.5 C 48 62 48 66 50 71 M60 56.5 C 59 61 59.5 66 61.5 71 M72 58 C 71 62 71.5 66 73.5 71 M83 61 C 82 64.5 82.5 68 84 71" fill="none" stroke="#b96f35" strokeWidth="2.8" strokeLinecap="round" opacity="0.82" />
              <path d="M34 84 C 46 88.5, 72 88, 90 84 C 80 88.5, 46 89, 34 84 Z" fill="#f6e2c8" opacity="0.65" />
            </g>
            <ellipse cx="75" cy="85.5" rx="8.8" ry="3.6" fill="#f5e4cc" stroke="#cba47d" strokeWidth="0.45" />
            <ellipse cx="88" cy="84.5" rx="10" ry="4.2" fill="#fcf3e6" stroke="#cba47d" strokeWidth="0.5" />
            <path d="M84 84 l0 -1.7 M88.5 84.2 l0 -1.9 M93 84 l0 -1.6" fill="none" stroke="#c39b73" strokeWidth="0.85" strokeLinecap="round" />
            <g className="sleep-head">
              <g className="sleep-ear-far">
                <path d="M79 63 L 81 51 L 90 59 Z" fill="#dd9655" stroke="#ba7438" strokeWidth="0.5" />
                <path d="M82 60.5 L 82.8 55 L 87 58.8 Z" fill="#e7b7a1" />
              </g>
              <g className="sleep-ear-near">
                <path d="M95 61 L 104 51 L 106 65 Z" fill="#e29a55" stroke="#ba7438" strokeWidth="0.5" />
                <path d="M98.5 59.5 L 103 54 L 104.3 62 Z" fill="#e7b7a1" />
              </g>
              <ellipse cx="90" cy="69" rx="14.5" ry="12" fill="url(#lcat-head)" stroke="#b9733a" strokeWidth="0.55" strokeOpacity="0.45" />
              <path d="M84 60 C 83.5 62.5 83.7 64.5 84.5 66.5 M89 58.5 C 88.8 61 89 63 89.7 65 M94 59.5 C 94.3 61.5 94.8 63.5 95.6 65.2" fill="none" stroke="#b96f35" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
              <ellipse cx="97.5" cy="75" rx="7.5" ry="5.8" fill="#fbf2e5" />
              <path d="M83 68.5 q3.2 2.6 6.2 0.2 M92 69 q3.2 2.6 6.4 0" fill="none" stroke="#554136" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M97.8 72.6 q2.8 -1.5 5.3 0 q-0.8 3.6 -2.7 4.5 q-1.8 -0.9 -2.6 -4.5 Z" fill="#d9968e" />
              <path d="M100.5 77 q-1.8 1.7 -3.7 0.7 M100.5 77 q1.8 1.4 3.3 0.2" fill="none" stroke="#7a5d4e" strokeWidth="0.9" strokeLinecap="round" />
              <g fill="none" stroke="#fff8ea" strokeWidth="0.85" strokeLinecap="round" opacity="0.85">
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
