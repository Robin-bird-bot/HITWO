# 70. The hike laid out for a phone (Dec 14)

Wyatt, after specs 66 and 67:

> "Finally, we need to make more of the windows, UI, and text much bigger for the phone, and you should be able to zoom in further"

His picks:
- **Real phone layouts:** a phone-shaped stage with layouts made for it, done screen by screen over a few packages. The hike comes first, then Hiker Select and packing.
- **Max zoom:** 3× today's.

This spec is the first of those packages: the phone stage, and the hike screen laid out on it.

- **Branch:** `phone-hike`, one PR. Build it after spec 68 (`hike-light`) and spec 69 (`select-tap`): it builds on 68's camera and Lighter work.
- **Numbers** in [brackets] go in `balance.ts` under `BALANCE.phone.layout` and `BALANCE.phone.hike`, with `TODO(wyatt)`.
- **The words** are in `70-game-text.md`.
- **The mock-ups** are in `docs/mockups/dec14/`. Each board shows the phone at an iPhone 15's real size (852 × 393, with its safe areas). The `phone-solo-*.png` files are the phone's screen alone, at 3×, for Wyatt to open on his phone.
  - `phone-hike.png`: the trail screen.
  - `phone-hike-wheel.png`: the action wheel.
  - `phone-hike-drawers.png`: the bag drawer and a hiker's details.
  - `phone-hike-log-confirm.png`: the trail log and a confirmation.
  - `phone-scavenge.png`: scavenging, dealt and picked.
  - `tools/dec14-phone-mock.tsx.txt`: the throwaway page that drew them, for exact sizes and colors. It isn't game code.

**Only Phone mode changes.** On a computer, nothing in this spec shows.

## 1. Why: how small it is today

- The whole game is laid out on the 1600 × 1000 stage and scaled to fit.
- An iPhone 15 sideways is 852 × 393, so the stage is drawn at **0.39×**.
- Text made 13 px for a computer comes out **about 5 px** on the phone, and a 44 px button about 17 px.
- Zooming the map can't fix the panels, the windows or the text.

## 2. The phone stage

In Phone mode, with the **Phone layout** setting on (§13), the hike screen is laid out on a **phone stage** instead of the 1600 × 1000 stage.

**Its size:**
- It is [440] stage px tall. Its width follows the phone: it's the safe area's width at that scale, kept between [760] and [1000].
- It sits inside the **safe area**, the part of the screen clear of the notch and the home bar (`usePhoneScreen().safe`, the `--safe-*` variables).
- The scale is one number: the safe area's height ÷ 440. If the width would pass 760 or 1000, the width stops there and the stage is centred.

| Phone (sideways) | Safe area | Scale | Stage width |
| --- | --- | --- | --- |
| iPhone 15 (852 × 393, sides 59, home bar 21) | 734 × 372 | 0.845 | 868 |
| Android, full screen (915 × 412) | 915 × 412 | 0.936 | 977 |
| iPhone SE (667 × 375) | 667 × 375 | 0.852 | 783 |

- `?safe=59,21` in the URL already fakes an iPhone's safe areas on a computer (dev and `?debug`). Use it for every check.
- At 0.845, the phone stage's 13 px text is **11 CSS px**: about **2.2× today's**.

**What it reaches:**
- **The map and backgrounds bleed** to the whole screen, under the notch and the home bar. They draw from `useWindowBox()` (the window in stage px), like the backdrop in 63 §7.
- **Everything else stays on the stage.**
- **Drawers and sheets:** their paper reaches the screen's edge on the side they open from, so no map peeks past them. Their contents stay on the stage.

**In code:**
- `fitPhoneStage(view, safe)` beside `fitStage` returns the scale, left, top, width and height.
- `StageContext` carries the width and height (`useStageSize()`). The 1600 × 1000 stage gives 1600 and 1000, so computer code keeps working.
- `<Stage layout="phone">` uses it. Only `GameScreen` asks for it, when `usePhoneLayout()` is true (§13). Every other screen keeps today's stage until its own package.
- **Code inside the hike that uses the stage's size reads `useStageSize()`,** not `STAGE_WIDTH` / `STAGE_HEIGHT`:
  - `DropAsk`, `HikerCard`'s previews, `Tooltip`, `TitleTips`, `TileTips`, `NightLights`, `MapWater`, `MapWeather` and `PreviewLayer`;
  - `transition`, `TutorialOverlay` and `tutorial/placement` (§12);
  - `windowLayout`'s `placeWindow`.
  - `gpsLayout` and the packing and menu files don't run inside the hike, so they stay as they are.
