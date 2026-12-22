# 83: The booklet's Movement demo, as in the game; Crossroads' new arrows; Logjam's answer (Dec 22, part 2)

Wyatt (Dec 22, morning), after trying the booklet:
- "What I meant by the arrow for moving in the tutorial is that when you drag a hiker to move them, it shows an arrow and a line from where they were. When you drag them in the tutorial, there is no arrow or line, so the movement feels empty. Make sure the movement is a replica of what it looks like in-game."
- "The move all does not actually let you move all yet, it just puts hikers on the tile."
- "Allow clicking the hiker portrait to show the wheel, but with just Move and Move All visible, and Move All greyed out when there's no hikers there, or when they're hungry."
- "For Crossroads, let's make the sequence change each time a hiker passes."
- "For Log Jam, show the correct answer afterwards like in Snagged Pack, and make sure the puzzle is possible to complete."

| # | What | Section |
| --- | --- | --- |
| 1 | The Movement demo moves exactly as a hike does | 1 |
| 2 | Crossroads: new arrows after every hiker who passes | 2 |
| 3 | Logjam: the answer after a fail, and two fixes that made jams look impossible | 3 |

No save or pass changes. **One branch:** `dec22b-movement-crossroads-logjam`. Rules marked **(Claude's call)** go in the PR's list.

---

## 1. The Movement demo, as in the game

`src/ui/booklet/demos/MoveDemo.tsx`, `BookBoard.tsx` and `index.ts`.

**What's wrong today** (checked in the game, Dec 22):
- **The gold arrows are wrong.** Spec 81 read Wyatt's "movement arrows" as hint arrows on the lines. He meant the game's **drag arrow**. Dragging Wyatt in the demo shows no line or arrow, and no cost on the tile under him.
- **Dropping him only moves him.** The demo's move pop-up gets `choices={[]}`, so with the others on his tile there's no Move All in it.
- **A tap on his token closes things** (`onToken={close}`). In a hike it opens the wheel.

So the demo copies the hike's own move code, piece for piece, rather than imitating it.

### 1.1 Dragging: the game's arrow and cost

- **Take the drag pieces out of `MapView.tsx`,** so both can use them:
  - `DragArrow`: the gold line with its head, from the hiker's tile to the pointer, stopping short under the ghost;
  - `CostChip`: the move's cost on the tile under a dragged hiker.
- **Move them into `src/ui/map/DragParts.tsx`,** with their styles (`.dragArrow`, `.dragArrow line` and `.costChip`, from `MapView.module.css`) in `DragParts.module.css`. `DragArrow` takes a `toWorld(pointer)` function (the drag pointer → a map point) in place of the camera store:
  - `MapView` builds it from its stage fit and live camera, as the arrow does now;
  - `BookBoard` builds it from the board's on-screen box and its fixed view (`cam`, `bounds`). The booklet page is scaled on its own, so the stage fit alone would put the arrow in the wrong place.
- **`MapView` uses them from there,** unchanged to the eye.
- **`BookBoard` draws both** while a token is dragged:
  - the arrow from Wyatt's tile to the pointer;
  - the chip on the reachable tile under him, with the hike's own words. Lift the one-hiker part of `hikerDrag.costOn` out of `GameScreen.tsx` into `movePlan.ts` as `dragCostText(state, hiker, tileId)` (`−1 Appetite · −1 Energy`, or `No cost`), and use it in both places. `GameScreen` keeps its group line.
- **The ghost, the reach rings and the tile highlight** while dragging are the hike's too (they come from the same drag system and `reach`).

### 1.2 Dropping: the game's pop-up, Move All included

The demo's `MovePopover` gets exactly what `GameScreen` gives it:
- `choices={bringChoices(state, wyatt, tile)}`;
- `startWithAll` when the wheel's Move All led there (section 1.3);
- `previewFor={(bring) => movePreview(state, wyatt, bring ? { kind: 'moveAll', bring } : { kind: 'move' }, tile)}`.

**GO** dispatches `move`, or `moveAll` with the `bring` the pop-up chose, through the demo's game, as now.

So with the others on his tile, a drop offers Move All in the pop-up, as in a hike. Without them, the pop-up says why nobody can come, in the game's own words (`whyNobody`).

### 1.3 Tapping Wyatt: the wheel with Move and Move All

- **A tap on Wyatt's token, or on his frame's portrait,** opens the real wheel around him (`BookWheel`) with **only Move and Move All** (`only={['move', 'moveAll']}`), always both.
- **Each button's state is the game's own,** from `actionStates(state, wyatt)` (`src/ui/panels/hikerInfo.ts`), drawn as the hike's wheel draws it:
  - **Move All is off** when nobody else is on the tile (`Nobody else on this tile can come along.`), when nobody there can come (already acted, say), and when Wyatt is **Hungry** (`Hungry: can't move the group (Appetite 5 or less).`, from the rules' Hungry hook; the number is `BALANCE`'s). Its hover line says why, in the game's words.
  - **Move** is off when no tile can be reached (Famished, for one).
- **A new HUNGRY tab** beside NIGHT, MOVE ALL and RESET sets Wyatt's Appetite to the Hungry line, through the debug `setStats` op, so the reader can see Move All shut off. Pressed again (`FED`), it puts his Appetite back. **(Claude's call: without it the reader never sees the Hungry case Wyatt asked for.)**
- **Pressing Move or Move All** does what the wheel does in a hike:
  1. The reachable tiles light up (the reach rings).
  2. A tap on one opens the move pop-up (section 1.2), with `startWithAll` after Move All.
