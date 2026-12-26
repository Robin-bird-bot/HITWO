# 98. Six new games (Dec 26)

Four puzzle challenges, one puzzle challenge that's also a co-op game, and one co-op game:

| Game | Id | What it is | Where it shows up | Its section |
| --- | --- | --- | --- | --- |
| Sun Spark | `sunSpark` | Bounce a sunbeam off mirrors, through a magnifying glass, onto tinder | a challenge card, every biome | §2 |
| Tumble Box | `tumbleBox` | Tilt a lockbox so the hiker slides over every acorn and out the hatch | a challenge card, every biome | §3 |
| Water Filter | `waterFilter` | Pour until every hiker's water is in their own canteen | a challenge card, every biome | §4 |
| Clear the Trail | `clearTrail` | Push boulders into holes and logs across the creek | a challenge card, every biome | §5 |
| TLC Needed | `tlcNeeded` | Fix the broken TrailMate with the Repair Manual | a challenge card, every biome (one device); a co-op game on pair tiles (two devices) | §6 |
| Bear Breakfast | `bearBreakfast` | Cook and serve bears their breakfast | a co-op game on pair tiles (online only) | §7 |

**Where they came from.** Wyatt came up with them on Dec 25, and Claude drew mock-ups of all six on the co-op games page. His ideas that day, in short:
- **Sun Spark:** a Skylanders-style beam puzzle where you start a fire with a magnifying glass.
- **Tumble Box:** a Skylanders lock puzzle. The box turns, the hiker falls the way you press, collects things and gets out, with a bear at higher tiers.
- **Water Filter:** the canteen sort, renamed. Each kind of water goes in the right canteen, colored by hiker.
- **Clear the Trail:** the supply crates idea, renamed. Move the boulders and logs to their spots.
- **TLC Needed:** a bomb-disposal game. One player has the manual, and the others fix the device and talk it through.

His own words on the last two:

> "Let's make Camp Kitchen--like overcooked. But call it Bear Breakfast, and have bears be the patrons asking for food. Then let's make mock-ups for each of the games we have so far"

> "Let's make Bear breakfast look more like the trail crew/clear the trail style, where the hikers are in a deliberately built little cooking campsite. For moveable items in Sun Spark, let's have them move a space at a time, depending on if the player clicks near their top, left, right, or bottom section"

**His answers, Dec 26:**
- **Version:** keep counting (B1.17 and on). B2 stays for co-op bots or versus mode.
- **The four solo puzzle games:** every biome.
- **TLC Needed on one device:**

  > "Let's try a one device version, with a button at the bottom that switches between the manual and device, and back. However, make it a long animation of switching between them that takes about 3-5 seconds, so switching between them takes up time"

**About this spec:**
- **Mock-ups:** `docs/mockups/dec26/98-*.png`. Six come from the co-op games page, and `98-tlc-one-device.png` is new.
- **Their drawing code:** `docs/mockups/dec26/mock98/` (reference only). It draws the look; its boards aren't checked puzzles.
- **Words:** `98-game-text.md`.
- **Numbers** in [brackets]:
  - the five challenge games' go in `BALANCE.minigames.<id>`;
  - Bear Breakfast's go in `BALANCE.coopGames.bearBreakfast`;
  - each gets a `TODO(wyatt)`.
- **Versions:** nothing changes in `version.ts`. Every merge is the next B1 version by itself.

## 1. What every new game gets

The same as every minigame:
- a catalog entry, a pop-up (How to play, rules, controls, phone controls, chips, what failing does, bars, Prepare cards), a bot for the demo, practice (spec 94), a Gallery tile, testing-tab settings, its online way (§8), and a stand-in poster (§9);
- the TrailMate screen at 320 × 240 in the ten LCD greens (`minigames/greens.ts`). Only these keep their own colors:
  - hikers and their things, in their party colors (`useMinigameColor`);
  - red, for mistakes;
  - TLC Needed's red wires, the one exception, as Build-a-Tent's gates are;
- phone controls on the phone layer (spec 60), with pieces lifted [30] px above the finger where something is dragged (spec 64).