- **Pointer math** (`fromScreen`, `fromScreenBox`) already reads the stage's scale and offsets from `useStage()`, so it keeps working. Its tests get a phone-stage case.

**Rules for the phone layout's own parts:**
- **Text** is at least [13] stage px; body text [15].
- **Anything you tap** is at least [48] stage px on its short side, with [6] px between neighbours.
- **The edge gap** is [8] px from the stage's edge.

## 3. The trail screen on the phone stage

Mock-up: `phone-hike.png`. W is the stage's width (868 on an iPhone 15); H is 440. Positions are in stage px.

| Piece | Where | Size | What it is |
| --- | --- | --- | --- |
| **Party chip** | left 8, top 8 | 200 × 48 | Party level, its XP bar and `2 OF 4 ACTED`. A tap does what the party level does today. |
| **Day pill** | centred, top 8 | 244 × 48 | `DAY 1`, the three phase icons (the current one gold), and the weather icon. A tap on the weather opens its pop-out, as today. |
| **Caps chip** | right edge at W − 114 | 136 × 48 | The Abundance bar and caps. |
| **Trail log** | right edge at W − 60 | 48 × 48 | A book, with the new-entries count as a red badge. Opens the log drawer (§7). |
| **Menu** | right 8, top 8 | 48 × 48 | Opens the menu drawer (§7). |
| **Extra chips** | centred, top 62 | 36 tall | Only when they apply: Black Diamond's party injuries, Endless rows, the Perfection tracker. |
| **Party strip** | left 8, from top 64 | tiles 106 × 68, [6] apart | §4. |
| **GROUP** | left 8, top 362 | 106 × 52 | Picks hikers for a group, as `GroupBits`' Select does. While picking, it reads `DONE`. |
| **Turn card** | right 8, top 64 | 236 × 76 | §5. |
| **Zoom + and −** | right 8, tops 260 and 316 | 52 × 52 | Step 1.25× as today; pinch still works. |
| **Map tools** | left 124, top 380, [70] apart | 64 × 52 each | LEGEND, ROUTES, CENTRE: an icon over the word. |
| **Next step** | centred between the tools and END, top 380 | up to 300 × 52 | `NextStepButton` (READ THE INFOBOARD →, and so on). |
| **Encounter buttons** | above the next step, top 320 | 52 tall | `EncounterButtons` (Infoboard, Merchant, Trader, Hot Springs). Where the next step isn't showing, they take its place. |
| **END** | right 8, top 376 | 212 × 56 | `END MORNING` and its small line (`2 hikers haven’t acted`), or Sleep All at night. Same rules as today. |
| **Toasts and ✕ CANCEL** | centred under the top row, top 64 (top 104 under extra chips) | 52 tall | The turn note (`Tap a glowing tile…`) and the cancel button. 15 px text. |

**The map tools:**
- On the phone layout they can't be folded, moved, hidden or picked (no MAP fold, grip, gear or ✕).
- The zoom percent isn't shown.
- LEGEND's and ROUTES' pop-outs open above their buttons, at their stage-px size.

**The side rail** (`SideRail`) isn't shown on the phone layout. CENTRE and the strip (picking a hiker glides the map to them if they're off screen) take its job.

**Simple and classic:**
- The phone layout is one layout for both screen modes. It uses Simple mode's top pieces (the day pill, caps).
- The bag drawer holds `SimpleTurn` or `TurnPanel`, whichever the mode uses.

**Pop-ups on the map keep their size in stage px,** so they come out about twice today's size with no new layout. That covers tile tips, the move pop-over, cost chips, item and card previews, tooltips, the area banner, the injury flash, `WheelCard`, and the small pickers (`TacticalPick`, `StashMenu`, `StashPick`, `HikerPicker`, `DropAsk`, the night event window).
- **They're clamped inside the phone stage.**
- **A preview taller than the stage minus 16** is scaled down to fit.
- **The area banner,** if wider than W − 32, is scaled down to fit.

