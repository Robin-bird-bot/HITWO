# Update, December 7, part 3: fixes after playing Medium, caps and the Shop

Start from `main` (all of spec 54 is merged).
- The spec is `55-medium-fixes-caps-and-the-shop.md`.
- The words are `55-game-text.md` (a copy of the Game Text doc's **New: Dec 7, Shop** tab).
- The prices and earnings are also in the Design doc's **Shop and caps** tab.

**Not in this update:**
- The cosmetic ideas in 55 §20.
- **Challenge runs.**
- **The tutorial's polish** (on hold).

**Part A, fixes from Medium:**
- The Oregon Coast's surf follows the coast and stays on the water, with wavelets out at sea.
- Abandoned Ranger Station:
  - one screen at Tiers I–III, with spare keys;
  - hiding is always safe;
  - two or three areas at Tiers IV–V.
- Injury diamonds are solid red with a black ✕.
- Pack counts on the party frames while dragging.
- Caps P is 25 on Medium; crafting P is about 4–5 a biome.
- The graph:
  - bolder, straight point-to-point lines;
  - hiker checkboxes;
  - one tab solid.
- A Mario Party–style results table with light brown heads, and turn by turn on a click.
- Rock Climb's poster on tiles.

**Part B, caps and the Shop:**
- Golden caps from every hike (level × grade: Medium A pays one golden key, P about 2⅓ packs); prismatic caps from Black Diamond.
- The **Trading Post:** its own screen (like the Minigame Gallery) with a new purple-and-red background shader and its own music place. Its tabs:
  - **Packs & Keys:** a vending machine of foil hiker packs (each draws 3 and you choose 1), a Booster Set (2 random packs), a Booster Box (3) and the two keys. Key costs go by rarity (Common 1 to Legendary 4). The machine is a magical purple-and-red swirl like the background, with thinner rows that scroll if there are ever too many.
  - **Card Art:** Wyatt's golden and prismatic card designs.
  - **Cosmetics:**
    - hats (his three pictures, fitted per portrait, with a debug Hat Fitter);
    - flags (at the summit, and planted on beaten challenges with a switch);
    - crafting table skins;
    - token rings, device colors and pass covers.
- Three more packs from Wyatt: the Mega Pack (draw 5, choose 1), the Mini Pack (draw 2, keep both) and the Lucky Pack (no duplicates, and rarer cards likelier).
- Opening a pack: rip the top seal (the tear's sound right as it tears); Wyatt's suspense choir swells while big rays build in the pack's color and turn to the best card's; on its climax the cards fly up, glowing by rarity (none for Common); choose 1. Repeats count to 3, paying more each time, then leave the packs.
- Wyatt painted the pack art with the pack art kit (all of it is in: the eight Random and special packs, the three choice packs with gold foil, and the Booster Set; the Booster Box is a pixel-art picture), and places the hats on the hat sheet (both kits are in `art/`).

**Part C, five new hikers** (Wyatt's trees):
- **Mindy:** Best Friend, First Aid and Live Laugh Love.
- **Wywee:** Trooper and Dictator.
- **Graduate Mom:** Academic Weapon, Supply and Demand, and Surplus Seller.
- **Pepper**, Legendary: Shifty and Troublemaker.
- **Goldie**, Legendary: Golden Child and Golden Crafter.
- **The plush rule:** a plush can't lead the group or check in alone, and being carried uses its turn.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `55-medium-fixes-caps-and-the-shop.md` | `docs/design/` | The spec |
| `55-game-text.md` | `docs/design/` | The words |
| `UPDATE-2026-12-07-shop.md` | `docs/` | This file |
| `art/shaders/shop-bg.frag` | `src/shaders/` | The Trading Post's background (55 §10.2) |
| `art/sfx/*.ogg`, `*.mp3` | `public/assets/audio/sfx/`, with manifest entries | Opening a pack (55 §14.1), all Wyatt's, cut and leveled: rips (4), crinkles (5), the sparkle, and the suspense choir cut four ways (one per rarity, each ending on its climax) |
| `art/shop/machine/cabinet-swirl.png`, `marquee-swirl.png` | `public/assets/shop/machine/` | The vending machine's static purple-and-red swirl (55 §11.1) |
| `art/shop/packs/*.png` | `public/assets/shop/packs/` | The ten foil pouches (560 × 900), the grey `base.png`, and the `shade.png` / `spec.png` overlays (55 §11.4) |
| `art/hats/crown.png`, `pirate-hat.png`, `sunglasses.png` | `public/assets/hats/` | Wyatt's hats, trimmed to their edges |
| `art/hats/hat-anchors.json` | merge into `public/assets/portraits/portraits.json` as each portrait's `hat` | Claude's first-pass anchors for all 32 non-variant portraits (55 §17.2), until Wyatt's sheet comes back |
| `art/shop/packs/art/*.png` | `public/assets/shop/packs/art/` | Wyatt's pack art, finished: Random Hiker, Random Class, Random Difficulty, Random Family, Variant, Mega, Mini and Lucky; the three choice packs (Choice Class, Choice Family, Choice Difficulty) with gold seals, words and icons; the Booster Set on the rainbow sky; and the pixel-art Booster Box (55 §11.5). Every pack has its art now. |
| `art/shop/pack-icons/` | `docs/art/pack-icons/` | The pack icons on the 8 px grid, transparent, in their spot on a 1120 × 1800 pack (and the four new ones smooth) |
| `art/shop/pack-art-kit/` | `docs/art/pack-art-kit/`, and `pack-mask.png` + `pack-overlay.png` to `public/assets/shop/packs/` | The kit Wyatt paints pack art with (now with the rainbow night scene's layers, for the Booster Set), and the two files the game draws it with (55 §11.5) |
| `art/hats/hat-sheet-kit/` | `docs/art/hat-sheet-kit/` | The sheet Wyatt places hats on, and its markers (55 §17.3) |
| `mockups/*.png` | `docs/mockups/dec7c/` | Part A's fixes, the tables, the Trading Post (machine, picking a family, the confirm), every pack, opening one, the card designs, Card Art, hats (where they show, the Hat Fitter, and two try-on sheets of every portrait), flags and table skins |
| `mockups/tools/*` | `docs/mockups/dec7c/tools/` | How they were made. `zzMock.tsx` is a throwaway route, not for `src/`; its pack fronts, emblems, booster box, key cards, machine, foil card CSS, hat layer, pixel flags and bench skins are a fair start. `pack-opening-preview.html` is the opening animation Wyatt played (55 §14.1); `shop_sfx_cut.py` and `shop_choir_cut.py` cut his sounds. `vending-v2.html` is the new machine (`shop-packs-v2.png`), and `machine_swirl.py` makes its swirl. `choice_packs.py` makes the choice packs from Wyatt's titles, `booster_set.py` and `pack-band-set.html` finish his Booster Set, and `booster_box.py` draws the Booster Box. `pix.py` and `newicons.py` pixelate and draw the pack icons; `pack-band.html` draws the band; `nights.py` and `rounded.py` the night scenes; `pouch.py` makes the foil pouches (`pouch2.py` at 2×); `packkit.py` the pack art kit; `hatkit.py` the hat sheet kit and reads Wyatt's sheet back (`python3 hatkit.py read <sheet.png> <out.json>`); `wear.py` the try-on sheets; `summit_flag.py` and `map_flags.py` the flag pictures. |

**CLAUDE.md's table, add:**

`| docs/design/55-medium-fixes-caps-and-the-shop.md | Dec 7, part 3: fixes after Medium (coast waves along the coast, Abandoned Ranger Station on one screen with spare keys and safe hiding, injury ✕ markers, pack counts while dragging, caps and crafting targets, the graph's lines, the results table and turn by turn, Rock Climb's poster), golden and prismatic caps, and the Trading Post: its own screen and background, a vending machine in a purple-and-red swirl (hiker packs and keys, key costs by rarity, the Lucky Pack leaning rarer), opening packs to Wyatt's suspense choir with rarity glows, golden and prismatic card art, hats with a Hat Fitter, flags, table skins, token rings, device colors and pass covers (mock-ups in docs/mockups/dec7c/); Part C: Skill Trails for Mindy, Wywee, Graduate Mom, Pepper and Goldie (Pepper and Goldie Legendary), and the plush rule. |`

## Branches

Each is a PR of its own, in this order:

1. `coast-waves`
2. `abandoned-station-rooms`
3. `frames-and-drag-counts`
4. `score-targets`
5. `graph-lines-and-table`
6. `rock-climb-poster`
7. `caps-earning`
8. `trading-post-screen` (the mode, transition, background, layout, wallet, music)
9. `vending-machine-and-keys`
10. `hiker-packs` (the ten packs, the rules, opening)
11. `card-art`
12. `hats` (anchors, the Hat Fitter, the hat layer everywhere, the HATS category)
13. `flags-and-table-skins`
14. `rings-devices-covers`
15. `plush-rule-pepper-goldie` (55 §27, §31, §32: the plush rule first, then their trees)
16. `mindy-wywee-graduate-mom` (55 §28 to §30)

Branches 15 and 16 lift WIP for the five, so the packs' pool grows to 23 (55 §13.3). If `hiker-packs` isn't merged yet, they still go in; the pool just has them when it lands.

After each PR: `npm test`, `npx tsc -b`, `npm run lint`.

Every price, payout and odd goes in `balance.ts` with `TODO(wyatt)`.

Raise the pass's version with a migration (55 §21):
- keys at 0;
- art, cosmetics, style and unopened packs empty, with `plantFlags` on;
- `bestTier` from Past Hikes where it can be;
- caps kept.

The welcome gift only goes to new passes.

## Screenshots for Wyatt

- **The coast:** on the Oregon Coast at full weather, beside `coast-waves.png`.
- **Abandoned Ranger Station:**
  - Tier I with its spare keys;
  - Tier V's area strip and a door;
  - a bear sniffing at a barrel and giving up.
- **The frames:** the ✕ diamonds, and the counts while dragging wood onto a full hiker.
- **A Medium summit board:** with the new caps and crafting targets, and the golden caps strip.
- **The graph:** two tabs on straight lines, one hiker unticked, then one tab alone (solid).
- **The tables:** the results table with crowns (brown heads), and turn by turn for one hiker's caps.
- **Rock Climb:** the card on a tile, with its poster.
- **The Trading Post:**
  - the transition in from the menu;
  - the background on purple and on red;
  - each tab.
- **The machine, more:**
  - a Booster Box picked;
  - the Choice Family pack's picker;
  - the confirm;
  - a pack in the tray;
  - a NEED MORE button.
- **Hiker Select:** unlocking Boss & Gracie with 3 golden keys.
- **Opening a Booster Box:**
  - its three packs;
  - ripping one;
  - the floating backs;
  - a flip;
  - a repeat at 2 of 3, and a last repeat;
  - choosing one, and back to the box.
- **Opening a Random Family:** the type banner.
- **Opening a Mega Pack** with a Legendary: the rays orange, turning gold as the choir swells; the flash on its climax; the five floating backs, Common ones with no glow; Goldie turned over.
- **The machine:** beside `shop-packs-v2.png`, with the Lucky Pack picked (its odds on the screen).
- **The five hikers:**
  - each one's Skill Trails;
  - Pepper's Shifty move alone, and Teleport;
  - Goldie's Golden Crafter pop-up;
  - Wywee's Trooper II turning a steep line normal;
  - a Move All refused with Pepper as its mover.
- **Card art:** a golden and a prismatic card in Hiker Select, beside `cards.png`.
- **Hats:**
  - Pearl in the Pirate Hat on her card, party frame and map token;
  - the Hat Fitter;
  - a grid of every portrait in the Crown.
- **Flags:** the Jolly Roger at the summit, and on three beaten tiles.
- **Table skins:** Futuristic on the craft tab and at a station's Workbench.
- **Cosmetics:**
  - a token ring on the map;
  - the Safety Orange device in a minigame;
  - a pass cover on Who's Hiking?.
