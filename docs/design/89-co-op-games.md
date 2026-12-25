# 89. Co-op games and pair tiles (Dec 24)

Nine games that only work with 2 to 4 players. They show up in online hikes on **pair tiles** (§1), and in the Gallery with friends (spec 88, §8). They're online only (Wyatt, Dec 23), so none needs a solo version.

Wyatt, Dec 24, on how they're found:

> "Since co-op modes need 2 players on the same tile at the same time to play, how will they be revealed or scouted? … We could make it so that some tiles contain a co-op game or a singleplayer game depending on who lands there, and scouting it reveals both."

That's §1.

This comes after specs 87 and 88.

**Second pass (Dec 24, afternoon):** Shadow Puppets' colors are taken out for now (§9, Wyatt). Nothing else in this spec changed. Its mock-up, `89-shadow.png`, and the page's menu, `89-all-nine.png`, are redrawn.

**Third pass (Dec 25):** Sort Resource, already built, gets racks for its tools, a tool drawn full size in your hand, each tool's result drawn on the item, and items you can move around the table (§3.9). Nothing else changed.

- **Branches:** one per game, after `coop-frame` (§1 and §2). Order: Sort Resource, Build-a-Tent, Trail Crew, Supply Line, Lost in the Maze, Map & Compass, Shadow Puppets, Canoe Carry, Cover Me!.
- **Numbers** in [brackets] go in `BALANCE.coopGames.<game>`.
- **The words** are in `87-89-game-text.md`, §89.
- **Mock-ups:** `mockups/89-*.png`, one or more per game. They come from the co-op games page, which Wyatt has as an artifact.
- **The prototype:** `notes/coop-prototype/` is that page's source.
  - Sort Resource and Build-a-Tent are fully playable there (open `index.html`).
  - Their puzzle and maze makers are the ones to port: `src/sort.js` and `src/tent.js`.
  - Their checks are `notes/tests/sort-tables.js` and `notes/tests/tent-bot.py`.
- **Art:** every game is drawn in code in the ten LCD greens (`minigames/greens.ts`), at 320 × 240, as the mock-ups are. The colors outside the greens are the hikers, red for mistakes, Sort Resource's items, and Build-a-Tent's gates and buttons. Wyatt can replace any of it with sprites later (§12).

## 1. Pair tiles

- **Online hikes only** (2 or more players). Single player and pass and play have none.
- **Placing them:** when `placePool` places a section's cards, an online hike also gives [1 in 3] of its challenge tiles a co-op game.
  - It's stored as `tile.revealedCard.together = { cardId, version? }`, at the tile's tier.
  - Plain challenge tiles and Challenge spaces can pair. Choice and Extreme spaces, opportunities and trials never do.
  - Each co-op game goes on at most one tile a section, and two pair tiles joined by a trail line are avoided when another tile fits.
  - Placing stays on the pool's own seeded RNG, so it never shifts the run's other rolls.
- **On the map:** a pair tile shows a small two-hiker badge in its corner, even before it's scouted. The party knows a co-op game is there, but not which one.
- **Scouting** shows both games. Every way of seeing a card counts: Old Firewatch Tower, the Trail Sign, the Infoboard, Binoculars and the rest.
  - The face-up card reads `ALONE: ROCK CLIMB · TOGETHER: SORT RESOURCE`.
  - A scan that only learns kind and tier adds `PAIR`.
  - Binoculars' guesses guess the solo card only.
- **Landing** (spec 87, §4.4): after the moves, a pair tile plays its co-op game if the hikers who **landed there this round** belong to two or more players.
  - Everyone who landed plays it, with all of their hikers.
  - Otherwise it plays its solo card as today, with whoever landed. That includes two hikers of one player, who play the solo card together as today.
  - Hikers already standing there from an earlier round don't count. Only landing opens a challenge, as today.
- **Afterwards:** whichever game plays, the tile is done, as any challenge tile is today. A tile that `waits` (nobody faced it) keeps both cards.
- **Results:** a co-op game has one result for everyone in it, so `outcome.passed` is every hiker there or none. Crates, XP and stamps go to each hiker who played, at the tile's tier, as for any minigame challenge.
- **The pop-up** for a co-op game shows a `TOGETHER` tag and the players in it.

## 2. The frame every co-op game shares

