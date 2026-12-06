# Update, December 5 (evening): the tutorial, the Gallery menu, locked hikers, the Team Builder, Hiker Dice and reward crates

Start from `main` with the December 5 update merged (PRs #95–#104). The spec is `49-tutorial-gallery-and-rewards.md`; the words are `49-game-text.md` (a copy of the Game Text doc's **New: Tutorial update** tab).

**This is a rough build** for Wyatt's friend to test: everything should work and be explained, but nothing needs polish.

The changes:
- **The Gallery menu:** Gallery opens a chooser (Minigames, Patches, Art). Art shows the posters of cards seen in hikes, with the rest blacked out.
- **The TrailMate's buttons** stop a game in the Minigame Gallery (only there).
- **Locks:**
  - six hikers open from the start;
  - the others with Skill Trails are Locked and open with **Character Keys** (∞ until the Shop sells them);
  - hikers without trails are **WIP**.
- **The Team Builder:** pick a lineup of classes (pre-made or your own) and get a random open hiker for each.
- **Hiker Dice:** a new push-your-luck opportunity.
- **Reward crates** after challenge spaces (replacing the old random reward), and **extreme challenge spaces** in dark crimson.
- **55 posters** on their cards, the cards renamed to their titles, and two ribbon fixes.
- **The tutorial,** taught by Ranger Finn: ten lessons, a Full Tutorial, text boxes, highlights, arrows, set-up game states, and a progress rail to jump around.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `49-tutorial-gallery-and-rewards.md` | `docs/design/` | The spec |
| `49-game-text.md` | `docs/design/` | The words |
| `UPDATE-2026-12-05-tutorial.md` | `docs/` | This file |
| `art/posters/*.webp` (55) | `public/assets/posters/` | The posters, 1200 × 1800, named `<card id>.webp` or `<card id>--<version>.webp` |
| `art/tutorial/ranger-finn.png` | `public/assets/tutorial/` | Ranger Finn, transparent, 465 × 800 |

- **The sound manifest:** add `ui.unlock` (a placeholder from the existing sounds), plus crate sounds: `ui.crateDrop`, `ui.crateOpen` (placeholders are fine).
- **CLAUDE.md's table, add:**

  `| docs/design/49-tutorial-gallery-and-rewards.md | The tutorial and more (Dec 5, evening): the Gallery chooser and the Art poster wall (seenCards), the TrailMate STOP in the Minigame Gallery, locked/WIP hikers and Character Keys, the Team Builder, Hiker Dice, reward crates after challenge spaces, extreme challenge spaces, the 55 posters with version posters and the cards renamed to their titles, ribbon fixes, and the tutorial (Ranger Finn, lessons, steps, highlights, the progress rail). |`

## Branches

Each is a PR of its own, in this order:

1. **`posters-and-names`:** section 8: the posters, `posterFor`, the renames with ids kept, version names, and the ribbon fixes. Small; do it first so everything after shows the posters.
2. **`gallery-menu`:** sections 1 and 2: the chooser, the Art wall with `seenCards`, and the TrailMate STOP.
3. **`hiker-locks`:** section 3: locks, WIP, keys.
4. **`team-builder`:** section 4.
5. **`hiker-dice`:** section 5, with the Line Up's SIT OUT.
6. **`crates-and-extreme`:** sections 6 and 7.
7. **`tutorial`:** section 9. Split it if it gets big:
   - (a) the controller, steps, text boxes, highlights, arrows, the rail and the Tutorials window, with lessons 1–4;
   - (b) lessons 5–10 and the script export.

   The tutorial teaches what 1–6 add, so it goes last.

After each PR: `npm test`, `npx tsc -b`, `npm run lint`. Raise `SAVE_VERSION` with a migration wherever saved state changes.

## Decisions

Section 12 of the spec splits Wyatt's from Claude's calls. **Wyatt's answers this time:**
- The Gallery's options are Minigames, Patches and Art. Art shows the seen posters, the rest blacked out.
- The crates replace the old challenge-space reward.
- Cards take their posters' titles and keep the name ribbon.
- The tutorial is only offered from the menu.

## Screenshots for Wyatt

- The Gallery chooser, and the Art wall with some posters seen and some blacked out, plus a poster opened big.
- A Gallery game with the STOP tag on a TrailMate button.
- Hiker Select with Locked and WIP cards, key mode, and an unlock halfway through.
- The Team Builder: the lineups, a class being dragged, and a picked team.
- Hiker Dice: the face row with two red faces, a hiker's pot, a purple face, and SIT OUT on the Line Up.
- The reward crates: dropping, two hikers' picks in their colors, and opened with the golden glow.
- An extreme space on the map, and its card's EXTREME · +3 TIERS.
- Cards with posters: a version poster (Traffic Crossing), a long name shrunk in the ribbon, and a Tier I opportunity's ribbon.
- The tutorial:
  - the Tutorials window;
  - a text box with Ranger Finn;
  - a highlight with an arrow;
  - Movement's three boxes;
  - the rail with a tooltip;
  - the end box.
