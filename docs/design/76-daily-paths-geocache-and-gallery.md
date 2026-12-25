# 76: Daily paths, the Geocache, the Art gallery's sections, no hats, the Fly Block swat and the Woods Monster's fire and rune circles (Dec 21)

Wyatt's Dec 21 list. The tutorial booklet (his item 2) is the next package; everything else is here:

| # | What | Section |
| --- | --- | --- |
| 1 | The Daily Challenge shows each hiker's path, and some themes let you pick it | 1 |
| 3 | Hats come out of the game | 2 |
| 4 | The Geocache gives items: 1 to 4 capsules, one per hiker on the tile | 3 |
| 5 | Calmer animated colors in minigames; still in the Gallery's previews | 4 |
| 6 | The Art gallery gets HIKERS, ITEMS, RANGERS, TRAITS and BIOMES | 5 |
| 7 | The sip sound in the Minigame Gallery (bug) | 6 |
| — | Claude's ideas in Dodge become ordinary attacks (the switch goes) | 7 |
| 8 | Fly Block: a swat with a cooldown | 8 |
| 9 | The Woods Monster: full-height fire, and rune circles in four colors | 9 |
| 2 (part) | The SYLLABUS code, ready for the booklet's Settings page | 10 |

His item 7 (which sounds are silent, which art is a placeholder) is answered in the update notes, not here.

Mock-ups are in `docs/mockups/dec21/` (section 12).

