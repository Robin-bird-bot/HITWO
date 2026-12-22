# 54. Difficulty levels, the Storm, Black Diamond, the hike graph, the food audit and smaller sun spots

This builds on spec 53, so merge its branches first. It comes from:
- the Design doc's **Food audit** tab, which Wyatt approved with his own edits;
- the **Difficulty plan** tab, as Wyatt marked it up;
- his two messages of December 7.

The words are in `54-game-text.md` (the Game Text doc's **New: Dec 7, part 2** tab). Numbers in [brackets] are first guesses for `balance.ts` or `difficulty.ts`, marked `TODO(wyatt)`. The mock-ups are in `docs/mockups/dec7b/`.

What's in it:

1. The food audit.
2. The four levels: what each one changes.
3. Biomes and length (Easy and Medium can go full length).
4. Injuries: how many a hiker can take.
5. Picking a level: How Hard?
6. The Storm.
7. Black Diamond's score: how far up the trail.
8. Dodge's sun spots: smaller and fainter.
9. The hike graph: How the Hike Went.
10. Building with levels from now on.
11. Numbers. 12. Tests. 13. Not in this update. 14. Decisions.

**Branches, in order, one PR each:** `food-audit`, `difficulty-levels`, `how-hard`, `storm`, `black-diamond-score`, `sun-spots`, `hike-graph`.
- `sun-spots` is tiny. If spec 53's `dodge-floors-and-weather` isn't merged yet, fold it into that branch instead.

**Nightmare is now Black Diamond** (Wyatt):
- Rename the level everywhere: the id becomes `blackDiamond`, and the save migration maps `'nightmare'` to it.
- The tier table named `nightmare` keeps its name (it's unused; section 2).
- Its color is `#1F1F24` and its mark is a black diamond ◆.

---

## 1. The food audit (Wyatt approved, with his edits)

**How bites read:** they change with Quality, as now.
- A bracketed range is read the usual way: the low end at Quality 1, the high end at Quality 5 (`rangeScale`).
- Wyatt confirmed: a bracket means a range set by Quality (or, where a card says it's rolled, rolled).
- Quality 1 still loses the good extra, as now.

| Food | Tier | Bites (Q1–Q5) | Each bite | Extra |
|---|---|---|---|---|
| **Kirkland Energy Drink** | III | [1–2]: 1, 1, 1, 1, 2 (as now) | +[2–4] Energy: 2, 3, 3, 3, 4 | 2 stacks of Energized for 1 day (none at Q1). **Buzzed for 1 day afterwards only at Q1–2**, not at Q3–5. |
| **Pumpkin Pie** | III | [2–4]: 2, 3, 3, 3, 4 | +2 Appetite | Motivated for 1 day with every slice (none at Q1). At Q3: 6 Appetite and 3 free actions in all. |
| **Old Spaghetti Factory** | III | [2–4]: 2, 3, 3, 3, 4 | +[2–5] Appetite: 2, 3, 3, 4, 5 (as now) | **Happy for 1 day on each hiker's first bite** of this card (none at Q1), so passing it around is good. The card keeps who has eaten from it. |
| **Smoked Salmon** | III | [1–3]: 1, 2, 2, 2, 3 | +[2–5] Appetite: 2, 3, 3, 4, 5 | A random positive condition for 1 day with every bite (none at Q1). |
| **Meatball Soup** | III | [1–3]: 1, 2, 2, 2, 3 | +[2–4] Appetite: 2, 3, 3, 3, 4 | **The first bite only:** every other food card carried by hikers on the tile gives +1 Appetite for good. At Q1 it's only this hiker's own cards, as now. The card keeps that it has given it. |
| **Butterfinger** | **II → I** | [1–3]: 1, 2, 2, 2, 3 | +[1–3] Appetite: 1, 2, 2, 2, 3 (as now) | **The first bite only:** Lucky for [1–2] phases (0, 1, 1, 1, 2) and, at Q1–2, Butterfingers for 1 phase (as now). |
| **Cheese Soufflé** | IV | 1 | +[6–10] Appetite: 6, 7, 8, 9, 10 | Full for **1 day** (was 3–4 phases; none at Q1). |
| **Thermos** | III | [2–4]: 2, 3, 3, 3, 4 | as now | as now |
| **Khachapuri** | I | [1–3]: 1, 2, 2, 2, 3 | +3 Appetite (as now) | Q1's Food Poisoning chance, each bite, as now. |
| **Popcorn** | II | [3–5]: 3, 4, 4, 4, 5 | +1 Appetite, +1 Morale (no Morale at Q1, as now) | none |
| **Caprisun** | I | [1–3]: 1, 2, 2, 2, 3 | +1 Energy, +1 Appetite | none |

**Butterfinger at Tier I:**
- It moves to Tier I's tables (scavenging, crafting, shops, the packing machine).
- Its price follows its new tier.
- Keep its recipe.

**Cards:** each card's words follow the new numbers (54-game-text.md, "Food cards").
- Save migration: food already in a pack keeps the bites it has left.
- Its new rules apply from the next bite.

**Docs:**
- The Design doc's **Food audit** tab holds these. Its **Items by tier** tab has a note that they win until its table is updated.
- `docs/design/37-item-tiers.md` gets a line pointing here.

## 2. The four levels (Wyatt's markup of the Difficulty plan)

There are four levels: **Easy, Medium, Hard and Black Diamond**. Every number lives in `src/config/difficulty.ts`.

| | Easy | Medium | Hard | Black Diamond |
|---|---|---|---|---|
| Biomes (section 3) | **2, or 3 at full length** | **2, or 3 at full length** | 3 | 3 |
| Biome length (`sectionRows`) | ×[1] (5 middle rows) | ×[1.3] (7) | ×[1.1] (6) | ×[1.3] (7) |
| Tiles with a challenge (`challengeShare`) | [40] % | [50] % (as now) | [70] % | **100 %** (Wyatt) |
| Challenge tiers | 1 lower (never below I) | as now | **1 higher (never above V)** (Wyatt) | **always V** (Wyatt) |
| The Merchant in every biome | yes | yes | yes | **no**: random, as before |
| Packing machine | **+1 item** | as now | as now | **at most 3 items** (Wyatt) |
| Luck | +[1] | — | — | −[1] |
| Rarer finds (scavenging) | ×[1.2] | ×1 | ×[0.9] | ×[0.8] |
| Appetite cost of moving | ×1 | ×1 | ×1 | ×1 (Wyatt set it the same everywhere) |
| Appetite lost every phase | — | — | — | **[1]** (Wyatt) |
| Night events | ×[0.7] | ×1 | ×[1.2] | **every hiker who isn't safe, every night** (Wyatt) |
| The Woods Monster (53 §17) | ×[0.5] | ×1 | ×[1.5] | ×1 (Wyatt: no increase; every challenge is Tier V already) |
| Shop prices | ×[0.9] | ×1 | ×1 | ×[1.15] |
| Injuries a hiker can take (section 4) | 3 | 2 | 1 | 0 |
| The Storm (section 6) | no | no | **Biome 3** | **every biome**, 2 rows a day in Biome 3 |
| The score | letters | letters | letters | **rows climbed** (section 7) |

**How each knob works:**

- **Biome length:** middle rows are `round(5 × sectionRows)`: Easy 5, Medium 7, Hard 6, Black Diamond 7.
  - A new hike saves its middle rows on the state (`sectionRows`). The next biomes are made with it and the score reads it, never the level's live number.
  - An old save gets 5 in its migration, so a hike already under way keeps its shape.
  - That shape is 3 biomes of 5 rows, with the injury limit and everything else as today's Medium.
- **Tiles with a challenge:** the `challengeShare` per level.
  - At 100 % the "no more than 3 in a row" spreading rule (`MAX_CHALLENGES_IN_A_ROW`) can't apply; skip it when the share is 1.
  - The score's Challenges row already uses the share.
- **Challenge tiers:**
  - Easy, Medium and Hard add their offset (−1, 0, +1) to the tile's rolled tier from Normal's table, then clamp it to I–V.
  - Black Diamond doesn't roll: **every challenge is Tier V**, whatever the table, extreme spaces and tier bonuses say.
  - Minigame challenges follow the same tier.
  - The old `nightmare` and `hard` tier tables go unused: keep them, commented as unused.
- **The Merchant:** `merchantEachBiome` per level.
- **Packing machine:**
  - Easy: the party takes 1 more item than now.
  - Black Diamond: at most 3 items, whatever the party size.
  - Replace `startingKitPicks` with `kitPicks: { add: number; max: number | null }`. The machine's line follows (game text).
- **Luck:** `luckBonus` is added to every hiker's Luck where Luck is read (`thresholds.ts`, scavenging and crafting).
- **Rarer finds:** `rarityMultiplier` scales every rarity above Common in `scavenge/deal.ts`.
- **Appetite:** `appetiteDrainMultiplier` stays at 1 everywhere. Keep the hook.
- **Appetite lost every phase** (Black Diamond, Wyatt): a new `appetitePerPhase` (0 except Black Diamond's [1]).
  - At the end of every phase (morning, afternoon and night, in `endPhase`, with the other phase-end effects), every active hiker loses that much Appetite through the usual stat change, logged as "Black Diamond: −1 Appetite".
  - Reaching 0 gives an injury as always.
  - Passed-out hikers follow the camp-drain rule (`passedOutHikersDrainAtCamp`).
  - Plush hikers lose it from Stuffing, as any Appetite loss.
- **Night events:**
  - Easy and Hard use `nightEventChanceMultiplier`.
  - Black Diamond sets `nightEventsCertain: true`: every exposed hiker's hit chance is 1.
  - Being safe works as today: someone keeping watch on the tile, a shelter, a Camping Lamp, a Tree-House next door, Bear Spray.
- **The Woods Monster:** 53 §17's chances (4 % by day, 12 % at night) × the level's `woodsMonsterMultiplier`, at most [50] %. Still once a biome.
- **Shop prices:**
  - Every price at the Ranger Station shop and the Merchant is × `shopPriceMultiplier`, rounded, at least 1.
  - This covers the 3-cap restock and the 1-cap reroll (53 §7).
  - What the Merchant pays for things you sell doesn't change.
- **Rewards:** XP, crates and patches are the same at every level for now.

## 3. Biomes and length (Wyatt)

### 3.1 Two or three biomes

- **Hard and Black Diamond:** always 3 biomes, one from each slot (today's pick).
- **Easy and Medium:** pick a length on How Hard? (section 5). The level sets the shortest a hike can be; full length is the choice to go further.
  - **Normal: 2 biomes.**
    - Biome 1 is any of slots 1 and 2 together (Meadow, Oregon Coast, High Desert, Lake Country, Boreal Forest, Marshland, Painted Hills, Autumn Hardwoods), equal weights.
    - Biome 2 is from slot 3 (Alpine, Lava Lands, Glacier Fields).
    - So every biome still turns up, and the hike still ends on a peak with its summit name and look.
  - **Full: 3 biomes,** one from each slot, like Hard, at the level's own biome length and everything else.
- **Saved:** the hike saves its length (`state.length: 'normal' | 'full'`, `'full'` for Hard and Black Diamond).
- **Remembered:** the pass remembers the last length picked for Easy and for Medium (`pass.lastLength`).
- **Code:** `pickRunBiomes(seed, difficulty, length)`. `BALANCE.run.slotWeights` still applies.

| | Normal | Full |
|---|---|---|
| Easy | 2 × 5 = 10 rows | 3 × 5 = 15 rows (today's length) |
| Medium | 2 × 7 = 14 rows | 3 × 7 = 21 rows |
| Hard | — | 3 × 6 = 18 rows |
| Black Diamond | — | 3 × 7 = 21 rows |

- **Tiers and the like go by place:** tiers, night tier odds, pool cost share and wonder scaling read the biome's place in the hike, as now. So a 2-biome hike's Biome 2 uses the second biome's tables.
- **"The last biome":** the summit, the songs and anything else that means "the last biome" use `lastSectionIndex`, which reads the list's length.
  - Look for any `2` or `=== 2` that means "the last biome" and change it.
  - The tier tables' `Math.min(2, …)` is fine.
- **Kept as is:** the Merchant's 3-days-up, 1-day-down timer.
- **The run clock's targets:** Easy [30–45] minutes, Medium [55–65], at normal length. Full length has none yet.
- **The debug panel:** its biome slots show 2 or 3.

### 3.2 The score and length (Wyatt)

- **Targets scale with the trail,** as today: every target is per row, so a full-length hike needs more caps, crafts and party levels, and gets more days.
- **The caps target's ceiling** (53 §5's "at most [20]") scales with the biomes: at most [20] for three biomes, [14] for two.
- **A full-length bonus:** an Easy or Medium hike at full length adds **+[5]** to the overall average.
  - The bonus can lift a letter, still at most A+, as now.
  - It doesn't make a P: P and P+ still need every row at P.
  - The board shows it as a line under the rows: `FULL LENGTH +5`.
- **Separate bests:** the pass keeps a best score for each level and length (`bestBy: { [level]: { normal?, full? } }`).
  - `best` stays as the single best for old screens.
  - Past Hikes' line says the length: `MEDIUM · FULL · 19 DAYS · …`.
  - The board says `ON MEDIUM · FULL LENGTH`.

## 4. Injuries: how many a hiker can take (Wyatt confirmed)

| | Easy | Medium | Hard | Black Diamond |
|---|---|---|---|---|
| Injuries a hiker can carry | 3 | 2 | 1 | 0 |
| The injury that passes them out (`injuryLimit`) | 4th (3rd since spec 82, section 7) | 3rd (2nd since spec 82) | 2nd | 1st |

- **At the limit, as today:**
  - The hiker passes out and the 2-night countdown starts.
  - Another hiker can carry them or wake them.
  - Curing an injury below the limit wakes them.
  - At 0 they abandon the hike.
  - The same on Black Diamond: the first injury passes them out.
- **Code:** replace `BALANCE.injuries.passOutAt` with a helper, `injuryLimit(state)`, from the level. Everything that reads it follows:
  - the party frames' injury pips (Easy shows 4, Hard 2, Black Diamond 1);
  - the hiker info line "(passes out at N)";
  - the Submit to injury confirm ("n of N");
  - What It Does's "wakes up";
  - the debug panel;
  - the save's clamp;
  - `stats.ts` and the station's check.
- **Rejoin:** if a hiker rejoins at a station (when that's built), they return with `injuryLimit − 1` injuries.
- **The score's injury row:** per-hiker letters are unchanged.

## 5. Picking a level: How Hard? (Wyatt's design)

Mock-ups:
- `how-hard-medium.png` (Medium, normal length);
- `how-hard-easy-full.png` (Easy, full length);
- `how-hard-hard.png`;
- `how-hard-black-diamond.png`.

### 5.1 Where

- Standard → Pick a Trail Slot → an empty slot (a new hike) opens **How Hard?** before Hiker Select.
- Back returns to the slots. A slot with a hike in it continues as now.

### 5.2 The window

Mock-ups: `how-hard-medium.png`, `how-hard-easy-full.png`, `how-hard-hard.png`, `how-hard-black-diamond.png`, and the two bold map looks (`how-hard-hard-bold.png`, `how-hard-medium-bold-color.png`).

- **The frame:** a ParchWindow (about 1360 × 960), kicker `STANDARD · SLOT {n}`, title "How Hard?".
- **Left: four wide buttons, stacked** (about 400 px wide), each a big block **in its level's full color, with its mark and its name**, lettered like the main menu's buttons:
  - Alfa Slab One, 42 px, cream, with a soft 3 px drop shadow;
  - the mark is a big cream cutout (about 56–60 px), drawn straight on the button with a soft 3 px drop shadow; no sign around it (Wyatt);
  - the picked one has the gold ring and a small gold arrow pointing at the pane;
  - the pass remembers the last level picked (`pass.lastDifficulty`, Medium by default), and How Hard? opens on it.
- **Right: the pane for the picked level**, top to bottom:
  1. **Its name** in its color, and one line.
  2. **The length row:**
     - `LENGTH`;
     - Easy and Medium: two joined buttons, `NORMAL · 2 BIOMES` and `FULL · 3 BIOMES`;
     - Hard and Black Diamond: one fixed chip, `3 BIOMES`;
     - at the right end, **how long each biome is**: a row of small hexes in the level's color, one for each middle row, with `{n} TILES A BIOME` (Easy 5, Medium 7, Hard 6, Black Diamond 7).
  3. **Three cards in a row,** each with a picture on the left:
     - **Injuries allowed:**
       - the party frames' red injury diamonds, one for each injury a hiker can carry;
       - for none, one empty diamond with a red slash;
       - the number (`3`, or `None` on Black Diamond), then "The {nth} passes them out".
     - **Challenges:**
       - ten small hexes in two rows, the share with a challenge filled red (`#D9533F`) and the rest pale;
       - then `4 in 10 tiles`, `5 in 10 tiles`, `7 in 10 tiles` or `Every tile`.
     - **Starting tier:**
       - a small card back in that tier's challenge back color (47 §3.2) with its numeral;
       - then `Tier I`, `Tier I`, `Tier II` or `Tier V`, and a short line under it.
       - The starting tier is Biome 1's usual tier after the level's offset: Easy I, Medium I, Hard II, Black Diamond V (Wyatt).
  4. **Added challenges** (Hard and Black Diamond only): a dashed box in the level's color headed `ADDED CHALLENGES`, listing what the level adds in plain words, two columns, a small diamond bullet each:
     - Hard: the storm in Biome 3, more night events, the Woods Monster more often, rare finds a little rarer;
     - Black Diamond: the storm everywhere (2 rows a day in Biome 3), at most 3 items to start, −1 Luck, a night event every night without a watch, no Merchant to count on, higher prices, rare finds much rarer, and hikers losing 1 Appetite every phase.

     The words are in 54-game-text.md. The list is built from the level's settings, so it changes when they do.
  5. **The trail map** (Easy, Medium and Hard; section 5.3), or **the Black Diamond tracker** (section 5.4), at the bottom of the pane, right above the foot. It's about 810 wide.
  6. **The foot:** `◀ Back` on the left, and **`START ▶`** on the right in the level's color.
- **Not shown** (Wyatt): the Merchant and a separate distance line. The storm and the starting items only show as added challenges, where they apply.

- **Colors and marks** (trail-sign style: cream cutouts on the buttons, and on the map's trail tags and Black Diamond's badge):

| Level | Color | Mark |
|---|---|---|
| Easy | `#2E7D6B` | ● |
| Medium | `#2F6FA8` | ■ |
| Hard | `#C1502E` | ▲ |
| Black Diamond | `#1F1F24` | ◆ |

### 5.3 The trail map

A small modern trail map, like a resort's summer trail map, about 860 × 300 and as wide as the pane.

**The land:** one image under the trails, 1720 × 600 drawn at 2×. There are three looks (`art/ui/`, all made by `docs/mockups/dec7b/tools/map_art.py` and `map_bold.py`, all with the same layout).
- **Painted is the default.**
- A new setting, **Trail map look**, offers `Painted` · `Bold` · `Bold color` (Wyatt). It sits with the look settings in the main menu's Settings (53 §3).

The three looks:
- **Painted** (`how-hard-map.png`):
  - shaded hills with faint contour lines;
  - an open meadow with scattered pines and a small lake;
  - a dense conifer forest with a creek;
  - a rocky alpine slope under a faceted, snowy peak;
  - a trailhead lodge.
- **Bold, neutral** (`how-hard-map-neutral.png`): flat shapes and fine contour lines in whites, off-whites and browns. Stands of trees are flat blobs, and the peak is a set of flat faces with a snowcap.
- **Bold, color** (`how-hard-map-color.png`): the same flat shapes in color: light and deep greens, a lavender peak and a blue lake.

**Drawn over it in SVG:**
- **Area names** in white with a dark edge: `MEADOW · BIOME 1`, `FOREST · BIOME 2`, `ALPINE · BIOME 3`.
- `TRAILHEAD` under the lodge.
- `THE SUMMIT`, with a red flag on the peak.
- **Three trails, all starting at the trailhead and ending at the summit.** They wind up and down the map like real trails (gently, not in tight loops) and cross each other.
  - Their points are in `docs/mockups/dec7b/tools/trails.ts` (map units), with each one's normal-length start (`NORMAL_START`). Keep them in data.
  - **Easy:** the longest and gentlest: wide, easy curves along the low ground, swinging round to the peak's gentle side. Drawn as smooth curves.
  - **Medium:** quicker bends through the middle of the map and up to the peak. Drawn as smooth curves.
  - **Hard:** it climbs at once up a ladder of tight switchbacks, crosses a ridge, drops into a gully, climbs a second ladder, then a third up the peak's face. Drawn as straight runs with tight round hairpins (a corner radius of 6), so it looks hard.
- **Each trail has a tag on it,** like a resort map's trail names:
  - Painted: a banner with pointed ends, in the trail's color, with the level's mark and name (`▲ HARD`).
  - Bold looks: a square sign in the trail's color with the mark in cream, and the name beside it in Alfa Slab.
- **Not picked:** grey dotted (`#8E8778`; on the bold looks `#9C8C74`, 5 px), with a grey tag.
- **Picked:**
  - solid in the level's color, drawn over the others: 5.5 px on a cream casing (10 px) on the painted look, or 7 px with no casing on the bold looks;
  - its tag in color;
  - a round cream start marker with the level's mark in it;
  - a `YOU START HERE` tag just above and right of the marker.
- **Easy and Medium at normal length:**
  - The start marker sits at the point where the trail enters **Biome 2** for good (`NORMAL_START`).
  - The trail before it stays dotted, in the level's color.
  - Full length starts at the trailhead, solid all the way.
  - Switching the length slides the marker along the trail ([0.3] s).
- **Hard:** solid from the trailhead.
- **Switching levels:** the newly picked trail draws itself in from its start ([0.5] s, a stroke-dash reveal; instant with reduced motion).

### 5.4 Black Diamond: the tracker in place of the map

- **This pass's Black Diamond best:**
  - a big number, **your furthest rows climbed** (`17`), labeled `YOUR FURTHEST · ROWS CLIMBED`;
  - in the top right, the best stats: `BEST CHALLENGES BEATEN`, `BEST ITEMS CRAFTED`, `LONGEST HIKE` (days) and `TRIES`.
- **Under them, the trail line** (section 7.3):
  - solid black from the trailhead to the best point, with a flag and the number;
  - dotted for the rest, up to a small mountain;
  - ticks where each biome begins, with `BIOME 1/2/3` under it;
  - small ✕ marks over the line where the other tries ended.
- **No tries yet:** the number reads `—`, with "No tries yet. How far can you get?"
- **Locked** (no summit on Hard yet):
  - The Black Diamond button is greyed with a small lock, though it still shows its name.
  - Picking it shows its facts and, in place of the tracker, "Opens after a summit on Hard."
  - `START ▶` is off.

### 5.5 Locks and the slot

- **Easy, Medium and Hard are open from the start** (Wyatt).
- **Black Diamond opens after a summit on Hard** (Wyatt).
  - Past Hikes keeps each hike's level, so this reads from there.
  - The pass also keeps `summitsBy`, by level.
  - The debug panel gets **Open every level**.
- **The slot card** shows its level and length as a small tag beside the day: `EASY`, `MEDIUM · FULL`, `HARD`, `◆ BLACK DIAMOND`.
- **No changing mid-hike.** The debug panel's switch stays, for testing.

## 6. The Storm (Wyatt)

Mock-ups: `storm-map.png`, `storm-clouds-sample.png`.

### 6.1 When there's a storm

- **A rule the hike carries:** `state.rules.storm`, set when the hike is made:
  - `'off'` (Easy, Medium);
  - `'lastBiome'` (Hard);
  - `'everyBiome'` (Black Diamond).
  - Plus `state.rules.stormFastLastBiome: true` on Black Diamond.
- **Read from the state, not the level,** so Custom mode can switch it on for any hike when it's built (section 13).
- **Old saves:** the migration sets `'off'`.

### 6.2 How it moves

- **The start:** in a biome with the storm, it starts **behind the trailhead** (row −1): nothing is covered on that biome's first day.
- **Each morning after:** it moves up **[1] row** (Black Diamond's Biome 3: **[2] rows**) and covers every tile in the rows it has reached.
  - The order: the night ends, the new morning begins, then the storm moves (`startNewDay`, after the pop-up shop moves).
  - Day 1 of the biome: nothing. Day 2: the trailhead's row. Day 3: row 1, and so on, up to the checkpoint's row.
  - The first morning in a new biome, after the station's free night, it doesn't move.
- **It never goes back.** Hikers who have checked in at the station are safe.
- **On a covered tile:**
  - Everything works as usual.
  - **The Merchant never pops up on a covered tile.** If the storm reaches it, it packs up that morning and pops up again the usual way.
- **Saved:** `state.storm = { row: number }` for the current section, reset when a new section begins.

### 6.3 Lost

At the **start of every phase** (the morning, after the storm moves; the afternoon; the night), each hiker standing on a covered tile goes through two steps. This includes passed-out hikers, but not anyone checked in or gone.

1. **Gains Lost:** the first time on this hike, Lost becomes **[3]**. Every time after, it goes up **[1]**.
2. **Loses Energy equal to their Lost**, through the usual stat change, so reaching 0 Energy gives an injury as always.

- **It lasts all hike:** Lost never goes down, never wears off and can't be cured (cures and "every negative condition" skip it). It counts for the whole hike, across biomes.
- **Hidden out of the storm:**
  - It shows as a chip only while the hiker stands in the storm: `LOST 4`.
  - Out of the storm it hides.
  - The hiker info panel keeps one quiet grey line: "Lost 4 (shows again if the storm catches them)".
- **Saved:** `hiker.lost: number` (0 = never caught).

### 6.4 The look: all clouds (Wyatt)

The storm is a blanket of clouds over the covered rows, in the map's painted look: round cloud masses lit from the upper left like the map's trees, in slate tones.

- **The art** (new, in `public/assets/map/storm/`):
  - `storm-field.png`: 512 × 512, tiles both ways; the cloud cover.
  - `storm-front.png`: 512 × 240, tiles left to right; the ragged front. Its bottom 60 px fade out over the field.
  - The script that made them is `docs/mockups/dec7b/tools/storm_clouds.py`.
- **Layers, in map space:**
  - The clouds go over the tiles, lines, cost badges and place names of the covered rows, and under the hiker tokens.
  - The field fills from the front line down. The front strip sits [100] px above the line, so its cloud tops rise to about the edge between the last covered row and the next.
  - A soft shadow (`rgba(24,30,38,.28)` fading up over [200] px) sits on the land just ahead of the front.
- **Hikers in the storm** (Wyatt): their token shows **above the clouds**, fainter and darker: opacity [0.62], brightness ×[0.62], saturation ×[0.75]. Their selection ring and drag still work.
- **Covered tiles still work:**
  - Clicks and hovers pass through the clouds to the tiles under them.
  - A covered tile you can move to draws its reach outline above the clouds, so moving back is possible.
  - Its tip says "In the storm: Lost goes up and costs Energy each phase."
- **Motion:**
  - The field drifts sideways slowly ([6] px a second).
  - A faint lightning flash brightens a patch of cloud every [8–14] s.
  - When the storm moves at dawn, the front slides up to its new row over [1.2] s, with `weather.thunder`.
  - All of this is still with reduced motion (or the setting for fewer flashes).
- **Tomorrow's line:** a faint dashed line at the row the storm will reach tomorrow, with a small `TOMORROW` tag at its left end.
- **The day bar** gets a small storm chip after the phase icons in a biome with the storm: a cloud icon and `STORM`. Hover: "The storm moves up 1 row each morning. Hikers in it get Lost." (2 rows on Black Diamond's Biome 3.)
- **The Lost chip:** slate `#3A4654` with pale text.
- **Sound:**
  - When the storm moves: `weather.thunder` (it exists).
  - When a hiker is caught: the negative condition sound.
- **The log:** "The storm moves up a row." / "{name} is caught in the storm: Lost {n}, −{n} Energy."
- **The first time:** the first biome with the storm in a hike opens a short notice before its first morning (game text).

### 6.5 With everything else

- The storm is not the weather; the weather keeps rolling as usual.
- Night events happen in or out of the storm as usual.
- Scouting tools and Trail Signs work on covered tiles.

## 7. Black Diamond's score: how far up the trail (Wyatt)

Mock-up: `black-diamond-board.png`.

Wyatt: "The point of nightmare is not to make it to the end, it's to see how far you can make it." Getting to the end should be a very hard thing to do.

### 7.1 The counters

- **The main counter: rows climbed, a single number** (Wyatt: no "out of").
  - Each biome counts its rows from the trailhead to the checkpoint: its middle rows + 1, so 8 a biome on Black Diamond.
  - **Climbed:** every finished biome's rows, plus, in the biome the hike ended in, the highest row any hiker reached (visited tiles, as `trailRowsOf` does today).
  - A summit is 24.
- **Second: challenges beaten.** Each challenge counts once, when any hiker passes it.
  - This is a new tally count, `beaten`, kept like `faced` (by section and tile).
  - Count it on every level; the hike graph uses it too.
- **Third: items crafted** (the tally's `crafted`).

### 7.2 The board

On Black Diamond, the summit and Hike Abandoned screens' board replaces the seven lettered rows:

- **Titles:** the title and subtitle as now.
- **The big number** with `ROWS CLIMBED` beside it.
- **The trail line** (7.3), with the hike's biome names under the bands and a `BEST {n}` mark where the pass's best was before this hike.
- **Two plain rows:** `CHALLENGES BEATEN 23` and `ITEMS CRAFTED 9`.
- **No grades:** no letters and no overall grade. Where the overall sits: `◆ ON BLACK DIAMOND`.
- **New best:** a `NEW BEST` stamp when it beats the pass's best.
- **A Black Diamond summit:** a gold `BLACK DIAMOND SUMMIT` stamp, and the walked trail turns gold.
- **The safe board** (the end screen's fallback) shows the same lines.

### 7.3 The trail line (Wyatt: a straight bar in a trail's line style)

It replaces the plain bar, both here and in the tracker (5.4). It's a straight line across, from the trailhead to a small mountain:

- **The casing:** cream, 14 px, under the whole line.
- **Walked:** solid black (`#1F1F24`, 8 px), from a cream trailhead circle to the furthest point.
- **The rest:** round brown dots (`#8C7F6C`).
- **The end of the part walked:** a black flag, with the number beside it.
- **Biomes:** a short tick where each biome begins, with the biome's name under its third (the hike's biome names on the board, `BIOME 1/2/3` in the tracker).
- **Marks:**
  - the earlier best as a cream circle on the line, with `BEST {n}` over it;
  - other tries' ends as small ✕ marks over the line (the tracker only).

### 7.4 Past Hikes and the pass

- **The row:** a Black Diamond hike's row shows a black badge, `◆ 17` over a small `ROWS`, instead of a letter. Its line is the usual `BLACK DIAMOND · 14 DAYS · biomes`.
- **The board:** clicking the row shows the Black Diamond board.
- **The record:** `PastHike` gets `blackDiamond?: { climbed: number; beaten: number; crafted: number }`. Its `card.rows` stay empty for these.
- **The pass:** keeps `bestBlackDiamond: { climbed, beaten, crafted, days } | null`, `blackDiamondTries` and the ends of the last [8] tries (for the ✕ marks).
  - Better is more climbed, then more beaten, then more crafted.
  - Black Diamond hikes don't change the letter bests.

## 8. Dodge's sun spots: smaller and fainter (Wyatt)

Mock-up: `dodge-heat-smaller.png` (before and after).

This changes 53 §9.4's look only:

- **Size:** about half: [16] px across in the 320×240 scene (was about 29), with the little sun inside scaled to match.
- **Fainter:** drawn at [45] % opacity, the glow at [30] %.
- **Touching:** the touch area is the spot's new size.
- **Everything else** as 53 §9.4.

## 9. The hike graph: How the Hike Went (Wyatt)

Mock-up: `hike-graph.png` (sample data).

A line graph of the whole hike, phase by phase, with a line for each hiker. Pointing at a phase shows what happened in it.

### 9.1 What's kept

- **A snapshot after every phase:** at the end of every phase (in `endPhase`, before anything resets) and once when the hike ends, the state gets a row in `state.history`:

  ```ts
  interface PhaseSnap {
    day: number;
    phase: Phase;
    section: number;
    caps: number; // the party's purse
    hikers: Record<HikerId, {
      energy: number; appetite: number; morale: number; injuries: number;
      resources: number; // resources held
      passed: number; crafted: number; // running totals
      status: 'active' | 'passedOut' | 'checkedIn' | 'abandoned';
      notes: string[]; // what happened this phase, at most [4]
    }>;
  }
  ```
- **Per-hiker running totals:** the score tally keeps `passedBy` and `craftedBy` by hiker.
- **Notes:**
  - They come from the events logged during the phase, turned into short lines by one `noteOf(event)` function (one case per event kind; kinds it doesn't know are skipped). For example:
    - "Scavenged Wood ×2 and Stone.";
    - "Passed Bobcat Attack (Tier II): +3 caps.";
    - "Failed River Flood: −2 Energy, 1 injury.";
    - "Crafted Trail Mix (Quality 3).";
    - "Caught in the storm: Lost 3.".
  - At most [4] lines a hiker a phase, each at most [70] characters; "…and 2 more" when there are more.
- **Old saves** have no history; the graph button hides until a hike has one.

### 9.2 The window

- **Where it opens:** `📈 HOW THE HIKE WENT`, a button on the summit and Hike Abandoned screens and on Past Hikes' board.
  - It opens a big ParchWindow (about 1480 × 920), kicker `PAST HIKES · {date}`, title "How the Hike Went".
- **The tabs:** a row of toggle chips:
  - `ENERGY`, `APPETITE`, `MORALE`, `INJURIES`, `RESOURCES HELD`;
  - `CAPS` (one party line);
  - `CHALLENGES PASSED` and `ITEMS CRAFTED` (running totals).
- **Several at once, on the same axis, to compare them** (Wyatt):
  - Up to 4 tabs can be open together, all drawn on **one plot with one axis**.
  - Each open tab takes the next free line style: solid, dashed (`7 6`), dotted (`1 5`), dash-dot (`8 4 1 4`). Its chip shows that style, and a small style key sits at the right end of the legend row.
  - Opening a 5th closes the oldest. It opens on `RESOURCES HELD`.
- **The axis:** one count axis, from 0 to the largest value among the open tabs, with round steps.
  - Energy, Appetite, Morale, Resources and Injuries all fit well together (0–10 or so).
  - Caps and the running totals run higher, so the small ones sit low when they're open together. That's expected; the tooltip always gives the exact numbers.
- **Hikers:** clicking a hiker in the legend hides or shows their lines (hidden ones fade and are struck through), so one hiker's tabs can be compared alone.
  - Every hiker starts shown.
- **The day axis:** days along the bottom, each split into three phase ticks (M, A, N). Night columns are shaded faintly, and a dashed mark with `BIOME 2` (and so on) shows where each new biome began.
- **The lines:**
  - one per hiker per open tab: the hiker's color, the tab's style, 2.2 px, drawn as steps, since a value holds through its phase;
  - lines with equal values sit [1.8] px apart, so none hides another;
  - when only one tab is open, names sit at the right ends, nudged apart. With more, the legend and the style key name them.
  - A hiker who leaves the hike: their lines stop there.
- **Line color:** a party color too pale for a line on parchment uses a darker step of the same hue that reaches 3:1 against `#FBF5E6`. Today that's only Ellie's gold `#EBC04A` → `#B07F0A`; check with `validate_palette`.
- **The legend** above the plot: each hiker's portrait, a short line in their color and their name, then the style key.
- **Pointing at a phase:**
  - That phase's column lights up, with a dot on each line.
  - A dark tooltip beside the column (flipping sides near the edge) shows `DAY 4 · AFTERNOON`, then for each shown hiker:
    - a short line in their color;
    - their name;
    - the open tabs' values (`EN 6 · AP 5`);
    - that phase's notes.
  - Keyboard: ← → move the phase.
- **A table:** `▦ Show as a table` under the plot swaps it for a table: one row a phase, one column a hiker per open tab, plus the notes. It's the same data for anyone who can't read the lines.
- **Kept:** Past Hikes keeps `history` for the last [5] finished hikes (older ones drop it, and their button hides) so saves stay small.

## 10. Building with levels from now on

To Wyatt's question, "would adding difficulties make further implementations harder?": mostly not, if new work follows four rules.

1. **Levels are a few dials, not copies of content.** New challenges, items, hikers and biomes need no per-level versions: the dials (tiers, share, prices, injuries, storm) apply to them as they come in.
2. **Only add a per-level number when a feature needs it.** When one does, it goes in `difficulty.ts` with **the same value at every level** until it's tuned.
3. **Never assume 3 biomes or a fixed length.** Use `lastSectionIndex`, `runBiomes` and the hike's saved `sectionRows`.
4. **Tune Medium as things are built.** The other levels' numbers stay first guesses (`TODO(wyatt)`) until one balance pass near the end.

## 11. Numbers (`difficulty.ts` and `balance.ts`, `TODO(wyatt)`)

| What | Number |
|---|---|
| Biome length | Easy ×[1], Medium ×[1.3], Hard ×[1.1], Black Diamond ×[1.3] |
| Challenge share | Easy [40] %, Medium [50] %, Hard [70] %, Black Diamond 100 % |
| Tier offset | Easy −1, Medium 0, Hard +1; Black Diamond always V |
| Packing items | Easy +[1]; Black Diamond at most [3] |
| Luck | Easy +[1], Black Diamond −[1] |
| Rarer finds | ×[1.2] / ×1 / ×[0.9] / ×[0.8] |
| Night events | ×[0.7] / ×1 / ×[1.2] / certain |
| Woods Monster | ×[0.5] / ×1 / ×[1.5] / ×1, at most [50] % |
| Appetite lost every phase | Black Diamond [1], others 0 |
| Shop prices | ×[0.9] / ×1 / ×1 / ×[1.15] |
| Injury limit | the 4th / 3rd / 2nd / 1st passes them out |
| Full-length bonus | +[5] to the overall average |
| Caps ceiling | [14] for two biomes, [20] for three |
| Storm | [1] row a day; Black Diamond's Biome 3 [2] |
| Lost | first time [3]; +[1] each phase in the storm after |
| Storm look | front [100] px above the line; shadow [200] px; drift [6] px/s; lightning every [8–14] s; tokens in it: opacity [0.62], brightness ×[0.62], saturation ×[0.75] |
| How Hard? | trail draw-in [0.5] s; length slide [0.3] s; the window about 1360 × 960, buttons about 400 wide, the map about 810 wide |
| Black Diamond tries kept | the last [8] ends |
| Sun spots | [16] px, [45] % opacity, glow [30] % |
| Hike graph | [4] notes a hiker a phase, [70] characters; history kept for [5] hikes; lines [1.8] px apart |
| Foods | the table in section 1 |

## 12. Tests

- **Foods:**
  - Each changed food's values at Q1–Q5.
  - Old Spaghetti Factory: Happy once per hiker.
  - Meatball Soup: its +1 only on the first bite.
  - Butterfinger: in Tier I's tables, with Lucky only on the first bite.
  - Kirkland: no Buzzed at Q3.
- **Levels:**
  - Middle rows (5, 7, 6, 7).
  - Biome counts:
    - normal 2 for Easy and Medium;
    - full 3;
    - Hard and Black Diamond 3.
  - Normal hikes end on a slot-3 biome.
  - The challenge share.
  - Tiers: Easy never below I, Hard never above V, Black Diamond always V (extreme spaces too).
  - Packing items for parties of 2 and 4 on Easy and Black Diamond.
  - Black Diamond's night hit chance is 1, and a watched tile is safe.
  - Black Diamond's Appetite loss each phase (3 a day), and its injury at 0.
  - Prices are rounded and at least 1.
- **Score:**
  - Targets per row.
  - The caps ceiling per biome count.
  - The full-length bonus: it can lift a letter, never makes a P, and is never above A+.
  - Bests kept by level and length.
- **Injuries:**
  - Each limit passes out at the right injury.
  - Curing below it wakes the hiker.
  - The pip count.
  - An old save stays at 3.
- **How Hard?:**
  - It opens for an empty slot only.
  - The added-challenge list matches each level's settings.
  - The Trail map look setting swaps the image.
  - It remembers the level and length.
  - Black Diamond is locked until a Hard summit, with old summits read from Past Hikes.
  - The start mark is in Biome 2 at normal length.
- **The storm:**
  - It starts at −1, doesn't move on a biome's first morning, and moves 1 a day (2 in Black Diamond's Biome 3).
  - Hard has it only in Biome 3; Easy and Medium never.
  - Lost: 3 the first time, +1 each phase after; the Energy loss equals Lost.
  - Lost is kept out of the storm and across biomes, and cures don't touch it.
  - Checked-in hikers are safe.
  - The Merchant isn't placed on covered tiles.
  - Old saves are `'off'`.
- **Black Diamond:**
  - Climbed: 8 a finished biome plus the highest row reached; a summit is 24.
  - `beaten` counts each challenge once.
  - The pass's best and its tie-breaks.
  - The tries' ends are kept.
  - The badge.
  - The `'nightmare'` → `blackDiamond` migration.
- **Sun spots:** the touch area matches the new size.
- **Hike graph:**
  - A snapshot after every phase and one at the end.
  - Totals by hiker.
  - `noteOf` for every event kind it knows, with the line limits.
  - History kept for the last 5 hikes only.
  - A save round-trip with history.
- **Save migration** from the last version:
  - `sectionRows` 5;
  - `length` `'full'` for the old 3 biomes;
  - `rules.storm` `'off'`;
  - `lost` 0, `beaten` 0;
  - `history` empty.

## 13. Not in this update

- **Custom mode** stays COMING SOON. When it's built, **Storm** is one of the rules it can add to any hike (Wyatt), with the others its line names (party size, biomes, weather).
- **Endless** picking a level.
- Better rewards on harder levels.
- A shorter Merchant timer on two-biome hikes, if playtesting wants it.
- Run-clock targets for full length, Hard and Black Diamond.

## 14. Decisions

**Wyatt:**
- The food audit, with his changes; brackets are ranges by Quality (or rolled where the card says).
- The levels table's markup:
  - Hard 70 % and +1 tier;
  - Black Diamond 100 %, always V, at most 3 items and certain night events;
  - Appetite ×1 everywhere.
- Nightmare renamed **Black Diamond**.
- Each level's line (section 5.2 and the game text).
- Black Diamond: no Woods Monster increase; hikers lose 1 Appetite every phase.
- Injuries carried: 3 / 2 / 1 / 0.
- Two-biome Easy and Medium (Biome 1 from slots 1–2, Biome 2 from slot 3), with full length as a choice.
- Length scoring: targets scale, a full-length bonus and separate bests.
- Easy, Medium and Hard open from the start; Black Diamond after a Hard summit.
- How Hard?'s layout:
  - color buttons with their marks (Hard a red triangle);
  - the details on the side;
  - a modern trail map whose three trails share a trailhead, wind like real trails, go from gentle to hard-looking, and go from grey dotted to solid and colored; painted by default, with Bold and Bold color as a setting;
  - a tidier pane: the length picker with tiles a biome, injury, challenge and starting-tier pictures, added challenges only on Hard and Black Diamond, the map just above `START ▶`;
  - a Biome 2 start at normal length;
  - Black Diamond's tracker in place of the map.
- The Storm, Lost and 2 rows a day in Black Diamond's Biome 3; the storm drawn as clouds, with hikers in it shown above them, fainter and darker.
- Black Diamond scored by rows climbed, as a single number, plus challenges beaten and items crafted; the bar straight, solid where walked and dotted for the rest.
- The hike graph: tabs, a line per hiker, phases on the axis, notes on hover, several tabs on the same axis with dashed and dotted lines.
- The sun spots smaller and fainter.

**Claude's calls (flag these to Wyatt):**
- Passing out at the limit (not leaving at once).
- The trails' routes, the level colors, the cutout marks, the three indicator pictures, the added-challenge wording and the Trail map look setting's name.
- The tracker's stats (best challenges, best items, longest hike, tries).
- The +[5] bonus and the caps ceiling.
- The storm's front, shadow, drift, lightning and token numbers.
- Covered tiles still clickable, with reach outlines over the clouds.
- Tomorrow's line, the day bar chip and the first-time notice.
- The Merchant keeping out of the storm.
- The graph's one axis from 0 to the largest open value, steps, at most 4 tabs, hiding hikers from the legend, the table view, and history kept for 5 hikes.
- Kirkland's Energy as [2–4]; Pumpkin Pie's Appetite fixed at 2.
- The sun spots' numbers.
