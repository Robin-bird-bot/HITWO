# Update, December 2: Phase 12g

Start after Phase 12f is merged (main at 4ee1c53 or later). The spec is `44-phase-12g.md`.

The changes:
- **The cards:**
  - the lifted card shows a turning arrow on the side the pointer is on, and a click on either side turns it, front or back (not on a trait, a stamp or the morale chip);
  - the back in rows, one per path, like the Merit Patch concept, in round 3's pastels;
  - in the list and the spots: hover a trait to read it, click it to pick it; the rest of the card lifts it.
- **Hiker select:**
  - one row per category that scrolls sideways, with arrows at its ends;
  - the strip as big circle icons with name banners: a click goes to the row, × hides it, + brings it back;
  - a Show locked checkbox;
  - a sidebar rail past the strip: the row you're in, jump to another, ▲ TOP.
- **No highlighted text** when dragging the mouse.
- **Crafting:**
  - the reveal shows the other cards' faces (the grey filter was on the 3D flipper), waits for CONTINUE, and a setting skips it;
  - craft any tier from I up to your own;
  - the Energy is paid after the craft, so Fatigued doesn't grey the deal early;
  - trinkets have one recipe, and their deal rolls a tier with better odds of a high one.
- **The map:** a click on a hiker's token always selects them; the tools strip moves (it sticks to edges, standing up on the sides) and each tool can be shown or hidden.
- **The Ranger Station:** icons trimmed to the same size, 6 resource bundles and 6 blueprints on a shelf that scrolls, and no Scout Report.
- **More challenge variety:** bigger pools, at most 2 tiles per card, no two joined tiles alike, fresh cards first.
- **Sounds:** beds for the Oregon Coast, the High Desert and Painted Hills, Glacier Fields and Lava Lands, gull calls on the Coast, and three slurps for drinking.
- **The Andante:** committed to the repo, so the live site plays it.
- **Five new hikers:** Hershal, Sinjon, Erin, Anni and Catie, with the Happy and new Inspired conditions, and every hiker's difficulty re-rated from the trees.
- **Level-ups:** each level spins a reel for 1–5 skill points (with rare Bonus XP and Free trinket spaces that roll again), and Tier II and III steps cost 2 and 3.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `44-phase-12g.md` | `docs/design/` | The spec |
| `art/audio/sfx/` | `public/assets/audio/sfx/` | The beds, gulls, lava and slurps (`.ogg` and `.mp3`); `item-drink-1` and `-2` replace the old ones |
| (Wyatt's folder) | `public/assets/audio/music/` | `andante.ogg` and `.mp3`, now committed (section 12) |
| `tools/art/trim_icons.py` | `tools/art/` | Writes the trimmed item and resource icons (section 9); run it once and commit what it makes |
| `mockups/phase-12g/` | `docs/mockups/phase-12g/` | The pictures and the prototype: `prototype/select/`, `station/`, `craft/`, `maptools/`, `levelup/`, and `index.html?board=new` for the new hikers' cards. `prototype/data.js` has every new step's text at every level |

Add a row for `44-phase-12g.md` to CLAUDE.md's table.

## Branches

1. **`phase-12g-cards`:** sections 1, 2, 3 and 5.
2. **`phase-12g-select`:** section 4.
3. **`phase-12g-crafting`:** sections 6 and 7 (with a save version bump).
4. **`phase-12g-map-station`:** sections 8, 9 and 10.
5. **`phase-12g-sounds`:** sections 11 and 12.
6. **`phase-12g-hikers`:** section 13.
7. **`phase-12g-levelup`:** section 14 (with a save version bump). After `phase-12g-hikers`, since Wise III adds to the roll.

## Screenshots for Wyatt

- A lifted card with the pointer on each side, front and back; the back with a step read.
- A list card with a trait's tooltip.
- Hiker select by class and by morale, a row scrolled, a hidden row, Show locked off, and the sidebar mid-list.
- A craft's reveal with CONTINUE, and with the setting on.
- The bench offering food at Tier I and II, and the one trinket row.
- The map tools moved to the left edge with two tools hidden.
- The station shelf scrolled to the end.
- The five new hikers' cards, front and back.
- The level-up reel spinning, and landing on points, Bonus XP and a free trinket.
- A minute on the Oregon Coast (bed and gulls), Lava Lands, and a drink.

## When it's done

Send a short list of anything left undone. Flag anything the prototypes or the numbers got wrong.
