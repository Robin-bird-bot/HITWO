# Update notes: Dec 19, pass and play Co-op, Wise II and the night reel

Two specs:
- **72, pass and play Co-op** (below).
- **73, two fixes** (`73-wise-and-the-night-reel.md`):
  - **Wise II** gives what Wise gives at Wise's level (today it always gives +3 and doubled). Guard Dog II and III, Pillow II, and Artist II and III had the same mistake and get the same fix, then a sweep for any more.
  - **The night reel** shows each tile's real value (+2 and +3 at Level 2, not +1s that turn into 2), so the crossed-out `+1 → 3` goes.

## Spec 72

Wyatt asked for a pass and play Co-op mode: two players on one device.
- Three turn orders: Normal, Serpentine, Chosen.
- Hiker Select assigns each hiker slot to a player, and a player's hikers share one color.
- Minigames go turn based with a big PLAYER X TURN screen, split by time where one control plays for everyone (like Dodge), or played together where they're already cooperative (Memory, Safari, Find the Object).
- The final score shows each player's part.

His answers: 2 players; both trail passes get the hike; one shared purse of caps; each player's own counts per score row.

**`72-pass-and-play.md`:**
- **Starting:** Multiplayer → PASS AND PLAY → player 2's pass → How do you take turns? → How Hard? → a slot in player 1's pass.
- **Hiker Select:** a players bar with each player's color from their own pass; each spot's tag names its player and hands it over on a tap; at least one hiker each.
- **Turns:**
  - a phase has a turn per player (Normal, Serpentine), or goes hiker by hiker in the day's order (Chosen);
  - the other player's hikers are dimmed and can't be picked, but can be given items;
  - `DONE · MOM’S TURN`, then END MORNING;
  - the engine checks turns (`state.coop`, `endTurn`, `setDayOrder`).
- **The handoff screen:** a window in the game's style with PASS THE DEVICE, `{PLAYER}’S TURN` and CONTINUE, nothing else. Chosen adds the one hiker who's up. Minigames use the same window in their own look.
- **Only Chosen names a hiker's turn:** in Normal and Serpentine the hiker panel shows the picked hiker's name, not "Mitchell's turn", and the acted count is the current player's hikers.
- **Chosen's order screen** each morning.
- **Minigames,** each set as `together`, `turns` (grouped by player with a handoff) or `time` (each player's part is their hikers' share of the time, frozen and handed off between parts). The first sort of every game is in §7.
- **The score:** the team's board as today, plus a column per player with their hikers' challenges, caps, crafts, injuries and abandoned hikers. Both passes get the hike's caps, unlocks and record.

The words are in `72-game-text.md`. The mock-ups are in `mockups/dec19b/`. `coop-pc-trail.png`, `coop-pc-handoff.png` and `coop-pc-dodge.png` are the real game on a computer with the co-op parts added, and `coop-handoff.png` and `coop-dodge.png` the same on the phone. The `coop-solo-*.png` files are for opening on a phone sideways.

## Files

| In this package | Goes to |
| --- | --- |
| `72-pass-and-play.md`, `72-game-text.md` | `docs/design/` |
| `73-wise-and-the-night-reel.md`, `73-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-19-pass-and-play.md` | `docs/` |
| `mockups/dec19b/*.png` (19: 14 `coop-*`, 5 `reel-*`) | `docs/mockups/dec19b/` |
| `mockups/dec19b/tools/*.txt` (the hand-drawn mock page and the scripts that dressed the real game) | `docs/mockups/dec19b/tools/` |

No new packages and no new tools. The `.txt` is reference only.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/72-pass-and-play.md` | Dec 19: pass and play Co-op, two players on one device. Multiplayer → PASS AND PLAY → player 2's pass → How do you take turns? (NORMAL, SERPENTINE, CHOSEN; remembered on player 1's pass) → How Hard? → player 1's slot (CO-OP WITH name). Hiker Select: a players bar (each player's color from their own pass; no shared color), spot tags name the player and hand it over; a hiker each to start; hikers unlocked on either pass. state.coop (players, order, owner, turn, dayOrder); validateAction refuses the other player's hikers (giving allowed); endTurn and setDayOrder; a turn per player per phase, or hiker by hiker in Chosen; DONE · NAME'S TURN then END MORNING; the turn chip; the hiker panel names the picked hiker (only Chosen says HIKER'S TURN); the acted count is the current player's; the handoff window (PASS THE DEVICE, NAME'S TURN, CONTINUE, nothing else; Chosen adds the hiker; minigames in their own look); Chosen's order screen each morning. Minigames: catalog `coop: together | turns | time`; turns grouped by player with a handoff; time split by each player's share of hikers (part ≥ 5 s, frozen, count-in after CONTINUE); counts by color per player. The score: per-hiker tallies (byHiker, shared caps), the team's board plus a column per player; both passes get the hike. Mock-ups in docs/mockups/dec19b/. |

And a second row:

| `docs/design/73-wise-and-the-night-reel.md` | Dec 19: Wise II gives what Wise gives at Wise's learned level (atLv of hershal-support-t1; +1/+2/+3, doubled from Wise 4), to Hershal and his tile, then every hiker; BALANCE.trails.wiseII removed. Upgrades never read the step below at its top level (58 §11): Guard Dog II/III, Pillow II, Artist II/III fixed, plus a sweep. The night reel: rollOutcomes gives max(points, least) and joins equal values, so tiles and chips show real values; no landed/raised/least line. Mock-ups docs/mockups/dec19b/reel-*.png. |

## Branches, in order (one PR each)

Build these after spec 71's two branches (`phone-memory`, then `select-phone`):
1. **`wise-and-reel`:** spec 73.
2. **`coop-turns`:** spec 72 §1–6.
3. **`coop-games`:** §7.
4. **`coop-score`:** §8.

Spec 65's `together-relay` can come before or after; it doesn't touch this.

## Checking on the iPhone and the computer

1. **Multiplayer → PASS AND PLAY:**
   - pick or make player 2's pass;
   - pick NORMAL;
   - Medium;
   - Hiker Select with three hikers for you and one for player 2, in two colors.
2. **Play a morning:**
   - try tapping player 2's hiker;
   - give them an item;
   - DONE → the handoff → their turn → END MORNING.
3. **Serpentine:** player 2 goes first in the afternoon.
4. **Chosen:** set the order in the morning, and watch the device pass hiker by hiker.
5. **A challenge with both players' hikers on the tile:**
   - a `turns` game (Rock Climb);
   - a `time` game (Dodge: the split bar and the handoff);
   - a `together` game (Memory Puzzle).
6. **Finish or abandon the hike:** the score's columns; both passes' records.
7. **Wise II (spec 73):** with Hershal, learn Wise II while Wise is at Level 1. A hiker on his tile should get +1 XP, not +3 and doubled.
8. **The night reel:** at Level 2 its tiles say +2 and +3, never +1.

## Screenshots for Wyatt

Each beside its mock-up, on the computer at 1600 × 1000 and the phone at 852 × 393:
- the turns screen;
- Hiker Select with a 3 + 1 split;
- the trail in a turn;
- the handoff, in Normal and in Chosen;
- Chosen's order screen;
- Dodge's split timer and its handoff;
- the score.

Also the final minigame table from spec 72 §7.4, the night reel at Levels 2, 3 and 4 beside `reel-after-*.png`, and spec 73's list of upgrades changed.
