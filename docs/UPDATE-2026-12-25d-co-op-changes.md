# Update: December 25, 2026, part 4 (co-op changes: the late map, DONE and CONTINUE, watching practices, trades, stacked Shadow Puppets, points per player, the tent's flashlight, the turned maze)

**This comes after what you're doing now.** You're in the middle of the general game overview (`final-check`), with `online-continue` after it. Don't pause them. It's written to run start to finish with nobody there:

- **Finish the overview and `online-continue` first,** as planned. Hold their final summary: it comes at the end of this package instead, covering all of it.
  - If you've already finished them and given the summary, start here anyway, and give a second summary at the end of this one.
- **Each PR here starts from the newest `main`,** and merges when its checks pass.
- **No plan mode, no stopping to ask.** Where a spec leaves something open, make the call, write it in the PR under **Claude's calls**, and keep going.
- **Questions come last:** one final summary at the very end (step 9).

## The order

1. **Finish the overview and `online-continue`** (above).
2. **`map-late`** (spec 97, §1 and §2):
   - copy this package's files in (the table below), and add spec 97's row to `CLAUDE.md`'s table;
   - the drawn map gets [15] s, and a late land keeps drawing (`late`), with THE DRAWN MAP IS READY · SHOW IT, which switches by itself at the next phase;
   - a worker error retries once;
   - the first section's land starts during packing and loading.
   - **The recap's blank squares:** reproduce them in an online hike and in a pass and play hike played to the end, then fix what you find (the side lands' give-up, and/or `visited` tiles missing from the record). The recap's lands get the same `late` treatment and start while the score shows.
3. **`done-continue`** (spec 97, §3): the big pulsing DONE at the bottom middle when a player has nothing left to do (online, and pass and play's DONE · NAME'S TURN); the end screen's CONTINUE button, with the waiting line and ticks online; practice's end buttons in the same look.
4. **`practice-watch`** (spec 97, §4): the other players' READY / PRACTICING / CHOOSING strip during a practice, EVERYONE ELSE IS READY, WATCH on the pop-up's READY strip, and the practice feed (only while someone watches).
5. **`trades`** (spec 97, §5): drag from another player's hiker to yours, or TRADE on their details; the trade window; ACCEPT / DECLINE / CHANGE IT with counter-offers; one `trade` action, checked again when it lands. Reach is the same as giving. Online and pass and play. Engine tests first.
6. **`shadow-stacked`** (spec 97, §6): every hand on one spot, checked by the shape (within [12] pixels), the `shows` rule for every part, the new tier ladder, the bot. Logic tests first; `SLOW_TESTS=1 npm test` before the PR.
7. **`coop-points`** (spec 97, §7): `party.pointsBy`, each player's own reel scaled by their share of hikers (rounded up, never 0, the least scaled too), spending only on your own hikers' trees, respec to the owner, older saves split, `SAVE_VERSION`. Engine tests first.
8. **`tent-and-maze`** (spec 97, §8 and §9): Build-a-Tent's flashlight shows the pieces; Lost in the Maze's turned views by seat, the finds in each hiker's color (glowing through the fog), the wild find, and meeting only counting once everyone has theirs.
9. **The final summary** (a comment on the last PR, and your last message). It covers this package, the overview and `online-continue`:
   - what's playable now, and the version it's at;
   - every `TODO(wyatt)` added;
   - every Claude's call in one list;
   - what you found behind the recap's blank squares;
   - any questions for Wyatt, each with the option you went with.

## What changed

**The drawn map (97, §1):**
- **More time:** [15] s before the map shows Classic, not 6.
- **When it's late,** it keeps drawing. Once it's ready, a note says THE DRAWN MAP IS READY with SHOW IT. If nobody presses it, the map switches by itself when the next phase starts.
- **It starts sooner:** the first section draws during packing and the loading screen.

**The trail recap (97, §2):** the blank squares are found and fixed, and the recap's maps also wait and switch in when they're ready.

