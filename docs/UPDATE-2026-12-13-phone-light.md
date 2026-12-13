# Update notes: Dec 13, Hiker Select without the lag and the crash, and simple reels

On his iPhone, Wyatt found Hiker Select very laggy, and the page crashes when leaving it. Claude measured it (spec `66-hiker-select-light.md`, §1).

**What's wrong:** Hiker Select builds about 200 full cards at once (13,867 elements, 758 layers, 8 frames a second at a mid-phone speed). Each card's moving colors repaint the whole card every frame, and its art is decoded at full size (scenes 3200 × 2000, portraits 750 × 620).

**The fix:**
- **Colors moved by `transform`**, so the browser doesn't repaint the card.
- **Only the cards near the screen are built.**
- **Small copies of the card art**, made by Claude and in this package.
- **Lighter effects on a phone:** list cards hold still, with no 3D or drop shadows, and the screen change is a plain fade.

No new words for spec 66.

**Spec `67-simple-reels.md`** (Dec 13, Wyatt): a low-graphics TrailMate. While a reel spins it flicks through item-type icons in one cell, then lands on the real item. The timing, sounds, flashes and stamps stay as they are.
- A spin now drops the packing screen to 3 frames a second at a mid-phone speed; the flicking version measured 9–11.
- A new setting, `Simple reels` (AUTO, ON or OFF), with AUTO on in Phone mode.
- TrailMate only; the cabinet spins as it does now.
- The words are in `67-game-text.md`.

## Files

| In this package | Goes to |
| --- | --- |
| `66-hiker-select-light.md`, `67-simple-reels.md`, `67-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-13-phone-light.md` | `docs/` |
| `assets/portraits/list/*.webp` (45) | `public/assets/portraits/list/` |
| `assets/cards/list/*.webp` (7) | `public/assets/cards/list/` |

No new packages and no new tools.

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/66-hiker-select-light.md` | Dec 11: Hiker Select without the lag and the crash. Measured at 852 × 393: 13,867 elements, 758 layers, 8 fps at 4× CPU; the cause of the lag is the cards' drift, holoShift and holoGlare animating background-position (a whole-card repaint every frame), and the likely cause of the crash is memory (about 200 cards built, art decoded at full size). The fix: those animations by transform (every device); only cards within a screen built, kept until 2 screens away (every device); list-size art (portraits/list 400 px WebP, cards/list 800 × 500) for list and chosen cards, the originals for the lifted card; Lighter: list cards still, no 3D, no drop-shadow, and a fade in place of the iris. |
| `docs/design/67-simple-reels.md` | Dec 13: simple reels, TrailMate only. A spin measured 3 fps at 4× CPU (five tall strips with blur and fringes). Setting Simple reels (hitwo.simpleReels, AUTO/ON/OFF, AUTO on in Phone mode), under Packing machine with TrailMate. While on, a spinning reel is one cell flicking through spin.list (60 → 160 ms): item-type icons in the type's brackets, or a bundle's size/CAPS; it lands on the real symbol with a small bounce. The director's timing and sounds are unchanged; the flashes, stamps, jitter and plain static are kept; no strip, blur or fringes. |

## Branches, in order (one PR each)

1. `select-light`: spec 66. Do it before anything else that's waiting, since the phone can't get past Hiker Select.
2. `simple-reels`: spec 67.
3. If spec 65's `together-relay` isn't done yet, it comes after these.

## Checking

1. **In Chrome,** spec 66 §7's numbers and spec 67 §5's spin frames a second, before and after, in the PRs.
2. **On the iPhone** (the Home Screen app, after the deploy):
   - Hiker Select scrolls smoothly;
   - drag four hikers in, then START HIKE → packing → the hike;
   - do it three times in a row without the page reloading;
   - in packing, SCAN: the reels flick through item icons and land on the items with the usual sounds and flashes. Settings → Simple reels → OFF brings the real spin back.

## Screenshots for Wyatt

At 852 × 393, phone, before and after:
- Hiker Select at the top;
- scrolled to the middle of the list;
- a row scrolled sideways;
- with four hikers chosen.

They should look the same except that the list cards are still and have no drop shadows.

At 1600 × 1000 (computer): the same top view, to show nothing changed there.

For spec 67, at 852 × 393: a reel mid-flick on the items step and on the bundles step, a reel just landed, and the Settings row.
