# 57. Minigame changes: the stations, Rafting, Snagged Pack and more

Wyatt's balance pass on Dec 8 (14:22). It ships in the same update as spec 56 (`update-2026-12-08-custom-bd-shop.zip`), as five more branches after 56's seven.

His words, and his answers to Claude's questions:
- "Abandoned Ranger Station is a bit hard, especially on lower tiers. Maybe we add footsteps to the Bear which can be listened to, to determine how close they are. Let's also update the graphics to this game to make everything in the pixel art style, and add decorations like rugs to the room--but make it look like everything is run down and torn up from the bears. Update with the same graphics for abundant ranger station." (The "abundant" one is the **Bountiful Ranger Station**, the opportunity.)
- "Rope Swing is too hard now, make it so that at Tiers 1-2 you can grab the rope at any height, and it slides you down to the bottom. At tiers 3+ make a certain range of the upper portion of the rope red, and if you grab there you slip and fall off."
- "Berry patch is cool but the tall grass seems useless. Make it so the bears go by you while you're in the tall grass, but add a timelimit to the game. Also make it so the bear who eats the dots only eats an amount to where you can still complete the game at the dots you need to pass, so there's a few extra and eats those." Asked about the clock: "One clock for the whole party—and also color-code the dots for each hiker involved, so you have to collect a certain amount for each, and some can pass while some fail if you get enough of one but not the other."
- "If a player gets caught by one of the creatures in Corale, then it switches to the next hiker and they immediately get caught again. There's no escape so it insta-fails the whole party. Make it so the creatures reset when a player gets caught by one."
- "Cliff dive and Floor is lava are a bit too repetitive. Make it so the Floor is lava platforms are changed after every hiker who passes (but don't change for a fail). For cliff dive, (and it's autumn variant) make it so the birds position changes every jump."
- "Rafting is way too easy and needs an overhaul. Let's make it faster, with more kinds of obstacles, and updated graphics." Asked: free steering; all four new obstacles (drifting logs, whirlpools, waterfall chutes, low branches).
- "Snagged pack is too easy, make the puzzles more challenging--maybe with certain spots you have to go over with certain or any colors--and maybe some strings have a length limit or minimum." Asked: all four rules (marked spots, colored spots, rope lengths, fill every cell).
- "I've added some bird chirps for bird song. Also make sure the only notes the bird plays are the ones displayed for the game, none after. Maybe on Tiers 3+ though, the bird has additional chirps he plays that aren't part of the notes that need to be memorized, just to mess with the player's echoic memory."
- "Let's remove Trail Gauntlet as a game."

Numbers in [brackets] are first guesses, `TODO(wyatt)`. Mock-ups are in `docs/mockups/dec8/` with spec 56's. The words are in `56-game-text.md`, Part E.