**Things that fly to the bag** (`TakeFly`, `Fly`, item drops) land on the turn card while the bag drawer is closed.

## 4. The party strip

Mock-up: `phone-hike.png`, left side.

**Each tile:** a paper tag [106] × [68] holding:
- **the portrait:** [56] px square, on the party color with a 3 px party-color edge;
- **three upright bars** to its right: Energy, Appetite and Morale (Stuffing for plush hikers). Each is [8] × 56, filled from the bottom in the paper stat colors.

**Its states:**
- **Selected:** the tile slides [6] px right with a 3 px party-color outline.
- **Acted:** the portrait goes grey, with a ✓ badge (22 px) at its bottom-left.
- **Out** (passed out, left the hike, checked in): grey, with a ribbon across the tile's bottom saying `PASSED OUT`, `LEFT` or `CHECKED IN` (13 px).
- **Injuries:** a small red diamond per injury at the portrait's top-left (none when unhurt).
- **Conditions:** the worst condition's dot at the portrait's top-right, colored as today, with the count. The list is in the details drawer.
- **In a group:** the turn number in a 24 px badge at the tile's top-right.
- **While dragging a pack thing:** `PackBadge` at the top-right, as today.

**When a stat changes,** the same as today's frames: the bar jumps, a pale ghost drains after it, the change floats up beside the tile (15 px), and the tile nudges on a loss.

**Taps:**
- **A tap** selects the hiker (`pickHiker`). If they're off screen, the map glides to them (250 ms).
- **A tap on the selected hiker,** or a long-press on any hiker, opens their **details drawer** (§6). A long-press doesn't select.
- **While the details drawer is open,** a tap on another tile selects them and the drawer shows them.

**Drops:** the whole tile is the drop target for giving, eating and feeding, with Phone mode's [12] px reach (60 §9). The refused shake stays.

**More than 4 hikers** (followers): the tiles shrink to share the space from top 64 to 356. That's `min(68, (292 − 6 × (n − 1)) / n)` px tall, with the portrait 12 px less. Below [48] px tall, the strip scrolls.

## 5. The turn card and the bag drawer

Mock-ups: `phone-hike.png` (the card) and `phone-hike-drawers.png` (the drawer).

**The turn card** (top right, 236 × 76) is the selected hiker's:
- **the portrait:** a 54 px circle with a party-color ring;
- **the name:** 16 px, shrunk by `fitText` down to 13 for long names;
- `MORNING TURN` (or `AFTERNOON TURN`, `NIGHT TURN`): 13 px;
- **the bag** `2/4` and **resources** `7`: small icons with numbers, 14 px;
- **a ‹ pull tab** on its right edge.

**When there's no turn to show:**
- No hiker selected: the card reads `TAP A HIKER`.
- The selected hiker is out: their status (`PASSED OUT`, `LEFT`, `CHECKED IN`).

**A tap on the card opens the bag drawer:**
- **Where:** it slides in from the right, [400] wide on the stage plus the bleed to the screen's edge, from the top down to 368, so END stays visible below it. The slide is by transform, [200] ms.
- **Header** (60 tall): the portrait, `MITCHELL’S TURN` (18 px), the phase (13 px), ✕ (48 px).
- **The body scrolls, in this order:**
  1. the trait buttons (`TraitButtons`);
  2. what they're carrying (`CarryCard`);
  3. **with the grid look only:** the actions grid, the why line, the note, and Abilities;
  4. **BAG:** cards at [84] wide, `ItemCard` compact, as today;
  5. **RESOURCES:** [64] px chips with counts;
  6. **EQUIPPED:** [84] px slots;
  7. **the tile card** (where they stand, with its Infoboard / Merchant button at 48 px).
- **More below:** when the body scrolls, the fade and `MORE BELOW ↓` from `moreBelow` show at its bottom.
- **Drags:** a drag from the bag works as today. The drawer stays open while dragging, so a drop on a portrait in the strip works.
- **It closes on:** ✕, a swipe right of [60] px on its header or body (not starting on a card), a tap on the map, opening another drawer, or picking an action that opens a window.

**The grid look** (Settings: actions as a grid): there's no wheel, so selecting a hiker opens the bag drawer, with the actions at its top.

## 6. A hiker's details drawer

