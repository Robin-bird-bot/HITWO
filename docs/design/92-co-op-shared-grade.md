# 92. Co-op: one grade for the party, and who added what (December 25)

Wyatt, December 25:

> "Make sure that the group gets a shared grade in Co Op--that way if one player is a dedicated crafter for example, the other players don't fail that grade. But also show how much each hiker/player contributed to each grade on the summit screen."

**Today (spec 72, section 8, and spec 87):** the score board is already the party's. Every row has one letter, and there is one overall grade. Each player's column only shows counts. This spec keeps it that way, makes sure nothing gives a player a grade of their own, and adds how much each player and each hiker added to each row.

Mock-ups: `92-score-by-player.png` (3 players online, Mom crafted nearly everything and the party still has A+ for crafting) and `92-score-by-hiker.png` (the same hike, one column per hiker).

## 1. One grade for the party

- **Every letter and the overall grade are the party's,** in pass and play and online. No player has a letter, an overall grade or a pass/fail of their own, anywhere: the summit screen, the safe board, Past Hikes, the trail recap, or a pass's record.
- **Every player's pass records the party's grade:** the same overall letter in each pass's Past Hike and bests, whoever did what. (Caps and unlocks still go to each pass for its own hikers, as now.)
- **Stamps aren't grades.** Those that count by owner (spec 74) stay as they are.
- **Tests:**
  - a co-op hike where one player's hikers craft every item gets the same Items crafted letter, and the same overall grade, as the same hike with the crafting spread out;
  - every player's pass gets the same overall letter in its Past Hike;
  - nothing in the board's data has a letter per player (`CoopColumn` has counts only).

## 2. Who added what: the summit screen

The board (the summit screen and the safe board, `CoopBoard.tsx`, `SafeBoard.tsx`) gains, in co-op only:

**BY PLAYER / BY HIKER,** a two-way switch under the title (mock-ups). BY PLAYER is first and is what shows first.

- **BY PLAYER:** today's column per player, headed with their chip.
- **BY HIKER:** one column per hiker in party order, headed with the hiker's name on their player's color (with 5 or 6 hikers the chips show the name only).

**In each column, each row** shows the number as today, and for the four rows a player or hiker can add to, their **share** of the party's:

| Row | Number | Share |
| --- | --- | --- |
| Challenges passed | passes `/attempts` (`26 /30`) | their passes ÷ the party's passes |
| Caps collected | their caps; `+{n} shared` in the first column when caps no hiker earned exist | their caps ÷ the party's caps, shared included |
| Items crafted | items they crafted | ÷ the party's crafted |
| Party level | XP they earned (`240 XP`) | ÷ the party's XP |
| Days | `TEAM` | none |
| Injuries sustained, Hikers abandoned | as today (`1 of 2 hikers`) | none (a penalty isn't a contribution) |

- **The share** is a thin bar under the number in the player's color (a hiker's player's color in BY HIKER), as long as the share, and the percent under it (`63%`), rounded. A share of 0 shows an empty bar and `0%`.
- **The party's cell** in those four rows gets a small stacked bar under its number: each column's share in its color, side by side, 2 px apart, with caps no hiker earned as a hatched tan piece at the end.
- **Under the board** (DM Sans), replacing today's line: BY PLAYER: `The grade is the party’s: every letter and the overall grade belong to everyone. Each player’s column shows what their hikers added, and their share of the row.` BY HIKER: `… Each hiker’s column shows what they added, and their share of the row, in their player’s color.`
- **The rows count in** as today (the board's reveal); the bars fill as their row counts in, and the stacked bar after them.
- **Phone layout:** the same switch; with 3 or more columns, the percent goes and the bar stays.
- **Single player:** unchanged (no switch, no shares).

## 3. Counting XP by hiker

`state.score.byHiker` counts attempts, passes, caps, crafted and injuries per hiker today. It gains **`xp`**: what `gainXp` adds to the party for that hiker (after its hooks, the number the log shows). XP that no hiker earned (any `addPartyXp` with no hiker) goes to a new `sharedXp`. Over every hiker, with `sharedXp`, it adds up to the party's XP.

- A save from before this has no `xp` per hiker: the Party level row then shows `TEAM` in every column, as it does today, and no shares. No version bump is needed if `xp` is optional; if one is, bump `SAVE_VERSION` and default to 0.
- `coopColumns` gains `xp` per player, and a sibling `hikerColumns(state)` gives the same per hiker (with `player` and `colorId` from the hiker's owner).

## 4. Words

In `91-92-game-text.md`, under spec 92.

## 5. Tests

- Section 1's three.
- Shares: three players with 26/7/8 passes show 63/17/20; caps with 5 shared show 52/31/11 and the hatched piece; a player with no crafts shows 0%.
- BY HIKER's columns add up to BY PLAYER's for each player.
- XP: a hike's per-hiker `xp` plus `sharedXp` equals the party's XP after a level-up, a night event and a Wonder.
- An old save without `xp`: the Party level row shows `TEAM` and no shares, and nothing throws.

## 6. Claude's calls (for Wyatt to check)

- **Shares only where a hiker adds something:** challenges, caps, crafting and XP. Days stay `TEAM`, and injuries and abandoned hikers keep plain counts, so a penalty never reads as a contribution.
- **Party level's share is XP earned,** since the level is the party's.
- **BY PLAYER shows first;** BY HIKER is one tap away.

## Files in this package for this spec

| In the zip | Goes to |
| --- | --- |
| `92-co-op-shared-grade.md` | `docs/design/` |
| `91-92-game-text.md` (its spec 92 part) | `docs/design/` |
| `mockups/92-score-by-player.png`, `mockups/92-score-by-hiker.png` | `docs/mockups/dec25/` |