**Branches (they follow 56's seven):**
8. `station-footsteps-and-art` (1, 2).
9. `game-balance` (3, 5, 6, 7, 10, 11): Rope Swing, Corral, Floor Is Lava, the dives, Birdsong, Trail Gauntlet out.
10. `berry-patch-colors` (4).
11. `rafting-overhaul` (8).
12. `snagged-pack-rules` (9).

---

## 1. Abandoned Ranger Station: footsteps

### 1.1 Hearing the bears

- **Every bear's steps are heard** while it walks or charges: a heavy paw step on wooden boards (`station.bearStep`, see 1.3) each time it goes [1] cell.
  - So the steps' pace is the bear's own: about every [0.45] s walking, every [0.23] s charging. A charging bear sounds like it.
- **Louder the closer it is:** full at [3] cells or nearer, fading (by the square of the distance) to nothing at [16] cells, along the shortest path through the station, not through walls (`pathTo`'s length, so a bear behind a wall but far around sounds far).
- **From its side:** panned by where it is across from the hiker, `pan = clamp((bear.x − hiker.x) / [10], −1, 1) × [0.8]`.
- **Bears in another area** (Tiers IV–V) are heard at [0.35] of that, muffled (`rate` [0.85]), so a bear behind the door is a warning, not a scare.
- **The wanderer** (Tier V), following through a door, is heard on the other side for the [3] s it takes to come in.
- **The heartbeat** (`ghost.heartbeat` while a bear is close) stays.
- **Sound off** (the SFX level at 0): a faint mark of the steps instead, so no one is left out (Claude's idea, cut if unwanted). A small pair of paw marks flashes at the edge of the screen toward the bear on each step, as bright as the step would be loud, at most [3] on screen. Shown only when the SFX level is 0.

### 1.2 A little easier at the low tiers (Claude's idea)

| Tier | Bear walk / charge (cells a second) | Sight (cells) |
|---|---|---|
| I | [1.9] / [3.8] (from 2.2 / 4.4) | [7] (from 9) |
| II | [2.2] / [4.4] | [8] |
| III–V | 2.2 / 4.4 | 9 |

Into `BALANCE.minigames.creepyStation.tiers[n]` as `walk`, `chase`, `sight`, overriding `bear`'s. The rest is unchanged.

### 1.3 The sound

- **`station.bearStep`:** for now `foot.pawHard`'s files at `rate` [0.7] (lower and heavier) and `volume` [1.4], with its random versions. A proper heavy bear step on boards goes on the sound list (`docs/design/sounds-needed`, or the Sound tab).
- The pop-up gets a line (Part E): "Listen: a bear's steps get louder as it comes closer."

---

## 2. The stations' pixel art

Mock-ups: `station-art.png` (the Abandoned station now, the new torn-up look lit up, the new look in the dark as you play it, and the Bountiful station's dusty look) and `station-art-closeup.png` (1:1). The sprites: `art/station/station-sprites.png` with `station-sprites.json` (each sprite's place on the sheet), drawn by `mockups/tools/station_sprites.py`; `station-sprites-preview.png` shows them all at 6×. `mockups/tools/zzStationArt.ts` is the throwaway that drew the mock-ups over the real game, and a fair start for the bake below.

### 2.1 The look

- **1 art pixel = 1 scene unit;** a cell is 8 × 8. Everything is in the ten GPS greens (G0 darkest to G9 lightest); only the hikers keep their colors.
- **3/4 view:** furniture shows its top and a little of its front.
- **The floor:** wooden boards, a plank 4 px tall with staggered seams, two tiles mixed (`floor.a`, `floor.b`).
- **Walls:** dark logs; a wall cell with floor below shows its face (`wall.face`). Some faces carry a window with moonlight, or a framed map.
- **Furniture** (the plan's kinds; desk, shelf and cot are 2 cells wide): `locker`, `barrel`, `crate`, `footlocker`, `desk` (papers and a mug), `shelf` (books), `cot` (pillow and blanket).
- **Lying about** (floor decals, walked over, drawn under the furniture): rugs (3 × 2 cells, a border, diamonds, fringe), runners (2 × 1), papers, books, a chair, a lantern.

### 2.2 Abandoned: torn up by the bears

- About [65%] of the furniture uses its `.torn` sprite: claw marks, a bent locker door, a smashed crate, a ripped cot with stuffing, a shelf with books gone.
- Rugs are `rug.torn`: three claw slashes through it and a bitten corner.
- **Lying about:** muddy paw prints, splinters, claw marks on the boards, a broken board (a hole), stuffing, fallen books, a chair and a lantern knocked over, papers. On about [7.5%] of the free floor cells.
- **Walls:** claw marks on some faces (`wall.claw`), broken windows, maps hanging crooked.
- **Grime** on about [13%] of the floor.

### 2.3 Bountiful: dusty

- Furniture as it is (no `.torn`); rugs whole.
- **Lying about:** papers, books, a chair, a lantern, on about [4%] of the free floor.
- **Dust** specks on about [26%] of the floor, and **cobwebs** in rooms' top-left corners.
- Windows whole, maps straight.

### 2.4 How it's drawn

- **The floor layer is baked once a plan** (and once a seed: the same station looks the same for every hiker): a canvas `cols × 8` by `rows × 8` with the floor, walls, wall faces, rugs and decals, as an `<image>` in `StationScene` (`image-rendering: pixelated`) in place of today's floor `rect` and wall `rect`s. Decals go only on floor cells with no furniture, never in a doorway or on the start cell.
- **Furniture stays a piece each** (an `<image>` of its sprite), so searched pieces, haunted pieces that shake and the outline on unsearched ones work as now. A searched piece draws at [0.55] opacity (as today's lighter fill). Haunted ones keep `Crack` on top.
- **Which sprite:** `${kind}` or `${kind}.torn`, picked by a hash of the piece's cell (steady across renders).
- **Placement** uses the plan's own seeded RNG (or a hash of the cell), never `Math.random`.
- **`StationScene` gets `look: 'torn' | 'dusty'`**: Abandoned passes `'torn'`, Bountiful `'dusty'`.
- **The dark** over it all is unchanged: the headlamp, the ring, the rangers' lights.
- The sprite sheet goes to `public/assets/minigames/station/`. It loads with the game's other minigame art; until it loads, today's flat drawing shows.

---

## 3. Rope Swing: grab anywhere, red tops

Mock-up: `rope-swing-red.png` (Tiers III and V).

### 3.1 Grabbing

- **The whole rope grabs:** in flight, the hiker grabs a rope when their hands pass within [8] of any point on it (the segment from its anchor to its end), not only near the knot (today `reach` 13 from the end).
- **Where on it** is `t`: 0 at the anchor, 1 at the knot.
- **Sliding down:** a grab above the knot slides the hiker down to it at [150] scene units a second (a new stage, `slide`), riding the swing. Letting go does nothing while sliding. At the knot it's `hang`, as now.
  - A short zip sound (`rope.slide`: for now `rope.join` at `rate` [1.3]), then `rope.join` at the knot as now.
- **The knot's own reach** stays [13], so grabbing at the end is as easy as before.

### 3.2 Red tops (Tier III and up)

- The top part of every rope is **red**: its braid in reds instead of greens (`#e05a4e` light, `#a8302b` dark, `#7a1f1f` shade: the minigames' mistake red, shaded), from the anchor down to `t` = the tier's share.

| Tier | I | II | III | IV | V |
|---|---|---|---|---|---|
| Red share | 0 | 0 | [0.35] | [0.45] | [0.55] |

- **Grabbing red slips:** the hiker grabs, the rope jerks, and they slide off and fall (`slip`, [0.3] s, then they drop from there with no push). Below them is the river: it's a fall like a miss (go back, a Fall). They can't grab another rope on the way down.
- **Frayed ropes** (Tier IV+) are red at the top too; their dashes show in red there.
- **The landing arc** (Tiers I–II) is unchanged.
- **The bot** aims for below the red.

### 3.3 Words

The pop-up's rules (Part E): "Grab a rope anywhere and you slide down to the knot." (Tiers I and II) and "**Don't grab the red:** you'll slip and fall." (from Tier III).

---

## 4. Berry Patch: colored berries, one clock

Mock-up: `berry-patch-colors.png`.

### 4.1 Each hiker picks their own berries

- **Every berry is a hiker's:** at the start, the berries are dealt to the hikers in turn (shuffled, seeded), so each has an even share spread over the patch. Each is drawn in its hiker's color, a little bigger than today's dots (radius [2.1]).
- **A hiker picks only their own color.** Walking over another's berry leaves it.
- **Each hiker's goal** is the tier's share of their berries, set at the start and fixed:

| Tier | I | II | III | IV | V |
|---|---|---|---|---|---|
| Share of your berries | [0.6] | [0.7] | [0.8] | [0.9] | [0.95] |

- **Their go ends** when they reach it (they pass, "BASKET FULL!") or a bear catches them (they fail, as now). Either way the next hiker starts at the start with the bears back in the den.
- **The black bear** eats a berry only when that color has a spare: it eats one of a hiker's berries only if, after it, that hiker can still reach their goal with [2] berries left over. Berries of a hiker who has finished (passed or caught) are all spare. When nothing near is spare, he chases like the big bear.

### 4.2 One clock for the whole party

- **The clock:** [45] s at Tier I, [45] II, [50] III, [50] IV, [55] V, **times the hikers**, shared. It runs while someone is playing (not in the hand-off between hikers).
- **Time's up:** the hiker playing and everyone still waiting fail. Those who already filled their basket pass.
- So a slow first hiker costs the later ones. Time a hiker doesn't use stays for the rest.

### 4.3 Tall grass hides you for real

- **Standing still in tall grass for [0.5] s** (from 1) hides the hiker, as now.
- **A hidden hiker can't be caught:** a bear walks right past or through them. Bears that can't see the hiker wander as now (the grizzly still guards).
- **Moving shows you:** step or leave the grass and you can be caught again. A bear on your tile when you step out catches you.
- The hiker shows half hidden in the grass, as now.

### 4.4 On screen

- **The top bar** is the clock: `TIME 1:24`, its bar emptying.
- **Each hiker's row** says their count: `NOW · 9 OF 14`, `WAITING · 0 OF 14`, `PASSED · 14 OF 14`, `CAUGHT · 6 OF 14`.
- `THE PATCH IS PICKED!` when every hiker has passed; `TIME'S UP!` when the clock runs out.

### 4.5 Under the hood

- `BerryPatchState`: `owner: Map<number, string>` (berry tile to hiker id), `need: Record<string, number>`, `picked: Record<string, number>` (was one number), `clock` (seconds left), `passed: string[]`.
- `goal(s)` becomes `need[id]`; the end checks move to per hiker.
- `bearAte` stays for the testing tab. `isHidden` changes only its time; the catch check skips a hidden hiker.
- **The bot** picks its own color's nearest berries.
- The testing tab's Start with scenes still work (the lure scene picks berries of the first hiker's color).

---

## 5. Corral: a fresh start after a catch

- **When a hiker is caught** (the rope snaps on the elk, or a fox catches them on the fence):
  - the foxes go back to where they started (the top corners, heading as they started);
  - the next hiker starts where the last one's rope began (as now), with **[2] s before the foxes move again** (`grace`);
  - the elk keeps going where it is: putting it back in the middle could drop it inside the roped-off part.
- **And the start spot is checked:** if a fox's corner is within [6] cells along the fence of that spot, the hiker starts at the bottom middle instead (or the fence cell farthest from both foxes, if that's roped off).
- A `READY` flash over the hiker for the grace.

---

## 6. Floor Is Lava: new ledges after a pass

- **After a hiker reaches the rim**, the next hiker climbs **new ledges** (`makeLedges` again, from the game's RNG), with new bats and the rest made with them.
- **After a fail** (the lava caught them), the next hiker climbs the **same ledges**, so they can learn from it.
- The ledges' rules by tier are unchanged.

---

## 7. Cliff Dive and Pile Jump: new birds every jump

- **Every hiker's jump gets new birds:** at the start of each turn (`standing`), the birds are placed again (`placeBirds`, from the game's RNG) with the same kinds and count for the tier. The branches and the target stay, and "there's always a way down" still holds (the same check).
- The file comment's "Every hiker falls the same course" becomes "the same cliff, new birds".

---

## 8. Rafting, overhauled

Mock-ups: `rafting-new.png` (one screen with every kind of thing on the river) and `rafting-new.gif` (moving). Drawn by `mockups/tools/rafting_mock.py`.

### 8.1 Steering

- **No lanes:** hold left or right (A D, ← →) and the raft slides that way, speeding up to [110] scene units a second ([420] a second², so about a quarter second to full); let go and it eases to a stop ([5] drag a second). It can't go past the banks.
- **Touch:** hold the left or right half of the scene; or drag, and it steers toward your finger.
- **The current** drifts it a little toward the middle ([8] a second²).
- The raft is [32] wide and [26] tall (from the mock-up); a hit box a little smaller ([28] × [20]).

### 8.2 Faster

| Tier | I | II | III | IV | V |
|---|---|---|---|---|---|
| Pace (scene units a second, was 60–84) | [90] | [100] | [110] | [120] | [130] |
| Course (was 1200–2000) | [2200] | [2600] | [3000] | [3300] | [3600] |
| Things per 100 | [1.4] | [1.7] | [2.0] | [2.3] | [2.6] |

About [25–28] s a run. Rapids still raise the pace by [12%] for the rest of the run.

### 8.3 What's on the river

| Thing | From tier | What it does |
|---|---|---|
| **Rocks** (small, medium, big) | I | A hit costs a life. Big rocks are [2]× wide from Tier IV. |
| **Rapids** | I | White chevrons across part of the river: no harm, but the pace goes up, and steering is [30%] weaker while in them. |
| **Drifting logs** | I | [40–52] long, drifting across at [15–35] a second; they bounce off the banks. A hit costs a life. |
| **Low branches** | II | Reach out from a bank over [35–55%] of the river, leaves and their shadow on the water. A hit costs a life (someone's knocked into the water). |
| **Whirlpools** | III | Pull the raft toward their middle ([170] a second², within [2.2]× their radius). Reaching the middle ([0.4]× the radius) costs a life and spits the raft out the far side. |
| **Waterfall chutes** | IV | A shelf of rocks across the whole river with [2] gaps (one at Tier V), [40] wide (the gap's white water). Hit the rocks: a life. Through the gap: a splash, and the raft drops a little (a shake, no harm). |

- **Fair placing:** things come in rows down the course; every row leaves a way through at least [44] wide (the raft and some room), reachable from the last row's way at the raft's speed. Chutes keep [140] clear above them.
- **After a hit:** [1] s safe (blinking), as now. Lives work as now (one per hiker, lost in line order; Prepare's spare lives and the sturdy raft).

### 8.4 The look

- **Top-down pixel art in the greens** (the mock-up): banks of grass with trees of different sizes (and their shadows), bank boulders, reeds; lighter shallows along each bank; the water with ripples drifting down and specks; foam rings round rocks.
- **The raft:** five logs lashed with rope, the hikers sitting in their colors, a paddle; a small wake.
- **Logs** with bark and a cut end; **whirlpools** a turning spiral; **chutes** a row of rocks, a dark drop below, foam and mist, white water pouring through the gaps with a smooth tongue leading in; **branches** a dark limb with leaf clumps and a shadow on the water; **rapids** rows of white chevrons.
- The dock at the end, as now.

### 8.5 Sounds

`raft.bump` on a hit, as now; `raft.paddle` when steering starts (it played on a lane change). New hooks: `raft.log` (a hollow knock on a log hit, for now `raft.bump` at rate [0.8]), `raft.whirl` (once on entering a whirlpool's pull, for now `scav.brush.river` at rate [0.7]), `raft.splash` (through a chute, for now `scav.brush.river`). Proper ones go on the sound list.

### 8.6 Under the hood

- `RaftingState` loses `lane`, `slide`, `lanes`; gains `x`, `vx`, `steer: -1 | 0 | 1`, and `things` gain `x`, `w` (and for logs `vx`; for whirlpools `r`; for branches `side`, `reach`; for chutes `gaps`).
- `BALANCE.minigames.rafting` gets the numbers above; the old lane numbers go.
- **The bot** looks [1.2] s ahead for the widest way and steers to its middle.
- The pop-up's rules (Part E) and bars: `RIVER SPEED` stays; a `THINGS` line lists what's on the river at the tier.

---

## 9. Snagged Pack: harder puzzles

Mock-up: `snagged-pack-rules.png`, drawn by `mockups/tools/snagged_mock.py`.

### 9.1 The new rules

- **Marked spots** (Tier I+): a cream ring in a cell. **Some rope, any color, must go through it.**
- **Colored spots** (Tier II+): a small diamond in a color. **That color's rope must go through it.**
- **Rope lengths** (a tag on both of a pair's sockets; length = the cells the rope covers, its sockets included):
  - **MAX n** (Tier III+): that rope can't be longer than n. A rope dragged to n cells stops growing.
  - **MIN n** (Tier IV+): that rope must be at least n long. Joined shorter, it doesn't count: its tag turns red.
- **Fill every cell** (Tier V): every cell needs a rope, like Flow. `EMPTY CELLS: n` under the board; empty cells show a shade darker.

| Tier | Board, pairs | Marked spots | Colored spots | MAX | MIN | Fill every cell | Clock (was 35–55 s) |
|---|---|---|---|---|---|---|---|
| I | 5×5, 4 | [2] | – | – | – | – | [40] s |
| II | 6×6, 5 | [2] | [2] | – | – | – | [50] s |
| III | 7×7, 6 | [2] | [2] | [1] | – | – | [60] s |
| IV | 7×7, 7 | [2] | [2] | [1] | [1] | – | [70] s |
| V | 8×8, 8 | – | [2] | [1] | [1] | yes | [80] s |

### 9.2 Always solvable

- Boards are made as now (a path through every cell, cut into pieces: each piece is the answer for a pair), so the answer fills every cell.
- **Spots** go on answer cells: a marked spot on any piece's middle cells, a colored spot on that color's piece. Never on a socket.
- **MAX** goes on a pair whose answer is close to straight (few cells more than the sockets' distance); **MIN** on one whose answer winds a long way round (many more cells than the distance). Their number is the answer's own length.
- So the answer always meets every rule.

### 9.3 Done

A hiker's pack is done when every pair is joined, every spot is covered (by the right color, for colored spots), every rope's length is within its tags and, at Tier V, no cell is empty. Until then:
- a joined pair breaking a rule keeps a red tag (MIN) or its spot pulses (spots);
- when every pair is joined but something's still wrong, the status line says what: `A RING NEEDS A ROPE`, `THE BLUE ROPE MUST GO THROUGH ITS DIAMOND`, `THE GREEN ROPE IS TOO SHORT`, `12 CELLS ARE EMPTY`.

### 9.4 Prepare and the bot

- **SORTED** joins a pair along its answer, so it meets its rules. **LUCKY CHARM**'s hint shows a pair's answer. **SACK** takes a pair (and its spots and tags) away. **FOOD** adds seconds, as now.
- **The bot** follows the answer paths (with its wrong tries, as now).

---

## 10. Birdsong: real chirps, no extra notes, decoys

### 10.1 The extra notes (a bug)

- **Why it happens:** `Birdsong.tsx` plays a note when the count of lit notes changes (`useEffect` on `lit` and `litColor`). A note leaving the screen drops out of `seen`, the count goes down, the effect runs again, and the last lit color plays again. So you hear notes after the song.
- **The fix:** keep the count of notes that have crossed the middle line in this pass (`crossed(s)` in `logic.ts`: notes with `x >= screenW / 2` in the current play-through, reset each pass), and play a note only when that count goes **up**. The Field Notebook's second pass plays its notes again, as it should.
- **A test:** over a whole listen phase, the notes played equal the song's length (twice with the notebook); none in the answer phase except the hiker's own taps.

### 10.2 The chirps (Wyatt's recordings)

- **Eight notes** (`art/audio/sfx/mg-note1`…`8`, `.ogg` and `.mp3`): one clear whistle from Wyatt's recordings (the third file, 15.65 s), pitched to a G major pentatonic ladder, lowest to highest: orange, blue, yellow, purple, red, teal, pink, white. About [0.24] s each, at the old notes' loudness. They replace `mg-note1`–`6` and add `7` and `8`.
- `hookSound('note', n)` clamps to 1–8 (was 1–6), so Tier V's eight colors each have their own.
- **Five decoy chirps** (`mg-birdDecoy-1`…`5`): other birds' calls from the other two recordings (warbles and buzzy calls), plainly not the notes. A new sound, `mg.birdDecoy`, with five versions.
- `mockups/birdsong-chirps-demo.mp3`: the eight notes, a Tier III song with two decoys, and a Tier V song where the decoys sound like notes.
- Made by `mockups/tools/make_chirps.py` (and `find_chirps.py`, which finds single chirps in a recording).
- The manifest: `mg.note1`–`8` (`files: ['mg-noteN']`), and `mg.birdDecoy` (`files: ['mg-birdDecoy-1', …, '-5']`), all `bus: 'sfx'`, `status: 'made'`.

### 10.3 Decoys (Tier III and up)

- **The bird chirps extra** between the song's notes (never before the first or after the last), and no note crosses the screen for them. The bird shows its singing frame (`bird-sing.png`) for [0.25] s on every chirp, real or not, so watching it doesn't help. (Today the frame flips with the lit count, so it has the same fault as the sound: tie it to the chirps instead.)

| Tier | I | II | III | IV | V |
|---|---|---|---|---|---|
| Decoys a song | 0 | 0 | [1] | [2] | [2] |
| They sound like | – | – | other birds | other birds | **real notes** (a color in play, not the next one) |

- **Placed** in the gaps between notes at random (seeded), at most one in a gap, halfway between the two notes' crossings.
- The Field Notebook's second pass plays the same decoys at the same places.
- The pop-up's rules (Part E): "**Other birds chirp too.** Only remember the notes you see." (Tiers III–IV) and "**The bird sings extra notes** that don't show. Only remember the notes you see." (Tier V).

---

## 11. Trail Gauntlet goes

- **Out of the game:** its card (`content/minigameChallenges.ts`), `TRAIL_GAUNTLET` in `catalog.ts`, its runner and still, its icon, its pop-up (`popups/dec5.ts`), `minigames/trailGauntlet/`, `ui/minigames/trailGauntlet/`, `public/assets/minigames/trail-gauntlet/`, `BALANCE.minigames.trailGauntlet`, and the tests that name it (`challenges.test.ts`'s Dec 5 list, `cards48.test.ts`, `minigames.test.ts`).
- **The Gallery** and **Custom's Minigames tab** (56 §6) list the Gallery's challenge tiles, so it leaves both by itself.
- **Saves:** see 12.

---

## 12. Saving

- **A hike in progress** with Trail Gauntlet revealed on a tile, or open: `challengeReset` in `save.ts` already drops cards that no longer exist (the tile draws again on landing), but it only runs in migration 22. Add a migration (the next `SAVE_VERSION`, after any 56 adds) that runs it again.
- **Custom presets** (56 §7) naming `trailGauntlet` among the minigames off: the name is dropped when the preset loads.
- **Past Hikes** that met Trail Gauntlet keep its name in their log (words only).
- Nothing else here is saved: the games start fresh each time.

---

## 13. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Numbers |
|---|---|
| Station steps | a step a cell; full at [3] cells, nothing at [16]; pan ÷ [10] × [0.8]; another area × [0.35], rate [0.85]; `foot.pawHard` at rate [0.7], volume [1.4] |
| Station, low tiers | Tier I walk [1.9], charge [3.8], sight [7]; Tier II sight [8] |
| Station art | [65%] torn; decals [7.5%] (torn), [4%] (dusty); grime [13%], dust [26%]; searched [0.55] opacity |
| Rope Swing | grab within [8] of the rope; slide [150] a second; knot reach 13; red [0.35], [0.45], [0.55] (III–V); slip [0.3] s |
| Berry Patch | your share [0.6]–[0.95]; clock [45, 45, 50, 50, 55] s a hiker; [2] spare for the black bear; grass [0.5] s; berry radius [2.1] |
| Corral | [2] s grace; a fox within [6] cells moves the start |
| Rafting | steer [110], accel [420], drag [5], current [8]; pace [90–130]; course [2200–3600]; things [1.4–2.6] per 100; logs [40–52] long, [15–35] a second; branches [35–55%]; whirlpools pull [170] within [2.2]× r, middle [0.4]× r; chute gaps [40], [2] (one at V), [140] clear above; ways [44] wide; rapids steer [−30%] |
| Snagged Pack | spots [2], colored [2], MAX [1], MIN [1]; clocks [40, 50, 60, 70, 80] s |
| Birdsong | decoys [0, 0, 1, 2, 2]; notes about [0.24] s |

---

## 14. Tests

- **Station:**
  - a bear [2] cells away is heard at full; [16] away, silent; behind a wall but [20] cells round, silent;
  - a bear to the right pans right;
  - step times follow the bear's pace (walking vs charging);
  - Tier I's bear walks [1.9] and sees [7].
- **Station art:**
  - the bake is the same for the same plan (two bakes, same pixels);
  - no decal on a furniture cell, a doorway or the start;
  - every furniture kind has a sprite and a `.torn` one; Bountiful never uses `.torn`.
- **Rope Swing:**
  - at Tier I, hands passing [6] from a rope's middle grab it, and the hiker reaches the knot after the slide;
  - at Tier III, a grab at `t` 0.2 slips and the hiker falls (`fell`); at `t` 0.6, slides;
  - a red-top grab can't then grab another rope on the way down.
- **Berry Patch:**
  - the berries split evenly (±1) between hikers;
  - a hiker walks over another's berry and it stays;
  - a hiker reaching their goal passes and the next starts with the bears in the den;
  - the black bear never eats a berry that would leave its hiker short of goal + 2 (1000 seeded runs);
  - a hidden hiker isn't caught by a bear walking through their tile;
  - the clock runs out: the playing and waiting hikers fail, the passed ones pass;
  - the clock is [45] × hikers at Tier I.
- **Corral:** after a fox catch, the foxes are at their starts and don't move for [2] s; the next hiker isn't caught in that time (100 seeds).
- **Floor Is Lava:** after a pass the ledges differ; after a fail they're the same.
- **The dives:** each turn's birds differ from the last turn's (same seed), and every turn still leaves a way down.
- **Rafting:**
  - holding right moves the raft right and stops at the bank;
  - every row leaves a [44]-wide way (1000 seeded courses, each tier);
  - a whirlpool's middle costs a life and the raft comes out;
  - the bot finishes Tier III with a life left in most seeded runs ([80%]).
- **Snagged Pack:**
  - every board's answer meets all its rules (1000 seeds, each tier);
  - a MAX rope stops growing at its number;
  - a joined MIN rope that's too short doesn't count;
  - Tier V isn't done with an empty cell;
  - SORTED's pair meets its rules.
- **Birdsong:**
  - a listen phase plays exactly the song's notes (twice with the notebook), none after;
  - `hookSound('note', 8)` is `mg.note8`;
  - Tier III songs have 1 decoy, Tier V's sound like notes, none before the first note or after the last.
- **Trail Gauntlet:** no card, catalog entry or Gallery tile names it; a save with it on a tile loads without it.

---

## 15. Not in this update

- A real bear step sound, and Rafting's new sounds (stand-ins for now; on the sound list).
- New Prepare cards for these games.
- Other games' balance (Wyatt plays them in the cleanup phase).

---

## 16. Decisions (Claude's, for Wyatt to check)

- **Station:** the steps' distances and pan; muffled bears in other areas; the paw marks when sound is off; the easier bear at Tiers I–II.
- **Station art:** the sprites themselves, the torn share and how much lies about; Bountiful dusty rather than torn.
- **Rope Swing:** the slide's speed, and that letting go does nothing while sliding; the red shares.
- **Berry Patch:** a hiker picks only their own color; the go ends on reaching the goal; time-out fails the playing and waiting hikers; the clock lengths; [2] spare berries; grass in [0.5] s.
- **Corral:** the elk stays where it is; the [2] s grace; the start spot moving away from a fox.
- **The dives:** branches and the target stay the same; only the birds change.
- **Rafting:** obstacles by tier (logs I, branches II, whirlpools III, chutes IV); all the speeds; a branch hit costs a life.
- **Snagged Pack:** which rules at which tier and how many; the clocks; Tier V without marked spots (filling every cell covers them).
- **Birdsong:** one whistle pitched to eight notes (rather than eight different birds), the pentatonic ladder, the decoys' counts and where they go.
