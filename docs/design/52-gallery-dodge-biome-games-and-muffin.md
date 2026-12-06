# 52. The Gallery's hiker pick and Dodge, sand in Dodge, five biome games, game changes, and Muffin's paths

This is Wyatt's second list from the evening of December 6, packaged with spec 51. The words are in `52-game-text.md` (the Game Text doc's **New: Dec 6 evening, part 2** tab). Numbers in [brackets] are first guesses for `balance.ts`, marked `TODO(wyatt)`. Mock-ups are in `docs/mockups/dec6-evening/`. **The tutorial's polish is still on hold** (Wyatt).

What's in it:

1. The Minigame Gallery: a portraits-only hiker pick, the grid keeps its place, and Dodge as one tile plus a Dodge chip.
2. Dodge's sand floor (Painted Hills and High Desert).
3. Dodge's hot floor: a bit dimmer.
4. Five biome games: Leaf Search, Leaf Raker and Pile Jump (Autumn Hardwoods); Cliff Dive and Beach Glass (Oregon Coast).
5. Rope Swing: a longer course, a following camera, and a power bar.
6. Floor Is Lava: rocks to throw, and things to throw them at.
7. Cocoa Counter: walk anywhere, and brewers that brew in batches.
8. Muffin's paths.
9. A small fix: Nose for Trouble's words on Nosework Ellie.
10. Not in this update.
11. Numbers. 12. Tests. 13. Decisions.

---

## 1. The Minigame Gallery

### 1.1 Who's Playing?: portraits only (Wyatt)

"The Minigames in Gallery don't need traits or classes, so make the hiker selection just circular portraits of the unlocked hikers so far, with no traits or sorting." Mock-up: `gallery-hiker-pick.png`.

- **The window:** a parchment window, **Who's Playing?**, with the kicker MINIGAMES · {PASS}. It replaces Hiker Select's list, spots, cards, sorting, Order and Group by, sidebar and traits in this mode.
- **The portraits:**
  - A grid of round portraits (about 104 px) of the hikers this pass has unlocked (everyone in dev mode; never WIP hikers), each with its name under it.
  - They're in roster order.
  - The crop uses `portraits.json`'s `faceY`. A hiker without a portrait shows their family icon in the circle.
- **Picking:**
  - Click a portrait to pick it, and click again to unpick. Up to 4 can be picked.
  - A picked portrait gets a thick ring in that party slot's color and a badge with its number (1–4), in pick order. **They play in that order.**
  - Unpicking renumbers the rest. At 4 picked, the others dim a little and a 5th click does nothing (a soft `ui.error`).
- **The footer:** ◀ Back, the picks in words (`3 PICKED: FINN · ELLIE · MOM`), and **PLAY ▶**, which is off until 1 is picked.
- The picks are still remembered per pass (spec 50).
- **Keyboard:** arrows move a focus ring, and Enter or Space picks.

### 1.2 The grid keeps its place (Wyatt)

Coming back to the minigames window, from a game's page or from playing, puts the grid **exactly where it was**: the same chip, the same scroll position and the same tile focused. Keep this in the Gallery mode's state for the session, and restore the scroll after layout, with no visible jump. Leaving the mode (EXIT) forgets it.

### 1.3 Dodge: one tile in Movement, and a Dodge chip (Wyatt)

"Put Dodge in its usual spot in Movement, but just make it normal Dodge, and have the player select the creature at the top along with tier. Then, add a Dodge tab to the minigame types tab, which then displays all the different versions as their own."

- **In Movement (and All):**
  - One tile, **Dodge**. Its poster is the creature picked last, Bee Attack!'s at first.
  - The Dodge family's section (spec 50's DODGE header and its tiles) **leaves Movement**.
  - The tile is open once any Dodge card has been seen on this pass (or in dev mode).
