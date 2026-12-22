# 80: The trail recap, the Extreme icon, level-up costs, and no Tier V (Dec 21, part 5)

Wyatt (Dec 21, late evening):
- "Add a run recap at the end of runs. It zooms out to show all biomes gone through, then a fast-motion trail recap showing the paths the hikers took, color-coded by who led (like the trail map)."
- "Make the Extreme Challenge icon 3 swords (like the challenge icon but more). Keep the deeper red."
- "Leveling up a trait in the tree costs the same as the initial trait by tier: Tier 1 level-up always 1 (even when the first step of a non-initial path cost 2), Tier 2 → 2, Tier 3 → 3, Tier IV → 4."
- "Remove Tier V items. IV is enough."

| # | What | Section |
| --- | --- | --- |
| 1 | The trail recap: before the score, again from the score, and in Past Hikes | 1 |
| 2 | The Extreme Challenge icon: three swords, same deep red | 2 |
| 3 | Leveling up a learned step costs its tier | 3 |
| 4 | Tier V items are gone | 4 |

**Wyatt's answers (Dec 21):** the recap plays **before the score**, the score screen gets a button to **watch it again**, and **Past Hikes** keeps it.

**Save:** `SAVE_VERSION` 71 → **72** (the trail record, section 1.1, and the Tier V items, section 4). No pass version change.

**Branches:** two, in this order:
1. **`dec21d-recap`**: section 1.
2. **`dec21d-icon-costs-tier-v`**: sections 2, 3 and 4.

**Spec 79 (package 41) goes in first,** if it isn't merged yet. Spec 81's Biomes demo needs its five new biome pictures.

The booklet's second edition (spec 81) comes after both of this spec's branches. It reuses section 1.5's side land and section 3's costs.

