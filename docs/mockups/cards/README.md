# Card backs

- `card-backs-final.png`: the sheet Wyatt approved (Dec 4): challenges in reds, opportunities in blues, Tiers I–V.
- `backs2.html` draws them. Open it (with a local server, so the fonts load) for the sheet, or `backs2.html?one=c3` for one card at 2× (`c` challenge or `o` opportunity, then the tier 1–5). The game's `public/assets/cards/backs/*.webp` were rendered this way, with the corners rounded.
- The colors are in its `TIERS` table (background, lines, line opacity, medallion, glyph, ribbon, ribbon text, numerals and frame).
- The contours are a seeded height field traced with marching squares (seed 31 + tier for challenges, 57 + tier for opportunities), so they never cross.
- Fonts: Alfa Slab One, Pixelify Sans and DM Sans (OFL), in `fonts/`.
