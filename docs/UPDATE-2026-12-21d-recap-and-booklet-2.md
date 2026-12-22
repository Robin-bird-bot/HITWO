# Update notes: Dec 21–22: the trail recap, the Woods Monster and Citro Tub, and the booklet's second edition

**Specs:** **80** (`80-trail-recap-icon-costs-and-tier-v.md`), **82** (`82-woods-monster-citro-tub-and-fixes.md`) and **81** (`81-booklet-second-edition.md`, with `81-booklet-text.md`).

**Order:** package 41 (spec 79) first, if it isn't merged yet. Then spec 80's two branches, spec 82's three, and spec 81's three last (so the booklet's contact sheet shows the new numbers).

| # | What | Spec |
| --- | --- | --- |
| 1 | **The trail recap:** when a hike ends, it zooms out over every biome, then replays the hike fast, each line colored by who led. It plays before the score, again from the score's TRAIL RECAP button, and from Past Hikes. | 80 §1 |
| 2 | **The Extreme Challenge icon** is three swords, on the same deep red. | 80 §2 |
| 3 | **Leveling up a learned step costs its tier:** 1 for Tier I (even on a path that cost 2 to open), 2, 3 and 4. | 80 §3 |
| 4 | **No more Tier V items.** Tiers stop at IV. Old saves swap the three placeholders for Tier IV items. | 80 §4 |
| 5 | **The Woods Monster:** rune circles let the next attack start; purple pulls you in; a new orange circle (stars fly in); a sign on each circle (not at Tier V); fire one side at a time; Tier III harder; two more cultists from Tier IV. | 82 §1 |
| 6 | **Citro Tub's reel** works like Stardew Valley's: you move the green zone to keep the catch in it; outside too long snaps the line. | 82 §2 |
| 7 | **Fly Block:** the swat reaches 65 (was 40) and cools down in 1 s (was 2). | 82 §3 |
| 8 | **Tier V Dodge:** a little less overlap (chance 0.5, overlaps start a beat later). | 82 §4 |
| 9 | **CONTINUE always opens the slot picker,** today's Daily included. | 82 §5 |
| 10 | **The Fishing Rod, Woodcutting Axe, Shears and Pickaxe** guarantee one card of their node, even off it: a pair or better, or a Choice ×2 at Quality 4–5. | 82 §6 |
| 11 | **Passing out:** the 3rd injury on Easy, the 2nd on Medium and Hard. | 82 §7 |
| 12 | **The booklet's second edition:** | 81 |
| | • Wyatt's rewritten words, and a new **Morale** page (35 pages). | |
| | • The contents page is the same size as every page. | |
| | • A demo or picture on every page. All the demos are built this time; a test checks it. | |
| | • Bigger art, some of it on the page or out from behind it, some slowly moving, with sheet 4's 14 new pieces. | |
| | • Black Diamond as its first mock-up, and the backdrop's pines as in the mock-ups. | |
| | • A dev contact sheet of all 35 pages. | |

**Versions:** `SAVE_VERSION` 71 → **72** (spec 80: the trail record, and Tier V items swapped). No pass version change.

## Files

| From the package | To |
| --- | --- |
| `80-trail-recap-icon-costs-and-tier-v.md` | `docs/design/` |
| `81-booklet-second-edition.md`, `81-booklet-text.md` | `docs/design/` |
| `82-woods-monster-citro-tub-and-fixes.md` | `docs/design/` |
| `mockups/rune-circle-signs.png`, `mockups/citro-tub-reel.png` | `docs/mockups/dec22/` |
| `mockups/recap-*.png` (3), `mockups/extreme-icon.png` | `docs/mockups/dec21d/` |
| `mockups/booklet2-*.png` (7) | `docs/mockups/dec21e/` |
| `assets/booklet/art-sheet-4.png` | `assets/booklet/` |
| `assets/booklet/cutouts/*.png` (14) | `assets/booklet/cutouts/` |
| `booklet-art/webp/*.webp` (14) | `public/assets/booklet/` |

**`CLAUDE.md`:** a row for each spec in the design-doc table (each spec's last section says how).

## Branches

| # | Branch | What |
| --- | --- | --- |
| 1 | `dec21d-recap` | 80 §1 |
| 2 | `dec21d-icon-costs-tier-v` | 80 §2–4 |
| 3 | `dec22-woods-monster` | 82 §1, §3 and §4 |
| 4 | `dec22-citro-tub` | 82 §2 |
| 5 | `dec22-continue-tools-injuries` | 82 §5, §6 and §7 |
| 6 | `dec21e-booklet-pages` | 81 §2–5, §8 and §10, and Black Diamond |
| 7 | `dec21e-booklet-gameplay` | 81 §6 and the Gameplay demos |
| 8 | `dec21e-booklet-hikers-start` | 81: the other demos, the phone (§9) and the test that every demo is built |

Each PR for the booklet shows its pages from the contact sheet, beside their mock-ups.

## Checking it

1. **The recap:** start an Easy, Normal hike. Move a few hikers. Jump to the last section with the debug panel's Section select, and walk everyone to the summit.
   - The recap plays: the zoom-out, then the replay in each leader's color.
   - SKIP goes to the score.
   - The score's TRAIL RECAP plays it again.
   - Past Hikes has the button.
2. **The Extreme icon:** an Extreme tile and the map's Legend show three swords.
3. **Level-up costs:** at night, open PARTY LV. A Tier II step that's learned says NEXT · 2 POINTS.
4. **Spec 82:** play the Woods Monster at Tiers III and V (circles linger under the next attack; purple pulls; orange stars fly in; signs show below Tier V; the fire comes from the top, then the bottom; four cultists at IV), Citro Tub at Tier III, and Fly Block. Press CONTINUE after a Daily. Scavenge with a Pickaxe off a Mountain tile. A Medium hiker passes out at the 2nd injury.
5. **The booklet:** open `#debug-booklet` and look at all 35 pages. Then open it for real (Settings → THE BOOKLET) and try each demo.
   - Morale is page 4.
   - The contents flips like any page.
   - Black Diamond matches `docs/mockups/dec21b/booklet-black-diamond.png`.

## Choices Claude made (in the specs as "Claude's call")

- **A hike in progress when this lands** starts its trail record at its current section, so its recap starts there.
- **The recap:** holding the screen plays it at 3×.
- **The Movement demo's arrows** are the booklet's own: the game has none. Wyatt asked for "movement arrows"; these are small gold arrows on the lines Wyatt can walk.
- **The Abundance levels' names:** Plenty, Good, Thinning, Scarce and Picked clean.
- **Classes opens with Scout picked,** and Difficulties with Easy, so no box starts empty.
- **The sheet-4 art placements** are Claude's picks (the table in spec 81, §4.4).
- **Spec 82:** orange's sign (a small star with arrows pointing in); one rune circle at a time on the board; the guaranteed tool card is never Empty; a hike in progress isn't knocked out on load by the new injury limits.
- **Four small fixes** to Wyatt's booklet words: "affects", "can recover", "usable", and a colon and a full stop in the Trinkets line. They're laid as suggestions in the booklet text Doc for Wyatt to accept.

## Still wanted (art)

For pages that could use more, if Wyatt likes:
- a hiker with binoculars;
- a calendar page;
- two people sharing a phone;
- a ranger behind a counter;
- an owl;
- someone with an umbrella;
- a cheering hiker.