Mock-up: `phone-hike-drawers.png`, right.

- **Where:** it slides out beside the strip: left [130], top 8, [404] × 424, a 200 ms slide.
- **Header ribbon:** in the party color, 60 tall. The name (20 px), the three injury diamonds (filled per injury), ✕.
- **The body scrolls.** It holds everything today's frame shows when opened with ▾ (`More`), laid out for 404 wide:
  - the portrait at [92];
  - each stat's icon, `n/max` (15 px), a 14 px bar, and its threshold line in DM Sans (13 px): `Fatigued at 3`, `Hungry at 3`, where Luck turns;
  - condition chips (36 tall, 14 px) with days left;
  - trait badges (48 px circles with their names, 12–13 px). They work as today: tap for the tooltip, use, or toggle;
  - the party's level and XP, and what they're wearing (64 px slots);
  - and the buttons today's frame has (Paths, Submit to an injury, Abandon), each 48 tall.
- **It closes on** ✕, a swipe left of [60] px, a tap on the map, or opening another drawer.

## 7. The trail log and the menu

Mock-up: `phone-hike-log-confirm.png`.

**The trail log drawer** opens from the book button:
- **Where:** from the right, the same size and slide as the bag drawer.
- **Header:** `TRAIL LOG`, the new count (`6 NEW`), ✕.
- **The body:** today's `TrailLog` entries, in today's order, in DM Sans at [15] px, with each hiker's face (30 px) where the entry is about one hiker. The day and phase headings are at 13 px.
- **Read:** opening it marks the entries seen, as expanding the log does today.
- The bottom-left log box isn't shown on the phone layout.

**The menu drawer** opens from ☰:
- **Where:** from the right, the same size and slide.
- **Contents:** today's menu pop-out (the Custom rules, SETTINGS, END THE HIKE, Main menu, its small note) as rows at least 52 tall, at 16 px.
- **Reset window layout** isn't shown: windows don't move in Phone mode.
- **The in-hike settings controls** keep their stage-px size, so they come out about twice as big.

## 8. The action wheel

Mock-up: `phone-hike-wheel.png`.

**Same wheel, phone sizes** (`BALANCE.phone.hike.wheel`):
- radius [122];
- buttons [60] / [52] / [44] (big, normal, small);
- the cost chips at 13 px, with no wrapping;
- the labels at [13] px.

**The labels sit outside the ring** so they don't cover the next button:
- beside the button for the side buttons (where the angle's sine is more than 0.5 either way);
- above it for the top one, below it for the bottom ones.

If a label would leave the free area (below), all the labels go back under their buttons, as today.

**Where it opens:**
- The **free area** is the stage minus the strip, the top row and the bottom row: x from 122 to W − 68, y from 64 to 376.
- When the wheel opens, the camera glides ([250] ms) so the hiker sits at the free area's middle across, and [172] px below its top. On an iPhone 15 that's (461, 236).
- If the camera can't get there (the map's edge), today's `fit` rule keeps the ring inside the free area.

**While it's open:**
- The map tools and the next step hide. END and the turn card stay.
- The wheel's title (`MITCHELL’S TURN`) isn't shown on the phone layout: the turn card says it.

**Taps:** a tap on an action works as today, and a tap on the map elsewhere closes the wheel.

## 9. Windows

Mock-ups: `phone-hike-log-confirm.png` (a confirmation) and `phone-scavenge.png`.

The hike's windows fall in three groups.

### 9.1 New phone layouts in this package

