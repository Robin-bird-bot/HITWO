# Update, December 1 (evening): Phase 12e

The changes:
- **Clearer gains and losses** by each hiker's frame.
- **Minigames and actions:**
  - Raccoon Shuffle steals more, and steals stats;
  - Pack It Up's blocks are items;
  - crafting turns the rest of the cards over;
  - Binoculars get a pop-up;
  - Sleep All at night;
  - items without confirmations, with drag to give, use or drop.
- **Weather and maps:** heavier, overcast rain and a more orange heat wave; a snowier Alpine; loading screens in the biome's colors.
- **On the main screen:** a round, sized and color-coded action wheel; the map's tools in a row along the bottom.
- **Skill Trails:** steps written out, with new parts in yellow and every level listed.
- **Rules:**
  - four catalogue trinkets;
  - Fatigued and Hungry reworked;
  - no Not now in scavenging;
  - Trespasser, Alpha Dog II, Prepper II and Red Pack II finished.
- **Hiker select:** Order and Group by drop-downs, a one-card-per-path checkbox and a category strip; cards that lift to the middle and turn by side, with a detailed back.
- **Hikers:** Duke and Brutus join; Mom's three paths are rewritten; Wink gets a Smith Path and Gdog a Tailor Path.

The spec is `42-phase-12e.md`.

## Files

| From this package | To | What |
| --- | --- | --- |
| `42-phase-12e.md` | `docs/design/` | The spec: 20 sections |
| `UPDATE-2026-12-01-phase-12e.md` | `docs/` | This file |
| `art/map/palettes.json` | `public/assets/map/palettes.json` | Replaces it: a snowier `alpine` (section 16) with `snowForest` and `snowTrees`; the Meadow and Boreal unchanged |
| `art/map/stamps/alpine/` | `public/assets/map/stamps/alpine/` | Replaces 4 stamps (conifer, bush, leafy tree, autumn tree) with snowy ones |
| `art/minigames/pack-it-up/items/` | `public/assets/minigames/pack-it-up/items/` | 15 item sprites, 14 × 14, in the GPS greens (section 3) |
| `mockups/phase-12e/` | `docs/mockups/phase-12e/` | Pictures, and the working hiker-select prototype |
| `reference/alpine-snow.patch` | – (don't commit) | The tested land change for section 16, against `main` (38365fe) |
| `reference/weather-overcast-heat.patch` | – (don't commit) | The tested weather change for section 8, against `main` (38365fe) |

## Order (one branch each, from `main`)
1. **`phase-12e-rules`:**
   - the four steps (section 15);
   - Fatigued and Hungry (13);
   - no Not now (14);
   - crafting's reveal (4);
   - Sleep All (6);
   - items (7);
   - gains and losses (1);
   - Binoculars (5);
   - Raccoon Shuffle (2);
   - Pack It Up (3).
2. **`phase-12e-hikers`:**
   - Duke, Brutus and the new trees for Mom, Gdog and Wink (20), with the old-save refund;
   - the catalogues (12);
   - the written-out steps, the yellow and every level in the sidebar (11).
3. **`phase-12e-screens`:**
   - the wheel (9) and the map's tools (10);
   - the weather (8), the Alpine (16) and the loading colors (17);
   - hiker select (18) and the cards (19).

## Screenshots for Wyatt
- **Hiker select:** grouped by Class, by Morale type with one chip hidden, and with One card per path. A card lifted, and its back with a step hovered.
- **The Skill Trails sidebar** for an upgrade with levels (Furrager II).
- **The wheel:** by day with Hiking Crocs' free move, and at night with Sleep All. The map's tools open and folded.
- **The weather:** rain and a heat wave in the Meadow, and rain in the Alpine.
- **The Alpine** with the whole map on.
- **The loading screens** for the Boreal Forest and the Alpine.
- **The pop-ups and minigames:**
  - Binoculars' pop-up;
  - a Resource Pack's strip and a Raccoon Shuffle loss;
  - the drag-out menu for an item and for a resource;
  - Pack It Up at Tier III;
  - a Fatigued scavenge and craft.

## When it's done
Send a short list of anything left undone. Flag anything the patches or the prototype got wrong.
