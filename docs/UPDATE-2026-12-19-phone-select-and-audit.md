# Update notes: Dec 19, Hiker Select on a phone, the crash audit, the preview, and NONE by default

Wyatt, after specs 68 to 70:
- A new account should group hikers by NONE.
- On a phone, a held card's preview should be much bigger and on the left.
- Hiker Select still lags, most when dragging or scrolling a ways. The Infoboard lags.
- The game still crashes now and then.

His picks: the grouping per trail pass; the preview on the left with a LEFT/RIGHT setting; Hiker Select's phone layout in this package.

**What Claude found** (spec 71 §1): the crashes are most likely pictures, not code.
- **Gallery → Art** decodes 631 MB of posters, all 80 at full size, for small tiles.
- **The Trading Post** decodes 252 MB of pack art.
- **The Infoboard** decodes 52–72 MB of posters and freezes 1.7 s (at 4× slower) when it opens.
- **Hiker Select's lag** is layout read on every frame and every scroll: the background's size, the sidebar, the near-card check and `fitText`. Plus a 3200 × 2000 scene decoded when a card lifts.
- The JS heap stayed under 55 MB everywhere.

**`71-phone-select-and-audit.md`:**
- **Small files for small pictures:**
  - poster thumbnails (400 × 600), half-size pack art, and 1600 px lifted-card scenes, all in this package;
  - pictures decoded before they animate;
  - the Art wall and the Minigame Gallery build only what's near the screen.
- **Hiker Select without layout reads:**
  - the shader's size from its observer;
  - the sidebar and near-card watchers by `IntersectionObserver`;
  - `fitText` by `measureText`;
  - `content-visibility` on cards;
  - nothing measured during a drag.
- **Smaller fixes:**
  - the trail's reveal mask at 15 fps under Lighter, with the shorelines once at the end;
  - the menu map's loop.
- **A checklist audit** of every screen for Claude Code, with a bar (150 MB of pictures, 500 ms frames) and a Memory line in the debug panel.
- **GROUP BY and the rest kept per trail pass:** a new pass starts at NONE; existing passes keep theirs.
- **The held-card preview on a phone:**
  - it fills the left half's height;
  - the rest of the screen dims;
  - Settings → Controls → Preview side LEFT / RIGHT.
- **Hiker Select on the phone stage:**
  - the party as tiles on the left;
  - cards four across;
  - a SORT drawer;
  - a lifted card on the left with its paths and buttons readable on the right.

The words are in `71-game-text.md`. The mock-ups are in `mockups/dec19/`; the `*-solo-*.png` files are for opening on a phone sideways.

## Files

| In this package | Goes to |
| --- | --- |
| `71-phone-select-and-audit.md`, `71-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-19-phone-select-and-audit.md` | `docs/` |
| `mockups/dec19/*.png` (7) | `docs/mockups/dec19/` |
| `mockups/dec19/tools/dec19-select-mock.tsx.txt`, `dec19-measure.js.txt` | `docs/mockups/dec19/tools/` |
| `assets/posters/thumb/*.webp` (80) | `public/assets/posters/thumb/` |
| `assets/shop/packs/half/` (10 art PNGs in `art/`, plus `pack-overlay.png` and `pack-mask.png`) | `public/assets/shop/packs/half/` |
| `assets/cards/lift/*.webp` (3) | `public/assets/cards/lift/` |

No new packages and no new tools. The `.txt` files are reference only.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/71-phone-select-and-audit.md` | Dec 19: Hiker Select on a phone and the crash audit. Measured at 852 × 393, 4× CPU: decoded pictures are the crash risk (Gallery → Art 631 MB, Trading Post 252 MB, Infoboard 52–72 MB; heap under 55 MB everywhere). Small files (posters/thumb 400 × 600, shop/packs/half, cards/lift 1600 × 1000; posterFile/backgroundFile sizes), decode before animating, near-only tiles in the galleries. Hiker Select without layout reads (shader size from its ResizeObserver, IntersectionObserver for the sidebar and near cards, fitText by measureText, content-visibility, nothing during a drag). The reveal mask at 15 fps under Lighter, the menu map's loop. The audit checklist and bar (150 MB, 3× oversize, 500 ms) and a debug Memory line. ORDER/GROUP BY/per path/show locked/hidden rows on TrailPass.select (new passes NONE; old ones take the device's values once). The held-card preview on a phone: the left half, full height, a dim and a ring; Preview side LEFT/RIGHT (hitwo.previewSide). Hiker Select on the phone stage: party tiles on the left, cards at 0.52 in columns, a SORT drawer, the lifted card on the left with a readable panel. Mock-ups in docs/mockups/dec19/. |

## Branches, in order (one PR each)

1. **`phone-memory`:** spec 71 §2–9. Do it first: it's the crash fixes.
2. **`select-phone`:** spec 71 §10.
3. **`together-relay`:** spec 65, if it isn't done yet.

## Checking on the iPhone

1. **Gallery → Art:** scroll to the end and back, then go to the Shop, then start a hike. No crash.
2. **The Trading Post:** open a pack.
3. **The Infoboard:** open it, then hold a poster.
4. **Hiker Select:**
   - scroll a long way;
   - tap a card, then ADD TO PARTY;
   - drag one into a spot;
   - SORT → GROUP BY CLASS, then a row's name.
5. **Hold an item in the bag on the hike:** the preview fills the left side. Settings → Controls → Preview side → RIGHT, then hold one again.
6. **A new trail pass:** Hiker Select opens grouped by NONE. Your own pass keeps what it had.

## Screenshots for Wyatt

At 852 × 393 with touch and `?safe=59,21`, each beside its mock-up:
- the held-card preview on the hike and on packing;
- Hiker Select's list, grouped list, SORT drawer and lifted card.

Also the audit table (spec 71 §7), before and after.
