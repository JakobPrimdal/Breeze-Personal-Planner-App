/// <reference types="vite/client" />
import orangeIdle from "../../assets/cats/orange-tabby/OrangeTabby-Idle.png";
import orangeRun from "../../assets/cats/orange-tabby/OrangeTabby-Run.png";

export type CatAnimationKey =
  | "idle"
  | "walk"
  | "jump"
  | "happy"
  | "groom"
  | "look"
  | "rest"
  | "blink";

export type CatActivityKey = Exclude<CatAnimationKey, "idle" | "walk" | "jump">;

export interface CatAnimation {
  src: string;
  frames: number;
  fps: number;
}

interface CatAnimations {
  idle: CatAnimation;
  walk: CatAnimation;
  jump?: CatAnimation;
  happy?: CatAnimation;
  groom?: CatAnimation;
  look?: CatAnimation;
  rest?: CatAnimation;
  blink?: CatAnimation;
}

export interface CatSprite {
  id: string;
  name: string;
  pixelated?: boolean;
  animations: CatAnimations;
  activities: CatActivityKey[];
}

// The high-resolution sheets are sliced into compact, uniform frame strips by
// scripts/make-cat-sprites.py. The generated files stay under the ignored
// src/assets/cats/ folder.
const generatedSprites = import.meta.glob(
  "../../assets/cats/sprites/*/*.png",
  { eager: true, import: "default" },
) as Record<string, string>;

function sprite(catId: string, animation: string): string {
  const path = `../../assets/cats/sprites/${catId}/${animation}.png`;
  const src = generatedSprites[path];
  if (!src) {
    throw new Error(`Missing cat sprite ${path}. Run scripts/make-cat-sprites.py.`);
  }
  return src;
}

type FrameCounts = {
  idle: number;
  walk: number;
  jump: number;
  happy?: number;
  groom?: number;
  look?: number;
  rest?: number;
  blink?: number;
};

const activityKeys: CatActivityKey[] = ["happy", "groom", "look", "rest", "blink"];

// The non-original cats play their animations much slower than the original
// orange tabby.
const GENERATED_ANIMATION_SPEED = 0.35;

function generatedCat(id: string, name: string, counts: FrameCounts): CatSprite {
  const animation = (key: CatAnimationKey, fps: number): CatAnimation | undefined => {
    const frames = counts[key];
    if (!frames) return undefined;
    return { src: sprite(id, key), frames, fps: fps * GENERATED_ANIMATION_SPEED };
  };
  const animations: CatAnimations = {
    idle: animation("idle", 3)!,
    walk: animation("walk", 4.5)!,
    jump: animation("jump", 5),
    happy: animation("happy", 3),
    groom: animation("groom", 2.5),
    look: animation("look", 2.5),
    rest: animation("rest", 2),
    blink: animation("blink", 2.5),
  };
  return {
    id,
    name,
    animations,
    activities: activityKeys.filter((key) => animations[key]),
  };
}

// The orange tabby uses its original 48px pixel-art frames; every other cat
// comes from the larger sheets and has its own frame counts.
const orangeTabby: CatSprite = {
  id: "orange-tabby",
  name: "Orange Tabby",
  pixelated: true,
  animations: {
    idle: { src: orangeIdle, frames: 12, fps: 6 },
    walk: { src: orangeRun, frames: 6, fps: 8 },
  },
  activities: [],
};

export const cats: CatSprite[] = [
  orangeTabby,
  generatedCat("brown-cat", "Fluffy", { idle: 6, walk: 4, jump: 2, happy: 7, groom: 7, look: 7, rest: 7 }),
  generatedCat("gismo-cat", "Gismo", { idle: 7, walk: 5, jump: 4, happy: 6, groom: 8, rest: 8 }),
  generatedCat("grey-kitten-cat", "Grey Kitten", { idle: 6, walk: 4, jump: 2, happy: 7, groom: 7, look: 7, rest: 7 }),
  generatedCat("grey-tabby-cat", "Grey Tabby", { idle: 7, walk: 5, jump: 4, happy: 6, groom: 8, rest: 8 }),
  generatedCat("red-fluffy-cat", "Ginger Fluffy", { idle: 6, walk: 4, jump: 2, happy: 7, groom: 7, look: 7, rest: 7 }),
  generatedCat("red-white-cat", "Ginger & White", { idle: 6, walk: 4, jump: 2, happy: 6, groom: 7, look: 7, rest: 7 }),
  generatedCat("siamese-cat", "Siamese", { idle: 6, walk: 4, jump: 2, happy: 7, groom: 7, rest: 7, blink: 7 }),
  generatedCat("tjalfe-cat", "Tjalfe", { idle: 6, walk: 4, jump: 2, happy: 7, groom: 7, rest: 7 }),
];
