# Update, December 7, part 2: difficulty levels, the Storm, Black Diamond, the hike graph, the food audit and smaller sun spots

Start from `main` **after all of spec 53's branches are merged**.
- The spec is `54-difficulty-storm-and-food.md`.
- The words are `54-game-text.md` (a copy of the Game Text doc's **New: Dec 7, part 2** tab).

**Not in this update:**
- **Custom mode** (still COMING SOON; the Storm becomes one of its rules later).
- **Endless.**
- **The tutorial's polish** (on hold).

The changes:

- **The food audit:** eleven foods changed, mostly more bites.
  - Butterfinger drops to Tier I.
  - Old Spaghetti Factory makes each hiker Happy on their first bite.
- **Four levels:** Easy, Medium, Hard and **Black Diamond** (Nightmare renamed).
  - They're picked on a new **How Hard?** window. It has wide color buttons with trail-sign marks, and a pane showing:
    - the length and tiles a biome;
    - pictures for injuries, challenge density and starting tier;
    - added challenges on Hard and Black Diamond;
    - a trail map whose picked trail goes solid in the level's color.
  - The map is painted by default, with Bold and Bold color as a setting.
  - Easy and Medium are **2 biomes**, or **3 at full length**. Hard and Black Diamond are 3.
  - Each level has its own share of challenge tiles, challenge tiers, packing items, Luck, finds, night events, Woods Monster odds and shop prices. On Black Diamond, hikers also lose 1 Appetite every phase.
  - Black Diamond opens after a Hard summit.
- **Scores and length:** targets scale with length, a full-length bonus, and bests kept by level and length.
- **Injuries:** the injury that passes a hiker out is the 4th on Easy, the 3rd on Medium, the 2nd on Hard and the 1st on Black Diamond.
- **The Storm** (Hard's Biome 3; every biome on Black Diamond):
  - It's a blanket of painted clouds that moves up a row each morning (2 in Black Diamond's Biome 3).
  - Hikers caught in it show above the clouds, fainter, and get **Lost**: 3 the first time, +1 for every phase in it after. Each phase costs 1 Energy for each Lost.
- **Black Diamond's score:** rows climbed as one number, drawn on a trail line, plus challenges beaten and items crafted.
  - It has its own tracker on How Hard?.
  - Past Hikes shows it.
- **How the Hike Went:** a line graph of the hike, phase by phase, a line per hiker. Up to 4 tabs can be open on the same axis, hikers can be hidden, and each phase has notes on what happened.
- **Dodge's sun spots:** about half the size and fainter.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `54-difficulty-storm-and-food.md` | `docs/design/` | The spec |
| `54-game-text.md` | `docs/design/` | The words |
| `UPDATE-2026-12-07-difficulty.md` | `docs/` | This file |
| `art/map/storm/storm-field.png`, `storm-front.png` | `public/assets/map/storm/` | The storm's cloud tiles (54 §6.4) |
| `art/ui/how-hard-map.png`, `how-hard-map-neutral.png`, `how-hard-map-color.png` | `public/assets/ui/` | How Hard?'s trail map land, drawn at 2× (54 §5.3): Painted (the default), Bold and Bold color |
| `mockups/how-hard-*.png` | `docs/mockups/dec7b/` | How Hard? on Medium (normal), Easy (full), Hard and Black Diamond (the tracker), plus Hard on Bold and Medium on Bold color |
| `mockups/storm-map.png`, `storm-clouds-sample.png` | `docs/mockups/dec7b/` | The storm on the map, and the cloud tiles put together |
| `mockups/black-diamond-board.png` | `docs/mockups/dec7b/` | Past Hikes with Black Diamond badges and its board |
| `mockups/hike-graph.png` | `docs/mockups/dec7b/` | How the Hike Went (sample data) |
| `mockups/dodge-heat-smaller.png` | `docs/mockups/dec7b/` | The sun spots before and after |
| `mockups/tools/zzMock.tsx`, `storm_clouds.py`, `map_art.py`, `map_bold.py`, `trails.ts`, `sunspots.py` | `docs/mockups/dec7b/tools/` | How the mock-ups and art were made. `trails.ts` holds the three trails' points. The `.tsx` is a throwaway route, not for `src/`; its trail map, trail line and graph SVG are a fair start for the real ones. |

**CLAUDE.md's table, add:**

`| docs/design/54-difficulty-storm-and-food.md | Dec 7, part 2: the food audit (eleven foods, Butterfinger to Tier I), four levels (Easy, Medium, Hard, Black Diamond) picked on How Hard? with its trail map, 2- or 3-biome Easy and Medium with length scoring, per-level knobs and injury limits, the Storm as clouds and Lost, Black Diamond scored in rows climbed, How the Hike Went (the hike graph), smaller sun spots, and the rules for building with levels (mock-ups in docs/mockups/dec7b/). |`

## Branches

Each is a PR of its own, in this order:

1. **`food-audit`:** section 1.
2. **`difficulty-levels`:** sections 2, 3 and 4, and the Nightmare → Black Diamond rename.
   - This is the engine side: the dials, length, `sectionRows` saved, the injury limit and the score's length rules.
3. **`how-hard`:** section 5: the window, trail map (and its look setting), tracker, locks, the slot tag, and remembering the level and length.
4. **`storm`:** section 6 (with the cloud art).
5. **`black-diamond-score`:** section 7.
6. **`sun-spots`:** section 8. Fold it into 53's `dodge-floors-and-weather` if that isn't merged yet.
7. **`hike-graph`:** section 9.

Read section 10 before starting: it's the rule for building with levels from now on.

After each PR: `npm test`, `npx tsc -b`, `npm run lint`.

Raise `SAVE_VERSION` with a migration wherever saved state changes. An old save keeps today's Medium:
- 3 biomes (`length` `'full'`);
- `sectionRows` 5;
- injury limit 3;
- `rules.storm` `'off'`;
- `lost` 0, `beaten` 0;
- `history` empty.

Also:
- `'nightmare'` becomes `blackDiamond`;
- the Old Spaghetti Factory and Meatball Soup cards' new memory;
- the pass's `lastDifficulty`, `lastLength`, `summitsBy`, `bestBy`, `bestBlackDiamond` and tries.

## Screenshots for Wyatt

- **Foods:** the eleven cards at Quality 3, and Butterfinger in a Tier I shop.
- **How Hard?:**
  - each level beside its mock-up;
  - the three map looks;
  - Medium switching from normal to full (the start mark moving);
  - Black Diamond locked, and with a few tries;
  - a slot with its tag.
- **Each level's first map:** Easy's 5 rows and Medium's 7, and the injury diamonds (4, 3, 2, 1).
- **The packing machine's line** on Easy and on Black Diamond with 4 hikers.
- **A full-length Medium summit board** with its `FULL LENGTH +5` line.
- **The storm:**
  - the first-time notice;
  - the clouds on a biome's second morning;
  - a hiker caught (above the clouds, faint), with the log line and LOST chip;
  - the hidden line in hiker info after they get out;
  - Black Diamond's Biome 3 moving 2 rows.
- **Black Diamond:** the Hike Abandoned board with its trail line, a NEW BEST, and its Past Hikes row.
- **How the Hike Went:**
  - one tab;
  - three tabs open on one axis (solid, dashed, dotted);
  - a hiker hidden;
  - a phase pointed at;
  - the table.
- **Dodge:** the heat wave with the smaller sun spots.
