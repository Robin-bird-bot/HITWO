# 93. Co-op games that end online, and saved online hikes from the Trailhead (Dec 25)

Wyatt, Dec 25, after playing online with Mom:

> "Bug Fix: On map and compass, when there was a failure due to time running out there was no way to continue past it, and we had to restart. We also need to continue from previous runs in multiplayer lobbies"

And a few minutes later:

> "It's actually all co-op games whether passed or failed, they don't allow you to continue"

Two parts:

1. **The bug** (§1): online, no co-op game ever reaches its end screen, so nobody can press CONTINUE. Found, fixed and checked here; the fix is one hook (`notes/93-report-once.diff`). **It's a priority fix:** it goes in ahead of the overnight package's `final-check`, and merges as soon as its checks pass.
2. **Continuing a saved online hike from the Trailhead** (§2), after the overnight package's `final-check`: the settings board gets NEW HIKE / CONTINUE, and the host can pick one of their saved online hikes and carry on with whoever is in the room.

Words are in `93-game-text.md`. Mock-ups are in `docs/mockups/dec25/93-*.png`.

## 1. The bug: co-op games never end online

### 1.1 What happens

Online, every co-op game (all nine: Sort Resource, Build-a-Tent, Trail Crew, Supply Line, Lost in the Maze, Map & Compass, Shadow Puppets, Canoe Carry, Cover Me!) gets to its end (`MADE IT!` or `TIME'S UP`) and stays there. The Challenge Passed / Failed screen never comes, so there's no CONTINUE, and the hike can't go on. On one device it works.

### 1.2 Why

- A co-op game is played in one shared game (mode `one`), and **only the host's copy gives the result** (`TogetherGame`'s `onEnd`, then `mgStep`'s `result`, which takes only the host's).
- The host's copy reports through `useReportOnce` (`src/ui/minigames/quick/useQuick.ts`): once `game.over`, it waits `endPauseSec` (1 s) on a timer, then calls `onDone`.
- That timer's effect depends on `[game, still, onDone, result]`, so **every redraw with a new `result` function clears the timer and starts it again.**
- Every other game passes a `result` function from its logic module, which never changes. `useCoopGame` passes an inline arrow (`(s) => passFailResult(...)`), which is new on every redraw.
- On one device nothing redraws a game that's over, so the timer runs out. Online, the session ticks every second (`pingEverySec: 1`) and the ping's answer lands a moment later. Each one changes the session's state, the hike screen redraws, and the game with it. So the host's game redraws about twice a second, and the 1-second timer never runs out.

**Checked:** on `#debug-minigame?game=mapCompass&tier=1&hikers=2&seed=4&popup=1`, with the page made to redraw twice a second, Map & Compass sat on `TIME'S UP` for good. With the fix below, the same run went on to CHALLENGE FAILED and TAP TO CONTINUE. The minigame and online tests (87 files, 1013 tests) pass with it.

### 1.3 The fix

`notes/93-report-once.diff` (one file, `useQuick.ts`):

- `useReportOnce` keeps the newest `game`, `onDone` and `result` in a ref.
- The pause effect depends only on `over` and `still`. It starts once, as the game ends, and a redraw doesn't start it over.
- When the pause is up, it reports the newest game with the newest `onDone` and `result`.

This fixes every co-op game at once, online, in pass and play, and in the Gallery with friends, and it changes nothing for the other games (their `result` never changed anyway).

### 1.4 A way to see this kind of bug on one device

- `#debug-minigame` gets `&redraw=1` (dev only): the page redraws everything twice a second, as an online hike does with its ping and the answer.
- Add `redraw` to the hash keys that aren't settings (the list with `game`, `tier`, `hikers`...).

### 1.5 Tests

- **The hook:** a "ui" test that reads `useQuick.ts` (as the source tests in `gameSources.testing` do) and checks that `useReportOnce`'s pause effect depends on `over` and `still` only, and not on `onDone` or `result`.
- **Co-op games:** every co-op game's screen reports through `useCoopGame` (none calls `onDone` itself), so the fix covers them all.
- **By hand, before the fix's PR:** Map & Compass with `&popup=1&redraw=1`, once with the clock run out and once passed by the bot (`&demo=1`), both reaching TAP TO CONTINUE.
- **By hand, in `final-check`** (after the fix is merged): all nine co-op games the same way, once passed and once failed, each reaching TAP TO CONTINUE, listed in its PR.

## 2. Continuing a saved online hike from the Trailhead

### 2.1 What's there today