- **A tap on a reachable tile** with no wheel open opens the pop-up for a plain move, as tapping a tile next to the selected hiker does in a hike.

### 1.4 What goes, and the words

- **Gone:**
  - the gold hint arrows (the `Arrow` component and `styles.arrow`);
  - the tile-tap path that opened a wheel for one target.
- **The prompt** (`index.ts`): `Drag Wyatt to a tile, or tap him.` Update its line in `demos.test.tsx`.
- **The MOVE ALL tab** stays as it is: it puts Mom, Finn and Ellie on Wyatt's tile, and ALONE takes them off. With them there, Move All works through the drag pop-up and the wheel alike.
- **Docs:** in `docs/design/81-booklet-text.md`, page 5's Demo line becomes:
  - `` - **Demo:** `move`: the game's own map view, simplified: Wyatt on a little trail with every kind of line. Drag him (with the game's drag arrow and cost) or tap him for a wheel with Move and Move All, and a **MOVE ALL** tab that puts the others on his tile. ``

  In `docs/design/81-booklet-second-edition.md`, section 7's Movement entry (`**5 · Movement**`) gets a first line: `` **Changed in spec 83, section 1:** Wyatt's "arrows" were the game's drag arrow, not hint arrows. The gold arrows are gone; the demo moves as a hike does. ``

### 1.5 Tests (`demos.test.tsx`)

- A tap on Wyatt opens a wheel with exactly Move and Move All.
- Move All is not ready alone, and ready with the others on his tile.
- After MOVE ALL, a drop's pop-up lists Mom, Finn and Ellie, and GO with them moves all four.
- After HUNGRY, Move All on the wheel is off with the game's Hungry reason, and a plain Move still works.
- `DragArrow` and `CostChip` render in `BookBoard` while a drag is on (the drag store set by hand).

**Check by eye:** in the booklet's page 5 and in a real hike side by side:
- drag a hiker;
- drop with others on the tile;
- tap the hiker, then Move All;

They should look the same.

---

## 2. Crossroads: new arrows after every pass

**Today:** every hiker gets the same arrows, unless **New arrows per hiker** is on (`newPerHiker`, default Off). A hiker who watched the one before can follow the same way.

**Now** (Wyatt: "the sequence changes each time a hiker passes"): the setting becomes **New arrows**, with three options:

| Option | When the arrows change | |
| --- | --- | --- |
| **After a pass** | after every hiker who makes it. After a fail they stay, since the arrow screen shows where that hiker went wrong. | the new default |
| **Every hiker** | after every hiker, pass or fail | today's On |
| **Never** | | today's Off |