**Confirmations (`ConfirmDialog`):**
- **Where:** a paper card [540] wide, centred across at top [96], over a dim that covers the whole screen.
- **Words:** the title at 22 px, the message at 17 px DM Sans, `lines` at 15 px.
- **Buttons:** 56 px tall at 16 px, with the cancel on the left and the confirm (gold) on the right.
- **Extras:** `extra` (Don't ask again) gets a 36 px box. `options` are 56 px rows.
- The words and rules are as today.

**Scavenging (`ScavengeWindow`):** a full-screen sheet, the same state and rules as today with a phone layout.
- **The sheet's paper** covers the whole screen; its contents stay on the stage.
- **Header** (58 tall): the node poster's colors as its band, `SCAVENGE` (20 px) and the node icons on the left. On the right: the bonuses chip (44 tall), the hiker chip (portrait, name, the Energy or Appetite change), and a 48 px book button that opens the recipe book over the sheet.
- **The cards:** `ScavCard` at size [150], centred in a row, [12] apart, top 70.
  - With 5 or 6 cards, the size shrinks to fit the width, down to [104].
  - Past that, the row scrolls sideways.
  - Brushing, flipping, Taken, Fatigued and the NEEDED ribbon all work as today.
- **The choice or item chips:** a row under the cards (top [304]), 48 tall, 14 px, with each resource's picture. Today's chooser (`+ more` with its Appetite) is a chip in the same row.
- **Looking for** (`LookingFor`): its line goes in the footer's message spot until a card is picked.
- **Footer** (72 tall, along the bottom):
  - the message on the left (15 px DM Sans): the Abundance change once a card is picked, or `Tap a card to flip it.`;
  - then REROLL · n, FLIP ALL (or BRUSH ALL);
  - and TAKE (gold, 56 tall), with the take's full words as today.
- No ✕, as today: a card has to be taken. A Sack's second take shows DONE as today.

### 9.2 Small windows: their stage-px size

The small pickers and pop-ups in §3 keep their stage-px size, about twice today's, clamped and centred or anchored.

### 9.3 Everything else: today's look, for now

These are drawn exactly as today: on their own 1600 × 1000 box, scaled to fit the whole screen and centred.
- **Full screens:** `StationScreen`, `LoadingScreen`, `NightCamp`, `LevelUpScreen`, `CrateScreen`, `WeatherScreen`, `HikeEnd`, `CardReveal` and the revealed card, `SkillTrails`.
- **Windows:** `CraftWindow`, `TrailShopWindow`, `ChallengeWindow`, `OpportunityWindow`, `WonderWindow`, `InfoboardWindow`, `BinocularsWindow`, `ChallengeResult`, `PerfectionTrackerWindow`, `WrapWindow`, the recipe book, `TraitView` and `TrialDetails`.

**How:**
- A `ComputerBox` component: a 1600 × 1000 box inside the phone stage, scaled to fit the window box.
- It gives its children their own `StageContext` (the combined scale and offsets, so pointer math inside it is right), its own `TopLayerContext` (so their tooltips stay with them) and `useStageSize()` 1600 × 1000.

**If one of the small ones in §9.2 turns out to need the big stage,** move it to this list and say so in the PR.

**Not affected:** minigames and the challenge pop-up already draw at the phone's own size (`PhoneSheet`, the phone layer).

**Proposed order for the next packages** (Wyatt can reorder):
1. Hiker Select and packing (Wyatt's pick for next).
2. Crafting.
3. The challenge chain: the challenge window, the card reveal, the result.
4. The Infoboard.
5. The Merchant and Trader.
6. The night camp and level up.
7. The Ranger Station.
8. Crates and the weather screen.
9. The summit and Hike Abandoned.

## 10. Zoom on the phone layout

Spec 68 set the phone's max zoom to 3 on the old stage. The phone stage already draws the map about 2.15× bigger at the same zoom, so the phone layout's zoom has its own numbers (`BALANCE.phone.hike.zoom`):

| | Phone-stage zoom | Compared with today's phone at 1× |
| --- | --- | --- |
| Min | [0.3] | 0.65× |
| Start | [0.64] | 1.4× |
| Max | [1.4] | **3×** (Wyatt's pick) |

- **What the camera frames:** on the phone layout, `MAP_VIEW` is the free area (§8), not the whole stage. The map draws over the whole window, but `focusOn`, CENTRE and `clampCamera` frame the free area, so a centred hiker isn't under the strip or the turn card.
- **The old layout** (§13) keeps spec 68's numbers.
- **The land canvas** stays at 1 pixel per world pixel (`landScale`), as spec 68 says. The water and weather canvases are the window box's size in stage px, which is smaller than today's 1600 × 1000.

## 11. Motion and speed

- **Drawers** slide by transform. Under `prefers-reduced-motion` they appear with no slide.
- **The wheel's glide** uses the camera ref from spec 68 §2, not React state per frame.
- **Spec 68's Lighter rules** apply unchanged.
- **Targets at 852 × 393, 4× CPU:**
  - panning: at least spec 68's number;
  - opening and closing a drawer: at least [40] fps;
  - the wheel's glide: at least [30] fps.

## 12. The tutorial

- The tutorial's bubbles place themselves with `useStageSize()`.
- If a step points at something in a closed drawer (anything inside the bag drawer or the details), the drawer opens for that step and closes after it.
- Check every lesson's steps on the phone layout. List in the PR any step that points at something the phone layout doesn't show (the side rail, the log box, the map tools' fold or gear).

## 13. The Phone layout setting

**Settings → Controls → Phone layout:** `NEW` / `OLD`, with a small line under it (70-game-text).
- **Where:** shown only in Phone mode.
- **Storage:** `hitwo.phoneLayout`, values `new` and `old`, default `new` (a device setting, like Lighter effects).
- **`usePhoneLayout()`** is true in Phone mode with `new`.
- **OLD** is today's layout on the 1600 × 1000 stage, with spec 68's zoom. It's there to compare, and in case something on the new layout blocks a hike.
- **Saves:** no change. The setting belongs to the browser.

## 14. Tests

- **`fitPhoneStage`:**
  - the three phones in the §2 table give those scales and widths;
  - a 1200 × 440 window stops at width 1000, centred;
  - a 600 × 400 window stops at 760, centred down the screen.
- **`usePhoneLayout`:** Phone + new → true; Phone + old → false; Computer → false.
- **`fromScreen` on the phone stage and inside a `ComputerBox`:** a screen point maps to the right stage point in each.
- **Strip sizes:** 4 hikers fit at 68; 6 hikers shrink to the formula; 9 hikers scroll.
- **The wheel:**
  - each label's side for 7 and 8 actions;
  - the glide's camera target for a hiker anywhere, clamped at the map's edges;
  - the labels-under fallback when the stage is 783 wide.
- **Zoom:** the phone layout's min, start and max; the old layout keeps spec 68's.
- **Scavenging on the phone layout:**
  - 4, 5 and 6 cards fit the width with sizes between 104 and 150;
  - 7 scroll;
  - TAKE, REROLL and the chips work by tap.
- **`ConfirmDialog` on the phone layout:** both buttons work and are 56 tall.
- **Sizes:** a test reads the phone layout's CSS modules and fails on a `font-size` under 13 px, or a tap target (`button`, `[role=button]`) under 48 px on its short side.
- **The words:** the phone layout's components in Phone mode pass the existing Click → Tap words test (60 §12).

## 15. Checking

Run the dev build at 852 × 393 with touch and `?safe=59,21` (Phone mode, Lighter on).

**Screenshots** of each of these, beside its mock-up:
- the trail screen;
- the wheel open;
- the bag drawer;
- a hiker's details;
- the log;
- the menu;
- an END confirmation;
- scavenging dealt and picked;
- one window from §9.3 (crafting) to show it's as today.

**Also:**
- the trail screen at 915 × 412 (no safe area) and 667 × 375;
- the fps numbers from §11.

## 16. Claude's calls (for Wyatt to check)

1. **The stage is [440] tall,** spec 60's number. Lowering it makes everything bigger (420 is about 5% bigger) and leaves less room.
2. **The stage stays inside the safe areas;** only the map and backgrounds go under the notch and home bar. On an iPhone that costs about 120 px of width but keeps every button reachable.
3. **Zoom:** it starts at 1.4× today's, goes to 3× (your pick), and out to 0.65×.
4. **The bag drawer's order:** traits and what they carry first (they're actions), then bag, resources, equipped, and the tile last.
5. **Taps on the strip:** tap picks a hiker; tap them again (or hold any hiker) for their details.
6. **The side rail isn't on the phone.** CENTRE and the strip cover it.
7. **The wheel's labels go outside the ring,** and the wheel has no title on the phone.
8. **The map tools are fixed on the phone:** no folding, moving, hiding or picking.
9. **Windows not laid out yet look as today,** in the order in §9.
10. **A Phone layout NEW / OLD switch,** to compare and as a way back if something blocks a hike.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `70-phone-hike.md`, `70-game-text.md` | `docs/design/` |
| `mockups/dec14/*.png` | `docs/mockups/dec14/` |
| `mockups/dec14/tools/dec14-phone-mock.tsx.txt` | `docs/mockups/dec14/tools/` |
