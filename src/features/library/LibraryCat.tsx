/// <reference types="vite/client" />
// Cat sprites by carysaurus: https://carysaurus.itch.io/orange-tabby-sprites
import { useEffect, useRef } from "react";
import idleSheet from "../../assets/cats/orange-tabby/OrangeTabby-Idle.png";
import runSheet from "../../assets/cats/orange-tabby/OrangeTabby-Run.png";

const SIZE = 144; // 48px frames shown at 3x
const SPEED = 55; // px per second
const JUMP_TIME = 0.75; // seconds
const JUMP_REACH = 130; // how far forward a jump carries, in px
const JUMP_ARC = 60; // extra height of the leap, in px
const IDLE = { src: idleSheet, frames: 12, fps: 6 };
const WALK = { src: runSheet, frames: 6, fps: 8 };
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

interface Jump {
    from: number;
    to: number;
    fromX: number;
    toX: number;
    progress: number; // 0 to 1
}

export default function LibraryCat() {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = ref.current;
        const stage = el?.parentElement;
        if (!el || !stage) return;

        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let walking = false;
        let dir = -1;
        let shelf = 0;
        let jump: Jump | null = null;
        let x = Number.MAX_SAFE_INTEGER; // starts at the right end
        let last = performance.now();
        let until = last + rand(3000, 6000);
        let nextJump = last + rand(5000, 9000);
        let inside = false;
        let lastPoke = 0;
        let raf = 0;

        const setWalking = (next: boolean, now: number) => {
            walking = next;
            until = now + (next ? rand(4000, 9000) : rand(3000, 7000));
        };

        // Watches the pointer without covering the books, so they stay clickable
        const onMove = (e: PointerEvent) => {
            const r = el.getBoundingClientRect();
            const over =
                e.clientX > r.left + 27 && e.clientX < r.right - 27 &&
                e.clientY > r.top + 48 && e.clientY < r.bottom;
            const now = performance.now();
            if (over && !inside && !jump && now - lastPoke > 600) {
                lastPoke = now;
                if (walking) dir = -dir;
                setWalking(true, now);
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
            const here = spot(shelf);
            x = clamp(x, here.min, here.max);

            if (!jump && !calm && planks.length > 1 && now > nextJump) {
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
                    nextJump = now + rand(5000, 11000);
                    setWalking(true, now);
                }
            } else {
                if (now > until && (walking || !calm)) {
                    if (!walking) dir = Math.random() < 0.5 ? -1 : 1;
                    setWalking(!walking, now);
                }
                if (walking) x += dir * SPEED * dt;
                if (x <= here.min) { x = here.min; dir = 1; }
                if (x >= here.max) { x = here.max; dir = -1; }
            }

            const anim = jump || walking ? WALK : IDLE;
            let frame = Math.floor((now / 1000) * anim.fps) % anim.frames;
            if (jump) frame = Math.min(WALK.frames - 1, Math.floor(jump.progress * WALK.frames));
            if (calm && !walking) frame = 0;

            el.style.transform = `translate(${x}px, ${y}px) scaleX(${dir})`;
            el.style.backgroundImage = `url(${anim.src})`;
            el.style.backgroundSize = `${anim.frames * SIZE}px ${SIZE}px`;
            el.style.backgroundPosition = `${-frame * SIZE}px 0`;
        };

        window.addEventListener("pointermove", onMove);
        raf = requestAnimationFrame(tick);
        return () => {
            window.removeEventListener("pointermove", onMove);
            cancelAnimationFrame(raf);
        };
    }, []);

    return (
        <div
            ref={ref}
            aria-hidden="true"
            style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: SIZE,
                height: SIZE,
                zIndex: 4,
                pointerEvents: "none",
                imageRendering: "pixelated",
            }}
        />
    );
}