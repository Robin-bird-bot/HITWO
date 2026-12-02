# Update, December 1 (late): Phase 12f, with the score

Start after Phase 12e is merged: this builds on its cards (section 19), loading colors (17) and Alpine (16).

The changes:
- **Trail Post hiker cards:** the stamp look for the 12e card, with:
  - the game's own family marks;
  - morale as holographic text;
  - Wyatt's four watercolor backgrounds blended in;
  - a sheet-style back with vibrant mini stamps, a reading panel in the picked trait's color, and each level set apart;
  - a soft holographic shine, only while a card is hovered or moved (nothing at rest).
- **The Ranger Station's counter:**
  - a record player instead of the jukebox;
  - the paper speech bubble;
  - goods as icons with crooked hanging tags on one tabbed shelf;
  - "Drag here to sell";
  - a caps jar;
  - colored packs;
  - What's ahead as a corkboard made from the next biome's real numbers.
- **Eight new biomes:** each run picks Biome 1 from the Meadow, the Oregon Coast, the High Desert and Lake Country; Biome 2 from the Boreal Forest, the Marshland, the Painted Hills and the Autumn Hardwoods; and Biome 3 from the Alpine, Lava Lands and Glacier Fields.
- **No twists.** A biome changes only how common its nodes, weather, a few resources and its trail lines are. Each biome also gets its own weather odds.
- **The maps:**
  - the coast's ocean, the desert, Lake Country's big lakes with tiles on the water, the murky marsh, the striped hills, the red and gold hardwoods, black lava over pumice, and glacier ice with blue crevasses;
  - water that glints, ripples, laps and rolls in;
  - kayaks and waist-deep hikers on lake tiles;
  - dark boardwalks for the Marshland's paved paths.
- **The Cement Mixer and Taxi Service go,** if 12e didn't already remove them.
- **Music:** Alphys plays in the wind; Bird That Carries You moves to the summit screen.
- **The score:** seven rows (challenges passed × how many were faced, caps collected, items crafted, party level, days, injuries, hikers abandoned), each with a cap for P and a P+ past it. The targets scale with the trail, there's a letter per row and an overall grade, and P+ needs every row perfect.
- **Summit Reached:** a climb to the summit, the flag, the title dropping in, the rows typing, counting and stamping, the overall grade, and fireworks. It comes in **two looks, and Wyatt picks one:** pixel art in the title screen's style, or painted in the trail map's style (section 12). Build only the one he picks.
- **Hike Abandoned:** the same tally on a red, scanlined screen, graded F− to F++, in the same look as Summit Reached.

The spec is `43-phase-12f.md`.

## Files

| From this package | To | What |
| --- | --- | --- |
| `43-phase-12f.md` | `docs/design/` | The spec: 9 sections |
| `UPDATE-2026-12-01-phase-12f.md` | `docs/` | This file |
| `art/cards/backgrounds/` | `public/assets/cards/backgrounds/` | Wyatt's four watercolor backgrounds, 1600 × 1000 with see-through skies (section 1) |
| `art/map/palettes.json` | `public/assets/map/palettes.json` | Replaces it: 12e's file with eight new palettes (section 6) |
| `art/map/stamps/` | `public/assets/map/stamps/` | Recolored stamps for `coast`, `desert`, `marsh`, `painted`, `hardwoods`, `lava`, `glacier` |
| `art/map/biome-names.json` | merge into `public/assets/map/oregon-names.json` under `biomes` | Place names for the new biomes (section 6) |
| `art/audio/music/` | `public/assets/audio/music/` | `ut-alphys.mp3` and `.ogg`, and the manifest with wind on Alphys and the new `summit` piece (section 10) |
| `mockups/phase-12f/` | `docs/mockups/phase-12f/` | Pictures and clips, the working prototypes (`prototype/`: cards, `water/`, and `summit/` with `score.js`, the pixel `index.html` and the painted `painted.html` with its stamps), and the station page (`station/`) |
| `reference/biome-maps.patch` | – (don't commit) | The tested map change for sections 6 and 8 |

`reference/biome-maps.patch` applies on `main` (38365fe) **after 12e's** `alpine-snow.patch` and `weather-overcast-heat.patch`, with 12e's `palettes.json`. If 12e's real code moved things, adapt it rather than forcing it.

With it in, a dev build shows any new map with `?mapPalette=coast` (or `desert`, `lakes`, `marsh`, `painted`, `hardwoods`, `lava`, `glacier`), before a run can roll the biome. The map's corner box still says MEADOW then; `mockups/phase-12f/maps/` were made this way.

The only test failures with it are 12e's known ones: `sim.test.ts` still expects 520 rain drops.

## Order (one branch each, from `main` once 12e is in)
1. **`phase-12f-biomes`:**
   - the slots, `runBiomes`, the save bump and the readers of `BALANCE.run.biomes` (section 4);
   - `src/content/biomes.ts`;
   - the node, weather, resource and trail-line numbers, and the forecast redraw at check-in (5);
   - the Cement Mixer and Taxi Service, if still there (9).
2. **`phase-12f-maps`:**
   - the patch, the palettes, stamps and names (6);
   - the loading colors, leaves and Infoboard colors (6);
   - the water layer and lake tiles (7);
   - the boardwalks and their Legend row (8).
3. **`phase-12f-cards`:** the Trail Post look (1) and the hover shine (2).
4. **`phase-12f-station`:** the counter, the record player, the packs and the corkboard (3).
5. **`phase-12f-score`:**
   - the music (10);
   - the tally and `score.ts` (11);
   - Summit Reached and Hike Abandoned with their sounds (12, 13), in the look Wyatt picked.

## Screenshots for Wyatt
- **The cards:**
  - the list with no tree picked (drifting);
  - a party spot with a tree picked;
  - the morale pill hovered;
  - a card at rest (no shine), one hovered, and one lifted mid-sweep;
  - a back with a 4-level step open.
- **The station:** the shop on ALL and on BLUEPRINTS, a good hovered with its full card, and What's ahead for each kind of next biome.
- **One run of each new biome,** with the whole map on: the Oregon Coast, the High Desert, Lake Country (with a tile on a lake and a hiker in a kayak), the Marshland (with a boardwalk walked), the Painted Hills, the Autumn Hardwoods, Lava Lands and Glacier Fields.
- **The loading screen** for each new biome.
- **A scavenge in the Painted Hills** showing "Painted Hills: Bones more likely".
- **Summit Reached** at each Biome 3, with the debug samples (strong, perfect and P+), plus a short screen recording of the whole sequence.
- **Hike Abandoned** with an F+ or F++.
- **A minute of wind** on the trail with Alphys looping.

## When it's done
Send a short list of anything left undone. Flag anything the patch, the prototype or the numbers got wrong.
