#!/usr/bin/env python3
"""Build compact, uniform sprite strips from the high-resolution cat sheets.

The source art in src/assets/cats/<cat>/ is a set of wide PNG strips with
different frame sizes and counts per animation. This script detects each cat
frame, trims the empty space, scales every cat consistently, and writes square
frame cells into src/assets/cats/sprites/<cat>/<animation>.png so the app can
play every cat with one simple background-position animation.

Usage:
    python3 -m pip install pillow numpy
    python3 scripts/make-cat-sprites.py

The orange tabby uses its original 48px pixel-art strips and is left untouched.
"""

from collections import deque
from pathlib import Path
import shutil

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
CATS_DIR = ROOT / "src" / "assets" / "cats"
OUT_DIR = CATS_DIR / "sprites"

CELL = 256
PADDING = 8
ALPHA_MIN = 24
SKIP_CATS = {"orange-tabby"}


def label_mask(mask: np.ndarray) -> list[dict]:
    """Label connected components using run-length encoding per row."""
    height, width = mask.shape
    parent: list[int] = []

    def find(a: int) -> int:
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    all_runs: list[tuple[int, int, int, int]] = []
    previous: list[tuple[int, int, int]] = []

    for y in range(height):
        row = mask[y]
        if not row.any():
            previous = []
            continue
        padded = np.concatenate(([False], row, [False]))
        diff = np.diff(padded.astype(np.int8))
        starts = np.flatnonzero(diff == 1)
        ends = np.flatnonzero(diff == -1) - 1
        current: list[tuple[int, int, int]] = []
        j = 0
        for start, end in zip(starts.tolist(), ends.tolist()):
            label = len(parent)
            parent.append(label)
            while j < len(previous) and previous[j][1] < start - 1:
                j += 1
            k = j
            while k < len(previous) and previous[k][0] <= end + 1:
                union(label, previous[k][2])
                k += 1
            current.append((start, end, label))
            all_runs.append((y, start, end, label))
        previous = current

    components: dict[int, dict] = {}
    for y, start, end, label in all_runs:
        root = find(label)
        comp = components.get(root)
        if comp is None:
            components[root] = {
                "runs": [(y, start, end)],
                "bbox": [start, y, end, y],
                "area": end - start + 1,
            }
        else:
            comp["runs"].append((y, start, end))
            box = comp["bbox"]
            box[0] = min(box[0], start)
            box[1] = min(box[1], y)
            box[2] = max(box[2], end)
            box[3] = max(box[3], y)
            comp["area"] += end - start + 1

    return list(components.values())


def mask_from_runs(runs: list[tuple[int, int, int]], bbox: list[int]) -> np.ndarray:
    x0, y0, x1, y1 = bbox
    mask = np.zeros((y1 - y0 + 1, x1 - x0 + 1), dtype=bool)
    for y, start, end in runs:
        mask[y - y0, start - x0 : end - x0 + 1] = True
    return mask


def split_touching_frames(comp: dict) -> list[dict]:
    """Split a component that contains two cat frames touching each other.

    Erode the silhouette so the bodies become separate seeds, then assign
    every original pixel to the nearest seed within the silhouette (a
    geodesic watershed). This keeps both cats' overlapping tails intact.
    """
    x0, y0, x1, y1 = comp["bbox"]
    region = mask_from_runs(comp["runs"], comp["bbox"])
    region_img = Image.fromarray((region * 255).astype(np.uint8))
    eroded = np.array(region_img.filter(ImageFilter.MinFilter(9))) > 0
    seeds = sorted(label_mask(eroded), key=lambda c: c["area"], reverse=True)
    if len(seeds) < 2:
        return [comp]

    labels = np.full(region.shape, -1, dtype=np.int8)
    queue: deque[tuple[int, int]] = deque()
    for label_id, seed in enumerate(seeds[:2]):
        for sy, sx0, sx1 in seed["runs"]:
            for x in range(sx0, sx1 + 1):
                labels[sy, x] = label_id
                queue.append((sy, x))

    height, width = region.shape
    while queue:
        y, x = queue.popleft()
        current = labels[y, x]
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if (
                0 <= ny < height
                and 0 <= nx < width
                and region[ny, nx]
                and labels[ny, nx] == -1
            ):
                labels[ny, nx] = current
                queue.append((ny, nx))

    pieces: list[dict] = []
    for label_id in range(2):
        piece_mask = labels == label_id
        ys, xs = np.nonzero(piece_mask)
        if len(xs) == 0:
            continue
        px0, px1 = int(xs.min()) + x0, int(xs.max()) + x0
        py0, py1 = int(ys.min()) + y0, int(ys.max()) + y0
        runs: list[tuple[int, int, int]] = []
        for ry in range(piece_mask.shape[0]):
            row = piece_mask[ry]
            if not row.any():
                continue
            padded = np.concatenate(([False], row, [False]))
            diff = np.diff(padded.astype(np.int8))
            for sx0, sx1 in zip(
                np.flatnonzero(diff == 1).tolist(),
                (np.flatnonzero(diff == -1) - 1).tolist(),
            ):
                runs.append((ry + y0, sx0 + x0, sx1 + x0))
        pieces.append(
            {
                "runs": runs,
                "bbox": [px0, py0, px1, py1],
                "area": int(piece_mask.sum()),
            }
        )

    pieces.sort(key=lambda c: c["bbox"][0])
    return pieces


