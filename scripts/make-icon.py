from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parent.parent

art = Image.open(ROOT / "assets" / "app-icon.png").convert("RGBA")
art = ImageOps.fit(art, (824, 824), Image.LANCZOS)

# Rounded corners, drawn at 4x for smooth edges
mask = Image.new("L", (3296, 3296), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 3295, 3295), radius=740, fill=255)
mask = mask.resize((824, 824), Image.LANCZOS)

# White behind any transparent parts of the artwork
tile = Image.new("RGBA", (824, 824), "white")
tile.alpha_composite(art)

icon = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
icon.paste(tile, (100, 100), mask)
icon.save(ROOT / "assets" / "app-icon-mac.png")