- An online hike saves in the host's slot, marked `ONLINE · WYATT AND MOM` (87, §7).
- From the menu, Continue on that slot asks PLAY ON ALONE or WAIT FOR PLAYERS. WAIT FOR PLAYERS opens a room with the hike's old code, and the others come back to their own places by their pass (`comeBack` in `session.ts`).
- What's missing: when everyone is already together in a new room at the Trailhead, there's no way to pick the old hike there. They have to start a new one.

### 2.2 NEW HIKE or CONTINUE, on the board

Mock-ups: `93-board-new.png` (the panel's new row), `93-board-host.png` (the host, continuing), `93-board-joiner.png` (a joiner sees it), `93-trailhead-continuing.png` (the clearing).

**The Playing Together panel** gets a second row under MODE:

- **HIKE:** `NEW HIKE` | `CONTINUE · {N}`, where N is how many of the host's online hikes can be continued (below). Picked looks like MODE's CO-OP.
- With none, `CONTINUE` is greyed, and a click shows the help line `No online hikes saved yet.`
- Joiners see it closed, like MODE.

**CONTINUE** turns the window above into **Continue a Hike**, laid out as How Hard? is:

- **The kicker:** `ONLINE · ROOM {CODE} · {HOST}'S SLOT {N} · CONTINUING`.
- **The left column:** one button per online hike the host can continue, in that hike's level color (Custom's color for a Custom hike), at most 3 (a pass has 3 slots). Each has:
  - the level's mark (`LevelMark`);
  - `Slot {N}` in the slab font;
  - `{LEVEL} · DAY {D} · {PHASE}`;
  - a small picture of the biome they're in (the menu's map still for that biome);
  - each saved player's color dot and name;
  - a tag when a saved player isn't in the room: `{NAME} ISN'T HERE`, or `{NEW} PLAYS FOR {OLD}` when someone else here takes their place (§2.3).
- **The picked one** has the gold edge and the little arrow, like a picked level.
- **The empty spots** are dashed boxes. The first says `Only online hikes are here.` for the host. A joiner's says §2.5's line.
- **The right pane**, for the picked hike:
  - the level's name in its color (`Custom` with the preset's name under it for a Custom hike);
  - `SLOT {N} · LAST PLAYED {DATE}` at the right;
  - a line: `Day {D}, {Phase}, in the {Biome} (biome {B} of {total}).` In Black Diamond, `in {Area}, area {A} of 3.`;
  - three boxes, in the style of the How Hard? pane's: **HIKERS** (how many, and `{N} knocked out` if any), **LENGTH** (`Normal` · 2 biomes or `Full` · 3 biomes; Black Diamond `One biome` · 3 areas), **CAPS** (the party's caps);
  - the map still of the biome they're in, with `{BIOME} · BIOME {B}` in its corner (no marker for the party);
  - the bottom row as How Hard?'s: `Back` (back to NEW HIKE), `EVERYONE SEES THESE ON THE BOARD`, `DONE` (closes the window and keeps the pick). Joiners get `ONLY THE HOST, {HOST}, CAN CHANGE THESE` in its place, as now.
- **The HIKERS boxes** under it show the save's hikers, in party order: each one's portrait, name, and the player who plays them now (§2.3), in that player's color. They can't be clicked. A knocked-out hiker is grey with an `OUT` chip. The help line says `The save keeps who plays which hiker.`

**Which hikes are listed:** the host's unfinished hikes with `coop.mode === 'online'`. Not finished ones, single player, pass and play, or the daily slot.

**One it can't take:** a hike saved for fewer players than are in the room now. Its button is dim, can't be picked, and its tag says `FOR {N} PLAYERS · {M} ARE HERE`. If the room grows past a picked hike's places, the pick goes back to NEW HIKE, with the toast `{NAME} JOINED · THAT HIKE IS FOR {N}`.

**In the clearing:**

- **The board's label** reads `CONTINUING · {LEVEL} · DAY {D}`, and under it each player's hiker count (`WYATT 2 · MOM 2`), as it does now for a new hike.
- **The host's START HIKE** reads `CONTINUE HIKE`. The arch works the same way.
- **The toasts** (the host's changes are top-line news, 87 §2.3): `{HOST} PICKED A SAVED HIKE · {LEVEL} · DAY {D}`, and `{HOST} PICKED A NEW HIKE` when it goes back.

### 2.3 Who plays which place (pure, with tests)

`src/net/continueHike.ts` works out the places from the save's players and the room's seats.

1. **The host is place 1.** The save is in their slots, so its player 1 is their pass.
2. **Anyone here whose pass is one of the saved players'** gets that place.
3. **Anyone else here** takes a place nobody here has, in seat order. They play that place's hikers, and the hike takes their name and color from then on. This covers Mom coming back on a new device or another pass.
4. **A place nobody takes is AWAY,** exactly like a player who dropped out (87, §5.3): their DONE waits, and the host gets WAIT and PLAY THEIR HIKERS. If that player joins later with the same pass, they get their place back (as `comeBack` does now).
5. **A place whose player left for good** (`coop.left`) stays theirs, and the host keeps its hikers. Nobody new takes it.
6. **Names and colors:**
   - Players who are here keep their Trailhead name and color.
   - An away place keeps its saved name and color. If someone here has that color now, it gets the first color nobody has (in the order of the player colors list).
7. **Seats:** the session's seats are put in place order, so seat N is place N everywhere after.

Tests: a matching pass keeps its place whatever seat it had; a newcomer takes the first free place; an away place stays away and its color moves off a clash; a place that left stays left; more players here than places is refused; the host is always place 1.

### 2.4 Starting it

CONTINUE HIKE (or the arch) with a saved hike picked:

- **No Hiker Select and no packing.** The hike is the save.
- **The host's game opens the slot** as Continue does (its loading screen, and `PickedUpNote` under CONTINUE).
  - An engine action (for example `resumeOnline`) sets `coop.players` to §2.3's names, colors and passes.
  - It's refused on anything but an online hike, or with a different number of places.
  - `coop.room` becomes this room's code.
- **The room goes to the hike,** as it does after packing (`startHike`). Each joiner first gets their place: a new message, `resumed { you, cards }`, does for everyone in the room what `welcome { hike: true }` does for one who rejoins. Then they go from the Trailhead to the hike's loading screen.
- **A hike saved during a minigame** starts that game over for everyone, as a reopened hike does now (`OnlineMinigame`'s `startsOver`).
- **The Trailhead's pouches and things made go,** as when any hike starts.
- **The menu's Continue → WAIT FOR PLAYERS doesn't change.** It's still the way when the host starts from the menu.

### 2.5 A joiner who has the save

Joiners keep no save of an online hike, but whoever hosted it does. So when Mom hosted last time and Wyatt hosts now, the hike is in Mom's slots.

- In a joiner's Continue a Hike window, the first empty spot checks the joiner's own pass. If it has an unfinished online hike with the host among its players, the spot says `You have an online hike with {HOST} in your Slot {N}. To play it, host a room and pick it here.`
- Otherwise it says `Only {HOST}'s online hikes are here.`

