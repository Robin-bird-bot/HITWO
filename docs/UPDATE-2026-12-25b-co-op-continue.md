# Update: December 25, 2026, part 2 (priority: co-op games that end online; then saved online hikes from the Trailhead)

**A priority fix: stop what you're doing and merge it as soon as it's fixed.** Online, no co-op game can be finished, so no online hike can go on past one. That comes before the overnight package's `final-check`, which is running now. It's written to run start to finish with nobody there:

- **Pause `final-check`.** Commit what you have on its branch as it is (a work-in-progress commit is fine). Don't open or merge its PR yet.
- **The fix goes in on its own branch from `main`,** and merges as soon as its checks pass (step 1). It's one hook and its tests, and it doesn't touch anything `final-check` changes.
- **Then `final-check` carries on** from the new `main` (step 2). Its screen check now covers co-op games' end screens online.
- **The rest of spec 93 comes after** `final-check` is merged (step 3).
- **No plan mode, no stopping to ask.** Where the spec leaves something open, make the call, write it in the PR under **Claude's calls**, and keep going.
- **Questions come last:** one final summary after everything is merged (step 4). It also stands in for `final-check`'s own summary.

## The order

1. **`coop-continue-fix`, now** (spec 93, §1), from the newest `main`:
   - copy this package's files in (the table below) and add spec 93's row to `CLAUDE.md`'s table;
   - apply `docs/mockups/dec25/93-report-once.diff`;
   - add `&redraw=1` to `#debug-minigame`;
   - add §1.5's tests;
   - before the PR: Map & Compass with `&popup=1&redraw=1`, once with the clock run out and once passed with `&demo=1`, both reaching TAP TO CONTINUE;
   - run `npm run lint`, `npx tsc -b` and `npm test`, open the PR, and **merge it as soon as its checks pass.**
2. **Back to `final-check`:** rebase or merge its branch onto the new `main`, and carry on where you stopped. Add to its checks: all nine co-op games played to the end with `&popup=1&redraw=1`, once passed and once failed, each reaching TAP TO CONTINUE, listed in its PR. Merge it when it's done.
3. **`online-continue`** (spec 93, §2): NEW HIKE / CONTINUE on the board, the Continue a Hike window, who plays which place (`src/net/continueHike.ts`, with tests first), `resumed` and the start without Hiker Select or packing, and a joiner's line about their own saves. Merge.
4. **The final summary** (a comment on the last PR, and your last message). It covers both packages: `final-check`'s findings and fixes, what's playable now, every `TODO(wyatt)` added, every Claude's call in one list, and any questions for Wyatt, each with the option you went with.

## What changed

**The bug (spec 93, §1):** online, every co-op game stopped at `MADE IT!` or `TIME'S UP` and never showed its end screen, so nobody could continue.
- **Why:** only the host's copy of a co-op game gives the result. It waits a second after the game ends, but that wait started over every time the screen redrew. The co-op games handed over a new result function on every redraw, and online the screen redraws about twice a second (the connection's ping and its answer), so the wait never ran out.
- **The fix:** the wait starts once, as the game ends, whatever redraws. It's one hook, so it fixes all nine games at once.
- **Checked here:** with the page redrawing twice a second, Map & Compass stuck on `TIME'S UP` before the fix and reached TAP TO CONTINUE after it.

**Continuing a saved online hike (spec 93, §2):**
- **On the settings board,** the Playing Together panel gets `HIKE: NEW HIKE | CONTINUE`.
- **CONTINUE** shows the host's saved online hikes in place of How Hard?: each slot's level, day, biome and players. The picked one shows its day, biome, hikers, length and caps, and its map.
- **Everyone keeps their place:**
  - the same pass gets the same hikers;
  - someone new takes the place of a player who isn't here;
  - a place nobody takes waits as AWAY, as a player who dropped out does.
- **CONTINUE HIKE** goes straight back into the hike, with no Hiker Select and no packing.
- **A joiner who has a saved hike** of their own with the host is told to host a room to play it.
- **The menu's Continue → WAIT FOR PLAYERS** stays as it is.

## What's in it

| File | Goes to | What it is |
| --- | --- | --- |
| `93-co-op-continue-and-resume.md` | `docs/design/` (new) | Spec 93. |
| `93-game-text.md` | `docs/design/` (new) | Its words. |
| `UPDATE-2026-12-25b-co-op-continue.md` | `docs/` (new) | This file. |
| `mockups/93-*.png` (4) | `docs/mockups/dec25/` (new) | The panel's new row, Continue a Hike for the host and for a joiner, and the clearing while continuing. |
| `notes/93-report-once.diff` | `docs/mockups/dec25/` (new) | §1's fix, checked against `main` at `51bac4ad`. |
| `notes/mock93/` | `docs/mockups/dec25/mock93/` (new) | The mock-ups' source and the pictures it draws over. |

**`CLAUDE.md`'s row for spec 93:**

`docs/design/93-co-op-continue-and-resume.md` · Dec 25: co-op games that never ended online (`useReportOnce`'s pause started over on every redraw; it now starts once, as the game ends; `#debug-minigame`'s `&redraw=1` shows that kind of bug on one device), and continuing a saved online hike from the Trailhead (the board's HIKE: NEW HIKE / CONTINUE, the Continue a Hike window, who plays which place in `src/net/continueHike.ts`, `settings.saves` and `resume`, the `resumed` message, no Hiker Select or packing). Words in `93-game-text.md`. **Wins over 87, section 7, for continuing from the Trailhead.**

## Checks

Before each PR: `npm run lint`, `npx tsc -b`, `npm test`.
