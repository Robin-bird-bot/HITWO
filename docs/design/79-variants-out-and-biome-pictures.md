# 79: Two variants out, and every biome's picture (Dec 21, part 4)

Wyatt (Dec 21, evening):
- "Get rid of Devourer Ellie and follower Finn, having 1 variant is enough per hiker."
- "Create the biome picture for the biomes that don't have it yet."

| # | What | Section |
| --- | --- | --- |
| 1 | Follower Finn and Ellie the Devourer are removed | 1 |
| 2 | Map stills for the Oregon Coast, Lake Country, Painted Hills, Lava Lands and the Nightmare Lands | 2 |
| 3 | The illustrated land redraws when a section's biome changes in place (a debug-only bug found while capturing) | 3 |

**Also decided:**
- **New variants:** Wyatt makes them himself, from the ideas in the design doc's Variant ideas tab, and sends their trails later. Nothing in this spec.
- **The holiday hikers** (Grammy Clause, Lelf, Grinch, Redolf) stay WIP for now.

No save or pass changes. One branch: **`dec21c-variants-and-stills`**.

Rules marked **(Claude's call)** go in the PR's list.

---

## 1. Follower Finn and Ellie the Devourer

Both are WIP: they have no Skill Trails, so nobody could ever pick them, key them or take them on a hike. Removing them touches no save.

**Remove:**
- `src/content/roster.ts`: the `followerFinn` and `ellieDevourer` entries.
- **Garbage Gut:** the trait in `src/content/traits/special.ts` (`garbageGut`, special to `ellieDevourer`) and its test in `special.test.ts`.
  - The `ignoresBadFood` hook (`src/engine/effects.ts`, `src/engine/actions/eat.ts`) has no other user. Remove it too.
- **Portraits:**
  - `public/assets/portraits/follower-finn.png` and `devourer-ellie.png`;
  - `portraits/list/follower-finn.webp` and `devourer-ellie.webp`;
  - their two entries in `portraits/portraits.json`.

**Tests that name them:** use another variant instead, so each test still checks the same rule.
- `src/content/roster.test.ts`:
  - `canJoin` and `blockedBy`: use `agilityFinn`.
  - The starting-bags run: use `noseworkEllie` (Ellie's other variant), or any variant with a starting bag that has no items.
- `src/ui/select/selection.test.ts` and `liftButton.test.ts`: use `agilityFinn`.

**The dev mock-up:** in `src/ui/mockup/HikerCardsMockup.tsx`, swap the two ids for `scarlet` and `nathan`.

**Passes:** a pass's `record.unlocked` could hold either id only if a dev code unlocked everything. `openHikerIds` goes by the roster, so a leftover id is ignored. Leave the record alone.

**Docs:** in `docs/design/07-characters.md`, keep the rows for history but mark them. In the Variants table, the Template builds table and the Difficulty table, add `(removed Dec 21, spec 79)` after each name, and the same after the Garbage Gut line.

**Afterwards, Ellie and Finn each have one variant:** Nosework Ellie and Agility Finn. The holiday versions (Grinch, and Grammy Clause for Gdog) are separate.

---

## 2. Every biome's picture

### 2.1 The five new stills

**Files:** `art/menu/maps/` → `public/assets/menu/maps/`. Each biome has a `.webp` and a `.json`.

| Biome | Size | Tiles |
| --- | --- | --- |
| `oregonCoast` | 2319 × 2713 | 14 |
| `lakeCountry` | 2480 × 2713 | 15 |
| `paintedHills` | 2512 × 2713 | 15 |
| `lavaLands` | 2251 × 2713 | 15 |
| `nightmareLands` | 2108 × 2713 | 13 |

The JSONs are in the same shape as the other seven: `{ biome, width, height, tileWidth, tiles, note }`, with tile centers in image pixels.

**How they were made** (for the record; `tools/dec21c-capture-stills.js.txt`):
- They're the real illustrated map, like the first seven:
  - on main 7b62b88, on the debug test hike;
  - with Settings → Map style → **Show whole map** on;
  - each biome set from the debug panel's biome selects, on the section where it belongs (Painted Hills on Section II, Lava Lands on Section III);
  - at whole-map zoom, with a device scale of 3.4;
  - with the hiker tokens, reach rings and UI hidden.
- **Two local changes, not in the game:** the capture needed section 3's fix, and the land's give-up timer lifted, because drawing the whole map at 3.4× takes longer than a player's screen allows.
- **Height:** two came out a little short of 2713 and were scaled up to it, with their tiles scaled to match.
- **Unlike the first seven, the water is in them:** the Oregon Coast's ocean, the rivers and Lake Country's lakes, as the water canvas drew them.
- **Labels:** the label box in each still's corner names the biome and the section and tier it was captured on. The Nightmare Lands' says Section I · Tier I, because Black Diamond's single biome was captured on a test hike. **(Claude's call:** it's small on the menu and true to the map.)
- **Checked:** with these JSONs, the menu's camera covers the stage for each scene, and the hikers' hops plan, the same checks as `menuPlan.test.ts`. Every tile has a neighbor.

### 2.2 The menu's loop and the pictures everywhere else

Today one list does two jobs. `BALANCE.ui.menu.maps` is both the menu's loop and "which biomes have a picture", which Custom, the Daily and the Art gallery check. Split it:

- **`BALANCE.ui.menu.stills`** (new): every biome with a picture. That's all twelve now, in `BIOME_IDS` order.
- **`BALANCE.ui.menu.maps`** (the loop) gets the four new regular biomes, taking turns by slot:

  `meadow, borealForest, alpine, highDesert, marshland, lavaLands, oregonCoast, autumnHardwoods, glacierFields, lakeCountry, paintedHills`

- **The Nightmare Lands stay out of the loop (Claude's call):** they're Black Diamond's surprise, so the title screen doesn't show them. Their picture shows in Custom, the Daily and the gallery, and on a Black Diamond hike's own slot (Wyatt, Dec 22).

**Readers:**
- `src/ui/custom/CustomParts.tsx` and `src/ui/daily/DailyWindow.tsx` build their `STILLS` from `BALANCE.ui.menu.stills`.
- `src/ui/gallery/ArtSections.tsx` does too, instead of `MENU_STILLS`.
- `MENU_STILLS` stays the loop. The hike slots read `MAP_STILLS` (`BALANCE.ui.menu.stills`) instead, so a hike in the Nightmare Lands shows them, not the Boreal Forest (added Dec 22).
- **Fallbacks:** each one's color-and-name fallback stays, for safety. No biome uses it now.
- **The booklet:** its `biomes` demo, when built, uses the stills the same way.

**`src/ui/menu/menuPlan.test.ts`:**
- "ships the 7" becomes: the JSON files' biomes equal `stills`, and every `maps` entry is in `stills`.
- The size checks stay as they are (width over 2000, height 2713, at least 10 tiles).
- "the map always covers the stage" now runs over all twelve.

**Docs:** in `docs/design/46-menu-and-trail-passes.md`:
- §4.2 "No still yet" becomes `All twelve biomes have a still since Dec 21 (spec 79). The Nightmare Lands aren't in the menu's loop.`
- Strike the stills line in §12.

---

## 3. The land redraws when a section's biome changes in place

**The bug:** `sectionLandInput` (`src/ui/map/illustrated/land/input.ts`) caches its input by an id made of:
- the run seed;
- the section index;
- the cell size;
- the trailhead id;
- the tile count;
- the palette bands.

It leaves out the biome. So when a section is remade in another biome with the same trailhead id and the same number of tiles, the map keeps drawing the old biome's land under the new section's tiles. The debug panel's biome select does exactly this (`setRunBiome` on the current section).

**Who it hits:** only the debug panel changes a section's biome in place, so no player has seen it. It showed up while capturing the stills.

**The fix:** add `section.biome` and the tile ids (joined) to the id.

**The test:**
- Two sections with the same trailhead id and tile count but different biomes get different inputs.
- The same section twice gets the cached one.

---

## 4. Files

| From the package | To | What |
| --- | --- | --- |
| `79-variants-out-and-biome-pictures.md` | `docs/design/` | This spec |
| `art/menu/maps/*.webp`, `*.json` (5 each) | `public/assets/menu/maps/` | The new stills |
| `mockups/biome-stills.png` | `docs/mockups/dec21c/` | All twelve stills side by side |
| `tools/dec21c-capture-stills.js.txt`, `tools/dec21c-capture-harness.js.txt` | `tools/` | How the stills were captured (a Puppeteer probe, for the record) |

**CLAUDE.md:** add a row:

`| docs/design/79-variants-out-and-biome-pictures.md | Dec 21, part 4: Follower Finn and Ellie the Devourer removed (WIP; with Garbage Gut and the ignoresBadFood hook); map stills for the Oregon Coast, Lake Country, Painted Hills, Lava Lands and Nightmare Lands, so all twelve biomes have one (BALANCE.ui.menu.stills; the menu loop has eleven, no Nightmare Lands); the land's cache id now includes the biome. Mock-up in docs/mockups/dec21c/. |`

## 5. Tests

- **The roster:** no entry is `followerFinn` or `ellieDevourer`. Finn and Ellie each have exactly one non-holiday variant.
- **Traits:** no trait is special or unique to a hiker who isn't in the roster.
- **Portraits:** every file in `portraits/` and `portraits.json` belongs to a roster hiker. (Add this check if it isn't there.)
- **Stills:** §2.2.
- **The land:** §3.

Run `npm run lint`, `npx tsc -b` and `npm test`.

## 6. Checking it by hand

1. **The title menu:** let it loop. The Lava Lands, Oregon Coast, Lake Country and Painted Hills come up in the loop.
2. **Custom:** each of the twelve places shows a picture.
3. **The Daily:** today's biomes show pictures.
4. **Art gallery → BIOMES:** each biome reached shows its picture.
5. **Hiker Select:** no Follower Finn or Ellie the Devourer, even with the dev code.
