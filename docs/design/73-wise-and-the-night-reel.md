# 73. Wise II follows Wise, and the night reel shows what it gives (Dec 19)

Wyatt:

> "Hershal's Wise II is supposed to be based on the level of his Wise I, the only difference it makes is that it works for other hikers rather than just himself. So if Hershal's Wise I is only at level I, then it should not add 3 and double every hiker's XP."
>
> "Let's change the points wheel at night to display the min values and no lower. So instead of showing a bunch of +1 on level 2-3, it will show the actual values instead."

**One branch, `wise-and-reel`, one PR.** It's small and touches nothing in spec 72, so it can go before `coop-turns`.

**Mock-ups:** `docs/mockups/dec19b/reel-*.png`. They're screenshots of the real reel, taken with section 3's change tried in a scratch copy. The `before` ones are today's game.

## 1. Wise II gives what Wise gives, at Wise's level

### Today

- **Wise** (`hershal-support-t1`) gives Hershal +[1] / +[2] / +[3] XP, and at Level 4, +3 and then doubled.
- **Wise II** (`hershal-support-t2`) upgrades it, so it takes Wise's badge, and Wise's own hook stops running.
  - Wise II's hook (`WISE_BOOST` in `src/content/trails/effects.ts`) always gives +[3] and then doubled. That's Wise at its top level, whatever level Wise is at.
  - It gives this to Hershal and his tile at Level 1, and to every hiker at Level 2.
- **The result:** with Wise at Level 1, learning Wise II takes every covered hiker from +1 to +3 and doubled.

### The fix

- **The amount:** Wise II gives each covered hiker what Wise gives at **the level Hershal has Wise at**: `atLv(ctx, WISE, B.wise.xp)` more, and doubled only from Wise's Level 4. `ctx.self` is Hershal in all three hooks (`modifyXp`, `modifyTileXp`, `modifyPartyXp`), so the same helper works for each.
- **Who it covers** doesn't change:
  - Level 1: Hershal and every hiker on his tile;
  - Level 2: every hiker.
- **Hershal gets it once,** as today.
- **Raising Wise still works after Wise II,** and raises what Wise II gives.
  - `learnReason` allows it today (a learned step with levels left is pressed again).
  - Check that the Skill Trails window still lets you press Wise once Wise II is learned, on the computer and the phone.
- **Remove** `BALANCE.trails.wiseII.xp`. Nothing else reads it.

**What a covered hiker gets for 2 XP:**

| Wise's level | Today, with Wise II | After |
| --- | --- | --- |
| 1 | 10 | 3 |
| 2 | 10 | 4 |
| 3 | 10 | 5 |
| 4 | 10 | 10 |

### The words

- **Wise II's words follow Wise's level**, with the `LevelOf` pattern from spec 58 §11 (as `hyperIIText` in `treesDec5a.ts` does). The words are in `73-game-text.md`.
- **They say that raising Wise raises it,** so players know Wise is still worth points.
- **`changed`** (the highlighted words) stays `Hershal or a hiker on his tile` and `any hiker`.

## 2. The same mistake in three more paths

**The rule:** spec 58 §11 made it a rule that "Trait Tier upgrades and upgrade text should not assume the player has maxed out the previous perk." It fixed the words, and said the game itself already used the learned level. These upgrades from spec 44 don't: they read the step below at its **top** level, like Wise II.

| Upgrade | Who | Reads at the top level | Should read |
| --- | --- | --- | --- |
| Guard Dog II, Guard Dog III | Hershal | `GUARD_TOP`: the [75%] shield | Guard Dog's shield at its learned level |
| Pillow II | Sinjon | `pillowTop()`: Pillow's top chance | Pillow's chance at its learned level |
| Artist II, Artist III | Erin, Catie | `flipsTop` and `qualityTop` | Artist's flips and Artist II's Quality at their learned levels |

**For each:**
- The effect reads `atLv` of the step it upgrades.
- The words follow, with `LevelOf`: today they read `GD_FULL`, `PILLOW_FULL`, and Artist's Level 2 and Artist II's Level 2 in `trees.ts`.
- The trees.ts comment that says Guard Dog II and III shield "at Guard Dog's last level whatever level it was learned at" goes.

**Then a sweep:**
- Look through every `effects*.ts` file for an upgrade's hook that reads a step's last level (`.length - 1]`, `_TOP`, `_FULL`, or a fixed number where the step below has levels), and fix it the same way.
- List every one you change in the PR.
- **Leave a step alone** when its own spec says it works at a fixed number on purpose. Name those in the PR for Wyatt.

**This is Claude's call** (section 4): it's the rule Wyatt already gave, but it lowers what some upgrades give a hiker who hasn't raised the step below.

## 3. The night reel shows what each tile gives

### Today

