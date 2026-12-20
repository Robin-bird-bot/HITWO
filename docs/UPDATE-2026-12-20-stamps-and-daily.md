# Update notes: Dec 20, stamps, the Daily Challenge, pass and play changes and the phone crashes

One spec, **74** (`74-stamps-daily-and-pass-and-play.md`), with its words in `74-game-text.md`.

## What Wyatt asked for, and what's in the spec

1. **Pass and play** (§1):
   - Chosen is removed; How do you take turns? has NORMAL and SERPENTINE. Old Chosen saves load as Normal.
   - **Move all can bring the other player's hikers.** That player gets a yes or no window (the real `ConfirmDialog`, in their color, with their hikers' portraits):
     - Yes brings them, and it uses their action.
     - No moves the group without them.
     - `Don't move` calls it off.
   - **Hiker Select:**
     - each spot takes only hikers unlocked on its player's pass;
     - a chip on every card names who has it;
     - GROUP BY has PLAYER (BOTH / WYATT ONLY / MOM ONLY).
2. **Endless leaves How Do You Hike?** (§2). Black Diamond's Endless stays.
3. **Stamps** (§3), from Wyatt's edited Stamps tab:
   - 26 stamps, each with tiers I–V: basic, bronze, silver, gold, prismatic.
   - Tiers come in order. Progress counts toward every tier, and a done tier waits for the one below it.
   - **Rewards:** [1]/[2]/[3]/[5]/[10] golden caps a tier, plus [3] prismatic at V, collected in the Gallery.
   - **Where they live:** the Gallery's STAMPS page in place of Patches; up to 6 shown on the pass in place of the patches row.
   - **New stamps!** at the hike's end.
   - **What counts:** no Custom, Gallery or tutorial; pass and play counts for both, with hikers' counts going to their player; dailies count as Medium.
   - **Backfill:** what the pass and Past Hikes already know counts at once.
4. **The Daily Challenge** (§4), from Wyatt's edited Daily Challenge tab, in place of Challenges:
   - **The day:**
     - one seed a day from the device's midnight;
     - a theme from his 21 kept, never one from the last 7 days;
     - 2 random biomes (no Nightmare Lands);
     - the theme's 4 hikers (locked ones play as a TRIAL), its games and 1–2 rules;
     - the same trail all day.
   - **Its own slot** on each pass.
   - **The bonus,** first summit of the day only, by level:
     - Easy [10] golden;
     - Medium [20];
     - Hard [30] + [2] prismatic;
     - Very Hard [40] + [5].
   - **Best today** for every pass on the device. No pass and play dailies.
5. **The phone crashes** (§5):
   - **The Ranger Station: found.** Its window drifts four 6400 × 1000 layers with CSS filters and `will-change`, about 2 GB of layers on a phone, to show a 1600 × 400 band.
     - The phone gets one baked 3200 × 400 band (`forest-band.webp`, about 14 MB).
     - The computer gets its four layers cropped to the band with the filters baked in.
   - **The trail's fast flick up: not reproduced.** It measured flat on memory, but the map's table layer grows to 170–210 MB zoomed in.
     - The table becomes a fixed-size wrapped layer.
     - The water pauses while panning.
     - Flings are capped.
     - Crash breadcrumbs show where the last session ended suddenly.
6. **Found while measuring** (§6): three lifted-card backgrounds (`239`, `241`, `266`) were saved without transparency, so their see-through parts are black on the lifted hiker cards and in the station. Fixed copies are in the package.

## Files

| In this package | Goes to |
| --- | --- |
| `74-stamps-daily-and-pass-and-play.md`, `74-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-20-stamps-and-daily.md` | `docs/` |
| `mockups/dec20/*.png` (14) | `docs/mockups/dec20/` |
| `tools/dec20-*.txt` (the mock page and the staging scripts) | `docs/mockups/dec20/tools/` |
| `tools/make-station-band.py` | `tools/` |
| `assets/station/forest-band.webp`, `forest-0.webp` … `forest-3.webp` (new) | `public/assets/station/` |
| `assets/cards/lift/239-forest-misty.webp`, `241-mountains-blue.webp`, `266-pine-forest-dense.webp` (replace) | `public/assets/cards/lift/` |

