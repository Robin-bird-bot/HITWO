# Update, December 9: new hikers' trees, unlocks, gem colors, crafters, and minigame follow-ups

Start from `main` (specs 56 and 57 are merged: PRs #172 to #183), with the `faster-tests` branch merged first (Claude's message of Dec 8: two Vitest projects, trimmed slow tests, a longer Bash wait, and a CLAUDE.md line on running only the changed folders' tests while working).
- The spec is `58-hikers-unlocks-and-crafters.md`.
- The words are `58-game-text.md` (a copy of the Game Text doc's **New: Dec 9, Hikers and unlocks** tab).

**What it is:**
- **New hikers' trees** (they lose WIP): Nathan (Singer, Strong Starter, Software Engineer), Mitchell (Soccer Player, Customer Service Voice, Wine Tasting), Leah (Short and Tiny, Chiropractic Assistant, Acts of Service), and Prepared Wink (Coming Prepared, Always Prepared, Follows the Instructions; four tiers each).
- **Tree changes:** Wywee's third tree (Hike and Seek, Seeker), Madeline's Therapist reworked, Wyatt's Game Sight reworked, Grandpa Wink's shelter Architect tree in place of his Packer tree, Erin's third tree (Recycler, Instructor).
- **Rules for every tree:** Entertainer is only for Morale (Pearl's Pharaoh becomes Support); upgrade steps' words follow the levels you've learned, not the top level; at least min(level, 5) skill points a level-up; a hiker who crafts 5 items of a type at a tier can craft that type a tier higher.
- **Unlocks:** Golden cards need a P with the hiker in the party, Prismatic cards need all 3 repeats (the starters join the packs to make that possible), and a new **Nightmare** card (black and red, a red portrait) needs a Black Diamond summit with them. Four flags (Golden, Diamond, Black Diamond, Prismatic) and three TrailMate colors (Prismatic, and new Golden and Nightmare) unlock by achievements. Anything already bought stays.
- **Gem colors:** Diamond, Emerald, Ruby, Sapphire, Amethyst, Topaz, Opal, Onyx, with Gold's shine.
- **Minigames** draw hikers in their party colors, moving for the animated ones.
- **Minigame follow-ups:** Rafting steers by paddle strokes (the raft keeps drifting); Snagged Pack fills every cell from Tier III and shows the answer after a fail; in Berry Patch anyone picks any berry (it counts for its color's hiker), a hiker whose share is filled passes and leaves, and a caught hiker's berries go to the others.
- **The Nightmare card** has a red pixel fire in its window (in place of the mountains) and, fainter, behind the card.

**Not in this update:** Showqueen Gdog's trees, and other unlockable cosmetics.

## Files

| In the zip | Goes to | What |
|---|---|---|
| `58-hikers-unlocks-and-crafters.md` | `docs/design/` | The spec |
| `58-game-text.md` | `docs/design/` | The words |
| `UPDATE-2026-12-09-hikers-and-unlocks.md` | `docs/` | These notes |
| `mockups/cards-unlocks-devices.png` | `docs/mockups/dec9/` | Golden, Prismatic and the new Nightmare card with their locks; their portraits in the game; the four TrailMate colors |
| `mockups/nightmare-card.gif` | `docs/mockups/dec9/` | The Nightmare card moving (its fire, embers and glow) |
| `mockups/gem-colors.png`, `gem-colors-try.png` | `docs/mockups/dec9/` | The eight gems in the shop, and on Hiker Select, a party frame, tokens and the Party Color flag |
| `mockups/flags-unlockable.png` | `docs/mockups/dec9/` | The four flags you unlock, one earned and three locked |
| `mockups/minigame-colors.png`, `minigame-colors.gif` | `docs/mockups/dec9/` | Rope Swing and Berry Patch with gem-colored hikers; Fiery, Gold and Prismatic hikers moving through their colors |
| `mockups/tools/zzUnlocks.tsx` | `docs/mockups/dec9/tools/` | The throwaway route that drew the cards, portraits and TrailMates: its `.nm`, `.pn` CSS, `tintOver` and `useFire` are the Nightmare look (58 §15); `GOLDEN` and `NIGHTMARE` are the TrailMates (58 §17) |
| `mockups/tools/player-colors-preview.html` | `docs/mockups/dec9/tools/` | The preview page (gems' CSS and Party Color pixels, the unlockable flags and their motion) |
| `mockups/tools/unlock-flags.ts.txt` | `docs/mockups/dec9/tools/` | The four flags' patterns, letters and motion, ready for `src/content/flags.ts` |
| `mockups/tools/frames.js`, `nightmare-gif.js` | `docs/mockups/dec9/tools/` | Take a run of screenshots for a GIF |

**CLAUDE.md's table, add:**

`| docs/design/58-hikers-unlocks-and-crafters.md | Dec 9: trees for Nathan, Mitchell, Leah and Prepared Wink (treesDec9.ts; repeatable levels; ItemInstance.madeBy); Wywee's third tree, Madeline's Therapist, Wyatt's Game Sight, Grandpa Wink's Architect tree (in place of Packer), Erin's Recycler; Entertainer only for Morale (Pharaoh to Support); upgrade words from learned levels (no _TOP in words); at least min(level, 5) skill points; 5 crafts of a tier teach the next (hiker.crafted); unlocks kept on pass.unlocks (Golden card: a P; Prismatic: 3 repeats, starters in packs; new Nightmare card: a Black Diamond summit; Golden, Diamond, Black Diamond, Prismatic flags; Prismatic, Golden, Nightmare TrailMates; PastHike.minigameFails, record.tierVWins); eight gem colors with shine; minigames in party colors (useMinigameColor); Rafting paddle strokes, Snagged Pack fill from Tier III and the answer after a fail, Berry Patch's any-color picking with recoloring on a catch; the Nightmare card's pixel fire. Mock-ups in docs/mockups/dec9/. |`

## Branches

1. `tree-rules` (58 §10–12).
2. `new-hikers` (58 §1–4).
3. `tree-changes` (58 §5–9).
4. `unlocks` (58 §13–17).
5. `gems-and-minigame-colors` (58 §18–19).
6. `minigame-follow-ups` (58 §20–22).

The saving changes (58 §23) go with whichever branch first needs each field.

While working, run only the tests for the folders you change; before each PR: `npm test`, `npx tsc -b`, `npm run lint`.

## Screenshots for Wyatt

- **Trees:** each new hiker's Skill Trails window with a step of each tree learned; Wywee's, Madeline's, Wyatt's, Grandpa Wink's and Erin's changed trees; an upgrade step's words with the step below at Level 1 and then at its top.
- **Crafting:** the craft tab's `3 OF 5 TO TIER II`, and the banner when it's reached; a level-up wheel showing `2 → 4`.
- **Unlocks:**
  - the Card Art tab with Golden locked and earned (and the Nightmare card's fire), Prismatic at `REPEATS 2 OF 3`, and the Nightmare card, beside `cards-unlocks-devices.png` and `nightmare-card.gif`;
  - a party frame and token with a Nightmare card shown;
  - the FLAGS and TRAILMATE categories with locked and earned ones, beside `flags-unlockable.png`;
  - the pass notice for an unlock;
  - a pack opening with a starter as a repeat.
- **Gems:** the PLAYER COLORS category with the gems, and Hiker Select with four gems on, beside `gem-colors.png`.
- **Minigames:** a minigame in a hike with gem and Fiery hikers, beside `minigame-colors.png`; the Gallery's hikers in the pass's colors.
- **Follow-ups:** a short recording of Rafting threading a chute's gap with strokes; Snagged Pack at Tier III, and the answer after a fail; Berry Patch right after a catch (berries changing color), and a hiker passing from someone else's picking.
