# Update: December 25, 2026, part 3 (priority: practice, jigsaw postcards, the version, injuries, cashing out, and online movement games)

**Pause what you're doing and do this package first.** You're in the middle of a general game overview (the overnight package's `final-check`). Wyatt wants this in before it. It's written to run start to finish with nobody there:

- **Pause the overview.** Commit what you have on its branch as it is (a work-in-progress commit is fine). Don't open or merge its PR yet.
- **Each PR here starts from the newest `main`** and merges when its checks pass. None of them touches the overview's branch.
- **Then go back to the overview** where you stopped (rebase or merge it onto the new `main`), and carry on with the rest of part 2's order after it (`online-continue`).
- **No plan mode, no stopping to ask.** Where a spec leaves something open, make the call, write it in the PR under **Claude's calls**, and keep going.
- **Questions come last:** one final summary at the very end, after the overview and `online-continue` too (step 11).

## The order

1. **Pause the overview** (above).
2. **`version-widget`** (spec 94, §1):
   - copy this package's files in (the table below);
   - add specs 94, 95 and 96's rows to `CLAUDE.md`'s table, and the "Versions" note under "How to work";
   - add `src/config/version.ts` (`major: 1` on its own line, `title: 'Online co-op'`), `versionMinor()` in `vite.config.ts` with §1.3's git commands, and `fetch-depth: 0` in `ci.yml`;
   - add the box on the menu, and the version in Play Together's Details panel.
   
   Its merge is **B1**.
3. **`injuries-by-level`** (spec 95, §1, §2, §4): the `injuryRaiseTo` level knob (Easy 7, Medium 6, Hard and Black Diamond 5), never past a stat's maximum, Custom's BACK UP TO dial, and every negative condition cleared on an injury. Engine tests first.
4. **`cash-out`** (spec 95, §3): the `cashOut` action and `state.cashedOut`, CASH OUT in the slots window and the hike's menu, the confirm, the usual abandoned end, Past Hikes' CASHED OUT, and `SAVE_VERSION`.
5. **`practice`** (spec 94, §2): CLICK TO PRACTICE on the pop-up's demo, the practice with RESTART and EXIT, its end screen, the limits by level (Easy none, Medium 3, Hard 1, Black Diamond no practice, Custom's dial), and online's `practice` message. Nothing a practice does may reach the engine or the save.
6. **`postcards-jigsaw`** (spec 94, §3): Picture Puzzle's jigsaw pieces, outlines at Tiers I and II, turned pieces and 6 × 6 / 7 × 7 at Tiers IV and V, and the bot and online with turns. Logic tests first; `SLOW_TESTS=1 npm test` before the PR.
7. **`station-roles`** (spec 96, §3): STATION / CAMERAS in the Abandoned station's online Line up (one camera player at most, or none), and the camera player's SOUND lure.
8. **`ghost-maps`** (spec 96, §1): the `ghost` way, and Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff and Firefly Catch on one map with the others see-through.
9. **`hailstorm-together`** (spec 96, §2): Hailstorm online as one shared field, everyone protecting each other, more hail with more players.
10. **Back to the overview,** then `online-continue` (part 2's order). The overview's screen check covers this package's screens too.
11. **The final summary** (a comment on the last PR, and your last message). It covers this package, the overview and `online-continue`:
    - what's playable now, and the version it's at (`B1.8`, say);
    - every `TODO(wyatt)` added;
    - every Claude's call in one list;
    - any questions for Wyatt, each with the option you went with.

## What changed

**The version on the menu (94, §1):**
- **The box:** bottom left, the version in gold (`B1`, `B1.1`, `B1.2`...) and the update's title under it (`ONLINE CO-OP`).
- **How it counts:** every merge adds one by itself. A big update changes `major` and `title` in `src/config/version.ts` (the next is co-op bots or versus mode).

**Practice (94, §2):**
- **Starting:** click the TrailMate's demo in a challenge's pop-up to play it for practice, with the same game, Tier, hikers and Prepare picks, a new layout each time, and nothing spent.
- **During:** RESTART and EXIT on the side buttons.
- **The end:** PRACTICE AGAIN or BACK TO PREPARE.
- **How many, for each challenge:** no limit on Easy, 3 on Medium and the Daily, 1 on Hard, none on Black Diamond. Custom has a dial.

**Torn Postcards (94, §3):**
- **The pieces:** jigsaw pieces with tabs and holes, and flat outside edges.
- **Tiers I and II** show each empty cell's outline.
- **From Tier IV,** pieces start turned (R, right-click or TURN), and the grids grow to 6 × 6 and 7 × 7.

**Injuries (95, §1–2):**
- **By level:** an injury brings stats below 7 back up to 7 on Easy, 6 on Medium and the Daily, and 5 on Hard and Black Diamond. It never goes past a stat's maximum. Custom has a dial.
- **Bad conditions:** an injury clears every one first (Dejected, Burning and the rest).

**Cashing out (95, §3):** an unfinished hike can be cashed out from the slots window or the hike's menu instead of deleted.
- It ends there as abandoned and pays what an abandoned hike at that point pays (the share of the trail climbed).
- Past Hikes marks it CASHED OUT.

**Online movement games (96):**
- **One map:** Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff and Firefly Catch put everyone on the same map, with the others see-through.
- **Hailstorm:** one shared clearing, where everyone protects each other, with more hail for more players.
- **The Abandoned station:**
  - its Line up picks STATION or CAMERAS for each player (one on cameras at most, or none);
  - the camera player gets a SOUND lure: bears within two rooms come to the room they're watching and stand confused for a second, every 5 to 10 s by Tier.
- **Rock Climb and Sketchy Bridge** stay side by side.

## What's in it

| File | Goes to | What it is |
| --- | --- | --- |
| `94-practice-postcards-and-version.md` | `docs/design/` (new) | Spec 94: the version, practice (with its limits), jigsaw Torn Postcards. |
| `94-game-text.md` | `docs/design/` (new) | Its words. |
| `95-injuries-and-cash-out.md` | `docs/design/` (new) | Spec 95: injuries by level, injuries clear bad conditions, cashing out. |
| `96-online-movement-games.md` | `docs/design/` (new) | Spec 96: the `ghost` way, Hailstorm together, the Abandoned station's roles and sound lure. |
| `95-96-game-text.md` | `docs/design/` (new) | Their words. |
| `UPDATE-2026-12-25c-practice-tuning-and-online-games.md` | `docs/` (new) | This file. |
| `mockups/94-*.png` (8), `mockups/96-station-lineup.png` | `docs/mockups/dec25/` (new) | The version box; practice's pop-up, playing and end; Torn Postcards at Tiers I, III, IV and V; the station's Line up. |
| `notes/mock94/` | `docs/mockups/dec25/mock94/` (new) | The mock-ups' source (`jigsaw.py`, `practice.py`, `version.py`, `roles.py`) and the screenshots and photos they draw over. |

**`CLAUDE.md`'s rows:**

- `docs/design/94-practice-postcards-and-version.md` · Dec 25: the version on the menu (`B{major}.{minor}`, bottom left, with the update's title; `src/config/version.ts` holds `major` and `title`, and the build counts the minor as the merges since `major` last changed: `versionMinor()` in `vite.config.ts`, `fetch-depth: 0` in CI); practice before a minigame (click the pop-up's demo; RESTART and EXIT on the TrailMate's side buttons; PRACTICE PASSED/FAILED with PRACTICE AGAIN and BACK TO PREPARE; `practiceSeed`; limits by level as `practices` in `DifficultySettings`; nothing reaches the engine; online's `practice` message); Torn Postcards' jigsaw pieces (Picture Puzzle: tabs and holes from the seed, `shapeOf`, outlines at Tiers I and II, turned pieces and 6 × 6 / 7 × 7 at Tiers IV and V, `turn`). Words in `94-game-text.md`. **Wins over 13 §3 for Picture Puzzle, and over 20 for clicks on the demo.**
- `docs/design/95-injuries-and-cash-out.md` · Dec 25: an injury brings stats back up by level (`injuryRaiseTo` in `DifficultySettings`: Easy 7, Medium 6, Hard and Black Diamond 5; never past `statMax`; Custom's BACK UP TO dial) and clears every negative condition first; cashing out a hike (`cashOut`, `state.cashedOut`, CASH OUT in the slots window and the hike's menu, paid as abandoned, Past Hikes' CASHED OUT). Words in `95-96-game-text.md`. **Wins over 59 for the stat raise.**
- `docs/design/96-online-movement-games.md` · Dec 25: the `ghost` way (one map, the others at 40% from `pos`; Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff, Firefly Catch); Hailstorm online as one shared field (`live`, rounds by line place, more stones per hiker); the Abandoned station's STATION / CAMERAS picks in Line up (`MgFrame.roles`) and the SOUND lure. Words in `95-96-game-text.md`. **Wins over 88 §3–4 for these games.**

**`CLAUDE.md`'s Versions note (under "How to work"):**

- Every merge to `main` is the next version by itself (`B1.3` → `B1.4`). Nothing to bump.
- A big update (Wyatt says which) changes `major` and `title` in `src/config/version.ts` in its first PR; that merge is `B{major}`.

## Checks

Before each PR: `npm run lint`, `npx tsc -b`, `npm test`.