### 2.6 Messages

- **`settings`** (the host's, 87 §2.3) carries two more things:
  - `saves`: the host's online hikes that can be continued (at most 3). Each has what a button and the pane show: slot, level (and Custom's preset name), day, phase, biome and its place, length, last played, caps, the players (name, color, pass), and the hikers (id, name, place, out).
  - `resume`: the picked slot, or null.
  
  Joiners can't read the host's slots, so this is how they draw the window. The host builds each one from `peekSlot` without opening the hike.
- **`resumed { you, cards }`:** each player's new seat and everyone's cards, sent once just before the room goes to the hike.
- A joiner's `settings` stays ignored. Anything that doesn't parse is dropped, as with the other messages.

### 2.7 Tests (network)

- Two links on one `BroadcastChannel` (the pretend player as Mom): the host picks a saved hike for two; CONTINUE HIKE sends `resumed`; both are in the hike with Mom in her saved place, and her hikers are hers.
- A third link joins after the pick: the pick goes back to NEW HIKE.
- A newcomer on another pass takes the away place, and the save's player 2 takes the newcomer's name and color.
- A save's card builds from a fixture save (day, phase, biome, length, caps, hikers).

## 3. Claude's calls

- **Only the host's saves are listed**, because only the host has the save (87, §7). A joiner's own saves get the line in §2.5 instead of a host switch.
- **A newcomer takes an away place** instead of the hike waiting for the old player, so Mom on a new device can carry on.
- **No marker for the party on the map still.** The menu's still doesn't line up with a save's tiles.
- **A save for fewer players than are here can't be picked**, rather than leaving someone out of it.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `93-co-op-continue-and-resume.md` | `docs/design/` |
| `93-game-text.md` | `docs/design/` |
| `mockups/93-board-new.png`, `93-board-host.png`, `93-board-joiner.png`, `93-trailhead-continuing.png` | `docs/mockups/dec25/` |
| `notes/93-report-once.diff` | `docs/mockups/dec25/` (apply it in §1's PR) |
| `notes/mock93/mock.html` | `docs/mockups/dec25/mock93/` (the mock-ups' source; the pictures are drawn over two screenshots of the canned Trailhead, `#debug-together?show=lobby`, with Wyatt and Mom as the names) |
