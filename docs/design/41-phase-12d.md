# 41. Phase 12d: trading-card hikers, the Boreal Forest and Alpine maps, weather on the map

Wyatt's list for December 1, with his answers to Claude's questions:
- **Biome 2** is renamed the **Boreal Forest**: deep green summer. **Biome 3**, the Alpine, has rock below and snow above.
- **The weather** is painted to match the map.
- **The hiker cards** are trading cards, 5 per row, with their paths and morale type. Each has a Paths button that opens their tree.

Numbers in [brackets] are first guesses (`TODO(wyatt)`). Anything marked *(Claude's call)* is a suggestion, not Wyatt's decision.

| # | What | Pictures and prototypes (`mockups/phase-12d/`) |
| --- | --- | --- |
| 1 | Hiker cards become trading cards | `hiker-cards.png`, `hiker-cards-prototype/` |
| 2 | A Paths button opens a hiker's Skill Trails | `hiker-paths-window.png` |
| 3 | The night wheel: no Use item, Sleep at the top | – |
| 4 | Biome 2 is now the Boreal Forest | – |
| 5 | New maps for the Boreal Forest and the Alpine | `biomes.png`, `boreal-map.png`, `alpine-map.png` |
| 6 | Weather on the map: rain, snow, wind, heat wave | `weather.png`, `weather-*.png`, `weather-prototype/` |
| 7 | The title plays wildlife, not music | – |
| 8 | Caps much rarer in the resource slots, plus a cap bonus | – |
| 9 | Bug: Camp Cleanup could trap the line | – |

## 1. Hiker cards: trading cards

The select screen's cards get bigger and become trading cards. Open `hiker-cards-prototype/index.html`: hover a card to see the shine and tilt.

- **Layout:** the list shows **5 cards per row**, nearly as big as a party spot, and scrolls. The party spots use the same card. Filters, sorting, drag and drop, flipping and BY STARTING TRAIT work as today. A flipped card turns in place: the "lift to the middle" goes, since the cards are already big *(Claude's call)*.
- **The card** (`HikerCard`, still laid out at 300 × 420 and scaled), top to bottom:
  - **The frame:** thick and rounded, a gradient through the colors of the hiker's 3 classes (`CLASS_COLORS`), with a thin gold line inside.
  - **The header:** the family mark (human, dog, cat, plush), the name (fitted to the space, like `FitLine`), and the **morale type** as a pill with its glyph (`MORALE_GLYPHS`). Hovering or long-pressing the pill shows its rule, e.g. "+1: 3 or more hikers on the tile. −1: Alone."
  - **The art window:** the portrait over a scene, tinted at the top with the first class's color. The scene is picked by family for now: dogs get the misty forest, humans the blue mountains, cats the dense pines *(Claude's call)*. The title sits on a ribbon at the bottom left ("The Follower"). The BAG tab stays where it is today.
  - **The paths:** 3 rows, one per tree. Each has the class glyph on its color, "Leader Path", and "Starts with Leash Puller" (its Tier I step).
  - **The footer:** the **PATHS** button, and a collector's number ("No. 04 / 10") counting the designed hikers in roster order.
- **In a party spot,** the 3 path rows are the starting-trait picker, in place of today's 3 trait badges. Click a row to start with that path's Tier I step; the picked row gets an outline in its class color.
- **The shine:** a holo shine follows the pointer, and the card tilts slightly ([6°] up and down, [5°] sideways) and rises [6 px] on hover. With reduced motion, there's no tilt and no shine.
- **The back** keeps today's contents (each trait spelled out, the starting bag) in the new frame.
- **Locked hikers** keep their silhouette, in a grey frame, with no paths and no Paths button *(Claude's call)*.
- **Everywhere else** a whole hiker card shows, it gets the new look too.

## 2. The Paths window

- **Opening it:** the **PATHS** button on any card (list or spot) opens that hiker's Skill Trails in a window. Pressing P on a focused card does too.
- **Look only:** it's the same Skill Trails screen as on the hike (paths, steps, levels, gates and party levels), with no points and nothing to buy.
- **Around it:** the hiker's card sits on the left. ← and → go to the previous and next hiker in the list's order, and Close or Esc shuts it.
- **Who has one:** only the designed hikers (the 10 with trees). Locked hikers and old-style hikers have no Paths button.

## 3. The night wheel

- **Use item goes.** Items are still used from the pack, as today.
- **The top half, left to right:** Sit by the fire, **Sleep**, Keep Watch. So Sleep sits at the top of the wheel with Keep Watch beside it.
- **Number keys** don't change: 1 Sleep, 2 Keep Watch, 3 Sit by the fire, then the bottom half (Scavenge, Craft, Tend, Move, Move all). The side grid keeps the key order.
- **Code:** `wheel.ts` (`itemAction` and `useItem` go), `ActionWheel.tsx` (the top half is placed in its own order), and `wheel.test.ts`.

## 4. Biome 2 is the Boreal Forest

- **The name:** "Boreal Forest" everywhere a player reads it: the map's biome card, the infoboard, the loading screen, the trail log, tips, the debug map and the docs. Sweep the content for "rainforest" and reword it (e.g. "mossy rainforest" → "spruce woods").
- **The id** *(Claude's call)*: rename `temperateRainforest` to `borealForest`, and read old saves' `temperateRainforest` as the new id. If the rename reaches too far, keep the id, change only the names, and say so.
- **Kept:** the music piece (Ruins) and the ambience beds (`amb-rainforest-*`) stay. Renaming their ids is optional.

## 5. The Boreal Forest and Alpine maps

They have been painted with the Meadow's colors and trees since Phase 10.5 (`BIOME_PALETTES = false`). Each now gets its own look. All of this was tested on the real map. `reference/biome-land.patch` is that change against `main` (daa7880): it passes `tsc`, but the land tests weren't run. The pictures come from it.

- **Turn on `BIOME_PALETTES`.** Biome 2 uses a new `boreal` palette and the Alpine uses `alpine`.
- **Palettes:** `art/map/palettes.json` replaces `public/assets/map/palettes.json`. The Meadow is unchanged, and the `rainforest` entry can go after the rename.
- **Each palette's own land rules** (`land` in the palette; leave a rule out and today's number applies, so the Meadow doesn't change):

| Rule | Today (Meadow) | Boreal Forest | Alpine |
| --- | --- | --- | --- |
| `conifers`: share of trees that are conifers | 0.42 | [0.8] | [1.0] |
| `forestAt`: forest above this (lower means more forest) | 0.32 | [0.2] | [0.5] |
| `rockAt`: rock above this (lower means more rock) | 0.62 | [0.68] | [0.42] |
| `crownScale`: tree size | 1 | [0.92] | [0.62] (small krummholz) |
| `crownStep`: tree spacing | 11 | [10] | [12] |
| `lakes`: extra kettle lakes | 0 | [4] | 0 |

- **The Boreal Forest, in deep green summer:**
  - dark spruce greens, with birch and aspen as the lighter crowns (the palette's `autumn` slot holds their greens, at [24%]);
  - boggy olive and khaki openings, grey-pink granite, dark blue lakes, fireweed pink among the flowers.
- **The Alpine, with rock below and snow above:**
  - cool grey granite and scree, small and sparse dark trees;
  - snow from [0.5] of the land's height up: open ground (rock and meadow) turns to snow in the palette's 4 `snow` tones, with a ragged edge;
  - glacial turquoise water.
- **Kettle lakes** (the Boreal Forest): [4] small lakes, at least [110] units from any tile, [40] from any path and clear of other ponds. They get place names like other water ("Wallowa Lake", "Suttle Lake" in the test).
- **Stamps per biome:** `map/stamps/<palette>/<kind>.png` where the biome has its own, the Meadow's otherwise (`art/map/stamps/` → `public/assets/map/stamps/`). They're placeholders in the existing flat style; Wyatt may repaint them.
  - Boreal Forest: spruce (`conifer`), birch (`leafy-tree`), aspen (`autumn-tree`), blueberry bush (`bush`), granite boulder with lichen (`rock`), moose (`deer`).
  - Alpine: subalpine fir (`conifer`), krummholz bent by the wind (`leafy-tree` and `autumn-tree`), heather (`bush`), boulder with a snow cap (`rock`), snowy peak (`peak`), mountain goat (`deer`).
- **The Classic map style** doesn't change.

## 6. Weather on the map

Painted to match the map (Wyatt). Open `weather-prototype/index.html` and pick a biome, weather, setting and time of day. Its `weather.js` is the reference: port it to `src/ui/map/weather/`.

- **Where:** a canvas over the land and its paths, under the tiles, nodes, tokens, labels and every panel. It covers the map's viewport (particles move in screen space).
  - It runs on the trail screen only, not in the Ranger Station, minigames or the infoboard.
  - It keeps running under small windows.
  - The Classic map style gets it too.
- **Which weather:** `state.weather.today`: rain, snow, wind, heat wave. It fades in and out over [2.5 s] when the weather changes.
- **The effects** (numbers in `weather.js`):
  - **Rain:** fine slanted streaks in two depths, [520] at full, a cool wet tint ([20%]) and small rings opening on the land.
  - **Snow:** [320] soft flakes drifting and swaying, a pale veil, and a white dusting that builds up over [40 s] and melts away when the snow ends.
  - **Wind:** [12] hand-drawn wind swirls, like an old map's, and [64] leaves tumbling across, in the biome's colors. The Meadow's are green and autumn colors, the Boreal's greens, and the Alpine's snow dust and needles.
  - **Heat wave:** a warm haze with warmer edges, a shimmer that bends the land a little ([2.4 px]), and faint heat lines rising.
- **At night,** the same effects play over the night look, with the particles dimmed to [70%].
- **Settings → Weather effects:** Full / Light / Off, per device, Full by default. Light is half the particles and no shimmer.
- **Reduced motion:** the tints and the snow's dusting only, with nothing moving.
- **Speed:** it must hold 60 fps on Wyatt's laptop. The heat shimmer redraws the land in thin strips: if that's too slow, find a cheaper way or drop the shimmer on that device.
- **Sound** is already in: the ambience has rain, snow, wind and heat layers.

## 7. The title plays wildlife, not music

> **Changed by `45-biome-songs.md` (Dec 2):** the title now plays the menu song (`title`), with this wildlife under it.
>
> **Replaced by `46-menu-and-trail-passes.md` (Dec 3):** the pixel-art title is retired. The menu plays the `title` song over the showing biome's own day sounds, quieter.

- **No music on the title:** `useMusic` sets nothing there. The `title` piece can stay in the manifest, unused.
- **The ambience follows the title's own sky and weather** (the pixel scene's time and its rain, snow and wind):
  - by day, the Meadow's day bed, with bird calls, a woodpecker and twigs now and then;
  - from dusk to dawn, the Meadow's night bed, with owls and frogs;
  - in the title's weather spells, rain, snow or wind on top.
- **How:** use the trail's ambience rules (`useAmbience` with `place: 'trail'`, `biome: 'meadow'`, `night` and `weather` from `pixelScene`). Night is the scene's time from [0.56] to [0.92]. The beds crossfade as the sky changes.
- **Unchanged:** `amb.title` isn't used any more (the file stays), and the menu sounds don't change.

## 8. Caps in the resource slots

Wyatt: caps much rarer in the resource reels, especially the 3-cap bundles. A single cap in a bundle of resources is fine.

- **A caps-only bundle** (3 caps) per rolled reel: [1 in 6] → **[1 in 30]**.
- **One cap swapped into a bundle** of 2 or more stays at [1 in 4].
- **New, the cap bonus** (Wyatt): when all 3 resource reels show at least 1 cap (a caps-only bundle or a swapped cap), the party purse gets **+[5] caps** *(the amount is Claude's call)*.
  - It shows a banner, "CAP BONUS! +5 CAPS", with the cap sound. TrailMate says the same.
  - It's listed on the paytable and in the odds drawer.
  - It pays once per spin result, respins included, on top of any row bonus.
- **Code:** `balance.ts` gets `packing.caps.capsOnly.chance` and a new `packing.caps.allThreeBonus: 5`. The check goes in `src/packing/logic.ts` next to the row bonuses.
- **Tests:** the rates over many rolls, and the bonus with all 3 showing caps, 2 of 3, and caps-only with swaps mixed.

## 9. Bug: Camp Cleanup could trap the line

**What happened (Wyatt):** a 2-cell log lay at the far left, one cell below the top wall, and a camper's trash landed in the gap above it. The line could go in but never come out.

**Why:** `placeObstacles` only checks that every free cell can be reached. The line can't reverse, so a pocket one cell wide with one way in is a trap.

**The fix:**
- After placing an obstacle, every free cell must still have at least **2 free neighbors**, counting walls and obstacles as blocked; if any doesn't, reject the obstacle and try again. That leaves no dead ends anywhere, so the line can reach any trash and leave again.
- The reachability check stays.

**Tests:**
- 1,000 seeds at Tiers III–V: no free cell has fewer than 2 free neighbors, and every free cell is still reachable.
- Wyatt's layout (a log at x 0–1, y 1) is rejected.
