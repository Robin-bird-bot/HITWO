# Update, December 1: Phase 12d

The changes:
- trading-card hiker cards with a Paths button;
- the night wheel without Use item and with Sleep at the top;
- Biome 2 renamed the Boreal Forest;
- new Boreal Forest and Alpine maps;
- painted weather on the map;
- wildlife sounds on the title;
- much rarer caps in the resource slots, plus a cap bonus;
- a fix for Camp Cleanup trapping the line.

The spec is `41-phase-12d.md`.

## Files

| From this package | To | What |
| --- | --- | --- |
| `41-phase-12d.md` | `docs/design/` | The spec: 9 sections |
| `UPDATE-2026-12-01-phase-12d.md` | `docs/` | This file |
| `art/map/palettes.json` | `public/assets/map/palettes.json` | Replaces it: new `boreal` and `alpine` palettes with their land rules; the Meadow unchanged |
| `art/map/stamps/boreal/`, `art/map/stamps/alpine/` | `public/assets/map/stamps/` | 6 stamps each, placeholders in the map's flat style |
| `mockups/phase-12d/` | `docs/mockups/phase-12d/` | Pictures, plus prototypes of the cards and the weather |
| `reference/biome-land.patch` | – (don't commit) | The tested land change for section 5, against `main` (daa7880) |

## Order (one branch each, from `main`)
1. **`phase-12d-fixes`:** Camp Cleanup (section 9), the caps (8), the night wheel (3), and the title's wildlife (7).
2. **`phase-12d-maps`:** the Boreal Forest rename (4), its and the Alpine's maps (5), and the weather on the map (6).
3. **`phase-12d-cards`:** the trading cards (1) and the Paths window (2).

## Screenshots for Wyatt
- **The select screen:** the 5-wide list with 4 picked in the spots; a card hovered (shine and tilt); the Paths window for Finn.
- **The night wheel:** Sleep at the top.
- **Section 2 and section 3 maps,** whole map on, next to `mockups/phase-12d/biomes.png`.
- **Each weather on the map:** rain in the Boreal Forest, snow in the Alpine, wind and a heat wave in the Meadow, and rain at night.
- **The packing machine** after a forced cap bonus.
- **Camp Cleanup** at Tier V with obstacles.

## When it's done
Send a short list of anything left undone. Flag anything the patch or the prototypes got wrong.