**DONE and CONTINUE (97, §3):**
- **DONE:** when a player has nothing left to do, DONE moves to the bottom middle, big and gently pulsing. Pressed, it goes back to its spot.
- **CONTINUE:** the end of a minigame has a big CONTINUE button in place of the small TAP TO CONTINUE.

**Practice online (97, §4):**
- **Who's ready:** a practice shows who's READY, PRACTICING or still CHOOSING.
- **Watching:** WATCH on the pop-up opens someone's practice live on your TrailMate.

**Trades (97, §5):**
- **Starting one:** drag something from another player's hiker onto yours, or press TRADE on their hiker. Either opens a trade window.
- **The window:** ask for several things and offer some back.
- **The other player** can accept, decline or change it.
- **Reach:** the same as giving (the same tile, or a Walkie-Talkie).

**Shadow Puppets (97, §6):**
- **One shape:** every hand's shadow falls on the same spot, so the target is one puzzling shape.
- **Any answer that fits:** any hands that make that shape count.
- **The tiers:** one hand each at Tiers I and II, two from III, turned parts from IV, small shifts at V.

**Skill points in co-op (97, §7):**
- **Your own reel:** each player spins their own reel, sized by how many of the party's hikers they have.
- **Your own points:** they're spent only on that player's own hikers.

**Build-a-Tent (97, §8):** the flashlight's beam shows the tent pieces it's on.

**Lost in the Maze (97, §9):**
- **Turned views:** each player's maze is turned a different way, so the landmarks are how you explain where you are.
- **Finds:** each hiker finds 1 or 2 things in their own color first, and one pale wild find counts for anyone. Then everyone meets.

## What's in it

| File | Goes to | What it is |
| --- | --- | --- |
| `97-co-op-changes.md` | `docs/design/` (new) | Spec 97. |
| `97-game-text.md` | `docs/design/` (new) | Its words. |
| `UPDATE-2026-12-25d-co-op-changes.md` | `docs/` (new) | This file. |
| `mockups/97-*.png` (9) | `docs/mockups/dec25/` | The big DONE (computer and phone); CONTINUE and its waiting line; practice's ready strip and watching; the trade window and its reply; stacked Shadow Puppets; the turned maze. |
| `notes/mock97/` | `docs/mockups/dec25/mock97/` (new) | The mock-ups' source (reference only). |

**`CLAUDE.md`'s row:**

- `docs/design/97-co-op-changes.md` · Dec 25: co-op changes after playing. A late drawn map keeps drawing (`late` in `landService.ts`, give-up [15] s, THE DRAWN MAP IS READY · SHOW IT, switches by itself at the next phase, one retry on a worker error, the first section started during packing and loading); the trail recap's blank squares fixed (side lands `late` too, `visited` tiles in the record online); DONE big and pulsing at the bottom middle when a player has nothing left; the end screen's CONTINUE button; practice online shows who's READY / PRACTICING / CHOOSING, and WATCH streams a practice (`watchPractice`, `practiceFeed`); trades between players (drag from their hiker to yours or TRADE; the trade window; ACCEPT / DECLINE / CHANGE IT; `tradeOffer`, `tradeReply`, one `trade` action; reach as giving); Shadow Puppets stacked on one spot, checked by the shape, a new tier ladder; co-op skill points per player (`party.pointsBy`, each player's reel × their share of hikers, rounded up; spending only on your own hikers); Build-a-Tent's flashlight shows pieces; Lost in the Maze's views turned by seat, finds in each hiker's color and a wild find. Words in `97-game-text.md`. **Wins over 89 §4, §7 and §9, 94 §2 and 58 §12.1 where they disagree.**

## Checks

Before each PR: `npm run lint`, `npx tsc -b`, `npm test` (`SLOW_TESTS=1 npm test` for `shadow-stacked`, and for any PR that changes what the slow tests sample).
