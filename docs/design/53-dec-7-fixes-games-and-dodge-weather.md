# 53. Dec 7: fixes, map tools and settings, Dodge's weather, the Merchant's selling, six games reworked, the Woods Monster's surprise, Wink and two trinkets

This is Wyatt's list from December 7. The words are in `53-game-text.md` (the Game Text doc's **New: Dec 7** tab). Numbers in [brackets] are first guesses for `balance.ts`, marked `TODO(wyatt)`. Mock-ups are in `docs/mockups/dec7/`.

**Not in this update:**
- **The food audit** waits for Wyatt's markup of the Design doc's Food audit tab. It comes as a small add-on.
- **Difficulty:** the next update, from the Difficulty plan tab.
- **The tutorial's polish** is still on hold.

What's in it:

1. Bugs.
2. The map tools strip: anywhere, flat, and hideable.
3. Settings: less in a hike.
4. Shift-drag a whole stack.
5. The score's caps: about 20, counting the start.
6. The Gallery's Who's Playing? gets the moving background.
7. The Merchant: selling, and new stock for caps.
8. Dodge's sand: spotted, smooth, in clumps.
9. Dodge's weather.
10. Bountiful Ranger Station.
11. Logjam: harder.
12. Train!: run the tracks and grab the gear.
13. Berry Patch, rebuilt.
14. Pile Jump and Cliff Dive.
15. Leaf Raker: one rake for the party.
16. Leaf Search and Beach Glass: big leaves and stones.
17. The Woods Monster: a rare surprise.
18. Cocoa Counter: one shift, colored patrons, bigger winnings.
19. Grandpa Wink's Just Around the Next Corner.
20. Two trinkets: Magic Dust and Magic Hammer.
21. Numbers. 22. Tests. 23. Decisions.

---

## 1. Bugs

### 1.1 Ellie's Garbage recipe, when it's her starting step

Garbage Connoisseur "learns her Garbage recipe", but that recipe is only a swap rule (`recipeSubs` in `content/trails/effects.ts`). Nothing in the recipe book shows it, so it looks unlearned.
- **The recipe book shows it** on Ellie's food page as a learned recipe, **Ellie's Garbage recipe**: food with Metal, Stone or Flint in place of Meat, Fish or Mushroom, with its Quality change at her level.
- **Check that a step picked at the start works like one learned later:** the swap is offered when she crafts food, on the trail and at the station's workbench. Wyatt picked it at the start and it didn't seem to work, so test that case first.

### 1.2 Night creatures' sounds when nobody was hit

`gameSounds.ts` plays the creature's own sound (the drunk hiker's, and the rest) on every `nightEvent`, even with no hits.
- With nobody hit, play only the soft all-clear (`night.good`): no creature sound and no group sting.
- With hits, nothing changes.

### 1.3 The Serious Businessman floats above the counter

His picture (and his arm overlay) stop 55 px above the bottom of the 465 × 800 frame. Every other ranger reaches the bottom.
- **Fixed art:** `art/shopkeepers/serious-businessman.png` and `serious-businessman-arm.png`, moved down 55 px. They replace the files in `public/assets/shopkeepers/`.
- **Add a test:** every shopkeeper picture's figure reaches the frame's bottom row.

### 1.4 The weather screen before the loading screen

After Rest & Go, the new day's weather screen shows on top of the station before the next biome's loading screen.
- **The fix:** in `GameScreen.tsx`, the weather screen also waits for `!loadingBiome` and for the spotlight to finish, the way the level-up waits.
- **The order is:** station, spotlight, loading screen, then the weather.

### 1.5 The level-up reel that wouldn't stop

In `LevelReel.tsx`, `stop()` returns silently when `peekLevelRoll()` gives nothing, so the strip spins forever. That happens when no level is waiting, or a free trinket's carrier hasn't been picked.
- **STOP never does nothing:**
  - if a trinket's carrier is pending, open WHO CARRIES IT?;
  - if no level is waiting, land on nothing and show CONTINUE;
  - log the reason in dev.
