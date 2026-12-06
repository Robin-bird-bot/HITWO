# 50. The Minigame Gallery as its own mode, fixes, balance, a new Cocoa Counter, and new looks for ten games

Wyatt's changes of December 6, after testing the tutorial update. The words are in `50-game-text.md` (the Game Text doc's **New: Dec 6** tab). Numbers in [brackets] are first guesses for `balance.ts`, marked `TODO(wyatt)`. **The tutorial's polish is on hold** until everything else is finished (Wyatt).

What's in it:

1. The Minigame Gallery as its own mode.
2. The hiker strip: the current hiker first.
3. Fixes: Memory Puzzle stuck from Tier II, station crafting cut off, Bountiful Ranger Station.
4. Balance: Memory Puzzle, Ember Watch, Honey Beekout, Cairn Stacker, Bountiful Ranger Station, Floor Is Lava's ledges.
5. The Ranger Station workbench: Tier I, and 2 more flips.
6. Cocoa Counter, rebuilt.
7. Campfire Sing-Along: an instrument for each hiker.
8. Coastal Cliff's new controls.
9. Dodge's lava floor.
10. New looks for ten games.
11. Art: 15 posters and 2 portraits.
12. Numbers. 13. Tests. 14. Decisions.

---

## 1. The Minigame Gallery as its own mode

Like Mario Party's minigame mode.

### 1.1 The flow

