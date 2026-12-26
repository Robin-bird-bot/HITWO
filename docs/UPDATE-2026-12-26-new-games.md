# Update: December 26, 2026 (six new games: Sun Spark, Tumble Box, Water Filter, Clear the Trail, TLC Needed, Bear Breakfast)

The game is at B1.16, with nothing running. This package is the next thing to do, start to finish, with nobody there:

- **Each PR starts from the newest `main`,** and merges when its checks pass.
- **No plan mode, no stopping to ask.** Where the spec leaves something open, make the call, write it in the PR under **Claude's calls**, and keep going.
- **Questions come last,** in one final summary (step 8).
- **Versions:** keep counting. Don't change `version.ts`: Wyatt keeps B2 for co-op bots or versus mode.

## The order

1. **`sun-spark`** (spec 98, §1 and §2):
   - copy this package's files in (the table below), and add spec 98's row to `CLAUDE.md`'s table;
   - build what the four puzzle games share (§1: the bank format, the answer playing out after a fail, UNDO and RESTART), then Sun Spark itself;
   - write its bank maker, `tools/sun-spark/gen.mjs`, and make the bank.
2. **`tumble-box`** (§3), with its online bank for 2 to 4 hikers.
3. **`water-filter`** (§4).
4. **`clear-the-trail`** (§5), with its online bank by player count and the big boulder.
5. **`tlc-needed`** (§6):
   - the TrailMate, the parts and the Repair Manual's pages, word for word from `98-game-text.md` §6;
   - one device with the 3 to 5 second switch (Wyatt's);
   - two devices online, with roles from Line up;
   - TLC Needed and Bear Breakfast added to the games pair tiles pick from.
6. **`bear-breakfast`** (§7).
7. **`new-game-posters`** (§9): the six stand-in posters in this package, their keys in `POSTER_KEYS`, the poster tests' counts, and `ASSETS.md`.
8. **The final summary** (a comment on the last PR, and your last message):
   - what's playable now, and the version it's at;
   - every `TODO(wyatt)` added;
   - every Claude's call in one list;
   - how hard each game turned out for the bots at each tier;
   - any questions for Wyatt, each with the option you went with.

## What changed

- **Sun Spark** (a challenge, every biome): bounce the sun off mirrors and through the magnifying glass to light the tinder. Click near a side of a piece to move it a square that way; click a mirror's middle to flip it.
- **Tumble Box** (a challenge, every biome): tilt a ranger's puzzle box. Everything loose slides, so slide over every acorn and drop out the hatch. Bears from Tier III.
- **Water Filter** (a challenge, every biome): pour until each hiker's canteen holds only their own colored water. Muddy water goes through the filter cup from Tier III.
- **Clear the Trail** (a challenge, every biome): push boulders into holes and logs across the creek, then walk out. Online, the big boulder needs two hikers pushing.
- **TLC Needed** (a challenge from Tier II, every biome, and a co-op game online): fix the broken TrailMate with the Repair Manual.
  - **On one device,** a button at the bottom switches between them, with a slow 3 to 5 second animation that costs time.
  - **Online,** one player has the TrailMate and the other the manual.
- **Bear Breakfast** (a co-op game, online only): cook and serve breakfast to bears in a little camp kitchen before they get grumpy, like Overcooked.
- **Six stand-in posters,** until Wyatt draws real ones.

## What's in it

| File | Goes to | What it is |
| --- | --- | --- |
| `98-new-games.md` | `docs/design/` (new) | Spec 98. |
| `98-game-text.md` | `docs/design/` (new) | Its words, and the Repair Manual's pages. |
| `UPDATE-2026-12-26-new-games.md` | `docs/` (new) | This file. |
| `mockups/98-*.png` (8) | `docs/mockups/dec26/` (new) | One per game, the one-device TLC switch, and the posters' contact sheet. |
| `notes/mock98/` | `docs/mockups/dec26/mock98/` (new) | The mock-ups' drawing code and the posters' scenes (reference only). |
| `tools/art/dec26-new-game-posters.py` | `tools/art/` (new) | Makes the stand-in posters. |
| `public/assets/posters/*.webp` (6) and `thumb/*.webp` (6) | `public/assets/posters/` and `thumb/` (new) | The stand-in posters. |

**`CLAUDE.md`'s row:**

- `docs/design/98-new-games.md` · Dec 26: six new games in the LCD greens.
  - **Four puzzle challenges in every biome,** each playing boards from a solved bank (`tools/<game>/gen.mjs` → `puzzles.ts`, the answer played after a fail):
    - Sun Spark (`sunSpark`: mirrors, the magnifying glass, prisms, clouds; click near a side to move a piece, the middle to flip a mirror);
    - Tumble Box (`tumbleBox`: tilt and slide, acorns and the hatch, thorns, crates, crumbling ledges, bears);
    - Water Filter (`waterFilter`: each hiker's water into their own canteen, creek canteens, muddy layers and the filter cup);
    - Clear the Trail (`clearTrail`: push-only boulders, holes, logs across creeks; online, a big boulder for two).
  - **TLC Needed** (`tlcNeeded`): the TrailMate's parts and the Repair Manual (its pages in `98-game-text.md` §6).
    - On one device, a switch of [3] to [5] s that costs time.
    - On two devices online, a fixer and a reader, and it can pair.
  - **Bear Breakfast** (`bearBreakfast`): a co-op game, a camp kitchen and bears' orders (`hostWorld`).
  - Six stand-in posters (`tools/art/dec26-new-game-posters.py`). Words in `98-game-text.md`.

## Checks

Before each PR: `npm run lint`, `npx tsc -b`, `npm test` (`SLOW_TESTS=1 npm test` when a bank's tests sample).