Numbers in [brackets] are first guesses: put them in `BALANCE` with `// TODO(wyatt):`. A rule marked **(Claude's call)** is a reading of Wyatt's words that he hasn't confirmed; list each one in the PR.

---

## 1. Daily Challenge paths

Today every daily hiker starts on their first path (`dailyStarts` in `src/ui/daily/dailyStart.ts`). From now on:
- the Daily window shows each hiker's path;
- the theme decides whether the path is set, picked by the player, or picked at random.

### 1.1 Four kinds of theme

Add `path` to each theme in `src/content/dailies.ts`:

```ts
path: { set: ClassId } | 'pick' | 'random' | 'surprise';
```

| Kind | Themes | What happens |
| --- | --- | --- |
| **Set** (the class's path) | LOL (leader), ScAvengers Assemble (scavenger), Master Chef (chef), Commando (hardy), Garbage Day (crafter), Paper Thin (crafter), Last Hike (support), Speed Run (trekker), Money Talks (moneymaker), Storm Chasers (naturalist), Dodge Day (challenger), Brain Games (academic) | Every hiker starts on their tree of that class. |
| **Pick** | Family Reunion, Plush Party, Green Horns, Mixed Bag, Who Let the Dogs Out **(Claude's call: Wyatt's list didn't name it)** | The player picks each hiker's path in the Daily window, before START. |
| **Random, shown** | Sneak Peek, Top Tier, CATastrophe | Each try rolls each hiker's path at START. The window shows what it could be. |
| **Surprise** | Wild Card | Nothing shows: its hikers are ? cards until the try starts (as today). |

Notes on the kinds:
- **Dodge Day and Brain Games** name their hikers (`ids` rules). Their path is the class their reason names. A hiker without a tree of the set class starts on their first tree (a test checks that none of today's themes does this).
- **Random paths** are rolled from the try's seed: `dayRng(dayKey, 'paths|try' + tryNo)`, one roll per hiker in party order. Two tries can differ; reloading a try never does (the roll is stored in the try's `state.daily`, see 1.4).

### 1.2 The path badge

On each hiker's square in the Daily window:
- a badge at the bottom-right corner;
- [38] px on the computer, [30] on the phone;
- 3 px ink border, a 3 px ink drop.

What the badge shows depends on the kind:

| Kind | Badge |
| --- | --- |
| Set | The path's class color, with its class glyph (`CLASS_GLYPHS`, `Glyph`) in cream. |
| Pick | The picked path, as Set, plus a small cream circle at its top-left with the `swap` icon. Until the player picks, it shows the first path. |
| Random | Brown-grey (`#6b5f52`), with a dashed border, a cream `?` in the middle and the `dice` icon in the small circle. |
| Surprise | No badge. |

Clicking (tapping) the badge opens the path pop-up (1.3). The rest of the square does what it does today.

### 1.3 The path pop-up

**On the computer:**
- a parchment card [380] px wide;
- under the hiker's row, its arrow pointing at the badge;
- it closes on a click outside, Escape, or the badge again.

**On the phone:**
- a card [640] wide, centered over the window, with the window dimmed behind;
- two columns (the choices on the left, the steps on the right);
- an ✕ in the corner.

**The head** is a band in the path's class color (brown-grey for Random), with:
- the class glyph;
- the kicker: `{NAME} · SET BY TODAY'S THEME`, `{NAME} · PICK A PATH`, or `{NAME} · PICKED AT RANDOM WHEN YOU START`;
- the tree's name (`Hardy Path`), or `One of these paths` for Random.

**The choices:**
- **Pick:** one row per path, each with its class dot, the class name, and a ✓ on the picked one. Clicking a row picks it at once: the badge changes, and the pop-up stays open.
- **Random:** the same rows, with no ✓.
- **Set:** no rows.

**The steps** (Set and Pick only):
- the picked tree's steps in order;
- each with its tier numeral (I to IV), its badge (`TrailBadgeIcon` with `stepLook`) and its name.

**The button:**
- **VIEW WHOLE TREE** (Set, Pick) opens `PathsWindow` on that hiker, with the day's hikers as its `order`.
- **VIEW THE TREES** (Random) opens the same window.

### 1.4 What START uses

- `dailyStarts` takes the daily and the pass's picks:
  - **Set:** the tree of the set class;
  - **Pick:** the pick, else the first tree;
  - **Random:** the roll;
  - **Surprise:** the first tree (as today).
- **Picks are kept on the pass:** `pass.daily.paths = { day, picks: Record<hikerId, treeId> }`.
  - A new day clears them.
  - They stay across tries the same day.
  - New Faces themes never use them.
- **The try's paths** go in `state.daily.paths` (optional, `Record<hikerId, treeId>`) so a reloaded try shows them.

### 1.5 Checking any day (debug)

With debug on, `?day=YYYY-MM-DD` in the address sets the Daily's day: the menu's row, the window, START and the try count all use it. This lets each kind be checked:

| Day | Theme | Kind |
| --- | --- | --- |
| 2026-12-21 | Commando | Set |
| 2026-12-22 | Family Reunion | Pick |
| 2027-01-11 | Wild Card | Surprise |
| 2027-01-15 | Sneak Peek | Random |

### 1.6 Tests

- Every theme has a `path`.
- Every Set theme's hikers have a tree of that class, today and on a sample of [60] days.
- A Pick is kept across tries the same day, and cleared the next day.
- A Random roll is the same for the same day and try, and differs across tries on some day in a sample.
- The window shows no badge for Wild Card.

---

## 2. Hats come out

Wyatt: remove them entirely, **with no refund** for hats bought.

### 2.1 Delete

| What | Where |
| --- | --- |
| The hat code | `src/ui/hats/` (HatFitter, HatLayer, hatAnchors, hatFit, hats.test, CSS) |
| The hat data | `src/content/hats.ts`, `src/store/hats.ts` |
| The shop's category | `src/ui/shop/cosmetics/HatsCategory.tsx` (and its CSS), `hatWords.ts` |
| The art | `public/assets/hats/` |
| The prices | `BALANCE.cosmetics.hats` |
| The debug route | `#debug-hats` in `App.tsx` |

### 2.2 Change

**The shop:**
- `shopWords.ts`: drop `hats` from `CosmeticCategory` and its chip.
- Cosmetics' line becomes `FLAGS, TABLES AND MORE`.
- `CosmeticsPane.tsx`: drop the category. **FLAGS** is first.

**Portraits:**
- `HikerPortrait` loses its `hats` prop and `data-hats`.
- `HikerCard` loses `hat` and the hat layer.
- Every caller drops `hats` / `hat={null}`: PartyFrames, HikerTokens, DrawerBodies, PartyStrip, TurnCard, SummitScreen, PastHikesWindow, GalleryHikerPick, PackRip.
- `hikerLooks.ts` loses `hats()`.

**CSS** that only let hats stick out:
- `.box[data-hats]` (HikerPortrait);
- `.hats` (HikerCard);
- `.portrait:has([data-hats])` (PartyFrames);
- `.token:has([data-hats])` (MapView);
- `.circle[data-hats]` (GalleryHikerPick).

Keep MapView's round-token rule for rings.

**The pass:**
- `PassStyle` loses `hats`.
- `normalizePass` drops `style.hats` and every `hat:` id in `cosmetics`.
- `PASS_VERSION` 6 → 7 (section 11).

**Tests:** update the ones that build a style with `hats` (coop, goldenCaps, playerColors, tradingPost: five chips, FLAGS first).

**Not hats:** the word "hat" in minigames (Cocoa Counter's, Train's and Incoming Bike's characters, the Abandoned Ranger Station's flashlight hat, pixel sprites) is art, not the cosmetic. Leave those alone.

---

## 3. The Geocache

Today a Geocache space (`special: 'geoCache'`) has an icon and a landing sound and does nothing. Now it holds items.

### 3.1 The button

A hiker on an unopened Geocache tile gets an encounter button, like the Merchant's:
- `encountersFor` adds `{ kind: 'geoCache', label: 'OPEN THE GEOCACHE', icon: 'package' }`;
- `EncounterKind` adds `'geoCache'`.

It's free (no action and no Energy), as the Merchant is.

### 3.2 Opening it

Pressing it is a new action, `{ type: 'openGeoCache', tileId }`. It rolls everything at once (seeded, `state.rng`) and puts `state.geoCache` up.

**The openers:** the active hikers on the tile at that moment, in party order.

**How many capsules:** 1 to 4, weighted 1 [45], 2 [30], 3 [17], 4 [8].
- There can be fewer capsules than hikers. The first openers in party order get one; the rest get **NONE LEFT**.

**Each capsule's type:** tool [30], clothes [25], food [30], trinket [15]. No shelters **(Claude's call)**.

**Each capsule's tier:** the biome's tier here (`tileTier`) plus a shift that depends on how many hikers stand on the tile:

| Hikers on the tile | −1 | +0 | +1 | +2 |
| --- | --- | --- | --- | --- |
| 1 | | | [40] | [60] |
| 2 | | [30] | [50] | [20] |
| 3 | | [55] | [40] | [5] |
| 4 or more | [20] | [65] | [15] | |

- The result is kept within I and the crates' item cap (`BALANCE.rewards.crates.itemTierCap`).
- Fewer hikers, better finds: that's Wyatt's rule. The numbers are guesses.

**Each capsule's item:**
- one of `findableItems(type, tier, state)` that takes a Quality (as crate items do);
- a lower tier if there are none;
- Quality from the crates' item Quality.

**Afterwards:**
- The tile is marked `geoCacheOpened: true`. The button never comes back.
- **Capsules nobody opened are lost (Claude's call).** Otherwise bringing fewer hikers would cost nothing, and the trade-off is the point.

### 3.3 The capsule window

It's built like the reward crates (`CrateScreen`): the trail blurred behind, everything else waiting.

- **Title:** `GEOCACHE FOUND!` in gold.
- **The line under it:** `{n} capsules for {m} hikers here. Each one opens one. Fewer hikers, better finds.` (Words in 76-game-text.)
- **The capsules** in a row. Each is a screw-top canister:
  - an olive body;
  - a ridged cap in its type's accent (`TYPE_LOOK[type].accent`);
  - a cream sticker with the type's icon (`TYPE_ICON`) and the type's name;
  - the tier numeral on a dark tag at the bottom.
  - They drop in one after another, like crates.
- **The chip** says whose turn it is: `{NAME}: PICK A CAPSULE`.
- **The openers' row** at the bottom: each opener's face and **PICKING**, **NEXT**, **DONE** or **NONE LEFT**.

**Opening a capsule** (`{ type: 'pickCapsule', hikerId, index }`):
1. The cap twists and flips off. A soft glow comes out, and the item's card rises out of the capsule.
2. The chip becomes `{ITEM}: WHO GETS IT?`.
3. A panel at the bottom says `GIVE IT TO A HIKER ON THIS TILE`. It has a button for each hiker on the tile: face, name, `Bag n/m`. The opener is picked first.
4. A hiker with a full bag shows `Bag full` and can't be picked.
5. Picking a hiker gives it to them (`{ type: 'giveCapsule', index, to }`). The opener's face goes on the capsule, and the next opener's turn starts.

**If every bag on the tile is full,** the panel says `No room in any bag here.` and one button, `LEAVE IT`. The item is lost, with a trail log line.

**When every capsule is open** (or every opener is done):
- the line becomes `Every capsule is open.`;
- **CONTINUE** closes the window (`{ type: 'closeGeoCache' }`).

**Phone:**
- the same window on the phone stage, capsules at [0.62] scale;
- while giving, the line under the title hides, and the give panel sits under the capsules.
- Names on it are at least [14] px on screen.

### 3.4 Engine

| What | |
| --- | --- |
| Type | `GeoCacheOffer { id, tileId, capsules: { type, tier, itemId, quality, openedBy?: HikerId, givenTo?: HikerId \| 'lost' }[], openers: HikerId[] }` |
| Field | `state.geoCache` (optional) |
| Field | `Tile.geoCacheOpened?: true` |
| Actions | `openGeoCache`, `pickCapsule`, `giveCapsule`, `closeGeoCache` |

While `state.geoCache` is up:
- only those four actions and `debug` are allowed, like `CRATE_STEPS`;
- co-op: the opener's player picks and gives (`coop.ts`: `pickCapsule` and `giveCapsule` by the opener's owner; `closeGeoCache` by either player).

**The trail log:**
- `{Name} opened a capsule: {Item}.`
- `{Item} went to {Name}.`
- `No room for {Item}. It stayed in the geocache.`

**Sounds:**
- the button: `space.geoCache`;
- the capsules landing: `ui.crateDrop`;
- a cap popping: `ui.crateOpen`.

These are placeholders until Wyatt makes his own.

**Saves:** `SAVE_VERSION` 69 → 70 (section 11).

### 3.5 Tests

- Count, type and tier come from the seed.
- The tier shift follows the hiker count.
- The tier stays within the cap.
- Openers past the capsule count get none.
- A full bag can't be picked.
- All full: lost, with the log line.
- The tile can't be opened twice.
- Co-op: the other player can't pick for the opener.

---

## 4. Calmer animated colors in minigames

Today an animated player color steps through its `keys` [6] times a second (`useMinigameColor`, `hikerColorAt`). Thunderstorm flashes from near-black to white several times a second. Wyatt wants them slow and not distracting, more of a gradient. The Gallery's previews shouldn't move at all.

### 4.1 In a game

**One slow cycle:**
- An animated color goes through its keys once every [8] s, blended between them.
- The clock steps [24] times per cycle: every [0.33] s, a small step.
- Each key is pulled toward the color's still shade:
  - [40]% for the weather colors (Rain, Thunderstorm, Heat Wave, Snow, Wind);
  - [15]% for the rest, so they stay bright.
- The blend is smoothstep between neighboring keys.

**Shine colors** (the gems, Gold, Holographic, Prismatic):
- The flash becomes a soft [0.6] s fade to [50]% of the facet and back, every [5] s.
- Today it's a full flash for 2 frames every 2.6 s.

**`hikerColorFrames`** returns the [24] blended steps (plus the shade and flash), so games that tint sprites ahead of time still can.
- **Under Lighter:** only the keys, softened, each held for cycle ÷ keys. No in-between steps, so fewer tinted sprites.

**Reduced motion:** the still shade, as now.

The picture is `minigame-colors-calmer.png`: now and calmer, 8 seconds of each, for six colors.

### 4.2 In the Gallery's previews

The Minigame Gallery's tiles and pages draw each game's still (`PREVIEWS` in `src/ui/minigames/runners.tsx`). Its hikers there hold their still shade:
- add a `StillColors` context that makes `useMinigameColor(s)` return the shade;
- wrap every `PREVIEWS` still in it, in MinigameGrid, GamePage and MinigameTesting.

The hover demos and the game page's bot demo keep the calm animation.

---

## 5. The Art gallery's sections

Gallery → ART gets a row of section buttons above the poster chips:

```
POSTERS · HIKERS · ITEMS · RANGERS · TRAITS · BIOMES
```

These are the same chip style as the kind chips, with an icon each:
- `flag`, `user`, `backpack`, `tent`, `sparkles`, `sprout`;
- [44] px tall.

**POSTERS** is today's wall, with its ALL / CHALLENGE / OPPORTUNITY chips under the row. The other sections replace those chips with a count on the right.

**Rules for every section:**
- **An unseen entry** is a silhouette with `???`: a dark shape where there's art, else a dark tile.
- Clicking an unseen entry shakes it, with `ui.error`, and a hint as its title (76-game-text).
- **A seen entry** opens big over the whole window, like a poster does (the `.big` layer):
  - the art plus more about it, on a parchment card;
  - an ✕;
  - Escape or a click outside closes it.
- Tiles are built only near the view (`useNearIn`), like the poster wall.
- **DEV mode** (the DEV code, or debug) shows everything.

**Phone:** the Gallery window stays in its ComputerBox as today. The mock-up `gallery-8-traits-phone.png` is that window on the phone.

### 5.1 HIKERS

**What it lists:** every roster hiker but WIP ones, in roster order, 8 to a row.

**Seen:** unlocked on this pass (`passHikerIds`). The count is `HIKERS n / N`.

**A tile:**
- the portrait (`HikerPortrait`, `view="strip"`, 3:4, list art, plain);
- the name;
- small class dots for their paths at the bottom-left.

**The big view:**
- the portrait on the left, full art in the pass's foil;
- on the right:
  - their households;
  - their name, and title (`“ALWAYS PREPARED”`);
  - **PATHS**: a row per tree, with class color, glyph, tree name and its trait names;
  - `ON THIS PASS: {n} HIKES · {n} SUMMITS`, from Past Hikes' `party`.

### 5.2 ITEMS

**What it lists:** every item of the five types (no Present), grouped by type in `TYPE_LOOK` order, each group sorted by tier. Each group has a heading in its accent color and a count.

**Seen:** a hiker on this pass has held it (5.6). The count is `ITEMS n / N`.

**A tile:**
- the `ItemCard` at [112] px;
- its name.

**Unseen:** the card in silhouette and `???`.

**The big view:**
- the card at [260] px;
- its type and tier (`TIER II TOOL`);
- its recipe if it has one, drawn as the Recipe Book draws a row.

### 5.3 RANGERS

**What it lists:** the eight station rangers (`STATION_THEMES`), then the Traveling Trader. 4 to a row.

**Seen:** met on this pass (5.6). The count is `RANGERS MET n / N`.

**A tile:**
- the portrait (`public/assets/shopkeepers/`) on a pale green panel;
- the ranger's name;
- the station's name;
- unseen: `NOT MET YET` in place of the station.

**The big view:**
- the portrait big;
- the station's name;
- its specialty;
- the pop-up's name;
- their greeting line (`popup.greet`).

### 5.4 TRAITS

**What it lists:** every trait in the Skill Trails, one tile per trait (a `step: 'new'` step and its chain of upgrades, through `upgrades`).

**Grouped by class,** in `CLASS_NAMES` order. Each group has a heading:
- the class dot and glyph;
- the class name;
- `n / N`;
- a rule in the class color.

8 to a row. Two hikers' steps with the same name (Singer, Artisan Smith, Nose for Trouble…) are one tile with both owners.

**Seen:** a hiker who has it is unlocked on this pass. This is Wyatt's rule: *a trait only shows when a hiker with it is unlocked.* The count is `TRAITS n / N`.

**A tile:**
- a top band in the class color;
- the badge (`TrailBadgeIcon` with `stepLook`, [58] px);
- the name;
- small `LEVEL 1`.

**Unseen:** the tile goes grey, with a dark diamond and `?`, `???` and `LOCKED`.

**The big view:**
- **Left side,** in the class color:
  - the badge big on cream;
  - the name;
  - a pill `{CLASS} TRAIT`;
  - its kind: `ALWAYS ON` (passive), `USABLE · {uses}`, or `ON / OFF` (toggle);
  - **WHO HAS IT**: each owner's face, name and path. A locked owner shows a black face and `???`.
- **Right side, EVERY LEVEL:** a row for each level of each step in the chain, in order:
  - `TIER I` and `LEVEL 1`, then the words at that level (`atLevel(step, n, lv)` with that step at `n`);
  - an upgrade's first row starts with its name in bold (`Lead the Way II.`);
  - Level 1 of Tier I is outlined.

**Dropped (spec 77, section 10):** Wyatt kept the trait icons as they are, so the fallback below isn't built. Every trait shows the icon it showed before.

**Icons found on the way:** the trees use their own icon for only 11 traits today. `stepIcon` in `src/content/trails/traits.ts` reads a short table. **26 more traits already have a file named after them** in `public/assets/traits/` that nothing uses:
- Alpha Dog, Tank Butt, Trespasser, Day Napper, Wanderer, Pirate;
- Wise, Fluff Armor, Artisan Architect, Artist, Nugget Puker;
- Bossy, Soccer Mom, Coach, Therapist;
- Nocturnal, Mouser, Shifty, Singer, Short…

**The fix:**
- When a chain has no `ICONS` entry, `stepIcon` falls back to the file named `kebabName(name)` of the chain's first step, with any trailing ` II`, ` III` or ` IV` dropped (Wise III → `wise`), when that file is on disk.
- Add two spellings by hand: Archeologist → `archaeologist`, and Traveller → `traveler`.

This shows them in the Skill Trails, the hike, and here. The rest keep the class glyph until Wyatt draws them; the update notes list them.

### 5.5 BIOMES

**What it lists:** every biome (`BIOME_IDS`), 4 to a row.

**Seen:** reached on a hike on this pass (as BIOMES VISITED counts). The count is `BIOMES REACHED n / N`.

**A tile:**
- the menu still (`menu/maps/{id}.webp`) where there is one, else the biome's color;
- a dark band with the name and `BIOME 1`, `2` or `3`.

**Unseen:** a dark tile with `???` and `NOT REACHED`, with no still showing through.

**The big view:**
- the still (or the color) wide;
- the name;
- its line (`Easy walking out there…`);
- `REACHED ON {n} HIKES`.

### 5.6 What the pass records

| Field | When it fills |
| --- | --- |
| `record.seenItems: string[]` | The pass store, on each game change: any item id in a hiker's bag or worn items that isn't in the list yet. The same follower as `seenCards`, cheap: at most a few dozen ids. |
| `record.metRangers: string[]` | A station visit (`state.station` appears: its `themeId`); opening a pop-up Merchant's window (its `PopupState.themeId`); opening the Traveling Trader (`'trader'`). |
| Biomes | Already there (`biomesReached`, Past Hikes). |
| Hikers, traits | From `passHikerIds`. |

- **Old passes start with both lists empty (Claude's call).** Nothing in Past Hikes says which items or rangers were met.
- **The DEV code** adds every item and ranger too.
- `unlocksMayChange` doesn't need these (no unlock reads them).

### 5.7 Tests

- Each section's count.
- A trait shows only when an owner is unlocked.
- A shared trait has both owners.
- The name fallback finds `alpha-dog` for Cody's Alpha Dog.
- `seenItems` fills from a bag.
- `metRangers` fills on a station.
- An unseen tile shakes and doesn't open.

---

## 6. The sip sound in the Minigame Gallery

The sip (`item.drink`) plays when scrolling fast in the Minigame Gallery and on any Cocoa Counter button.

**Why:**
- The Gallery's stills mount and unmount as they come near the view, and a settings change remounts them.
- Cocoa Counter plays its sip in an effect on `servedAll(game)`: `if (total > 0) mgSfx('item.drink', …)` in `CocoaCounter.tsx`, near line 686. That effect isn't guarded by `still`, and it fires on mount whenever the still's game has anything served.

**Fix:**
1. **Cocoa Counter:**
   - play the sip only when `total` goes up from its last value (a ref, as `steps` does);
   - never when `still`.
2. **Every still is muted:**
   - wrap each `PREVIEWS` still in a component whose layout effect calls `muteSounds()`, and undo it on unmount (the way `DemoRunner` does);
   - in MinigameGrid, GamePage and MinigameTesting.
3. **The audit:**
   - check every game for a sound in an effect keyed on a count that can be above zero at mount;
   - guard each with `!still` and "went up".
   - The PR lists what it found.

**Test:** mounting each still with sounds on plays nothing (`onSound` listener).

---

## 7. Claude's ideas in Dodge become ordinary attacks

Wyatt has played them all. 32 attacks carry `claudesIdea`:

| Where | How many |
| --- | --- |
| `claudesIdeas.ts` | 10 |
| Snow Leopard and Snowgirl | 9 |
| The Woods Monster | 5 |
| The Eagle | 4 |
| Bear with a Gun | 2 |
| Ants | 2 |

**What to change:**

**The flag:**
- Delete the `claudesIdea` field from the attack type (`dodge/types.ts`), and every `claudesIdea: true`.

**`animals.ts`:**
- `pool` and `attackChoices` lose their `ideas` parameter and the `keepIdeas` logic.
- The choices lose `claudesIdea`.

**The setting:**
- `catalog.ts`: delete the dev setting `ideas` (`Include Claude’s ideas`) and the ` · Claude’s idea` suffix on attack names.
- `Dodge.tsx` (`pickOf(settings, 'ideas')`) and `logic.ts` stop reading it.
- Old saved settings with `ideas` are ignored.

**Renames:**
- `attacks/claudesIdeas.ts` → `attacks/moreAttacks.ts`, with:
  - `CLAUDES_IDEAS` → `MORE_ATTACKS`;
  - `CLAUDE_RULES` → `MORE_RULES`;
  - `ClaudePart` → `MorePart`.
- `ui/.../parts/ClaudesIdeasParts.tsx` → `MoreAttackParts.tsx`, with `CLAUDES_DRAW` → `MORE_DRAW`.

**Comments:**
- Balance comments that say "Claude's ideas" (near lines 7397, 7677 and 7775) and the doc comments in `gunBear.ts` and `ants.ts` say what the attacks are instead.

**Tests:**
- `attacks.test.ts`'s ideas-off checks go.
- GalleryWindow and minigames tests drop the setting.

Every attack is in its animal's pool from now on. Wyatt may notice Dodge feels busier at low tiers. If so, he can cut attacks one by one.

**Not this:** `docs/design/40-music-placeholders.md`'s "Courtesy credit (Claude's suggestion)" heading is about music credits, not a minigame. It stays.

---

## 8. Fly Block: the swat

Wyatt: *Space or a tap swats the swatter a little way, taking out flies in that part of the row, with about a 2 second cooldown.*

### 8.1 What it does

**The swat:**
- The swatter shoots out along its lane, [40] units of the lane's 110, and back, over [0.18] s.
- Every fly in its lane within [40] units of the ring at that moment is hit:
  - a fly, fast fly or zig-zag fly is knocked out (SWAT, like a block);
  - a horsefly loses one of its 2 swats and is knocked back its `knockBack`;
  - **a bee in the stretch stings: a bite (Claude's call).** Bees are to be let by, as with blocking.

**The cooldown:**
- Then a [2] s cooldown.
- A ring around the pie in the hiker's color fills over it. Full means ready.
- Pressing during the cooldown does nothing (a soft `ui.error`, [0.3] s apart at most).

**Moving** stays as it is, and works during a swat.

### 8.2 Controls

**Computer:**
- Space, W or ↑;
- or a click on the swatter itself;
- clicking the left or right half still moves.

**Phone:**
- a tap anywhere on the game (swipes still move);
- or a **SWAT** button in the left strip, under ◀.

**The hint line** becomes `A/D OR TAP A SIDE: MOVE ONE PANEL. SPACE: SWAT. BLOCK THE FLIES; LET THE BEES BY.`

**The pop-up's How to play and Controls** add the swat (76-game-text).

### 8.3 Engine and bot

| What | |
| --- | --- |
| State | `FlyBlockState.swat?: { at: number }` (the time it began); `cooldownUntil: number` |
| Function | `swat(s)`: pure, returns the same state while cooling down |
| Ring events | `'swat'` and `'sting'` as today, so the sounds and SWAT! label work |
| Sound | the whoosh `dodge.whoosh` as the swatter goes out |
| Balance | `BALANCE.minigames.flyBlock.swat = { reach: 40, sec: 0.18, cooldownSec: 2 }` |

**The bot:** it swats when [2] or more flies (not bees) are within reach in its lane, or a fast fly is within [25].

**Tests:**
- A swat clears flies within reach, and only in its lane.
- A horsefly takes two.
- A bee stings.
- The cooldown holds.
- Seeded play is the same twice.

The picture is `flyblock-swat.png`.

---

## 9. The Woods Monster

Both attacks use the challenge's tier (`state.hudTier`, I to V), not Dodge's 1-to-3 level.

### 9.1 Fire

Wyatt:
> Reaches all the way to the top or bottom, with a longer delay between the top and bottom coming out. On lower tiers a few flames don't come out and have no "!"; you get to those columns. Higher tiers: only 1 safe column.

**How Claude reads it:**

**Columns:**
- The box is split into columns: [10–12] at Tiers I–II, [12–14] at III–V.
- Each flame fills [0.85] of its column.

**Full height:**
- Every flame reaches the far wall.
- A floor flame's tip touches the ceiling, and a ceiling flame's tip touches the floor.
- It keeps its full width for [75]% of its length and narrows to its tip in the last [25]%. The hit shape follows: a rectangle and a triangle.

**Two waves, from opposite sides:**
- Wave 1 comes from one side (floor or ceiling, a coin flip) and wave 2 from the other.
- Wave 2 comes [1.0] s after wave 1 at Tier I, down to [0.6] s at Tier V. Today the ceiling set comes with the floor set.
- Between them, the burning columns are split about half and half.
- **This replaces** the old second set in the gaps (Tier II+) and the ceiling-from-Tier-III rule (`secondFrom`, `ceilingFrom` go).

**Safe columns:**
- Some columns never burn: Tier I [3], II [2], III [2], IV [1], V [1].
- They have no "!" at either end.

**The "!":**
- Shown only over columns that will burn: below the box for a floor flame, above for a ceiling flame.
- All show at the warning. Wave 2's are dim until wave 1 is up, then bright.

**Fair:**
- The column the sprite is in when the attack starts never burns in wave 1.
- At least one safe column is within [70] units of the sprite.

**Rise, flicker and sink:** as now ([0.2], [1.2], [0.2] s).

**Balance:** `fire` becomes:

```ts
{ columns: { low: [10, 12], high: [12, 14] }, width: 0.85, fullFor: 0.75, safe: [3, 2, 2, 1, 1], waveGapSec: [1.0, 0.9, 0.8, 0.7, 0.6], reachToSafe: 70, riseSec, flickerSec, sinkSec, frameSec }
```

The picture is `monster-1-fire.png`: the warning, the floor wave, the ceiling wave, and Tier V with one safe column.

### 9.2 Rune circles

Today: a ring of runes draws itself around the sprite over [1.2] s, then the inside erupts for [0.2] s.

From now on:
- **The ring draws as now.**
- **When it closes,** it flashes and takes a color, picked by tier. That color decides what it does.
- **There's no separate eruption.**
- The attack shows as **Rune circle** (its id stays `ritual`).

**Size:** radius [20, 22, 24, 26, 28] units by tier, in the 170 × 110 box.

**The colors:**

| Color | From | What it does |
| --- | --- | --- |
| **Purple** | Tier I | Stays [4] s and slowly grows to [1.5]× its radius. Inside it, the sprite moves at [50]% speed. |
| **Red** | Tier II | Stays [3] s at its size. Inside it is a hit (the usual hit and safety time). |
| **Yellow** | Tier III | Stays [4] s. Every [0.6] s it shoots [6] small stars from its middle, in a ring that turns [20]° each time, at [60] units/s. A star is a hit. Entering the circle gives the sprite [+40]% speed for [2] s (entering again refreshes it). |
| **Blue** | Tier III | Stays a random [2–4] s. Then a "!" shows over it for [1] s. Then flames come in from the box's edges, all round, toward the circle, over [0.4] s, burn [0.6] s, and go. Inside the circle is the only safe spot. |

**Weights** (rolled when the ring closes):

| Tier | Colors |
| --- | --- |
| I | purple |
| II | purple [60], red [40] |
| III–V | purple [35], red [25], blue [20], yellow [20] |

**More than one:**
- Tier IV: [1–2] circles at once; Tier V: [2–3].
- The first is around the sprite. The others are at random spots inside the box, at least [8] units apart (edge to edge).
- **Each a different color.** Never blue with red (red inside blue's only safe spot would be unfair). Never two blues.

**More often:** the ritual's weight in the Woods Monster's pool by tier is [1, 1, 1.5, 2, 2.5]. `AnimalAttack` gets an optional `weightByTier`.

**The look**, in the game's palette:
- purple `#b98cf0`, red `#e5624a`, blue `#6fb6ff`, yellow `#f2d25a`;
- each with a see-through fill ([35]%) and the rune ring in its color;
- purple shows a faint ring where it will grow to;
- blue's flames are the fire's pale green, as tongues pointing in.

**Sounds:**
- closing: `dodge.spooky`;
- blue's flames: `dodge.flame`;
- yellow's stars: `dodge.throw`.

**Balance:** `ritual` becomes:

```ts
{ radius: [20, 22, 24, 26, 28], drawSec: 1.2, runes: 6, colors: {…weights by tier}, count: { 4: [1, 2], 5: [2, 3] }, purple: { sec: 4, grow: 1.5, slow: 0.5 }, red: { sec: 3 }, yellow: { sec: 4, everySec: 0.6, stars: 6, turnDeg: 20, speed: 60, boost: 0.4, boostSec: 2 }, blue: { sec: [2, 4], warnSec: 1, inSec: 0.4, burnSec: 0.6 }, apart: 8, poolWeight: [1, 1, 1.5, 2, 2.5] }
```

**Tests:**
- The colors by tier.
- Never blue with red.
- The blue spot is safe while all else in the box is hit.
- Purple slows.
- Yellow's boost.
- Seeded the same twice.

The picture is `monster-2-rune-circles.png`.

---

## 10. The SYLLABUS code

For the booklet's Settings page (the next package), Wyatt wants a secret code: **SYLLABUS** gives 20 golden caps, once per pass. Add it now so the booklet only needs its words:

- `CODES = ['DEV', 'SYLLABUS']`.
- `applyCode` returns `{ pass, said }` in place of the pass or null:
  - `said` is `'unlocked'` (DEV), `'caps'` (SYLLABUS, first time), `'used'` (SYLLABUS again) or `'no'`.
- `TrailPass.codesUsed?: string[]` keeps SYLLABUS once used.
- The caps go through the same path as other golden caps, so the menu's count and any cap sound update.

**Settings' line:**

| When | Line |
| --- | --- |
| DEV | `Code accepted. Everything on this pass is unlocked.` (as now) |
| SYLLABUS, first time | `Code accepted. +20 golden caps.` |
| SYLLABUS again | `That code was already used on this pass.` |
| Anything else | `That code doesn’t work.` |

The number is `BALANCE.codes.syllabus = 20`. Wyatt named it, so it's not a guess.

**Two more codes** (Wyatt, Dec 25), numbers in `BALANCE.codes`:

- **XMAS** gives 200 golden caps, once per pass.
- **ROSEBUD** gives 50 golden caps every time it's typed. It's a secret: nothing in the game mentions it.

---

## 11. Saves and versions

| What | From → to | Change |
| --- | --- | --- |
| `SAVE_VERSION` | 69 → 70 | `state.geoCache` (optional), `Tile.geoCacheOpened` (optional), `state.daily.paths` (optional). No migration. |
| `PASS_VERSION` | 6 → 7 | `style.hats` and `hat:` cosmetics dropped; `record.seenItems` and `record.metRangers` (empty); `daily.paths` (optional); `codesUsed` (optional) |

Check the save code round-trips a pass with the new fields.

---

## 12. Mock-ups (`docs/mockups/dec21/`)

| File | What |
| --- | --- |
| `daily-1-class-theme-computer.png` | The real Daily window (Commando), path badges, Nathan's pop-up open |
| `daily-2-pick-theme-computer.png` | Family Reunion: pick rows (Coco: Hardy or Support) |
| `daily-3-random-theme-computer.png` | Sneak Peek: dice badges, one of these paths |
| `daily-4-pick-theme-phone.png`, `daily-5-class-theme-phone.png` | The phone's centered two-column pop-up |
| `geocache-1-button-computer.png` | OPEN THE GEOCACHE on a real hike (the real `EncounterButtons`) |
| `geocache-2-pick-computer.png` | 3 capsules for 4 hikers: Test Leader picking, Test Plush none left |
| `geocache-3-give-computer.png` | The Swiss Army Knife out, GIVE IT TO A HIKER ON THIS TILE (one bag full) |
| `geocache-4-done-computer.png` | Every capsule open, CONTINUE |
| `geocache-5-button-phone.png` to `geocache-7-give-phone.png` | The same on the phone stage |
| `gallery-1-traits.png` | ART → TRAITS (the real Gallery window, Wyatt's pass): grouped by class, locked ones grey |
| `gallery-2-trait-big.png` | Dog Mom's big view: every level, who has it |
| `gallery-3-hikers.png`, `gallery-4-hiker-big.png` | HIKERS and Grandpa Wink's big view |
| `gallery-5-items.png`, `gallery-6-rangers.png`, `gallery-7-biomes.png` | ITEMS, RANGERS, BIOMES (which ones count as seen is faked in the mock-up) |
| `gallery-8-traits-phone.png` | TRAITS on the phone (the ComputerBox) |
| `minigame-colors-calmer.png` | Six animated colors, now and calmer, 8 s each |
| `flyblock-swat.png` | Ready, swat, cooldown, over a real Fly Block frame |
| `monster-1-fire.png` | Fire: warning, floor wave, ceiling wave, Tier V |
| `monster-2-rune-circles.png` | Purple, red, yellow, blue's "!", blue's fire, Tier V with two |

In the Gallery mock-ups, the trait badges that show a class glyph are the traits with no icon wired up. Section 5.4's fallback gives 26 of them their own.

**Tools** (`tools/`):
- `dec21-daily-paths-mock.diff.txt`: the scratch edit to the Daily window;
- `dec21-gallery-sections-mock.tsx.txt`: the scratch Art sections;
- `dec21-geocache-mock.tsx.txt`: the `#zz-dec21` page;
- `dec21-stage-*.js.txt`: the staging scripts;
- `dec21-dodge-flyblock-boards.py`, `dec21-color-strips.py`: the drawn boards.

---

## 13. TODO(wyatt)

- Every [bracketed] number.
- Who Let the Dogs Out as a Pick theme.
- Geocache: no shelters; unopened capsules lost; the tier table.
- Fly Block: a bee in the swat stings.
- Fire: the two-wave reading, the safe-column counts, the fairness rules.
- Rune circles: no separate eruption; never blue with red; the four colors' numbers.
- `seenItems` and `metRangers` start empty on old passes.
- The 26 trait icons found by name (Wyatt may want some to be different).
