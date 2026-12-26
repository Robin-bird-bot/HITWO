# 94. Practice before a minigame, jigsaw Torn Postcards, and the version on the menu (Dec 25)

Wyatt, Dec 25:

> "A few changes to make it a bit easier for mom:
> - lets add a practice before minutes, where pressing/clicking the preview on the preparation screen lets you practice it, and exit out or restart at any time.
> - for torn postcards, lets make them actual puzzle pieces with actual puzzle tabs and holes so it's a bit easier to tell what fits where. On higher difficulties we can add rotating and bigger puzzles to keep it still sort of difficult.
>
> Let's also add a little widget on the bottom left of the menu screen which shows the currently merged version. Starting with B1 for the first update— for beta 1. Every smaller merge can be 1.x for example— like 1.2 or 1.3. Bigger updates change the first number. And write a small title underneath to explain what that update is, for example the first big next one would be either co-op bots or versus mode"

Three parts, each its own PR:

1. **The version on the menu** (§1): `B1`, then `B1.1`, `B1.2`... one step per merge, counted by the build, with the update's title under it.
2. **Practice** (§2): click the TrailMate's demo in a challenge's pop-up to play the game for practice. Nothing counts. RESTART and EXIT at any time.
3. **Torn Postcards as a jigsaw** (§3): Picture Puzzle's pieces get tabs and holes. From Tier IV, pieces come turned and the puzzles are bigger.

Words are in `94-game-text.md`. Mock-ups are in `docs/mockups/dec25/94-*.png`, with their source in `docs/mockups/dec25/mock94/`.

## 1. The version on the menu

Mock-up: `94-version-menu.png`.

### 1.1 What it shows

- **A small box at the bottom left of the menu,** the same style as the biome tag at the bottom right: 40 px from the left and the bottom, the same dark fill and light edge.
  - **Top:** the version, `B1.4`, in the pixel font at about 26 px, gold (`#E9B44C`).
  - **Under it:** the update's title, `ONLINE CO-OP`, in the tag's small line (11 px, spaced, a little faded).
- **The build line** (`BUILD 2026-12-25 51BAC4A`) stays where it is, under the box.
- **The dev links** (Minigame testing, Test hike) move up above the box, where they're shown at all.
- **Hovering** (or a long press in Phone mode) shows `Beta 1, update 4 · built Dec 25`.
- **In Phone mode** it keeps to the bottom-left corner inside the safe area, as the biome tag does on the right.
- **Play Together's Details panel** shows the version next to the build: `B1.4 · 51bac4a`.

### 1.2 How the number counts

- **`B` is for beta.** `B{major}`, then `B{major}.{minor}`. A minor of 0 isn't shown: the first is `B1`, then `B1.1`, `B1.2`...
- **The major and the title are written by hand** in `src/config/version.ts`:

  ```ts
  /** The version on the menu (94-practice-postcards-and-version.md, section 1). */
  export const VERSION = {
    // On its own line: the build counts merges since this line last changed.
    major: 1,
    title: 'Online co-op',
  } as const;
  ```

  `major` stays on a line of its own, so changing the title doesn't restart the count. A test reads `version.ts` and checks that.

- **The minor counts itself:** it's how many merges `main` has had since the one that last changed `major`. Every merge is one step: a feature, a fix or docs.
- **A big update** (Wyatt says which; the next is co-op bots or versus mode) changes `major` and `title` in its first PR. That merge is `B2`, and the next one is `B2.1`.
- **B1 starts at this package's first merge,** the PR that adds `version.ts` (§4, step 2). Its title is `Online co-op`, the big update just finished.

### 1.3 How the build works it out

In `vite.config.ts`, beside `buildSha()`, `versionMinor()` puts `__VERSION_MINOR__` into the build:

1. Find the main-line commit that last changed `major`: `git log --first-parent --diff-merges=first-parent --no-patch -G "major:" --format=%H -1 -- src/config/version.ts` (`--no-patch` matters: without it, `--diff-merges` prints the diffs too).
2. Count the main-line commits since: `git rev-list --count --first-parent <that commit>..HEAD`. Every commit on `main` is a PR's merge, so that's the merges since.
3. If git isn't there or the commit can't be found, it's `null`, and the box shows `B1` with no minor.

