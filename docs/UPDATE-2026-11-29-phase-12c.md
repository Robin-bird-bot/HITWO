# Update, November 29: Phase 12c (items, trees and fixes)

Wyatt's item and perk audit, and his list from playing Phase 12b. Build on `main` (Phase 12b is merged, `63f13ce`).

## What's in this package

| File | Goes to | What it is |
| --- | --- | --- |
| `37-item-tiers.md` | `docs/design/` | Items move to Tiers I–V: rules, where each tier comes from, crafting and general recipes, Quality and Mana, shelters, every item, successors |
| `38-hiker-trees.md` | `docs/design/` | Updated trees for the first 6 hikers, and new trees for Cody, Grandpa Sherman, Pearl and Scarlet |
| `39-phase-12c.md` | `docs/design/` | 21 game and UI changes (with the infoboard's new look), Sit by the Fire (22), the 3×3 crafting deal (23), the pixel-art title screen (24) and the packing slots' new rows (25) |
| this file | `docs/` | The plan |
| `art/items/` | `public/assets/items/` | Wyatt's art for 25 items, ready to use (384 px, transparent) |
| `art/infoboard/` | `public/assets/infoboard/` | The infoboard's 8 textures (512 px tiles, WebP) |
| `art/title/` | `public/assets/title/` | The new title's logo, acorn cursor and SOON tag (pixel art, shown at 5×) |
| `art/fonts/` | `public/assets/fonts/` | Silkscreen, a small pixel font for the title's save line (OFL) |
| `mockups/phase-12c/` | `docs/mockups/phase-12c/` | The new infoboard and the new title screen: a working page and pictures of each |

Every sound named is already made.

Numbers in [brackets] are first guesses: put them in `balance.ts` with `TODO(wyatt)`. *(Claude's …)* marks my ideas, names and readings, not Wyatt's. Where these docs and older ones disagree, these win.

## Order, one branch each

1. **`phase-12c-items`** (`37`).
   - Five tiers and the new tier tables.
   - Shelters and trinkets gain Quality; trinkets gain Mana; sleep Energy comes per shelter.
   - The general recipes for Tiers II–IV, and the Quality limit.
   - Every item change: the merged Resource Pack, the Fertilizer line, scouting, food bites by Quality, the 11 foods switched back on, and the renames.
   - 18 new items, with Wyatt's art (`art/items/`).
   - The 3×3 crafting deal (`37`, section 4).
   - The packing slots: more Tier II, and bigger rows (`39`, section 25).
   - Save migration.
2. **`phase-12c-fire`** (`39`, section 22). Sit by the Fire, and everything that waited on it. Fire Kindling and Substitute Friend come from step 1.
3. **`phase-12c-trees`** (`38`).
   - The levels and upgrade rules.
   - The 10 hikers' trees; the 4 new hikers unlock.
   - Trails reset in old saves.
   - The "Path" rename.
4. **`phase-12c-ui`** (`39`, sections 1–21). Most are small. Do #12 (panels over the challenge preview) first; it's a bug from 12b. #2 is the infoboard's new look, the biggest of them. The new title screen (section 24) goes on this branch too.

## Add to `BUILD_PLAN.md`, after Phase 12b

> ### Phase 12c: items, trees and fixes
> Wyatt's item audit and his Phase 12b playthrough (Nov 29): items in Tiers I–V with Quality for numbers and tier for effects (`37-item-tiers.md`); updated and new Skill Trails, with levels at low tiers and four more playable hikers (`38-hiker-trees.md`); Sit by the Fire; the 3×3 crafting deal; a new look for the Trail Infoboard; a pixel-art title screen; and Wyatt's other game and UI changes (`39-phase-12c.md`).

## My calls to check with Wyatt

These are in the docs, marked. Wyatt hasn't seen the exact wording.
- **Weather Totem** is learned only through Rain Lover III, and Wyatt can craft it whatever his craft tier.
- **Wink's Tinkerer** (my name) learns Tier I tool blueprints only.
- **A Quality limit applies last**, so +Quality bonuses can't lift an item over it.
- **Levels stay with their step** after it's upgraded.
- **Names for steps Wyatt didn't name:** Tinkerer, Fireside, Fire Keeper.
- **Flips not used are lost** in the 3×3 crafting deal, and KEEP works once one card is face up.
- **Nobody crafts Tier II+ tools, clothes or trinkets** outside the Workbench, now that Gdog's Tailor Path is gone.

## Before handing back

- `npm test` and `npm run build` pass.
- Screenshots of:
  - the Items window or a card for each tier I–V;
  - a Tier I and a Tier IV deal;
  - a trinket with Mana;
  - a shelter card with its sleep Energy;
  - the new Skill Trails screen with a leveled Tier 1 step and the party-level gate (#19);
  - the night wheel (#16);
  - Sit by the Fire with 2 hikers and the orange action;
  - the 3×3 crafting deal with 3 flips, and with 4 (Efficient Crafter II);
  - the packing machine after a forced row of 3, a row of 4 and a jackpot (all Tier III);
  - the new infoboard next to `mockups/phase-12c/infoboard.png`;
  - the new title screen at day, sunset and night, with walkers on the trail, next to `mockups/phase-12c/title-day-sunset-night-rain.png`;
  - a rain, snow and wind spell on the title;
  - the Singleplayer menu with a save, and a Coming soon item shaking;
  - the Headlamps setting (#17).
- A short list of anything not done, and why.