- **Find how it got there:** check every path into the reel (a spin again after Bonus XP, a trinket's carrier window closed with Esc, a recap reopened) and fix the one that left no roll waiting.
- **A test** for each case.

### 1.6 Find the Path: a trail tile that isn't next

Picking a trail tile that comes later costs a try, but it isn't turned into trees, so it looks right.
- **Make it impossible** (Wyatt's first option): `makeTrail()` never lays a tile up, left or right of an earlier trail tile, except the step it comes from. Then the only trail tile next to the hiker is always the next one.
- A test over many seeds.

### 1.7 The song between hiker select and the slots

The song stops and starts again between Hiker Select and the packing slots. **The same song keeps playing, with no stop, restart or fade.** Find what sends the music through a stop (the spotlight or loading between them setting no scene, or a version change) and keep the piece going when it's the same one.

### 1.8 A two-finger swipe on a touchpad goes back a page

The browser takes a sideways swipe over the map as "back".
- Set `overscroll-behavior-x: none` (and `overscroll-behavior: none` where it's safe) on `html`, `body`, the root and the map's scroller.
- Make the map's wheel handler `preventDefault()` the sideways wheel it uses for panning (a non-passive listener).
- Check Chrome, Edge and Safari on a Mac touchpad: a swipe over the map pans it and never leaves the page.

---

## 2. The map tools strip: anywhere, flat, and hideable (Wyatt)

The strip (◂ MAP | LEGEND | ROUTES | zoom | CENTRE) can only move inside the map's middle area today, and it stands up sideways near the side edges.
- **It can go anywhere on the stage,** over the party panel and the side panels too. It's above them, clamped inside 1600 × 1000.
- **It always stays flat:** no standing up on the sides. Dropped near the top or bottom edge it sticks there; otherwise it stays where it's dropped.
- **A hide button** (×) at its right end hides the strip completely, grip included. **Settings → MAP TOOLS: SHOW** brings it back. This is remembered on the device, and HIDE ALL in its ⚙ card stays as it is.

## 3. Settings: less in a hike (Wyatt)

The in-hike Settings drop **Packing machine, Loading screen, Actions, Scavenge reveal and Crafting look**. They stay in the main menu's Settings.
- A line at the bottom says where they went (see the words).
- **The in-hike Settings keep:** Sound, Screen, Trait warnings, Move on, Map style, Night light, Weather effects, Skip crafting's reveal, the new Map tools, and Testing (dev).

## 4. Shift-drag a whole stack (Wyatt)

Holding **Shift** when a resource drag starts takes the **whole stack**: the ghost shows ×N.
- Wherever one resource can be dropped, the stack goes as far as it can: giving, dropping, selling, and paying workbench spaces (it fills what's needed and the rest stays).
- A tooltip on resource stacks says so.

## 5. The score's caps: about 20, counting the start (Wyatt)

Today the target is 5 caps a row, so 75 on a full hike.
- **New target:** P is [1.33] a row, at most **[20]**; P+ is [1.3] × P, so [26].
- **Caps from the start count:** the packing machine's caps go into `capsGained` when the hike starts.
- The board still shows `{collected} / {P}`.

## 6. The Gallery's Who's Playing? gets the moving background (Wyatt)

Behind the portrait pick, show **Hiker Select's swirling background** (`select/background/SelectBackground`), as Hiker Select does, instead of the menu. Reduced motion shows its still version.

## 7. The Merchant: selling, and new stock for caps (Wyatt)

- **Selling:**
  - A wooden crate at the left end of the pop-up's table: DROP HERE TO SELL.
  - Drag an item or resource there from the bag of a hiker on the tile (Shift for a stack).
  - It sells **at the station's selling prices and rules** (06 and 43), with the same sold sound and log line.
  - The Trader still doesn't buy.
- **New stock:**
  - **NEW STOCK · 3 CAPS** (in the footer) rolls every card again with the pop-up's rules (its ranger, the tiers above, Quality 3+). Sold cards come back as new ones.
  - **A small ↻ on each tag: 1 cap** rolls that one card again.
  - The ranger says a line (see the words), and the purse pays.
  - It's seeded, so a reload gives the same rolls.
- Neither is limited (Claude's call: the caps are the limit).

## 8. Dodge's sand: spotted, smooth, in clumps (Wyatt)

"More like the Stardew Valley sand texture: spotted, and not outlined; make it smooth. Also more likely to appear in clumps together than fully random." Mock-up: `dodge-sand.png`.

- **New tile:** `art/minigames/sand.png` replaces 52's. It's 32 × 32, warm sand with darker and lighter specks and a few pebbles, and no ripples. The generator is `mockups/tools/floors.py`.
- **Smooth:** no cell edges or outline. Cells in a clump join into one shape, and its outer corners are rounded (about [45] % of a cell) wherever both neighbours on that corner aren't sand.
- **Clumps:**
  1. Start [2] seed cells ([3] at Tiers IV–V).
  2. Grow each by adding a free neighbour of a sand cell ([75] % of the time, else a new seed) until the tier's count is reached.
  3. As before: never the start cell, and never a whole row or column (this replaces 52's "never 3 in a row").

## 9. Dodge's weather (Wyatt)

In runs, Dodge reads the tile's weather. In the Gallery, MORE SETTINGS gets a Weather pick. Each weather adds a rule line to the pop-up. Weather sits on top of the biome's floor; where they meet, the rules are in 9.6. Mock-ups: `dodge-rain.png`, `dodge-wind.png`, `dodge-snow.png`, `dodge-heat.png`.

### 9.1 Rain: a wet, slippery floor

- Ice physics at **[40] %**: the sprite keeps [40] % of ice's slide.
- The look: a faint diagonal sheen over the floor, a few puddle shapes, and the small slide marks.

### 9.2 Wind: gusts from a random direction

- **The cycle:**
  1. A gust blows from one of 8 directions for [3–5] s, pushing the sprite [24] units/s (rising to [36] by Tier V).
  2. It stops for [1.5] s (CALM).
  3. A new direction comes, with the arrow blinking [0.5] s before it starts.
- **The look:**
  - A **wind chip** with an arrow sits just outside the box's top edge, under the attacker. It goes grey and says CALM in the lull.
  - Faint streaks drift across the floor in the wind's direction.
- The bot leans into it.

### 9.3 Snow: ice, snow and plain floor, in clumps

- **Ice patches** use the ice physics, with the ice look.
- **Snow patches** slow the sprite like sand: ×[0.55], with the new `art/minigames/snow.png` (white-grey with specks).
- Both grow in clumps like sand (section 8), drawn the same smooth way.
- By tier: ice [3, 3, 4, 5, 6] cells and snow [4, 5, 6, 7, 8].

### 9.4 Heat wave: tired, with sun spots that help

- **Tired:** the sprite moves at ×[0.85], with a little sweat drop over it every few seconds.
- **Sun spots:**
  - One appears on the floor every [4] s, at most [2] at a time, and each lasts [5] s.
  - Touching one gives **×[1.4] speed for [3] s**: the sprite gets a gold trail, and the spot vanishes with a bright chime (`mg.dodge.sunSpot`, a new sound; list it as not made).
- **They must read as helpful, not as attacks:**
  - Soft golden circles with a little sun inside, drawn **on the floor, under everything**.
  - They glow gently and never move, while attacks are dark, move and sit above the floor.
  - They fade in and out rather than popping.

### 9.5 Clear weather and fog

Clear weather changes nothing. Fog isn't on the list (nothing changes).

### 9.6 Weather on the biome's floors

- **Snow:** its patches replace sand patches.
- **Rain on sand:** sand stays slow and isn't slick.
- **A heat wave on the hot floor:** both apply.
- **Ice biomes** (Glacier Fields and Alpine with the ice floor): rain doesn't make ice any slicker.

## 10. Bountiful Ranger Station (Wyatt)

- **Fewer finds:**
  - Only [35] % of boxes and cabinets hold a resource (today most do), and **each gives at most 1 resource**.
  - The rest are empty or haunted.
  - Prizes that aren't resources keep their odds, lowered to match.
- **The rangers' flashlights:**
  - A ranger's beam shows **only where the player could see it**: clip it to the player's line of sight, so it never shows through walls.
  - It's **as bright as the player's own light**.
  - **Changed (Wyatt, Dec 7):** a ranger outside the player's light isn't drawn at all (this was a dim shape). Its beam still shows wherever the player has a line of sight to it, so a flashlight peeking through the doorway of the player's room shows even while the ranger is in the dark. The rule line: Rangers patrol with flashlights. Watch for their beams: you see a ranger only in your light.
- **Haunted boxes and cabinets:**
  - [15] % of them are haunted.
  - Kept in the flashlight, they **shake**, rattle a little and their doors creak open a crack.
  - **Opening one costs [5] s** of the clock, with a BOO! and a ghost puff.
  - Spotting them is the skill: they look normal until lit for [0.6] s.

## 11. Logjam: harder (Wyatt)

| Tier | I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Fewest moves to clear (was) | [6–9] (3–6) | [9–12] (6–9) | [12–16] (9–12) | [16–22] (12–15) | [22–40] (15–40) |
| Time (was) | [55] s (60) | [65] s (70) | [75] s (80) | [85] s (90) | [95] s (100) |

Boards keep their sizes. The generator picks puzzles in the new ranges.

## 12. Train!: run the tracks and grab the gear (Wyatt)

Mock-up: `train.png`. Today the party sprite stands in the middle and only hops up and down.
- **Moving:**
  - **A D or ← → run along the track smoothly** ([70] units/s).
  - **W S or ↑ ↓ hop between tracks**, as now.
  - Phones use the Pad.
- **Things to grab:**
  - **Gear people dropped** (a water bottle, a map, a hat, a phone…), glowing, on the tracks.
  - **[2] are out at a time.** Grabbing one spawns another, never on a track with a warned or passing train, and not right next to the sprite.
- **Each hiker needs [3, 4, 5, 5, 6] grabs** (by tier). The active hiker still switches every few seconds, and a grab counts for whoever is active. The meter shows the active hiker's GRABBED n/goal.
- **Passing:** a hiker passes with lives left and their grabs reached by the time the clock runs out ([40, 45, 50, 55, 60] s). Otherwise they fail, losing Energy as now.
- Trains, warnings and lives stay as they are. The bot runs for the nearest safe grab.

## 13. Berry Patch, rebuilt (Wyatt)

"Improve the maze layouts, graphics, bear AI, and add some more things to make it more interesting and unique." Mock-up: `berry-patch.png`.

- **Layouts:**
  - [6] hand-made mazes, ASCII in `berryPatch/mazes.ts`, picked by seed and sometimes mirrored.
  - They have wider paths and loops with no dead ends, and a **hollow-log den** in the middle.
  - A **creek** with a **log bridge** crosses some of them. The creek is a wall except at the bridge.
  - **Tall-grass patches** are scattered around.
- **The bears each have a way** (one of each, by tier: [1, 2, 3, 4, 4], in this order):
  1. **Big Bear:** comes straight for you.
  2. **The Cub:** aims [4] tiles ahead of where you're going, to cut you off.
  3. **The Grizzly:** guards his quarter of the patch and charges when you're within [5] tiles.
  4. **The Black Bear** (a mask, a raccoon's cousin): heads for the berries nearest you and **stops to eat** them, [1] s a bunch, with a NOM bubble. Eaten berries are gone, so the basket's goal is a share of what's left.

  Each still has a chase-and-wander rhythm, and none leave the den for the first [3] s.
- **Hiding:** standing still in tall grass for [1] s hides the hiker. Bears that can't see them wander instead (the Grizzly still guards).
- **Honey:**
  - The 4 honey pots are **picked up** (walk over one; carry 1).
  - **E or Space drops it** as a lure: bears within [6] tiles go to it and eat for [5] s, and you can walk past them then.
  - This replaces "bears run away".
- **Graphics:**
  - Round hedge bushes with berries peeking out, a dirt path and white berries along it.
  - The creek, the bridge and the den.
  - Each bear drawn its own way (size, a pale snout, the mask) in the greens.
  - A BASKET meter in the HUD.
- **Passing:** as now. Fill the basket to the tier's share; a caught hiker fails, and the next takes over.

## 14. Pile Jump and Cliff Dive (Wyatt)

- **Faster at higher tiers:** the fall speed is [85, 100, 115, 130, 150] units/s by tier (85 at every tier today). Steering stays the same.
- **Birds (gulls) always in the shaft:** none fly across any more. Each lives at its own depth and moves in a pattern:
  - **hover:** bobbing in place;
  - **patrol:** back and forth across part of the shaft;
  - **circle:** round a point, from Tier III;
  - **figure eight:** from Tier IV.
- They're spread so there's always a way down (the same passage rule as branches), at [1, 1.2, 1.5, 1.8, 2] a screen.

## 15. Leaf Raker: one rake for the party (Wyatt)

- **One playthrough for everyone:**
  - The leaves are **colored by hiker** (the party colors), with some plain ones in the way.
  - **Each hiker needs [6, 7, 8, 9, 10] of their leaves on the tarp** by tier. Each hiker passes or fails on their own count.
  - **Time:** [30] s, plus [10] s for each hiker.
  - The raker is the first hiker in line.
- **The rake's direction is the way the pointer is from the screen's middle,** not from the hiker. When the hiker walks and the mouse stays put, the rake keeps its angle. On phones, a drag sets the angle from the middle too.

## 16. Leaf Search and Beach Glass: big leaves and stones (Wyatt)

Like Wyatt's pictures, **in the greens** (Wyatt). Mock-ups: `leaf-search-big.png`, `beach-glass-big.png`.

- **Leaves:**
  - Almond leaves about [46] units long, and maple leaves about [44] wide.
  - Each has a dark outline, a lighter half, the midrib, side veins and a stem. Some are nibbled.
- **Stones:** about [34–58] × [22–34], rounded, with a light top, cracks and specks.
- **Fewer, since they're bigger:**
  - leaves [18, 24, 30, 36, 44] by tier;
  - stones [14, 18, 22, 26, 30].
- **The mittens and glass** are 3× bigger, so they still peek out.
- Dragging, finding and the tiers' decoys and falling cover stay as they are.

## 17. The Woods Monster: a rare surprise (Wyatt)

- **When:** a hiker lands on a tile whose challenge hasn't been revealed.
- **How rare:** a [4] % chance (**[12] % at night**) that the Woods Monster replaces it. That's Dodge's boss, **one tier higher** than the card (at most Tier V).
  - At most once per biome (Claude's call).
  - Never on opportunities, Mystery spaces or extreme challenge spaces.
  - Seeded, so a reload is the same.
- **The reveal:**
  - The card deals as usual, then turns into a black card with two eyes and IT'S THE WOODS MONSTER!.
  - A sting, and the Big Trouble music.
  - The pop-up is Dodge's, with the monster.
- **Penalties:** the card it replaced, at the new tier.
- **A card for him** (`woods-monster`) exists only for this, and counts as seen for the Gallery and Art. His poster is on Art needed.
- Difficulty will scale the odds later (the Difficulty plan).

## 18. Cocoa Counter: one shift, colored patrons, bigger winnings (Wyatt)

- **One shift for the party:**
  - Time [60] s, plus [20] s for each hiker after the first.
  - Patrons [6], plus [3] for each extra hiker.
- **Patrons wear a hiker's color** (a scarf and hat in it), spread evenly. Serving one right counts for that hiker.
- **Bigger winnings, per hiker** (`TODO(wyatt)`):

  | Served right | Wins |
  | --- | --- |
  | [2] | a resource bundle and Morale |
  | [4] | that, plus Energy and [5] caps |
  | [6] | that, plus an item of the challenge's tier |

- **The tray rides above the hiker's head:** the mugs are stacked up there, in pick order left to right.
- **Tier IV+: a chef** walks the kitchen between [4] spots and stands at each for [2–3] s.
  - The hiker can't walk through the chef and has to go around.
  - The chef never blocks a brewer completely.

## 19. Grandpa Wink's Just Around the Next Corner (Wyatt)

The Tier 3 step on his Leader path becomes:

| Level | Does |
| --- | --- |
| 1 | +1 Morale when Wink moves onto a tile **2 or fewer steps from the checkpoint** |
| 2 | **Every hiker** who moves onto such a tile gains +1 Morale too |
| 3 | +1 Luck while Wink is on such a tile |

"All hikers gain +1 morale from this" is read as level 2 above (Claude's reading, `TODO(wyatt)`). Wyatt's note: the old version didn't help, because Wink already doesn't spend Appetite at that level.

## 20. Two trinkets: Magic Dust and Magic Hammer (Wyatt)

| Trinket | Tier | Mana | Does |
| --- | --- | --- | --- |
| **Magic Dust** | [III] | [3] | Everything this hiker crafts is **+1 Quality** at the trinket's Quality 1–2, **+2** at 3–4, **+3** at 5 (never past 5). 1 Mana a craft. |
| **Magic Hammer** | [IV] | [2] | Everything this hiker crafts is **1 tier higher** (never past IV: crafting never makes a V). 1 Mana a craft. |

- Wyatt bracketed "and after every day". Claude's call: **only per craft**, so a day without crafting doesn't waste them (`TODO(wyatt)`).
- **The Hammer at Tier IV** (Wyatt): crafting's Tier IV cap stands (`37-item-tiers.md`), so a craft that would already be Tier IV stays IV and uses no Mana. A blueprint makes its own item, so the Hammer doesn't change it and uses no Mana there either (Claude's call, `TODO(wyatt)`).
- They come from where trinkets come from (the level reel, shops, geocaches), with the one trinket recipe.
- Pictures are on Art needed.

---

## 21. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Value |
| --- | --- |
| Caps target | P [1.33] a row, at most [20]; P+ ×[1.3] |
| Pop-up restock / one card | [3] / [1] caps |
| Sand clumps | seeds [2] ([3] at IV–V); grow [75] %; corner round [45] % |
| Rain slide | [40] % of ice |
| Wind | gusts [3–5] s, calm [1.5] s, push [24]–[36] units/s, warning [0.5] s |
| Snow | ice [3–6], snow [4–8] cells; snow ×[0.55] |
| Heat | ×[0.85]; a spot every [4] s, at most [2], lasting [5] s; ×[1.4] for [3] s |
| Bountiful | [35] % boxes with a resource, at most 1; [15] % haunted, −[5] s; lit [0.6] s to show |
| Logjam | as in section 11 |
| Train! | run [70] units/s; [2] gear out; grabs [3, 4, 5, 5, 6]; time [40–60] s |
| Berry Patch | [6] mazes; bears [1, 2, 3, 4, 4]; cub aims [4] ahead; grizzly [5] tiles; grass [1] s; lure [6] tiles, [5] s |
| Pile Jump / Cliff Dive | fall [85, 100, 115, 130, 150]; birds [1–2] a screen |
| Leaf Raker | [6–10] leaves each; [30] s + [10] s a hiker |
| Leaf Search / Beach Glass | leaves [18–44], stones [14–30] by tier |
| Woods Monster | [4] %, [12] % at night, once a biome |
| Cocoa Counter | [60] s + [20] s, [6] + [3] patrons; prizes at [2], [4], [6] |
| Magic Dust / Hammer | Tier [III] / [IV], Mana [3] / [2] |

## 22. Tests

- **Every bug in section 1:**
  - the Garbage recipe works and shows when it's the starting step;
  - no creature sound with no hits;
  - every shopkeeper picture reaches the bottom;
  - the weather screen waits for the loading screen;
  - STOP always does something;
  - trails never touch themselves (many seeds);
  - one song across select and packing.
- **The map tools:** drag anywhere, they stay flat, and hide/show.
- **Settings:** the in-hike list.
- **Shift-drag:** stacks everywhere a resource drops.
- **The caps:** the target and the starting caps.
- **The Merchant:** selling at station prices; restock and one-card roll costs; seeded.
- **Dodge:**
  - sand and snow clumps (counts, no start cell, no full row or column);
  - each weather's effect on speed and slide;
  - the wind cycle;
  - sun spots: their timing and boost.
- **Bountiful:** resource odds and the 1 cap; beams clipped to sight; haunted boxes cost time.
- **Logjam:** the move ranges.
- **Train!:** running; 2 gear out; grabs per hiker; pass and fail.
- **Berry Patch:**
  - each bear's targeting;
  - hiding;
  - the lure;
  - the black bear eats berries;
  - every maze is connected with no dead ends.
- **Pile Jump:** fall speeds; birds stay in the shaft with a passage.
- **Leaf Raker:** colored leaves per hiker, the time, and the rake's angle from the middle.
- **Leaf Search:** the counts and sizes.
- **The Woods Monster:** the odds by day and night, once a biome, a tier up, the original's penalties, seeded.
- **Cocoa Counter:** one shift, the time and patrons by party size, prizes per hiker, the chef blocks.
- **Wink's step** at each level.
- **The trinkets:** Quality and tier, and Mana per craft.

## 23. Decisions

**Wyatt:**
- Every change on the list.
- The settings to move (Packing machine, Loading screen, Actions, Scavenge reveal, Crafting look).
- Leaf Search and Beach Glass bigger and kept in the greens.
- Find the Path made impossible rather than marked.
- The food audit after his markup.
- Difficulty planned now and built next.

**Claude's calls:**
- Every number in brackets.
- How the swipe is stopped.
- The strip's hide button and where Settings brings it back.
- What stays in the in-hike Settings.
- No limit on the Merchant's restocks.
- The sand's clump rules and look.
- The wind chip.
- Weather meeting floors (9.6).
- The sun spots' look.
- How haunted boxes act, and the [35] % / 1-resource numbers.
- Train!'s gear and the active hiker's grabs.
- Berry Patch's four bears, the creek, tall grass and the honey lure.
- The bird patterns.
- The raker being the first hiker.
- The Woods Monster once a biome, and its reveal.
- Cocoa Counter's prize steps and the chef.
- The reading of Wink's level 2.
- The trinkets' tiers, Mana and per-craft Mana.