**Puzzle banks.** Sun Spark, Tumble Box, Water Filter and Clear the Trail each play boards from a bank, as Logjam does (spec 48):
- **Making them:** `tools/<game>/gen.mjs` makes random boards and solves each by search. It keeps a board only if:
  - its quickest answer's length is in the tier's range;
  - the answer needs every feature the tier brings (Tier III's prism must be used, a crate must matter, and so on).
- **How many:** [12] boards a tier for each setup (more where a section says so). A mirrored board counts as another.
- **The file:** they're written to `src/minigames/<game>/puzzles.ts`, each with its answer.
- **Using the answer:** the bot plays it, the tests replay every one, and after a fail the answer plays out from the start, as in Logjam and Snagged Pack.
- **UNDO and RESTART** are free in every one, except where a section limits UNDO. RESTART puts the board back as it started, and the clock keeps going.

## 2. Sun Spark

*Mock-up: `98-sun-spark.png` (Tier III).*

The matches got wet. Bounce the sun's beam off mirror shards and through the magnifying glass onto the tinder, before the sun sets.

### 2.1 The board

- **A grid of squares,** with the **sun** fixed outside one edge. Its beam runs straight in along a row or column until something turns or stops it.
- **The pieces:**

| Piece | What it does | Moves? |
| --- | --- | --- |
| Mirror shard | Turns the beam 90°. It lies `/` or `\`; clicking its middle flips it. | Yes, a square at a time |
| Bolted mirror (Tier III on) | The same, and its middle still flips it | No: a small bolt shows on it |
| Rock | Stops the beam | No |
| Pack or log (Tier II on) | Stops the beam | Yes |
| Magnifying glass | The beam goes straight through and comes out **hot**. Only a hot beam lights tinder. | Tier IV on |
| Prism (Tier III on) | The beam leaves on both sides at right angles, as two beams. A hot beam leaves hot. | No |
| Tinder | The target. A hot beam on it for [1.5] s makes it smoke, then light. A lit fire stays lit. | No |
| Cloud (Tier V) | Drifts along a row, [1] square every [2.5] s, and wraps round. It stops the beam where it passes, and the tinder's count starts over. | By itself |

- **The beam** is drawn in G9 with a soft glow. A hot beam is brighter and shimmers. A beam that ends on a piece that stops it shows a small flare there.

### 2.2 Moving pieces

- **Clicking near a side** of a piece moves it one square that way, if that square is on the board and empty. The beam doesn't count as filling a square. This is Wyatt's rule.
  - "Near a side" means the click's quarter of the square: the triangle toward that edge.
  - The middle [36]% of a mirror's square flips it. On other pieces the middle does nothing.
- **Hovering** a piece shows four small arrows, dimmed where that way is blocked. The one a click would use lights up.
- **A move that can't be made** gives a soft bump sound and a shake. It isn't a mistake.
- **Keyboard:** TAB picks the next piece that can move or flip; the arrows move it; SPACE flips a mirror.
- **Phone:** the same taps, near a side or in the middle. Squares are drawn at least [44] px tall on a phone.
- **UNDO** (U, or the UNDO button) takes back the last move or flip, as often as you like.

### 2.3 Pass and fail

- **One board at a time:** each hiker gets their own board and clock, in line order, as in Logjam (`coop: 'turns'`).
- **Pass:** every tinder lit before time runs out. The bar reads `FIRES 1 OF 2`.
- **Fail:** time runs out (the sun sets: the screen dims over the last [5] s). The answer plays out, and that hiker fails.

### 2.4 The tier ladder

| Tier | Board | Pieces | Fires | Quickest answer | Time |
| --- | --- | --- | --- | --- | --- |
| I | 6 × 5 | 2 mirrors, the glass, rocks | 1 | 2–4 moves | [50] s |
| II | 7 × 6 | 3 mirrors, packs and logs in the way | 1 | 4–7 | [60] s |
| III | 9 × 7 | 4 mirrors (1–2 bolted), a prism | 2 | 6–10 | [75] s |
| IV | 9 × 7 | the glass moves too, fewer free squares | 2 | 8–13 | [90] s |
| V | 10 × 7 | as IV, plus [2] clouds | 2 | 10–16 | [100] s |

At Tier V the bank's answers are checked with the clouds moving: the solver plays them in real time, at the bot's speed.

### 2.5 The rest

- **Penalty:** lose {x} Energy.
- **Prepare:**
  - `LONGER DAY`: +[15] s.
  - `A HINT`: the answer's first move flashes on each board, once.
  - Each costs what spec 24 sets for a puzzle game's Prepare.
- **The bot** plays the answer, [0.8] s a move.
- **Sounds:** a mirror's click, the glass's hum while the beam is hot, the tinder's crackle, the fire whoomph, the sunset sting.

## 3. Tumble Box

*Mock-up: `98-tumble-box.png` (Tier III).*

A ranger's puzzle box. Tilt it, and everything loose inside slides until it hits something. Collect the acorns and drop through the hatch.

Wyatt's idea turned the box round, with the hiker falling. The games page's version (Wyatt saw it, Dec 25) tilts the box straight the way you press, which is easier to follow. The box leans a little that way as things slide.

### 3.1 The box

- **A grid with walls round it and inside it.** Loose things slide; the rest stay put.
- **The pieces:**

| Piece | What it does |
| --- | --- |
| The hiker | Slides with every tilt. Picks up acorns it passes over. |
| Acorn | Picked up when the hiker slides over it. |
| Hatch | Opens when every acorn is picked up. The hiker drops through an open hatch as it passes over it, and the box is done. |
| Wall or block | Stops anything sliding. |
| Thorn bush (Tier II on) | The hiker sliding into it is pricked, and the box starts over (`OUCH`); the clock keeps going. Anything else stops at it. |
| Crate (Tier III on) | Slides like the hiker, and stops things like a wall. |
| Crumbling ledge (Tier III on) | Stops the first thing that slides into it, then crumbles away. |
| Bear (Tier III on; two at Tier V) | Slides with every tilt, like the hiker. If a bear bumps into the hiker, or the hiker into a bear, the hiker is caught, and the box starts over (`CAUGHT`). |

- **A tilt:** the arrows, WASD, or a swipe on a phone. Everything loose slides that way at the same time, one square a step.
  - Things nearest the side they're sliding toward move first, so a row of them stacks up against the wall.
  - A tilt ends when nothing can move. Tilts that would move nothing don't count.
- **How it looks:** the box leans [6]° toward the tilt while things slide, then settles. Slides take [0.12] s a square.

### 3.2 Pass and fail

- **One box at a time:** each hiker gets their own box and clock, in line order (`coop: 'turns'`).
- **Pass:** drop through the hatch before time runs out. The bar reads `ACORNS 1 OF 3`.
- **Fail:** time runs out. The answer plays out from the start.
- **The foot strip** shows MOVES and UNDOS LEFT.
- **RESTART** (R) is free; the clock keeps going.

### 3.3 The tier ladder

| Tier | Box | Acorns | Pieces | UNDOs | Quickest answer | Time |
| --- | --- | --- | --- | --- | --- | --- |
| I | 6 × 6 | 2 | walls only | [5] | 3–5 tilts | [45] s |
| II | 7 × 7 | 3 | thorns | [4] | 5–8 | [55] s |
| III | 8 × 8 | 3 | a bear, crates, crumbling ledges | [3] | 7–11 | [70] s |
| IV | 9 × 9 | 4 | as III | [2] | 9–14 | [80] s |
| V | 9 × 9 | 4 | two bears | [2] | 10–16 | [90] s |

### 3.4 The rest

- **Penalty:** lose {x} Appetite. The acorns were dinner.
- **Prepare:**
  - `MORE TIME`: +[15] s.
  - `TWO MORE UNDOS`.
- **The bot** plays the answer, [0.6] s a tilt.
- **Sounds:** a wooden slide, a thunk against the wall, the acorn pick-up pop, the hatch's latch, the bear's huff, the thorn's prick.

## 4. Water Filter

*Mock-up: `98-water-filter.png` (Tier III).*

Everyone's water got mixed up at the creek. Pour until each hiker's canteen holds only their own water.

### 4.1 The table

- **Canteens:**
  - **Each hiker's,** in their color, labelled with their name. Their water is their color.
  - **Creek canteens,** to make up the tier's number of colors when there are fewer hikers than that. Each holds a plain water drawn in the greens with its own pattern (`CREEK`, `MOSS`, `TEA`). They're sorted like the rest but count for no one.
  - **Spare canteens,** grey, empty at the start.
  - **The filter cup,** from Tier III.
- **The start:** the waters are mixed in layers across the hikers' and creek canteens, from the bank. Spares start empty.
- **A canteen holds** [3] layers at Tier I and [4] from Tier II.

### 4.2 Pouring

- **Click a canteen** to lift it, then **click where it pours.** It tips over the other with a stream, in [0.6] s.
- **What pours:** its top layer, and any layers of the same water right under it, as many as fit. They go onto the same water, or into an empty canteen.
- **One canteen each:** a hiker's water has to end in that hiker's canteen, not just any canteen. That's what makes it harder than the usual sort.
- **Muddy layers** (Tier III on) are dark with a `?`. Nobody knows whose they are.
  - A muddy layer pours only into the filter cup or an empty spare.
  - **The filter cup** holds [1] layer. Water poured into it comes out clean, showing its real color, and can be poured out like any other.
  - A muddy layer poured into an empty spare stays muddy.
- **A pour that can't happen** (onto different water, or into a full canteen) gives a soft clink, and the canteen goes back down. It isn't a mistake.
- **Keyboard:** the number keys 1–9 pick canteens left to right; ESC puts a lifted one down.
- **Phone:** tap, then tap.
- **UNDO** as often as you like. **RESTART** is free.

### 4.3 Pass and fail

- **One table for the party** (`coop: 'together'`): in pass and play, whoever's holding the device pours.
- **Pass:** the moment every hiker's canteen is full of their own water, everyone passes.
  - The creek canteens don't have to be finished, though they're usually in the way until they are.
  - Each hiker's canteen gets a little splash and a tick as it finishes. The bar reads `CANTEENS DONE 2 OF 4`.
- **Fail:** when time runs out, each hiker whose canteen isn't full of their own water fails. Hikers whose canteens are done pass.

### 4.4 The tier ladder

| Tier | Colors (hikers + creek) | Layers | Spares | Muddy layers | Time |
| --- | --- | --- | --- | --- | --- |
| I | at least 3 | 3 | 3 | — | [60] s |
| II | at least 3 | 4 | 2 | — | [75] s |
| III | at least 4 | 4 | 2, and the filter cup | [2] | [90] s |
| IV | at least 4 | 4 | 1, and the filter cup | [4] | [100] s |
| V | at least 5 | 4 | 1 small one that holds [3], and the filter cup | [5] | [110] s |

(Tier V had no spare canteen at first: only the filter cup. No table can be sorted that way, or with a spare that holds 1 or 2, so it has a small one.)

- **More time** for each color past the tier's least: +[10] s.
- **The bank** is kept by tier and number of colors (3 to 5, or 4 to 6 at Tier V with 5 hikers or more). Hikers take colors in line order when it plays.

### 4.5 The rest

- **Penalty:** lose {x} Appetite.
- **Prepare:**
  - `MORE TIME`: +[15] s.
  - `A SPARE CANTEEN`: one more spare.
- **The bot** plays the answer, [0.9] s a pour.
- **Sounds:** a pour (short and long), the filter's trickle, the splash and tick, the clink.

## 5. Clear the Trail

*Mock-up: `98-clear-the-trail.png` (Tier III, online: two hikers at the big boulder).*

A rockslide buried the trail. Push the boulders into the holes and a log across the creek, then walk out.

### 5.1 The trail

- **One screen:** a top-down trail of 16 px tiles, at most 20 × 15, walled by trees and rock.
- **The pieces:**

| Piece | What happens |
| --- | --- |
| Boulder | Walk into it to push it one square, if the square beyond is empty. You can't pull. A boulder in a corner is stuck. |
| Hole | A boulder pushed into it fills it, and it becomes ground. |
| Log | Two squares long. Pushed from an end, it slides along its length; pushed from its side, it slides sideways if both squares beyond are empty. From Tier IV, logs only slide along their length. |
| Creek | Two squares wide. Nothing can be pushed onto it, except a log pushed straight across it: when the log covers both water squares, it drops in and makes a bridge. |
| Big boulder (online, Tier III on) | Two by two. It moves only when two hikers push it the same way within [0.4] s of each other. It goes into a big hole. |
| Exit | The gap at the far end, with a trail sign. It opens when every hole is filled and every creek bridged. |

- **Pass:** walk out the open exit before time runs out. The bar reads `IN PLACE 1 OF 4`.
- **Fail:** time runs out. The answer plays out from the start.

### 5.2 Moving

- **Computer:** WASD or the arrows walk one square a press. Holding keeps walking at [6] squares a second.
- **Phone:** the four-way pad (spec 60). Swipes work too.
- **UNDO** (U) takes back the last push and the steps since, as often as you like. **RESTART** (R) is free.

### 5.3 Pass and fail

**One trail at a time:** each hiker gets their own trail and clock, in line order (`coop: 'turns'`). Online is different (§8).

### 5.4 The tier ladder

| Tier | Trail | Pieces | Quickest answer | Time |
| --- | --- | --- | --- | --- |
| I | 10 × 7 | 2 boulders | 4–8 pushes | [45] s |
| II | 12 × 8 | 3 boulders, 1 log and a creek | 8–14 | [60] s |
| III | 14 × 9 | 4 boulders, 1 log (online: a big boulder instead of one) | 12–20 | [75] s |
| IV | 16 × 10 | 4 boulders, 2 logs, 2 creeks; logs only along their length | 16–26 | [90] s |
| V | 18 × 11 | 5 boulders, 2 logs, 2 creeks, tight corners | 20–32 | [110] s |

### 5.5 The rest

- **Penalty:** lose {x} Energy.
- **Prepare:**
  - `MORE TIME`: +[15] s.
  - `A HINT`: the answer's first push flashes, once.
- **The bot** plays the answer, [0.25] s a step.
- **Sounds:** footsteps on grass, the boulder's scrape, the thump into a hole, the log's roll, the splash as it becomes a bridge, the exit's sign creak.

## 6. TLC Needed

*Mock-ups: `98-tlc-needed.png` (two devices, Tier III) and `98-tlc-one-device.png` (one device: the switch).*

The TrailMate is broken. Open it up and fix every broken part with the Repair Manual before the battery dies.

### 6.1 Two ways to play

- **One device** (Wyatt's, Dec 26) plays everywhere else. One person has both the TrailMate and the manual, and a button at the bottom switches between them. The switch is a long animation that costs time.
  - **Where:** single player, pass and play, the Gallery alone, and online when only one player's hikers play it.
  - **As a card:** in a challenge card's place, `coop: 'together'`: one TrailMate for the party, and one result for everyone.
  - **Online with one player:** it plays as `watch`.
- **Two devices** plays online when hikers of **two or more players** play it:
  - as a co-op game on a pair tile (spec 89, §1);
  - as a plain TLC Needed card that two players' hikers landed on together;
  - in the Gallery with friends.
  - One player is the **fixer**, with the TrailMate. The other is the **reader**, with the manual. Neither sees the other's screen, so they talk it through.

### 6.2 The TrailMate

- **Its back is off:** a grid of [3] × [2] bays, one part in each, with the serial number and battery up top (`SN 4K-7T2`).
  - A bay with no part this time shows a blank cover.
- **Each part** has a small light in its corner. It's dark until the part is fixed, then lit, with `FIXED` under the part.
- **Battery:** the clock, as a bar in the top strip and a big time on the device (`2:14`).
- **Mistakes:** a row of lights by the battery, one for each mistake that ends it (§6.6). A wrong action is a burst of static, a red flash on the part, and one more light lit red (`MISTAKE 1 OF 3`).
- **Fail:** the battery runs out, or the last light is lit. The screen fizzles to snow.
- **The crank** (Tier V) sits on the TrailMate's right side, outside the bays.
- **Pass:** every part fixed. The TrailMate boots up with a chime and its home screen.
- **The serial number:** two letters, a digit, a dash, then a digit, a letter and a digit (`4K-7T2`: always a digit first, and the last character always a digit). It's made from the seed.

### 6.3 The parts

The manual's pages for each are in `98-game-text.md` §6, word for word. They're the rules. Every TrailMate the seed makes has exactly one right answer under them, and a test checks that over [5,000] seeds.

| Part | Tier | On the TrailMate | What the fixer does |
| --- | --- | --- | --- |
| Loose wires | I | 3 to 6 wires across the bay: red, dark, pale or striped | Click a wire to cut it |
| Trail-sign keypad | I | 4 keys, each with a trail sign | Press the keys in order |
| Batteries | I | 2 to 4 cells, each with a letter and its + end showing | Click a cell to turn it round; press CHECK |
| Compass | II | A bezel and a little sign with a direction word | Turn the bezel (drag, or ← →, [5]° a step); press SET |
| Tuning dial | III | A squiggle on a tiny screen and a dial reading 3.00 to 3.95 | Turn the dial ([0.05] a step); press TUNE |
| Blinking light | III | A light blinking a word in trail code | Set the number with − and +; press SEND |
| Crank | V | A hand crank and a signal meter | Keep the signal up (§6.5) |

- **One action at a time:** a part checks each action as it's made.
  - A wrong cut is a mistake, and the right wire is still to be cut.
  - A wrong key is a mistake, and the keypad starts again.
  - CHECK, SET, TUNE and SEND are a mistake if anything is wrong, and the part stays as it is to fix.
- **The rules look at:**
  - Tiers I and II: only the part itself.
  - Tier III: the serial number too.
  - Tier IV: other parts too (the manual's Tier IV lines, marked with a small cog).
- **Pages for parts this TrailMate doesn't have** are still in the manual. Finding the right page is part of it.

### 6.4 The manual

- **An open book:** the rules on the left page, pictures on the right. A row of tabs down the right edge, one per part: `WIRES`, `KEYS`, `POWER`, `NORTH`, `DIAL`, `LIGHT`, `CRANK`.
- **Turning pages:** click a tab, or the page corner, or ← → on a keyboard. On a phone, tap a tab or swipe.
- **Tiers:** a lower tier's manual has only its tier's parts and lines. It says `TIER I EDITION` and so on, in small letters, on the first page.
- **The mock-ups' manual page** shows the Dec 25 draft's wording. The game text's pages are the rules.
- **Two devices:** the reader can turn pages freely, at no cost.

### 6.5 The one-device switch (Wyatt's)

Mock-up: `98-tlc-one-device.png`.

- **A button at the bottom of the screen,** in the middle: `OPEN THE MANUAL` on the TrailMate, `BACK TO THE TRAILMATE` in the manual.
  - TAB does the same. On a phone it's a big tap button over the bottom strip.
- **The switch is a long animation,** [3] s at Tier I rising to [5] s at Tier V ([3], [3.5], [4], [4.5], [5]):

| Share of the switch | From the TrailMate to the manual | Back |
| --- | --- | --- |
| 0–30% | Two hands set the TrailMate down and turn it face down. It slides off the bottom. | The book closes. |
| 30–60% | The closed manual slides in from the top. | It slides off the top. |
| 60–100% | The cover opens, and the pages riffle to the page last read. | The TrailMate slides in face down, turns over, and its screen flickers on. |

- **While it switches:**
  - nothing can be pressed;
  - the battery keeps counting, so the time shows ticking away in the top strip;
  - the Tier V crank's signal keeps draining;
  - a small `SWITCHING` with a line filling across shows under the top strip.
- **What it keeps:** the manual opens where it was left, and the TrailMate is just as it was.
- **More time** than two devices have (below), since every switch costs time.

### 6.6 The tier ladder

| Tier | Parts (from) | Mistakes that end it | Battery, two devices | Battery, one device | The switch |
| --- | --- | --- | --- | --- | --- |
| I | 3 (wires, keypad, batteries) | [4] | [120] s | [150] s | [3] s |
| II | 4 (+ compass) | [4] | [150] s | [190] s | [3.5] s |
| III | 5 (+ dial, light), serial rules | [3] | [180] s | [230] s | [4] s |
| IV | 5, rules across parts | [3] | [210] s | [260] s | [4.5] s |
| V | 6 + the crank | [3] | [240] s | [300] s | [5] s |

- **Which parts:** the parts are picked from the tier's list by the seed.
- **The crank (Tier V):**
  - the signal meter empties over [30] s;
  - holding the crank fills it in [3] s: hold C, or drag round it on a phone;
  - while the meter is empty, the battery drains twice as fast.

### 6.7 Two devices: who does what

Roles come from Line up (spec 89, §2):

| Players | 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| 2 | fixer | reader | — | — |
| 3 | fixer | reader (the first half of the pages) | reader (the second half) | — |
| 4 | fixer (the left bays) | fixer (the right bays) | reader (first half) | reader (second half) |

- **The pages are split by part,** so each reader has whole pages. Each reader's tabs show only theirs.
- **The battery, mistakes and lights are shared.** Both fixers' devices show all of them.
- **A player with two hikers** plays one role. Their second hiker rides along and gets the same result (89, §2).
- **Talking** is up to them: out loud, on a call, or the game's quick chat if they have it. The game adds nothing for it.

### 6.8 The rest

- **Penalty:** lose {x} random resources (spent on parts).
- **Prepare:**
  - `FRESH BATTERIES`: +[30] s.
  - `A SPARE FUSE`: one more mistake before it ends.
- **The bot** knows the rules and acts every [1.5–3] s.
  - **One device:** it switches to the manual once per part, waits on the page [2] s, then switches back.
  - **Two devices:** it plays either role. As the reader it "says" its answer in a small bubble over the fixer's TrailMate (`CUT THE SECOND WIRE`), so a dropped player's place still works.
- **Sounds:** the screwdriver ticks as the back comes off, the wire snip, keypad beeps, the dial's clicks, the light's tick, static for a mistake, the boot chime, the snow fizzle, the crank's ratchet, and paper for the manual's pages.
- **Practice** (spec 94) works as it does for any game.

## 7. Bear Breakfast

*Mock-up: `98-bear-breakfast.png` (Tier II).*

Bears have come for breakfast at a little camp kitchen built from brush and logs. Fetch, chop, cook, plate and serve their orders before they get grumpy, like Overcooked.

- **Online only,** on pair tiles and in the Gallery with friends, as the nine co-op games (spec 89).
- **Way:** `hostWorld`. Each device runs its own hiker. The host runs the bears, the food, the fire and the plates.

### 7.1 The kitchen

**Hand-built, as Trail Crew's arenas are** (Wyatt, Dec 25): a 20 × 15 tile campsite fenced with brush. The mock-up's layout is `BB_MAP` in `mockups2.js`. From top to bottom:
- **The bears' row:** picnic tables past the log counter, a bear at each, with its order in a bubble over its head and a patience bar.
- **The log counter,** with a serving spot marked on it.
- **The kitchen:** brush walls with gaps make the rooms, so getting between them is part of it.
  - **The pantry:** crates of fish, berries, honey, bread, eggs and batter.
  - **The chopping nook:** two stumps.
  - **The washing spot** at the creek.
  - **The fire pit** with a pan on it.
  - **The plating table,** and the rack of clean plates.

### 7.2 Doing things

- **Carrying:** a hiker carries one thing at a time: a food, a plate (with what's on it), or a dirty plate.
- **E** picks up or puts down. Food goes onto any table space, a stump, the pan, or a plate.
- **SPACE (hold)** works the station you face:
  - chop on a stump, [2] s;
  - wash at the creek, [3] s.
- **Cooking** happens by itself: food in the pan on the fire cooks in [4] s, with a sizzle and a ring that fills.
- **Plating:** put a plate on the plating table, then put the order's foods on it.
- **Serving:** put the plate on the counter's serving spot.
  - The bear whose order it matches takes it, with a happy huff, and its table empties.
  - A plate that matches no order sits there until it's picked up again.

| Food | To get it ready |
| --- | --- |
| Berries | chop |
| Fish | chop, then cook |
| Egg | cook |
| Bread | cook (toast) |
| Batter | cook (pancakes) |
| Honey | as it is |

| Dish | What goes on the plate | From tier |
| --- | --- | --- |
| Berry bowl | chopped berries | I |
| Grilled fish | cooked fish | I |
| Fish and berries | cooked fish, chopped berries | II |
| Honey toast | toast, honey | II |
| Fried egg | cooked egg | II |
| Pancakes | pancakes, chopped berries, honey | III |
| Big breakfast | cooked egg, toast, cooked fish | III |

### 7.3 Bears and plates

- **A new bear** sits at an empty table every [8] s, with a dish from the tier's list.
- **Patience** runs down; at a quarter left, a red `GETTING GRUMPY` shows. At none, the bear stomps off without eating, and the table is empty for [6] s.
- **Plates:**
  - Tiers I and II: served plates come back clean to the rack after [8] s.
  - From Tier III: they come back dirty to the washing spot, so someone has to keep up.
- **Burning** (Tier IV on): food left in the pan [5] s after it's cooked starts to smoke. At [8] s it burns: black and useless, and it goes in the scrap bucket by the fire.
- **The moving counter** (Tier V): the serving spot moves to another place on the counter every [20] s, with a little sign.

### 7.4 Pass and fail

- **Pass:** serve the tier's number of orders before time runs out. The bar reads `SERVED 3 OF 8`.
- **Fail:** time runs out first. A bear stomping off isn't a fail by itself; it's one fewer order.
- **One result** for everyone in it (89, §1).

### 7.5 The tier ladder (2 players)

| Tier | Tables | Dishes | Patience | Orders to serve | Time | Extra |
| --- | --- | --- | --- | --- | --- | --- |
| I | 3 | one at a time, from Tier I's | [60] s | [4] | [120] s | clean plates come back |
| II | 3 | Tiers I and II | [55] s | [6] | [150] s | |
| III | 3 | all | [50] s | [7] | [180] s | dirty plates |
| IV | 3 | all | [45] s | [8] | [180] s | burning |
| V | 3 | all | [35] s | [9] | [180] s | the moving counter |

- **"One at a time" at Tier I:** only one bear waits at a time; the next sits down when it's served or leaves.
- **With 3 or 4 players:** [4] tables, a second fire pit and a third stump (the layout's 3–4 player version), and +[2] orders each extra player.

### 7.6 Line up and the bot

Line up gives each place a job, shown as in Supply Line:

| Place | Job |
| --- | --- |
| 1st | fetch and chop |
| 2nd | cook and serve |
| 3rd | wash and plate |
| 4th | fetch |

- **Jobs are only a suggestion:** anyone can do anything.
- **The bot** follows its place's job, and helps elsewhere when its own job has nothing waiting.

### 7.7 Controls

| | Computer | Phone |
| --- | --- | --- |
| Walk | WASD or arrows | drag pad |
| Pick up or put down | E | GRAB |
| Chop or wash | hold SPACE | hold USE |

### 7.8 The rest

- **Penalty:** lose {x} Food. The bears helped themselves.
- **Prepare:**
  - `MORE TIME`: +[20] s.
  - `PATIENT BEARS`: +[10] s of patience.
- **Sounds:** the chop, the sizzle, the burn's hiss, washing splashes, the plate's clack, the bear's happy huff and grumpy growl, the order bell.

## 8. Online

| Game | Way | Online |
| --- | --- | --- |
| Sun Spark | `puzzle` | One board for everyone there, and anyone can move pieces. A piece someone's hovering or holding is theirs until they let go. One result. |
| Tumble Box | `puzzle` | One box with every player's hiker in it. Players take turns to tilt, in line order, and each tilt moves everyone. Every hiker must drop through the hatch; a hiker who has dropped through stops sliding and blocking. One result. Its own bank, for 2, 3 and 4 hikers. |
| Water Filter | `puzzle` | One table, and anyone can pour. A lifted canteen is the lifter's until they pour or put it down. The result is as in §4.3. |
| Clear the Trail | `hostWorld` | Everyone's hikers on one trail; the host moves pieces. From Tier III the big boulder needs two. There's no UNDO: anyone can hold R for [2] s to put the trail back (the clock keeps going). Everyone walks out to pass. Its own bank by player count. |
| TLC Needed | two devices; `watch` when one player's hikers play | §6.1 and §6.7 |
| Bear Breakfast | `hostWorld` | §7 |

- **Pair tiles:** TLC Needed (two devices) and Bear Breakfast join the co-op games that pair tiles pick from (89, §1). Each can show at most once a section, as the others.
- **The co-op games' list in the testing tab's Together category** gets both.
- **TLC Needed's** catalog entry is a puzzle game that can also pair: `players: [1, 4]` and `pairs: true`. The name of the field is Claude Code's call.

## 9. Posters

- **Six stand-in posters** come in this package, as the Woods Monster's did (91, §4.2):
  - `public/assets/posters/sun-spark.webp`, `tumble-box.webp`, `water-filter.webp`, `clear-the-trail.webp`, `tlc-needed.webp`, `bear-breakfast.webp`, at 1200 × 1800;
  - and 400 × 600 thumbs in `thumb/`.
- **How they look:** each is the game's own mock-up scene, scaled up with hard pixels, on the greens, with the title in the posters' heavy type.
- **Making them:** `tools/art/dec26-new-game-posters.py`, from the mock-ups' scenes without their labels (`docs/mockups/dec26/mock98/scenes/`). The contact sheet is `98-posters.png`.
- **When Wyatt sends real ones,** they replace these files and nothing else changes.
- **In the code:** their keys go in `POSTER_KEYS`, and the poster tests' counts change with them. Mark them as stand-ins in `ASSETS.md`.

## 10. The cards

All in every biome (Wyatt), in `minigameChallenges.ts`:

| Card | From tier | Nodes | Penalty | Passing per hiker? |
| --- | --- | --- | --- | --- |
| Sun Spark | I | mountain, forest | lose {x} Energy | yes (each hiker's own board) |
| Tumble Box | I | wildlife, forest | lose {x} Appetite | yes |
| Water Filter | I | river | lose {x} Appetite | yes (each hiker's own canteen) |
| Clear the Trail | I | mountain, forest | lose {x} Energy | yes |
| TLC Needed | II | any | lose {x} random resources | no: one result for all |

- **Their words** are in `98-game-text.md` §7.
- **Bear Breakfast has no card.** It's only a co-op game.
- **Pair-tile results:** a co-op game's failure on a pair tile costs what its card says. Bear Breakfast's is `lose {x} Food`. This follows Claude Code's calls for the nine co-op games.

## 11. Order and branches

One PR each, from the newest `main`:

1. `sun-spark`, with the frame bits the four puzzle games share (the bank format, the answer playback, UNDO and RESTART if they aren't shared already), and this package's files.
2. `tumble-box`.
3. `water-filter`.
4. `clear-the-trail`.
5. `tlc-needed`: both ways, the manual and the switch.
6. `bear-breakfast`.
7. `new-game-posters`: the six posters and their keys.

**Before each PR:** `npm run lint`, `npx tsc -b`, and `npm test` (`SLOW_TESTS=1 npm test` where a bank's tests sample).

## 12. Tests

- **Every bank board:**
  - its answer, replayed, passes;
  - its quickest answer is in the tier's range;
  - it uses the tier's feature;
  - Tumble Box's and Clear the Trail's online banks too.
- **Sun Spark:**
  - a beam's path through every piece;
  - a hot beam only after the glass;
  - a prism splitting;
  - the tinder needing [1.5] s unbroken;
  - a cloud breaking the count;
  - moves into blocked squares refused;
  - the middle flipping only mirrors;
  - a bolted mirror flipping but not moving.
- **Tumble Box:**
  - slide order against a wall;
  - acorns picked up in passing;
  - the hatch only with every acorn;
  - thorns starting over;
  - a crumbling ledge stopping once;
  - a bear catching from either side;
  - the UNDO count.
- **Water Filter:**
  - a run pours as many as fit;
  - pours onto different water refused;
  - muddy only into the filter or an empty spare;
  - the filter showing the color;
  - per-hiker results at the end;
  - creek canteens not counting.
- **Clear the Trail:**
  - pushes and no pulls;
  - a log's two ways and Tier IV's one;
  - a bridge only when covering both water squares;
  - the exit opening;
  - the big boulder needing two pushes within [0.4] s.
- **TLC Needed:**
  - over [5,000] seeds, every part has exactly one right answer under the manual's rules, at every tier;
  - wrong actions are mistakes;
  - the switch takes the tier's time with the battery running, and nothing works during it;
  - the manual keeps its page;
  - two devices: each role's view shows only its own;
  - the bot passes both ways.
- **Bear Breakfast:**
  - every dish can be made;
  - plates coming back clean or dirty by tier;
  - burning from Tier IV;
  - the serving spot moving at V;
  - patience and a bear leaving;
  - the bots pass Tier III with 2 players in under [90]% of the time.
- **Every new game:**
  - logic plays to a pass and a fail;
  - its state survives `JSON` round trip;
  - its pop-up's words come from the game text;
  - its Gallery tile and poster exist.

## 13. Claude's calls

- **The penalties:** Energy for Sun Spark and Clear the Trail, Appetite for Tumble Box and Water Filter, random resources for TLC Needed, and Food for Bear Breakfast.
- **Tumble Box:**
  - it tilts straight, as on the games page, rather than turning;
  - thorns start the box over;
  - a bear catches you from either side;
  - crumbling ledges stop once.
- **Water Filter:**
  - creek canteens fill out the colors when there are few hikers, and they don't count;
  - each hiker passes or fails by their own canteen.
- **Clear the Trail:**
  - the exit opens only with everything in place;
  - logs only slide lengthwise from Tier IV (the games page's "only fit one way round");
  - online has no UNDO, only a held RESET.
- **TLC Needed:**
  - the switch is [3] to [5] s by tier;
  - one device gets about a quarter more battery;
  - its card is from Tier II;
  - with 3 players, two readers split the manual; with 4, the fixers split the bays too;
  - the manual's rules are written new for this game (game text §6).
- **Bear Breakfast:**
  - the dishes and foods;
  - a new bear every [8] s;
  - one bear at a time at Tier I;
  - a bear leaving isn't a fail.
- **Stand-in posters** from the mock-ups, so no card shows POSTER COMING SOON.

## Files in this package for this spec

- `docs/design/98-new-games.md` (this file) and `docs/design/98-game-text.md`.
- `docs/mockups/dec26/98-sun-spark.png`, `98-tumble-box.png`, `98-water-filter.png`, `98-clear-the-trail.png`, `98-tlc-needed.png`, `98-tlc-one-device.png`, `98-bear-breakfast.png`, `98-posters.png`.
- `docs/mockups/dec26/mock98/`: the mock-ups' drawing code (reference only).
- `tools/art/dec26-new-game-posters.py`, and the posters it made in `public/assets/posters/` and `thumb/`.
