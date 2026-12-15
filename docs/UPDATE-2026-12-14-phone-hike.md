# Update notes: Dec 14, the hike laid out for a phone

Wyatt asked for bigger windows, UI and text on the phone, and a deeper zoom. He picked real phone layouts, made screen by screen, starting with the hike, then Hiker Select and packing.

**What's wrong today:** on an iPhone the 1600 × 1000 stage is drawn at 0.39×, so 13 px text comes out about 5 px.

**`70-phone-hike.md`:**
- **A phone stage** [440] tall and as wide as the phone, inside the safe areas. The map and backgrounds bleed under the notch. Text is about 2.2× today's.
- **The trail screen laid out for it:**
  - the top row: party chip, day pill, caps, log, menu;
  - the party as a strip of portraits with upright bars;
  - a turn card that opens the bag drawer;
  - a hiker's details drawer;
  - map tools, zoom, next step and END along the bottom.
- **The action wheel** at phone sizes with its labels outside the ring. The map glides so the ring fits.
- **The log and the menu** as drawers.
- **Confirmations and scavenging** with phone layouts.
- **Small pop-ups** keep their stage-px size, so they come out about twice as big.
- **The other windows** look exactly as today for now. The order for the next packages is in §9.
- **Zoom on the phone layout:** it starts at 1.4× today's, with a max of 3× (Wyatt's pick).
- **A Phone layout NEW / OLD setting.**

The words are in `70-game-text.md`. The mock-ups are in `mockups/dec14/`. The `phone-solo-*.png` files are the phone's screen alone, for opening on a phone sideways.

## Files

| In this package | Goes to |
| --- | --- |
| `70-phone-hike.md`, `70-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-14-phone-hike.md` | `docs/` |
| `mockups/dec14/*.png` (10) | `docs/mockups/dec14/` |
| `mockups/dec14/tools/dec14-phone-mock.tsx.txt` | `docs/mockups/dec14/tools/` |

No new packages and no new tools.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/70-phone-hike.md` | Dec 14: the hike laid out for a phone (phone layouts, package 1). The phone stage: [440] tall, its width from the safe area at that scale (760–1000), inside the safe areas; the map and backgrounds bleed (useWindowBox); fitPhoneStage, StageContext width/height, useStageSize, `<Stage layout="phone">` for GameScreen only when usePhoneLayout(). The trail screen: top row (party chip, day pill, caps, log, menu; extra chips under it), the party strip (106 × 68 tiles with upright bars; tap selects, tap again or hold for details), GROUP, the turn card and bag drawer (traits, carried, grid actions, bag, resources, equipped, tile), the details drawer, map tools and zoom (no fold, move or hide; no %), next step, encounter buttons, END, toasts; no side rail. The wheel: radius 122, labels outside the ring, the camera glides it into the free area, no title. The log and menu as drawers. ConfirmDialog and ScavengeWindow phone layouts; small pop-ups keep stage px; other windows in a ComputerBox as today. MAP_VIEW is the free area; phone zoom 0.3 / 0.64 / 1.4. Settings → Controls → Phone layout NEW/OLD (hitwo.phoneLayout). Mock-ups in docs/mockups/dec14/. |

## Branches, in order (one PR each)

1. `hike-light`: spec 68, if it isn't merged yet.
2. `select-tap`: spec 69, if it isn't merged yet.
3. `phone-hike`: spec 70.
4. Then spec 65's `together-relay`, if it isn't done yet.

## Checking on the iPhone

1. **The trail screen:** open a hike sideways and compare it with `phone-solo-main.png`.
2. **The strip:** tap each hiker, then tap the selected one again for their details. Hold another hiker.
3. **The turn card:** tap it to open the bag. Drag an item to a portrait.
4. **The wheel:** tap your hiker on the map. Every label should be readable, with none covering a button.
5. **Scavenge:** flip, pick a choice, and TAKE.
6. **END with someone waiting:** the confirmation.
7. **Zoom:** pinch in all the way (3× today's) and out.
8. **Settings → Controls → Phone layout → OLD,** then back to NEW.

## Screenshots for Wyatt

At 852 × 393 with touch and `?safe=59,21`, each beside its mock-up:
- the trail screen and the wheel;
- the bag drawer and a hiker's details;
- the log, the menu, and an END confirmation;
- scavenging dealt and picked;
- crafting (unchanged).

Also the trail screen at 915 × 412 and 667 × 375, and the fps numbers (spec 70 §11).