- **Dodge's page:**
  - A **CREATURE** picker at the top beside the tier: a row of chips, each with the creature's small portrait (the `Portraits.tsx` heads) and name.
  - The creatures are Bees, Squirrels, Ants, Bobcat, Bear, Sword Bear, Gun Bear, Snow Leopard, Snowgirl, Stampede, Eagle, Toupee Eagle, Freeagle and the **Woods Monster**.
  - A creature whose card hasn't been seen is greyed with a lock and the tooltip "Meet it on the trail to play it here." (all open in dev mode).
  - Picking one sets the game's animal (and the Eagle's version), and the page's poster and still follow it.
  - Floors stay in MORE SETTINGS, now with SAND (section 2).
- **A new Dodge chip** after Movement in the chip row lists **every version as its own tile**: spec 50's per-card tiles, the three Eagles and the Woods Monster. Each has its poster, open by the same `seenCards` rule.
- **Where was the Woods Monster?** He's in the game (the boss from `12-minigames-dodge.md`), but no card uses him. Spec 50 made a tile per card, so he was only reachable in dev mode, through MORE SETTINGS. Now he's in the picker and has a tile in the Dodge chip.
  - He's open once the pass has seen any Dodge card (Claude's call: nothing on the trail unlocks him).
  - He has no poster: show his portrait on the tile, and add a Woods Monster poster to Art needed.

---

## 2. Dodge's sand floor (Wyatt)

"Add a Sand floor to Dodge for Painted Hills and Desert: this splits the arena into a 5×5 (or 6×6 if it works better) grid, and picks a few random boxes from that grid to be sand at the beginning. Hikers move much slower on boxes with sand." Mock-up: `dodge-sand.png`.

- **Where:**
  - `floorFor()` gives `'sand'` in the **Painted Hills** and the **High Desert**.
  - `DodgeOptions.floor` gains `'sand'`.
  - MORE SETTINGS can pick it anywhere.
- **The grid:**
  - **6 × 6** (Claude's call: smaller patches leave more room to plan a path).
  - It's kept as fractions of the box, so the patches stretch with the box when it changes (the Sword Bear's shrink, the Woods Monster's).
- **The sand:**
  - At the start, [6] cells at Tier I, [7] at II, [8] at III, [9] at IV and [10] at V become sand, seeded.
  - It's never the cell the sprite starts in, and never 3 in a row (Claude's call: no wall of sand).
