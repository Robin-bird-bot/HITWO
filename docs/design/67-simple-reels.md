# 67. Simple reels for the packing machine (Dec 13)

Wyatt:

> "One more fix to add to package with this update, let's add a low graphical version of the starting slots. Maybe one that just uses the standard icons and cycles through them instead of spinning, but still keeps the sounds and flashy animations. This can be toggled on/off but on phone is default toggled on"

His answers:
- **What flicks by:** the item-type icons, then the reel lands on the real item.
- **Which machine:** TrailMate only. The cabinet spins as it does now.

**The work:**
- **Branch:** `simple-reels`, one PR, after spec 66's `select-light`.
- **Numbers** in [brackets] go in `BALANCE.packing.simpleReels` with `TODO(wyatt)`.
- **The words** are in `67-game-text.md`.

## 1. What Claude measured

In Chrome at 852 × 393 with touch (Phone mode), the CPU slowed 4×, on `main` at `def2b8fc`. This headless Chrome draws without a GPU, so a phone's numbers will differ, but the gaps are big.

| Packing screen | Frames a second | Worst frame |
| --- | --- | --- |
| Standing still | 25–30 | |
| A spin, as it is now | **3** | **0.8 s** |
| A spin with the blur, color fringes and blended static taken out | 3.5 | |
| A throwaway version of this spec's flicking reel | **9–11** | **0.25–0.3 s** |

**What a spin costs:** each spin builds five tall strips of about 14 symbols each. Every symbol has bright brackets with glows, a type badge, an icon and its art. The strips then move with a motion blur, and every picture in them gets two drop-shadow color fringes.

**Where the time goes:** the JavaScript is small (about 0.2 s of 3 s). Almost all of it is the browser drawing those strips. One reel showing one icon at a time is far less to draw.

## 2. The setting

| Thing | Value |
| --- | --- |
| Name | `Simple reels` |
| Choices | `AUTO`, `ON`, `OFF` |
| Kept as | `hitwo.simpleReels`, a device setting like `hitwo.lighter` |
| Default | `AUTO`, which means on in Phone mode and off on a computer |
| Where | Under `Packing machine` in the Settings that show it (the main menu's, and the packing screen's ☰), only while TrailMate is the machine |

- In `device.ts` next to Lighter effects: `SIMPLE_REELS_SETTING`, `simpleReelsOn(setting, device)` and `useSimpleReels()`.
- Like Lighter effects, but its own switch (Wyatt: it can be toggled on its own).

## 3. What changes when it's on (TrailMate only)

**While a reel spins** (`view.spin` is set), it shows one cell on the payline instead of the strip.

**It flicks through `spin.list` in order:**
- Each flick lasts [60] ms at the start, slowing to [160] ms at the end: 60 + 100 × t², where t is the share of `spin.ms` gone.
- **Items step:** each flick shows the item's type icon (`TYPE_ICON`), drawn big ([44] px, the same dark ink), in brackets of the type's color (`TYPE_COLOR`). It shows no item art, no tier mark and no small type badge.
- **Bundles step:** each flick shows the bundle's size, `×1`, `×2`, `×3`, …, or `CAPS` in gold, in the size's color (`sizeColor`). It shows no resource pictures.
- The flick pictures are made once per type and size and reused, so a flick only swaps one small cell.

**At `spin.ms` it lands:**
- The real symbol (`TrailMateSymbol`) drops in with a small bounce: up [10] px, past by [4] px, then settled, over [160] ms, by `transform` only. This echoes the strip's overshoot.
- Today's stop flash and reticle play as they do now (they follow `stopId`).
- After that the reel looks exactly as it does today, with its neighbors above and below.

**The timing doesn't change:** `useDirector` decides `spin.ms`, the longer tease spin, the stops and the sounds exactly as now. So every sound lands at the same moment, and a teased reel flicks longer.

**Kept:** everything else.
- lighting up (the CRT line);
- the stop flash and reticle, and the tease's reticle;
- the win's negative flashes and Tier II's glitch;
- the stamps, the bolts, the battery, the radar, the ticker and the LEDs;
- the jitter while spinning;
- the TV static, but plain (no `mix-blend-mode`) at [0.35] opacity.

**Dropped while it's on:**
- the strip and its motion blur;
- the red and blue fringes on the pictures (`.spinning .px`).

**How:** a small `SimpleReelCell` in `TrailMate.tsx`, used by `Reel` in place of `ReelStrip` while spinning with the setting on. Its flick index lives in its own state (a timer, cleared on unmount and when `spin` changes), so only that cell re-renders. Reduced motion: no bounce, as the strip does today.

## 4. Tests

- **The setting:**
  - kept as `hitwo.simpleReels`;
  - `AUTO` is on in Phone mode and off on a computer; `ON` and `OFF` hold either way;
  - its Settings row shows only with TrailMate.
- **The reel** (fake timers):
  - with the setting on and a spin, it draws one cell and never `ReelStrip`;
  - the flicks follow `spin.list` and slow down (60 ms, then longer);
  - an item flick shows the type's icon, and a bundle flick shows its size or CAPS;
  - at `spin.ms` it shows the result's `TrailMateSymbol`.
- **With the setting off:** the strip, as today.
- **The cabinet:** unchanged with the setting on.

## 5. Checking

**In Chrome** at 852 × 393 with 4× CPU slowdown: frames a second during a spin, before and after, in the PR. The target is at least [20] (it's 3 now).

**On the iPhone** (Home Screen app):
1. SCAN: the reels flick through item icons, each lands on its item with the usual sounds, and the flashes and stamps look as before.
2. A rescan and the bundles step behave the same way.
3. Settings → Simple reels → OFF: the real spin is back.

**On a computer:** with AUTO it spins as today. With ON it flicks.

## 6. Claude's calls

- The flick speeds ([60] → [160] ms) and the small landing bounce.
- The TV static stays, but plain. The fringes and the blur go.
- `AUTO` / `ON` / `OFF` like Lighter effects, so a computer can try it too.
