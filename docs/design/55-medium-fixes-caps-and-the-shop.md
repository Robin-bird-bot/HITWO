# 55. Fixes after playing Medium, golden and prismatic caps, and the Shop

This builds on spec 54 (all of it is merged). It comes from Wyatt's playtest of Medium on December 7, and his plan for the Shop and its currency, with his answers:
- Prismatic caps come from Black Diamond, and later from the challenge runs.
- Hiker packs hold hikers.
- A hiker you already have turns into golden caps.
- The cosmetics this update: hats on hikers, flags, crafting table skins, token rings, trail pass covers and colors for the minigame device.

His review of the first mock-ups (Dec 7, 12:59) changed the Shop: its own screen with a purple-and-red background, a vending machine for packs and keys, ten kinds of pack, cheaper packs, key costs by rarity, his golden and prismatic card designs, hats (with his pictures), flags and table skins.

His second review (Dec 7, 13:56):
- the Booster Set and Box hold 2 and 3 random packs;
- the words say "Draw 3 hikers and choose 1";
- repeats count to 3, paying more each time, then leave the packs;
- he paints the pack art himself;
- he places the hats on a sheet himself.

His pack art (Dec 7, evening) set the pack names and added three packs:
- **Random Hiker** (was Random Pack) and **Variant Pack** (was Variants Pack);
- **Mega Pack:** draws 5, you choose 1 ("good for getting rid of duplicates or having more choice");
- **Mini Pack:** draws 2, you keep both;
- **Lucky Pack:** never gives duplicates.

His last message (Dec 7, 22:13) sent sounds for opening a pack, the glow and ray colors (14.1), and five hikers' Skill Trails, with Pepper and Goldie Legendary (Part C).

