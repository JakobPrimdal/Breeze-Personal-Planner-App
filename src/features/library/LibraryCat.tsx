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

    const startHop = (now: number) => {
      if (routes.length < 2) {
        startWalk(now, { speed: [46, 58], maxDist: 180 });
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
      pointerReadyAt = now + 300;
      enterSleep(now, sleepTime(true));
    };

    // Dragging the cursor over the cat changes its behaviour: sleeping/sitting -> gets up and walks away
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
      const sr = stage.getBoundingClientRect();
      const catCenter = sr.left + x + (catEl.offsetWidth || CAT_W) / 2;
      const awayDir: 1 | -1 = clientX < catCenter ? 1 : -1;
      startWalk(now, { dir: awayDir, maxDist: 180, speed: [46, 58] });
    };

    const onPointer = (e: PointerEvent) => {
      if (cancelled || reduced) return;
      if (state !== "sleep" && state !== "pause") return;
      if (!catHit(e.clientX, e.clientY)) return;
      const now = performance.now();
      if (now < pointerReadyAt) return;
      pointerReadyAt = now + 2200;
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
              <stop offset="0" stopColor="#ffd28a" />
              <stop offset="0.35" stopColor="#ffb058" />
              <stop offset="0.75" stopColor="#f58c2e" />
              <stop offset="1" stopColor="#d96a1c" />
            </linearGradient>
            <radialGradient id="lcat-head" cx="0.38" cy="0.3" r="0.82">
              <stop offset="0" stopColor="#ffd89a" />
              <stop offset="0.45" stopColor="#ffb35c" />
              <stop offset="0.82" stopColor="#f68d2f" />
              <stop offset="1" stopColor="#dd6f20" />
            </radialGradient>
            <linearGradient id="lcat-sit-body" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="#ffcd82" />
              <stop offset="0.4" stopColor="#ffab50" />
              <stop offset="0.8" stopColor="#f0882b" />
              <stop offset="1" stopColor="#d4681c" />
            </linearGradient>
            <radialGradient id="lcat-sit-head" cx="0.4" cy="0.28" r="0.84">
              <stop offset="0" stopColor="#ffdca4" />
              <stop offset="0.45" stopColor="#ffb45e" />
              <stop offset="0.82" stopColor="#f68d2f" />
              <stop offset="1" stopColor="#dd6f20" />
            </radialGradient>
            <linearGradient id="lcat-cream" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="0.6" stopColor="#ffeed6" />
              <stop offset="1" stopColor="#f2d2a8" />
            </linearGradient>
            <linearGradient id="lcat-tail" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffc070" />
              <stop offset="0.5" stopColor="#ff9e3f" />
              <stop offset="1" stopColor="#e57a24" />
            </linearGradient>
            <radialGradient id="lcat-ear-in" cx="0.5" cy="0.72" r="0.72">
              <stop offset="0" stopColor="#ffc8ba" />
              <stop offset="0.7" stopColor="#f5a394" />
              <stop offset="1" stopColor="#d98274" />
            </radialGradient>
            <radialGradient id="lcat-iris" cx="0.38" cy="0.32" r="0.72">
              <stop offset="0" stopColor="#b9f4ec" />
              <stop offset="0.45" stopColor="#6fd6cf" />
              <stop offset="0.85" stopColor="#2f9fa8" />
              <stop offset="1" stopColor="#1f7783" />
            </radialGradient>
            <radialGradient id="lcat-paw" cx="0.4" cy="0.3" r="0.82">
              <stop offset="0" stopColor="#fffdf6" />
              <stop offset="0.65" stopColor="#ffeed6" />
              <stop offset="1" stopColor="#e8cba4" />
            </radialGradient>
            <filter id="lcat-soft" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>

          <ellipse className="cat-shadow" cx="63" cy="89.6" rx="36" ry="3.6" fill="#4a1c0c" opacity="0.24" filter="url(#lcat-soft)" />

          <g className="cat-rig">
            {/* Tail */}
            <g className="tail-base">
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#a94f16" strokeWidth="10.8" strokeLinecap="round" opacity="0.45" />
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="url(#lcat-tail)" strokeWidth="9" strokeLinecap="round" />
              <path d="M31 48 C 21 50, 13 48, 9 41" fill="none" stroke="#b65918" strokeWidth="9" strokeDasharray="4 8.5" opacity="0.62" />
              <path d="M27 45.4 C 21 46.6, 15.4 45.2, 11.4 40.4" fill="none" stroke="#fff1d6" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
              <g className="tail-tip">
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#a94f16" strokeWidth="10.4" strokeLinecap="round" opacity="0.45" />
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="url(#lcat-tail)" strokeWidth="8.5" strokeLinecap="round" />
                <path d="M9 41 C 5 34, 5.5 26, 11 20" fill="none" stroke="#b65918" strokeWidth="8.5" strokeDasharray="3.8 7.8" opacity="0.62" />
                <path d="M7.8 28.6 C 8.4 24.6, 9.6 21.8, 11 20" fill="none" stroke="url(#lcat-cream)" strokeWidth="6.2" strokeLinecap="round" />
                <path d="M6.8 27.6 C 7.2 24.6, 8.4 22.2, 9.8 20.8" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
              </g>
            </g>

            {/* Far-side legs (behind the body) */}
            <g className="leg-far-hind">
              <path d="M40 52 C 37 59, 39 66, 44 71 L 53 69 C 55 63, 55 57, 52 52 Z" fill="#dd782a" stroke="#9c4a16" strokeWidth="0.7" strokeOpacity="0.45" />
              <g className="shin-far-hind">
                <path d="M45 68 C 43.5 75, 44 82, 45 87.5 L 51.5 87.5 C 51 81, 52 75, 54 67 Z" fill="#dd782a" stroke="#9c4a16" strokeWidth="0.7" strokeOpacity="0.45" />
                <ellipse cx="49.5" cy="88.2" rx="5" ry="2.7" fill="#f0d5b0" stroke="#bd8f5f" strokeWidth="0.7" />
              </g>
            </g>
            <g className="leg-far-front">
              <path d="M84 53 C 82 59, 83 66, 86 71 L 93.5 70 C 95 64, 95 58, 92.5 53 Z" fill="#dd782a" stroke="#9c4a16" strokeWidth="0.7" strokeOpacity="0.45" />
              <g className="shin-far-front">
                <path d="M87 68 C 86 75, 86 82, 87 87.5 L 93 87.5 C 92.5 81, 93.3 75, 94 68 Z" fill="#dd782a" stroke="#9c4a16" strokeWidth="0.7" strokeOpacity="0.45" />
                <ellipse cx="90" cy="88.2" rx="5" ry="2.7" fill="#f0d5b0" stroke="#bd8f5f" strokeWidth="0.7" />
              </g>
            </g>

            {/* Body */}
            <g className="cat-body">
              <path d="M28 50 C 29 42, 41 37, 57 37.5 C 73 38, 87 41, 94 47 C 99 51.5, 98 58, 91 62 C 78 67.5, 52 67, 36 62 C 28 59, 25 55, 28 50 Z" fill="url(#lcat-body)" stroke="#a8531c" strokeWidth="0.9" strokeOpacity="0.4" strokeLinejoin="round" />
              {/* cream belly bounce light */}
              <path d="M38 61 C 52 67.5, 76 66.5, 91 60.5 C 84 68, 56 70, 37 64 Z" fill="#ffe3ba" opacity="0.5" />
              {/* soft underside shadow */}
              <path d="M31 57 C 46 66.5, 77 66.5, 95 57 C 89 66.5, 57 71, 32 64 Z" fill="#b54e10" opacity="0.42" />
              {/* top key light */}
              <path d="M36 42.4 C 46 38, 62 37.6, 77 40.2" fill="none" stroke="#fff3d8" strokeWidth="2.8" strokeLinecap="round" opacity="0.66" />
              <ellipse cx="58" cy="41.8" rx="13" ry="2.4" fill="#fff5de" opacity="0.42" />
              {/* soft tabby stripes */}
              <path d="M45 39.4 C 43.4 43, 44 48, 46.4 52.5 M56.5 37.8 C 54.2 42, 54.6 47, 57.2 52 M68.5 39 C 66.2 43, 66.2 48, 68.8 52.8 M80.5 41.6 C 78.4 45, 78.4 50, 80.6 54.4" fill="none" stroke="#c25f1c" strokeWidth="3.1" strokeLinecap="round" opacity="0.6" />
              <path d="M36 54 C 34.2 56.5, 34.2 59.5, 36.2 62" fill="none" stroke="#c25f1c" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
              {/* shoulder sheen */}
              <ellipse cx="74" cy="45.4" rx="7" ry="2.2" fill="#fff2d8" opacity="0.4" />
            </g>

            {/* Cream chest ruff */}
            <path d="M86.6 46.2 C 92 46, 98 49.2, 101.2 54.4 C 98.6 54.2, 97 55.4, 96.2 58.2 C 94.2 56.6, 92 56.8, 90 58.6 C 89.6 55.6, 88 52.6, 85.2 50.6 Z" fill="url(#lcat-cream)" stroke="#c99562" strokeWidth="0.65" strokeOpacity="0.65" strokeLinejoin="round" />

            {/* Near-side legs */}
            <g className="leg-near-hind">
              <path d="M31 51 C 27 58, 29 66, 35 71.5 L 45 69.5 C 48 63, 48 57, 45 51.5 Z" fill="#ffa54a" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" />
              <g className="shin-near-hind">
                <path d="M36.5 68.5 C 35 75, 35.5 82, 36.5 87.5 L 44 87.5 C 43.5 81, 44.5 75, 46 68 Z" fill="#ffa54a" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" />
                <path d="M39.8 70 C 38.8 75, 38.8 80, 39.3 84" fill="none" stroke="#c9661f" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
                <path d="M37 70.8 C 36.2 75, 36.4 80, 37.2 84.4" fill="none" stroke="#ffe9c2" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
                <ellipse cx="41.5" cy="88.2" rx="5.4" ry="2.8" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
                <path d="M39.5 88.6 l0 -1.6 M42.3 88.8 l0 -1.8" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
              </g>
            </g>
            <g className="leg-near-front">
              <path d="M77.5 52 C 75.5 58, 76.5 66, 79.5 71 L 86.5 70 C 88 64, 88 58, 85.5 52.5 Z" fill="#ffa54a" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" />
              <g className="shin-near-front">
                <path d="M80 68.5 C 79 75, 79 82, 80 87.5 L 86.5 87.5 C 86 81, 86.8 75, 87.5 68 Z" fill="#ffa54a" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" />
                <path d="M82 70.5 C 81.5 75, 81.5 79, 82 82" fill="none" stroke="#c9661f" strokeWidth="1.7" strokeLinecap="round" opacity="0.6" />
                <path d="M80.4 70.8 C 79.8 75, 79.8 80, 80.4 84" fill="none" stroke="#ffe9c2" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
                <ellipse cx="83.5" cy="88.2" rx="5.2" ry="2.8" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
                <path d="M81.8 88.6 l0 -1.5 M84.5 88.8 l0 -1.7" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
              </g>
            </g>

            {/* Head */}
            <g className="cat-head">
              <g className="ear-far">
                <path d="M89.5 24 L 88.5 9 L 101 18 Z" fill="#f18a30" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M92.2 20.4 L 91.6 12.8 L 97.8 17.4 Z" fill="url(#lcat-ear-in)" />
              </g>
              <g className="ear-near">
                <path d="M103 19 L 112 6 L 115.5 24 Z" fill="#ffa64c" stroke="#b25a1e" strokeWidth="0.8" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M106.4 18.2 L 111.4 10.8 L 113.3 20.4 Z" fill="url(#lcat-ear-in)" />
                <path d="M112.6 8.8 L 114.3 19.8" fill="none" stroke="#ffe3b8" strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />
              </g>
              <ellipse cx="99.5" cy="30.5" rx="15" ry="13" fill="url(#lcat-head)" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.4" />
              {/* soft cheek fluff */}
              <path d="M84.8 33.6 C 82.4 35.8, 81.6 38.4, 82.4 40.6 C 84 39.8, 85.4 39.8, 86.6 40.6 C 86.6 38.6, 87.2 36.8, 88 35.2 Z" fill="#ffad57" stroke="#b25a1e" strokeWidth="0.55" strokeOpacity="0.4" strokeLinejoin="round" />
              <path d="M113.8 34 C 115.8 36.2, 116.8 38.8, 116.2 40.8 C 114.6 40, 113.2 40, 112 40.8 C 112 38.8, 111.4 37, 110.6 35.2 Z" fill="#ffb96c" stroke="#b25a1e" strokeWidth="0.55" strokeOpacity="0.4" strokeLinejoin="round" />
              {/* head shading + top highlight */}
              <path d="M86 35.5 C 88 40, 93 42.5, 99 42.5 C 105.5 42.5, 110.5 39.5, 113 34.5 C 110 39.8, 105 43.2, 99 43.2 C 92.4 43.2, 87.6 40.4, 86 35.5 Z" fill="#c65c1a" opacity="0.42" />
              <ellipse cx="94.6" cy="20.4" rx="5.6" ry="2.2" fill="#fff2d8" opacity="0.52" />
              {/* forehead + cheek stripes */}
              <path d="M95.8 19.6 C 95.4 21.8, 95.3 24, 95.8 26 M101.2 18 C 101 20.4, 101.3 22.8, 102 25 M106.8 19.4 C 107 21.4, 107.7 23.5, 108.8 25.4" fill="none" stroke="#c25f1c" strokeWidth="2.2" strokeLinecap="round" opacity="0.66" />
              <path d="M89 25 C 91 25.8, 92.6 27, 93.8 28.2 M110.8 25.2 C 112 26.2, 113 27.6, 113.6 29.2" fill="none" stroke="#c25f1c" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
              {/* soft cream muzzle */}
              <ellipse cx="108" cy="36.6" rx="8.2" ry="6.6" fill="url(#lcat-cream)" />
              <ellipse cx="96.4" cy="33.6" rx="4.6" ry="3.4" fill="url(#lcat-cream)" opacity="0.85" />
              {/* rosy cheeks */}
              <ellipse cx="92.2" cy="34.8" rx="3.4" ry="2" fill="#ff7f5e" opacity="0.22" />
              <ellipse cx="112.6" cy="35.2" rx="3.4" ry="2" fill="#ff7f5e" opacity="0.2" />
              {/* eyes */}
              <g className="eyes-open">
                <ellipse cx="95.7" cy="29.4" rx="4" ry="3.4" fill="#fff8f0" stroke="#5a2c12" strokeWidth="0.8" strokeOpacity="0.5" />
                <ellipse cx="95.9" cy="29.5" rx="3" ry="2.9" fill="url(#lcat-iris)" stroke="#1f6d78" strokeWidth="0.5" />
                <ellipse cx="96" cy="29.6" rx="1.65" ry="2.15" fill="#1b1411" />
                <circle cx="94.85" cy="28.35" r="1.05" fill="#ffffff" />
                <circle cx="96.95" cy="30.9" r="0.48" fill="#ffffff" opacity="0.9" />
                <path d="M91.8 28 C 93.4 25.6, 97.8 25.7, 99.5 28.3" fill="none" stroke="#4a2410" strokeWidth="1.4" strokeLinecap="round" />
                <ellipse cx="106.4" cy="29.6" rx="4.3" ry="3.6" fill="#fff8f0" stroke="#5a2c12" strokeWidth="0.8" strokeOpacity="0.5" />
                <ellipse cx="106.6" cy="29.7" rx="3.2" ry="3.1" fill="url(#lcat-iris)" stroke="#1f6d78" strokeWidth="0.5" />
                <ellipse cx="106.7" cy="29.8" rx="1.75" ry="2.3" fill="#1b1411" />
                <circle cx="105.4" cy="28.5" r="1.12" fill="#ffffff" />
                <circle cx="107.8" cy="31.2" r="0.5" fill="#ffffff" opacity="0.9" />
                <path d="M101.6 28.3 C 103.4 25.5, 108.4 25.6, 110.4 28.5" fill="none" stroke="#4a2410" strokeWidth="1.45" strokeLinecap="round" />
                <path d="M102.4 31.8 C 104.2 33.2, 108 33, 109.8 31.4" fill="none" stroke="#7a3f1e" strokeWidth="0.65" strokeLinecap="round" opacity="0.6" />
              </g>
              <g className="eyes-closed">
                <path d="M92.8 30 q2.8 2.7 6 0.1 M102.8 30.2 q3.5 2.8 7.1 0" fill="none" stroke="#4a2410" strokeWidth="1.7" strokeLinecap="round" />
                <path d="M93.8 31.9 l-1 1.2 M103.8 32 l-1 1.2" fill="none" stroke="#4a2410" strokeWidth="0.9" strokeLinecap="round" />
              </g>
              {/* nose + mouth */}
              <path d="M108.8 34.7 q3 -1.5 5.6 0 q-0.7 3.7 -2.8 4.7 q-2 -1 -2.8 -4.7 Z" fill="#ff9da2" />
              <ellipse cx="110.5" cy="35.5" rx="1" ry="0.5" fill="#ffffff" opacity="0.65" />
              <path d="M111.6 39.6 q-2 1.9 -4.2 0.7 M111.6 39.6 q2 1.6 3.7 0.2" fill="none" stroke="#7d4426" strokeWidth="1.15" strokeLinecap="round" />
              {/* two-tone whiskers */}
              <g fill="none" strokeLinecap="round">
                <path d="M104.4 37.8 L 92.6 35.6 M104.9 39.7 L 93.8 41.8 M113.6 37.8 L 122.6 36 M113.6 39.9 L 122.6 42.4" stroke="#9a6238" strokeWidth="1.45" opacity="0.32" transform="translate(0 .4)" />
                <path d="M104.4 37.8 L 92.6 35.6 M104.9 39.7 L 93.8 41.8 M113.6 37.8 L 122.6 36 M113.6 39.9 L 122.6 42.4" stroke="#fffaf0" strokeWidth="0.9" />
              </g>
            </g>
          </g>
          {/* Sitting cat (idle pauses) */}
          <g className="cat-sit">
            <g className="sit-tail">
              <path d="M45 75 C 38 83, 30 86, 22 85" fill="none" stroke="#a94f16" strokeWidth="13.8" strokeLinecap="round" opacity="0.45" />
              <path d="M45 75 C 38 83, 30 86, 22 85" fill="none" stroke="url(#lcat-tail)" strokeWidth="12" strokeLinecap="round" />
              <path d="M45 75 C 38 83, 30 86, 22 85" fill="none" stroke="#b65918" strokeWidth="12" strokeDasharray="4.2 8" strokeDashoffset="2" opacity="0.62" />
              <path d="M41 79.2 C 35 83.6, 29 85.4, 23.4 84.8" fill="none" stroke="#fff1d6" strokeWidth="2.2" strokeLinecap="round" opacity="0.4" />
              <path d="M22 85 C 14 84, 9 79, 10 73 C 11 68, 16 65, 21 67" fill="none" stroke="#a94f16" strokeWidth="11.2" strokeLinecap="round" opacity="0.45" />
              <path d="M22 85 C 14 84, 9 79, 10 73 C 11 68, 16 65, 21 67" fill="none" stroke="url(#lcat-tail)" strokeWidth="9.5" strokeLinecap="round" />
              <path d="M22 85 C 14 84, 9 79, 10 73 C 11 68, 16 65, 21 67" fill="none" stroke="#b65918" strokeWidth="9.5" strokeDasharray="3.6 7.4" strokeDashoffset="1" opacity="0.62" />
              <path d="M11.8 68.4 C 14.2 65.8, 18 65.5, 21 67" fill="none" stroke="url(#lcat-cream)" strokeWidth="6.4" strokeLinecap="round" />
              <path d="M12.6 67 C 14.8 65.2, 17.8 65, 20.2 66" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
            </g>

            <g className="sit-body">
              <path d="M62 42 C 52 42, 43 46, 39 56 C 36 64, 35 75, 39 83 C 42 88.5, 48 90, 53 87 L 71 87 C 76 90, 82 88.5, 85 83 C 89 75, 88 64, 85 56 C 81 46, 72 42, 62 42 Z" fill="url(#lcat-sit-body)" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.4" strokeLinejoin="round" />
              {/* soft side shading */}
              <path d="M39 56 C 36 64, 35 75, 39 83 C 41 86.5, 45 88.5, 49 88 C 43.5 84, 40.5 75, 41.5 64 C 42.5 58, 45 52, 49 47 C 44 50, 41 53, 39 56 Z" fill="#c65a16" opacity="0.42" />
              <path d="M85 56 C 88 64, 89 75, 85 83 C 83 86.5, 79 88.5, 75 88 C 80.5 84, 83.5 75, 82.5 64 C 81.5 58, 79 52, 75 47 C 80 50, 83 53, 85 56 Z" fill="#c65a16" opacity="0.32" />
              {/* top key light on shoulders */}
              <path d="M44.6 49.6 C 47.6 46, 52.4 43.8, 57.4 43.2 M79.4 49.6 C 76.4 46, 71.6 43.8, 66.6 43.2" fill="none" stroke="#ffe9c2" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
              <ellipse cx="52" cy="51" rx="5" ry="3.4" fill="#fff2d8" opacity="0.28" />
              {/* soft side stripes */}
              <g fill="none" stroke="#c25f1c" strokeWidth="2.4" strokeLinecap="round" opacity="0.6">
                <path d="M45 50 C 43 54, 42.5 58, 44 62" />
                <path d="M40.5 63 C 38.5 67, 38.5 71, 40 75" />
                <path d="M40 77 C 39 80.5, 40 83.5, 42 86" />
                <path d="M79 50 C 81 54, 81.5 58, 80 62" />
                <path d="M83.5 63 C 85.5 67, 85.5 71, 84 75" />
                <path d="M84 77 C 85 80.5, 84 83.5, 82 86" />
              </g>
              {/* hind paws */}
              <ellipse cx="42.5" cy="87.2" rx="5.8" ry="3.3" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
              <path d="M40.6 88.6 l0 -1.8 M42.8 88.9 l0 -2" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
              <ellipse cx="81.5" cy="87.2" rx="5.8" ry="3.3" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
              <path d="M80.2 88.9 l0 -2 M82.4 88.6 l0 -1.8" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />

              {/* chest bib */}
              <path d="M53 42 C 50 45, 48 50, 48.5 55 C 50 54, 51.2 55.2, 52 57.5 C 53.5 56, 55 57.5, 56 60 C 57.5 58.2, 59.5 57.8, 61 58.4 C 61.6 57.2, 62.4 57.2, 63 58.4 C 64.5 57.8, 66.5 58.2, 68 60 C 69 57.5, 70.5 56, 72 57.5 C 72.8 55.2, 74 54, 75.5 55 C 76 50, 74 45, 71 42 C 67.5 45.6, 64.8 46.8, 62 46.8 C 59.2 46.8, 56.5 45.6, 53 42 Z" fill="url(#lcat-cream)" stroke="#c99562" strokeWidth="0.7" strokeOpacity="0.6" strokeLinejoin="round" />
              <g fill="none" stroke="#d9b388" strokeWidth="1.1" strokeLinecap="round" opacity="0.55">
                <path d="M55.5 49 C 54.8 52.5, 54.8 55.5, 56.2 58" />
                <path d="M62 48 C 61.3 52, 61.3 55, 62 58" />
                <path d="M68.5 49 C 69.2 52.5, 69.2 55.5, 67.8 58" />
              </g>

              {/* front legs */}
              <path d="M50 56.5 C 49.2 65, 49.2 76, 50 84.5 L 59.8 84.5 C 60.7 76, 60.7 65, 59.6 56.5 Z" fill="#ff9f42" stroke="#b25a1e" strokeWidth="0.85" strokeOpacity="0.45" />
              <path d="M64.4 56.5 C 63.3 65, 63.3 76, 64.2 84.5 L 74 84.5 C 74.8 76, 74.8 65, 74 56.5 Z" fill="#ff9f42" stroke="#b25a1e" strokeWidth="0.85" strokeOpacity="0.45" />
              <path d="M50 57.5 C 49.4 65, 49.4 76, 50.2 83.5 L 52.2 83.5 C 51.5 76, 51.5 65, 52.2 58.5 Z" fill="#c65a16" opacity="0.32" />
              <path d="M74 57.5 C 74.6 65, 74.6 76, 73.8 83.5 L 71.8 83.5 C 72.5 76, 72.5 65, 71.8 58.5 Z" fill="#c65a16" opacity="0.32" />
              <path d="M53.6 60.5 C 52.8 66, 52.8 73, 53.3 80 M68.4 60.5 C 69.2 66, 69.2 73, 68.7 80" fill="none" stroke="#ffe6bd" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
              <g fill="none" stroke="#c25f1c" strokeWidth="2.2" strokeLinecap="round" opacity="0.6">
                <path d="M50.8 65.5 C 54 66.7, 57.2 66.7, 59.6 65.5" />
                <path d="M50.2 75.5 C 53.8 76.7, 57.2 76.7, 60.2 75.5" />
                <path d="M64.4 65.5 C 66.8 66.7, 70 66.7, 73.2 65.5" />
                <path d="M63.8 75.5 C 66.8 76.7, 70.2 76.7, 73.8 75.5" />
              </g>

              {/* front paws */}
              <ellipse cx="54.9" cy="86.7" rx="6.3" ry="3.8" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
              <path d="M52.5 88.4 l0 -2 M54.9 88.8 l0 -2.2 M57.3 88.4 l0 -2" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
              <ellipse cx="69.1" cy="86.7" rx="6.3" ry="3.8" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.7" />
              <path d="M66.7 88.4 l0 -2 M69.1 88.8 l0 -2.2 M71.5 88.4 l0 -2" fill="none" stroke="#b98c5c" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
            </g>

            <g className="sit-head">
              <g className="sit-ear-left">
                <path d="M45.5 22 C 43.8 17, 43.8 10, 44.8 5 C 47 5.6, 48.8 6.8, 50.4 8.2 C 53.6 10.7, 56.5 13.8, 58.5 17.2 Z" fill="#ff9f42" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M48 19 C 47.3 14.5, 47.5 10.5, 48 8.5 C 51.5 11, 54.5 14, 56.5 17.5 Z" fill="url(#lcat-ear-in)" />
                <path d="M47 11 C 46.4 14, 46.5 17, 47 19" fill="none" stroke="#ffe9c4" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
              </g>
              <g className="sit-ear-right">
                <path d="M78.5 22 C 80.2 17, 80.2 10, 79.2 5 C 77 5.6, 75.2 6.8, 73.6 8.2 C 70.4 10.7, 67.5 13.8, 65.5 17.2 Z" fill="#ff9f42" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M76 19 C 76.7 14.5, 76.5 10.5, 76 8.5 C 72.5 11, 69.5 14, 67.5 17.5 Z" fill="url(#lcat-ear-in)" />
                <path d="M77 11 C 77.6 14, 77.5 17, 77 19" fill="none" stroke="#ffe9c4" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
              </g>
              {/* soft cheek fluff */}
              <path d="M45.4 25.6 C 42.2 27.6, 40.4 30.4, 40.2 33 C 42.6 32.6, 44.6 33.2, 46 34.6 C 45.6 32.2, 46 29.6, 47 27.6 Z" fill="#ffb45e" stroke="#b25a1e" strokeWidth="0.55" strokeOpacity="0.4" strokeLinejoin="round" />
              <path d="M78.6 25.6 C 81.8 27.6, 83.6 30.4, 83.8 33 C 81.4 32.6, 79.4 33.2, 78 34.6 C 78.4 32.2, 78 29.6, 77 27.6 Z" fill="#ffb45e" stroke="#b25a1e" strokeWidth="0.55" strokeOpacity="0.4" strokeLinejoin="round" />
              <path d="M62 11.5 C 53 11.5, 46 15, 43 21 C 40.5 26, 41 31.5, 44.5 35 C 45.5 37.5, 48.5 39.5, 52 40 C 54 42, 57 42.5, 59.5 41.5 C 60.5 42.5, 63.5 42.5, 64.5 41.5 C 67 42.5, 70 42, 72 40 C 75.5 39.5, 78.5 37.5, 79.5 35 C 83 31.5, 83.5 26, 81 21 C 78 15, 71 11.5, 62 11.5 Z" fill="url(#lcat-sit-head)" stroke="#b25a1e" strokeWidth="1" strokeOpacity="0.4" strokeLinejoin="round" />
              {/* soft shading + highlight */}
              <path d="M62 11.5 C 53 11.5, 46 15, 43 21 C 47 17.5, 53 15.8, 62 15.8 C 71 15.8, 77 17.5, 81 21 C 78 15, 71 11.5, 62 11.5 Z" fill="#c65c1a" opacity="0.36" />
              <ellipse cx="54.4" cy="17.6" rx="9" ry="3" fill="#fff2d8" opacity="0.4" />
              <ellipse cx="57" cy="18" rx="4.6" ry="1.6" fill="#fff5de" opacity="0.4" />
              {/* forehead M stripes */}
              <g fill="none" stroke="#c25f1c" strokeLinecap="round" opacity="0.68">
                <path d="M56 13.6 C 57.5 16, 58 19, 57.5 22" strokeWidth="2.5" />
                <path d="M62 12.6 C 61 15.5, 61 18.5, 61.8 21.5" strokeWidth="2.5" />
                <path d="M68 13.6 C 66.5 16, 66 19, 66.5 22" strokeWidth="2.5" />
                <path d="M49 15.6 C 51 17, 52.5 18.5, 53.5 20.5" strokeWidth="2" />
                <path d="M75 15.6 C 73 17, 71.5 18.5, 70.5 20.5" strokeWidth="2" />
                <path d="M44 25.6 C 46.4 26.2, 49 27, 51.4 28.2" strokeWidth="1.9" opacity="0.85" />
                <path d="M43.4 30.2 C 45.8 30.4, 48.2 31, 50.4 32.2" strokeWidth="1.9" opacity="0.85" />
                <path d="M80 25.6 C 77.6 26.2, 75 27, 72.6 28.2" strokeWidth="1.9" opacity="0.85" />
                <path d="M80.6 30.2 C 78.2 30.4, 75.8 31, 73.6 32.2" strokeWidth="1.9" opacity="0.85" />
              </g>
              {/* rosy cheeks */}
              <ellipse cx="46.6" cy="34.4" rx="4.2" ry="2.4" fill="#ff7f5e" opacity="0.22" />
              <ellipse cx="77.4" cy="34.4" rx="4.2" ry="2.4" fill="#ff7f5e" opacity="0.22" />
              {/* cream muzzle */}
              <ellipse cx="57.5" cy="37.4" rx="6" ry="4.6" fill="url(#lcat-cream)" />
              <ellipse cx="66.5" cy="37.4" rx="6" ry="4.6" fill="url(#lcat-cream)" />
              <ellipse cx="62" cy="40.2" rx="4.6" ry="2.8" fill="url(#lcat-cream)" />
              {/* eyes */}
              <g className="eyes-open">
                <ellipse cx="53.5" cy="27.4" rx="5.5" ry="4.9" fill="#fff8f0" stroke="#5a2c12" strokeWidth="1" strokeOpacity="0.5" />
                <ellipse cx="53.8" cy="27.5" rx="4.2" ry="4.3" fill="url(#lcat-iris)" stroke="#1f6d78" strokeWidth="0.6" />
                <ellipse cx="54" cy="27.6" rx="2.25" ry="2.9" fill="#1b1411" />
                <circle cx="52.25" cy="25.8" r="1.5" fill="#ffffff" />
                <circle cx="55.65" cy="29.4" r="0.68" fill="#ffffff" opacity="0.9" />
                <path d="M47.9 26.2 C 50.1 22, 56.9 22, 59.1 25.9" fill="none" stroke="#4a2410" strokeWidth="1.65" strokeLinecap="round" />
                <path d="M48.9 30.8 C 51.2 32.6, 55.8 32.5, 57.9 30.5" fill="none" stroke="#7a3f1e" strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />
                <ellipse cx="70.5" cy="27.4" rx="5.5" ry="4.9" fill="#fff8f0" stroke="#5a2c12" strokeWidth="1" strokeOpacity="0.5" />
                <ellipse cx="70.2" cy="27.5" rx="4.2" ry="4.3" fill="url(#lcat-iris)" stroke="#1f6d78" strokeWidth="0.6" />
                <ellipse cx="70" cy="27.6" rx="2.25" ry="2.9" fill="#1b1411" />
                <circle cx="68.25" cy="25.8" r="1.5" fill="#ffffff" />
                <circle cx="71.65" cy="29.4" r="0.68" fill="#ffffff" opacity="0.9" />
                <path d="M64.9 25.9 C 67.1 22, 73.9 22, 76.1 26.2" fill="none" stroke="#4a2410" strokeWidth="1.65" strokeLinecap="round" />
                <path d="M66.1 30.5 C 68.2 32.5, 72.8 32.6, 75.1 30.8" fill="none" stroke="#7a3f1e" strokeWidth="0.7" strokeLinecap="round" opacity="0.6" />
              </g>
              <g className="eyes-closed">
                <path d="M48.8 27.6 q4.6 3.4 9.4 0 M65.8 27.6 q4.6 3.4 9.4 0" fill="none" stroke="#4a2410" strokeWidth="1.9" strokeLinecap="round" />
                <path d="M50.2 30 l-1.2 1.4 M67.2 30 l-1.2 1.4" fill="none" stroke="#4a2410" strokeWidth="1" strokeLinecap="round" />
              </g>
              {/* nose + mouth */}
              <path d="M59 33.4 C 60.2 32.2, 63.8 32.2, 65 33.4 C 64.4 35.8, 63.2 37, 62 37.5 C 60.8 37, 59.6 35.8, 59 33.4 Z" fill="#ff9da2" />
              <ellipse cx="60.9" cy="33.9" rx="1.2" ry="0.55" fill="#ffffff" opacity="0.65" />
              <path d="M62 37.5 L 62 39.6 M62 39.6 C 60.4 41.2, 58.2 41, 56.6 39.8 M62 39.6 C 63.6 41.2, 65.8 41, 67.4 39.8" fill="none" stroke="#7d4426" strokeWidth="1.25" strokeLinecap="round" />
              {/* two-tone whiskers */}
              <g fill="none" strokeLinecap="round">
                <path d="M49.4 36.2 C 44.4 34.2, 39.4 33.2, 34 33.2 M49.4 38.4 C 43.8 38.1, 38.8 38.8, 34.8 40 M50.4 40.6 C 45.4 41.4, 41.4 42.9, 38.4 44.9 M74.6 36.2 C 79.6 34.2, 84.6 33.2, 90 33.2 M74.6 38.4 C 80.2 38.1, 85.2 38.8, 89.2 40 M73.6 40.6 C 78.6 41.4, 82.6 42.9, 85.6 44.9" stroke="#9a6238" strokeWidth="1.5" opacity="0.32" transform="translate(0 .45)" />
                <path d="M49.4 36.2 C 44.4 34.2, 39.4 33.2, 34 33.2 M49.4 38.4 C 43.8 38.1, 38.8 38.8, 34.8 40 M50.4 40.6 C 45.4 41.4, 41.4 42.9, 38.4 44.9 M74.6 36.2 C 79.6 34.2, 84.6 33.2, 90 33.2 M74.6 38.4 C 80.2 38.1, 85.2 38.8, 89.2 40 M73.6 40.6 C 78.6 41.4, 82.6 42.9, 85.6 44.9" stroke="#fffaf0" strokeWidth="0.95" />
              </g>
              {/* freckles */}
              <g fill="#c07a4a" opacity="0.55">
                <circle cx="52.8" cy="36.6" r="0.55" /><circle cx="51.8" cy="38.3" r="0.55" /><circle cx="52.9" cy="39.8" r="0.55" />
                <circle cx="71.2" cy="36.6" r="0.55" /><circle cx="72.2" cy="38.3" r="0.55" /><circle cx="71.2" cy="39.8" r="0.55" />
              </g>
            </g>
          </g>

          {/* Curled-up sleeping cat */}
          <g className="cat-sleeping">
            <g className="sleep-tail">
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#a94f16" strokeWidth="10.2" strokeLinecap="round" opacity="0.45" />
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="url(#lcat-tail)" strokeWidth="8" strokeLinecap="round" />
              <path d="M27 74 C 21 82, 30 88, 50 89 C 62 89.6, 72 88, 79 85" fill="none" stroke="#b65918" strokeWidth="8" strokeDasharray="4 7.6" opacity="0.62" />
              <path d="M71 88.2 C 74.4 87.6, 77 86.5, 79 85" fill="none" stroke="url(#lcat-cream)" strokeWidth="6.4" strokeLinecap="round" />
            </g>
            <g className="sleep-body">
              <path d="M22 79 C 20 65, 35 55, 58 56 C 78 57, 94 63, 97 74 C 99 84, 87 88, 64 88.5 C 42 88.5, 25 88, 22 79 Z" fill="url(#lcat-body)" stroke="#b25a1e" strokeWidth="0.95" strokeOpacity="0.4" strokeLinejoin="round" />
              <path d="M28 82 C 42 88.5, 76 88, 95 80 C 92 87.5, 72 89.6, 54 89.6 C 38 89.6, 29 86.5, 28 82 Z" fill="#bf5414" opacity="0.42" />
              <path d="M33 81 C 46 86, 72 86, 89 81 C 80 87.6, 46 88.4, 33 81 Z" fill="#ffe3ba" opacity="0.45" />
              <path d="M34 63.6 C 44 58, 62 56.6, 80 60.2" fill="none" stroke="#fff2d8" strokeWidth="2.6" strokeLinecap="round" opacity="0.56" />
              <ellipse cx="56" cy="60" rx="12" ry="2.2" fill="#fff5de" opacity="0.38" />
              <path d="M38 61 C 37 65 37 69 39 73 M49 57.5 C 48 62 48 66 50 71 M60 56.5 C 59 61 59.5 66 61.5 71 M72 58 C 71 62 71.5 66 73.5 71 M83 61 C 82 64.5 82.5 68 84 71" fill="none" stroke="#c25f1c" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
            </g>
            <ellipse cx="75" cy="85.5" rx="8.8" ry="3.6" fill="#f3d8b2" stroke="#bd8f5f" strokeWidth="0.7" />
            <ellipse cx="88" cy="84.5" rx="10" ry="4.2" fill="url(#lcat-paw)" stroke="#bd8f5f" strokeWidth="0.8" />
            <path d="M84 84.2 l0 -1.9 M88.5 84.5 l0 -2.1 M93 84.2 l0 -1.8" fill="none" stroke="#b98c5c" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
            <g className="sleep-head">
              <g className="sleep-ear-far">
                <path d="M79 63 L 81 51 L 90 59 Z" fill="#ef852c" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M82 60.5 L 82.8 55 L 87 58.8 Z" fill="url(#lcat-ear-in)" />
              </g>
              <g className="sleep-ear-near">
                <path d="M95 61 L 104 51 L 106 65 Z" fill="#ffa046" stroke="#b25a1e" strokeWidth="0.9" strokeOpacity="0.45" strokeLinejoin="round" />
                <path d="M98.5 59.5 L 103 54 L 104.3 62 Z" fill="url(#lcat-ear-in)" />
                <path d="M103.8 53.6 L 105.2 63.2" fill="none" stroke="#ffe9c4" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
              </g>
              <ellipse cx="90" cy="69" rx="14.5" ry="12" fill="url(#lcat-head)" stroke="#b25a1e" strokeWidth="1" strokeOpacity="0.4" />
              <path d="M76.4 72 C 79 77.8, 84.6 81, 90.6 81 C 96.4 81, 101.6 78.4, 104.4 73.8 C 101 79.6, 96 82, 90.4 82 C 84.4 82, 79 79, 76.4 72 Z" fill="#c65c1a" opacity="0.38" />
              <ellipse cx="85" cy="60.4" rx="7" ry="2.4" fill="#fff2d8" opacity="0.46" />
              <path d="M88.4 61.4 C 87.8 63.8, 88 66, 88.8 68.2 M94.2 60.2 C 94 62.6, 94.3 64.8, 95 67 M99.5 62.4 C 100 64.2, 100.6 66, 101.6 67.6" fill="none" stroke="#c25f1c" strokeWidth="2.3" strokeLinecap="round" opacity="0.64" />
              <ellipse cx="97.5" cy="75" rx="7.8" ry="5.8" fill="url(#lcat-cream)" />
              <ellipse cx="88.4" cy="75.6" rx="4.2" ry="3" fill="#ff7f5e" opacity="0.22" />
              <g fill="none" stroke="#4a2410" strokeLinecap="round">
                <path d="M82.4 68.6 q3.6 3.2 7.2 0.1 M91.4 69 q3.7 3.2 7.4 0" strokeWidth="1.8" />
                <path d="M83.6 71.2 l-1.2 1.3 M92.6 71.6 l-1.2 1.3" strokeWidth="0.95" />
              </g>
              <path d="M97.6 72.4 q2.9 -1.5 5.6 0 q-0.8 3.9 -2.8 4.8 q-2 -0.9 -2.8 -4.8 Z" fill="#ff9da2" />
              <ellipse cx="99.4" cy="73.4" rx="1" ry="0.5" fill="#ffffff" opacity="0.6" />
              <path d="M100.4 77.2 q-1.9 1.9 -4 0.8 M100.4 77.2 q1.9 1.5 3.5 0.2" fill="none" stroke="#7d4426" strokeWidth="1.15" strokeLinecap="round" />
              <g fill="none" strokeLinecap="round">
                <path d="M94 74.3 L 83.2 72.6 M94.5 76.2 L 84.2 78 M102 74.3 L 112 72.8 M102 76.2 L 112 78.8" stroke="#9a6238" strokeWidth="1.4" opacity="0.32" transform="translate(0 .45)" />
                <path d="M94 74.3 L 83.2 72.6 M94.5 76.2 L 84.2 78 M102 74.3 L 112 72.8 M102 76.2 L 112 78.8" stroke="#fffaf0" strokeWidth="0.9" />
              </g>
            </g>
          </g>
        </svg>
        <span className="cat-zzz"><i>z</i><i>z</i><i>Z</i></span>
      </div>
    </div>
  );
}