- **`src/minigames/crossroads/logic.ts`:**
  - `CrossroadsOptions.newPerHiker` becomes `newArrows?: 'pass' | 'every' | 'never'` (default `'pass'`).
  - `nextHiker` takes whether the hiker passed, and draws fresh arrows (`makeArrows`, same count, from the run's rng) when the option says so.
  - The TRAIL MARKER's marked crossings stay the same crossings (by step).
- **`src/minigames/catalog.ts`:** the `newArrows` setting gets the three options. Default **After a pass**.
- **The option ids:** `pass` (new, labelled **After a pass**), `on` (**Every hiker**) and `off` (**Never**). Keeping `on` and `off` means a setting the testing screen remembered keeps its meaning. The label becomes **New arrows**.
- **`src/ui/minigames/signsTrails/Crossroads.tsx`:** maps the pick (`on` → `'every'`, `off` → `'never'`, anything else → `'pass'`). When a pass has just changed the arrows, the arrow screen's box says `NEW ARROWS` in place of `REMEMBER THE WAY` for the next hiker, so they know not to rely on what they watched **(Claude's call)**.
- **The bot:** no change (it reads the arrows it's shown).
- **Docs:** in `docs/design/19-minigames-signs-trails.md`, section 3, *The sequence*, the line `every hiker gets the same arrows unless **New arrows per hiker (setting)** is on.` becomes:
  - `` new arrows after every hiker who makes it, so nobody can copy the walk they watched. After a wrong turn they stay, since the arrow screen shows where it went wrong. **New arrows (setting):** After a pass (default), Every hiker or Never (spec 83, section 2). ``
- **Tests (`crossroads/logic.test.ts`):**
  - after a pass, the next hiker's arrows differ (seeded) and keep the count;
  - after a fail they're the same;
  - `'every'` changes them after a fail too;
  - `'never'` never does;
  - the old `'off'` and `'on'` map as above.

---

## 3. Logjam: the answer after a fail, and every jam possible

`src/minigames/logjam/logic.ts`, `src/ui/minigames/logjam/Logjam.tsx`, `BALANCE.minigames.logjam`.

### 3.1 Every jam can be freed (checked Dec 22)

- **In the rules:** all 60 jams in the bank (12 a tier) are well formed, with the canoe on the way-out row. Each one's answer frees the canoe through the game's own `slide`, and a separate solver finds the same fewest moves. `logic.test.ts` already checks both.
- **On the screen:** a Tier I, a Tier III and a Tier V jam were each played to the end in the browser with mouse drags alone (8, 15 and 23 moves). All three freed the canoe.

So no jam is impossible. But two things on the screen can make one look it. Fix both:

1. **The result line is hidden.** `FREED IN n MOVES!` and `STILL JAMMED` are drawn at y 198, under the hint strip (y 195 to 203, `Quick.module.css`). So a fail shows no word, and the next hiker's jam just appears.
   - Move the line into a box (`ui.box`, like Snagged Pack's `.answer`) over the board's bottom bank, clear of the hint strip, on a computer and a phone.
2. **A drag let go outside the game is lost.** The frame has no pointer capture, so when the pointer leaves the game (dragging the canoe on past WAY OUT, say), the release is never heard. The log sits half-moved, and the next press throws the move away.
   - `onPointerDown` calls `setPointerCapture` (as Snagged Pack does), and `onPointerCancel` drops the drag without moving.

### 3.2 The answer after a fail, as in Snagged Pack

Snagged Pack, after a fail (spec 58, section 21): the hiker's ropes fade, and the board's answer draws in rope by rope under `HERE'S HOW IT GOES`, holds, then the next hiker's board comes. Logjam does the same with its jam:

- **When:** a hiker runs out of time. `STILL JAMMED` shows for [0.8] s first. Not after a pass.
- **The jam goes back to how it started:** every log slides back to its start together, in [0.4] s.
- **Then the answer plays out:** the bank's `solution` (the fewest moves), one slide at a time, each log gliding to its place.
  - The last move takes the canoe out through the gap, as a pass does.
  - Pace: [0.4] s a move, but the whole answer takes at most [8] s. So a Tier V jam of 33 moves goes at about 0.24 s a move.
- **The words:**
  - `HERE'S HOW IT GOES` in a box over the board's top bank, as in Snagged Pack;
  - the meter reads `ANSWER · MOVE n/N` while it plays.
- **The hold:** the freed board stays [2] s, then the next hiker's jam comes.
- **Nothing can be moved** while it plays (no drag, no keys).
- **Reduced motion:** each move jumps into place in turn, with no glide.

**In the logic** (as Snagged Pack's):
- `LogjamState.answer: { since: number; until: number } | null`;
- `answerSec(s)`: back to the start, the moves, then the hold;
- `answerLogs(s, sec)`: where every log is, `sec` into the answer;
- `tick` moves to the next hiker when `until` has passed.
- **`BALANCE.minigames.logjam.answer`:** `{ showFailSec: 0.8, resetSec: 0.4, moveSec: 0.4, maxSec: 8, holdSec: 2 }`, each `TODO(wyatt)`.
- **The pop-up** (`LOGJAM_POPUP.rules`, in `popups/dec5.ts`) gets a second line: `Out of time? The quickest way out plays, so you can see how it goes.`

### 3.3 Tests (`logic.test.ts`, and a new `src/ui/minigames/logjam/Logjam.test.tsx`)

- After a fail, the answer starts. `answerLogs` at 0 is the jam's start, at the end the canoe is out, and the next hiker comes after `answerSec`.
- No answer after a pass.
- `slide` does nothing while the answer plays.
- The pace: a 33-move answer takes no more than `maxSec`.
- On the screen: a pointer let go outside the game still finishes the slide (pointer capture). The result line is not under the hint strip (its box sits above the strip's top).

**Docs:** `docs/design/48-hikers-games-and-gallery.md`, section 9.9, gets the line: `After a fail, the answer plays out, as in Snagged Pack (spec 83, section 3).`

---

## 4. Checks

- Copy this spec to `docs/design/83-movement-crossroads-and-logjam.md`.
- Add a `CLAUDE.md` design-doc row: `No version changes.`
- `npm run lint`, `npx tsc -b` and `npm test` pass.
- **By eye:**
  - page 5 against a hike (section 1.5);
  - Crossroads with three hikers in `#debug-minigame?game=crossroads&tier=2`;
  - Logjam in `#debug-minigame?game=logjam&tier=5`: let the clock run out for one hiker to watch the answer, free the next one by dragging, and read both result lines.