- **The odds:** a level's points come from a band in `BALANCE.trails.levelRoll.bands` (Level 2: +1 70%, +2 22%, +3 8%).
- **The least:** a roll below the level's least gives the least (`leastPoints`: the level reached, up to 5).
- **The reel and its chips show the band's numbers,** so at Levels 2–3 most tiles say +1, and a landing on one reads `+1 → 3 SKILL POINTS!` with `Level 3 gives at least 3 points.`
- Mock-ups: `reel-before-level2.png`, `reel-before-level3-landed.png`.

### The fix

**`rollOutcomes(level)` gives each points outcome its real value**, `max(points, leastPoints(level))`. Outcomes that end up with the same value join into one, and their chances add.

| Level | Today's chips | After |
| --- | --- | --- |
| 2 | +1 65%, +2 20%, +3 7.4% | +2 85%, +3 7.4% |
| 3 | +1 32%, +2 42%, +3 16%, +4 2.8% | +3 90%, +4 2.8% |
| 4 | +1, +2, +3, +4 | +4 93% |
| 5 and up | +2 to +5, or +3 to +5 | +5 93% |

Bonus XP (6%) and the free trinket (1.5%) don't change.

**Everything that reads the list follows:**
- the strip's tiles;
- the chips;
- the colors (by the joined chance: +2 at Level 2 is Common, not Uncommon);
- the landing sound;
- `bandWords` (it already uses the least).

**The roll itself lands the same.**
- The joined values are the lowest ones, so they sit together at the start of the list, and the cut-offs for the rest don't move. The same seed and actions give the same points.
- A forced roll (debug) of a number below the least lands on the least: `forced` already picks the nearest.

**The crossed-out number goes:**
- No roll lands below the least any more, so `levelRoll` events stop setting `landed`.
- Remove `resultWords`' `raised` and `least`, the `<s>` stamp in `LevelReel.tsx`, the tile's `crossed` look, and the `.least` line.
- Keep `landed` optional in the event's type, so old saves still load. Their log only shows on that night's recap, which is already over.

**Unchanged:**
- **Wise III's points** stay on the stamp as `+1 WISE` next to the result, not on the tiles. They're Hershal's, and the stamp credits him.
- **The bands' numbers.** Keep them, with their `TODO(wyatt)`. Section 4 asks Wyatt whether to change them.

**Mock-ups:** `reel-after-level2.png` (spinning), `reel-after-level3-landed.png`, `reel-after-level4.png`.

## 4. For Wyatt

1. **From Level 4, every points roll gives the same.** Every band's numbers are at or under the least from Level 4 up, so the points part of the reel is a single +4, then +5 (`reel-after-level4.png`). That was already true; the reel just showed +1s and +2s that turned into +4. If you want a chance at more, the bands could start at each level's least, for example Level 4: +4 60%, +5 30%, +6 10%.
2. **Section 2 lowers some upgrades,** for hikers who learned them before raising the step below. A hiker with Guard Dog at Level 1 and Guard Dog II gets a 15% shield, not 75%. The PR lists every upgrade it changes.

## 5. Tests

**Wise II** (in `hikers12g.test.ts`, replacing "Wise II: every hiker on his tile, then every hiker"):
- with Wise at Level 1 and Wise II, Hershal and a hiker on his tile get 3 for 2, and a hiker elsewhere gets 2;
- raising Wise to 2, 3 and 4 gives 4, 5 and 10;
- Wise II at Level 2 covers a hiker elsewhere;
- Hershal is never counted twice.

**Section 2:** for each upgrade fixed, the step below at Level 1 gives Level 1's number, and at its top level the top number. One test per upgrade is enough.

**The reel and the roll:**
- `rollOutcomes(2)` is +2 and +3, and `rollOutcomes(4)` is +4 only, each with Bonus XP and the trinket;
- the chances still add up to 1;
- the same seed lands the same points as before the change, for Levels 1–8;
- a forced 1 at Level 3 gives 3 with no `landed`;
- Wise III still adds on top.

**Tests that check today's look and change with it:**
- in `levelRoll.test.ts`: "the odds", "points: the party gains them", "reaching Level 3, a roll of 1 gives 3", "Level 8: a roll of 3 gives 5", "a roll at or above the least is as it lands";
- in `reel12g.test.ts`: "a chip for each outcome", "rarity colors by chance", "landing sounds", "is drawn from the roll's own odds".

## 6. Checking

- **Wise:** a hike with Hershal. Learn Wise II with Wise at Level 1, and check the XP in the trail log for him and a hiker on his tile. Then raise Wise and check again.
- **The reel:** use the debug level-up at Levels 2, 3 and 4, on the computer and the phone. Put screenshots beside `reel-after-*.png` in the PR.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `73-wise-and-the-night-reel.md`, `73-game-text.md` | `docs/design/` |
| `mockups/dec19b/reel-*.png` (5) | `docs/mockups/dec19b/` |