- **On sand** (the sprite's center decides), the sprite moves at **×[0.45]** speed, with small sand puffs behind it, like the ice slide marks.
  - Ice wins over sand (the Freeagle's oil puddles).
  - The bot (demo) goes around sand when it can.
- **The look:** `art/minigames/sand.png` goes in `public/assets/minigames/dodge/`. It's a seamless 32 × 32 muted tan with wind ripples, drawn per cell with a 1-unit darker edge. It's real color, like the hot floor (Claude's call, `TODO(wyatt)`; a greens version is easy if Wyatt prefers). The generator is `mockups/tools/sand.py`.
- The pop-up gets the rule line "Sand slows you down." in those biomes.

---

## 3. Dodge's hot floor: a bit dimmer (Wyatt)

"Could we also make the lava floor for Dodge just a bit more subtle? Maybe lower the brightness or opacity a bit?"

- `art/minigames/hot-floor.png` in this package is already the dimmer one: the stones and cracks at about **80 %** brightness (`hotfloor.py`'s `DIM` argument, 0.8).
- Everything else in 51 §7 stands: 64 × 64, still, no glow. Before and after: `hot-floor-before.png` and `hot-floor-after.png` (the dimmer one).

---

## 4. Five biome games

Each one is a card limited to its biome (`biomes: [...]`, like Coastal Cliff), with a pop-up, a bot for the demo, a Gallery tile and testing-tab settings, like every game. They're drawn in the GPS greens; each hiker's thing is in their party color. All five are **challenges** (Wyatt). Mock-ups: `leaf-search.png`, `beach-glass.png`, `leaf-raker.png`, `pile-jump.png`, `cliff-dive.png`. Use existing sounds where they fit (paper and cloth rustles for leaves and stones, the wind whoosh for falling, a splash, the found chime), and list any missing ones in `33-sound-list.md` as not made.

### 4.1 Leaf Search (Autumn Hardwoods) and Beach Glass (Oregon Coast)

One new game, `leafSearch`, in the Search category, with a `beachGlass` skin.

- **The board:** the whole party plays **one board together**, against one clock.
  - Leaf Search: a forest floor covered in leaves of 3 shapes, overlapping.
  - Beach Glass: wet sand covered in rounded stones.
- **Each hiker's item** is hidden somewhere under the cover, in their color: a **mitten** in Leaf Search (Claude's call), a piece of **sea glass** in Beach Glass.
- **Dragging:**
  - Press on the topmost leaf or stone under the pointer, drag it, and let go to drop it. Things on top have to move before the ones under them.
  - A quick tap flicks it a short way, for phones.
- **Found:** an item counts once [60] % of it is uncovered. It hops up with the found chime, its hiker's pip lights in the found strip (top right), and it stays uncovered.
- **Pass and fail:** when time runs out, **each hiker whose item is still hidden fails.** It's a passing challenge, per hiker.
- **By tier:**

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Time | [30] s | [28] s | [26] s | [24] s | [20] s |
  | Leaves or stones | [60] | [80] | [100] | [120] | [150] |
  | Decoys | — | — | gray gloves or plain glass, [3] | [4] | [6] |
  | Falling cover | — | — | — | leaves drift down (waves shift stones) every [3] s | every [2] s |

- **Penalty:** lose {x} Appetite (like Fossil Dig).
- **Prepare:** Find the Object's (Fossil Dig's) levers.
- **The cards:** Leaf Search is from Tier I, Forest nodes, Autumn Hardwoods only. Beach Glass is from Tier I, any node, Oregon Coast only.

### 4.2 Leaf Raker (Autumn Hardwoods)

A new game, `leafRaker`, in the Movement category. One hiker at a time, in line order.

- **The scene:** a top-down lawn with leaves scattered on it, and a tarp in a corner.
- **Controls:**
  - WASD or the arrows walk the hiker ([70] units/s).
  - **The rake reaches from the hiker toward the mouse pointer** (a fixed reach of [26] units).
  - Leaves the rake's head touches are pushed along with it as the hiker moves or the rake turns.
  - Phones: the Pad walks, and a drag on the scene aims the rake.
- **Pass:** get the tier's number of leaves onto the tarp before time runs out. Leaves count while they're on the tarp.
- **By tier:**

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Leaves to get on the tarp | [20] | [22] | [25] | [30] | [35] |
  | Time | [45] s | [45] s | [45] s | [45] s | [40] s |
  | Gusts | — | — | blow loose leaves a short way, every [6] s | every [5] s | every [4] s |
  | The tarp's edge | — | — | — | leaves near the edge can blow off | the same |

- **Penalty:** lose {x} Energy.
- **The card:** from Tier II, Forest and Wildlife nodes, Autumn Hardwoods only.

### 4.3 Pile Jump (Autumn Hardwoods) and Cliff Dive (Oregon Coast)

A new game, `pileJump`, in the Movement category, with a `cliffDive` skin. One hiker at a time.

- **The fall:**
  - The hiker jumps off a cliff top, and the camera follows them down a tall shaft between the cliff and the trees.
  - A meter shows the depth, and a gauge on the right edge shows how far is left.
- **Steering:** A D or ← → push them sideways, with a little drift. Phones use ◀ ▶.
- **In the way:**
  - Pile Jump: branches sticking out from both sides, and birds flying across.
  - Cliff Dive: rock outcrops and gulls.
  - **A hit costs a heart** ([2] hearts) and knocks the hiker sideways.
- **The landing (Wyatt):**
  - **Land in the target:** the leaf pile, or the deep water between the rocks. A small arrow marks it as it comes into view.
  - Landing outside it, or losing every heart, fails.
- **By tier:**

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Drop, in screens | [3] | [4] | [4] | [5] | [6] |
  | Things in the way | few | more | more | many | many |
  | Target width | [64] | [56] | [48] | [40] | [34] units |
  | Gusts | — | — | push sideways | the same | the same |
  | Birds or gulls | single | single | single | flocks | flocks |

- **Penalty:** a Fall (like Coastal Cliff's "over the edge"), and they stay on the tile.
- **The cards:** Pile Jump is from Tier I, Forest and Mountain nodes, Autumn Hardwoods only. Cliff Dive is from Tier I, any node, Oregon Coast only.

---

## 5. Rope Swing: a longer course, a following camera, and a power bar (Wyatt)

"Make it a longer course, with the ropes a bit further apart. The camera follows the hiker. Add it so the hiker needs to hold space to jump further, and the bar goes up and down. That way they also need to time when to start powering up their jump." Mock-up: `rope-swing.png`.

- **The course:**
  - About [2] screens long at Tier I, up to [4] at Tier V.
  - The ropes are about **1.5×** today's distance apart, and the rope count still rises by tier.
- **The camera** follows the hiker sideways, smoothly. It keeps them about a third of the way in from the left and stops at the course's ends.
- **The course strip:** a small strip under the HUD shows the ropes as dots and the hiker's spot.
- **The power bar:**
  - **Holding Space** (or a click, or the button) **starts a bar beside the hiker that climbs and falls**: one full sweep up and down in [1.0] s at Tier I, down to [0.7] s at Tier V.
  - **Letting go jumps**: off the ledge, or off the rope. The launch speed is the rope's swing speed plus the bar's power × [boost].
  - A tap jumps with almost no power, as today.
  - So the player has to start pressing at the right moment, for the bar to be high just as the swing goes forward.
  - The dotted landing arc (Tiers I–II) follows the bar's power.
- Wind gusts (III) and frayed ropes (IV) stay.

---

## 6. Floor Is Lava: rocks to throw, and things to throw them at (Wyatt)

"Add the ability to throw rocks in an arc towards where the mouse is pointed when pressing E. At higher tiers, add enemies like bats and other things that either move left and right at a set height, or slowly move towards you from the top or bottom. So you have to throw the rocks at them to make them go away. At higher tiers there are more of them, and they have more health." Mock-up: `floor-is-lava.png`.

- **Throwing (from Tier II):**
  - **E throws a rock** on an arc that passes through the mouse pointer when it's in range ([140] units), else as far as it goes.
  - **Unlimited, with a [0.8] s cooldown** (Wyatt).
  - Phones: a tap on the scene throws at that spot.
  - Rocks fall away off-screen and don't hurt the hiker.
- **Enemies:**
  - **Bats (Tier II+):** each flaps left and right at a set height, between the walls.
  - **Embers (Tier III+):** they float up slowly from the lava toward the hiker.
  - **Crows (Tier IV+):** they dive slowly from the rim toward the hiker.
  - Touching one knocks the hiker a few widths away, like the erupting rocks, and costs nothing else.
  - **A rock hit takes 1 health.** At 0 they poof away for good. Health pips show over each one.
- **By tier:**

  | Tier | II | III | IV | V |
  | --- | --- | --- | --- | --- |
  | Bats | [2] | [3] | [3] | [4] |
  | Embers | — | 1 every [12] s | 1 every [10] s | 1 every [8] s |
  | Crows | — | — | 1 every [14] s | 1 every [10] s |
  | Health | 1 | 1 | [2] | [3] |

- The bot (demo) throws at the nearest enemy in its way.

---

## 7. Cocoa Counter: walk anywhere, and brewers that brew in batches (Wyatt)

This replaces 50 §6.2's aisle and 6.3's pots. Patrons, wishes, misses and winnings stay as they are. Mock-up: `cocoa-counter.png`.

- **Moving:** **WASD or the arrows walk the hiker anywhere in the kitchen** ([70] units/s). It's free movement, not stop to stop.
- **The layout:**
  - The counters run from the door (left) to the kitchen's rail.
  - The kitchen is the open floor to the right of the rail.
  - **The brewers stand in its top-right and bottom-right corners**, 2 up top and 2 below, in their own area. At tiers with fewer kinds, only the first brewers are there.
- **E does everything,** by where the hiker is:
  - **near a brewer with cocoa:** take 1 mug onto the tray (the tray holds [4], first in, first out);
  - **near an empty brewer:** hold E to brew faster;
  - **at a counter's end:** slide the tray's first mug.

  Phones use the Pad's button.
- **Brewers (Wyatt):**
  - Each holds **[5]** mugs at Tiers I–II, [4] at III–IV and [3] at V.
  - When one runs dry, it starts brewing a full batch ([6] s). **Holding E there brews ×[3] faster**, and a ring shows the progress. When it's done, the brewer is full again.
  - That replaces "brews 1 mug every 3 s on its own".
- **The symbols (Wyatt):** **Square, Circle, Triangle, Snowflake**, on brewers, mugs and wishes. Kinds 1–4 are Classic (square), Marshmallow (circle), Peppermint (triangle) and Mint (snowflake).

---

## 8. Muffin's paths (Wyatt)

Muffin the Cat gets Skill Trails: a **Scavenger** path and a **Hardy** path (Wyatt).
- He loses his old trait slots and the Crafter class.
- His starting bag becomes no kit, like Coco (Claude's call: he's no longer a crafter).
- Morale type: **Energetic** (Claude's call, `TODO(wyatt)`: the early riser who's restless at full Energy).
- Keep his difficulty at [3] for now (`TODO(wyatt)`).

Write him like the Dec 5 hikers: a `treesDec6.ts` with his trees, effects in `effectsDec6.ts`, and numbers in `BALANCE.trails.muffin`. Upgrades are written out as the step they build on, then what's new (42 §11). Costs by tier are as for the others. The words are in `52-game-text.md`.

### Scavenger: Early Cat Gets the Bird

| Tier | Step | Does | Levels |
| --- | --- | --- | --- |
| 1 | Early Cat Gets the Bird | +1 Luck in the Morning | L2: also +1 Morale at the start of each Morning · L3: +2 Morale then |
| 2 | Early Cat Gets the Bird II (upgrade) | Scavenging in the Morning shows 1 more card | L2: 2 more cards · L3: and keep 1 more |
| 3 | Early Cat Gets the Bird III (upgrade) | In the Morning, items are likelier when Muffin scavenges (+[5] points, like Pirate) | L2: +2 Luck in the Morning |
| 4 | Early Cat Gets the Bird IV (upgrade) | Muffin gets another turn in the Morning (once a day) | — |

### Hardy: Food Finished, Catsumer, Restless

| Tier | Step | Does | Levels |
| --- | --- | --- | --- |
| 1 | Food Finished | When **another** hiker on Muffin's tile eats the last bite of a food, Muffin gains that bite's Appetite too | L2: their first bite also gives Muffin 1 Appetite · L3: every bite but the last gives Muffin 1 Appetite |
| 2 | Catsumer (a switch) | On: Appetite Muffin would gain (eating, Food Finished, anything) is Energy instead, 1 for 1, up to his maximum. Off: as usual | — |
| 3 | Restless | Night events can't happen to Muffin while his Energy is full | L2: at 9 or more · L3: at 8 or more · L4: at 7 or more |
| 4 | Restless II (upgrade) | When a phase starts with Muffin's Energy full, he gets another turn that phase | — |

- "Full" means his maximum Energy. The level thresholds are Wyatt's numbers (9, 8, 7); if his maximum is ever not 10, keep them as written (`TODO(wyatt)`).
- "Another hiker" in Food Finished is Claude's reading: Muffin's own eating already gives him Appetite.
- His steps need icons (Art needed): Early Cat Gets the Bird, Food Finished, Catsumer and Restless. Until then they show the class glyph.

---

## 9. A small fix: Nose for Trouble's words on Nosework Ellie

Nosework Ellie shares Duke's Nose for Trouble path, and her card says "each tile next to **Duke**". Make the step's words name the hiker who has it, and check that its effect works from her tile, not Duke's. The Tier III line ("costs Duke, Cody and Scarlet … less") stays as written until Wyatt says what it should be for Ellie (`TODO(wyatt)`).

---

## 10. Not in this update

- **Grandpa Wink's paths (Wyatt is thinking about it, not decided):** his Packer path (Prepper) may move to Prepared Wink, with an **Architect** path in its place, so the starting six have a crafter of every type (food, clothes, tools, shelters). Don't change it yet.
- Medium as 2 longer biomes (spec 51 §10).
- The tutorial's polish.

---

## 11. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Value |
| --- | --- |
| Sand cells (6 × 6) | [6, 7, 8, 9, 10] by tier |
| Speed on sand | ×[0.45] |
| Hot floor brightness | [0.8] (baked into the tile) |
| Leaf Search / Beach Glass | as in 4.1's table; found at [60] % uncovered |
| Leaf Raker | as in 4.2's table; reach [26]; walk [70] units/s |
| Pile Jump / Cliff Dive | as in 4.3's table; [2] hearts |
| Rope Swing | course [2]–[4] screens; ropes ×[1.5] apart; bar sweep [1.0]–[0.7] s; boost [x] |
| Floor Is Lava | rock range [140]; cooldown [0.8] s; enemies as in 6's table |
| Cocoa Counter | walk [70] units/s; brewer holds [5, 5, 4, 4, 3]; batch [6] s; held ×[3] |
| Muffin | Pirate-like item boost [5] points; his difficulty [3] |

---

## 12. Tests

- **Gallery:**
  - the pick shows only unlocked hikers (all in dev, never WIP), picks 1–4 in order and renumbers on unpick;
  - the grid's chip, scroll and focus come back after a game;
  - Movement has one Dodge tile;
  - the Dodge chip lists every version plus the Woods Monster;
  - the creature picker's locks follow `seenCards`.
- **Sand:**
  - `floorFor` gives sand in both biomes;
  - the cell count by tier;
  - never the start cell, never 3 in a row;
  - speed is ×0.45 on sand;
  - ice wins over sand;
  - cells follow box changes;
  - seeded.
- **The five games:**
  - pass and fail per hiker;
  - the tier tables;
  - a bot can pass Tier I;
  - each card only in its biome;
  - the skins.
- **Rope Swing:**
  - the bar's sweep;
  - power adds to the launch;
  - the camera follows and stops at the ends;
  - a tap still jumps.
- **Floor Is Lava:**
  - E throws through the pointer in range;
  - cooldown;
  - enemy health and counts by tier;
  - a touch knocks back;
  - nothing from Tier I.
- **Cocoa Counter:**
  - free movement;
  - E's three uses by position;
  - a dry brewer brews a batch, faster while E is held;
  - capacity by tier;
  - the new symbols.
- **Muffin:**
  - every step and level as in section 8;
  - Catsumer turns Appetite into Energy only while on;
  - Restless blocks night events at each level's threshold;
  - the extra turns happen once;
  - his steps show in Skill Trails.
- **Nose for Trouble:** Ellie's words name her, and the effect works from her tile.

---

## 13. Decisions

**Wyatt:**
- The Gallery's hiker pick as portraits only.
- The grid keeps its place.
- Dodge as one Movement tile with a creature picker, plus a Dodge chip with every version.
- Sand in Dodge in the Painted Hills and High Desert, on a grid, slowing hikers.
- A dimmer hot floor.
- The five biome games, all challenges.
- Leaf Search and Beach Glass with items in each hiker's color.
- The falling games land on a target.
- Rope Swing's longer course, camera and power bar.
- Floor Is Lava's rocks (unlimited, short cooldown) and its enemies, more and tougher by tier.
- Cocoa Counter's free movement, E, batch brewers and the four symbols.
- Muffin's two trees as Scavenger and Hardy.
- Wink's possible Architect swap, later.

**Claude's calls:**
- Every number in brackets.
- 6 × 6 for sand, and its tan look.
- The mitten.
- The decoys and falling cover.
- Leaf Raker's reach and phone aiming.
- The tier ramps for every new game and change.
- The Woods Monster's unlock and his missing poster.
- Muffin's morale type, his starting bag and "another hiker" in Food Finished.
- The kind–symbol pairing in Cocoa Counter.
- The Nose for Trouble wording fix.
