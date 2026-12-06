# 51. Past Hikes, pop-up shops, the Trail Sign, a calmer hot floor, and the Tier IV app icons

These are Wyatt's changes from the evening of December 6. The words are in `51-game-text.md` (the Game Text doc's **New: Dec 6 evening** tab). Numbers in [brackets] are first guesses for `balance.ts`, marked `TODO(wyatt)`. Mock-ups are in `docs/mockups/dec6-evening/`. **The tutorial's polish is still on hold** (Wyatt).

What's in it:

1. Past Hikes, the summit crash (found and fixed), and a summit screen that can't lose a score.
2. The Merchant becomes a pop-up Ranger Station: one per biome, moving, one version per ranger.
3. The Traveling Trader: a different pop-up, with 3 trades.
4. Merchant and Trader as big icons on tiles.
5. Shop stock: some items above the biome's tier, and Quality 3 or higher.
6. The Trail Sign (and the Overlook): make them work.
7. Dodge's hot floor: calmer.
8. The Painted Hills play the High Desert's songs.
9. Art: the Tier IV app icons.
10. Not in this update.
11. Numbers. 12. Tests. 13. Decisions.

---

## 1. Past Hikes, and a summit screen that can't lose a score

Wyatt's last run crashed on the summit screen, so he never saw how he did. He wants a place to look back at previous runs and their scores. The crash itself is found (1.4).

### 1.1 What's there today

- `recordHike()` (`ui/summit/summitPreview.ts`) keeps a device-wide list in `localStorage` (`hike-in-the-woods/hike-history`, last 50). Nothing shows it, and it doesn't know which pass the hike belongs to.
- It runs in `HikeEnd`'s `useEffect`. A *render* error in `SummitScreen` would unmount the tree before that effect runs and lose the record. Nothing above the end screen catches errors. (The crash Wyatt hit was a different kind, and the record survived: see 1.4.)
- `passes.ts → recordEnd()` updates the pass's counts (finished, summits, best) when the hike ends, but keeps no per-hike detail.

### 1.2 Record every finished hike on its pass

- Add `pastHikes: PastHike[]` to `PassRecord`. It is optional and reads as `[]` on old passes. Keep the newest [50].
- **`recordEnd()` writes it,** at the moment the hike ends, before any end screen draws. A `PastHike` holds:
  - `seed`;
  - `ended` (ISO date and time);
  - the difficulty's name;
  - the run's biomes and how far the party got;
  - `day`;
  - `summit` or abandoned;
  - the peak's name;
  - the summit look (alpine, lava or glacier);
  - the score card: every row's id, name, shown value and letter, plus the overall letter, the average and `partial`;
  - the party: each hiker's id, name, family, color, portrait key and character id, enough for `spriteOf()` and the portraits.
- **Backfill when passes load:**
  - Any slot whose hike is over (`over: true`) and whose seed isn't already in `pastHikes` gets added, scored from its saved state. **This recovers Wyatt's crashed run if its slot still holds the finished hike.**
  - Old device-list entries whose seed isn't on any pass go in an **"On this device, from before Past Hikes"** group at the bottom of the window. Show it on every pass, since those entries can't be told apart.
- Keep `recordHike()`'s device list for now, so old records aren't lost. The pass record is the one Past Hikes reads.

### 1.3 The Gallery's fourth tile: Past Hikes (Wyatt)

- Add **Past Hikes** to `GALLERY_CHOICES` after Art. Use the color `#B5533C` and a new menu icon (a peak with a flag over a score line), as in the mock-up `gallery-chooser.png`. The chooser's box grows to fit four.
- **The window** (`past-hikes.png`) is a full-size parchment window titled **Past Hikes** with the kicker **GALLERY · {PASS}**.
  - **Left:** a list, newest first. Each row has:
    - the date (month over a big day number);
    - a result chip (SUMMIT REACHED in green, HIKE ABANDONED in brick red);
    - one line with the difficulty, days and biomes;
    - the party's portraits in their colors;
    - the overall letter in the summit's grade colors.

    The list scrolls, and the selected row has a gold outline.
  - **Right:** the selected hike's board, in the summit board's look:
    - the title (SUMMIT REACHED or HIKE ABANDONED) and the subtitle `{PEAK} · DAY {n} · {DATE}`;
    - the seven rows with their values and letter chips;
    - OVERALL with "ON {DIFFICULTY}";
    - under the board, "Saved the moment the hike ended." and **▶ WATCH THE SUMMIT AGAIN** (or ▶ WATCH THE END AGAIN when the hike was abandoned).
