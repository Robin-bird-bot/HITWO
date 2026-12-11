# 59 and 60: game text (Dec 10)

Every word players see from specs 59 and 60. `{Name}` is a hiker's name as written, `{NAME}` in capitals. Small pixel labels are in capitals as shown. Words in a code block are exact.

---

## Part A: Spec 59

### Injury flash (59 §1)

A small strip: the cause's icon, the name line, and one small line under it.

| Where | Words |
| --- | --- |
| Name line | `{Name} is hurt` |
| Under it, a card | `{CARD NAME} · 2 OF 3`: `FALLING ROCKS · 2 OF 3` |
| Under it, a night event | `{EVENT} · 2 OF 3`: `THE BEARS · 2 OF 3` |
| Under it, a stat | `APPETITE HIT 0 · 2 OF 3` · `ENERGY HIT 0 · 2 OF 3` |
| Under it, a condition | `FROSTBITE · 2 OF 3` |
| Under it, their choice | `THEIR CHOICE · 2 OF 3` |
| Passing out, name line | `{Name} passed out` |
| Passing out, under it | `{CAUSE} · LEFT BEHIND IN 2 NIGHTS` (one night: `IN 1 NIGHT`) |
| Black Diamond, a slot | under it: `{CAUSE} · PARTY 2 OF 3` |
| Black Diamond, knocked out | `{Name} is knocked out` · `THE PARTY'S INJURIES ARE FULL` |
| Setting (Look) | `Injury flash` · line: `A red flash and a strip when a hiker is hurt.` |

### Party injuries (59 §3)