**Already installed:**
- `make-station-band.py` needs Pillow and numpy (the audio tools' Python has numpy; `pip install pillow` if missing).
- The baked pictures are already in the package, so the script only matters if the forest art changes.

The `.txt` files are reference only.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/74-stamps-daily-and-pass-and-play.md` | Dec 20: pass and play without Chosen (CoopOrder normal/serpentine; Chosen saves load as Normal; OrderScreen, setDayOrder, dayOrder gone); Move all brings the other player's hikers (ACTORS.moveAll is the mover only; the other player's yes/no ConfirmDialog in their color; No drops them, none left → move; Don't move); Hiker Select spots take only their player's unlocked hikers (coopUnlocks), WYATT/MOM chips on cards, GROUP BY PLAYER. Endless leaves How Do You Hike?. Stamps (26, tiers I–V basic/bronze/silver/gold/prismatic; in order, progress counts for all; rewards [1/2/3/5/10] golden + [3] prismatic at V, collected in the Gallery; Gallery STAMPS replaces Patches; up to 6 on the pass; New stamps! at the hike's end; counts in state.counters (beatenByTier, gamesBeaten, opportunities, dodgeClean via MinigameOutcome.clean, craftedByType/Tier/Ids, lowMorale, byHiker); pass.stamps with backfill from the pass and Past Hikes; no Custom/Gallery/tutorial; co-op counts by owner; dailies as Medium). The Daily Challenge replaces Challenges (day seed from local midnight; DAILY_THEMES with Wyatt's 21; no repeat in 7 days; 2 biomes, never the Nightmare Lands; hikers by theme with TRIALs; games as gamesOff; Custom twists/helpers plus noShelters, stuckLevel1, oneGame, newFaces, smallParty, steepStart, capToll, stormy; a Custom hike underneath paying usual caps; a daily slot per pass; first summit's bonus by level band; best today per pass; no co-op). Phone crashes: the station's window as one baked band on the phone (forest-band.webp) and cropped baked layers on the computer; the trail table a fixed wrapped layer, water paused while panning, flings capped, will-change only while panning; hitwo.crumbs breadcrumbs. Lifted 239/241/266 remade with alpha. SAVE_VERSION 69, PASS_VERSION 6. Mock-ups in docs/mockups/dec20/. |

## Branches, in order (one PR each)

1. **`phone-crashes`:**
   - §5 and §6: the station band and layers, the lift files, the table, the water, flings, breadcrumbs;
   - the alpha test.
   - First, because it's what stops the iPhone from crashing.
2. **`coop-changes`:** §1.
3. **`stamps`:** §3 (with §2's menu line).
4. **`daily`:** §4 and §2. It needs `stamps` for §4.9.

## Checking on the iPhone and the computer

1. **The station:**
   - On the iPhone, check in at a checkpoint and stay in the station a minute.
   - Settings → Testing's Memory line should stay low.
   - The window's forest still drifts.
   - On the computer it looks as before, without the black gaps.
2. **The trail:** zoom all the way in and flick up hard, many times. If it ever crashes, Settings → Testing shows where; COPY it to Claude.
3. **Pass and play:**
   - How do you take turns? has two cards.
   - In Hiker Select:
     - the chips;
     - GROUP BY PLAYER;
     - dropping Mom's-only hiker on your spot is refused.
   - **On the trail, Move all with one of Mom's hikers:**
     - say No, and the group goes without them;
     - again, say Yes, and they come and have acted;
     - try Don't move.
4. **Stamps:**
   - Open Gallery → Stamps on a pass with hikes: the backfill has already earned some.
   - COLLECT ALL.
   - Put 6 on the pass and look at Who's Hiking?.
   - Summit a hike and see New stamps!.
5. **Daily Challenge:**
   - How Do You Hike? → Daily Challenge.
   - Start, quit, Continue from the menu.
   - Summit it and check the bonus.
   - Summit again: ALREADY PAID TODAY.
   - Check Mom's pass shows the same daily, and the bests list both.

## Questions for Wyatt

- **The trail crash:** were you zoomed in, and where in the hike? Did the page reload, or freeze first?
- **Quick Feet's days a biome:** 9 / 8 / 7 / 7 / 6 (from the Days row's P and P+).
- **Overcome:** read as "or higher" (a Tier V win counts toward the Tier II count too).
- **Money Talks' toll:** hold [20] caps to leave biome 1 and [40] for biome 2, not spent. Or should it be paid?
- **Very Hard** dailies: Hard's dials, challenge tiers +1, and one injury less before passing out.
