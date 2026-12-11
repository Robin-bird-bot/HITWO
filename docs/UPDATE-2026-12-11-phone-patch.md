# Update notes: Dec 11, the phone patch (with touch reworks)

Two specs, from Wyatt playing on his iPhone. This package replaces the earlier phone-patch package (spec 63 alone): same spec 63, plus spec 64.

**`63-phone-patch.md`:**
- **Lighter effects** (on by itself in Phone mode): the swirl drawn at its chunky size, and packs that open without lag.
- **No emojis** anywhere, and a test that keeps them out.
- **Screens:** Prepare that fits a phone, the main menu's map edge to edge, no blank moment after PLAY, and fades in place of pops.
- **Controls:**
  - a smoother stick;
  - floating sticks that work on their usual spot;
  - aim with a stick in the throwing games;
  - two buttons for Pile Dive and Cliff Dive;
  - bigger buttons in Broken Trail Signs and Campfire Sing-Along;
  - a flashlight that a tap doesn't move.
- **Sideways:** full screen and locked sideways on Android, and PLAY SIDEWAYS ANYWAY for an iPhone with rotation lock on.
- **The Nightmare pass cover,** more epic.

**`64-touch-reworks.md`:**
- **Fair bears** in Abandoned Ranger Station, on computer and phone:
  - the start room always has two ways out;
  - bears wander the whole station instead of walking fixed loops;
  - bears don't stand guard, and leave a hiding hiker's area.
- **Touch reworks,** each a new pick on the pop-up's Controls tab, the old way kept as the other pick:
  - **Both ranger stations:** tap to walk, search and hide, with one LIGHT stick.
  - **Cocoa Counter:** tap a brewer or counter, then swipe.
  - **Berry Patch and Corral:** swipe to move.
  - **Leaf Raker:** drag the rake.
  - **Floor Is Lava:** hold a side, swipe to jump, tap twice to throw.
  - **Trails and Falling Rocks:** two buttons.
- **Pieces:** bigger pieces that lift above your finger (Pack It Up, Snagged Pack, Picture Puzzle, Cracked Pots), and Pack It Up turns with a second finger.

The words are in `63-game-text.md` and `64-game-text.md`. Start from an up-to-date `main` (specs 61 and 62 are merged).

## Files

| In this package | Goes to |
| --- | --- |
| `63-phone-patch.md`, `63-game-text.md`, `64-touch-reworks.md`, `64-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-11-phone-patch.md` | `docs/` |
| `mockups/dec11b/*.png` (3) | `docs/mockups/dec11b/` |
| `mockups/dec11c/*.png` (9) | `docs/mockups/dec11c/` |
| `tools/dec11-covers-v2.css.txt`, `tools/dec11-cover-layers-v2.json` | `docs/mockups/dec11/tools/` |
| `tools/zzFlow.tsx` | `docs/mockups/dec11b/tools/` |