1. **Gallery → Minigames** (the chooser, `GalleryChooser.tsx`) plays a **screen transition** (the menu's wipe, or the TrailMate powering on) and leaves the main menu. **The menu's background stops** (the scrolling map, hikers, wildlife and its music) while you're in the mode, to save power.
2. **A hiker select for the Gallery:** pick 1 to 4 hikers from those **unlocked** on this pass (or everyone in dev mode). Use Hiker Select's list and spots, without slots, packing, Team Builder or keys; **PLAY** goes on. The picks are remembered for next time on this pass.
3. **The minigames window:** full screen, the same grid, chips and tier mode as today, **with no Art or Patches tabs**: it's its own thing. **BACK** returns to the hiker pick; **EXIT** (or Esc on the grid) goes back to the menu with the transition.
4. Games are played with the picked hikers (their packs are the testing tab's made-up packs, as now).

### 1.2 One tile per variation (Wyatt)

The grid has **a tile for every card, and for every version of a card that plays differently**, named like the card or version, with its poster:

- **Dodge's cards** are each their own tile: Bee Attack!, Squirrel Attack!, Ant Attack!, Bobcat Attack!, Bear Attack!, Sword Bear Attack!, Gun Bear Attack!, Snow Leopard Attack!, Abominable Snowgirl Attack!, Stampede!, and Eagle Attack!'s three (Eagle Attack!, Toupee Eagle Attack!, God Fearin' Freeagle Attack!).
- **Crossing** → Traffic Crossing, River Crossing, Critter Crossing.
- **Stay on the Trail** → Forest Trail, Riverbank Trail, Switchbacks Trail, Ridgeline Trail.
- **Trail Blocked!** → one tile for each block (Chop Tree, Mine Rockslide, River Flood, Clearing Animals), under the card's poster.
- **Everything else:** one tile per card (opportunities included). A game no card uses keeps one tile under its game name.

Each tile sets that game's settings for its variation (Dodge's animal, Crossing's version, and so on).

More about the tiles:
- **Sort chips** (by type) stay. Add **small section headers** for the big families (Dodge, Crossing, Trails), so the grid stays easy to scan.
- **Unlocking:** a tile is open once its card (or version) has been **seen** on this pass (`record.seenCards`, the Art wall's keys). For passes from before `seenCards`, a game already in `metGames` opens all of its tiles. Dev mode opens everything.
- **Stills and hover previews** as now, per tile.

### 1.3 The game's page

- **Its poster** shows on the page beside the preview (the version's poster when it has one). No poster yet: the card's old art, else the placeholder.
- **MORE SETTINGS for everyone**, not just dev mode, so players can practice the variations. Developer-only switches (hitboxes, the debug "ideas") stay in dev mode.
- **The TrailMate STOP** (spec 49, section 2) stays.

---

## 2. The hiker strip: the current hiker first

Some games' strips clip with 4 hikers when each has long bars (Incoming Bike!).

- **In every game,** the strip shows **the current hiker leftmost**, then the hikers after them, in turn order. It rotates when the turn passes.
- **When the strip would clip,** it shows only 3 hikers (the current one and the next two). Use a per-game flag (`stripMax: 3`).
  - Set it on Incoming Bike!.
  - Check every game with 4 hikers, and set it wherever the strip clips.

---

## 3. Fixes

### 3.1 Memory Puzzle (Snack Match) is stuck from Tier II

- **What happens:** from Tier II, no card can be flipped.
- **The cause:**
  - The swaps' timer in `MemoryPuzzle.tsx` depends on the whole `game`, and the clock ticks `game` every frame during the swaps.
  - So the 80 ms timer is cleared and restarted every frame, and `nextSwap` never runs.
  - The phase stays `swaps`, and `flip` only works in `play`.
  - Tier I has no swaps, so it works.
- **Fix:**
  - Key the swaps' timer on `game.phase`, `game.swapsLeft` and `sliding`, not on `game`.
  - Run `nextSwap` on the latest state (inside `setGame`).
- **Also:** pause the clock while cards swap (`clockRuns` without `swaps`): you can't flip then, so it shouldn't cost time.
- **Test:** at Tier II and up, play reaches the `play` phase and cards flip.

### 3.2 Crafting at a Ranger Station is cut off

The 3×3 deal is cut off at the station's workbench. **Open it as its own window, centered on the screen**, over the station, with the same parts and CONTINUE. Crafting on the trail can use the same window.

### 3.3 Bountiful Ranger Station

- **Its rangers' flashlights shine through walls.** Block them with walls the way the player's light is blocked (the same visibility cut).
- **Its rewards are too big:** section 4.

---

## 4. Balance

| Game | Now | New |
| --- | --- | --- |
| **Memory Puzzle** (Snack Match) preview | 1 s at every tier | **[5 / 4 / 3 / 2 / 1] s** at Tiers I–V (Wyatt: about 5 at I, about 1 at V) |
| **Ember Watch** | falls 26–40, splash radius 16 | **Harder** (it's a Lava Lands game). Embers fall **[36 / 40 / 44 / 48 / 54]**. The splash starts at radius **[8]**. **Prepare can buy a bigger splash**: a Prepare card that spends 1 Grass, 1 Oil or 1 Flint, each **+[3] radius**, up to **[16]** (Wyatt). |
| **Honey Beekout** | clock 60 s | **[110] s** (Wyatt: "nearly double"); jars still add 5 s |
| **Bountiful Ranger Station** | finds 10–15 a hiker | **[5 / 6 / 7 / 8 / 8]**, footlockers as now |
| **Floor Is Lava** | crumbled ledges stay gone | **A crumbled ledge comes back after [4] s**, fading in, so falling below them can't leave you stuck (Wyatt). It waits until no hiker is in its spot. |

### Cairn Stacker's prizes (Wyatt)

- **Every checkpoint gives more for a wider row:** each stone still in your row at rows 4, 8 and 12 adds **+[1]** to that prize's amount.
- **The Big prize is much bigger:** an **item of the challenge's tier**, plus the big pot. Its Quality rises with the stones left: **[2 + stones], at most 5**.
- The top's extra item chance (`topItem`) stays.

---

## 5. The Ranger Station workbench

- **Tier I can be crafted at the station too.** The tier choice there runs from I up to the workbench's tier, where today it offers only the raised tier.
- **The workbench gives 2 more flips** in the 3×3 deal (`station.workbenchFlips: [2]`), on top of every other bonus, up to the 9 cards.

---

## 6. Cocoa Counter, rebuilt

A movement game. Mock-ups:
- `mockups/cocoa-counter/four-pots-tier-4.png` (the design);
- `serving.png` and `brewing-tier-4.png` (the earlier look, for the room and patrons).

### 6.1 The room

- **Counters** run left to right, and patrons come in from the **door on the left**.
- **The aisle** runs down the right side, past the counters' ends. The hiker walks **up and down** it (↑ ↓ or W S): no more jumping between counters.
- **Pots:** one per kind of cocoa, **2 at the top of the aisle and 2 at the bottom** (Wyatt). Kind 1 is top left, kind 2 bottom left, kind 3 top right, kind 4 bottom right, so even with 2 kinds you walk between them.
- **Counters by tier:** **[3 / 3 / 4 / 4 / 5]** at Tiers I–V.

### 6.2 Cocoa

- **Up to 4 kinds**, each with its own symbol (shapes, so they read in the greens): **Classic** (round), **Marshmallow** (square), **Mint** (leaf), **Peppermint** (star).
- **Kinds by tier:** **[2 / 2 / 3 / 4 / 4]**.
- **A pot brews on its own:** 1 mug every **[3] s**, up to **[6]**. It shows its fill as pips up its side.
- **Standing at a pot and holding the button** brews faster: 1 mug every **[1] s**, with a brew bar and more steam.
- **A press at a pot that has cocoa takes 1 mug** of that kind onto your tray, so you can mix and match. Keep holding to brew faster.
- **The tray holds [4] mugs**, shown in the order you picked them up.

### 6.3 Serving

- **At a counter's end, the button slides the leftmost mug on your tray** down that counter. The order you picked them up in is the order they go (Wyatt).
- **The mug slides left** at [110] px/s.
- **The first patron it reaches who wants that kind takes it.** Others let it pass.
- **A mug nobody takes falls off at the door end:** a **miss**.
- **Patrons walk toward the aisle.** One who reaches the end still cold is a **miss**.
- **3 misses end the shift.** Served counts give the prizes, as now (4, 8, 12).

### 6.4 Patrons' wishes

Each patron shows a bubble:
- **one kind**;
- **either of two** (A / B);
- **any** (?);
- **several** (A + B: they wait for every mug, then leave).

| Tier | Wishes | Walk speed |
| --- | --- | --- |
| I | one, any | [6] px/s |
| II | + either of two | [7] |
| III | + several (2 mugs) | [8] |
| IV | as III | [9] |
| V | several can be 3 mugs | [10] |

Served patrons warm up (steam, a heart) and walk back out. How often patrons arrive goes up by tier, as today.

### 6.5 Controls

- **↑ ↓ / W S:** walk.
- **Space / Enter**, or click:
  - at a pot: take a mug, or hold to brew faster;
  - at a counter's end: slide the next mug.
- **Touch:** drag to walk, tap to act.
- **The hint:** in `50-game-text.md`.

### 6.6 Bots and tests

- The bot walks to the pot with the next wanted kind, takes mugs and serves the counter with the closest wish.
- Tests:
  - pots fill on their own, and faster when held;
  - taking a mug;
  - tray order;
  - the first matching patron takes it;
  - a mug no one wants is a miss;
  - several-mug wishes;
  - kinds and counters by tier;
  - 3 misses end it.

---

## 7. Campfire Sing-Along: an instrument for each hiker

- **Five instruments:**
  - the current GPS beeps (`mg.note1–6`, kept, as Wyatt asked);
  - acoustic guitar;
  - sansula;
  - keys;
  - clean electric guitar.

  The last four are Wyatt's notes. Each one is cropped, tuned to 6 notes of D major pentatonic (checked within a few cents), leveled to match, and 1.6 s long with a fade.
- **Their files:**
  - `art/audio/sfx/mg-sing-<instrument>1.ogg` to `6`, with `.mp3`s;
  - `<instrument>` is `guitar`, `sansula`, `keys` or `electric`;
  - the notes per file are in `art/audio/sing-along-notes.json`.
- **Manifest:** add `mg.sing.<instrument>1`–`6`, bus `minigame`.
- **Each hiker in the order plays a different instrument**, picked at random from the five for each game (seeded) [Claude's call: all five get used, and it sounds different each time].
- **The note a hit plays** keeps today's rule: lane × 2 + (hits mod 2) + 1, with the hiker's instrument.
- **The strip** can say what each hiker plays (ON GUITAR).
- **A listen:** `mockups/sing-along/instruments-preview.mp3` has the current beeps, then each instrument up the scale and a short tune.
- **The script that made the notes:** `mockups/tools/audio/make_notes.py`.

---

## 8. Coastal Cliff's new controls (Wyatt)

- **Build speed by alternating:** A and D, or ← and →, one after the other.
  - Each press of the other key adds speed [+8%].
  - **Pressing the same key twice in a row slows you** [−15%].
  - Speed also falls slowly on its own [−20% a second].
- **Jump** with **W, Space, a click or ↑**.
- **The speed gauge** shows your speed; later still jumps farther, and the rock still trips you.
- **Touch:** two run buttons (left, right) to tap in turn, and a jump button.
- **The bot** alternates at a steady pace.
- **The pop-up's controls** and the hint (`50-game-text.md`) change to match.

---

## 9. Dodge's lava floor

- **Dodge's hot floor** (`floor: 'hot'`) becomes **pixel-art magma**, like Wyatt's picture: dark rocks, red rims, orange cracks and yellow hot spots.
- **A tileable 32 × 32 tile** is made by `magma_tile()` in `mockups/tools/games.py` (Wyatt's colors `#620E26`, `#B22D24`, `#ED7423`, `#F9C344`). Render it to a PNG, or port the function.
- **Motion:** let it drift and glow slowly, with Reduced Motion still.
- **Floor Is Lava's** rising lava uses the same tile.
- **An exception to the greens-only rule** (like the jumpscare's red claws): lava keeps its own colors.

---

## 10. New looks for ten games

**Mock-ups** in the real TrailMate frame are in `mockups/<game>/`:

| Game | Mock-ups | What changes |
| --- | --- | --- |
| **Hiker Dice** | `hiker-dice/rolling.png`, `wipe-out.png` | The face row with pixel icons and labels (lit face, red BUST, purple WIPE OUT); LUCKIER–RISKIER strip; a 3D die on a picnic table with the hiker who threw it; the roll panel (ROLL n, pips toward the next red); the hiker's pot tray with a ×2 NEXT badge; RISK n/6 on the meter; the wipe-out's purple shockwave and flying prizes |
| **Raccoon Cards** | `raccoon-cards/guessing.png`, `wrong.png` | A pixel Rocco as a dealer (visor, bow tie, speech bubble, laughing when you're wrong); real pixel cards and a paw-print deck; the pot ladder (pouch, sack, chest, two chests) with an arrow; THIS TURN's cards with the arrows picked; buttons with their keys; **an "In the deck" panel**: three pips for each number still in the deck |
| **Cocoa Counter** | `cocoa-counter/` | Section 6: a ski-lodge cocoa bar, patrons behind the counters, the aisle and its four pots, wish bubbles, the tray and misses panels |
| **Floor Is Lava** | `floor-is-lava/climbing.png` | A rock shaft, rock ledges, the rim and sky, Wyatt's magma rising, sparks |
| **Rope Swing** | `rope-swing/swinging.png` | A leafy branch, braided ropes with knots, layered cliffs, a river gorge |
| **Corral** | `corral/roping.png` | A fenced meadow in the pines, a proper elk and fox, trampled grass for the roped-off part |
| **Trail Gauntlet** | `trail-gauntlet/jump.png` | A forest trail; a ribbon banner with the big word and its timer; a rolling log; the games' row |
| **Hailstorm** | `hailstorm/throwing.png` | Storm clouds, snowy pines, ice hail in three sizes with streaks, the aim line and crosshair |
| **Coastal Cliff** | `coastal-cliff/running.png` | An Oregon coast: sea stacks, waves, gulls, layered cliffs with the gap, the rock, the jump key's ring, the speed gauge |
| **Incoming Bike!** | `incoming-bike/dodging.png` | A forest trail toward a far point, pines growing as they near, bikers riding at you with the key bubble and ring above them, dust, pixel hearts |

**How to build them:**
- **Where the pictures come from:** the mock-ups are drawn pixel by pixel at the scene's 320 × 240 by the Python in `mockups/tools/` (`px.py` is the drawing helper; `rc.py`, `hd.py`, `cc.py`, `cc2.py`, `games.py` and `cliffbike.py` are the scenes). The PNGs there are each scene's art layer without its text.
- **Backgrounds:** reuse that drawing code, either to render backgrounds as PNG layers or to port the shapes. Put them in `public/assets/minigames/<game>/`, `image-rendering: pixelated`.
- **Moving pieces** (patrons, mugs, the die, hail, bikers, Rocco) become small sprites.
- **Text stays SVG text,** as in every game now.
- **The rules stay:** the GPS greens; hikers in their colors; red for mistakes and hits; purple only for Hiker Dice's wipe-out face; lava in its colors.
- **Raccoon Cards' "In the deck" panel** is new play help: it shows the numbers left. Keep it at every tier for now [Claude's call; Wyatt can limit it to low tiers or make it a Prepare].
- **Hiker Dice:** match the mock-up's look on top of the current logic.

---

## 11. Art

| In the package | Goes to | What |
| --- | --- | --- |
| `art/posters/*.webp` (15) | `public/assets/posters/` | Sleeping Bear, Fly Swatter, Fly Block, Squirrel Theft, Raccoon Shuffle, Firefly Catch, Incoming Bike!, Snake Slots, Citro Tub, Secret Tunnel, Airlift, Nap Time, Mysterious Berries, Mysterious Pill, **Hiker Dice** (named by card id; add them to `content/posters.ts`) |
| `art/portraits/ben.png`, `mindy.png` | `public/assets/portraits/` | Wyatt's photos, cropped to 750 × 620 like the others; add `portraits-add.json`'s two entries (faceY 0.34 and 0.35) to `portraits.json`, and point Ben's and Mindy's roster entries at them |
| `art/audio/sfx/mg-sing-*` (24 × ogg and mp3) | `public/assets/audio/sfx/` | Section 7 |

---

## 12. Numbers (`balance.ts`, `TODO(wyatt)`)

| Block | Numbers |
| --- | --- |
| `memory.tiers[t].previewSec` | 5, 4, 3, 2, 1 |
| `emberWatch` | fall [36, 40, 44, 48, 54]; `splashR` [8]; Prepare `splashPerItem` [3], `splashMax` [16] |
| `beekout.clockSec` | [110] |
| `abandonedStation.tiers[t].finds` | [5, 6, 7, 8, 8] |
| `floorIsLava.crumbleBackSec` | [4] |
| `cairnStacker` | `perStone` [1]; Big item Quality `2 + stones`, max 5 |
| `station.workbenchFlips` | [2] |
| `cocoaCounter` | kinds [2, 2, 3, 4, 4]; counters [3, 3, 4, 4, 5]; `potMax` [6]; `brewSec` [3]; `brewHeldSec` [1]; `trayMax` [4]; `mugSpeed` [110]; walk [6, 7, 8, 9, 10]; `walkSpeed` (the hiker) [80]; wishes by tier (section 6.4) |
| `campfireSingAlong.instruments` | beeps, guitar, sansula, keys, electric |
| `coastalCliff` | `alternateGain` [0.08]; `samePenalty` [0.15]; `decayPerSec` [0.2] |
| `minigameStrip.max` | 3 where set |

---

## 13. Tests

- **Gallery mode:**
  - the chooser's Minigames goes through the hiker pick, and only unlocked hikers can be picked;
  - the minigames window has no tabs;
  - tiles per variation, with the right settings and posters;
  - tiles open from `seenCards`, with old passes opened from `metGames`;
  - MORE SETTINGS without dev mode;
  - the menu's background isn't mounted during the mode.
- **The strip:** the current hiker first; it rotates; it caps at 3 where flagged.
- **Fixes:** Memory Puzzle reaches play from Tier II (and the clock waits during swaps); station crafting in its own window; rangers' light blocked by walls.
- **Balance:**
  - every number above;
  - a crumbled ledge returns, but not onto a hiker;
  - Cairn Stacker's prizes grow with stones, and the Big prize's item.
- **Workbench:** Tier I available; +2 flips.
- **Cocoa Counter:** section 6.6.
- **Sing-Along:**
  - each hiker has a different instrument;
  - each hit plays that instrument's note;
  - all 24 new files are in the manifest.
- **Coastal Cliff:** alternating builds speed; the same key twice slows; every jump key works.
- **Dodge:** the hot floor uses the magma.

---

## 14. Decisions

**Wyatt:**
- The Gallery as its own mode: transition, hiker pick, no tabs, the menu's background off.
- MORE SETTINGS for everyone.
- A tile per variation, named like its card.
- Posters on the game pages.
- The strip's current-first order, cut to 3 where it clips.
- The Memory Puzzle preview times.
- The station's 3×3 in its own window; Tier I and 2 more flips at the workbench.
- Bountiful's smaller rewards and its rangers' light blocked by walls.
- Dodge's magma.
- Cocoa Counter as a movement game: 4 kinds and 4 pots (2 at the top of the aisle and 2 at the bottom), pots that brew on their own and faster when held, limited pots and tray, mix and match, mugs in pickup order, the kinds of wishes, more counters and faster patrons.
- Cairn Stacker's bigger Big prize and more for more stones.
- Floor Is Lava's ledges coming back.
- Ember Watch harder, with a bigger splash bought with Grass, Oil or Flint.
- Honey Beekout's timer nearly doubled.
- Sing-Along's instruments, keeping the beeps.
- Coastal Cliff's alternating controls and jump keys.
- New looks for the ten games.
- The posters and portraits.
- The tutorial on hold.

**Claude's calls:**
- Every number in brackets.
- The cocoa kinds' names and symbols, and the pot placement by kind.
- The tier ramps for kinds, counters, wishes and walk speed.
- Random instruments per hiker.
- The tile rules for versions (Trail Blocked's four blocks), section headers and unlocking through `seenCards`.
- Keeping debug switches dev-only.
- The `stripMax` flag.
- Raccoon Cards' "In the deck" panel at every tier.
- The instruments' keys (D major pentatonic) and the name "keys" for Wyatt's "re" note.
