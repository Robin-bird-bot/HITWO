# Update, December 6 evening: Past Hikes, pop-up shops, the Trail Sign, Dodge in the Gallery, five biome games, Muffin, and the app icons

Start from `main` with the Dec 6 update merged (PRs through #123).
- There are two specs:
  - `51-past-hikes-pop-up-shops-and-trail-signs.md`, with its words in `51-game-text.md` (the Game Text doc's **New: Dec 6 evening** tab);
  - `52-gallery-dodge-biome-games-and-muffin.md`, with its words in `52-game-text.md` (the **New: Dec 6 evening, part 2** tab).
- **The tutorial's polish is still on hold** (Wyatt).

The changes:
- **Past Hikes:**
  - every finished hike is saved on its pass the moment it ends;
  - a fourth Gallery tile lists them with their score boards and can replay the summit;
  - **the summit crash is found:** the frame clock can start a hair below 0, which picks a missing sprite frame and stops the loop on its first frame (the spec has the fix);
  - the end screen gets a guarded loop and a safe board if it ever fails, plus a crash record.
- **The Merchant becomes a pop-up Ranger Station** out of a tent:
  - one per biome at every difficulty;
  - it stays 3 days, leaves for 1, then pops up elsewhere as another ranger's version with their specialty;
  - hovering shows the ranger.
- **The Traveling Trader:** a tarp-and-blanket version of the pop-up, with 3 trades, each made once.
- **Big icons:** the Merchant and Trader sit as big centered icons on their tiles, side by side with any others.
- **Shop stock:** stations and pop-ups sell a few items one tier above the biome's, and every shop item is Quality 3 or higher.
- **The Trail Sign works now** (it didn't do anything): 1–3 random tiles per sign show their cards while a hiker stands there, with gold bouncing icons, rings, dotted lines, a banner and sounds. The Overlook gets the doc's rule too.
- **Dodge's hot floor:** gray stone with thin magma cracks, and no motion.
- **The Painted Hills** play the High Desert's songs.
- **Art:** Wyatt's seven Tier IV app icons replace the placeholder phones.

Spec 52 adds:
- **The Minigame Gallery:**
  - the hiker pick is just round portraits of unlocked hikers;
  - the grid keeps its place after a game;
  - Dodge is one tile in Movement with a creature picker, and a new Dodge chip lists every version, the Woods Monster included.
- **Dodge's floors:** a sand floor in the Painted Hills and High Desert (a 6 × 6 grid of slow patches), and the hot floor a bit dimmer.
- **Five biome games**, all challenges:
  - Autumn Hardwoods: Leaf Search, Leaf Raker and Pile Jump;
  - Oregon Coast: Beach Glass and Cliff Dive.
- **Game changes:**
  - Rope Swing: a longer course, a following camera and a power bar;
  - Floor Is Lava: rocks to throw and enemies;
  - Cocoa Counter: free WASD movement, E, batch brewers and new symbols.
- **Muffin's paths** (Scavenger and Hardy), and a small Nose for Trouble wording fix.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `51-past-hikes-pop-up-shops-and-trail-signs.md` | `docs/design/` | The spec |
| `51-game-text.md` | `docs/design/` | The words |
| `52-gallery-dodge-biome-games-and-muffin.md` | `docs/design/` | The second spec |
| `52-game-text.md` | `docs/design/` | Its words |
| `UPDATE-2026-12-06-evening.md` | `docs/` | This file |
| `art/items/*.png` (7) | `public/assets/items/` (replace) | The Tier IV apps; then run `tools/art/trim_icons.py` |
| `art/minigames/hot-floor.png` | `public/assets/minigames/lava/` | Dodge's new hot floor (64 × 64, seamless, the dimmer version from 52 §3) |
| `art/minigames/sand.png` | `public/assets/minigames/dodge/` | Dodge's sand (32 × 32, seamless) |
| `art/audio/sfx/space-trailSign-*.ogg`, `.mp3` (4 sounds) | `public/assets/audio/sfx/` | `space.trailSign.reveal` and `space.trailSign.pop` (3 variants), bus `sfx` |
| `mockups/*.png` | `docs/mockups/dec6-evening/` | Spec 51's (the pop-up, the Trader, the tile icons, the Trail Sign, the Gallery chooser, Past Hikes, the hot floor before and after, the frozen summit next to the fixed one) and spec 52's (the Gallery hiker pick, Dodge on sand, and the five new games, Rope Swing, Floor Is Lava and Cocoa Counter in the TrailMate frame) |
| `mockups/tools/hotfloor.py`, `sand.py` | `tools/art/dec6/` | Draw the hot-floor and sand tiles |
| `mockups/tools/dec6b.py` (with `px.py`, `rc.py`, `hd.py`, `games.py`, `cc.py`) | `docs/mockups/dec6-evening/tools/` | Draws the eight pixel mock-ups of 52 §4–7 |
| `mockups/tools/zz*.tsx` | `docs/mockups/dec6-evening/tools/` | Reference only: the throwaway React mock that drew the screenshots over the real game. Not for `src/`. |

- **CLAUDE.md's table, add:**

  `| docs/design/51-past-hikes-pop-up-shops-and-trail-signs.md | Dec 6 evening: the summit screen's frozen-first-frame fix, Past Hikes in the Gallery (every finished hike on its pass, replayable) and a safe end screen, the Merchant as a moving pop-up Ranger Station (one per biome, a version per ranger), the Traveling Trader's 3 trades, big shop icons on tiles, shop stock above the biome's tier at Quality 3+, the Trail Sign and Overlook made to work, a calmer hot floor, the Painted Hills' desert songs, and the Tier IV app icons (mock-ups in docs/mockups/dec6-evening/). |`

  `| docs/design/52-gallery-dodge-biome-games-and-muffin.md | Dec 6 evening, part 2: the Gallery's portrait-only hiker pick, the grid keeping its place, Dodge as one tile with a creature picker plus a Dodge chip (the Woods Monster too), Dodge's sand floor and dimmer hot floor, five biome games (Leaf Search, Leaf Raker, Pile Jump, Beach Glass, Cliff Dive), Rope Swing's power bar, Floor Is Lava's rocks and enemies, Cocoa Counter's free movement and batch brewers, and Muffin's Scavenger and Hardy paths. |`

## Branches

Each is a PR of its own, in this order:

1. **`summit-fix`:** sections 1.4 to 1.6, on their own and first: the crash fix, the guarded loop, the safe board and the crash record, so every run after this is safe.
2. **`past-hikes`:** sections 1.1 to 1.3: the record, the backfill and the Gallery window.
3. **`art-and-sounds`:** sections 7, 8 and 9 (the hot floor, the Painted Hills' songs, the app icons and the two new sounds' files and recipes).
4. **`trail-sign`:** section 6 (with the Overlook in its own commit, so it's easy to drop).
5. **`shop-stock`:** section 5.
6. **`pop-up-shops`:** sections 2, 3 and 4. Split it if it gets big: the engine (moving, versions, trades, saves) first, then the windows and the tile icons.

Then spec 52:

7. **`gallery-dodge`:** 52 §1: the portrait pick, the kept place, Dodge's tile, picker and chip.
8. **`dodge-sand`:** 52 §2 (the dimmer hot floor is already the file in `art-and-sounds`).
9. **`game-changes`:** 52 §5, §6 and §7 (Rope Swing, Floor Is Lava, Cocoa Counter). Split per game if it gets big.
10. **`biome-games`:** 52 §4. Leaf Search with Beach Glass first, then Pile Jump with Cliff Dive, then Leaf Raker.
11. **`muffin`:** 52 §8 and §9.

After each PR: `npm test`, `npx tsc -b`, `npm run lint`. Raise `SAVE_VERSION` with a migration wherever saved state changes: the pop-up, the Trader's trades and the sign picks. The pass record's `pastHikes` is optional.

## Screenshots for Wyatt

- **Past Hikes:**
  - the Gallery chooser with four tiles;
  - the window with a few hikes and a board;
  - WATCH THE SUMMIT AGAIN;
  - the summit playing through several times in a row (the fix), and the safe board (forced in dev).
- **The pop-up:** two rangers' versions (one of them Rocco's Resale, face-down), its days tag on a normal day and on its last day, and the trail log when it packs up and pops up.
- **The Trader:** three trades, one made.
- **Tiles:** a Merchant alone; a special plus a Merchant; a Merchant plus a Trader; three icons; the Merchant tooltip.
- **Shop stock:** a station's shelf with the TIER ↑ tags.
- **The Trail Sign:** standing on one (banner, rings, lines, gold icons), the folded tag, and stepping off.
- **The Overlook:** before and after landing.
- **Dodge's hot floor** beside the mock-up.
- **The seven apps** on their item cards.
- **Spec 52:**
  - the Gallery's portrait pick with 3 picked, and the grid back in place after a game;
  - Movement's Dodge tile and its creature picker, and the Dodge chip;
  - Dodge on sand, and on the dimmer hot floor;
  - each of the five new games at Tier I and Tier IV, beside their mock-ups;
  - Rope Swing with the bar mid-sweep and the camera mid-course;
  - Floor Is Lava with a rock in the air and a bat hit;
  - Cocoa Counter with a brewer brewing;
  - Muffin's card and Skill Trails.
