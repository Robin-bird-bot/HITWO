"""Trim each item and resource icon to its drawing (44-phase-12g.md, section 9).

The item PNGs fill anywhere from half to all of their canvas, so the same box
shows some big and some small. This writes a copy of each, cropped to its
non-transparent pixels and padded back to a square with a small margin, so
`object-fit: contain` in a fixed box shows them all at about the same size.

    python3 tools/art/trim_icons.py            # writes public/assets/items/trim/ and resources/trim/

Run it again whenever art is added; the copies are committed with the art.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / "public" / "assets"
MARGIN = 0.04  # of the longer side, on every edge
ALPHA = 16  # pixels fainter than this don't count as drawing


def trim(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("RGBA")
    box = im.getchannel("A").point(lambda v: 255 if v > ALPHA else 0).getbbox()
    if not box:
        return
    art = im.crop(box)
    w, h = art.size
    side = max(w, h)
    m = round(side * MARGIN)
    out = Image.new("RGBA", (side + 2 * m, side + 2 * m), (0, 0, 0, 0))
    out.paste(art, ((side - w) // 2 + m, (side - h) // 2 + m), art)
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, optimize=True)


def main() -> None:
    for folder in ("items", "resources"):
        for src in sorted((ROOT / folder).glob("*.png")):
            trim(src, ROOT / folder / "trim" / src.name)
    print("trimmed icons written")


if __name__ == "__main__":
    main()