The words are in `55-game-text.md` (the Game Text doc's **New: Dec 7, Shop** tab). Numbers in [brackets] are first guesses, marked `TODO(wyatt)`; the prices and earnings are also in the Design doc's **Shop and caps** tab for Wyatt to mark up. The mock-ups are in `docs/mockups/dec7c/`.

What's in it:

**Part A: fixes from Medium**
1. The Oregon Coast's waves.
2. Abandoned Ranger Station: one screen at low tiers, spare keys, safe hiding, more rooms at high tiers.
3. The injury marker.
4. Pack counts while dragging.
5. The caps and crafting targets.
6. The hike graph's lines.
7. The results table and turn by turn.
8. Rock Climb's poster.

**Part B: caps and the Shop**

9. Earning golden and prismatic caps.
10. The Trading Post: its own screen.
11. The vending machine.
12. Keys.
13. Hiker packs.
14. Opening a pack.
15. Card art.
16. Cosmetics.
17. Hats.
18. Flags.
19. Crafting table skins.
20. Later: more ideas, challenge runs.
21. Saving.
22. Numbers. 23. Tests. 24. Not in this update. 25. Decisions.

**Part C: five new hikers** (Wyatt, Dec 7, 22:13)

26. The five, at a glance.
27. The plush rule.
28. Mindy. 29. Wywee. 30. Graduate Mom. 31. Pepper. 32. Goldie.
33. Hikers: numbers, tests and decisions.

**Branches, in order, one PR each:**
- `coast-waves`;
- `abandoned-station-rooms`;
- `frames-and-drag-counts`;
- `score-targets`;
- `graph-lines-and-table`;
- `rock-climb-poster`;
- `caps-earning`;
- `trading-post-screen`;
- `vending-machine-and-keys`;
- `hiker-packs`;
- `card-art`;
- `hats`;
- `flags-and-table-skins`;
- `rings-devices-covers`;
- `plush-rule-pepper-goldie` (27, 31, 32);
- `mindy-wywee-graduate-mom` (28 to 30).

**Wyatt:** "I thought 2 biomes was a really good length for the game." Nothing changes for that: Normal stays the default length for Easy and Medium.

---

# Part A: fixes from Medium

## 1. The Oregon Coast's waves

Mock-up: `coast-waves.png` (the game now, and after).

**What's wrong:** the ocean's surf is drawn as straight north–south stripes.
- They don't follow the coastline.
- They run over the land and off the bottom of the painted map onto the parchment.
- The cause: the wave band (`waterModel`'s `OceanBand`) is built from the trail grid's cells, not from the coast the player sees.

**The fix:**
- **Build the band from the painted land:**
  - Take the illustrated land's own land/water mask, at about 4 px.
  - Make a distance-from-shore field over the water.
  - Keep it with the water model, made once per section, like today's band.
- **Surf:** [3] wave fronts roll in toward the shore.
  - Each front is a contour of that field, so it **bends with the coast**: around headlands, into coves.
  - Each is a soft pale line with a brighter crest that brightens as it nears the shore, then fades.
  - There's a thin foam line right at the water's edge, and the wet-sand darkening stays.
- **Wavelets:** small curved dashes (10–18 px) scattered on the open sea, beyond the surf's reach.
  - They bob gently and drift with the wind (faster in wind weather, as the ripples do).
  - They fade further out.
  - Use about 1 per [7000] px² of open sea.
- **Water only:**
  - Nothing is drawn on land, sand or outside the painted map. Clip to the water mask and the map's painted edge.
  - Nothing goes over tiles, lines or tokens (the layer stays where it is).
- **As now:** it follows the map weather setting (Full, Light at half the wavelets, Off) and is still with reduced motion.
- **The lake kayaks and glints** are unchanged.

## 2. Abandoned Ranger Station

**Wyatt:** "a bit too hard at lower tiers". Change it back to the static version, like Bountiful Ranger Station, and make keys more common at lower tiers. Hiding in a barrel after a bear has seen you should be safe. At higher tiers, more than one screen to search, with doors or stairs between them.

### 2.1 One screen, and areas

- **One screen:**
  - Each area of the station fits the 320 × 240 scene, with no scrolling, like Bountiful Ranger Station and the station before spec 48 made it scroll (47 §8.4).
  - Keep everything else from now: the dark and the headlamp, furniture to search, lockers and barrels, resources lying about, the heartbeat, the jump scare and the back door.
- **Areas by tier:**
  - Tiers I–III: one area.
  - Tier IV: two areas joined by a door.
  - Tier V: three areas, joined by a door and a staircase.
  - The back door is in the last area.
- **Going between areas:**
  - Walking into a door or stairs fades to the next area ([0.35] s). The hiker comes in at the matching door.
  - A small strip at the top shows the areas as boxes: the current one lit, a key icon for each key found in each.
  - The arrow to the back door (once enough keys are found) points to the right door or stairs when the back door is in another area.
- **Bears:**
  - Each area has its own bears, and they stay in it.
  - At Tier V, one **wanderer** follows through doors: it reaches the door [3] s after the hiker and comes in.

### 2.2 Keys

There are more keys hidden than you need at the low tiers (Wyatt):

| Tier | Areas | Keys hidden | Keys needed | Bears (each area) | Turns around | Wanderer |
|---|---|---|---|---|---|---|
| I | 1 | [5] | [3] | [1] | no | no |
| II | 1 | [4] | [3] | [2] | no | no |
| III | 1 | [4] | [3] | [2] | yes | no |
| IV | 2 | [4] (at least 1 in each area) | [3] | [2] | yes | no |
| V | 3 | [3] (1 in each area) | [3] | [2] | yes | [1] |

- The back door opens once **enough** keys are found. The count reads `KEYS 2/3`.
- Extra keys found after that do nothing.
- The resources lying about stay as they are by tier.

### 2.3 Hiding is safe (Wyatt)

- **A hidden hiker is never caught,** even when a bear saw them get into the barrel or locker.
  - The bear walks to the hiding spot, sniffs about for [3] s (a "?" over it, the heartbeat loud), then gives up and goes back to its route.
  - Getting out while a bear is right beside the spot is still dangerous: it can see you again.
- **Code:** remove the "a bear that watches you hide comes and gets you" rule (`sawHide` catching).
- **The pop-up's How to play** loses that line and gains "Hiding in a barrel or locker always keeps you safe."

## 3. The injury marker

Mock-up: `frames-injury-and-counts.png`.

- **A taken injury on a party frame:**
  - a **solid red diamond (`#E5624A`) with a black ✕ in it** and a dark edge;
  - 12 px, up from 10;
  - a thin cream halo, so it reads on the red-orange ribbons.
- **Empty spots** stay outlines.
- **Also:** the same look wherever injury diamonds show (hiker info, the How Hard? card, the Submit to injury confirm).
- **Note:** the diamond is turned 45°, so the ✕ is drawn as a + inside it.

## 4. Pack counts while dragging

Mock-up: `frames-injury-and-counts.png` (Mom is full, so her count is red as the wood hovers over her).

- **While a resource or item is being dragged** (from the bag, the ground, a station or a stack, Shift-drag too), each party frame shows a small badge at the bottom left of its portrait:
  - a bag icon and how full that hiker is;
  - resources: `7/10` (held of the resource limit, Fanny Packs included);
  - items: bag slots used of the hiker's bag slots (`2/4`).
- **Full:** a full hiker's badge is red. A drop on them is refused, as today, with a short shake.
- **When they show:** the badges fade in when a drag starts and out when it ends.

## 5. The caps and crafting targets

| Score row | Now | New (P) |
|---|---|---|
| Caps | 1.33 a row, at most 14 (2 biomes) or 20 (3) | **[1.8] a row, at most [25] (2 biomes) or [38] (3)** (Wyatt: "maybe to 25 on Medium for perfect") |
| Items crafted | 1 a row | **[0.65] a row** (Wyatt: "around 4–5 items per biome on Medium") |

What P needs at each level:
- Medium normal (14 rows): 25 caps and 9 items.
- Easy normal (10 rows): 18 caps and 7 items.
- Hard (18 rows): 32 caps and 12 items.
- Medium full (21 rows): 38 caps and 14 items.

P+ stays at its multiple of P.

## 6. The hike graph's lines

Mock-up: none needed; this changes spec 54 §9.2.

- **Bolder:** lines are 3 px (were 2.2), each over a 5 px parchment casing so crossings stay clear, with a 5 px dot at every phase point.
- **Straight between points** (Wyatt): a normal line graph. Each phase's value is a point, and the line runs diagonally from point to point instead of in steps. Equal values still sit [1.8] px apart.
- **Hiding hikers:**
  - The legend becomes a row of **checkboxes**: a tick box, the portrait, the name.
  - Unticking hides that hiker's lines and their tooltip row.
  - An `ALL` box ticks or unticks every hiker.
  - CAPS' party line has its own box.
- **One tab open: always solid** (Wyatt). The line styles (dashed, dotted, dash-dot) only apply when two or more tabs are open.

## 7. The results table and turn by turn

Mock-ups: `results-table.png`, `turn-by-turn.png`.

The window's top gets a two-way switch, `📈 GRAPH` | `▦ TABLE`. The table replaces today's table view.

### 7.1 The results table (like Mario Party's post-game Details)

- **Rows:** one per hiker: a big portrait in a ring of their color, and their name.
- **Columns:** one per stat, each with a light brown head (`#7D5F42`, cream icon and words; the gold column's head `#B8862E`) holding a big icon and its name (Wyatt: lighter brown, not black, to match the colors):
  - Challenges passed (the first column, in gold);
  - Caps found;
  - Resources gathered;
  - Items crafted;
  - Food eaten;
  - Tiles walked;
  - Injuries.
- **More columns:** behind a ▶ arrow on the right (◀ comes back): Energy spent, Scavenges, Nights on watch and Lost (in the storm).
- **Cells:** big numbers (Alfa Slab, 40 px).
- **Crowns:** a small gold crown sits above the number of the most in each column (the **fewest** for Injuries).
  - Ties all get one.
  - No crown when everyone has 0.
- **Clicking a number** opens it turn by turn (7.2). Hovering a cell outlines it.
- Under the table: "A crown marks the most in each column (the fewest for injuries). Click a number to see it turn by turn."

### 7.2 Turn by turn

- **The head:** `◀ All stats`, the stat's icon on a brown tile and "{Stat}, turn by turn".
- **The table's head row** is the same light brown (`#7D5F42`), and so is the `▦ TABLE` switch when it's on.
- **The table:**
  - one row for each phase (`DAY 1 · MORNING` …);
  - nights faintly shaded;
  - a column for each hiker, headed by their portrait and name;
  - a last column, **"What {name} did"**: the clicked hiker's notes for that phase (from the snapshot's notes).
- **The clicked hiker's column** is lit in pale gold.
- **Each cell:** that phase's change (`+3`, or `·` for none) with the running total small beside it.
- It scrolls when the hike is long, with the head row kept in place.

### 7.3 What it needs

- **Per-hiker running totals:** the score tally and each phase snapshot (54 §9.1) keep them for every column:
  - passed and crafted already exist;
  - new: caps found, resources gathered, food eaten, tiles walked, injuries, Energy spent, scavenges, nights on watch, Lost.
- **Old snapshots** without them show `—`.

## 8. Rock Climb's poster

- **The bug:** in a hike, the Rock Climb card showed the no-poster placeholder, though `rock-climb` has a poster and the Gallery shows it.
- **The fix:**
  - Find the path the tile and the card reveal use, and make them use `posterKeyOf` like the Gallery does. It's likely they read the card's `artFile` (`group-climb`) or a version key.
  - Add a test: every challenge card with a poster file shows that poster on its tile and in the reveal.

---

# Part B: caps and the Shop

## 9. Earning golden and prismatic caps

**Two currencies on the pass** (`pass.caps.gold` and `pass.caps.prism`, which exist and are 0 today):
- Golden caps come from playing.
- Prismatic caps come only from Black Diamond for now, and from the challenge runs later (Wyatt).

**Not the hike's caps:** these are not the caps found during a hike.
- The UI always says **golden caps** or **prismatic caps** in full, with their bottle-cap icons (`Cap`).
- The hike's caps keep their own icon.

### 9.1 How many

Every finished hike pays at its end board (summit or abandoned).

**Wyatt's pace:** about one golden key for an A on Medium, and packs cheap enough that a P on Medium buys 2 to 2.5 of them.

- **A summit (Easy, Medium, Hard):** the level's base × the grade's multiplier, rounded.

  | Base | Normal | Full |
  |---|---|---|
  | Easy | [25] | [38] |
  | Medium | [40] | [60] |
  | Hard | — | [80] |

  | Grade | F | D | C | B | A | A+ | P | P+ |
  |---|---|---|---|---|---|---|---|---|
  | × | [0.4] | [0.6] | [0.8] | 1 | [1.25] | [1.5] | [1.75] | [2] |

  Medium at normal length pays:

  | Grade | F | D | C | B | A | A+ | P | P+ |
  |---|---|---|---|---|---|---|---|---|
  | Golden caps | 16 | 24 | 32 | 40 | **50** | 60 | **70** | 80 |

  - **A = 50**, one golden key (50).
  - **P = 70**, 2⅓ Random Hiker packs (30 each).
- **Abandoned:** the base × [0.5] × the share of the trail climbed, rounded, at least [1].
- **Black Diamond:**
  - Golden caps: [3] for each row climbed (a summit, 24 rows, pays 72).
  - Prismatic caps: [1] for every [5] rows climbed, +[3] for a Black Diamond summit, +[1] for a new best.
  - For example, 17 rows pays 51 golden and 3 prismatic, plus 1 for a new best.
- **Nothing** for the tutorial or the Minigame Gallery.
- **A new pass** starts with [60] golden caps (a welcome gift: two Random Hiker packs), so the first packs are right there (Claude's call).

### 9.2 On the end board

- **Under the board** (and on the Black Diamond board) a strip shows:
  - `+50 GOLDEN CAPS` with the cap icon;
  - for Black Diamond, `+3 PRISMATIC CAPS` too;
  - a small line of how it was worked out: `MEDIUM 40 × A 1.25`.
- **The flight:** caps fly up to a wallet chip in the corner ([0.8] s, a clink each), and the count ticks up.
- **The pass:** the menu's caps chip (today `0 0`) shows the real counts.
- **Past Hikes:** each hike keeps what it earned (`PastHike.earned: { gold, prism }`), and its row shows it small.

## 10. The Trading Post: its own screen

Mock-ups: `shop-packs.png` (purple), `shop-family.png` (red), `shop-art.png`, `shop-hats.png`.

**Wyatt:** "Like the minigames tab, the shop should be its own thing with a transition. Let's make another animated background like the hiker select screen, but a bit different. And have it alternate between colors like purple and red."

### 10.1 Its own mode

- The menu's **Shop** button loses COMING SOON (its line becomes `PACKS, KEYS AND LOOKS`) and leaves the menu for the **Trading Post**, the way Minigames leaves it for the Minigame Gallery (50 §1.1):
  - every change goes through the spotlight;
  - the menu is gone while it's up (no map, wildlife or menu song);
  - **EXIT** (top right, and Escape) goes back to the menu through the spotlight.
- **Opening a pack** (14) happens inside the Trading Post, and comes back to it.

### 10.2 The background

A new shader, `src/shaders/shop-bg.frag` (in this package: `art/shaders/shop-bg.frag`), a sibling of Hiker Select's swirl:
- **The same:** chunky pixels ([150] rows), flat painted tones with thin gold seams, a pointer pull, dark edges, a still frame under reduced motion, nothing drawn without WebGL2 (the plain `#160A28` behind it shows).
- **Different:** instead of the swirl, slow rays ([10]) turn round a point under the machine, bent through drifting noise ribbons. The pointer leans the rays' center.
- **Purple and red:** the colors cross-fade between two sets, resting on each, once each way every [16] s:

  | | Deep | Mid | High |
  |---|---|---|---|
  | Purple | `#160A28` | `#3A1766` | `#7A3FC0` |
  | Red | `#24060E` | `#5E1426` | `#B4344C` |

  Seams `#E9B44C`. Under reduced motion it holds on purple.
- **The plumbing:** reuse `backgroundGl.ts`'s frame loop, pixel ratio cap, hidden-tab pause and `BackgroundEnv`. Let `startBackground` take the shader and its uniforms (or add a sibling `startShopBackground`), and test it with the fake GL context like the existing one.
- **Opening a pack** uses the same background, dimmed to [0.55].

### 10.3 The layout (1600 × 1000 stage)

- **Top left:** kicker `SHOP · {PASS NAME}` and the title **Trading Post** in big cream letters with a dark outline.
- **Top right:** the wallet: four chips, golden caps, prismatic caps, golden keys, prismatic keys. Then `EXIT`.
- **Left:** three tabs in the menu buttons' style (an icon block in the tab's color, the name and a small line under it; the open one fills with its color and gets a gold outline):
  - **Packs & Keys** (`#7A35C9`): `PACKS, BOXES AND KEYS` (11–14);
  - **Card Art** (`#B8860B`): `GOLDEN AND PRISMATIC CARDS` (15);
  - **Cosmetics** (`#2E7D6B`): `HATS, FLAGS, TABLES AND MORE` (16–19).
- **Under the tabs, YOUR HIKERS:**
  - `{n} of {total}` and a bar;
  - faces of hikers you have in color and the rest grey;
  - "Packs opened: {n}", "Golden caps earned: {n}" and "Complete: {n}" (hikers whose repeats are used up, 13.4).
- **Right:** the tab's content: the vending machine, or a cream pane for Card Art and Cosmetics.

### 10.4 Buying, anywhere in the Trading Post

- Every price shows its cap icon and number.
- Buying asks to confirm: "Buy a Random Hiker pack for 30 golden caps?" `BUY` / `CANCEL`. Nothing is spent by a misclick.
  - Something with two prices asks with both: `BUY WITH 80 GOLDEN CAPS` / `BUY WITH 6 PRISMATIC CAPS` / `CANCEL`.
- **Not enough:** the button greys and says `NEED {n} MORE`.
- **Sounds:** a register clink on buying (a placeholder from the existing sounds is fine).
- **Golden and prismatic:** prismatic prices are smaller numbers, but the caps are much rarer (Wyatt). Some things only sell for prismatic caps.

### 10.5 Music

- A new music place, `shop`. It plays `shop`, then Andante until it has a song, like the other wacky places (40 §12).
- A Suno prompt for Wyatt:
  > Cozy, bouncy trading-post theme for a family hiking game. Plucked ukulele and glockenspiel trade a cheerful hook over brushed drums, walking upright bass and soft organ chords; little music-box sparkles on the off-beats. Warm, playful and a bit sneaky, like browsing a general store in the woods. Instrumental, 100 BPM, loops cleanly.

## 11. The vending machine

Mock-ups: **`shop-packs-v2.png`** (the machine as it should look now), `shop-family.png`, `shop-confirm.png`, `packs.png`. The older three show what the screen holds; their cream cabinet and tall rows are replaced by 11.1.

**Wyatt:** "The pack screen should be made to look like a vending machine. Have the large vending window show the packs in smaller versions. Clicking a pack makes it show up on the vending machine screen, which shows the title, pack art, description, and cost." Keys are in the same section.

### 11.1 The machine

**Wyatt (Dec 7, 22:49):** "Upgrade the graphics of the Vending Machine a bit, give the machine magical swirly coloring (can be static just in a swirly pattern), and maybe make it purple and red like the background. We can also make thinner rows and allow scrolling down if necessary."

About 1190 wide, right of the tabs, from just under the wallet to the bottom of the screen (its base can run off the bottom).
- **The cabinet:** a static swirl of purple and red, pixelated and banded like the Trading Post's background, with thin gold seams and a few pixel sparkles.
  - It's an image: `art/shop/machine/cabinet-swirl.png` (1200 × 880, made by `mockups/tools/machine_swirl.py`, which can make any size or seed).
  - Around it: a gold trim line inside a dark outline, rounded corners ([30] px), a dashed gold pinstripe [18] px in, a soft light along the top and shade along the bottom, and a big drop shadow.
- **The marquee:** a dark panel over its own swirl (`marquee-swirl.png`, darkened), gold-trimmed, with `TRADING POST` in glowing cream letters (a gold and magenta glow) and a row of bulbs top and bottom (warm, every third one pink).
- **The glass** (left, about 790 × 536):
  - a dark-chrome bezel with a gold line;
  - inside, a deep purple-black interior with a purple light tube along the top and faint diagonal reflections;
  - **thinner rows:** three shelves of five, each row [162] px (was about 190). Packs stand [118] px tall in a thin wire coil, on a slim chrome rail;
  - under each slot, a small dark tag with its code and price (`A1 ● 30`), lit gold when picked;
  - **scrolling:** when there are more rows than fit (later items), the glass scrolls by rows: wheel, drag or the arrow keys. A slim gold scrollbar shows on the glass's right edge only then. Today the three rows fit, so there's none.
- **The tray** (under the glass): the same bezel, a dark opening with `PUSH`.
- **The base:** vents and a small `HIKE IN THE WOODS · TRADING POST` label over the swirl.
- **The side** (right):
  - the **screen** (11.3);
  - a big glossy gold **BUY** button;
  - a keypad `A B C ◀` / `1 2 3 4 5` (five columns now), its keys lighting for the picked slot;
  - the "HOW IT WORKS" sticker: "Click a pack, check it on the screen, then BUY. It drops in the tray; click it to open it."
- **The picked item** lifts [10] px with a gold glow behind it.
- The mock-up is `mockups/tools/vending-v2.html` (the page over the old mock-up's background).

### 11.2 What's in it

| Slot | Item | Price |
|---|---|---|
| A1 | Random Hiker | [30] golden |
| A2 | Random Class | [30] golden |
| A3 | Random Family | [30] golden |
| A4 | Random Difficulty | [30] golden |
| A5 | Variant Pack | [75] golden or [6] prismatic |
| B1 | Choice Class | [45] golden |
| B2 | Choice Family | [45] golden |
| B3 | Choice Difficulty | [45] golden |
| B4 | Mega Pack | [40] golden |
| B5 | Mini Pack | [45] golden |
| C1 | Lucky Pack | [45] golden |
| C2 | Booster Set (2 random packs) | [55] golden |
| C3 | Booster Box (3 random packs) | [80] golden or [6] prismatic |
| C4 | Golden Key | [50] golden |
| C5 | Prismatic Key | [8] prismatic |

What each pack holds is in 13. An item sells out only when it has no hikers left to give (13.4): its tag says `SOLD OUT`.

### 11.3 Picking and buying

- **Picking:** click an item, type its code on the keypad, or move with the arrow keys. It lifts a little and glows; its tag lights gold.
- **The screen** (a dark teal display with scanlines) shows the picked item:
  - its code and kind (`A1 · PACK`, `C2 · SET`, `C3 · BOX`, `C4 · KEY`), and its name;
  - its art, small;
  - `DRAW 3 · CHOOSE 1` (`DRAW 5 · CHOOSE 1` for the Mega Pack, `DRAW 2 · CHOOSE 2` for the Mini Pack, or `2 RANDOM PACKS`, `3 RANDOM PACKS`), and its description from the game text;
  - for packs, the odds by rarity in four chips (13.2);
  - for the Set and Box, `EACH ONE IS A` and the four Random packs, small;
  - for keys, "You have {n}.";
  - its price (both, when it has two).
- **Packs you pick a type for** (Class, Family, Difficulty): the screen adds `PICK A CLASS` (or family, or difficulty).
  - Each type is a chip with two faces, its name and `{n} NEW OF {total}`.
  - A type with too few hikers greys and says `NONE YET` (13.3).
  - `BUY` stays grey until one is picked.
- **Buying:** `BUY` → the confirm on the screen (10.4) → the coil turns ([0.8] s, a whirr), the item drops into the tray (a thunk).
  - **A pack, set or box:** the tray glows and says `CLICK TO OPEN`. Clicking it opens it (14).
  - **A key:** it flies from the tray to the wallet's key chip.
- **Leaving with a pack in the tray:** it's kept (`pass.unopened`) and waits in the tray next time.

### 11.4 The pack art

Mock-up: `packs.png`.

**Wyatt:** "a bit more realistic", like his silver foil pouch.

- **The pouch:** foil, with crimped, serrated seals top and bottom (a fine diamond knurl) and a pillowed body: soft metallic highlights, darker edges, a bright fold line down each side, wrinkles by the seals.
  - Drawn once in grey and tinted per pack: `art/shop/packs/{pack}.png`, 560 × 900.
  - Made by `mockups/tools/pouch.py`, which also makes `base.png` (grey) for any new color.
- **Wyatt paints the pack art** ("let me make the Booster Pack art"), with the kit in 11.5.
  - Until a pack's art arrives, the code-drawn front below stands in, over the tinted foil.
- **The stand-in front, drawn in code over the foil:**
  - `HIKE IN THE WOODS` in a small dark pill;
  - a round emblem in a ring of the pack's color;
  - the name in big cream letters with a dark outline;
  - `DRAW 3 · CHOOSE 1` in a dark pill near the bottom.
- **Then two overlays** (`shade.png` soft-light, `spec.png` screen) so the print bends and shines with the foil.
- **Emblems:**
  - Random Hiker: three fanned cards and a `?`;
  - Random Class / Choice Class: six class badges in a ring, with `?` / a tick;
  - Random Family / Choice Family: a house, with `?` in the door / a heart;
  - Random Difficulty / Choice Difficulty: four bars in the difficulty bands' colors, with / without `?`;
  - Variant Pack: two hiker shapes and a star;
  - Mega Pack: five fanned cards; Mini Pack: two cards; Lucky Pack: a four-leaf clover.
- **The picked-type packs** (Class, Family, Difficulty) are darker versions of their Random sibling's color, with gold seals and a gold `YOU PICK` starburst.
- **Colors:**
  - Random Hiker: silver `#8E979F`;
  - Random Class `#1F8A7A` / Choice Class `#0F5E54`;
  - Random Family `#D9642E` / Choice Family `#A8401C`;
  - Random Difficulty `#2F6FA8` / Choice Difficulty `#1D4E8A`;
  - Variant Pack `#B23A48`; Mega Pack `#D9642E`; Mini Pack `#2E7D4E`; Lucky Pack `#18704C`.
- **The Booster Set:** two of Wyatt's Booster Set packs (11.5), one behind the other and fanned (the back one a little darker). No paper band: his band already says `② RANDOM PACKS`. The old stand-in (two purple pouches and a band) is only a fallback.
- **The Booster Box:** now a picture in the packs' pixel style (11.5): `art/shop/packs/art/booster-box.png`. It's no longer drawn in code.
- **The keys:** each on a hang card under a clear bubble (`GOLDEN KEY` cream, `PRISMATIC KEY` pastel rainbow), using the wallet's key drawings.
- In the glass they're drawn at about 92 px wide, where the two small pills are hidden.

### 11.5 Wyatt's pack art

The kit (`art/shop/pack-art-kit/`, also sent to Wyatt as `pack-art-kit.zip`):
- `pack-template.png`: the pouch at **1120 × 1800** (twice the game's 560 × 900), with the seals, the **safe area** (x 100–1020, y 190–1610: words, faces and emblems go inside), the **tear line** (y 155: nothing important above it) and a note that packs are only about 92 px wide in the machine.
- `pack-overlay.png`: one normal-blend overlay that makes any art look like the foil pouch: shadows as black with alpha, highlights as white with alpha, the seals' knurl and sheen.
  - Or, for apps with blend modes, `pack-shade-multiply.png` (Multiply) and `pack-shine-screen.png` (Screen).
- `pack-mask.png`: the silhouette with its serrated seals.
- `sample-art.png` and `sample-with-overlay.png`: an example before and after.

**In the game:**
- Wyatt's files go to `public/assets/shop/packs/art/{pack}.png` (1120 × 1800; `random-hiker`, `random-class`, `random-family`, `random-difficulty`, `class`, `family`, `difficulty`, `variant`, `mega`, `mini`, `lucky`, and `booster-set` for the Booster Set), with `booster-box.png` beside them.
- **All his pack art is in** (`art/shop/packs/art/`), so no pack needs the stand-in: Random Hiker, Random Class, Random Difficulty, Random Family, Variant Pack, Mega Pack, Mini Pack and Lucky Pack; the three choice packs; and the Booster Set. The Booster Box is the picture below.
  - Each is one of the rounded pixel night scenes (Moonlit Silver, Midnight Blue, Golden Dawn, Rose Twilight, Violet Dusk, Ember Sunset, Deep Forest, Aurora Green), with his title, a white pixel icon with a black outline, and a band over the ground (y 1488 down) in the scene's colors with `DRAW ③ · CHOOSE ①`.
- **The choice packs are in too** (Wyatt, Dec 7, 23:05: "make these look the same as the random packs, but they have the gold foil tips… make the 'Choice' text gold to match, and the icon gold as well"):
  - `class.png`, `family.png`, `difficulty.png` are their Random siblings' art with his `CHOICE CLASS`, `CHOICE FAMILY` and `CHOICE DIFFICULTY` titles;
  - the word `CHOICE` and the icon in gold (a pixel-banded gold with a sheen), and gold foil seals top and bottom;
  - made by `mockups/tools/choice_packs.py` from his title files, so a new title can be swapped in the same way.
- **The Booster Box** (`booster-box.png`, 1280 × 1152, transparent): a pixel-art box in three-quarter view, made by `mockups/tools/booster_box.py`.
  - Its front is a rainbow night scene with `BOOSTER` and a gold `BOX` in his title style, and his band with `③ RANDOM PACKS`.
  - The lid is folded back (the rainbow sky); three Random pack tops (Random Hiker, Random Class, Random Family) stand inside; the side carries the front's colors round the corner, darker.
- **The Booster Set** (Wyatt, Dec 7, 23:21: "Here's the Booster Set, add this final pack"): his art on the new **rainbow** night scene (its layers are in `art/shop/pack-art-kit/night-scenes/rainbow/`), with `BOOSTER` in rainbow letters, `SET` in white, and a money-bag icon.
  - Finished like the others: the bag snapped to the 8 px grid (`art/shop/pack-icons/bag.png`, the smooth one in `smooth/`) and the band over the ground with `② RANDOM PACKS`, its edge line a rainbow (`mockups/tools/booster_set.py`, then `pack-band-set.html`).
  - In the machine it shows as two of this pack, fanned (11.4).
- Each pack is drawn as his art clipped to `pack-mask.png`, then `pack-overlay.png` on top (normal blend). That is exactly what he sees when he lays the overlay over his art.
- Nothing is printed over his art by code, so his art carries its own name and `DRAW 3 · CHOOSE 1`.
- A pack with no art file yet uses the stand-in (11.4).
- The rip (14) tears his art and the overlay together along the tear line.

## 12. Keys

- **Two kinds:** golden keys and prismatic keys, kept on the pass (`pass.keys = { gold, prism }`), sold in the machine (C4, C5).
- **Prices:** a golden key [50] golden caps; a prismatic key [8] prismatic caps.
- **What a hiker takes:** by rarity, uniqueness, difficulty and how good they are, not by family (Wyatt's examples: the Leichtys 2, Boss & Gracie 3, variants 3, Holiday hikers 4). The number is also the hiker's **rarity** in packs (13.2).

  | Golden keys | Rarity | Hikers |
  |---|---|---|
  | 1 | Common | Duke, Scarlet, Hershal, Sinjon, Kai, Coco, Muffin |
  | 2 | Rare | Erin, Jackson, Anni, Catie, Madeline, Melissa, Loki, Ben, **Mindy** (Part C); and, when their trees come, Mitchell, Nathan, Leah |
  | 3 | Epic | Boss & Gracie, Agility Finn, Nosework Ellie, **Graduate Mom, Wywee** (Part C); and, when their trees come, the other variants |
  | 4 | Legendary | **Pepper, Goldie** (Wyatt, Dec 7: "Pepper and Goldie should be Legendaries"; Part C); and, when their trees come, Grammy Clause, Lelf, Grinch, Redolf (Holiday) |
  | 1 prismatic key | — | anyone |

  - The ten open from the start take none.
  - The rule: variants 3, Holiday 4, everyone else set one by one, in config (`keys.cost[hikerId]`, default [2]).
  - Claude's calls: Kai is Common like the Elmer dogs; Melissa and Loki are Rare. Pepper and Goldie are Legendary (Wyatt), set to 4 in `keys.cost`.
- **Hiker Select's KEYS button** (49 §3.3) now shows the two counts instead of ∞. Dev mode stays ∞.
- **Unlocking a Locked hiker** asks: "Unlock Boss & Gracie for 3 golden keys?" with `UNLOCK` and, when the pass has one, `USE A PRISMATIC KEY`.
  - Not enough keys: the dialog says so and offers `GO TO THE SHOP`.
- **Already unlocked:** hikers unlocked while keys were free stay unlocked.

## 13. Hiker packs

### 13.1 The packs

**Wyatt's organization:**
- **Random type, you don't pick:** Random Hiker (no type), Random Class, Random Family and Random Difficulty. "These all give cards of the same listed type, but pick which type that is randomly."
- **You pick the type:** Choice Class, Choice Family and Choice Difficulty (Wyatt's names, from his titles; they were Class Pack, Family Pack and Difficulty Pack). "These give you the same type, and you get to pick which type you want."
- **Variant Pack:** only variants.
- **Mega Pack** (Wyatt): draws 5 from anyone, you choose 1. More choice, and more chances to choose a repeat and use it up (13.4).
- **Mini Pack** (Wyatt): draws 2 from anyone, and you keep both.
- **Lucky Pack** (Wyatt): draws 3, all hikers the pass doesn't have yet, with a higher chance of rarer ones (13.2); you choose 1.
- **Bundles:** the Booster Set holds 2 random packs and the Booster Box 3 (Wyatt).

**Most packs draw 3 hikers and you choose 1** (Wyatt's words: "Draw 3 hikers and choose 1"). The Mega and Mini packs differ.

| Pack | Draws | Choose | All the same… |
|---|---|---|---|
| Random Hiker | 3 | 1 | — |
| Random Class | 3 | 1 | class, picked at random |
| Random Family | 3 | 1 | family, picked at random |
| Random Difficulty | 3 | 1 | difficulty band, picked at random |
| Choice Class | 3 | 1 | class, you pick |
| Choice Family | 3 | 1 | family, you pick |
| Choice Difficulty | 3 | 1 | difficulty band, you pick |
| Variant Pack | 3 | 1 | variants only |
| Mega Pack | 5 | 1 | — |
| Mini Pack | 2 | 2 (both) | — |
| Lucky Pack | 3 | 1 | only hikers you don't have |
| Booster Set | 2 random packs | 1 from each | — |
| Booster Box | 3 random packs | 1 from each | — |

- **"Random packs" in a bundle:** each is one of the four Random packs (Random Hiker, Random Class, Random Family, Random Difficulty), picked at random with an equal chance among those not sold out. They're picked when the bundle is opened (Claude's reading; 25).
- **The bundles cost a little less** than their packs alone: 2 × 30 = 60 for 55; 3 × 30 = 90 for 80.

**The types:**
- **Class:** any of a hiker's three classes (Hardy has 7 hikers today, Support 6).
- **Family:** the households of Hiker Select's Family sort; a hiker in two families counts in both.
- **Difficulty:** the four bands of the hidden 1–10 rating that Hiker Select's groups use: Easy (1–3), Medium (4–5), Hard (6–7), Expert (8–10).
- **Variants:** every variant, Holiday hikers included.

### 13.2 Rarity and odds

- **Rarity is the golden-key cost** (12): Common 1, Rare 2, Epic 3, Legendary 4.
- **Each card's glow and tag:**
  - Common: cream `#F4EFE2`;
  - Rare: blue `#4AA8FF`;
  - Epic: purple `#B46CFF`;
  - Legendary: orange `#FFA436`.
- **Odds per card:** Common [55] %, Rare [30] %, Epic [12] %, Legendary [3] %.
- **The Lucky Pack** (Wyatt: "a higher chance of giving rarer cards"): Common [35] %, Rare [35] %, Epic [22] %, Legendary [8] %. Its screen shows these odds with `▲ LUCKIER THAN OTHER PACKS`.
- **A rarity with no one left** in the pack's pool gives its share to the next one down, then up. Legendary holds Pepper and Goldie once Part C is in; the Holiday hikers join when their trees come.

### 13.3 The rules

- **The pool:** hikers who can be played, aren't open from the start (not the ten starters, not WIP), and haven't used up their repeats (13.4). With Part C that's 23: 7 Common, 9 Rare, 5 Epic, 2 Legendary (18 before it).
- **A typed pack's pool** is the pool cut to its type.
- **Too few:**
  - A type with fewer than [2] hikers in the pool isn't offered: it's `NONE YET` in a picker, and never picked at random. Today that's Holiday and the classes with one hiker (with Part C, Expert has Boss & Gracie and Pepper).
  - A type with fewer hikers than the pack draws: the pack holds them all. With Part C the Variant Pack holds 4 (Agility Finn, Nosework Ellie, Graduate Mom, Wywee), and draws 3 of them.
- **The Lucky Pack** draws only from pool hikers the pass doesn't have. With fewer than 3 left it draws them all; with none left it sells out.
- **Random types** are picked among the offered ones, preferring types that still have a hiker the pass doesn't have.
- **No hiker twice** in one pack.
- **A new one:** while the pack's pool has a hiker the pass doesn't have, the pack holds at least one (Claude's call, so a pack never feels wasted).

### 13.4 Repeats (Wyatt)

A hiker you already have is a **repeat**. Each hiker has a repeat counter on the pass, out of 3.

- **Counting:** choosing a repeat counts it (1 of 3, 2 of 3, 3 of 3) and pays its reward. A repeat drawn but not chosen doesn't count.
- **The rewards grow each time.** Rarer hikers and variants pay keys, and a prismatic cap on their last:

  | Rarity | 1st repeat | 2nd | 3rd (last) |
  |---|---|---|---|
  | Common | [10] golden caps | [15] | [25] |
  | Rare | [15] | [20] | [1] golden key |
  | Epic (every variant but the Holiday ones) | [20] | [30] | [1] golden key + [1] prismatic cap |
  | Legendary (Pepper, Goldie, Holiday) | [25] | [1] golden key | [2] golden keys + [1] prismatic cap |

- **After the 3rd** the hiker leaves the packs for good on that pass: they're out of the pool (13.3) and never drawn again.
- **Sold out:** an item whose pool is empty sells out (its tag `SOLD OUT`; the screen says "You've collected every hiker this pack can hold."). A type with no hikers left is `NONE YET` in pickers. The bundles sell out with the last Random pack.
- **Where the counts show:**
  - on a repeat's card in the reveal (14);
  - as three small pips under each face in the Card Art tab's grid;
  - in YOUR HIKERS: `{n} COMPLETE` (hikers with 3 of 3).
- **Caps for caps' sake:** a pack can no longer pay back forever. Each hiker repeats at most 3 times, so the last-repeat keys are a finite reward for collecting.

## 14. Opening a pack

Mock-ups: `pack-rip.png`, `pack-reveal.png`, `box-open.png`.

As in the first plan (Wyatt: rip the top, then like Overwatch), with these changes:
- **The room:** the Trading Post's background, dimmed [0.55], instead of the plain purple room.
- **A Booster Set or Box first** shows its packs side by side, floating, each its own kind (the random picks happen here). The title is the bundle's name, with `{n} RANDOM PACKS · {k} OF {n} OPENED · PICK THE NEXT ONE`.
  - Click a pack's `OPEN` to rip it.
  - After choosing its hiker, it comes back here; opened packs are dimmed with `✓ OPENED · YOU KEPT {NAME}`.
  - `LEAVE NOW AND THE REST WAIT IN THE TRAY`: leaving keeps the unopened ones in the tray.
- **The rip:**
  - The pack is the foil pouch, big (380 wide), tilted and glowing in its color.
  - The dashed tear line runs across the top seal, just under the crimp.
  - Dragging across it ([60] % of its width, either way) tears it open; clicking it, or Enter, also opens it.
- **Typed packs:** after the rip, a banner shows the type before the cards fly: `CLASS: HARDY`, `THE LEICHTYS`, `DIFFICULTY: MEDIUM`, `VARIANTS`. It stays as a small line at the top right.
- **The cards:** 3, floating face down and glowing in their rarity's color, with its tag (13.2).
- **The Mega Pack** floats 5 cards in a row; the **Mini Pack** 2.
- **Turning and choosing:**
  - The title says `Choose 1 Hiker`, with `CLICK A CARD TO TURN IT OVER · THEN CHOOSE 1`.
  - **The Mini Pack** has no choosing: once both are turned, the title is `You Get Both` and the button `TAKE BOTH ▶`. A repeat among them counts and pays as usual.
  - Choosing starts once every card is turned (`REVEAL ALL` turns the rest); then `ALL TURNED OVER · CLICK 1 TO KEEP IT`.
  - **New:** a red `NEW` tab on top.
  - **A repeat:** it darkens, with:
    - "YOU HAVE {NAME}";
    - three pips: the ones already counted filled, the one choosing it would count glowing gold;
    - `REPEAT {n} OF 3`;
    - what choosing it pays (caps, keys, a prismatic cap).
  - **A last repeat** has a gold edge, `LAST REPEAT`, and "THEN {NAME} LEAVES THE PACKS".
  - The chosen card gets a gold ring; `TAKE {NAME} ▶` confirms.
  - Under the cards: `EACH HIKER CAN REPEAT 3 TIMES · THE REWARD GROWS EACH TIME`.
- **The end:**
  - A new hiker gets `UNLOCKED!` with the unlock sound.
  - A repeat's pip fills, and its reward flies to the wallet.
  - After a last repeat, a small line: "{Name} is complete! They won't be in packs any more."
  - `BACK TO THE SHOP` (or, in a bundle, back to its packs).
- **Reduced motion:** no bobbing, flying or tearing. Cards fade in face down and turn with a fade.
- **No losing a pack:** closed mid-opening, it's kept unopened (`pass.unopened`) in the machine's tray, and so are a bundle's unopened packs.

### 14.1 The animation (the preview, and Wyatt's Dec 7 notes)

Build it like the **Pack opening preview** artifact, which Wyatt has played. Its code is `mockups/tools/pack-opening-preview.html` (it loads the game's own card art and sounds from an `a/` folder). Its timing and sizes are the starting numbers (`BALANCE.ui.shop.opening`, `TODO(wyatt)`).

**Wyatt (Dec 7, 22:47):** "The tear noise is currently very late. Maybe add this suspense sound but cut it to make it shorter, and build the animation around it." The opening now follows his suspense choir: it swells while the rays build, and the cards fly on its climax.

- **The rip:** dragging across the tear line, or a click (the pack shakes, then tears itself along the line). The torn top flies off. Click during the rays to skip to the cards (the choir fades out in [0.2] s).
  - **The tear's sound plays as the tear starts,** not when it ends: at [20] % of a drag, or as a click's tear begins to run.
  - **Every sound is loaded and decoded before the Shop opens** (Web Audio buffers), so none waits on a download.
- **The build:** the choir starts as the top flies off. Its length is the build, by the best card's rarity (Wyatt: rarer is bigger):

  | Best card | Build | Beams | Shake |
  |---|---|---|---|
  | Common | [1.1] s | [8] | none |
  | Rare | [1.6] s | [10] | none |
  | Epic | [2.2] s | [12] | grows to [6] |
  | Legendary | [3.0] s | [16] | grows to [11] |

  - **The rays** burst from the pack's mouth: a core glow, beams fanning up, white ribbons spiralling up, rising sparks. They grow fast, then swell with the choir until its climax.
  - **Bigger** (Wyatt): the beams reach about [1250 + 420 × size] px and spread about 165°; the core glow is about [260 + 150 × size] px across (size 1, 1.22, 1.44, 1.66 by rarity).
  - **Their color (Wyatt):** "start as the pack's color, then fade to the color of the rarest card". The pack's color holds for the first [45] % of the build, then blends to the best card's rarity color, done at the climax.
  - **Each pack's color** (`PACK_COLORS`): Random Hiker silver `#B2C6DA`, Mega orange `#FF7630`, Mini green `#5CD676`, Lucky teal `#48ECBC`. The Random, typed and Variant packs take their art's main color.
- **The climax** (the choir's cut-off): the core flares, the shake peaks, the cards fly out, and the camera rises to them.
  - Rare and up: the sparkle sound.
  - Epic: a soft purple wash over the screen. Legendary: a white flash ([0.35] s).
- **The cards** fly up out of the pack ([0.14] s apart). They float, bobbing, until turned and chosen.
- **The pack holds still under its rays** (Wyatt: "The rays are hovering above the pack after opening"). After its first jolt it stays put through the build; once the cards fly it sinks away, and the rays, which come from its mouth, sink with it as they fade.
- **The glow (Wyatt):** "a glow to cards with rarity higher than Common. The glow color and strength is determined by their rarity."

  | Rarity | Glow |
  |---|---|
  | Common | none |
  | Rare | a soft blue edge and halo (strength [0.38], edge [8] px) |
  | Epic | a stronger purple ([0.5], [12] px) |
  | Legendary | the widest and brightest orange, pulsing faster ([0.9], [26] px, plus an outer ring) |

  - The edge follows the stamp's perforated outline (a drop shadow on the card image).
  - The glow shows face down and after the turn. The preview has a switch for "after the turn only", in case Wyatt prefers the surprise; keep it as a setting in config (`glowBeforeTurn: true`).
- **Turning a card:** a flip, its rarity chimes (Rare 1, Epic 2, Legendary 4), a burst of sparks and a small shake for Epic and Legendary.
- **No hum while the cards float** (Wyatt: "Get rid of the hover noise"). Moving the mouse over a face-down card still plays the soft `card.hover` tick.

**Sounds** (`art/sfx/`, ogg and mp3, into `public/assets/audio/sfx/` and the manifest):

| Sound id | Files | When |
|---|---|---|
| `shop.crinkle` | `shop-crinkle-1`…`5` | grabbing the pack |
| `shop.rip` | `shop-rip-1`…`4` | the tear, as it starts |
| `shop.choir.{rarity}` | `shop-choir-common`, `-rare`, `-epic`, `-legendary` | the build: each ends on the same climax at [1.1], [1.6], [2.2] and [3.0] s, then [1] s of its echo |
| `shop.sparkle` | `shop-sparkle` | the climax, for Rare and up |

- **Where they come from:**
  - all are Wyatt's (Pixabay, Dec 7), cut and leveled: the rips, crinkles and the glitter sparkle (`mockups/tools/shop_sfx_cut.py`);
  - and the suspense choir (`poorartistt`), cut so each rarity's build ends on the choir's cut-off (`mockups/tools/shop_choir_cut.py`).
  - Credit them in `ASSETS.md`, with their sources: `tanweraman`, `freesound_community`, `kai_audio`, `scottishperson`, `geriart`, `dragon-studio`, `davidgallie`, `poorartistt`.
- **The rest are existing sounds:**
  - the whooshes and deals as the cards fly;
  - `card.flip` and `card.reveal.*` on turning;
  - `levelUp` for a new hiker;
  - `res.caps` for a repeat's reward.
- **The old `wonder.open` / `ui.star` swell at the rip goes:** the choir replaces it.

## 15. Card art

Mock-ups: `cards.png` (the two designs big), `shop-art.png` (the tab).

**Wyatt:** "Make the Golden and Prismatic cards look more like these designs we made" (his *Cards (12h): the golden gleam and the prismatic foil*). The look is a new color treatment of the Trail Post card, not an overlay.

### 15.1 Golden

- **The paper** (the perforated stamp): a gold metallic gradient.
- **The engraved panel:** dark brown `#4A3418`, with a pale gold inner line.
- **The header:** `★ HIKE IN THE WOODS ★` in pale gold `#F3D98A`.
- **The art window:**
  - pale gold behind;
  - the watercolor in sepia;
  - the portrait in gold tones (a sepia duotone, warm and saturated).
- **The name band:**
  - a gold gradient;
  - the name in dark brown;
  - a thin teal line above and below (`#8FD0C4`), as in the design.
- **The title and footer:** pale cream and gold; the footer `TRAIL POST · NO. {nn} · GOLD`.
- **A `GOLDEN` ribbon:** on the left edge at the window's bottom, sticking out past the card, with a notched right end.
- **A gold medallion:** at the window's bottom right, with a Roman numeral (15.3).
- **A slow glare** sweeps across now and then.

### 15.2 Prismatic

- **The paper:** a pastel rainbow (pink, butter, mint, sky, lilac) gradient.
- **The engraved panel:** slate blue to violet (`#4A5687` → `#3F3C6E`), with a pale lilac inner line.
- **The header:** `◆ HIKE IN THE WOODS ◆` in lavender `#E9E0FF`.
- **The art window:**
  - pale grey;
  - the watercolor greyed;
  - the portrait in its own full color with a soft lavender glow round it.
- **The name band:** the pastel rainbow, with the name in purple `#5B2D8A`.
- **A `PRISMATIC` ribbon** in the pastel rainbow, and a medallion with a rainbow ring.
- **The footer:** `TRAIL POST · NO. {nn} · PRISM`.
- **A soft rainbow sheen** over the whole card, and the glare.

### 15.3 Both

- **The path tabs and the morale pill** are unchanged.
- **The postmark** shows the month and year the art was bought: `ELMERS / DEC / 2026`, as in the design. This needs the date kept with the art.
- **The medallion's numeral** is the highest Skill Trail tier the hiker has reached on this pass (`I` before any hike). This is Claude's reading of the design's `IV`; it needs `record.bestTier[hikerId]`, updated at each hike's end.
- **How:** a `foil` prop on `HikerCard` (`'gold' | 'prism'`) sets `data-foil` on the paper. The CSS module styles each look from it; the ribbon, medallion, sheen and glare are elements of their own.
  - The mock's CSS (in `zzMock.tsx`) reaches into the module's class names; do it properly with the data attribute.
- **Reduced motion:** no glare or sheen movement.
- **Prices:** golden [120] golden caps; prismatic [10] prismatic caps (prismatic only).

### 15.4 Showing it and the tab

- **Owning a version** lets the pass pick which one shows for that hiker: Standard, Golden or Prismatic (`SHOW THIS`).
  - It shows in Hiker Select, the Paths window, the Gallery and the pack reveal (a hiker you had).
- **The Card Art tab:**
  - **left:** the pass's hikers as small round faces, with a gold dot for golden owned and a rainbow dot for prismatic, and three small repeat pips under each name (13.4);
  - **right:** the picked hiker's three versions side by side, each with `SHOWING`, `OWNED · SHOW THIS`, or its price;
  - **under them:** "The medallion shows the highest tier {name} has reached on this pass. The postmark shows the month you got the card."

## 16. Cosmetics

Mock-ups: `shop-hats.png`, `shop-flags.png`, `shop-tables.png`.

- **The Cosmetics tab** has a row of category chips:
  - `HATS` (17);
  - `FLAGS` (18);
  - `TABLE SKINS` (19);
  - `TOKEN RINGS`, `DEVICE COLORS` and `PASS COVERS` (16.1).
- **Equipping:** owned looks show `EQUIP`, or `EQUIPPED` on the one that's on. Saved per pass in `pass.style`.

### 16.1 Token rings, device colors, pass covers

As in the first plan, drawn in code, with the prices raised to the new earnings:

- **Token rings** (around your hikers' tokens on the map):
  - Trail Rope [40];
  - Pine Wreath [60];
  - Campfire [60] (a slow flicker);
  - Aurora [5] prismatic (a slow color shift);
  - default: none.
- **Device colors** (the minigame GPS's shell and buttons):
  - Trail Green (owned);
  - Safety Orange [60];
  - Glacier [60];
  - Midnight [60];
  - Prismatic [6] prismatic.
- **Pass covers** (the trail pass on Who's Hiking? and the menu's chip):
  - Ranger Stripes [80];
  - Topo Map [80];
  - Night Sky [100];
  - Sunset [5] prismatic;
  - default: today's.

## 17. Hats

Mock-ups: `hats.png` (where they show, and the Hat Fitter), `shop-hats.png`.

**Wyatt:** "I've included some hats so we can test putting them on hikers. All hikers except for variants should be able to wear them." His three pictures are in `art/hats/` (trimmed to their edges).

### 17.1 The hats

| Hat | Where it goes | Price |
|---|---|---|
| Pirate Hat | head | [80] golden |
| Sunglasses | face | [60] golden |
| Crown | head | [8] prismatic |

- **Two places:** a hiker wears up to one hat on the head and one on the face, so a crown and sunglasses go together (Claude's call).
- **Owning a hat** lets any number of hikers wear it.
- **Who:** every hiker except variants (anything with `variantOf`, so the Holiday hikers too, who have their own festive looks).
  - In the shop a variant's face is grey, with "Variants don't wear hats." on hover.
- **Saved per pass:** `pass.style.hats[hikerId] = { head?: HatId, face?: HatId }`.

### 17.2 Fitting a hat to a photo

Every portrait is a photo, so each needs anchors.

- **Kept with the portrait** (in `portraits.json`, next to `faceY`) as `hat`:
  - `head`: a list of `[x, y, width, tilt]`, the top middle of the head, as shares of the 750 × 620 picture (width as a share of its width), tilt in degrees. Boss & Gracie have two, so both wear it.
  - `eyes`: `[x, y, width, tilt]`, the middle of the eyes and how wide sunglasses should sit.
- **Seed values:** `art/hats/hat-anchors.json` has Claude's first pass for all 32 non-variant portraits, set by eye. The try-on sheets (`hats-try-crown.png`, `hats-try-pirate-and-sunglasses.png`) show them mostly right. Wyatt fixes the rest with the Hat Fitter.
- **Each hat's fit, in config:**

  | Hat | Width | Sink |
  |---|---|---|
  | Pirate Hat | [1.25] × the head's width | [0.42] of the hat's height into the head |
  | Crown | [0.78] × the head's width | [0.16] of the hat's height |
  | Sunglasses | [1.35] × the eyes' width | centered on the eyes |

- **Drawing:** a `HatLayer` over the portrait, in the same box as the picture and with the same tilt.
  - It is **not clipped**: a hat sticks out over a round frame's ring or a card's window and header.
  - The face hat draws under the head hat.
- **Where hats show:**
  - Hiker Select (cards and spots);
  - the Paths window;
  - the party frames;
  - the map tokens;
  - the summit's party circles;
  - the Gallery;
  - Past Hikes' faces.
  - Not on the pack reveal (cards of hikers you're only meeting).

### 17.3 Wyatt's hat sheet, and the Hat Fitter (debug)

**Wyatt places the hats himself first** ("send me a blank version of the sheet ... I'll move them on myself with a debug hat"). The kit (`art/hats/hat-sheet-kit/`, also sent to him as `hat-sheet-kit.zip`):
- `hat-sheet-blank.png`: all 32 hikers who can wear hats, 8 × 4, each at 50% with 120 px of headroom above (3216 × 1960).
- `hat-sheet-placed.png`: the same, with markers at the seed anchors.
- `debug-hat.png`: a magenta hat outline with a **cyan bar** along its base. The bar is the top of the head, as wide as the head, tilted with it.
- `debug-glasses.png`: an orange outline with a **green bar** across the eyes, as wide as the sunglasses should be.

When he sends the sheet back, `mockups/tools/hatkit.py read` turns the bars into anchors. It finds each cyan and green bar in each cell, its middle, length and angle, then converts them to the picture's shares (two cyan bars for Boss & Gracie). Read back from `hat-sheet-placed.png`, it lands within 0.3% of the seed anchors. Those numbers replace the seed values in `portraits.json`.

**The Hat Fitter** stays, for fixing a hat later in the game itself:

- **Where:** `#debug-hats`, behind the debug flag.
- **Showing:** one portrait big, with the picked hat on it.
- **Moving through:** `◀ ▶` steps through portraits; `HEAD` / `FACE` switches anchors; the three hats switch what's previewed.
- **Fitting:** drag to move, a corner to size, the dot above to tilt.
- **Saving:** `SAVE` keeps the anchors in local storage at once. `COPY JSON` copies them all, to paste into `portraits.json` and commit.

### 17.4 In the shop (the HATS category)

- **Left:** the three hats, each with its picture, name, `HEAD` or `FACE`, and its price or `OWNED`.
- **Right, TRY IT ON · {HAT}:**
  - a strip of the pass's hikers' faces (pick one);
  - the picked hiker big in a round frame and on their card, wearing it;
  - `PUT IT ON {NAME}` and `TAKE IT OFF`;
  - `WEARING NOW: {names}`.
- **Trying on** is free and never saves. Putting on needs the hat owned.

## 18. Flags

Mock-ups: `shop-flags.png` (with the map and the summit).

**Wyatt:** "Add flag cosmetics for the summit, and also make it so when a flag cosmetic is equipped, the group plants a flag in every tile with a challenge they beat. Make this a toggleable option though."

### 18.1 The flags

Pixel flags, 12 × 8 art pixels (today's summit cloth is 8 × 5, too small for a design):

| Flag | Look | Price |
|---|---|---|
| Party Color | today's: the leader's color with a light spot | owned |
| Trail Pass | the pass's color, a white star and stripe | [40] golden |
| Pine | a white pine on green | [60] golden |
| Jolly Roger | a skull and bones on black | [60] golden |
| Checkered | black and white checks | [60] golden |
| Sunrise | a sun rising over purple | [60] golden |
| Mountain | a snowy peak on sky blue | [60] golden |
| Bear Paw | a cream paw on brown | [60] golden |
| Rainbow | pastel stripes | [5] prismatic |

The pixel patterns are in `zzMock.tsx` (`FLAGS`). They wave like today's flag (each column bobs by a pixel).

### 18.2 Where they fly

- **The summit:** the leader plants the equipped flag. Its cloth is the design at 12 × 8, and the pole is 4 art pixels taller. Party Color keeps today's look, at the new size.
- **Beaten challenges on the map:** with **"Plant a flag on every challenge we beat"** on, and a flag other than Party Color equipped:
  - when a challenge on a tile is beaten (the tile joins the score's `beatenSeen`), a flag drops onto that tile ([0.3] s) and waves;
  - it stands at the tile's left side, so it doesn't cover the tile's icons. It's drawn at 4 screen pixels per art pixel (a 48 × 32 cloth on a 68 px pole, with a soft shadow at its foot), above the tile art and under the tokens;
  - it stays for the rest of that section's map.
- **The switch:** in the FLAGS category and in Settings (Map). It's on by default and saved per pass (`pass.style.plantFlags`). With Party Color equipped it greys, with "Equip a flag to plant it on the map." (Claude's reading of "when a flag cosmetic is equipped").

## 19. Crafting table skins

Mock-up: `shop-tables.png`.

**Wyatt:** "additional crafting table skins. We could add things like futuristic."

| Skin | Look | Price |
|---|---|---|
| Classic Workbench | today's (`ui/workbench.svg`) | owned |
| Campsite Stump | a long sawn log: bark rim, growth rings, a crack and a hatchet | [80] golden |
| Ranger Steel | brushed steel with rivets, a green park band ("RANGER STATION · PROPERTY OF THE PARK") and a first-aid box | [100] golden |
| Futuristic | dark glass with a faint hex grid, cyan neon edges and slots, magenta trim, glowing resources | [150] golden |

- **A skin** is the bench's surface art (an SVG the size of `workbench.svg`, 1140 × 200: `ui/bench-{skin}.svg`) and its slots' look (fill, ring, glow).
  - The mock's drawings are a start.
- **Both benches use it:** the craft tab's bench and the ranger station's Workbench.
- **Saved per pass:** `pass.style.table`.
- **Crafting doesn't change.** Futuristic may later get its own hammer sound.

## 20. Later: more ideas, challenge runs

**Not built this update.** These are listed in the Design doc's **Shop and caps** tab for Wyatt to pick from:
- footprint trails behind tokens;
- campfire styles at camp;
- tent and shelter skins;
- packing machine skins;
- challenge card backs;
- map paper styles (aged, blueprint);
- pass stickers;
- token emotes;
- radio songs at stations;
- more hats (a ranger hat, a beanie, a party hat, flower crowns, antlers).

**Challenge runs** (Wyatt, later): they pay prismatic caps. Keep earning in one place (`earnCaps(pass, { gold, prism }, source)`) so they plug in.

## 21. Saving

The pass gains:
- `keys: { gold: number; prism: number }`;
- `art: { owned: Record<HikerId, ('gold' | 'prism')[]>; shown: Record<HikerId, 'gold' | 'prism'>; bought: Record<HikerId, { gold?: string; prism?: string }> }` (ISO dates, for the postmark);
- `cosmetics: string[]` (everything owned: hats, flags, skins, rings, devices, covers);
- `style: { hats: Record<HikerId, { head?: string; face?: string }>; flag?: string; plantFlags: boolean; table?: string; ring?: string; device?: string; cover?: string }`;
- `unopened: { pack: PackId; type?: string; inside?: PackId[] }[]` (a bundle keeps its unopened packs in `inside`);
- `repeats: Record<HikerId, number>` (0–3, 13.4);
- `packsOpened: number`;
- `record.bestTier: Record<HikerId, number>` (for the medallion; worked out from Past Hikes where they have it, else 1).

`PastHike` gains `earned`.

The pass migration starts each of these empty, 0 or default (`plantFlags: true`). Caps keep what they have (0). The welcome gift only goes to passes made after this update.

## 22. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Number |
|---|---|
| Coast | [3] surf fronts; wavelets 1 per [7000] px² |
| Abandoned Ranger Station | the table in 2.2; area fade [0.35] s; wanderer [3] s behind; sniffing [3] s |
| Injury diamonds | 12 px |
| Caps score | [1.8] a row, at most [25] / [38] |
| Crafting score | [0.65] a row |
| Graph | lines 3 px, casing 5 px, dots 5 px, equal values [1.8] px apart |
| Golden caps, summit | base Easy [25]/[38], Medium [40]/[60], Hard [80] × grade F [0.4], D [0.6], C [0.8], B 1, A [1.25], A+ [1.5], P [1.75], P+ [2] |
| Golden caps, abandoned | base × [0.5] × the share climbed, at least [1] |
| Black Diamond | [3] golden a row; [1] prismatic per [5] rows, +[3] summit, +[1] new best |
| Welcome gift | [60] golden caps |
| Keys | golden [50] golden caps, prismatic [8] prismatic caps; each hiker's cost as in 12 |
| Packs | Random four [30]; picked-type three [45]; Variant [75] or [6]p; Mega [40]; Mini [45]; Lucky [45]; Booster Set (2 packs) [55]; Booster Box (3 packs) [80] or [6]p |
| Rarity odds | Common [55] %, Rare [30] %, Epic [12] %, Legendary [3] %; the Lucky Pack [35] / [35] / [22] / [8] % |
| Repeats | the table in 13.4; [3] per hiker |
| Types | offered at [2] or more hikers |
| Machine | coil turn [0.8] s |
| Opening | rip needs [60] % of the top; turn [0.5] s; bob ±[6] px; room dimmed [0.55] |
| Background | [150] pixel rows; [10] rays; color cycle [16] s |
| Card art | golden [120] golden caps; prismatic [10] prismatic caps |
| Hats | as in 17.1; fit as in 17.2 |
| Flags | as in 18.1; drop [0.3] s; 4 px per art pixel on the map |
| Table skins | as in 19 |
| Rings, devices, covers | as in 16.1 |

## 23. Tests

- **Coast:** wave pixels only on water; the band follows a test coastline with a cove.
- **Abandoned Ranger Station:**
  - keys hidden and needed per tier, and the door opens at the needed count;
  - areas and doors at Tiers IV–V, with keys in each area at V;
  - a hidden hiker is never caught, even after being seen;
  - the wanderer follows through a door;
  - the bot still wins at every tier.
- **Frames:** the badges' counts for resources and items, and full refuses a drop.
- **Score:** the caps and crafting targets at each level and length.
- **Graph:**
  - lines are straight point to point;
  - one tab is solid;
  - unticking hides a hiker's lines and tooltip row.
- **Table:**
  - the crowns (most, fewest for injuries, ties, none at 0);
  - turn by turn's changes and running totals;
  - old snapshots show `—`.
- **Rock Climb:** every card with a poster file shows it on its tile and in the reveal.
- **Caps:**
  - each level, length and grade's payout (Medium A is 50, P is 70);
  - abandoned by share;
  - Black Diamond's golden and prismatic, new best and summit;
  - none for the tutorial and the Gallery;
  - the welcome gift on new passes only.
- **The Trading Post:**
  - the menu's Shop opens it and EXIT returns, through the spotlight;
  - the background's shader compiles, its uniforms match, and reduced motion draws one frame (with the fake GL context).
- **The machine:**
  - each slot's item and price;
  - picking by click, keypad and arrows;
  - a picked-type pack can't be bought before a type is picked;
  - the confirm (and both prices for the two-price items);
  - buying spends the right caps and refuses without enough;
  - a key lands in `pass.keys`;
  - a pack left in the tray survives a reload.
- **Keys:**
  - each hiker's cost from the table, the variant and Holiday rules, and the default;
  - a prismatic key unlocks anyone.
- **Packs** (with a fixed seed):
  - every card in a typed pack shares the type;
  - random types are only offered types, preferring ones with new hikers;
  - a type under 2 is never offered, and a small type's pack holds all of it;
  - the odds;
  - a rarity's share moves when it's empty;
  - no repeats;
  - at least one new hiker while any are missing;
  - the Mega Pack draws 5, the Mini Pack 2 and keeps both, the Lucky Pack never draws a hiker the pass has (and sells out when none are left) and rolls rarities with its own odds (seeded: about [8] % Legendary);
  - a bundle opens into 2 or 3 of the four Random packs, never a sold-out one;
  - a chosen repeat counts once and pays its step's reward (each rarity, each step);
  - a drawn-but-not-chosen repeat doesn't count;
  - after the 3rd, the hiker is never drawn again;
  - an item with an empty pool sells out;
  - a bundle's unopened packs survive a reload.
- **Card art:** the foil looks render (the data attribute is set), the medallion's tier, the postmark's month, and buying and showing.
- **Hats:**
  - `hatkit.py read` on `hat-sheet-placed.png` gives back the seed anchors (within 0.5%);
  - wearing per hiker and slot, saved per pass;
  - variants can't;
  - anchors are read from `portraits.json`;
  - a hat's box is right for a known anchor;
  - every non-variant portrait has anchors.
- **Flags:**
  - the summit draws the equipped design;
  - a beaten challenge's tile gets a flag only with the switch on and a bought flag equipped;
  - the switch is saved.
- **Table skins:** both benches use the equipped skin.
- **Save:** the pass migration from the last version, and a round-trip with everything set.

## 24. Not in this update

- The other cosmetic ideas in 20.
- Challenge runs.
- Selling things back.
- Real money (never).

## 25. Decisions

**Wyatt:**
- The coast's waves follow the coast.
- Abandoned Ranger Station: static again, spare keys at low tiers, safe hiding, more areas at high tiers.
- The injury marker: red with a black X.
- Pack counts while dragging.
- Caps 25 on Medium for P.
- Crafting 4–5 a biome on Medium.
- The graph: bolder, hikers can be unticked, one tab solid, diagonal lines.
- The Mario Party table, with turn by turn on a click; its heads in a lighter brown.
- Rock Climb's poster.
- 2 biomes stays the normal length.
- Golden caps by level × grade, at about one golden key for an A on Medium.
- Packs cheap: 2 to 2.5 for a P on Medium.
- Prismatic caps from Black Diamond (and challenge runs later).
- Keys: golden and prismatic; a hiker's golden-key cost by rarity and how good they are (Leichtys 2, Boss & Gracie 3, variants 3, Holiday 4); a prismatic key always 1. Keys sell with the packs.
- The ten packs in his organization, every pack drawing 3 and choosing 1; the Booster Set 2 random packs, the Booster Box 3.
- The Mega Pack (5, choose 1), the Mini Pack (2, keep both) and the Lucky Pack (no duplicates); the names Random Hiker and Variant Pack.
- His pack art: the rounded pixel night scenes with pixel icons and the band.
- Packs that look like real foil pouches.
- The Shop as its own screen with a transition, and an animated background like Hiker Select's but different, alternating purple and red.
- The packs and keys in a vending machine: a window of small packs, and a screen with the title, art, description and cost.
- Packs hold hikers, opened by a swipe and turned one by one, floating and glowing.
- Repeats count to 3 and pay more each time, keys and a prismatic cap for the rarer ones and variants, then the hiker leaves the packs.
- He paints the pack art; he places the hats on a sheet.
- Golden and prismatic card art in his designs.
- Hats with his pictures, for everyone but variants.
- Flags at the summit, and on every beaten challenge's tile (a switch).
- Crafting table skins, Futuristic among them.
- Cosmetics: token rings, pass covers, device colors.
- Opening a pack (Dec 7, 22:13 and 22:47): the rays start in the pack's color and turn to the best card's, bigger than the preview's first version; a glow for cards above Common, its color and strength by rarity; his rip, crinkle and sparkle sounds, the tear's sound on time, no hover hum, and the build timed to his suspense choir.
- The vending machine (22:49): a magical, static purple-and-red swirl like the background, thinner rows, scrolling if needed.
- The Lucky Pack has a higher chance of rarer cards.
- Pepper and Goldie are Legendary; Mindy, Wywee, Graduate Mom, Pepper and Goldie join this patch with his trees (Part C); the plush rule (27).

**Claude's calls (flag these to Wyatt):**
- Every number in [brackets], above all the prices, earnings and odds.
- The name **Trading Post**.
- Each hiker's key cost beyond Wyatt's examples (Kai 1; Melissa, Loki and Mindy 2); rarity names from the key cost (Common to Legendary).
- What a type is: any of a hiker's classes; Hiker Select's families; the four difficulty bands.
- Types under 2 hikers not offered; small types holding all of theirs.
- At least one new hiker per pack while any are missing.
- A bundle's "random packs" are the four Random packs, picked when it's opened; the bundles' prices.
- The repeat rewards' amounts; counting only chosen repeats; sold out.
- The machine's slot order, the marquee, stripes, sticker and tray.
- Two prices on the Variant Pack and the Booster Box.
- The Mega, Mini and Lucky prices; the Lucky Pack drawing 3; the machine's 3 × 5 slots.
- The Variant, Mega, Mini and Lucky icons (Wyatt couldn't make them in Canva).
- The pack art kit's size (1120 × 1800), safe area and tear line; nothing printed over his art.
- The hat sheet's markers (cyan and green bars).
- The background's rays, colors and 16-second cycle; the shop's music place and prompt.
- The type banner after the rip.
- The opening's timing around the choir (its four cuts), the pack colors for the rays, the glow strengths and the glow showing face down (a setting).
- The machine's swirl (its colors, bands and sparkles), its row height and slot sizes; the Lucky Pack's odds.
- The medallion as the best tier reached; the postmark as the month bought.
- Two hat places (head and face); variants include the Holiday hikers.
- The Hat Fitter and the seed anchors.
- The flag designs and prices; plant flags only with a bought flag; the switch on by default.
- The table skins beyond Futuristic.
- The welcome gift (60); the confirm on every buy; unopened packs kept.
- Hiding safe in lockers too, not only barrels.
- The extra table columns.
- The specific rings, colors and covers.

---

# Part C: five new hikers

Wyatt's message (Dec 7, 22:13): "Let's add the attached hikers to this patch. Pepper and Goldie should be Legendaries." His file holds the Skill Trails of **Mindy**, **Wywee**, **Graduate Mom**, **Pepper** and **Goldie**, and a new rule for plush hikers. All five are in the roster today as WIP; this gives them their paths, so they can be played and they join the packs.

Write them like the Dec 6 hikers (52 §8):
- the trees in a new `treesDec7.ts`;
- the effects in `effectsDec7.ts`;
- the numbers in `BALANCE.trails.{mindy, wywee, graduateMom, pepper, goldie}`;
- the words in `55-game-text.md`, under **Part C: five new hikers**.

Upgrades are written out as the step they build on, then what's new (42 §11). Costs by tier are as for the others (Tier 2: 2 points, Tier 3: 3, Tier 4: 4; another level: 1), except where a step below sets its own.

In the tables:
- **Wyatt's words** are kept wherever they're clear.
- **Claude's readings** are marked *(Claude)* and listed again in 33 for Wyatt to check.
- "Another turn" means what it does everywhere: the hiker can act once more this phase (`ctx.refundAction`).
- "On their tile" means active hikers on the same tile, not checked in.

## 26. The five, at a glance

| Hiker | Family | Paths (classes) | Morale type | Golden keys / rarity | Difficulty |
|---|---|---|---|---|---|
| Mindy | Human | Best Friend (**Leader**), First Aid (**Smith**), Live Laugh Love (**Support**) | Ambivert *(Claude)* | 2 · Rare | [5] |
| Wywee (variant of Wyatt) | Human | Trooper (**Trekker**), Dictator (**Controller**) | Energetic, like Wyatt *(Claude)* | 3 · Epic (a variant) | [2] |
| Graduate Mom (variant of Mom) | Human | Academic Weapon (**Academic**), Supply and Demand (**Moneymaker**), Surplus Seller (**Packer**) | **Homebody** (Wyatt) | 3 · Epic (a variant) | [5] |
| Pepper, "The Troublemaker" | Plush | Shifty (**Trekker**), Troublemaker (**Hardy**) | **Introvert** (Wyatt) | **4 · Legendary** (Wyatt) | [9] |
| Goldie, "The Golden" | Plush | Golden Child (**Support**), Golden Crafter (**Crafter**) | **Extrovert** (Wyatt) | **4 · Legendary** (Wyatt) | [6] |

- **The classes:** Claude's calls from 09's table, which Wyatt kept, except Goldie: **Support and Crafter** (Wyatt). A hiker's `classes` in the roster become their paths' classes, in this order.
- **Pronouns** (Wyatt): Pepper and Goldie are "he"; Wywee is "he"; Mindy and Graduate Mom are "she".
- **Wywee has two paths** for now. Wyatt: "Only 2 trees for now, may add a plushie related one later."
- **Their old trait slots go,** as with Muffin: Shifty, Night Shifty, Lucky Charm, Cuddle Buddy, Transparent, Therapist, MBA, Non-Non-Profit, Frugal, Easy Mode, Supportive and their morale slots.
  - The traits themselves stay in the code while other hikers or tests use them.
- **Goldie's title** becomes "The Golden" (was "The Good One").
- Starting bags stay empty (no kit). Difficulty stays as it is (`TODO(wyatt)`).
- **Art needed:** their steps need icons; until then they show the class glyph, as Muffin's did.
- **Add all five to `DESIGNED_HIKERS`:** that lifts WIP. They get Trail Post numbers and card art from their trees (15).
- **Keys** (12): Pepper and Goldie are set to 4 in `keys.cost`. Mindy is 2, the default. The two variants are 3 by the variant rule.

## 27. The plush rule (Wyatt)

Wyatt: "Plush Characters have stuffing instead of appetite or energy, cannot move on their own or move the group, cannot check in unless moved there by another. Being moved by the group costs the mover nothing, but it does still use the plush's action."

This is for every plush hiker, Pepper and Goldie now and any later. Against today's engine (`plush.test.ts`):

| Rule | Today | Now |
|---|---|---|
| Stuffing instead of Appetite and Energy | yes | unchanged |
| Can't move on their own | yes (Shifty, Night Shifty excepted) | unchanged. Pepper's Shifty and Teleport (31) are the exceptions now. |
| Moving the group | allowed with Stuffing above Low | **never.** A Move All with a plush as the mover is refused: "{Name} is a plush. Someone has to carry them." |
| Checking in | any move onto the checkpoint | **only when brought there by another hiker's Move All.** A plush's own move (Shifty, Teleport) can't end on the checkpoint: "{Name} can't check in alone. Someone has to bring them." |
| Being brought: the mover's cost | nothing extra | unchanged |
| Being brought: the plush's action | kept | **used,** like any brought hiker. So a plush that has already acted can't be brought (unless the mover has Tank Butt), and a step that keeps a brought hiker's action (Mindy's Best Friend II, Follower) keeps a plush's too. |

- Low Stuffing's "can't move the group" goes from its words (it no longer means anything).
- Very Low Stuffing still lets others bring them.
- In Hiker Select and on the card, a plush's rules line reads: "Stuffing instead of Appetite and Energy. Can't move alone or lead the group; others carry them for free (it uses their turn)."

## 28. Mindy

### Leader: Best Friend

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Best Friend | When Mindy moves the group with only 1 other hiker, it costs 1 less Appetite | L2: also +1 Energy for Mindy · L3: a Move All with 1 other hiker costs no Appetite · L4: also +1 Energy for the hiker she brings |
| 2 | Best Friend II (upgrade) | A Best Friend move doesn't use the other hiker's turn | L2: it ignores the extra costs of special lines, for both (steep, muddy and rough; Wyatt) · L3: Mindy gets another turn after it, but can't move again this phase |
| 3 | Best Friend III (upgrade) | Best Friend works with up to 2 other hikers | L2: up to 3 |

- Only when Mindy is the mover *(Claude)*.
- "Costs no Appetite" means the Move All's Appetite: hers and the per-hiker share. The extras of a special line are still paid until Best Friend II's level 2.
- The hooks: `moveAll.appetite` and `moveAll.perHiker` (costs.ts), and the brought hiker's `keepAction` waiver (moveAll.ts).
- "Can't move again" refuses Move and Move All for her until the next phase: "Mindy already moved with her best friend this phase."

### Smith: First Aid, Seen Some Things, Field Medic

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | First Aid *(Claude's name)* | Mindy knows the recipe for **Bandaids** | L2: and **Hello Kitty Bandaids** · L3: and **Ointment** · L4: and **Bandages** |
| 2 | Seen Some Things | Medical tools are likelier when Mindy crafts tools (×[3]) | L2: medical tools she crafts get +1 Quality · L3: even likelier (×[6]) · L4: her tool crafts reveal 2 more cards |
| 3 | Field Medic *(Claude's name)* | Medical tools Mindy crafts get +1 use | L2: she knows the recipe for **Healing Spray** · L3: and for the **Medkit** |

- **The recipes** are step recipes, like Gdog's Truffle Food (`stepRecipes`).
  - Each makes that exact item, from its blueprint's recipe, at the item's own tier, whatever her crafting tier.
  - So Mindy can make the Tier II and III ones without a workbench.
  - They're hers: they don't count as known blueprints for Teach *(Claude)*.
- **Medical tools** (a new `MEDICAL_TOOLS` list in tools.ts): Bandaid, Hello Kitty Bandaid, Ointment, Bandages, Crutches, Healing Spray, Medkit. Crutches is *(Claude)*.
- **"Likelier":** in a general tool deal, each medical tool card's weight is ×[3], then ×[6].
- **"Reveal 2 more cards":** the deal's flips, +2 (37 §4, up to `maxFlips`).
- **+1 Quality** is added before her Quality limit, as all bonuses are.
- **+1 use** raises the item's uses at its Quality by 1.

### Support: Live Laugh Love

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Live Laugh Love | At the start of each phase, a [10] % chance that a random hiker on Mindy's tile (her too) gains +1 Morale, Appetite or Energy (random) | L2: [20] % · L3: [30] % · L4: [40] % |
| 2 | Live Laugh Love II (upgrade) | Each hiker on her tile rolls on their own | — |
| 3 | Live Laugh Love III (upgrade) | It gives +2 | L2: +3 |

- **Level 4 is 40 %** (Wyatt; his note said 25 %).
- **A plush** gains Stuffing for Appetite or Energy.
- **Not while Mindy is checked in.**
- **It shows** as a small heart over the hiker, with "Live Laugh Love: +1 Energy" in the log.

## 29. Wywee

### Trekker: Trooper

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Trooper | Wywee pays no extra costs for special lines (steep, muddy, rough) | L2: +1 Morale each time he crosses a special line (paved too) |
| 2 | Trooper II (upgrade) | At 10 or more Morale, a steep, muddy or rough line he crosses turns normal after he crosses it | L2: at 8 or more · L3: a normal line he crosses turns paved · L4: every line he crosses turns paved |
| 3 | Trooper III (upgrade) | Trooper covers the whole group on a Move All he's in: no one pays a special line's extras | L2: Trooper II works at any Morale |
| 4 | Super Trooper | Crossing a paved line doesn't use Wywee's turn (up to [3] a phase) | L2: a Move All across a paved line uses no one's turn · L3: every hiker has Super Trooper |

- **Trooper II changes the line afterwards:** the group crossing it still pays (Wyatt). The change lasts for the section. It uses the existing paving table (`PAVED` in items/scout.ts): bad lines turn normal, normal lines turn paved.
  - Level 4 turns any line straight to paved *(Claude)*.
  - The map redraws the line, with a small sparkle.
- **Trooper II costs no Morale** (Wyatt): it only needs Wywee's Morale to be high enough. Trooper III's level 2 drops that need, so it works at any Morale.
- **"Cap 3"** is per phase *(Claude)*. Super Trooper level 2's moves count toward it.
- **Paved lines already cost no Appetite,** so Super Trooper makes them free moves.
- **Level 3 gives each hiker** their own Super Trooper (levels 1 and 2), with their own cap.

### Controller: Dictator and LAH!

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Dictator (use, once a phase) | For 3 Energy, another hiker on Wywee's tile draws 2 more cards when they scavenge, or reveals 2 more when they craft, this phase | L2: 2 Energy · L3: and +1 Luck for them this phase · L4: 1 Energy |
| 2 | LAH! (use, once a phase) | For 3 Appetite, another hiker on Wywee's tile gets another turn | L2: 2 Appetite · L3: 1 Appetite |
| 3 | Dictator II (changes both) | Dictator and LAH! cost nothing | L2: they reach any hiker, on any tile |
| 4 | Dictator III (changes both) | Dictator and LAH! can each be used twice a phase | — |

- **The extra cards are for their next scavenge or craft this phase,** whichever they do *(Claude)*.
- **LAH! only matters on a hiker who has acted.** It's greyed on one who hasn't: "{Name} hasn't had their turn yet."
- **Both are free uses** (no action), like other usable steps.
- **Dictator II and III** are steps that change both uses at once. Wyatt wrote "Upgrades". Show them in the panel as one step each, with both names in the words.

## 30. Graduate Mom

### Academic: Academic Weapon

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Academic Weapon (a switch) | On: 1 Energy each phase, and she's **Inspired** that phase. Off: nothing | L2: 1 other random hiker on her tile is Inspired too · L3: every hiker on her tile · L4: every hiker |
| 2 | Academic Weapon II (upgrade) | The Inspired lasts 2 phases | L2: 1 day |
| 3 | Academic Weapon III (upgrade) | It costs no Energy, and it's always on (no switch) | — |

- **Inspired** (every XP gain doubled), not Motivated (Wyatt: "Yes I meant inspired").
- **It pays and inspires** when switched on, then at the start of each phase while it's on.
  - With Academic Weapon II, it only pays again once the last Inspired has run out (every 2 phases, then once a day) *(Claude)*. That way the upgrade saves her Energy.
- **Hikers who leave her tile** keep what they got.

### Moneymaker: Supply and Demand, Insider Trading

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Supply and Demand | Resources in demand at a ranger station (its ×2 list) pay her +1 cap each | L2: +2 caps each |
| 2 | Supply and Demand II (upgrade) | Each station has 1 more resource in demand while she's in the party | L2: 2 more |
| 3 | Insider Trading (use) | For 5 Energy, see 1 of the resources that will be in demand at the next ranger station | L2: 4 Energy · L3: 3 Energy |

- **Her own sales** *(Claude)*, through `sale.caps`, like Non-Non-Profit.
- **Supply and Demand II** raises `market.high` for that visit. The ×½ list doesn't change.
- **Insider Trading:** the next station's market is rolled when the section starts (`state.nextMarket`), and the station uses it when it opens.
  - Each use shows one more of its in-demand resources, until all are shown; then the use is greyed.
  - The known ones show on the checkpoint's tooltip ("The next station wants: Wood, Berries").
  - No other limit *(Claude)*.

### Packer: Surplus Seller, Long Distance Logistics

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Surplus Seller | When resources she gains don't fit, she gets 1 cap for each one over, up to 3 each time | L2: up to 4 · L3: up to 5 · L4: up to 6 |
| 2 | Surplus Seller II (upgrade) | 2 caps for each one over | L2: each has a [25] % chance to be 3 caps · L3: [50] % |
| 3 | Long Distance Logistics | When she drops an item, the party gets its sell price, less 1, in caps | L2: its whole sell price |

- **"Each time"** is per gain (one `gainResources` with `noRoom`) *(Claude)*.
- **"Sell price"** is what a ranger station would pay for it now (`sellPrice`), at least 0.
- **Items only:** there's no dropping resources today.

## 31. Pepper, "The Troublemaker"

### Trekker: Shifty, Hidden, Teleport

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Shifty | When no one else is on Pepper's tile, he can move to a tile connected to his. A challenge he triggers or beats alone stays on its tile. He can't check in by himself. | L2: his moves pay no extra costs for special lines |
| 2 | Shifty II (upgrade) | He can move to a tile up to 2 lines away | L2: 3 · L3: 4 |
| 3 | Hidden (a switch) | On: Pepper doesn't trigger challenges, and sits out a challenge when a Move All brings him onto one. Off: as usual | L2: off, a challenge Pepper beats is removed, even when he's alone |
| 4 | Teleport (use, once a day) | For 3 Stuffing, he moves to any tile in this biome | L2: 2 Stuffing · L3: once a phase |

- **A Shifty move is a normal move.** It uses his turn and costs Stuffing for the line's Appetite *(Claude)*.
  - The old Shifty's "once a phase it doesn't use his turn" is gone (Wyatt agreed).
- **Shifty II's longer move:**
  - It costs what one move would: the first line's cost *(Claude)*.
  - The tiles on the way aren't visited, so nothing there triggers.
- **Hidden's on and off are swapped from Wyatt's first words,** so **On** means hidden and the switch says what it does (Wyatt: "Fair").
  - Level 2 overrides Shifty's "stays on its tile".
- **Teleport:**
  - It's a free use (no turn) *(Claude)*.
  - It works whoever is on his tile.
  - Arriving triggers the tile as a move would, unless Hidden is on.
  - It can't land on the checkpoint (27).

### Hardy: Troublemaker, Always Awake

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Troublemaker | Alone, Pepper is 50 % less likely to have a night event, but hikers on tiles connected to his are 10 % more likely | L2: alone, night events can't happen to him |
| 2 | Troublemaker II (upgrade) | Everyone on Pepper's tile is 25 % less likely to have a night event, even when he isn't alone | L2: 50 % · L3: 75 % |
| 3 | Always Awake | Pepper gets another turn at Night | L2: +2 Luck at Night |
| 4 | Always Awake II (upgrade) | Every hiker on Pepper's tile gets another turn at Night | — |

- **The percentages multiply** each hiker's chance (`nightEvents.chance`): ×0.5, ×1.1, then ×0.75, ×0.5 or ×0.25 *(Claude: multiplied, not points)*.
  - Two Troublemakers next to each other multiply too.
- **"Another turn at Night"** comes once a night, after a hiker's first turn there (like Facetome). Always Awake II gives it to each hiker who acts while on his tile.

## 32. Goldie, "The Golden"

### Support: Golden Child, Golden Hand

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Golden Child | +1 Luck for every hiker on Goldie's tile (Goldie too) | L2: +2 while Goldie has 10 or more Morale · L3: at 8 or more |
| 2 | Golden Hand | Goldie's crafts reveal 1 more card | L2: and Goldie's scavenges draw 1 more card · L3: Goldie's crafts reveal 2 more |
| 3 | Golden Child II (upgrade) | Items crafted on Goldie's tile get +1 Quality | L2: +2 Quality |
| 4 | Golden Hand II (upgrade) | Every hiker on Goldie's tile has Golden Hand | L2: and hikers on tiles connected to Goldie's · L3: every hiker, everywhere |

- **Golden Child II** counts anyone crafting on Goldie's tile, Goldie too. The Quality comes before Quality limits.
- **Golden Hand II** shares Goldie's current Golden Hand level.

### Crafter: Golden Crafter, Super Golden Crafter

| Tier | Step | Does | Levels |
|---|---|---|---|
| 1 | Golden Crafter | Goldie crafts one random type at Tier II, at Quality 2 or less | L2, L3, L4: another type each (the levels cost [1], [2] and [3] points) |
| 2 | Golden Crafter II (upgrade) | Goldie's Tier II items can be Quality 3 | L2: any Quality |
| 3 | Super Golden Crafter | Goldie crafts one random type at Tier III, at Quality 2 or less | L2, L3, L4: another type each ([1], [2], [3] points) |
| 4 | Super Golden Crafter II (upgrade) | Goldie's Tier III items can be Quality 3 | L2: any Quality |

- **The types are Tools, Clothes, Food and Shelter** (not Trinkets).
  - Each level rolls one Goldie doesn't already craft at that tier or higher. The roll happens when the level is bought, and a pop-up says what Goldie got: "Golden Crafter: Goldie crafts **Food** at Tier II!"
  - The step's words in the panel list the types Goldie has.
  - Wyatt: "picks between Tools, Clothing, Food, and Shelter, and teaches Goldie the tier 2 recipe for that group". That's Goldie's crafting tier for the type (`craftTier` hook): a general recipe can then be any tier up to II.
- **Level costs:** Wyatt: "After first upgrade, each further upgrade costs an additional skillpoint." So level 2 costs the usual 1, level 3 costs 2 and level 4 costs 3, set on the levels (`StepLevel.cost`).
  - Super Golden Crafter's levels cost the same *(Claude)*.
- **The Quality limits** use `craftQualityLimit`, like Gdog's Chef Path: Quality 2 or less for Goldie's Tier II items of those types, then 3, then none.
- **Super Golden Crafter II** is the Tier 4 his notes wrote as a second "Tier 3", and it raises the Quality of Goldie's Tier III items (Wyatt: "that should be tier 4 and it should be increasing the quality of tier 3 items").

## 33. Hikers: numbers, tests and decisions

### Numbers (`BALANCE.trails`, `TODO(wyatt)` on every bracket)

```ts
mindy: {
  bestFriend: { appetiteOff: 1, energy: 1, broughtEnergy: 1, maxBrought: [1, 2, 3] },
  medical: { weight: [3, 6], quality: 1, flips: 2, uses: 1 },
  liveLaughLove: { chance: [0.1, 0.2, 0.3, 0.4], amount: [1, 2, 3] },
},
wywee: {
  trooper: { morale: 1 },
  trooperII: { atMorale: [10, 8] },
  superTrooper: { perPhase: 3 },
  dictator: { energy: [3, 2, 2, 1], cards: 2, flips: 2, luck: 1, uses: [1, 2] },
  lah: { appetite: [3, 2, 1], uses: [1, 2] },
},
graduateMom: {
  academicWeapon: { energy: 1, lasts: [{ n: 1, unit: 'phases' }, { n: 2, unit: 'phases' }, { n: 1, unit: 'days' }] },
  supplyAndDemand: { caps: [1, 2], moreInDemand: [1, 2] },
  insiderTrading: { energy: [5, 4, 3] },
  surplusSeller: { max: [3, 4, 5, 6], caps: [1, 2], threeChance: [0, 0.25, 0.5], three: 3 },
  logistics: { less: [1, 0] },
},
pepper: {
  shifty: { range: [1, 2, 3, 4] },
  troublemaker: { alone: 0.5, nextTo: 1.1, tile: [0.75, 0.5, 0.25] },
  alwaysAwake: { luck: 2 },
  teleport: { stuffing: [3, 2, 2], per: ['day', 'day', 'phase'] },
},
goldie: {
  goldenChild: { luck: [1, 2, 2], atMorale: [0, 10, 8], quality: [1, 2] },
  goldenHand: { flips: [1, 1, 2], cards: [0, 1, 1] },
  crafter: { levelCost: [1, 2, 3], qualityLimit: [2, 3, 5] },
},
```

### Tests (`hikersDec7.test.ts`, and `plush.test.ts` changed)

- **Plush (27):**
  - A plush can't be the mover of a Move All.
  - Being brought uses its action, and costs the mover nothing extra.
  - A plush that has acted can't be brought (and can with Tank Butt).
  - Pepper's Shifty move and Teleport can't end on the checkpoint.
  - A Move All that brings him there checks him in.
  - The two old tests change to match: "keeps their action" and "can lead the group".
- **Mindy:**
  - A Move All with 1 other costs 1 less Appetite, and with 2 others the usual. Best Friend III changes that to 2, then 3.
  - Level 3 costs no Appetite but still pays a steep line's Energy.
  - Best Friend II keeps the other hiker's action; level 3 gives Mindy another turn and refuses her next Move.
  - First Aid's recipes make the items at their own tier from a Tier I crafter.
  - Seen Some Things weights medical tools in a seeded deal; level 4 gives 5 flips.
  - Field Medic adds a use.
  - Live Laugh Love: a seeded roll gives +1 of a stat to one hiker. II rolls each hiker; III gives +2.
- **Wywee:**
  - Trooper: no extras for his own crossings, and +1 Morale on a paved line.
  - Trooper II turns a steep line normal after a group crosses (the group paid), costs no Morale, and does nothing below the Morale threshold, until Trooper III's level 2.
  - Trooper III: a group pays no extras.
  - Super Trooper: 3 paved moves keep his turn and the 4th doesn't; level 3 for another hiker.
  - Dictator: the target's scavenge shows 5 cards; its cost by level; once a phase, then twice with Dictator III.
  - LAH! refunds a turn and is refused on a hiker who hasn't acted.
  - Dictator II reaches another tile.
- **Graduate Mom:**
  - Academic Weapon on: pays 1 Energy and she's Inspired. Level 3 inspires her tile; with II it pays every 2 phases; III is free.
  - Supply and Demand: +1 cap on an in-demand resource, nothing on others. II makes the market's high list 5 long.
  - Insider Trading reveals from `nextMarket`, and the station opens with that market.
  - Surplus Seller: 5 resources that don't fit pay 3 caps at level 1, and 2 each with II.
  - Logistics: dropping a Quality 3 tool pays its sell price less 1.
- **Pepper:**
  - Shifty only when alone; a challenge he beats alone stays; level 2 ignores a muddy line's Appetite.
  - Shifty II reaches 2 lines away without visiting the middle tile.
  - Hidden on: a Move All onto a challenge leaves him out of it. Level 2 off: a challenge he beats alone is removed.
  - Teleport: once a day, its Stuffing; level 3 once a phase.
  - Troublemaker: his night chance alone ×0.5, a neighbour's ×1.1; level 2 none for him alone. II: ×0.75 for his tile.
  - Always Awake gives one more Night turn; II gives one to a tile-mate.
- **Goldie:**
  - Golden Child: +1 Luck on Goldie's tile, +2 at 10 Morale with level 2.
  - Golden Hand: a craft deal flips 4. II level 1 gives it to a tile-mate.
  - Golden Child II: +1 Quality on a tile-mate's craft.
  - Golden Crafter: buying it gives one type at Tier II; a Tier II craft of it caps at Quality 2. Levels cost 1, 2 and 3. Rolls never repeat a type. II raises the cap.
  - Super Golden Crafter the same at Tier III.
- **The roster:** the five are playable, in the packs' pool, and have the right key costs (Pepper and Goldie 4) and classes. The pool counts in 13.3 hold.

### Decisions

**Wyatt's answers (Dec 7, 22:47):**
- The classes stand, except Goldie: **Support and Crafter**.
- Graduate Mom's morale type is **Homebody**.
- Live Laugh Love's last level is 40 %.
- Trooper II costs no Morale; Trooper III's level 2 lets it work at any Morale.
- Academic Weapon gives Inspired.
- Hidden: On means hidden.
- Goldie's last step is Tier 4 and raises his Tier III items' Quality.
- Pepper's Shifty move uses his turn, and a longer one costs one line.
- Mindy's "rough trail costs" are every special line's extras.
- Goldie is "he".

**Still Claude's calls** (Wyatt had no more questions):
1. Mindy and Wywee's morale types: Ambivert and Energetic.
2. Step names: First Aid and Field Medic (Mindy); Dictator II and III.
3. Mindy: Best Friend only when she's the mover; Crutches count as a medical tool; her recipes can't be taught.
4. Wywee: the paved cap of 3 is per phase; Dictator's bonus is for the target's next scavenge or craft; Trooper III covers any Move All he's in.
5. Graduate Mom: Academic Weapon with II pays again only when the last Inspired runs out; Supply and Demand counts her own sales; Insider Trading needs the next market rolled ahead; Surplus Seller's cap is per gain; Logistics is for items only.
6. Pepper: Teleport is a free use; night chances multiply.
7. Goldie: rolls skip types he already has; Super Golden Crafter's levels cost like Golden Crafter's.
8. The plush rule replaces "can lead the group with Stuffing to spare" and "keeps their action".
