# 88. Minigames online: five ways, every game (Dec 24)

Every minigame runs on each player's own device, with only results going to the host, so nothing a player controls lags. All 65 games fit one of five ways, and none is left out. The fallback, "one at a time, everyone watching", works for any game, so a game whose online version isn't built yet still plays.

This builds on spec 87 (the online hike and its `mg` message). It comes before spec 89, whose co-op games use these ways.

- **Branches:** two.
  - `online-minigames-1` covers §1, §2's Dodge, §4 and §5.
  - `online-minigames-2` covers the rest of §2, §3 and §6.
- **Numbers** in [brackets] go in `BALANCE.online.minigames`.
- **The words** are in `87-89-game-text.md`, §88.
- **Mock-ups:** none. Each game keeps its own screen. The only new pieces are see-through hikers in player colors (as the Dodge test already draws them) and the corner strip (§4).

## 1. The frame every way shares

- `MinigameInfo` gets `online: 'live' | 'hostWorld' | 'side' | 'watch' | 'puzzle'` (§7 gives every game's). A game without it plays `watch`.
- **Line up, Prepare and the count-in** are party windows (spec 87, §4.7). Each player sets their own hikers' places in Line up. The count-in starts on every device at once, timed by the host (it sends `go` with the moment to start, and each device waits for it).
- **Results:** each device sends its own hikers' results to the host (`mg: result`). The host waits up to [10] s after the game's end for each, then uses the game's bot for any that didn't come. The host applies `resolveMinigame` once, as today.
- **A dropped player:** their hikers are played by the game's bot, which every minigame already has for the pop-up demo.
- **The end screen** is a party window: CONTINUE from everyone.
- **Party bars become one per player** where a game has one (Spooky Ghost!'s sanity, Squirrel Theft's HAPPY bar), so one player can pass while another fails (Wyatt, Dec 11).
- **Aimed attacks** that pick a hiker (Dodge's eagle dive, the gun) pick from the seed, so every device agrees.

## 2. Live, together

Every player's hikers are in the game at once, as in the Dodge test.

- Each device runs its own hikers.
- It sends their positions about [15] times a second (`mg: pos`, as the test's `pos`, with a hiker id).
- It draws the others see-through ([55]% opacity) in their color, smoothed as the test does (`smooth.ts`).
- **The world** (attacks, targets, timers) comes from the seed and the host's start moment, so every device runs the same world.
- **Shared targets** (a whack, a leaf pile, a coin): the device that touched it sends `mg: claim`, and the host gives it to the first claim and tells everyone.
  - Whaccoon! and Leaf Raker have shared targets, so test them over the relay.
  - If a small delay keeps costing whacks, those two move to side by side.
- **Games that swap one hiker in on a clock** today (pass and play's `time` games) become everyone at once. They get bigger with more players (Wyatt, Dec 11: more to do and more to defend).

| Game | Online |
| --- | --- |
| Dodge (every creature and the Woods Monster) | As the test, with attacks. |
| Trail Blocks | One board each, side by side in the same scene, the same pieces from the seed. |
| Whaccoon! | One board, more raccoons with more players. |
| Train! | A train per player on one map. |
| Rafting | Each player paddles a side (Dec 11). With 3 or 4, two paddlers a side. |
| Camp Cleanup, Line-Off | A snake per player, made of that player's hikers, on a board [25]% bigger (Dec 11). |
| Leaf Raker | One yard, more leaves. |
| Crossing | Everyone crosses at once. |
| Fallen Branch | The crosscut saw: two players pull opposite ways in turn (Dec 11). With 3 or 4, two saws. |
| Ember Watch | Everyone defends at once, with more embers and more tents (Dec 11). |
| Campfire Sing-Along | An instrument each. |
| Hailstorm (since `96-online-movement-games.md`, section 2) | One clearing, a hiker from each player, more hail. |

## 3. Live, the host runs the world

The same as live, but the world reacts to the players: a bear wakes, foxes run, a ghost hunts, rangers patrol.

- The host runs that part and sends its state about [15] times a second (`mg: world`).
- The others draw it, smoothed.
- Until a game's host-run version is built, it plays `watch`.

| Game | Online |
| --- | --- |
| Sleeping Bear | Everyone moves at once (Dec 11). The bear wakes for anyone. |
| Berry Patch, Corral, Cocoa Counter | The animals react to every player. |
| Spooky Ghost! | Everyone looks at once, with smaller flashlights. Each player has their own sanity bar, and anyone can find anyone's mittens (Dec 11). |
| Floor Is Lava | The lava spreads for everyone. |
| Bountiful Ranger Station | Everyone searches at once. |
| Abandoned Ranger Station | Dec 11's camera idea, below. |

**The Abandoned Ranger Station** (Wyatt, Dec 11):

- The searcher is in the dark except for a very small circle.
- The other player watches night-vision security cameras, one per room. Now and then a camera goes out, and the camera player holds a button while looking at it to fix it.
- The camera player also has a honey lure to place in a room. It draws the bears there for a while, with a cooldown.
- With 3 or 4 players, two search and the rest watch cameras.

## 4. Side by side

Each player plays their own hikers' turns at the same time on their own device. Turns don't affect each other, so nobody waits.

- **The corner strip:** a small strip in the top corner shows the other players' hikers and how they're doing: their face, a tick or a cross per turn, and their score.
- **Within a player's own hikers**, the order is Line up's, as today.
- **Since `96-online-movement-games.md`, section 1:** Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff and Firefly Catch are all on one map (`online: 'ghost'`), with the other players' hikers faint on it. Everything else in this section still holds for them.
- **The games:**
  - Rock Climb, Rope Swing, Coastal Cliff, Trails, Sketchy Bridge, Falling Rocks, Wrong Turn, Incoming Bike!, Rock Skipping, Size-Match, Fly Block, Trail Blazes, Fly Swatter, Squirrel Theft, Birdsong, Honey Beekout, Pile Dive, Logjam, Snagged Pack, Raccoon Shuffle;
  - every opportunity: Firefly Catch, Resource Memory, Snake Slots, Rocco's Shell Game, Pinecone Plinko, Citro Tub, Cairn Stacker, Raccoon Cards, Hiker Dice.
- **Squirrel Theft's** HAPPY bar becomes one per player.
- **Logjam:** each player solves their own copy of the puzzle.

## 5. One at a time, everyone watching (and the fallback)

Each turn changes the next, so hikers go in order.

- The hiker's owner plays.
- Their device sends the game's state about [10] times a second (`mg: watch`), and the others draw it live.
- Minigame logic is already pure state, so watching only needs each game's state to be sendable. Add a test per game that its state survives `JSON` round trip.

| Game | Why it's in order |
| --- | --- |
| Thin Ice | Later hikers learn from earlier falls. |
| Find the Path | |
| Crossroads | New arrows after each hiker. |

**The fallback:** any game not yet built for its way plays like this. So step 2 of spec 87 is playable with every minigame.

## 6. Shared puzzle

One board on every screen, and anyone can act.

- The host keeps the board. Players send what they do (`mg: act`), and the host sends back the board's changes.
- **Cursors:** each player's cursor or finger shows on the others' screens in their color.
- **Holding:** a piece someone is holding is theirs until they let go.
- **Guesses and picks** are split between players, as Wyatt set out on Dec 11.

| Game | Online |
| --- | --- |
| Traildle | Each player has their own guess box. Every guess answers on both boards, and the guesses are split half and half (Dec 11). With 3 or 4, split evenly; the first players get one extra when it doesn't divide. |
| Fake Trail Signs | Each player gets their own rule that only they can see, and every sign has to follow all of them (Dec 11). |
| Memory Puzzle | Each player gets one pick per try, so a match takes two players (Dec 11). With 3 or 4, the two picks rotate through the players. |
| Find the Object, Leaf Search | Anyone can find. The finder's color shows. |
| Remember the Path, Trail Map | One path. Each player draws their own hikers' turns. |
| Picture Puzzle, Cracked Pots, Pack It Up | Anyone moves pieces; holding locks a piece. |
| Minefield | Turns go round the players. |
| Safari | Questions are split between players. |

## 7. Every game's way

Use the catalog's names. Every game in `catalog.ts` gets `online`. A test checks none is missing.

| Way | Games |
| --- | --- |
| `live` (12) | Dodge, Trail Blocks, Whaccoon!, Train!, Rafting, Camp Cleanup, Line-Off, Leaf Raker, Crossing, Fallen Branch, Ember Watch, Campfire Sing-Along |
| `hostWorld` (8) | Sleeping Bear, Berry Patch, Corral, Cocoa Counter, Spooky Ghost!, Floor Is Lava, Bountiful Ranger Station, Abandoned Ranger Station |
| `side` (30) | the list in §4 |
| `watch` (3) | Thin Ice, Find the Path, Crossroads |
| `puzzle` (12) | Traildle, Fake Trail Signs, Memory Puzzle, Find the Object, Leaf Search, Remember the Path, Trail Map, Picture Puzzle, Cracked Pots, Minefield, Pack It Up, Safari |

The co-op games of spec 89 add their own, listed there.

## 8. The Gallery with friends

- When a Play Together link is up, the Gallery's minigame list gets a `PLAY TOGETHER` toggle.
- With it on, any minigame starts on every linked device in its online way, at the tier picked.
- It's practice: no rewards, as the Gallery today.
- The co-op games of spec 89 show only here and in online hikes. Without a link, they're greyed with `PLAY TOGETHER TO TRY`.

## 9. Tests

- **Coverage:** every catalog game has an `online` way.
- **Live:** two devices on the local link play Dodge, and each sees the other's hiker. A result missing after [10] s comes from the bot.
- **Shared targets:** two claims on one Whaccoon! target, and the first wins.
- **Watching:** every `watch` game's state survives `JSON` round trip.
- **Puzzles:** Traildle splits the guesses 3 and 3 with 2 players, and 2, 2 and 2 with 3.
- **Gallery:** the toggle starts a game on both linked windows.

## 10. Wyatt's check

1. In an online hike or the Gallery with friends, play Dodge together.
2. Play one side-by-side game (Rock Climb) and one puzzle (Traildle).
3. Over the relay, play Whaccoon! and Leaf Raker, and say if a whack ever felt stolen.

## 11. Claude's calls (for Wyatt to check)

- **The sort is a first pass** from the catalog and the specs. Each game gets checked when its online version is built, and moves way if it plays better another way.
- **3 and 4 players** in the Dec 11 versions: two paddlers a side in Rafting, two saws in Fallen Branch, two searchers in the Abandoned station.
- **Watch is the fallback**, so any game can ship online before its own way is built.

## Files in this package for this spec

- `88-minigames-online.md` (this file)
- `87-89-game-text.md` (§88)