No new packages and no new tools. The emoji test uses JavaScript's own `\p{Extended_Pictographic}`; the measuring in 63 §4 uses Chrome's Performance panel; the bear tests in 64 §2.6 are plain Vitest.

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/63-phone-patch.md` | Dec 11: the phone patch. Lighter effects (Settings → Controls, AUTO on in Phone mode): the swirl shaders drawn at their chunky size (everywhere) at 30 fps and paused when covered, pack openings with half-size canvases, fewer bits and no moving filters; no emojis (a Tri icon, ︎, and a test); Prepare one card per row on a phone; the menu's map edge to edge; no blank after PLAY on a phone (no turn wait) and fades with a loading mark; a smoother stick (a leash, four-way at 0.25, no flicker, early turns); float sticks that start on their usual spot and reach into the game; AIM TAP/STICK with THROW (Hailstorm, Ember Watch, Squirrel Theft); STEER BUTTONS/STICK (Pile Dive, Cliff Dive); bigger Traildle and Sing-Along buttons; a flashlight a tap doesn't move; Android full screen and landscape lock; PLAY SIDEWAYS ANYWAY (the app turned 90°, fromScreen); the more epic Nightmare cover (covers v2). Mock-ups in docs/mockups/dec11b/. |
| `docs/design/64-touch-reworks.md` | Dec 11: touch reworks and fairer bears. Abandoned Ranger Station (computer and phone): the start room always has 2+ doors, extraDoors 2, bears pick their next room by weights (farther likelier, not recent, not another bear's, away from a hiding hiker), no standing guard (no turnaround near doors, a 5 s safety net, leave after losing or sniffing), starts 2+ rooms away; Bountiful's rangers too; a fairness test. Per-game phone switches: stations TAP/STICKS (tap to walk, search, hide on arrival; double tap runs; one LIGHT stick that follows the walk when let go; clicks on a computer act on arrival too), Cocoa TAP/STICK (tap a spot; swipe down takes, left slides; hold brews), Berry Patch and Corral STICK/SWIPE, Leaf Raker DRAG/STICKS, Floor Is Lava TOUCH/STICK (hold a half, swipe up to jump with a lean, double tap throws), Trails and Falling Rocks BUTTONS/STICK; `screen: true` lets strip touches reach the game; bigger pieces lifted 30 px above the finger in Pack It Up, Snagged Pack, Picture Puzzle and Cracked Pots; Pack It Up turns with a second finger's swipe. New touch games will be phone-only (later). Mock-ups in docs/mockups/dec11c/. |

## Branches, in order (one PR each)

1. `phone-lighter`: 63 §1–4.
2. `phone-no-emoji`: 63 §5.
3. `phone-screens`: 63 §6–8.
4. `phone-controls-2`: 63 §9–14.
5. `station-fair-bears`: 64 §1–2 (computer and phone).
6. `phone-touch-1`: 64 §3–8 (the switches, `screen`, the stations, Cocoa, swipe, DRAG).
7. `phone-touch-2`: 64 §9–13 (Floor Is Lava, the two-button games, the pieces, Pack It Up's turn, the demo).
8. `nightmare-cover`: 63 §17 (62 is merged: swap in the Nightmare's parts).
9. `phone-fullscreen`: 63 §15–16. Last, so it can be dropped if it misbehaves. Its `fromScreen` search covers 64's touch code too.

Every number goes in `balance.ts` with `TODO(wyatt)`. Nothing is saved on a pass or in a hike (63 §18, 64 §14).

## Checking on the iPhone (after each merge)

GitHub Pages deploys `main`; open the Home Screen app (it updates itself on its next launch).
- **Lighter:** Hiker Select's swirl and opening a pack should feel smooth.
- **No emoji:** PLAY, START and Back show the game's own triangle; Dodge's hearts are pixel hearts.
- **Screens:** Sleeping Bear's Prepare (one card per row); the main menu (no dark sides); PLAY to the line-up (no blank).
- **Controls (63):**
  - Corral and Berry Patch turning;
  - Float mode from the stick's usual spot;
  - Hailstorm with AIM: STICK;
  - Pile Dive with the buttons;
  - Broken Trail Signs and the Sing-Along's pads;
  - Spooky Ghost!'s light staying put on a tap.
- **Fair bears (computer too):**
  - play Abandoned Ranger Station a few times at Tiers II and IV;
  - the first room always has two ways out;
  - hide in a locker and see the bears move on.
- **Touch reworks:**
  - both stations with TAP (tap a far locker and a desk, double tap to run, let go of LIGHT while walking);
  - Cocoa Counter with TAP (tap, swipe down, swipe left, swipe on the way);
  - Berry Patch and Corral with SWIPE;
  - Leaf Raker with DRAG;
  - Floor Is Lava with TOUCH (hold each side, swipe up-left and up-right, double tap a bat);
  - Trails and Falling Rocks with the buttons.
- **Pieces:** Pack It Up (bigger tray, the piece above your finger, turn with a second finger both ways), Snagged Pack, Picture Puzzle and Cracked Pots.
- **Sideways:**
  - turn rotation lock on, open the game upright, tap PLAY SIDEWAYS ANYWAY, allow motion, and turn the phone;
  - then try Dodge with the stick, Spooky Ghost! with the finger, the trail (tap, pinch, drag a stack), a window that scrolls, and typing a save code;
  - then one of the new TAP or SWIPE games.

## Screenshots for Wyatt

At 852 × 393 with touch, next to the mock-ups where there are any:
- **63:**
  - Prepare on a phone, before and after (`now-phone-prepare.png`);
  - the main menu, before and after (`now-phone-menu.png`);
  - Hailstorm with AIM: STICK; Pile Dive with BUTTONS; the Sing-Along's pads; Traildle's bigger signs;
  - the turn screen with PLAY SIDEWAYS ANYWAY, and the game turned inside an upright window;
  - the Nightmare cover on a pass (`cover-nightmare-epic.png`);
  - the frames-a-second numbers from 63 §4, before and after.
- **64:**
  - Abandoned Ranger Station with TAP mid-walk to a locker (`phone-station-tap.png`), and the same seed's map before and after the door fix (`now-station-one-exit.png`);
  - Cocoa Counter with TAP (`phone-cocoa-tap.png`); Berry Patch with SWIPE (`phone-berry-swipe.png`); Leaf Raker with DRAG (`phone-leaf-drag.png`); Floor Is Lava with TOUCH (`phone-lava-touch.png`);
  - Pack It Up's tray before and after, and a piece lifted (`now-pack-tray.png`, `phone-pack-turn.png`); the other three piece games (`now-phone-pieces.png`);
  - the fairness test's numbers, before and after (64 §2.6).