def extract_frames(path: Path) -> list[dict]:
    image = Image.open(path).convert("RGBA")
    alpha = np.array(image.getchannel("A"))
    components = label_mask(alpha > ALPHA_MIN)
    largest = max(c["area"] for c in components)
    main_threshold = largest * 0.12
    mains = sorted(
        (c for c in components if c["area"] >= main_threshold),
        key=lambda c: c["bbox"][0],
    )
    smalls = [c for c in components if c["area"] < main_threshold]

    widths = sorted(c["bbox"][2] - c["bbox"][0] + 1 for c in mains)
    median_width = widths[len(widths) // 2]
    frames: list[dict] = []
    for comp in mains:
        width = comp["bbox"][2] - comp["bbox"][0] + 1
        if width > median_width * 1.5:
            frames.extend(split_touching_frames(comp))
        else:
            frames.append({"runs": list(comp["runs"]), "bbox": list(comp["bbox"])})

    # Shadows, Zzz marks and detached mouths belong to the nearest cat frame.
    for small in smalls:
        sx0, _, sx1, _ = small["bbox"]

        def distance(frame: dict) -> tuple[int, int]:
            fx0, _, fx1, _ = frame["bbox"]
            gap = max(0, fx0 - sx1, sx0 - fx1)
            center_delta = abs((sx0 + sx1) / 2 - (fx0 + fx1) / 2)
            return (gap, int(center_delta))

        owner = min(frames, key=distance)
        owner["runs"].extend(small["runs"])
        box = owner["bbox"]
        box[0] = min(box[0], small["bbox"][0])
        box[1] = min(box[1], small["bbox"][1])
        box[2] = max(box[2], small["bbox"][2])
        box[3] = max(box[3], small["bbox"][3])

    frames.sort(key=lambda c: c["bbox"][0])
    return [{"image": image, **frame} for frame in frames]


def render_strip(frames: list[dict], scale: float) -> Image.Image:
    strip = Image.new("RGBA", (CELL * len(frames), CELL), (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        x0, y0, x1, y1 = frame["bbox"]
        crop = np.array(frame["image"].crop((x0, y0, x1 + 1, y1 + 1)))
        mask = mask_from_runs(frame["runs"], frame["bbox"])
        crop[~mask, 3] = 0
        piece = Image.fromarray(crop, "RGBA")
        new_w = max(1, round(piece.width * scale))
        new_h = max(1, round(piece.height * scale))
        piece = piece.resize((new_w, new_h), Image.Resampling.LANCZOS)
        left = index * CELL + (CELL - new_w) // 2
        # Sit the paws directly on the shelf: no transparent gap at the bottom.
        top = CELL - new_h
        strip.alpha_composite(piece, (left, top))
    return strip


def animation_targets(filename: str, frame_count: int) -> list[tuple[str, list[int]]]:
    name = filename.lower()
    indexes = list(range(frame_count))
    if "sitting-idle" in name:
        return [("idle", indexes)]
    if "walking" in name:
        walk_count = 5 if frame_count == 9 else 4
        return [
            ("walk", indexes[:walk_count]),
            ("jump", indexes[walk_count:]),
        ]
    if "blinking" in name:
        return [("blink", indexes)]
    if "looking-around" in name:
        return [("look", indexes)]
    if "grooming" in name:
        return [("groom", indexes)]
    if "happy" in name:
        return [("happy", indexes)]
    if "resting" in name:
        return [("rest", indexes)]
    raise ValueError(f"Unrecognised cat animation file: {filename}")


# Some source sheets draw the same cat at a different zoom (most noticeably the
# "happy" sheets of the combined-sheet cats). These multipliers bring every
# animation back to the cat's idle size so the cat does not grow or shrink when
# it changes activity.
ANIMATION_SCALE = {
    "brown-cat": {"jump": 0.96, "groom": 0.99, "happy": 0.98, "look": 0.97, "rest": 0.99},
    "gismo-cat": {"walk": 1.13, "jump": 1.13, "groom": 0.88, "happy": 0.69, "rest": 0.98},
    "grey-kitten-cat": {"walk": 1.05, "jump": 1.01, "groom": 1.06, "happy": 1.02, "look": 1.01, "rest": 1.05},
    "grey-tabby-cat": {"walk": 1.26, "jump": 1.27, "groom": 0.94, "happy": 0.82, "rest": 1.16},
    "red-fluffy-cat": {"groom": 1.06, "happy": 1.03, "look": 1.02},
    "red-white-cat": {"walk": 1.02, "jump": 1.01, "look": 0.99, "rest": 1.01},
    "siamese-cat": {"walk": 0.99, "jump": 0.94, "groom": 0.93, "happy": 0.96, "rest": 0.99},
    "tajlfe-cat": {"walk": 1.07, "jump": 1.08, "groom": 0.91, "happy": 0.89, "rest": 1.13},
}

# Small size tweaks so the cats are not all exactly the same build.
CAT_HEIGHT_SCALE = {
    "grey-kitten-cat": 0.92,  # a little smaller
    "gismo-cat": 0.93,        # slightly smaller
    "tajlfe-cat": 1.24,       # a little bigger
}


def median(values: list[float]) -> float:
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2


def orange_idle_height() -> float:
    """Median idle height of the original pixel-art cat, in cell pixels."""
    image = Image.open(CATS_DIR / "orange-tabby" / "OrangeTabby-Idle.png").convert("RGBA")
    alpha = np.array(image.getchannel("A"))
    cell = image.height
    heights = []
    for x0 in range(0, image.width, cell):
        rows = np.flatnonzero((alpha[:, x0 : x0 + cell] > 24).any(axis=1))
        if len(rows):
            heights.append(rows[-1] - rows[0] + 1)
    return median(heights) / cell * CELL


def main() -> None:
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True)
    target_height = orange_idle_height()

    for cat_dir in sorted(p for p in CATS_DIR.iterdir() if p.is_dir()):
        if cat_dir.name in SKIP_CATS or cat_dir.name == OUT_DIR.name:
            continue
        sheets = []
        max_w = max_h = 1
        for path in sorted(cat_dir.glob("*.png")):
            frames = extract_frames(path)
            sheets.append((path, frames))
            for frame in frames:
                x0, y0, x1, y1 = frame["bbox"]
                max_w = max(max_w, x1 - x0 + 1)
                max_h = max(max_h, y1 - y0 + 1)

        scale = min((CELL - 2 * PADDING) / max_w, (CELL - 2 * PADDING) / max_h)
        # Match every cat's idle height to the original orange tabby.
        idle_heights = []
        for path, frames in sheets:
            for animation, indexes in animation_targets(path.name, len(frames)):
                if animation == "idle":
                    idle_heights = [
                        frames[i]["bbox"][3] - frames[i]["bbox"][1] + 1 for i in indexes
                    ]
        scale *= target_height / (median(idle_heights) * scale)
        scale *= CAT_HEIGHT_SCALE.get(cat_dir.name, 1.0)
        out_cat = OUT_DIR / cat_dir.name
        out_cat.mkdir(parents=True, exist_ok=True)
        summary = []
        for path, frames in sheets:
            for animation, indexes in animation_targets(path.name, len(frames)):
                selected = [frames[i] for i in indexes]
                animation_scale = scale * ANIMATION_SCALE.get(cat_dir.name, {}).get(animation, 1.0)
                render_strip(selected, animation_scale).save(
                    out_cat / f"{animation}.png", optimize=True
                )
                summary.append(f"{animation}={len(selected)}")
        print(f"{cat_dir.name}: {', '.join(summary)}")


if __name__ == "__main__":
    main()