Tried in a throwaway repo with `--no-ff` merges, as the bot merges: the merge that adds `version.ts` counts 0 (`B1`), the next merge 1, a title-only change keeps counting (2), and `major: 2` starts again at 0.

More details:

- **CI** checks out the whole history so it can count: `actions/checkout` with `fetch-depth: 0` in `ci.yml`.
- **On a pull request** CI builds the test merge, so its count is the number the PR will get. That's fine.
- **The pure part** goes in `src/config/version.ts`, with tests: `versionLabel(major, minor)` gives `B1` for a minor of 0 or `null`, and `B1.4` for 4. `versionTip(major, minor, date)` gives the hover line.
- **`CLAUDE.md`** gets a short "Versions" note under "How to work": every merge counts by itself, and a big update changes `major` and `title` in `src/config/version.ts` in its first PR.

## 2. Practice before a minigame

Mock-ups: `94-practice-popup.png` (the pop-up with the demo hovered), `94-practice-playing.png` (a practice on the TrailMate), `94-practice-end.png` (its end).

### 2.1 Starting a practice

- **The demo on the TrailMate in a challenge's pop-up is a button now.** Spec 20 said clicks on it do nothing; this replaces that.
  - Under the demo, on the dark part of its screen, a box says `CLICK TO PRACTICE` (`TAP TO PRACTICE` in Phone mode).
  - Hovering it puts a gold ring round the screen and shows the pointer.
  - It can be reached with Tab, and Enter or Space starts it. Its label is `Practice {game}`.
- **A click turns the TrailMate sideways,** as START does, and the game plays for practice: the same game, Tier and version (night, fog...), the same hikers, and **what's in Prepare right now**, so a card can be tried before paying for it. Nothing is spent.
- **Line up** comes first, as in the real game. RESTART keeps that order and doesn't ask again.
- **The count-in** plays, as in the real game.
- **A different layout every time:** a practice's seed is never the real game's, and never the last practice's (`practiceSeed(runSeed, n)`, pure, with a test). Practicing doesn't show what the real game will deal.
- **Not offered:**
  - while SKIP IT is filled (the demo says SKIPPED);
  - for the Woods Monster's Dodge (no pop-up);
  - in the Gallery and the testing tab, where START is already a free try;
  - on Black Diamond, or once a challenge's practices are used up (§2.4).
  
  It is offered for challenges and opportunities, in Standard, Custom and Daily hikes, in pass and play, and online.

### 2.2 During a practice

- **A strip at the top left of the game's screen** says `PRACTICE · NOTHING COUNTS`.
- **The TrailMate's two side buttons** light up, with labels under them in its yellow lettering:
  - the top one is `RESTART`: the practice starts again from the count-in, with a new layout and the same Line up. With no practices left (§2.4) it's dark and does nothing;
  - the bottom one is `EXIT`: back to the pop-up at once (the TrailMate turns back).
  
  Both work at any time, Line up and count-in included. The Gallery's side buttons stay STOP, as now.
- **In Phone mode** RESTART and EXIT go at the top of the right strip, where the Gallery's STOP goes.
- **No keys** for these: Escape and R are used by some games (Sort Resource, and §3's turning).
- **The game plays as it would** (its music, sounds and bots), except:
  - in **pass and play**, there's no PASS THE DEVICE box: whoever is at the device plays every hiker, in Line up order;
  - **online**, a practice is this device's alone, with no link to the others. In a co-op game this player plays their own first hiker's place, and bots play the rest, as in the testing tab.

### 2.3 A practice's end

- **The game's own end screen,** with a few changes:
  - the title is `PRACTICE PASSED` or `PRACTICE FAILED`, with the passed or failed look;
  - the subtitle is `PRACTICE · NOTHING COUNTS`;
  - each hiker's line is as usual, but there's no line about items used, punishments or rewards;
  - `PRACTICE AGAIN` (a new layout, the same Line up) and `BACK TO PREPARE` take the place of TAP TO CONTINUE. With no practices left, only BACK TO PREPARE shows, with `NO PRACTICES LEFT` over it.
- **Nothing counts:** no engine action, no spending, no punishment, no XP, no stamps or counters, no Past Hikes entry, no grade. The flow's `onFinish` (or the online host's result) is never called for a practice.
- **Back in the pop-up,** everything is as it was: the Prepare picks, the demo, START. START plays the real game with the real seed.

