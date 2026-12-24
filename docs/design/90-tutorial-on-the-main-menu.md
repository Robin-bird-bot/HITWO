# 90. The Tutorial on the main menu (Dec 24)

Wyatt, Dec 24:

> "Let's move the button tutorial to the main menu instead of within single-player, putting it right below Singleplayer and Multiplayer"

- **Branch:** `tutorial-on-menu`, one small PR. It can go in before spec 87, on its own.
- **Mock-ups:** `mockups/90-menu-before.png` and `mockups/90-menu-after.png` (computer on the left, phone on the right). Both are screenshots of the real game: the "after" is the game with `notes/90-prototype.diff` applied.
- **The diff** (`notes/90-prototype.diff`, against `a17b323d`) is the whole change, tests included. Claude made it in a copy of the repo and checked it: `npx tsc -b`, ESLint on the changed files, and the menu and booklet tests (121 passed). Apply it with `git apply`, or rebuild it from the steps below.

## 1. The change

- **The menu** gets a Tutorial button right under Singleplayer and Multiplayer. The order is Continue (when there's one), Singleplayer, Multiplayer, Tutorial, Shop, Gallery, Settings.
  - `MENU_BUTTONS` gets `{ id: 'tutorial', label: 'Tutorial', color: '#8B5E3C', line: 'THE WHOLE GAME, ONE PAGE AT A TIME' }`.
  - The icon is the existing `tutorial` one from `menuIcons.tsx`.
- **Pressing it** opens the booklet over the menu, as the Tutorial row did (78, section 8).
  - `menuPress('tutorial')` returns `{ open: 'booklet' }`, a new `MenuPress` kind.
  - `MenuScreen`'s `pick` calls `openBooklet()` for it.
- **START HERE** moves with it. It shows on the Tutorial button, as a small tag in the button's color, until the pass has finished a hike (`pass.record.finished === 0`).
- **How Do You Hike?** loses the Tutorial row. It lists Standard, Custom and Daily Challenge, and `ModesWindow` drops its `startHere` and `onTutorial` props.
- **Singleplayer's line** becomes `STANDARD · CUSTOM · DAILY`.
- **Keyboard:** Up and Down (and W and S) already move through every menu button, so the Tutorial is in that order too.

## 2. The words

| Where | Text |
| --- | --- |
| The button | `Tutorial` |
| Its line | `THE WHOLE GAME, ONE PAGE AT A TIME` |
| Its tag (until a hike is finished) | `START HERE` |
| Singleplayer's line | `STANDARD · CUSTOM · DAILY` |

## 3. Tests (in the diff)

- The Tutorial button comes right after Multiplayer, which comes right after Singleplayer. `menuPress('tutorial')` opens the booklet, and Singleplayer's line has no TUTORIAL.
- **START HERE:** the menu shows it once for a pass that hasn't finished a hike, and not after one.
- **How Do You Hike?** has no Tutorial and no START HERE.
- **The booklet's own test** checks that it opens from the menu's button (it checked the old row).

## 4. Wyatt's check

1. On the menu, check Tutorial sits right under Multiplayer and opens the booklet.
2. With a new pass, check it says START HERE.
3. In Singleplayer, check How Do You Hike? lists three modes.

## 5. Claude's calls

- **The color** is a new brown, `#8B5E3C` (a field guide's cover). The Tutorial row's gold was the Shop's color, and two gold buttons in a row would look like one.
- **The line** shortens the row's old line into the menu's capitals style.

## Files in this package for this spec

- `90-tutorial-on-the-main-menu.md` (this file)
- `mockups/90-menu-before.png`, `mockups/90-menu-after.png`
- `notes/90-prototype.diff`
