# Update, December 8: Custom mode, the new Black Diamond, Shop changes, and minigame changes

Start from `main` (spec 55 is merged: PRs #157 to #171). This update replaces the earlier Dec 8 packages (`update-2026-12-08-custom.zip`, and the first `update-2026-12-08-custom-bd-shop.zip`): if either was unzipped, use this one instead.
- The specs are `56-custom-black-diamond-and-shop.md` and `57-minigame-changes.md` (Wyatt's balance pass, 14:22).
- The words are `56-game-text.md` (a copy of the Game Text doc's **New: Dec 8, Custom** tab; spec 57's are its Part E).
- Black Diamond's music sketches are `56-black-diamond-music.md`.

**What it is:**
- **Part A, Custom mode:** Custom on How Do You Hike? stops being `SOON`. It opens the **Custom Hike** window, in How Hard?'s place. Its eight tabs:
  - **Trail:** 1 to 3 biomes, each picked (the Nightmare Lands too) or Random, and tiles a biome.
  - **Challenges:** how many, their tier (up to III → IV → V or always Tier V), extra opportunities. No Woods Monster rule (Wyatt took it out).
  - **Survival:** injuries allowed, Appetite each phase, Luck, rare finds, packing, the party's starting level.
  - **Shops:** prices, the Merchant.
  - **Weather & Nights:** the Storm, the weather (always one kind, or every day), night events (off to every night).
  - **Minigames:** switch any of the Gallery's challenge tiles off (at least 8 stay on).
  - **Items:** switch items off (at least 3 of each type stay on).
  - **Twists:** Random Mode, Smog / Perma Smog, Energy Drain, Quality Control / Garbage Mode and more, each raising the golden caps a little; and helpers (Perfection Tracker, No Night Events, All Crafting Revealed, Better Crafting Luck and more) that lower them a lot.
  - A **hardness** number on the levels' scale, golden caps scaled by it and halved (none with any minigame or item off), and **presets** on the pass.
- **Part B, the new Black Diamond:** one long biome of a new biome, **the Nightmare Lands** (burned woods; scavenging drains Abundance double).
  - 21 rows in three areas, **The Ashes, The Embers, The Blaze** (Tier III, IV, V), each marked by a dashed line, growing from dark and burnt to on fire. No checkpoint until the summit.
  - The storm catches up to each new area's line and waits a day, and speeds up in The Blaze.
  - **Smog** in The Blaze every afternoon and night: you only see the tiles next to each hiker, and it takes away what the morning's scouting revealed.
  - The party starts at Level 3 with 6 points.
  - **Endless** past the summit: loops of The Blaze, everything kept, rows counting toward the best.
  - In Dodge, the Nightmare Lands' walls are on fire (a heart a touch).
  - Three music tracks to make (sketches and Suno prompts).
- **Part C, the Shop:**
  - **Player colors** (30; the thirteen animated ones cost prismatic caps, and Gold, Holographic and Prismatic, last, have a shine), bought in the Trading Post and picked on each spot's tag in Hiker Select. **Token rings go**, and their caps are paid back.
  - **Eighteen new flags:** Cherries, Pride, Sunflower, Moon and Stars, Clover, Snowflake, Heart, Smiley, Campfire, Fish, American, Canadian, Swiss, German, Mexican, and animated Fiery, Tie Dye and Icy.
  - **A cooler Prismatic card,** and hikers' portraits in the game take their Golden or Prismatic card's look.
  - **No more choice packs:** the machine is 4 × 3 (unopened ones are paid back).
  - **Repeats pay as they turn over** in a pack, chosen or not; you only choose among new hikers.

- **Part D, plush hikers:** at Very Low Stuffing (now 5), a plush's traits all turn off until it's above again.
- **Spec 57, minigame changes:**
  - **Abandoned Ranger Station:** bears' footsteps you can hear (louder as they come, from their side), an easier bear at Tiers I–II, and new pixel art for both stations: torn up by bears (Abandoned) and dusty (Bountiful).
  - **Rope Swing:** grab a rope anywhere and slide to the knot; from Tier III the tops are red and slip.
  - **Berry Patch:** berries in each hiker's color, each needing their own share; one clock for the party; tall grass really hides you; the black bear eats only spare berries.
  - **Corral:** the foxes go back to their corners after a catch, with a head start.
  - **Floor Is Lava:** new ledges after each pass. **Cliff Dive and Pile Jump:** new birds every jump.
  - **Rafting, overhauled:** free steering, faster, drifting logs, low branches, whirlpools and waterfall chutes, and new pixel art.
  - **Snagged Pack:** marked and colored spots, rope lengths, and fill every cell at Tier V.
  - **Birdsong:** Wyatt's chirps as the notes, no more extra notes after the song (a bug), and decoy chirps from Tier III.
  - **Trail Gauntlet** is gone.

**Not in this update:** party sizes, sharing setups as codes, challenge runs, the Nightmare Lands' own backdrop art and sounds, and proper sounds for the bear's steps and Rafting (stand-ins for now) (the cleanup phase).

**After this, Wyatt's order:** a cleanup phase (the art, bug fixes and text still needed), the phone version, then multiplayer (two modes, planned in the Design doc's **Roadmap and multiplayer** tab).

## Files

| In this folder | Goes to | What |
|---|---|---|
| `56-custom-black-diamond-and-shop.md` | `docs/design/` | The spec |
| `56-game-text.md` | `docs/design/` | The words |
| `UPDATE-2026-12-08-custom-black-diamond-shop.md` | `docs/` | This file |
| `57-minigame-changes.md` | `docs/design/` | The minigame changes spec |
| `56-black-diamond-music.md` | `docs/design/` | The three Black Diamond tracks: sketches and Suno prompts (56 §16) |
| `art/map/nightmare-palettes.json` | `public/assets/map/palettes.json` as `nightmare-ash`, `nightmare-ember`, `nightmare-blaze` | The three areas' map colors (56 §11.4) |
| `art/map/stamps/nightmare-ash/`, `-ember/`, `-blaze/` | `public/assets/map/stamps/` (same folder names) | Each area's map stamps: bare, smoldering, on fire |
| `art/map/nightmare-names.json` | `public/assets/map/oregon-names.json` as `biomes.nightmareLands` | Its place names |
| `mockups/*.png` | `docs/mockups/dec8/` | Custom's Trail, Challenges, Survival, Minigames and Twists tabs (two shots of Twists); the three areas and smog; Dodge's fire walls (and a GIF); player colors; new flags; the cards and in-game portraits (and the new Prismatic as a GIF); the 4 × 3 machine; the stations' new art (and every sprite at 6×); Rope Swing's red tops; Berry Patch's colors; Rafting's new look (and a GIF); Snagged Pack's rules |
| `mockups/tools/zzCustom.tsx` | `docs/mockups/dec8/tools/` | The throwaway route that drew the Custom tabs (not for `src/`; a fair start for the window's layout and CSS) |
| `mockups/tools/hardness.py` | `docs/mockups/dec8/tools/` | The hardness formula and caps a biome (56 §4–5); it prints the four levels' scores |
| `mockups/tools/nightmare_stamps.py` | `docs/mockups/dec8/tools/` | Draws the stamps, by area (`ash`, `ember`, `blaze`) |
| `mockups/tools/new_flags.py`, `new-flags.ts.txt` | `docs/mockups/dec8/tools/` | The eighteen flags' pixel patterns (the animated three with `anim`) and new palette letters, ready for `src/content/flags.ts` |
| `mockups/tools/player-colors-preview/` | `docs/mockups/dec8/tools/` | The Player colors and new flags preview page: the animated colors' CSS and the flag's `partyPixel` to build from |
| `mockups/tools/zzCards.tsx` | `docs/mockups/dec8/tools/` | The throwaway route that drew the cards and portraits: its `.v2`, `.pg` and `.pp` CSS is the new Prismatic and the in-game portrait looks (56 §21) |
| `mockups/tools/dodge-fire-walls.js` | `docs/mockups/dec8/tools/` | Draws the fire walls over the real Dodge (56 §10.3) |
| `art/station/station-sprites.png`, `.json` | `public/assets/minigames/station/` | The stations' pixel-art sprites and where each is on the sheet (57 §2) |
| `art/audio/sfx/mg-note1`…`8`, `mg-birdDecoy-1`…`5` (`.ogg`, `.mp3`) | `public/assets/audio/sfx/` (replacing `mg-note1`–`6`) | Birdsong's chirps from Wyatt's recordings (57 §10.2); add `mg.note7`, `mg.note8` and `mg.birdDecoy` to the manifest |
| `mockups/birdsong-chirps-demo.mp3` | `docs/mockups/dec8/` | The eight notes, a Tier III song with decoys, a Tier V song |
| `mockups/tools/station_sprites.py`, `zzStationArt.ts` | `docs/mockups/dec8/tools/` | Draws the station sprites; the throwaway that baked them over the real game (a start for 57 §2.4) |
| `mockups/tools/rafting_mock.py`, `snagged_mock.py` | `docs/mockups/dec8/tools/` | Draw the Rafting and Snagged Pack mock-ups |
| `mockups/tools/make_chirps.py`, `find_chirps.py` | `docs/mockups/dec8/tools/` | Cut Birdsong's chirps from the recordings |
| `mockups/tools/vending-v3.html` | `docs/mockups/dec8/tools/` | The 4 × 3 machine mock-up (like `vending-v2.html`, it expects the pack pictures, swirls and fonts beside it) |

**CLAUDE.md's table, add:**

`| docs/design/56-custom-black-diamond-and-shop.md | Dec 8: Custom mode (the Custom Hike window's eight tabs, twists and helpers with a golden caps multiplier, state.custom and difficultyOf, switching minigames and items off, the hardness score, half golden caps, presets); the new Black Diamond (one long Nightmare Lands biome, burned: Abundance drains double; three areas, The Ashes/Embers/Blaze, Tier III/IV/V, more fiery each; smog every afternoon and night in the last; the storm catching up at each area; party starts at Level 3 with 6 points; Endless past the summit; fire walls in Dodge; three music tracks in 56-black-diamond-music.md; fixedTiers, stage); the Shop (player colors in place of token rings, picked in Hiker Select, animated ones in prismatic caps with a shine on Gold, Holographic and Prismatic; eighteen new flags, three animated; no choice packs, a 4 × 3 machine; repeats pay as they're revealed; a cooler Prismatic card and gold or prismatic portraits in the game); plush traits off at Very Low Stuffing (5). Mock-ups in docs/mockups/dec8/. |`

`| docs/design/57-minigame-changes.md | Dec 8 balance pass: Abandoned Ranger Station's bear footsteps (distance, pan) and an easier bear at Tiers I–II; pixel art for both stations (a baked floor layer and furniture sprites; torn for Abandoned, dusty for Bountiful); Rope Swing grabs anywhere and slides, red tops slip from Tier III; Berry Patch's per-hiker colors and goals, one party clock, grass that really hides, a black bear that eats only spares; Corral resets the foxes after a catch; Floor Is Lava's new ledges after a pass; new birds every dive; Rafting overhauled (free steering, logs, branches, whirlpools, chutes, new art); Snagged Pack's spots, colored spots, MAX/MIN and fill-every-cell; Birdsong's chirps, the extra-notes fix and decoys; Trail Gauntlet removed. |`

## Branches

Each is a PR of its own, in this order:

1. `nightmare-lands` (56 §10–14, 16–18): the biome and its fiery Dodge walls, `fixedTiers`, the fixed trail, the areas (lines, looks, `stage`), the starting level, the storm's last third and catch-up, smog, the music hooks, How Hard?, the tracker's fresh start.
2. `nightmare-endless` (56 §15): the summit's choice, loops, the score.
3. `custom-rules` (56 §9): `state.custom`, `difficultyOf`, the biomes and rows, the weather, the card and item filters, `customHardness` and the caps.
4. `custom-window` (56 §1, 6–8): the menu, the window, presets, the trail sign, the game menu's RULES, the end board and Past Hikes.
5. `player-colors-and-flags` (56 §19–21): the colors and their shine, Hiker Select's picker, the shop category, token rings out, the new flags, the new Prismatic card and the portraits that match.
6. `packs-and-repeats` (56 §22–23): the 4 × 3 machine, choice packs out, repeats paying as they turn.
7. `plush-low-stuffing` (56 §24).
8. `station-footsteps-and-art` (57 §1–2).
9. `game-balance` (57 §3, 5–7, 10, 11): Rope Swing, Corral, Floor Is Lava, the dives, Birdsong, Trail Gauntlet out.
10. `berry-patch-colors` (57 §4).
11. `rafting-overhaul` (57 §8).
12. `snagged-pack-rules` (57 §9).

After each PR: `npm test`, `npx tsc -b`, `npm run lint`.

Every number in [brackets] goes in `balance.ts` with `TODO(wyatt)`. The pass migration's changes are listed in 56 §25.

## Screenshots for Wyatt

- **Custom:**
  - the Challenges tab, beside `custom-challenges.png`;
  - the Trail tab with the Nightmare Lands picked, and the biome picker open;
  - the Survival tab;
  - the Minigames tab with a few off (the red NO GOLDEN CAPS line);
  - the Twists tab with a few on, beside `custom-twists.png`, and the caps line's multiplier;
  - the Perfection Tracker window mid-hike;
  - saving a preset;
  - the end board's golden caps strip on a Custom summit.
- **Black Diamond:**
  - How Hard?'s Black Diamond pane;
  - the Skill Trails window at the start (Level 3, 6 points);
  - each area on the map, beside `nightmare-areas.png`, and the line and sign between two areas;
  - the `AREA 2 · THE EMBERS` banner, and the storm catching up the next dawn;
  - The Blaze on a clear morning, then the same map in the afternoon's smog (beside `nightmare-smog.png`), with a tile scouted that morning forgotten;
  - the storm's speed-up notice;
  - the summit's `THE TRAIL GOES ON` window, a loop's banner, and the end board after a loop;
  - Dodge with fire walls, beside `dodge-fire-walls.png` (and a burn);
  - how long the 21-row map took to paint on Wyatt's laptop (the debug panel's timing).
- **Shop:**
  - the PLAYER COLORS category with Trippy tried on;
  - Hiker Select with the picker open, and four different colors on the spots;
  - a hike with an animated color (a token and a party frame) and the Party Color flag at the summit;
  - the FLAGS category with the new eighteen (the animated three moving);
  - the Card Art tab with the new Prismatic, beside `prismatic-card-new.gif`, and a party frame and token with a Golden and a Prismatic card shown;
  - the 4 × 3 machine, beside `shop-packs-v3.png`;
  - a pack opening with a repeat turned (`COLLECTED`) and one with all repeats (`COLLECT ▶`).
- **Plush:** a plush at 5 Stuffing, with its traits dimmed and the Skill Trails window's line.
- **Minigames (57):**
  - the Abandoned station lit up (the debug panel's light) and in the dark, beside `station-art.png`; the Bountiful station;
  - Rope Swing at Tier III with the red tops, beside `rope-swing-red.png`, and a slip;
  - Berry Patch at Tier III with three hikers, beside `berry-patch-colors.png`, and a bear walking past a hidden hiker;
  - Corral right after a fox catch;
  - Rafting at Tiers I and IV, beside `rafting-new.png`;
  - Snagged Pack at Tiers II, IV and V, beside `snagged-pack-rules.png`, with a `TOO SHORT` line;
  - and a short screen recording of Birdsong at Tier III (the decoys) if one can be made.