| Where | Words |
| --- | --- |
| The plate | `PARTY` / `INJURIES` |
| A slot filling | `{NAME} HURT · 2 SLOTS LEFT` · `{NAME} HURT · 1 SLOT LEFT` · `{NAME} HURT · NO SLOTS LEFT` |
| Healing (with the area banner) | `+1` on the slot, and the banner's second line: `The party heals: an injury slot is back.` |
| Hover or long-press | The party can take 3 injuries. After that, an injured hiker is knocked out. Each new area heals one. |
| Trail log, filling | `{Name} was hurt: a party injury (2 of 3).` |
| Trail log, healing | `A new area: the party heals an injury (1 of 3).` |
| How Hard? (Black Diamond's lines) | `The party shares 3 injuries. When they're full, an injury knocks a hiker out.` |

### Count-in (59 §4)

```
3   2   1   GO!
{NAME} GOES FIRST
EVERYONE AT ONCE
```

### Fallen Branch (59 §6)

**How to play:**
> Saw through everyone's logs before the clock runs out. Keep a steady rhythm: each hiker passes if their log is cut in time.

**Rule lines:**
- `Each hiker has their own log. Cut one, and the next rolls in.`
- `One clock for the whole party.`
- `In the green, each stroke cuts. Too slow or too fast cuts nothing.`
- `Way too fast, off the end of the bar, and the saw binds.`
- `Knots slow the right tempo.` (from Tier II)
- `The right tempo drifts.` (from Tier III)

**Controls:**
- Computer: `SAW: [A] [D] / [←] [→]`.
- Phone: `SAW: Swipe back and forth / ◀ SAW and SAW ▶`.

**Hint:**
- Computer: `ALTERNATE A AND D IN TIME. ONE CLOCK: CUT EVERYONE'S LOG.`
- Phone: `SWIPE BACK AND FORTH IN TIME. CUT EVERYONE'S LOG.`

**On the screen:** `{NAME}'S LOG` · `NEXT: {NAME}` · `TEMPO` · `TOO SLOW` · `TOO FAST` · `BINDS` · the time bar `TIME 14S`.

**Hiker bar:** `CUT` · `SAWING 54%` · `NEXT` · (out of time) `NOT CUT`.

### Packing (59 §8, §9)

| Where | Words |
| --- | --- |
| Plate, a hiker picked first | `PICK AN ITEM FOR {NAME}` |
| A hiker with no room | `{NAME}'S BAG IS FULL` |
| Resource step plate | `TAP A SCREEN TO TAKE IT FOR {NAME}` (cabinet: `TAP A REEL TO TAKE IT FOR {NAME}`) |

**TrailMate help, items:**
> **Press SCAN** (or pull the antenna) to spin. **Drag an item onto a hiker**, click it and then the hiker, or click a hiker and then the item, to pack it: its screen goes offline until the next scan. A rescan spins **every screen still on**, so anything you leave is gone. Each rescan uses a battery cell. There are always at least as many screens on as items still to pack.

**TrailMate help, resources:** the line about dragging becomes `Click a bundle to take it for the hiker whose turn it is.`

The cabinet's help matches, with “the hiking pole” and “reels”.

### Shop (59 §10)

Buy buttons show only the price: the currency's icon and the number (`◉ 30`). `NEED 12 MORE` is gone.

### Repeats (59 §11)

| Where | Words |
| --- | --- |
| A repeat as it turns | `REPEAT 2 OF 3 · +5` (with the icon) |
| Under it | `CASH IN: 20` (with icons; keys and prismatic caps as they come) |
| The pack's button, a repeat picked | `CASH IN ▶` |
| Line while choosing | `TURN THEM OVER · REPEATS PAY A LITTLE AS THEY TURN · THEN CHOOSE 1: A NEW HIKER, OR CASH IN A REPEAT` |
| A pack of only repeats | title `All Repeats` · line `PICK 1 REPEAT TO CASH IN` |
| Foot | `REPEATS PAY A LITTLE AS THEY TURN, OR CASH ONE IN FOR MORE · EACH HIKER CAN REPEAT 3 TIMES` |
| Hover or long-press on CASH IN | Take this repeat's full pay instead of a new hiker. It counts toward their Prismatic card either way. |
| Mini Pack, a repeat | `REPEAT 2 OF 3 · CASHED IN +20` (it takes both, so it cashes in both) |

### Nightmare card (59 §12)

| Where | Words |
| --- | --- |
| Locked | `REACH THE EMBERS WITH {NAME}` |
| Earned at The Embers | price `20`, and under it `REACH THE BLAZE: 10 · SUMMIT: FREE` |
| Earned at The Blaze | price `10`, and under it `SUMMIT WITH {NAME}: FREE` |
| Given | `FREE: {NAME} SUMMITED BLACK DIAMOND` |

### Flags (59 §13)

| Flag | How it's earned (lock line) |
| --- | --- |
| Black Diamond | `A hiker reaches The Embers on Black Diamond.` |
| Double Black Diamond | `A hiker reaches The Blaze on Black Diamond.` |
| Nightmare Conqueror | `Summit Black Diamond.` |

### Colors (59 §14)

`Cherry`, `Cobalt`, `Kelly Green`, `Hot Pink`, `Tangerine`, `Sunflower`, `Violet`, `Aqua`; `Rain`, `Heat Wave`, `Snow`, `Wind`.

### Item numbers (59 §16)

Hover or long-press on a colored number:
- `+1 from Meatball Soup`
- `−1 from a challenge`
- `−2 from Food Poisoning`
- `+1 from {trait or step name}`

### Black Diamond's Appetite (59 §18)

- **How Hard?:** `Hikers lose 1 Appetite every day` (from `howHard.ts`'s per-phase line).
- **Custom dial:** the name `Appetite lost` and the line `Appetite every hiker loses at the end of each phase, or once a day.` Its values: `None`, `1 a day`, `1 a phase`, `2 a phase`.

### XP for removed challenges (59 §20)

**Trail log:**
- Fire Flower: `{Name} burned away the challenge: everyone gains 4 XP.`
- SKIP IT: `Skipped it: everyone gains 4 XP.`
- Minigame Master: `Minigame Master: everyone gains 4 XP.`

---

## Part B: Spec 60

### The pick (60 §1)

```
BEFORE WE START
How are you playing?
Computer        MOUSE AND KEYBOARD
Phone           TOUCH, HELD SIDEWAYS
LAST TIME
YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS
```

### Settings → Controls (60 §2)

| Setting | Choices | Line |
| --- | --- | --- |
| `Playing on` | `Computer` · `Phone` | `Phone: touch controls, held sideways.` |
| `Joysticks` | `Fixed` · `Float` | `Fixed: always in the corners. Float: where your thumb lands.` |
| `Stick size` | `Normal` · `Big` | — |

### Turn sideways (60 §3)

```
Turn your phone
sideways
HIKE IN THE WOODS PLAYS HELD SIDEWAYS
```

### The Safari tip (60 §4)

> **Play full screen:** tap Share, then **Add to Home Screen**. Open the game from there.
> A Home Screen game keeps its own saves: use your save code to bring your pass over.

Buttons: `GOT IT` · `DON'T SHOW AGAIN`.

### Controls words (60 §6)

- **Stick labels:** `WALK` · `ALL THE WAY: RUN` · `LOOK` · `MOVE` · `RUN` · `STEER` · `RAKE` · `LIGHT` · `MOVE THE JAR`.
- **Buttons:** `JUMP` · `SEARCH` / `HIDE` / `GET OUT` / `OPEN` · `HONEY` · `MUG` · `CATCH` · `LAUNCH` · `HOLD` · `SNEAK` · `TAP` · `DROP` · `TURN` · `REAL` · `FAKE` · `◀ PADDLE` · `PADDLE ▶` · `◀ RUN` · `RUN ▶` · `◀ TURN` · `TURN ▶` · `◀ SAW` · `SAW ▶` · `◀` · `▶`.
- **Toggles:** `A TAP WILL` over `MOW` / `BAG IT`, `STEP` / `FLAG`, or `TURN` / `TURN BACK`.

### The pop-up's switch (60 §7)

**Flashlights, `LIGHT`:**

| Choice | Line |
| --- | --- |
| `FINGER` | `Drag: the light sits just above your finger.` |
| `STICK` | `The right stick moves the light.` |

**Dodge, `MOVE`:**

| Choice | Line |
| --- | --- |
| `STICK` | `The left stick moves your heart.` |
| `DRAG` | `Drag anywhere: your heart moves with your finger.` |

### Phone Controls rows, every game (60 §8)

Each row is `ACTION: how`, in the pop-up's Controls on a phone. The pop-up draws a stick, a button or a finger icon before each.

| Game | Rows |
| --- | --- |
| Dodge | `MOVE: Left stick` (STICK) · `MOVE: Drag anywhere` (DRAG) |
| Crossing | `HOP: Swipe that way` · `HOP FORWARD: Tap` |
| Train! | `RUN: Left stick` · `HOP TRACKS: Push up or down, or swipe` |
| Rafting | `PADDLE: ◀ PADDLE or PADDLE ▶, or tap a side` |
| Trails | `STEER: Left stick` |
| Rock Climb | `STOP THE ARROW: Hold` · `JUMP: Let go` · `GRAB: Tap a hold` |
| Sketchy Bridge | `HOLD: Hold anywhere, or HOLD` |
| Falling Rocks | `WALK, BACK UP: Left stick` |
| Camp Cleanup | `STEER: Swipe` |
| Line-Off | `STEER: Swipe` |
| Rope Swing | `POWER UP: Hold` · `JUMP: Let go` |
| Floor Is Lava | `RUN: Left stick` · `JUMP: JUMP` · `THROW A ROCK: Tap where` |
| Berry Patch | `WALK: Left stick` · `DROP HONEY: HONEY` |
| Hailstorm | `THROW: Tap where` |
| Corral | `WALK: Left stick` |
| Pile Jump | `STEER: Left stick` |
| Leaf Raker | `WALK: Left stick` · `AIM THE RAKE: Right stick, or drag` |
| Honey Beekout | `MOVE: Drag` · `LAUNCH: LAUNCH, or tap` |
| Coastal Cliff | `RUN: ◀ RUN and RUN ▶ in turn` · `JUMP: JUMP` |
| Ember Watch | `THROW WATER: Tap where` |
| Fly Block | `MOVE: Hold ◀ or ▶, or swipe` |
| Fly Swatter | `SWAT: Tap` |
| Incoming Bike! | `HOP ASIDE: Do what the bubble shows: a swipe, a double tap, or swipes in a row` |
| Rock Skipping | `SKIP: Swipe the arrow's way` |
| Size-Match | `GROW: Tap +` · `SHRINK: Tap −` · `LOCK IN: Tap LOCK IN` |
| Sleeping Bear | `SNEAK: Hold` · `FREEZE: Let go` |
| Squirrel Theft | `THROW: Tap` |
| Trail Blazes | `TAP: Tap anywhere` |
| Trail Blocks | `TAP: Tap anywhere` |
| Whaccoon! | `WHACK: Tap` |
| Wrong Turn | `TURN: ◀ TURN or TURN ▶` |
| Fallen Branch | `SAW: Swipe back and forth, or ◀ SAW and SAW ▶ in turn` |
| Leaf Search | `CLEAR: Drag` |
| Spooky Ghost! | `LIGHT: Drag` (FINGER) / `LIGHT: Right stick` (STICK) · `FIND: Tap a mitten in the light` |
| Abandoned Ranger Station | `WALK: Left stick` · `RUN: Left stick all the way` · `LOOK: Right stick` · `SEARCH, HIDE: SEARCH, or tap it` |
| Find the Object | `FIND: Tap` · (dark) `LIGHT: Drag` / `LIGHT: Right stick` |
| Traildle | `SET: Tap ▲ ▼` · `GUESS: Tap GO` |
| Find the Path | `STEP: Tap a tile` |
| Trail Map | `TURN: Tap a tile` · `TURN BACK: Set TURN BACK, then tap` |
| Picture Puzzle | `MOVE: Drag a piece` |
| Cracked Pots | `MOVE: Drag a shard` |
| Minefield | `MOW: Tap` · `BAG IT: Set BAG IT, then tap` |
| Thin Ice | `STEP: Tap next to you` · `PICK: Tap 2 away` · `FLAG: Set FLAG, then tap` |
| Pack It Up | `MOVE: Drag a piece` · `TURN: TURN, or tap a placed piece` |
| Fake Trail Signs | `REAL: REAL` · `FAKE: FAKE` |
| Snagged Pack | `DRAG: Drag` · `CLEAR: Tap a rope` |
| Logjam | `SLIDE A LOG: Drag` |
| Memory Puzzle | `FLIP: Tap a card` |
| Birdsong | `PICK: Tap a color` |
| Crossroads | `WALK: Tap a way` |
| Remember the Path | `STEP: Tap a tile` |
| Safari | (night) `LIGHT: Drag` / `LIGHT: Right stick` · `ANSWER: Tap a sign` |
| Hiker Dice | `ROLL: Tap ROLL` · `STOP: Tap STOP` |
| Raccoon Shuffle | `PICK: Tap a bin` |
| Bountiful Ranger Station | `WALK: Left stick` · `LOOK: Right stick` · `SEARCH: SEARCH, or tap it` |
| Cairn Stacker | `DROP: DROP, or tap` · `TAKE IT: Tap TAKE IT` |
| Campfire Sing-Along | `SING: Tap the lane as the note reaches the fire` |
| Citro Tub | `PICK A BOTTLE: Tap it` · `ANOTHER PICK, DONE: Tap them` |
| Cocoa Counter | `WALK: Left stick` · `MUG: MUG` |
| Firefly Catch | `MOVE THE RING: Left stick` · `CATCH: CATCH` |
| Gone Fishin' | `SLIDE THE HOOK: Drag` · `DROP, REEL: Hold` · `EASE OFF: Let go` |
| Pinecone Plinko | `DROP: Tap where` |
| Raccoon Cards | `HIGHER, LOWER, TAKE THE POT: Tap them` |
| Resource Memory | `FLIP: Tap` · `FLASHLIGHT: Drag` / `Right stick` |
| Rocco's Shell Game | `PICK: Tap a bin` |
| Snake Slots | `SPIN, CASH OUT: Tap them` |

### Phone hints (60 §5: the left strip's words)

Each game's hint line on a phone says the phone's way. These change. The rest keep their words, which name no key.

| Game | Phone hint |
| --- | --- |
| Berry Patch | `STICK WALKS · ANY BERRY COUNTS FOR ITS COLOR · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS` |
| Train! | `STICK RUNS · PUSH UP OR DOWN TO HOP · GRAB THE GLOWING GEAR` |
| Rafting | `TAP A PADDLE · THE RAFT KEEPS DRIFTING` |
| Pile Jump | `STICK STEERS · LAND IN THE PILE` (Cliff Dive: `… LAND IN THE DEEP WATER`) |
| Leaf Raker | `LEFT STICK WALKS · RIGHT STICK POINTS THE RAKE` |
| Floor Is Lava | `STICK RUNS · JUMP · TAP TO THROW A ROCK` |
| Coastal Cliff | `TAP ◀ AND ▶ IN TURN TO RUN · JUMP BEFORE THE EDGE` |
| Rope Swing | `HOLD TO POWER UP · LET GO TO JUMP` |
| Hailstorm | `TAP TO THROW A SNOWBALL THERE` |
| Corral | `STICK WALKS THE FENCE · STEP OFF TO LAY ROPE` |
| Trails | `STICK STEERS · STAY ON THE TRAIL` |
| Abandoned Ranger Station | `FIND 3 KEYS · HIDE IF A BEAR SEES YOU · RUNNING IS LOUD` (as now: it names no key) |
| Bountiful Ranger Station | `LOOK WITH THE RIGHT STICK · SEARCH EVERYTHING BEFORE TIME RUNS OUT` |
| Cocoa Counter | `STICK WALKS · MUG POURS AND SLIDES` |
| Firefly Catch | `STICK MOVES THE RING · CATCH WHEN A FIREFLY'S IN IT` |
| Honey Beekout | `DRAG THE PADDLE · LAUNCH THE BEE` |
| Fly Block | `HOLD ◀ OR ▶ TO MOVE ROUND THE RING` |
| Incoming Bike! | `DO WHAT THE BUBBLE SHOWS BEFORE ITS RING CLOSES` |
| Rock Skipping | `SWIPE THE ARROW'S WAY BEFORE EACH RING CLOSES` |
| Wrong Turn | `TURN WITH ◀ AND ▶` |
| Fallen Branch | `SWIPE BACK AND FORTH IN TIME. CUT EVERYONE'S LOG.` |
| Spooky Ghost! (FINGER) | `THE LIGHT SITS ABOVE YOUR FINGER · KEEP IT OFF THE GHOSTS` |
| Spooky Ghost! (STICK) | `THE RIGHT STICK MOVES THE LIGHT · KEEP IT OFF THE GHOSTS` |
| Minefield | `TAP TO MOW · SET BAG IT TO BAG A PILE` |
| Thin Ice | `TAP NEXT TO YOU TO STEP · SET FLAG TO MARK THIN ICE` |
| Trail Map | `TAP A TILE TO TURN IT · SET TURN BACK TO TURN IT THE OTHER WAY` |
| Pack It Up | `DRAG THE GEAR IN · TAP A PIECE OR TURN TO TURN IT` |

Anything not listed whose hint names a key or the mouse: say the phone's way the same way. Short, capitals, with `·` between parts.

### Incoming Bike! on a phone (60 §8.4)

**How to play (phone):**
> Bikers ride down the trail at you. Before each one's ring closes, do what its bubble shows: a swipe, a double tap, or a few swipes in a row. Get it wrong and you stumble.

**Rule lines:**
- `Two swipes in a row.` (from Tier III)
- `Three swipes in a row.` (from Tier IV)
- `A crossed-out bubble: do nothing.` (Tier V)

### Rock Skipping on a phone (60 §8.5)

**How to play (phone):** “key” becomes “arrow” and “press” becomes “swipe”: `Swipe the arrow's way in each ring before it closes.`

### Trail and menus (60 §10, §12)

| Now | Phone mode |
| --- | --- |
| `Click a glowing tile to walk there. Esc cancels.` | `Tap a glowing tile to walk there. Tap ✕ to cancel.` |
| `Click a tile with a gold ring to move there.` | `Tap a tile with a gold ring to move there.` |
| `Click a tile with a gold ring, then check who comes along.` | `Tap a tile with a gold ring, then check who comes along.` |
| `Click a tile with a gold ring to use the {tool}. Esc to stop.` | `Tap a tile with a gold ring to use the {tool}. Tap ✕ to stop.` |
| `Pick an action, or press 1 to 7.` | `Pick an action.` |
| `Pick several hikers to act one after another (or Shift-click them)` | `Pick several hikers to act one after another` |
| `Just what you need to play. Click a hiker or your bag for details.` | `… Tap a hiker or your bag for details.` |
| `On now. Click to switch it off.` / `Off now. Click to switch it on.` | `Tap` |
| `Hover or tap a stamp to read it.` | `Tap a stamp to read it.` |
| `{Label} Click to lift it up and read it.` / `Click to turn it over.` | `Tap` |
| `Click a hiker to hide or show them.` · `Click a number to see it turn by turn.` | `Tap` |
| `{resource} (click to take it back)` · `… or click resources to fill the bench yourself.` | `tap` |
| `Hidden: click to show it and go there.` · `Click to go there.` · `{Category}: hidden. Click to show it.` | `tap` / `Tap` |
| `Drag to move. Double-click to put it back.` | (not shown: windows don't move) |
| `OR CLICK THE PACK` (pack rip) | `OR TAP THE PACK` |
| `ALL TURNED OVER · CLICK 1 TO KEEP IT` | `ALL TURNED OVER · TAP 1 TO KEEP IT` |
| `Hover one to see what's inside.` (packing) | `Press and hold one to see what's inside.` |
| A `✕ CANCEL` button in a mode | `✕ CANCEL` |
| Settings → Testing (dev) | `Open the debug panel` |