### 2.4 How many practices, by level

Wyatt, Dec 25: "let's set a limit for how many times you can practice. On easy it's no limit, on medium it's 3, on hard it's 1. On nightmare there's no practice."

| Level | Practices for each challenge |
| --- | --- |
| Easy | No limit |
| Medium (and the Daily Challenge, which plays as Medium) | 3 |
| Hard | 1 |
| Black Diamond | None: no CLICK TO PRACTICE, and the demo stays a demo |
| Custom | Its dial: no limit, 3, 1 or none (below) |

- **For each challenge,** counted from when its pop-up opens; the next challenge starts again. Opportunities count the same way.
- **What uses one:** a practice whose game has started, after its Line up and count-in. The first click, RESTART and PRACTICE AGAIN each start one. A RESTART or EXIT before the game has started gives it back.
- **In the pop-up,** under `CLICK TO PRACTICE`: `{N} LEFT` (Medium and Hard), or nothing (Easy). With none left, the box says `NO PRACTICES LEFT`, there's no gold ring, and a click does nothing.
- **During a practice,** the strip says `PRACTICE · {N} LEFT` in place of `PRACTICE · NOTHING COUNTS` when there's a limit.
- **Online,** each player has their own practices. In pass and play, the device's practices are shared.
- **A reload doesn't give them back:** the count is kept with the challenge's busy marker (68, §5), which already lasts through a reload on this challenge.
- **The level knob** is `practices` in `DifficultySettings` (`src/config/difficulty.ts`): `easy: null` (no limit), `medium: 3`, `hard: 1`, `blackDiamond: 0`.
- **Custom's dial:**
  - **PRACTICE** goes on the Custom Hike window, next to the injury limit, with the choices `NO LIMIT`, `3`, `1` and `NONE`;
  - presets built on Easy, Medium, Hard or Black Diamond start from that level's number, and the default is Medium's 3;
  - the hardness score counts it a little: `NONE` +[0.1], `1` +[0.05], `NO LIMIT` −[0.05]. TODO(wyatt).
- **How Hard?** says it in each level's pane, under the three boxes: `Practice: as often as you like` (Easy), `Practice: 3 tries a challenge` (Medium), `Practice: 1 try a challenge` (Hard), `No practice` (Black Diamond).

### 2.5 Online