- **WATCH … AGAIN** plays `SummitScreen` from the record, with the same scene, party, rows and grade, plus a BACK button. To do that, refactor `SummitScreen` to take what it draws (party sprites, look, peak, difficulty, day and card) instead of a whole `GameState`. `HikeEnd` and the debug previews build that from the state.
- The keyboard works: ↑ ↓ to pick a row, and Esc to go back to the chooser, as the Gallery's windows do.

### 1.4 The crash: found (Claude, reproduced in the browser)

**The cause.** `SummitScreen`'s frame loop uses the `requestAnimationFrame` timestamp, `t = (now - start.current) / 1000 + offset`, but `start.current` comes from `performance.now()` in the layout effect. The first frame's rAF timestamp is often a few milliseconds *earlier* than that, so **`t` starts slightly negative**.
- In `summitScene.ts` the party's walk frame is `frames[Math.floor(t * 6 + i) % 2]`. For the leader (`i = 0`) with `t` between −1/6 and 0, that's `frames[-1]`: `undefined`. Then `f.width` throws (`Cannot read properties of undefined (reading 'width')`, `summitScene.ts` around line 585).
- The throw happens inside the rAF callback, before it asks for the next frame, so **the loop stops on its first frame**. The screen freezes on the bare mountain: no title, no board, no party and no buttons (they're still at opacity 0). Clicks only move the skip offset, and nothing redraws. That's the "crash".
- It's a timing race, so it comes and goes. In Claude's browser runs it hit 2 of 3 times with the Lava Lands and Glacier Fields summits, and missed in other runs. Before/after: `summit-crash-before-after.png`.
- It isn't a React error, so an error boundary alone wouldn't catch it. The hike *was* recorded (`recordHike` and the pass's `recordEnd` don't depend on the scene), and the slot still holds the finished hike.

**The fix:**
1. Clamp the clock: `const t = Math.max(0, (now - start.current) / 1000 + offset.current)`, and the same in `skip()` and the key handler.
2. Make the frame index safe in `summitScene.ts`: `frames[((Math.floor(t * 6 + i) % 2) + 2) % 2]`. Check the scene for any other `% n` on a time that could be negative (the flag's `fl`, the snow glints, the fireworks).
3. **Guard the loop:** wrap `apply` and `scene.draw` in the frame in a try/catch. On an error, jump to the end state (`apply(TL.end + 1, true)`, so the title, board, grade and buttons show), stop drawing the scene, keep the last frame, and save the error (section 1.5).
4. **A test:** call the scene's `draw` with `t = -0.05` and `t = -0.2` (and the timeline's end) for each look and party mix: no throw.

### 1.5 The end screen can't lose a score

Even with the fix, make sure no future bug can hide a score:
- **The frame guard** (1.4, step 3) covers drawing errors.
- **Add an error boundary** around `HikeEnd` and any `SummitScreen` for render errors. If they throw, it shows a **safe board**: the plain board (title, rows, letters, overall), the note from the words, and NEW HIKE / MAIN MENU (TRY AGAIN / MAIN MENU on an abandoned hike). There's no canvas and no animation. The music still plays.
- **The crash record:** both the guard and the boundary save the error's message and stack (and where it came from) in `localStorage` under `hike-in-the-woods/last-crash`. Show it in the debug panel (backtick) with a copy button, so Wyatt can send it next time.
- Reloading a finished hike's slot still lands on the end screen, and on the safe board if the screen fails again.

### 1.6 Check the rest in the browser

After the fix, play to the summit for real in Playwright with the console captured. Pick the last section in the debug panel's Section select, then check everyone in (the `openStation` debug action, which ends the hike at the summit on the last section); don't use the SUMMIT SCREEN preview button, which skips `HikeEnd`. Do this:
- for each summit look (alpine, lava, glacier), after a few played days, so the tally isn't empty;
- with parties of 1 to 4, including a Plush, a dog and a cat;
- for an abandoned hike;
- with reduced motion on and off;
- after reloading the finished slot.

Run each several times, since the bug was a race. Report anything else that turns up.

---

## 2. The Merchant becomes a pop-up Ranger Station

Mock-up: `merchant-pop-up.png`.

### 2.1 The look (Wyatt)

"It should more closely resemble the Ranger Station, but look like a temporary pop-up version set up out of a tent." It opens as a big window over the map (about 1300 × 780 stage px), with the dim and blur of other windows:
- **Outside:** a sky and pine silhouettes at the edges, and grass along the bottom. It's out on the trail, not in the cabin.
- **The tent:**
  - a canvas back wall with faint seams, on two wooden poles with guy ropes;
  - a **striped awning with a scalloped edge** across the top, in the ranger's color (section 2.4);
  - a lantern hanging from the left pole.
- **The sign:** a single plank hung from the awning by two ropes, a smaller, rougher cousin of the station's sign. It shows the pop-up's name in Alfa Slab One and `TRAIL POP-UP · {SPECIALTY}` in Pixelify Sans.
- **A paper tag** pinned under the lantern: **HERE THROUGH DAY {day} / THEN IT PACKS UP**, or **LAST DAY HERE / PACKS UP TONIGHT**.
- **The ranger:** their station portrait (`public/assets/shopkeepers/`), standing behind the table at about 0.85× their station size, with a speech bubble in the station's style showing the pop-up greeting. The typewriter and voice blips work as at the station.
- **The folding table:** a wooden tabletop on legs with a cream tablecloth and a stripe in the ranger's color along its hem.
  - **The goods stand on the table** (trimmed item art). Blueprints are blue grid cards, and bundles are the resource art with ×N.
  - **Their tags hang from the table's edge**, like the station's hanging tags: kind, name, Quality diamonds and price. A gold **TIER {n} ↑** corner marks anything above the biome's tier (section 5).
  - **The caps tin:** at the right end of the table, a small coffee-can tin of caps with the **PARTY CAPS** tag hanging under it.
- **Under the scene:** a dark footer with the station's tab chips (ALL / ITEMS / BLUEPRINTS / BUNDLES, only the kinds present) and the line "Click a tag to buy. Anyone on this tile can shop here."
- **Buying** works as now: click a tag, the buy dialog asks who takes it, and the purse pays. Sold tags flip to SOLD as at the station.
- There's **no selling** at a pop-up, the same as today's Merchant. (Claude's call: that keeps the station special.)

### 2.2 One per biome (Wyatt)

**Every biome has a Merchant.** Add `merchantEachBiome: boolean` to `DifficultySettings`, set to `true` for every difficulty now. Wyatt wants it for the future Medium-Easy too, and the harder levels can switch it off later (`TODO(wyatt)`).

- When `merchantEachBiome` is on, the biome's one Merchant is the moving pop-up (section 2.3). The old random `sideFeatures.merchant` roll is skipped.
- When it's off, the old random roll applies, but the Merchant is still a pop-up and still moves.

### 2.3 It moves (Wyatt)

"The merchant only lasts a set amount of days, then goes away for a day, then pops up somewhere else for a set amount of days."

- **When a biome starts** (Day 1 of the run, or the morning after leaving a station), the pop-up opens on a random middle tile: one with no special space, no side feature and no hiker on it. Prefer tiles 2 or more steps from the party (Claude's call: it's a find, not a gift).
- **It stays [3] days:** the day it opens and the next 2. On the morning after its last day it packs up. It's **gone for [1] day**, then pops up the next morning on **another** tile picked the same way, not the one it left.
  - Every pop-up is **a new ranger's version** (section 2.4): never the one just before. Its stock is fresh, rolled when it opens. Prices and stock don't change while it stays.
  - The timer starts over in each new biome.
- **Packing up and popping up happen at the start of a morning,** never in the middle of a turn. If a hiker is standing on its tile that morning, it still goes. The window can't be open then, because mornings start from the map.
- **The trail log** gets a line each time (see the words), and the map plays `map.pin` with a short ping ring on the new tile. There's no pan.
- **Save:**
  - The tile keeps its `shop` as now.
  - Add to the section:
    - `popup: { themeId, tileId | null, opened: day, until: day, back?: day }`;
    - a list of themes used this run.
  - Raise `SAVE_VERSION` and migrate. An old save's merchant tile becomes this biome's pop-up: its stock stays, and a random version is picked for it.

### 2.4 Each ranger has their own pop-up (Wyatt)

"Since the merchant is the pop-up version of the Ranger Station, each ranger should have their own version that sells their specialty items."

- **There's one pop-up per station theme (9).** Each uses its theme's `focus`, `featured` and `blueprints`, and Rocco's two keep their rules:
  - the Boutique stocks used or lost items first;
  - the Resale sells face-down.
- The names, specialties and greetings are in the words. Add a `popup` block to each `StationTheme`: `{ name, specialty, greet, color }`.
- **Awning colors** (`TODO(wyatt)`, look only):

  | Pop-up | Color |
  | --- | --- |
  | Finn | `#C8403A` red |
  | Chef Bear | `#D9822B` grill orange |
  | Wink | `#8E7CC3` lavender |
  | the Businessman | `#2F4A6E` navy |
  | Rocco's Boutique | `#6B7A70` trash-can gray |
  | Rocco's Resale | `#7A4E9E` plum |
  | Dr. Sckhunk | `#3E9C8F` teal |
  | Bea-R-E-I | `#5A8F3C` green |
  | Bearnes and Nobles | `#1F5A44` bottle green |

- **Stock:** [4] cards. That's [3] items from the theme's focus (featured items [3]× as likely, as at the station) and [1] blueprint or bundle, using the station's blueprint pool and bundle rules. The tier and Quality rules are in section 5.
- **Hover:** hovering the Merchant's tile icon (section 4) shows the pop-up's name and the ranger, as in the words. It's also in the turn panel's Merchant button tooltip.
- A pop-up and the biome's station can be the same ranger. (Claude's call: they rarely meet, and avoiding it would need the station picked ahead.)

---

## 3. The Traveling Trader: a different pop-up, with 3 trades

Mock-up: `trader.png`.

### 3.1 The look (Wyatt)

"A different version of the new merchant." It's the same window and layout as the pop-up, dressed differently:
- **A tarp instead of a tent:** a patched teal tarp (`#3F7A6B`) strung tree to tree on a ridge rope, with its grommets showing.
- **A chalkboard A-frame sign:** TRAVELING TRADER / SWAPS ONLY · NO CAPS / {n} TRADES TODAY.
- **The Trader** stands at the right with a speech bubble. **Their portrait is new art** (Art needed, at the shopkeepers' 465 × 800 size). Until it arrives, show a dark arched silhouette with a "?".
- **A woven blanket on the ground instead of a table.** The trades sit on it as three cards.

### 3.2 Three trades, take any (Wyatt)

- **Each trade card** has three parts:
  - **what they want:** a dashed slot that reads ANY 1 TOOL / FOOD / CLOTHES, with FROM A BAG or BAG OR WORN under it;
  - a teal ⇄ badge in the middle;
  - **their item** on the right: art, name, tier and Quality.

  Below that is **PICK WHAT TO GIVE**. Choosing it highlights the items that fit on the hikers standing there (bags, and worn clothes for clothes, as now). The button then names both items (**GIVE … FOR …**), which is the confirm.
- **Each trade happens once.** A made trade gets a red **TRADED** stamp and greys out, and its button names who traded. The others stay open. When all 3 are made, the tile's icon shows "all traded".
- **What they offer:**
  - Each item is one tier above the biome's (as now, at most Tier IV) and Quality 3 or higher (section 5).
  - The three want different types where they can (tool, food, clothes, in a random order), and never their own item's type.
  - The three items are all different.
- **Save:** `TrailShop`'s trader becomes `{ kind: 'trader', trades: { item, wants, traded? }[] }`. Migrate an old trader as one trade. The action `trade` gains a `tradeIndex`.
- The Trader **doesn't move.** It stays a random extra: at most one per biome, rolled as now (`sideFeatures.trader`).

---

## 4. Merchant and Trader as big icons on tiles

Mock-up: `tile-icons.png` and its close-up `tile-icons-zoom.png`. "Make them one of the centered big icons on a tile, and if there's more than 1 big icon on a tile just have them side by side."

- **The tile's centered icon becomes a row:**
  - the special space's icon (while the tile is unvisited, as now);
  - the Wonder's emblem;
  - the Merchant;
  - the Trader.

  They sit side by side, centered. With 1 or 2 icons they're 44 px with a 6 px gap. With 3 or more, they shrink to 34 px with a 4 px gap and may overhang the hex edges a little. The special's name label (classic map) sits under the row as now.
- **The Merchant's and Trader's icons stay big while they're there,** even after the tile is visited. Only the special space's icon moves to its corner as now. **The old small left-corner feature badge goes.**
- **Their look:** a cream canvas circle (`#F7EBCF`) with a dark brown rim (`#5E3820`), plus the usual cream outer ring and a small drop shadow, so they read as "shops" next to the colored special spaces.
  - **The Merchant's** circle has a striped awning band across its top in its ranger's color and a market-stall glyph (a new `popup` icon in `paths.ts`: a roof, a scalloped awning, two poles and a counter).
  - **The Trader's** circle has a teal band and a ⇄ glyph (a new `swap` icon).
- **Tooltips:**
  - Merchant: `Merchant: {pop-up name}` / `{RANGER} · HERE THROUGH DAY {day}`.
  - Trader: `Traveling Trader` / `{n} OF 3 TRADES LEFT`.
- **Clicking** a shop icon opens its window when one of this turn's active hikers stands on the tile. Otherwise it shows the tooltip. The encounter buttons and the turn panel's buttons stay as they are.
- On the day the pop-up is gone, its tile shows nothing.

---

## 5. Shop stock: above the biome's tier, and Quality 3 or higher (Wyatt)

"Upgrade the items the merchant and the Ranger Station sells, so they sell at least a few items higher than their current biome, and all quality is 3 or higher."

- **Quality:** every shop item has Quality 3 to 5. That covers stations, pop-ups and the Trader's items, so their numbers line up. Use `station.qualityOdds` [0, 0, 57, 29, 14]: the plain curve's top three, rescaled.
  - Prices still follow Quality, so they rise a little.
  - This also applies to trinkets and shelters sold in shops.
  - Thrifty's free item, Rocco's face-down goods and the Boutique's "borrowed" items roll the same way.
- **Tiers:**
  - "Above the biome" means one tier over the biome's main tier: Biome 1 → Tier II, Biome 2 → Tier III, Biome 3 → Tier IV. That never goes past Tier IV, because Tier V isn't sold.
  - **A station** has at least [3] item slots rolled at that tier, from its own pools (focus, then anything). The rest roll as now.
  - **A pop-up** has at least [2] of its 3 items at that tier.
  - If a pool has nothing at that tier, take the nearest tier below that still beats the biome's main tier, else roll as now.
- **Marking them:** on the station shelf and the pop-up tags, an above-tier item gets a gold **TIER {n} ↑** corner, with the tooltip "Above this biome's tier." (Below and at the biome's tier, the tag shows TIER {n} without the arrow, as in the mock-up. Claude's call: it shows at a glance that the others are normal.)

---

## 6. The Trail Sign (and the Overlook): make them work

**Found while checking:** neither the Trail Sign nor the Overlook does anything in the engine. They're only icons, tile art and a landing sound. The doc's rules:
- Trail Sign: "Reveals the challenges on certain tiles, visible only while a hiker stands on it."
- Overlook: "Reveals every tile connected to it."

### 6.1 The Trail Sign's tiles (Wyatt)

- **They're picked when the biome is made:** **1 to 3 random tiles anywhere in the biome** (1, 2 or 3 equally likely, `TODO(wyatt)`).
  - Pick only from tiles with a card placed (challenge or opportunity).
  - Leave out the trailhead, the checkpoint, Mystery spaces and the sign itself.
  - A tile may already be revealed by the time someone reaches the sign; that's fine (Wyatt).
  - Two signs may share tiles.
  - Store the picks on the sign tile as `signTargets: TileId[]`.
- **Use a separate RNG stream** for the picks, seeded from the run's seed, the section and the tile. That keeps every existing seed's map, cards and tests the same. Signs in old saves get their picks on load the same way.
- **While any hiker stands on the sign,** its tiles' cards show **face up** on the map. The "!" icon, the card's popup and the infoboard all work as for a revealed card.
  - When nobody is on the sign, they go back to how they were.
  - **It's a look, not a reveal:** rules that care about "revealed" (Prepper, Scout and so on) don't count it (Claude's call, `TODO(wyatt)`).
  - The posters it shows do count as seen on the pass (`seenCards`), since the player saw them.

### 6.2 Make it obvious (Wyatt)

Mock-up: `trail-sign.png`. "Make it more obvious what tiles the Trail Sign is revealing when on it… play a sound for the revealed challenges, and give them a little animation: maybe the reveal icon is bouncing and a different color."

- **The shown tiles' card icons turn gold:** a gold gradient (`#F4CF72` to `#E9A93C`), brown glyph, cream rim, an outer ring in the sign's brown (`#8A6A3E`) and a soft glow. That's instead of red, blue or orange.
  - **They bounce:** two hops (about 9 px), a 1.2 s rest, then repeat.
  - The tiles take turns, starting 0.18 s apart, so they don't move in lockstep.
- **Each shown tile gets a ring:** a dashed cream-on-brown hex outline just outside the tile, pulsing gently. It must not be the gold of the "can move here" ring.
- **Dotted lines** run from the sign to each shown tile (cream dots on brown), drawn above the land and under the tiles.
- **A wooden banner** beside the sign tile says TRAIL SIGN / {n} CHALLENGES SHOWN WHILE A HIKER STANDS HERE.
  - It shows when a hiker arrives and stays [5] s or until the map is clicked.
  - Then it folds into a small wooden tag on the sign tile, **{n} SHOWN**. Hovering the tag or the sign brings the banner back.
- **Sound:** when a hiker arrives on the sign, play `space.trailSign.reveal` (the post's knock, then three rising glockenspiel notes). Then play `space.trailSign.pop` (3 variants, each a step higher) for each tile as its icon first pops in, 0.18 s apart. Both are new files (section 9). The old `space.trailSign` landing knock is replaced by the reveal on arrival.
- **Description:** the tooltip and legend use the doc's sentence (see the words). The shown tiles' tooltips get a second line, SHOWN BY THE TRAIL SIGN.
- Under reduced motion: no bounce or pulse. The colors, rings and lines stay.

### 6.3 The Overlook (same gap, the doc's rule)

When a hiker lands on an Overlook, **every tile connected to it by a line** is revealed: its nodes and its card, for good, as if Scouted. This is a real reveal, unlike the sign, and it happens once per Overlook. A trail log line and the paint spreading out (the existing reveal) show it. The doc defines this rule; **if Wyatt would rather leave the Overlook for later, skip this section.**

---

## 7. Dodge's hot floor: calmer (Wyatt)

"The hot floor is a bit too distracting, I really just want the orange cracks in the stone, like magma lines." Wyatt's reference shows gray stones with thin orange cracks, flecked with red.

- **A new tile:** `public/assets/minigames/lava/hot-floor.png` (in `art/minigames/`). It's a seamless **64 × 64** tile drawn one pixel per scene unit:
  - gray stones with a lit top-left edge and a shaded bottom-right;
  - 1 px orange cracks with red flecks where cracks meet.

  The generator is `mockups/tools/hotfloor.py`; put it in `tools/art/dec6/`.
- **Dodge's hot floor** uses it:
  - add `HOT_FLOOR_TILE` and `HOT_FLOOR_PX = 64` to `shell/magma.ts`, with `background-size: 64px 64px`;
  - **drop the drift animation and the glow overlay**. The floor is still.
- **Floor Is Lava** keeps the magma tile; it is lava.
- Wyatt then asked for it a bit dimmer: the file in this package is that version, at 80 % brightness (52 §3).
- Before and after: `hot-floor-before.png`, `hot-floor-after.png`.

---

## 8. The Painted Hills play the High Desert's songs (Wyatt)

Today a biome without its own song plays its slot's base biome's (the Painted Hills play the Boreal Forest's). Add `SHARES_SONG: Partial<Record<BiomeId, BiomeId>> = { paintedHills: 'highDesert' }` in `audio/music.ts`. `biomePieces('paintedHills')` then becomes `['highDesert', 'borealForest']`: day and night as the High Desert, and weather songs still win. Update `music.test.ts` test 4 and add a line to `45-biome-songs.md`. The Painted Hills' ambience already uses the desert beds.

---

## 9. Art: the Tier IV app icons

Wyatt drew the seven Tier IV phone apps: Weather App, Goggle Maps, Facetome, Fib Social, Pinteresting, Amazin' and Uber Treats. Each is a rounded square with a topo-line texture.

- `art/items/*.png` are cropped from his 750 × 1050 sheets and set on the 384 × 384 item canvas with a 16 px margin. They use the same file names as the placeholder phone sprites they replace: `weather-app`, `goggle-maps`, `facetome`, `fib-social`, `pinteresting`, `amazin`, `uber-treats`.
- Copy them over `public/assets/items/`, then **run `tools/art/trim_icons.py`** for the trimmed copies. Note them in `docs/ASSETS.md`.
- Check an app's item card, the bag's small screens, the station shelf and the level reel.

**Sounds:** `art/audio/sfx/space-trailSign-reveal` and `space-trailSign-pop-1`–`3` (`.ogg` and `.mp3`). The manifest ids are `space.trailSign.reveal` and `space.trailSign.pop` (3 variants), on bus `sfx`. Add their recipes to `tools/audio/sounds.py` under Spaces on the map, after `space.trailSign`:

```python
snd('space.trailSign.reveal', A, 'A hiker stands on a Trail Sign: its tiles light up (51, section 6).',
    'The post\'s knock, then three little glockenspiel notes going up.',
    fn=lambda v: mix(wood(520, 0.12), (tones(lambda m: glock(m, 0.7) * 0.45, [79, 83, 86], 0.09), 0.12)))
snd('space.trailSign.pop', A, 'Each tile the Trail Sign shows, as its icon bounces in (51, section 6), one after another.',
    'A soft cork pop with a tiny bell on top, a step higher each time.', level='soft', variants=3,
    fn=lambda v: mix(burst(0.03, 600, 2400, 0.008) * 0.6, (bell(V(v, 1568, 1760, 1976), 0.35, 2.0, 1.2, 0.05, 0.12) * 0.5, 0.006)))
```

Add both to `33-sound-list.md`.

---

## 10. Not in this update

- **Difficulties:** Wyatt is thinking of making **Medium only 2 biomes long, with slightly longer biomes**, which makes the Merchant matter more. Don't build that yet. `merchantEachBiome` (section 2.2) is the hook for it.
- The tutorial's polish (on hold).

---

## 11. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Value |
| --- | --- |
| Pop-up stays | [3] days |
| Pop-up gone between stays | [1] day |
| Pop-up opens at least this many steps from the party | [2] (if a tile allows) |
| Pop-up cards | [4]: [3] items, [1] blueprint or bundle |
| Pop-up items above the biome's tier | at least [2] of 3 |
| Station items above the biome's tier | at least [3] |
| Shop Quality odds | [0, 0, 57, 29, 14] |
| Trader trades | [3], each once |
| Trail Sign tiles | 1–3, equally likely |
| Trail Sign banner | [5] s before folding |
| Trail Sign pops | [0.18] s apart |
| `merchantEachBiome` | true at every difficulty |

---

## 12. Tests

- **Past Hikes:**
  - `recordEnd()` adds a `PastHike` with every field, once per hike, newest kept to 50;
  - old passes read `pastHikes` as `[]`;
  - a finished slot backfills, and device-only records show in their own group;
  - the Gallery has four choices.
- **The crash:**
  - the scene draws at negative and end times for every look and party without throwing;
  - the frame loop's clock never goes below 0;
  - a draw that throws jumps to the end state with the board shown.
- **The safe board:**
  - a `SummitScreen` that throws while rendering shows the safe board with the right letters;
  - both kinds of error land in `last-crash`.
- **The pop-up:**
  - every biome has one at every difficulty;
  - it opens away from the party;
  - it leaves after 3 days, is gone 1, and reopens on a different tile with a different ranger and fresh stock;
  - it starts over in a new biome;
  - an old save's merchant migrates;
  - each theme's pop-up stocks from its focus, including Rocco's two rules.
- **The Trader:**
  - 3 trades, each once, different items, wants never their own type;
  - an old trader migrates.
- **Stock:**
  - every shop item's Quality is ≥ 3;
  - a station has ≥ 3 above-tier items and a pop-up ≥ 2, with Biome 3 at Tier IV and never Tier V.
- **Trail Sign:**
  - picks are 1–3 tiles with cards, never the trailhead, checkpoint, a Mystery or the sign;
  - picks are the same for a seed and don't change any existing seed's map;
  - the cards show only while a hiker is on the sign and don't count as revealed;
  - their posters count as seen;
  - the sounds are in the manifest.
- **Overlook** (if built): landing reveals every connected tile, once.
- **Music:** the Painted Hills play the High Desert's day and night pieces.
- **Art:** the seven app files are 384 × 384 and have trimmed copies.

---

## 13. Decisions

**Wyatt:**
- Past Hikes lives in the Gallery, as a fourth tile.
- The hot floor: just orange cracks in gray stone.
- The Painted Hills use the desert music.
- The Trail Sign shows 1–3 random tiles anywhere in its biome, picked when the biome is made (they may already be revealed); the description is the doc's; a sound and a bouncing, different-colored icon.
- The Merchant:
  - a pop-up version of the Ranger Station out of a tent;
  - one per biome;
  - it stays a set number of days, leaves for a day and pops up elsewhere;
  - a version per ranger with their specialty;
  - hovering shows the ranger.
- The Trader: a different version of the pop-up, with 3 trades, any of which can be made (each once).
- The Merchant and Trader as big centered icons, side by side with others.
- Shops sell a few items above the biome's tier, all at Quality 3 or higher.
- Medium as 2 longer biomes: later.

**Claude's calls:**
- Every number in brackets.
- The pop-ups' names, greetings, specialties and awning colors.
- The tent, table, tags, caps tin and the Trader's tarp, chalkboard and blanket.
- No selling at pop-ups.
- Pop-ups open 2+ steps away, change ranger each time, and can match the station's ranger.
- Quality 3+ also for the Trader, trinkets and shelters in shops.
- TIER {n} on every tag, with ↑ for above-tier.
- The Trail Sign's gold icons, brown rings, dotted lines, banner and tag.
- A sign's look doesn't count as revealed, but its posters count as seen.
- The separate RNG stream for sign picks.
- The Overlook built to the doc's rule.
- The 64 × 64 hot-floor tile with no motion.
- The summit crash's fix (clamp the clock, a safe frame index, a guarded loop).
- The safe board, the crash record and recording the hike in `recordEnd()`.