- **`MinigameInfo`** gets `coopOnly: true` and `players: [2, 4]`, plus its spec 88 way (given in each game's section). The testing tab lists co-op games under a new category, **Together**.
- **Pure logic**, as every minigame: one seeded state, `step(state, inputs, dt)`, and `viewFor(state, player)` for what that player's device draws. Each device draws only its own view.
- **Roles come from Line up.** Each game's section says what each place in line does. The Line up screen shows those jobs, as the Supply Line mock-up does, and moving a hiker up or down swaps jobs.
- **One hiker per player in the game:** a player with two hikers there plays one role. Their second hiker rides along and gets the same result.
- **The bot:** each game has one. It plays a dropped player's role, and every role in the pop-up's demo.
- **Prepare:** time items add to the shared clock, as they would for any minigame.
- **Controls:** keyboard and mouse on a computer; on a phone, the touch layout each section gives. The device's own controls apply only to its own player.

## 3. Sort Resource

*Wyatt's design, Dec 24. Way: `puzzle`. Mock-ups: `89-sort-t2.png`, `89-sort-t4.png`, `89-sort-end.png`; Dec 25's changes (§3.9): `89-sort-rack.png`, `89-sort-effects.png`.*

**Built** in PR #268 (`sort-resource`). §3.9 changes it: the tools move to racks beside the table, a tool you pick up is drawn full size in your hand, each tool's result is drawn on the item, and items can be moved anywhere on the table.

Each player has their own bins and their own page of field notes. The items lie on one table that every player sees. Every item belongs in exactly one bin, and the notes that say which are spread across the players.

### 3.1 The screen

- **Top half: the field notes.** One-line facts, different for every player: about 8 lines, up to 12 at Tier V with 2 players.
  - A line saying which bin a thing goes in is underlined at the bin's name.
  - Notes are pale green paper (G9) with G1 text.
- **The tool tray** sits under the notes (from Tier II): the player's tools, each with a 3-second cooldown bar. *(Replaced by the racks, §3.9.)*
- **Bottom half: the table.** The same items, at the same spots, on every screen, on a G6 table.
- **The bins:** that player's own, labeled their own way, in a row under the table. Bin lids are the player's color, and the crates are greens.

| Place in line | Bin labels |
| --- | --- |
| 1st | 1, 2, 3, 4 |
| 2nd | A, B, C, D |
| 3rd | Green, Gold, Gray, Pink (never an item color) |
| 4th | Star, Moon, Sun, Drop |

### 3.2 Items

- **Kinds:** mushroom, berry, flower, leaf, feather.
- **Colors:** red, blue, yellow, white, purple. These are the bright item colors, the one exception to the greens.
- **Markings:** plain, spotted, striped.
- Each item also has four hidden results, one per tool: does it change color, does it have bugs, does it glow, is it heavy. **Purple items never change color.**
- The 12 × 12 sprites are in `sort.js` (`SR_SPRITES`): leaves broad with a stem, feathers long with a quill.
- Two items may look the same only when a tool in play tells them apart.

### 3.3 Playing

- **Drag** an item into one of **your own** bins.
- **Tap** an item to point at it: a ring in your color shows on every screen.
- **A tool:** tap it, then an item. Everyone sees the result on that item for [3] s, as a tag: `CHANGED` or `NO CHANGE`, `BUGS` or `NO BUGS`, `GLOWS` or `NO GLOW`, `HEAVY` or `LIGHT`.
  - The pipette also turns a reacting item purple for those 3 s.
  - The UV lamp makes a glowing item shine.
  - Then that tool cools down for [3] s.
- **Wrong bin:** the item goes back to the table. At Tiers I–III a mistake costs [5] s; at Tiers IV–V the party has [3] mistakes.
- **Pass:** every item sorted before time runs out (and, at Tiers IV–V, before the third mistake).

### 3.4 Tools

| Tool | What it shows | Lines it makes |
| --- | --- | --- |
| Pipette | Some things turn purple for a moment. | "…that change color", "…that don't change color", "Things that are ever purple are…" |
| Magnifying glass | Tiny bugs, or none. | "…with bugs", "…with no bugs" |
| UV lamp | Glows, or doesn't. | "…that glow", "…that don't glow" |
| Scale | Heavy or light. | "…that are heavy", "…that are light" |

### 3.5 The tier ladder

Bins each are with 2, 3 and 4 players. Each extra player adds 2 items and 15 s.

| Tier | Bins each | Items (2 players) | Time | How the notes chain | Tools |
| --- | --- | --- | --- | --- | --- |
| I | 3 / 2 / 2 | 8 | 120 s | Two steps: "Red berries are poisonous" → "Poisonous things go in bin 3". Facts listed first. | None |
| II | 3 / 2 / 2 | 8 | 130 s | Two steps, with [2] conditions split by the tool: "Yellow leaves that change color are bitter" / "Yellow leaves that don't change color are sweet". | One, the same for everyone, each with their own cooldown |
| III | 3 / 2 / 2 | 10 | 150 s | Two steps. Kinds whole or split by a marking, a color or a tool ("Spotted mushrooms are rare" / "Other mushrooms are sweet"). One true-but-useless line each. | One different tool each (2 players: 2 tools; 4 players: all 4) |
| IV | 3 / 3 / 3 | 12 | 170 s, [3] mistakes | Four steps (Wyatt's example): "Mushrooms are poisonous" → "Red things are microbial" → "Microbial poisons are safe for humans and cats" → "Things safe for humans and cats go in bin C". One B comes from a tool ("Things that glow are microbial", or "Things that are ever purple are sticky"), and kinds can split by the others ("Leaves that are heavy are edible"). | All four: 2 players have two each, 3 players 2/1/1, 4 players one each |
| V | 4 / 3 / 3 | 14 | 190 s, [3] mistakes | As IV. Halfway, a radio message changes one kind's fact: the old line is crossed out, and the new one lands in another player's notes. | As IV |

### 3.6 Making a table (port `srGenerate` from `sort.js`)

- **Bin lines** never go to the bin's owner, and a fact never goes to the same player as the bin line it leads to. So no item can be sorted by one player alone.
- **Every tool in play matters:** in tables with tools, at least one item depends on each tool. At Tiers IV–V each split kind gets an item on both halves.
- **Every item has exactly one answer.** At Tiers IV–V, no item matches both a color's B line and a tool's B line.
- **If a table ever comes out short** (an item without a bin), use the next seed.
- **The check** (`notes/tests/sort-tables.js`) makes 300 tables at every tier and player count, 4,500 in all. It finds every item solvable, none sortable alone, and no unused tool. Port it as a Vitest test.

### 3.7 Online and the bot

- **The host keeps the table** (items, sorted, tool results, mistakes, the clock). Each player's notes are only on their own device.
- **Players send** drops, pings and tool uses. The host checks a drop's bin is the sender's and answers right or wrong.
- **The bot** knows every answer. It waits [4–7] s per item (longer at higher tiers), uses its tools first, and drops into its own bins.

### 3.8 Touch

The same as the mouse: drag to sort, tap to point, tap a tool then an item. On a phone held sideways, the notes and the table sit side by side instead of top and bottom.

### 3.9 Wyatt's changes (Dec 25)

Wyatt, Dec 25:

> "Quick change to Sort Resource--I wanted the tools to be a bit bigger and more aesthetically part of the game. I was thinking narrow horizontal holders that store the tools on the side of the resource section, and you can pick up the tools and see a full art pixel-art version of them to interact with the resources with. Let's also add little graphics/animations to the items when interacted with tools rather than just text--like little black dots going around a resource for if it has bugs. Also, let the player move the resources around the bottom window as they want, so for example they can do a mini sort before putting them into the bins."

Try it on the co-op games page (Sort Resource, Tier II or up). The prototype's `sort.js` (`SR_TOOL_ART`, `panel`, `fxArt`, `dragify`) and `style.css` (the `sr-rack`, `sr-hand` and `fx-` rules) have the pictures, sizes and timings.

**The racks** (`89-sort-rack.png`)

- The tool tray under the notes goes. In its place, **a column on the table's left side**, [128] px wide (in the 1600-wide stage), darker green, with `YOUR TOOLS` at its top.
- **Each of your tools has a holder:** a narrow horizontal shelf with two pegs, and the tool lying on it at full size (24 × 9–11 pixels at [3.5] px a pixel), its name under it.
  - The pictures are new (`SR_TOOL_ART`): the pipette (a rubber bulb and a glass tube with a purple drop inside), the magnifying glass (a round lens and a handle), the UV lamp (a torch with a purple lens), the scale (a kitchen scale with a dial). In the greens, with the pipette's and the lamp's purple.
  - Hovering lifts the tool a little.
  - **Cooling down:** the tool is dimmed on its shelf and a bar fills along the shelf's edge for [3] s.
- Under the holders, a line: `Pick up a tool, then tap an item.` While you hold one: `Tap an item to use the {tool}. Tap the rack to put it back.`
- The table and the bins start right of the rack, so nothing moves under it. With no tools (Tier I) there's no rack, and the table is full width.

**The tool in your hand**

- **Tap a tool** to pick it up: its shelf is empty (with a light edge), and the tool, at [4.6] px a pixel and tilted [−24]°, follows the pointer over your screen. Items show a dashed ring when it's over them.
- **Tap an item:** the tool is used on it (as today), goes back to its shelf, and cools down.
- **Tap the rack, the table's empty space or Esc** to put it back unused.
- **On a phone:** tap a tool, then tap an item; the tool shows at the item for a moment instead of following a finger.
- A held tool is your own: the others don't see it in your hand (they see the result).

**What a tool shows** (`89-sort-effects.png`)

The result is drawn on the item, on every screen, for [3] s. The word stays as a small tag under the item, for anyone who wants it in words (colorblind players). First, the tool's picture swings in over the item for [0.9] s, then:

| Tool | Yes | No |
| --- | --- | --- |
| Magnifying glass | `BUGS`: six little dark bugs crawl round the item on two rings, some each way | `NO BUGS`: a little cross-shaped sparkle twinkles on it |
| Pipette | `CHANGED`: a purple drop falls on it ([0.45] s), the item turns purple, and a ring ripples out | `NO CHANGE`: the drop falls and runs off the bottom |
| UV lamp | `GLOWS`: a soft purple beam over it; the item shines and pulses, with slow-turning rays | `NO GLOW`: the purple beam, and the item goes dim under it |
| Scale | `HEAVY`: a small scale appears under it; the item drops onto it with a thud and two puffs of dust | `LIGHT`: the scale, and the item bobs above it with little lines rising |

- The ping ring and the item's name on hover are as today.
- **Online:** the result is the host's as today; every device plays the drawing from the moment it gets the result (each device times its own [3] s).

**Moving items around the table**

- **Drag an item anywhere on the table** and it stays where you let go, on every screen (Wyatt: "so they can do a mini sort before putting them into the bins"). Dropping it on one of your bins sorts it, as today. Dropping it off the table leaves it where it was.
- **Online:** the host keeps every item's place. A device sends `move { id, x, y }` when an item is let go; the host checks it isn't sorted and sends the new place to everyone. While you drag, the others see the item lift and follow your drag at [10] Hz with a ring in your color, so two players don't fight over it; the first to grab an item has it until they let go (a second grab is refused with a little shake).
- Items keep [4–96]% across and [7–90]% down the table, so none hides under the rack or the bins.
- **The bot** still sorts as before, and now and then moves an item it's about to sort to a corner first.

**Tests**

- A picked-up tool goes back on a tap of the rack, the empty table or Esc; a tool cooling down can't be picked up.
- A move inside the table changes the item's place for every player; a move onto your bin sorts it; onto another player's bin is refused, as a drop is today.
- Two players grabbing one item: the second is refused.
- Each tool's result still shows its tag (the words are unchanged).

## 4. Build-a-Tent

*Wyatt's design, Dec 24, from Fetch Quest in Mario Party's River Survival. Way: `hostWorld`. Mock-ups: `89-tent-t2.png`, `89-tent-dark.png`.*

Camp is in the middle of a hedge maze and the tent's pieces are out at its edges: bring them all back before time runs out.

### 4.1 Playing

- **Fetching:**
  - Walk onto a piece to pick it up, one at a time.
  - Walk into camp to drop it at the tent, which goes up part by part.
  - Two hikers on one tile can hand a piece over.
  - DROP puts the held thing down, and it isn't picked up again until you step off and back.
- **The pieces:** ground cloth, poles, tarp, stakes, mallet, rope and rain fly, at dead ends near the outside of the maze.
- **Gates (Tier II on):** a colored fence across the path to a piece (red `#D0463B`, blue `#4C7CC4` or gold `#E3B43C`). The button of the same color is somewhere everyone can reach without passing a gate.
  - The gate is open while someone stands on its button.
  - No piece is ever behind two gates.
- **The dark (Tier III on):**
  - each hiker carries a lantern that lights about 2 tiles, stopped by hedges;
  - the campfire lights camp;
  - tiles a lantern has lit stay on screen dimly (Tier V: they fade back to dark after [4] s).
- **The flashlight (Tier III on)** lies in camp.
  - Whoever holds it points it at their mouse (or finger). Its beam goes over hedges, [9] tiles long and about 50° wide.
  - It only shows **faint outlines** of the hedges: never the pieces, the buttons or the paths' details. Those show only once a lantern has been there.
  - Its holder can't carry pieces. It's a choice to light your own way, someone else's, or stand in the middle and guide.
- **The raccoon (Tier V)** wanders the paths, and makes whoever it meets drop their piece.
- **Pass:** every piece in camp before time runs out.

### 4.2 The tier ladder

| Tier | Maze (cells) | Pieces | Gates | Dark | Walking each (2 players) | Time (2 players) |
| --- | --- | --- | --- | --- | --- | --- |
| I | 11 × 7 | 4 | 0 | No | 10–18 s | 45 s |
| II | 13 × 8 | 5 | 1 | No | 16–28 s | 45–65 s |
| III | 13 × 8 | 5 | 1 | Yes | 16–28 s | 50–75 s |
| IV | 15 × 9 | 6 | 2 | Yes | 26–42 s | 80–115 s |
| V | 17 × 10 | 7 | 3 | Yes, it forgets, and the raccoon | 36–58 s | 110–155 s |

### 4.3 Making a maze (port `start()` from `tent.js`)

1. A recursive backtracker grows the maze out from the center cell.
2. Camp is a 5 × 5 clearing.
3. **The pieces** go on dead ends sorted by nearness to the maze's outside first, then by distance from camp, spread apart.
4. **The gates:**
   - each goes on a corridor on the way to a piece, about halfway out;
   - none goes where it would put a piece behind two gates;
   - its button goes in the part of the maze reachable with every gate shut, on a dead end about [9] tiles from its gate.
5. **Walking:** each piece's trip out and back at [0.13] s a step, summed and halved for two players.
   - A maze whose walking is outside its tier's range is swapped for the next seed, up to [40] tries.
6. **Time:** the larger of 45 and (walking × [1.7], or × [2.2] in the dark) + 10 + 6 per gate, rounded to 5 s.

The test bot (`notes/tests/tent-bot.py`) built the tent in all 125 mazes it tried, 25 per tier: one hiker fetching, the other holding buttons. Port it as a Vitest test on the pure logic.

### 4.4 With 3 or 4 players (Claude's call)

The maze grows by 2 cells each way, with one more piece per extra player. With 4 players there's a second flashlight from Tier III.

### 4.5 Online

- **The host keeps** pieces, gates, buttons, the raccoon and the clock.
- **Each device moves its own hiker** at once, tile by tile, and sends each step. The host confirms pickups and hand-overs (the first to arrive gets a piece).
- **The view:**
  - the scene follows that player's own hiker when the maze is bigger than 320 × 240;
  - at 12 px a tile, Tier I fits whole;
  - each device draws its own dark from where every hiker is.

### 4.6 Controls

| | Computer | Phone |
| --- | --- | --- |
| Walk | WASD or the arrow keys | a drag pad, bottom left |
| Drop / hand over | Space or E | DROP, bottom right |
| Aim the flashlight | the mouse | a second finger on the scene |

## 5. Trail Crew

*From Crops 'n' Robbers and Logjam. Way: `hostWorld`. Mock-up: `89-crew.png`.*

A storm buried the trail. The arena is a hand-built puzzle of rooms of different sizes joined by corridors, with more tools than hikers, so the crew swaps tools to clear the way.

### 5.1 Blocks and tools

| Block | Cleared by |
| --- | --- |
| Log | the axe (1 swing; logs at Tier IV roll one tile away from the chopper when chopped from the side, and can block again) |
| Rock | the pickaxe (1 hit; [2] hits from Tier III, [3] at Tier V) |
| Puddle | the bucket (bail it in [2] scoops) |
| Critter | the whistle: it runs down the corridor away from you until a junction or a dead end. Whistle from the wrong side and it runs into the corridor you needed. |
| Rock in a puddle (Tier IV on) | the bucket, then the pickaxe |
| Log on a rock (Tier IV on) | the axe, then the pickaxe |
| A gate tied in a hiker's color | only that hiker opens it, whatever they hold, and it stays open |

- **Tools** lie on stumps. Every hiker holds one tool.
- **E** next to a stump swaps the tool you hold with the one on it.
- **Space** uses your tool on the block you face.
- **Pass:** every block cleared before time runs out. The bar reads `BLOCKS LEFT 14`.

### 5.2 The tier ladder

| Tier | 2 players | 3 players | 4 players | Time |
| --- | --- | --- | --- | --- |
| I | axe and pickaxe, one each; small arena | + bucket | + whistle (a tool each) | [60] s |
| II | corridors; a one-hiker gate | as 2, + bucket | all four | [70] s |
| III | bucket and whistle on stumps: more tools than hikers, E to swap | whistle on a stump | two-tool blocks and one-hiker gates make players swap | [80] s |
| IV | two-tool blocks; rolling logs | as 2 | as 2 | [90] s |
| V | the fullest arena; critters come back to their spot after [20] s; [3]-hit rocks | as 2 | as 2 | [100] s |

Starting tools by place in line: 1st axe, 2nd pickaxe, 3rd bucket, 4th whistle.

### 5.3 Layouts

- **Made by hand**, as Logjam's (`logjam/puzzles.ts`): [4] per tier for 2 players and [4] for 3 and 4. Mirrored versions count as more.
- **One screen:** every arena fits 20 × 15 tiles of 16 px, so everyone sees all of it.
- **The mock-up's layout** (`CREW_MAP` in `mockups.js`) shows the look, not a checked puzzle.
- **A solver test** (as Logjam's bot) checks that every layout can be cleared, and in under [70]% of its time by the bot.

### 5.4 Controls

| | Computer | Phone |
| --- | --- | --- |
| Walk | WASD or arrows | drag pad |
| Use tool | Space | USE |
| Swap tools | E | SWAP (shows when next to a stump) |

## 6. Supply Line

*From Two-Axis Taxi. Way: `hostWorld`. Mock-up: `89-supply.png`.*

The basket rides the supply line through a canyon to camp. Each player steers only their own directions.

### 6.1 Jobs by place in line

| Players | 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| 2 | up and down | left and right | | |
| 3 | up | down | left and right | |
| 4 | up | down | left | right |

The Line up screen shows these jobs. Moving a hiker up or down the line swaps them.

### 6.2 Playing

- **Steering:** holding a direction speeds the basket that way, up to [60] units a second. It slows when let go.
- **A bump:** touching a wall or an obstacle. Three bumps send the basket back to the last post, and the count clears at each post.
- **Clocks** sit near the walls. Grabbing one adds [5] s, but steering close risks a bump.
- **Obstacles:** branches and birds need height; rockfalls and waterfalls need timing; narrow passes need both.
- **Pass:** reach camp before time runs out. The bar reads `TO CAMP 160 M OF 400 M`, and a small map of the course sits in a corner.

### 6.3 The tier ladder

| Tier | Course | Passages | Obstacles | Clocks | Time |
| --- | --- | --- | --- | --- | --- |
| I | [300] m | wide | a few branches | easy to reach | [60] s |
| II | [400] m | narrower | + birds | | [70] s |
| III | [500] m | | + swinging branches, falling rocks | | [80] s |
| IV | [600] m | | + gusts that push the basket | tucked into side pockets | [90] s |
| V | [800] m, doubling back | narrowest | all | | [110] s |

### 6.4 Online and controls

- **Inputs:** each device sends which of its directions are held, about [20] times a second.
- **The host** moves the basket and sends it back. A held key feels about one network trip late, which suits a heavy basket.
- **Computer:** a player's own directions on the arrows or WASD (the other directions do nothing).
- **Phone:** big buttons for that player's directions only.

## 7. Lost in the Maze

*From Murky Maze. Way: `live`. Mock-up: `89-lost.png`.*

Separated in a stone garden maze at dusk. Each player sees only a little way. Holler, and steer by the fountain, the benches and the statue.

### 7.1 Playing

- **Starts:** each player starts at a different gate in the maze's edge.
- **The fog:**
  - each player sees about [2.5] tiles;
  - paths you've walked stay dimly on your screen;
  - you see another player only within your own clear circle.
- **Space hollers:** rings spread from where you are on everyone else's screen, through the hedges. Wait [3] s between hollers.
- **Landmarks** in the same places on every screen: the fountain in the middle, two benches, the statue, the sundial, a lamp.
- **Pass:** everyone meets (all within one tile of each other) before dark. The bar reads `DUSK`.

### 7.2 The tier ladder

| Tier | Maze (cells) | Fog | Extra | Time |
| --- | --- | --- | --- | --- |
| I | 6 × 6 | light | | [60] s |
| II | 8 × 8 | | | [70] s |
| III | 8 × 8 | thicker ([2] tiles) | | [70] s |
| IV | 9 × 9 | thick | a gardener walks the paths; meeting him sends you back to your gate | [80] s |
| V | 10 × 10 | thick | hollers fade sooner; hedges look alike | [90] s |

With 3 or 4 players, everyone starts at a different gate and all must meet.

### 7.3 Online and controls

- **Each device** moves its own hiker and sends its position. The host checks the meeting, and runs the gardener.
- **Walk:** WASD, the arrows, or a drag pad.
- **Holler:** Space, or HOLLER on a phone.

## 8. Map & Compass

*Wyatt's idea. Way: `live`. Mock-up: `89-map.png`.*

One walks and one reads the map. The only things that stand out are the landmarks, and nobody has named them.

### 8.1 Playing

- **Roles:** 1st in line walks and 2nd reads the map.
- **The walker** sees close up, about 13 × 10 tiles around them.
  - The ground looks the same everywhere, and the trees are spread evenly (a jittered grid), so nothing shows the trail.
  - They walk freely between trees.
  - Wandering more than [1] tile off the trail means `LOST`, and back to the last landmark passed.
- **The map reader** sees the whole forest on paper: the trail dashed, every landmark, the start and the flag. They never see the walker.
- **Landmarks** are drawn the same on both screens and have **no names**; the players call them what they like. The mock-up has nine:
  - a pine split in two;
  - a rock shaped like a bear;
  - a white birch;
  - a pond with a deer;
  - a hollow log;
  - an owl on a stump;
  - a ring of mushrooms;
  - a cairn;
  - an arched fallen tree.
- **A compass** on both screens, north up.
- **Pass:** the walker reaches the flag before time runs out.

### 8.2 The tier ladder

| Tier | Trail | Landmarks | Extra | Time |
| --- | --- | --- | --- | --- |
| I | short, few turns | 5 | | [60] s |
| II | more turns | 7 | | [70] s |
| III | | 9 | look-alikes: two pines, only one split | [80] s |
| IV | | 9 | animals that move (the deer wanders between ponds) | [90] s |
| V | longest | 9 | dusk: the walker sees about half as far | [100] s |

**3 or 4 players:**

- 3: two walkers on different trails share one map reader, who sees both trails.
- 4: two walkers and two readers, each reader holding half the map.

### 8.3 Online and controls

- **The walker's device** checks the trail itself (it's in the seed) and sends progress and LOST to the host.
- **The reader's device** gets nothing about where the walker is.
- **Walker:** WASD, the arrows, or a drag pad. **Reader:** nothing to press, so they talk.

## 9. Shadow Puppets

*From Shadow Play. Way: `puzzle`. Mock-up: `89-shadow.png`.*

Together your hands have to make the shape on the tent wall. It isn't an animal, just a shape, like real shadow play.

### 9.1 Playing

- **The target:** the wall shows the shape to make as a faint outline. A small **MAKE THIS** card in the wall's corner shows it solid.
- **Hands:** each player picks one of eight hand shapes for each of their hands: arch, wedge, disc, bar, hook, fan, step, crescent.
  - Each hand's shadow falls on its own part of the wall. Spots go by place in line, left to right, and from Tier III a player's two hands sit side by side.
- **Shadows show live** as players pick, so everyone sees the whole wall. But each player sees only **their own** hand tray, so they talk through who makes what.
- **Right:** all parts right (shape and place) and the shape glows, then the next one comes. The bar reads `SHAPES 1 OF 4`.
- **Pass:** make the tier's shapes before time runs out.
- **One color:** shadows are a single dark green (G2, outlined G0). Colors were tried on Dec 24 and taken out for now (Wyatt).

### 9.2 The tier ladder

| Tier | Hands each | Shapes to pick from | The target | Shapes to make | Time |
| --- | --- | --- | --- | --- | --- |
| I | 1 | 4 | parts apart, each in its player's spot | [3] | [60] s |
| II | 1 | 8 | parts apart | [4] | [70] s |
| III | 2 | 8 | parts touching; only the whole outline shows | [4] | [80] s |
| IV | 2 | 8 | parts overlap, so it's hard to tell where one hand ends | [4] | [90] s |
| V | 2 | 8 | as IV; players swap spots between shapes, and some parts are turned (a TURN button turns a hand 90°) | [5] | [100] s |

With 3 or 4 players, the wall has more parts: one hand each at Tiers I–II, and up to two from Tier III, so the wall holds at most [6] parts.

### 9.3 Controls

- **Tap** a shape for each hand.
- **On a computer:** keys 1–8 for the left hand, and Shift with 1–8 for the right.

## 10. Canoe Carry

*Wyatt's idea, like Carry the Glass. Way: `hostWorld`. Mock-up: `89-canoe.png` (Dec 11).*

Carry the canoe through the woods to the lake without bumping it. Each of you moves your own end.

- **Roles:** 1st in line carries the front, 2nd the back. The canoe is a rigid length between the two ends, and turns between them.
- **Moving:**
  - each end moves at [40] units a second;
  - pulling apart further than the canoe allows drags the other end along;
  - pushing closer is blocked.
- **Bumps:** every bump against a tree or rock scratches the canoe. [5] scratches crack it, and the game is lost.
- **Pass:** reach the lake before time runs out.

| Tier | Gaps | Extra | Time |
| --- | --- | --- | --- |
| I | wide | | [50] s |
| II | tighter | | [55] s |
| III | tighter | rolling rocks | [60] s |
| IV | tight | a log to lift over: both press LIFT within [0.5] s while the canoe is over it | [65] s |
| V | tightest | more logs and rocks | [70] s |

- **With 4 players:** four corners. The canoe can also tip side to side when the two left corners and the two right corners pull apart.
- **With 3 players:** front, back and a middle carrier who steadies it, halving scratches while they keep up.
- **Controls:** WASD, the arrows, or a drag pad. LIFT is Space, or a button on a phone.

## 11. Cover Me!

*Wyatt's idea. Way: `hostWorld`. Mock-up: `89-cover.png` (Dec 11).*

One picks huckleberries while wasps dive; the other pops them with a slingshot.

- **Roles:** 1st in line picks, 2nd has the slingshot.
- **Picking:** stand at a bush to pick, one berry every [0.6] s.
- **Wasps:** a sting drops [2] berries.
- **The slingshot** fires pinecones from the edge of the clearing at the mouse or finger, one every [0.6] s, and pops wasps.
- **Pass:** pick enough berries before time runs out.

| Tier | Berries | Wasps | Extra | Time |
| --- | --- | --- | --- | --- |
| I | [12] | few, slow | | [45] s |
| II | [16] | more | | [50] s |
| III | [20] | faster, some swerve | | [55] s |
| IV | [24] | | a hornet that takes two hits | [60] s |
| V | [28] | most | two hornets | [70] s |

- **With 3 or 4 players:** two pickers and one or two slingshots, with more wasps.
- **Controls:**
  - the picker uses WASD, the arrows, or a drag pad;
  - the slingshot aims with the mouse and fires on click, or taps on a phone.

## 12. Art

Each game is drawn in code in the greens, as the mock-ups are, so none waits on art. If Wyatt draws sprites, these are the ones that help most:

| Game | Sprites (12 or 16 px, in the greens) |
| --- | --- |
| Sort Resource | the five item kinds (they keep item colors), four tool icons, bin crates |
| Build-a-Tent | hedge tiles, camp, the tent's seven stages, seven pieces, the flashlight, the raccoon, gates and buttons in their three colors |
| Trail Crew | log, rock (whole and cracked), puddle, critters (raccoon, rabbit), stump, four tools, a ribbon gate, brush walls |
| Supply Line | canyon rock, the basket, posts, clock, branch, bird, falling rock, waterfall |
| Lost in the Maze | stone path, hedge, fountain, bench, statue, sundial, lamp, gardener |
| Map & Compass | nine landmarks, tree, compass, map paper |
| Shadow Puppets | the tent wall, the lantern, eight hand shapes |
| Canoe Carry | canoe (and a scratched canoe), log, rolling rock |
| Cover Me! | bush (full and picked), wasp, hornet, pinecone, slingshot |

## 13. Tests

- **Pair tiles:**
  - an online hike's pool pairs about one challenge tile in 3, never Choice or Extreme, and at most once per game a section;
  - hikers of two players landing in one round open the co-op game, and one player's two hikers open the solo card;
  - scouting shows both.
- **Every co-op game:** its logic plays to a pass and a fail with its bot in every role. Its state survives `JSON` round trip.
- **Sort Resource:** the 4,500-table check (§3.6).
- **Build-a-Tent:** the 125-maze bot check (§4.3). No piece is behind two gates, and every button is reachable with every gate shut.
- **Trail Crew:** every layout passes the solver (§5.3).
- **Line up:** the jobs follow the place in line.

## 14. Wyatt's check

1. In the Gallery with friends, play Sort Resource at Tiers I, II and IV.
2. Play Build-a-Tent at Tiers II and III, with one player on the flashlight.
3. In an online hike:
   - find a pair tile and scout it;
   - land on it with one hiker of each player, and check the co-op game opens;
   - on another pair tile, land alone and check the solo card plays.
4. Try the other seven as each is built, starting with Trail Crew.

## 15. Claude's calls (for Wyatt to check)

- **Pair tiles:**
  - about one challenge tile in 3, shown with a badge before scouting;
  - only hikers who landed that round count;
  - whichever game plays, the tile is done.
- **Sort Resource:**
  - tool results show on every screen;
  - purple items never react to the pipette, so "ever purple" stays clear;
  - Tiers IV–V drop the useless lines, since tools add reading.
- **Trail Crew:**
  - "puddles and critters with 3–4 players" reads as: the bucket and whistle are each player's own tool with 3–4 players, and lie on stumps for 2 players from Tier III;
  - "things only certain players can remove" are the ribbon gates and the two-tool blocks.
- **Build-a-Tent with 3–4 players:** a bigger maze, one more piece each, and a second flashlight with 4 players.
- **3–4 players in Canoe Carry and Shadow Puppets:** as written above. Every [bracketed] number in this spec waits for play.
- **Map & Compass's walker** moves freely between trees rather than tile by tile, so the even tree grid never draws the trail.

## Files in this package for this spec

- `89-co-op-games.md` (this file)
- `87-89-game-text.md` (§89)
- `mockups/89-*.png` (and `89-all-nine.png`, the page's menu); Dec 25: `89-sort-rack.png`, `89-sort-effects.png`
- `notes/coop-prototype/` (the co-op games page: `index.html`, `src/`, `fonts/`, `img/`, `build.py`)
- `notes/tests/sort-tables.js`, `notes/tests/tent-bot.py`