- **READY:** a player who's practicing isn't READY. Clicking the demo while READY takes their READY back first.
- **What the others see:** the READY strip says `MOM IS PRACTICING` in place of `WAITING FOR MOM`, a line for each, with a WATCH button beside it: watching, and the strip of the other players in a practice, are in `97-co-op-changes.md`, section 4. A small live message, `practice { on }`, carries it, like `marks`. It's never needed for the game to start.
- **If the challenge ends without them** (the host's SKIP IT, or a game that starts because the others left), the practice closes and they see what everyone sees.

### 2.6 Where it goes in the code

- **`MinigameFlow`** (one device) and **`OnlineMinigame`** (online) each keep a `practice` count, or `null`.
  - While it's set, the GPS's content is a `PlayStage` with `practice` and the practice seed, and `stage` goes `turning` → `playing` → `returning` as for the real game.
  - `PlayStage` with `practice` doesn't pass `coop` (no handoffs). Its end shows `EndScreen` with `practice`.
- **`PartyGps`** gets labelled side buttons in place of `onStop` alone: `{ top, bottom }`, each with a label and what it does. The Gallery passes STOP for both, with no labels, as now.
- **The phone sheet's demo** (`PhoneSheet`) takes the same tap.
- **The crash guard:** a practice keeps the challenge's busy marker, as the pop-up does. After a crash, the hike reopens on the pop-up.

### 2.7 Tests

- `practiceSeed` never gives the run's seed and changes with `n`.
- Starting, restarting and exiting a practice never calls `onFinish` and never spends, and the real START after it plays with the run's seed (a flow test with a stub game).
- `EndScreen` with `practice` says `PRACTICE FAILED` and `PRACTICE · NOTHING COUNTS`, has PRACTICE AGAIN and BACK TO PREPARE, and has no TAP TO CONTINUE.
- No practice in test mode, with SKIP IT filled, with `straight`, or on Black Diamond.
- The limits: Easy never runs out; Medium's 4th and Hard's 2nd are refused; a RESTART before the game starts gives the practice back; a Custom hike reads its dial; the count lasts through a reload on the same challenge and starts again on the next.
- Online: practicing sends `practice { on: true }` and takes READY back, and the strip shows `{NAME} IS PRACTICING`.

## 3. Torn Postcards as a jigsaw

Torn Postcards is the challenge; Picture Puzzle (spec 13, §3) is its game, so this changes Picture Puzzle everywhere (the Gallery and testing tab too). Mock-ups: `94-postcards-tier1.png`, `94-postcards-tier3.png`, `94-postcards-tier4.png`, `94-postcards-tier5.png`.

### 3.1 The pieces

- **Every piece is a jigsaw piece:** a square the size of its cell, with a round tab or hole on each side that's inside the picture. A side on the picture's edge is flat, so the four corners have two flat sides and the edge pieces have one.
- **Neighbours fit:** where one piece has a tab, the piece next to it has a hole. Which sides get tabs is random but fixed by the seed, and different for each picture.
- **Drawing:**
  - each piece is its square of the photo plus its tabs, cut to its shape, with a thin dark outline (`#1D2918`);
  - a hole shows what's under it (the board, a neighbour's tab, or the pile below);
  - tabs reach about a third of a cell past the square (the mock-ups' sizes: knob radius 0.17 of a cell, its middle 0.16 past the edge, neck 0.22 wide);
  - the mock-ups draw the shapes at half-unit pixels so they're chunky like the rest of the LCD, and that's the look to keep;
  - neighbouring pieces' photo edges line up with no seam, whatever the grid.
- **Where you can drop doesn't change:** a cell takes any piece, as now, and a piece's square is what you grab and drop (not its tabs). The shapes are clues: a piece in the wrong cell has tabs pushing into its neighbours' tabs, which looks wrong.
- **On the piles** the top piece shows its shape too, and the stack under it stays square.

### 3.2 Outlines on the board at Tiers I and II

- Each empty cell shows the faint outline (`#6E8050`) of the piece that goes there, like a children's frame puzzle.
- From Tier III there are no outlines. The clues are the flat edges and the tabs of pieces already placed.

### 3.3 Turned pieces and bigger puzzles

| Tier | Grid | Pieces turned | Seconds a piece | Right-spot bonus | Outlines | Piles |
| --- | --- | --- | --- | --- | --- | --- |
| I | 4 × 4 | no | 3 | 3 | yes (and the thumbnail and locking, as now) | 6 |
| II | 4 × 4 | no | 3 | 2 | yes | 5 |
| III | 5 × 5 | no | 2.5 | 2 | no | 4 |
| IV | **6 × 6** (was 5 × 5) | **yes** | **2.4** (was 2.2) | 1.5 | no | 4 |
| V | **7 × 7** (was 6 × 6) | **yes** | **2.2** (was 2) | 1 | no | 4 |

- These go in `BALANCE.minigames.picturePuzzle.tiers` (`grid` becomes `4 | 5 | 6 | 7`, plus a `turns` flag), all marked `TODO(wyatt)`.
- **7 × 7** cuts the 120-unit picture into cells of 120/7 units. Pieces are placed at fractional units, and the photo is cut from one scaled copy so the edges still line up.
- **Turned pieces:**
  - at Tiers IV and V, each piece starts turned a quarter, a half or three quarters (seeded), or upright;
  - its shape turns with it, so a flat edge that isn't on the outside shows it's the wrong way round;
  - a piece is in its right spot only when it's in its cell **and** upright. The bonus and finishing the picture both need that.
- **Turning a piece** (a quarter turn clockwise each time):
  - **Computer:** R turns the piece you're holding or have picked. A right-click on any piece turns it where it is: on a pile's top, or in a cell. The game area's right-click menu is stopped.
  - **Phone:** a `TURN` button in the right strip (`phonePicturePuzzle.ts`'s scheme) turns the piece you're holding or have picked. A second finger tapping while you drag turns it too.
  - A locked piece and a finished picture don't turn.
  - Online, a piece in someone else's hand can't be turned (§3.5).
- **Prepare's CORNERS** start in place and upright.

### 3.4 Words

- The pop-up's rule lines (`popups/puzzle.ts`): `Flat edges go around the outside.`, then at Tiers IV and V `Some pieces start turned. Turn them upright to finish.`
- Controls: `TURN · R or right-click` (computer) and `TURN · the TURN button` (phone), at Tiers IV and V.
- The tray's hint line, by Tier, from `94-game-text.md`.
- The pop-up's PIECES bar reaches its top at 7 × 7.

### 3.5 Logic and online

- `logic.ts`:
  - `shapeOf(state, piece)` gives `[top, right, bottom, left]`, each `flat`, `tab` or `hole`, from the seed. Pure, and the same on every device.
  - `PicturePuzzleState` gets `turned: number[]` (quarter turns, by piece id).
  - `move` doesn't change; a new `turn(state, id)` turns a piece.
  - `inRightSpot` needs it upright.
- **Online** (88, §6): a `turn` act, like `move`. Refused for a piece in someone else's hand.
- **The bot** (`bot.ts`) turns a piece upright before placing it, and finishes Tier V in its time at the usual `botRight`.

### 3.6 Tests

- Every border side is flat, and each inside pair is a tab against a hole.
- The shapes are the same for the same seed and change with it.
- At Tiers IV and V not every piece starts upright. With CORNERS, the corners start upright and in place.
- A piece in its cell but turned isn't right, and gets the bonus only once it's upright.
- `turn` on a locked piece or a piece in another's hand changes nothing.
- The bot finishes 7 × 7 with turns, with `SLOW_TESTS` running every seed.
- The online test plays a turn on both devices, and they agree.

## 4. Order

In `docs/UPDATE-2026-12-25c-practice-tuning-and-online-games.md`, with specs 95 and 96. The version widget goes first, so its merge is B1.

## 5. Claude's calls

- **B1's title is `Online co-op`**, the big update that's just landed. Wyatt can change it in `version.ts`, and that change doesn't move the count (only `major` does).
- **Docs-only merges count too.** "Every smaller merge" is every merge.
- **Practice uses what's in Prepare right now**, without spending it, so a card can be tried first.
- **Practice isn't offered in the Gallery or testing tab,** where START is already practice.
- **The practice limits are for each challenge,** not for the whole hike. A practice counts once its game has started.
- **Custom gets a PRACTICE dial,** defaulting to Medium's 3.
- **Turned pieces start at Tier IV and the grid grows at IV and V,** so Tiers I to III get easier with the shapes, and IV and V stay hard.
- **Outlines on empty cells at Tiers I and II only.**
- **A cell still takes any piece:** the shapes are clues, not locks.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `94-practice-postcards-and-version.md`, `94-game-text.md` | `docs/design/` |
| `mockups/94-version-menu.png`, `94-practice-popup.png`, `94-practice-playing.png`, `94-practice-end.png`, `94-postcards-tier1.png`, `94-postcards-tier3.png`, `94-postcards-tier4.png`, `94-postcards-tier5.png` | `docs/mockups/dec25/` |
| `notes/mock94/` (`jigsaw.py`, `practice.py`, `version.py`, `roles.py`, and the screenshots and photos they draw over) | `docs/mockups/dec25/mock94/` |
