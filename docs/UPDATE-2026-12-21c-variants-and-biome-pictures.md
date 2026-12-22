# Update notes: Dec 21 (part 4): two variants out, and every biome's picture

**Spec:** **79** (`79-variants-out-and-biome-pictures.md`). It follows package 40 (specs 77 and 78), which is merged (PR #245).

| # | What |
| --- | --- |
| 1 | **Follower Finn and Ellie the Devourer are gone**, with Garbage Gut, the `ignoresBadFood` hook and their portraits. Both were WIP, so no save changes. |
| 2 | **Map stills for the five biomes that had none:** the Oregon Coast, Lake Country, Painted Hills, Lava Lands and the Nightmare Lands. They were captured from the real map with Show whole map on, like the first seven. All twelve biomes now have a picture in Custom, the Daily and the Art gallery. The menu's loop gets the four regular ones; the Nightmare Lands stay off the title. |
| 3 | **A small fix:** the illustrated land redraws when a section's biome changes in place (only the debug panel did that). |

**Not in this package:**
- **New variants:** Wyatt is making them, starting from the design doc's Variant ideas tab.
- **The holiday hikers** stay WIP.

No version bumps.

## Files

| From the package | To |
| --- | --- |
| `79-variants-out-and-biome-pictures.md` | `docs/design/` |
| `art/menu/maps/*.webp`, `*.json` (5 each) | `public/assets/menu/maps/` |
| `mockups/biome-stills.png` | `docs/mockups/dec21c/` |
| `tools/dec21c-capture-stills.js.txt`, `tools/dec21c-capture-harness.js.txt` | `tools/` |

**CLAUDE.md:** add a row to the design-doc table:

`| docs/design/79-variants-out-and-biome-pictures.md | Dec 21, part 4: Follower Finn and Ellie the Devourer removed (WIP; with Garbage Gut and the ignoresBadFood hook); map stills for the Oregon Coast, Lake Country, Painted Hills, Lava Lands and Nightmare Lands, so all twelve biomes have one (BALANCE.ui.menu.stills; the menu loop has eleven, no Nightmare Lands); the land's cache id now includes the biome. Mock-up in docs/mockups/dec21c/. |`

## Branch

One PR: **`dec21c-variants-and-stills`**, sections 1–3 of spec 79.

## Checking it

1. **The title menu:** let it loop. The Lava Lands, Oregon Coast, Lake Country and Painted Hills come up between the old seven.
2. **Custom → the Trail tab:** every place shows a picture, the Nightmare Lands too.
3. **The Daily:** today's biomes show pictures.
4. **Art gallery → BIOMES:** each biome reached shows its picture.
5. **Hiker Select** (with the dev code that unlocks everyone): no Follower Finn or Ellie the Devourer. Agility Finn and Nosework Ellie are there.

## What's left

The design doc's **What's left** tab has the full list as of today:
- the posters still to make (4 with no picture, 26 on old card art);
- the Traveling Trader's portrait;
- eight minigames' graphics;
- Tier V items and five unplaced items;
- 17 placeholder songs and the biomes with no song;
- 13 silent sounds and 18 placeholder sounds;
- the night event lines;
- 14 booklet demos;
- the holiday hikers.

The **Variant ideas** tab has eight variant concepts for Tailor, Architect, Jack, Packer and Challenger.
