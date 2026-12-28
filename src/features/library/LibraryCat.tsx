import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { cats, type CatAnimation, type CatSprite } from "./catSprites";

const SIZE = 144;
const SPEED = 55; // px per second
const JUMP_TIME = 0.75; // seconds
const JUMP_REACH = 130; // how far forward a jump carries, in px
const JUMP_ARC = 60; // extra height of the leap, in px
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

interface Jump {
  from: number;
  to: number;
  fromX: number;
  toX: number;
  progress: number; // 0 to 1
}

type Mode = "idle" | "walk" | "activity";

const spriteStyle: CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: SIZE,
  height: SIZE,
  zIndex: 4,
  pointerEvents: "none",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "0 0",
  visibility: "hidden",
  userSelect: "none",
};

function LibraryCat({ cat, index, total }: { cat: CatSprite; index: number; total: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const stage = el?.parentElement;
    if (!el || !stage) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let mode: Mode = "idle";
    let activity: CatAnimation | null = null;
    let dir = index % 2 === 0 ? 1 : -1;
    const speed = SPEED * (0.88 + (index % 5) * 0.06);
    let shelf = 0;
    let initialized = false;
    let x = Number.NaN;
    let jump: Jump | null = null;
    let last = performance.now();
    let until = last + rand(1000, 4000);
    let stateStart = last;
    let nextJump = last + rand(3500, 11000);
    let inside = false;
    let lastPoke = 0;
    let raf = 0;
    let currentAnim: CatAnimation | null = null;
    let currentFrames = 0;

    const setMode = (
      nextMode: Mode,
      nextActivity: CatAnimation | null,
      nextUntil: number,
      now: number,
    ) => {
      mode = nextMode;
      activity = nextActivity;
      until = nextUntil;
      stateStart = now;
    };

    const chooseNextState = (now: number) => {
      if (calm) {
        setMode("idle", null, now + 10000, now);
        return;
      }
      const roll = Math.random();
      if (roll < 0.5) {
        setMode("walk", null, now + rand(3000, 7000), now);
      } else if (roll < 0.85 && cat.activities.length > 0) {
        const key = cat.activities[Math.floor(Math.random() * cat.activities.length)];
        const next = cat.animations[key] ?? cat.animations.idle;
        const cycleMs = (next.frames / next.fps) * 1000;
        setMode(
          "activity",
          next,
          now + Math.max(2600, cycleMs * rand(1.2, 2.4)),
          now,
        );
      } else {
        setMode("idle", null, now + rand(2500, 6500), now);
      }
    };

    // Watches the pointer without covering the books, so they stay clickable
    const onMove = (e: PointerEvent) => {
      if (!initialized || calm) return;
      const r = el.getBoundingClientRect();
      const over =
        e.clientX > r.left + 27 && e.clientX < r.right - 27 &&
        e.clientY > r.top + 48 && e.clientY < r.bottom;
      const now = performance.now();
      if (over && !inside && !jump && now - lastPoke > 600) {
        lastPoke = now;
        if (mode === "walk") dir = -dir;
        setMode("walk", null, now + rand(4000, 9000), now);
      }
      inside = over;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const planks = stage.querySelectorAll(".shelf-plank");
      if (!planks.length) return;

      // Books can be added or deleted at any time
      shelf = Math.min(shelf, planks.length - 1);
      if (jump && Math.max(jump.from, jump.to) >= planks.length) jump = null;

      const s = stage.getBoundingClientRect();
      const spot = (i: number) => {
        const p = planks[i].getBoundingClientRect();
        return {
          min: p.left - s.left,
          max: p.right - s.left - SIZE,
          y: p.top - s.top - SIZE,
        };
      };

      if (!initialized) {
        shelf = index % planks.length;
        const start = spot(shelf);
        const catsPerShelf = Math.ceil(total / planks.length);
        const slot = Math.floor(index / planks.length);
        const fraction = catsPerShelf > 1 ? (slot + 0.5) / catsPerShelf : 0.5;
        x = start.min + (start.max - start.min) * fraction;
        initialized = true;
        if (!calm) {
          mode = index % 2 === 0 ? "walk" : "idle";
          until = now + rand(1600, 5200);
        } else {
          mode = "idle";
          until = now + 10000;
        }
        stateStart = now;
      }

      const here = spot(shelf);
      x = clamp(x, here.min, here.max);

      if (!jump && !calm && planks.length > 1 && now > nextJump && mode !== "activity") {
        // Neighbouring shelves only
        const options = [shelf - 1, shelf + 1].filter((i) => i >= 0 && i < planks.length);
        const to = options[Math.floor(Math.random() * options.length)];
        const target = spot(to);
        if (x + dir * JUMP_REACH < target.min || x + dir * JUMP_REACH > target.max) dir = -dir;
        const toX = clamp(x + dir * JUMP_REACH, target.min, target.max);
        jump = { from: shelf, to, fromX: x, toX, progress: 0 };
      }

      let y = here.y;

      if (jump) {
        jump.progress = Math.min(1, jump.progress + dt / JUMP_TIME);
        const u = jump.progress;
        const startY = spot(jump.from).y;
        const endY = spot(jump.to).y;
        x = jump.fromX + (jump.toX - jump.fromX) * u;
        y = startY + (endY - startY) * u - Math.sin(Math.PI * u) * JUMP_ARC;
        if (u === 1) {
          shelf = jump.to;
          jump = null;
          nextJump = now + rand(6000, 14000);
          setMode("walk", null, now + rand(3000, 6500), now);
        }
      } else {
        if (now > until) chooseNextState(now);
        if (mode === "walk") x += dir * speed * dt;
        if (x <= here.min) { x = here.min; dir = 1; }
        if (x >= here.max) { x = here.max; dir = -1; }
      }

      const anim = jump
        ? (cat.animations.jump ?? cat.animations.walk)
        : mode === "walk"
          ? cat.animations.walk
          : mode === "activity" && activity
            ? activity
            : cat.animations.idle;

      let frame = 0;
      if (jump) {
        frame = Math.min(anim.frames - 1, Math.floor(jump.progress * anim.frames));
      } else if (!calm) {
        frame = Math.floor(((now - stateStart) / 1000) * anim.fps) % anim.frames;
      }

      if (currentAnim !== anim) {
        el.style.backgroundImage = `url("${anim.src}")`;
        currentAnim = anim;
      }
      if (currentFrames !== anim.frames) {
        el.style.backgroundSize = `${anim.frames * SIZE}px ${SIZE}px`;
        currentFrames = anim.frames;
      }
      el.style.backgroundPosition = `${-frame * SIZE}px 0`;
      // The generated sheets sit a hair high, so nudge their paws down 1px.
      const sink = cat.pixelated ? 0 : 1;
      el.style.transform = `translate(${x}px, ${y + sink}px) scaleX(${dir})`;
      el.style.visibility = "visible";
    };

    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [cat, index, total]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={{
        ...spriteStyle,
        zIndex: 4 + (index % 3),
        imageRendering: cat.pixelated ? "pixelated" : undefined,
      }}
    />
  );
}

export default function LibraryCats({ activeCatIds }: { activeCatIds: string[] }) {
  const roaming = cats.filter((cat) => activeCatIds.includes(cat.id));
  return (
    <>
      {roaming.map((cat, index) => (
        <LibraryCat key={cat.id} cat={cat} index={index} total={roaming.length} />
      ))}
    </>
  );
}