Rules marked **(Claude's call)** go in the PR's list. Numbers marked `TODO(wyatt)` go in `BALANCE` with that comment.

Mock-ups are in `mockups/` (they go to `docs/mockups/dec21d/`):
- `recap-1-zoom-out.png`: the end of the zoom-out, every biome in view;
- `recap-2-replay.png`: the replay in the middle of Biome 2;
- `recap-3-end.png`: the end, every route colored, with the key;
- `extreme-icon.png`: the new icon beside the Challenge icon, at map sizes.

---

## 1. The trail recap

### 1.1 What the game keeps

Today only the current section's map is kept. When a section ends, `station.next` replaces it (`src/engine/actions/station.ts`), and nothing records who moved where. The recap needs both, so the engine starts keeping a **trail record** for each hike.

**New in `GameState`** (`src/engine/types.ts`):

```ts
/** The hike's trail so far, for the end-of-hike recap (80, section 1). */
trail?: TrailRecord;

interface TrailRecord {
  /** Each section the party has hiked, oldest first. At most BALANCE.ui.recap.keepSections. */
  sections: TrailSection[];
  /** Every move, in order. A move whose section is no longer kept goes with it. */
  moves: TrailMove[];
}

interface TrailSection {
  /** Its sectionIndex (an Endless loop has its own). */
  index: number;
  biome: BiomeId;
  /** Black Diamond's area bands, as the map used them (paletteBandsFor). */
  bands?: PaletteBand[];
  /** The map as it started: enough to draw it again (below). */
  map: TrailMap;
  /** Filled in when the section ends: who first walked each line, and the tiles visited. */
  walked?: Record<LineId, HikerId>;
  visited?: TileId[];
}

interface TrailMove {
  /** The section's index. */
  s: number;
  day: number;
  phase: Phase;
  /** Who moved: the one who led. */
  by: HikerId;
  from: TileId;
  to: TileId;
  /** Hikers brought along (Move All) or carried. */
  with?: HikerId[];
}
```

**`TrailMap`:** a trimmed copy of the `Section` as it **started**: what `mapGeometry`, `landInput`, `MapTile`'s look and `TrailLines` read, and nothing else. That's each tile's id, row, col, kind, special, feature and node kinds, and each line's id, ends and kind, plus `trailheadId` and `checkpointId`. Keep the nodes as they were at the start: the land is drawn from those (`sectionLandInput` pins them), so the recap's land matches the hike's.
- A test makes a real section, records it, and checks that `mapGeometry` and `landKey(landInput(...))` give the same result from the record as from the section. That's how we know nothing needed was trimmed.

**When it's written** (all in the engine, so it's pure and seeded like everything else):
- **A section starts:** push its `TrailSection`. That's in `newGame` (the first section), where `station.next` becomes the section, at Endless's next loop (`src/engine/endless.ts`), and in the debug actions that make a new section.
- **A move:** after a successful `move` or `moveAll` (`src/engine/actions/move.ts`, `moveAll.ts`), push a `TrailMove`. For Move All, `by` is the mover and `with` is everyone brought. A carried hiker goes in `with`.
- **A section ends:** fill in `walked` (from each line's `walkedBy`) and `visited`. That's in `finishSection` (`src/engine/station/checkIn.ts`), and when the hike ends any other way: abandoned, Endless's END THE HIKE, or Custom's Speed Hike running out.
- **Cap:** keep the newest `BALANCE.ui.recap.keepSections` sections (`TODO(wyatt): [8]`). Only Endless ever gets near it.

**Save 72:** `trail` is optional. The migration starts a record for a hike in progress at its **current** section, with no moves **(Claude's call)**. Its earlier sections are missing, so its recap starts there (section 1.3, "starts late").

### 1.2 When it plays

1. **The hike ends** (summit, or Hike Abandoned): the recap plays **first**, then the score screen (`HikeEnd` → `SummitScreen`).
   - **SKIP** (top right, and Esc) goes straight to the score.
   - At the recap's end, **CONTINUE** goes to the score.
   - A hike with no record, or no moves, goes straight to the score as today.
2. **From the score:** a **TRAIL RECAP** button beside **HOW THE HIKE WENT** plays it again over the score. Its end has **BACK**.
3. **Past Hikes:** the hike's board gets the same **TRAIL RECAP** button, beside **HOW THE HIKE WENT** and **WATCH … AGAIN**. It shows only when the stored hike has a trail (section 1.6).

It plays the same way on computer and phone, in single player, Pass and Play and Play Together. In Play Together, each screen plays it on its own; SKIP skips only your own.

### 1.3 What it looks like

See the three `recap-*.png` mock-ups.

**The stack:** every kept section, stacked bottom to top: Biome 1 at the bottom, the last at the top, as the menu's map shows them (a hike climbs).
- Each section is drawn the way the hike drew it: the **Illustrated** land (section 1.5), or **Classic** when that's the device's Map style (or while the land is still drawing, or if it failed). Use the map's own `MapTile`, `TrailLines`, `HikerTokens` and land parts, in a fixed frame, not `MapView`: `MapView`'s camera is a global store, and the recap must not move the hike's camera.
- Tiles show as visited or not, as at the section's end. Cards, shops, the storm, smog and weather aren't drawn.
- **Between two sections:** a gap of `[160]` world px. A dotted line runs from one checkpoint up to the next trailhead, with a small ranger hat at its middle (the station between).
- **Each section's label,** beside its left edge in the map's place-name font: `BIOME 1 · MEADOW`. Endless loops say `LOOP 2 · THE BLAZE`. Black Diamond's one section says `BLACK DIAMOND · THE NIGHTMARE LANDS`.
- **Starts late:** a record that starts after Biome 1 (section 1.1) adds one line under the first label: `The record starts here.` **(Claude's call)**

**1. The zoom-out** (`[2.5]` s): it opens close on where the hike ended, at the map's normal zoom: the summit's checkpoint, or the last tile anyone stood on.
- It eases out until the whole stack fits the screen, with a margin.
- The title fades in at the top: `THE TRAIL`. Under it: `{N} biomes · {days} days`.

**2. The replay:**
- Every walked line goes back to its unwalked look, and every token goes to Biome 1's trailhead.
- The camera eases in to **section zoom**: one section fills about 80% of the screen's height.
- The moves play in order:
  - The mover's token slides along the line's own path (`place.path`, as `TrailLines` draws it). Anyone in `with` follows, a beat behind.
  - The line takes the mover's color as they walk it, if it's the first time it's walked. That's the ROUTES look: `walkedStrokes` on Classic, `pathStrokes(kind, color, …)` on Illustrated. Later walks of a line don't recolor it: it stays its first walker's, as in the hike.
- **The day chip,** top center: `DAY 3 · AFTERNOON`, with the sun or the moon. It ticks with the moves. A phase with no moves takes no time.
- **A section's end:** when the last move of a section plays, the camera glides up to the next section's trailhead (`[0.8]` s), and the tokens jump there.
- **Pacing:** the whole replay takes about `BALANCE.ui.recap.replaySeconds` (`TODO(wyatt): [20]`).
  - Each move gets `replaySeconds / moves`, kept between `[0.12]` and `[0.45]` s.
  - So a short hike plays slower, and a long one never drags past about 20 s.
  - Holding the screen (or Space) plays at 3× **(Claude's call)**.

**3. The end:**
- The camera eases back out to the whole stack, every route in its first walker's color.
- **The key,** on the right (at the bottom on a phone): each hiker's portrait in their color, their name, and `led 14 steps` (their moves as `by`). The ROUTES pop-out's look (`MapControls.tsx`).
- **Buttons:** **CONTINUE** (to the score), or **BACK** in a replay; and **WATCH AGAIN**.

**Reduced motion** (the game's `useReducedMotion`): it shows part 3 straight away, with no camera moves.

**Sound:** no new sounds. The end music that's already playing keeps playing.

**Where it lives:** `src/ui/recap/TrailRecap.tsx` (with `recapPlan.ts` for the pure part, so it can be tested). The plan turns a `TrailRecord` into the stack's layout, the camera keys, and each move's start time and path.

**Numbers** go in `BALANCE.ui.recap`, each with `TODO(wyatt)`:
- `keepSections` [8];
- `zoomOutSeconds` [2.5];
- `replaySeconds` [20];
- `stepSeconds` { min [0.12], max [0.45] };
- `sectionGap` [160];
- `sectionZoom` [0.8];
- `fastForward` [3].

### 1.4 Colors

Each hiker's party color: the same `colors` map the hike gives `TrailLines` and the ROUTES key. A line nobody walked stays in the dim unwalked look (`routes` on). In Pass and Play and Play Together, the colors are the hikers' own, as on the map.

### 1.5 The side land (shared with spec 81)

The recap needs several sections' land at once, and the booklet (spec 81) needs land for its demo boards while a hike may be open behind it. Today's `landService` keeps only the current section's land: a second request throws the first one away and restarts its worker (`requestLand`). So neither can use it.

**New: `src/ui/map/illustrated/sideLand.ts`:**
- It runs **its own worker**: a second `new Worker(new URL('./landWorker.ts', import.meta.url), { type: 'module' })`. The worker module is already generic.
- It has its own cache of up to `[4]` lands by `landKey`, released (`ImageBitmap.close()`) when the last user lets go.
- It never touches `landService`'s current key, its statuses or its worker.
- One request runs at a time. The rest queue, and a request nobody wants any more is dropped from the queue.
- `useSideLand(req: LandRequest | null): LandStatus`: the same shape as `useLand`, so `LandCanvas` and the map's fallback rule (`shownMapStyle`) work unchanged.
- **The recap's scale:** `landScale() × [0.5]` (`TODO(wyatt)`). The stack is seen from far out, and phones need the memory (spec 75).
- No worker (`OffscreenCanvas` missing): every request fails at once, and the recap uses Classic.

A test checks that a side request leaves `landStatus(currentKey)` of the hike's land untouched.

### 1.6 Past Hikes keeps it

`PastHike` (`src/store/pastHikes.ts`) gets `trail?: StoredTrail`: the `TrailRecord`, with `walked` and `visited` filled in for every section.
- **Kept on the newest `BALANCE.ui.pastHikes.keepTrails` hikes** (`TODO(wyatt): [5]`), like the histories (`keepHistories`). Older ones drop their trail, so a pass doesn't grow.
- **Read leniently:** a trail that doesn't parse is dropped, never the hike. No pass version change.
- Hikes from before this update have no trail and no TRAIL RECAP button.

### 1.7 Tests

- **The engine:**
  - a hike records its first section;
  - a move and a Move All record `by` and `with`;
  - the station swap starts the next section;
  - `finishSection` fills `walked` and `visited`;
  - Endless keeps at most `keepSections`;
  - save 71 → 72 starts a record at the current section.
- **The record round-trips its geometry** (section 1.1).
- **The plan:** sections stack bottom to top; each move gets one time slot inside its bounds; the first walker's color wins; a phase with no moves takes no time.
- **The flow:** a finished hike shows the recap before the score; SKIP goes to the score; the score's TRAIL RECAP opens it; Past Hikes shows the button only with a trail.
- **The side land** leaves the hike's land alone (section 1.5).

---

## 2. The Extreme Challenge icon: three swords

The Extreme Challenge space shows `chevronsUp` today (`src/ui/map/looks.ts`). It becomes **three swords**: the Challenge's crossed swords, with a third, upright sword in front. The tile keeps `BALANCE.extreme.color` (`#6E0F1A`). Mock-up: `extreme-icon.png`.

**The icon,** `swordsTriple`, is drawn in two layers. The front sword has a **halo** in the color behind it, so it reads cleanly over the crossed pair:

```ts
// src/ui/icons/paths.ts
/** The Extreme Challenge's three swords (80, section 2): the crossed pair, a little lower… */
swordsTripleBack:
  'M14.5 19 3 7.5V4.5h3l11.5 11.5 M13 20.5l6-6 M16 17.5l4 4 M19 22.5l2-2 M14.5 8 18 4.5h3v3l-3.5 3.5 M5 15.5l4 4 M7 18.5l-3 3 M3 20.5l2 2',
/** …and the upright sword in front of them. */
swordsTripleFront: 'M12 1.2l1.7 2.3v10.5h-3.4V3.5z M8.6 14h6.8 M12 14v5 M10.6 21.6h2.8',
```

**`Icon`** (`src/ui/icons/Icon.tsx`) learns layered icons:
- `ICON_LAYERS = { swordsTriple: { back: 'swordsTripleBack', front: 'swordsTripleFront' } }`.
- `name="swordsTriple"` draws the back path, then the front path twice:
  1. at `strokeWidth + 3`, in the `halo` color;
  2. at `strokeWidth`, in the icon's color.
- `halo` is a new prop. Its default is `var(--icon-halo, transparent)`.
- Where the icon sits on its tile look's `bg` (the map tile, the legend, the Infoboard, the booklet), pass `halo={look.bg}`.

**Then:** `looks.ts`'s `extreme.icon` becomes `'swordsTriple'`. Everything that reads `TILE_LOOKS` follows, including the illustrated map's Legend and the booklet's Special Tiles demo. The **Overcome** stamp keeps `chevronsUp`: it isn't the tile.

**Test:** `looks.test.ts` checks that Extreme's icon is `swordsTriple` and Challenge's is `swords`.

---

## 3. Leveling up costs the step's tier

**Today:** learning a step costs its tier (II 2, III 3, IV 4), and opening another path's first step costs 2. Every level after that costs 1 (`BALANCE.trails.cost.level`).

**Now:** a level costs the same as its step's tier.

| Step | To learn | Each level up |
| --- | --- | --- |
| Tier I (your first path's, free) | free | **1** |
| Tier I (another path's first step) | 2 | **1** |
| Tier II | 2 | **2** |
| Tier III | 3 | **3** |
| Tier IV | 4 | **4** |

**`BALANCE.trails.cost`:** `level: 1` becomes `levelByTier: { 1: 1, 2: 2, 3: 3, 4: 4 }` (`TODO(wyatt)`, Wyatt's numbers).

**One helper:** `levelUpCost(step)` in `src/engine/trails.ts`. It returns the step's own `levels[n].cost` if it has one (none do today), else `levelByTier[step.tier]`. Use it everywhere that reads `cost.level` now:
- `levelCost` and `pointsSpentOn` (`src/engine/trails.ts`);
- `levelCards` (`src/ui/trails/trailsView.ts`): the NEXT chip and the sidebar;
- the refunds in `src/engine/save.ts` (around lines 901, 1398 and 1483). Old refunds were paid at the old cost, so pass the old cost (1) explicitly there; don't change what past migrations refund.

**Hikes in progress:** what's learned stays learned, and nothing is charged or refunded **(Claude's call)**. The Mysterious Pen's reset refunds at today's costs; that's fine.

**The words:** the Skill Trails view's NEXT chip and sidebar read the new cost by themselves. The booklet's Skill Trails page gets a line for it (spec 81's text, page 25).

**Tests:**
- each tier's level-up cost;
- another path's Tier I costs 2 to open and 1 to level;
- `pointsSpentOn` adds the new costs.

---

## 4. No more Tier V items

Item tiers stop at **IV**. Today the only Tier V items are three placeholders that do nothing, which come only by chance (`src/content/items/others.ts`, `TIER_3_STAND_INS`): **Tier V Tool**, **Tier V Clothes** and **Lucky Charm**.

**Remove:**
- `TIER_3_STAND_INS` and its three items (`tier3Tool`, `tier3Clothes`, `tier3Trinket`), and their place in `src/content/items/index.ts`.
- **Where a V could come from:**
  - `BALANCE.items.maxFoundTier` 5 → **4**. An Alpine find "one tier up" from IV stays IV.
  - `BALANCE.presents.tierOdds.tier3`: `{ 4: 95, 5: 5 }` → **`{ 4: 100 }`**. The big wish-list Present gives Tier IV.
  - Any other tier-5 item roll found by `grep -rn "tier: 5\|maxFoundTier" src`. Challenge tiers I–V are a different thing: leave them alone.
- **Master Crafter** (`src/content/stamps.ts`, `BALANCE.stamps.masterCrafter`): its last tier, `A Tier V item`, can't be earned any more. It becomes **`25 Tier IV items`** (`{ count: 25, tier: 4 }`, `TODO(wyatt): [25]`). A pass that already earned that tier keeps it.
- **Words:** any text that offers a Tier V item: the Present's wish-list lines, the items' help, and the gallery. Grep for `Tier V` outside challenges, minigames and stamps about challenges.

**Save 72:** a hike holding one of the three (in a bag, worn, on the station's counter, on the map or inside a Present) gets a **Tier IV item of the same type** in its place, at the same Quality.
- The Lucky Charm becomes a Tier IV trinket.
- The item is picked with the save's own seed, so it's the same every load **(Claude's call)**.
- Pass data that lists item ids (seen items, the gallery) just drops ids it doesn't know. Check that it does.

**Docs:** `docs/design/37-item-tiers.md`, section 8: add `Tier V items removed (Wyatt, Dec 21, spec 80). Tiers stop at IV.`

**Tests:**
- no item has tier 5;
- `foundTier` never returns 5;
- the big wish-list Present never gives a 5;
- save 71 with a `tier3Tool` in a bag loads with a Tier IV tool in its place.

---

## 5. Docs, branches, checks

- **Copy:**
  - this spec → `docs/design/80-trail-recap-icon-costs-and-tier-v.md`;
  - the mock-ups → `docs/mockups/dec21d/`.
- **`CLAUDE.md`:** add a row for this spec to its table of design docs, like the rows for 76 and 77. End it with `SAVE_VERSION 72, PASS_VERSION 8. Mock-ups in docs/mockups/dec21d/.`
- **Branches:** `dec21d-recap` (section 1), then `dec21d-icon-costs-tier-v` (sections 2 to 4).
- **Before each PR:** `npm run lint`, `npx tsc -b` and `npm test` all pass. Open a hike and check by eye:
  - **Recap:** start an Easy, Normal-length hike. Move a few hikers. Use the debug panel's (backtick) **Section** select to jump to the last section, then walk everyone to the summit. The recap plays, SKIP works, the score's TRAIL RECAP works, and the hike shows in Past Hikes with the button. The debug panel's **Summit** previews (`SummitDebug`) have no trail, so they go straight to the score.
  - **Extreme tile:** set a tile's special to `extreme` with the debug panel's tile tools, and look at the three swords on the map and in the Legend.
