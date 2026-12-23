# Assets

Wyatt made all of the art. Wyatt keeps the full-resolution masters (the original MomGame card images and his export zips), so ask him for a bigger version if something looks soft.

| Folder | Contents | Notes |
| --- | --- | --- |
| `fonts/` | Edit Undo, Edit Undo Dot, Edit Undo Line (Brian Kent), Game Quotes (Typia Nesia) | See "Licensing" below |
| `resources/` | all 16: clay, fish, fur, grass, meat, metal, moss, mushroom, oil, seaweed, shell, stone, wood, bones, flint, salt | Transparent PNGs. mushroom is only 128px |
| `nodes/` | forest, river, wildlife, mountain; fire, frozen, flooded | Hex node badges for tiles and card backs. Fire, Frozen and Flooded (750×750) are the weather node states (Phase 6). The game uses copies cropped to the hex (104×120) in `public/assets/nodes/<state>.png` on tiles, and 128 px squares (`<state>-square.png`) on the weather change screen |
| `scavenge/backdrops/` | forest, river, wildlife, mountain, any-node, caps (brown redwoods), items (rainbow mountain lake) | **Blank** 750×750 card backgrounds with no rays. The game layers rays and icons on top |
| `scavenge/rays/` | forest, river, wildlife, mountain, caps, any-node-cream, items-white | Full-opacity sunburst rays, one color per backdrop. See "Scavenge card layers" below |
| `scavenge/backs/` | caps-back-icon, item-back-icon | Transparent hex icons laid over the caps and items backdrops to make those card backs. Node backs use `nodes/` |
| `scavenge/examples/` | wood, wood-and-moss, wild-forest, choice-forest, wild-any-node | Finished faces Wyatt made, for reference only |
| `textures/pixel-halftone.png` | Pixel halftone pattern (black on transparent, 750×1500) | Card backs at about 55%, large backgrounds at about 10% |
| `backgrounds/` | 15 layers, 3200×2000 WebP, numbered as Wyatt's originals | See "Backdrop layers" below |
| `sky/` | sun (soft glow), moon | 1500×1500 transparent PNGs |
| `icons/acorn-caps.png` | Acorn caps icon | Stand-in drawn in code to match the resource style. Wyatt may repaint it |
| `item-cards/` | `gradients/`, `type-icons/`, `rays/` (one per type), `front-background.png`, `palette-reference.png` | Layers the game builds item cards from. See "Item card layers" below |
| `item-card-front-background.png` | The card front background (Nov 7), cropped to square corners (1422×1982) | Round it in CSS to match the card: `border-radius` 7.5% of the card's width, `overflow: hidden`. Supersedes `item-cards/front-background.png` for the card front. The game loads a 717×1000 JPEG copy, `public/assets/item-cards/front.jpg` |
| `items/` | 141 item images, one per item, named after it (`fishing-rod.png`, `din-tai-fung.png`…) | Trimmed and evened out on a 1024×1024 transparent square. The game loads 384 px copies from `public/assets/items/<art>.png`, via `ASSETS.itemArt(art)` |
| `items/presents/` (holiday hikers) | The Present's wrappings, one a color since Dec 22 (`85-holiday-hikers-skill-trails.md`, section 2): `present-1-candy-cane` (Red), `-2-holly` (Green), `-3-lilac` (Purple), `present-yellow` and `present-black`. `-4-midnight` and `-5-berry` aren't used now | Wyatt's files were on the 1500×2100 item-card canvas; trimmed and evened out on a 1024×1024 square like the other items. The game loads 384 px copies from `public/assets/items/presents/`, picked by the Present's color. The top 41% is the lid and bow (the opening animation lifts it off) |
| `items/advent-chocolate/` (Lelf) | The Advent Chocolate's 6 wrappers (`85-holiday-hikers-skill-trails.md`, section 4.4): `advent-chocolate-blue`, `-brown`, `-green`, `-orange`, `-purple` and `-red`, from Wyatt's 750 × 1050 art, fitted on 384 × 384 in `public/assets/items/advent-chocolate/` | One at random on each chocolate, for looks only. Its item card shows them in full color |
| `item-cards/samples/` | bandages, hatchet, jerky, net, rain jacket, shovel, trail mix, trail shoes | Old flat card art from the card game, for reference only |
| `portraits/` | placeholder, placeholder-character-card | The old stand-ins. Since Phase 10b the real portraits are in `public/assets/portraits/` (see below) |
| `shopkeepers/` | The 8 ranger station shopkeepers (Nov 13): fancy-finn, chef-bear-ellie, sleepy-wink, serious-businessman (+ `-arm`), rocco-raccoon, doctor-sckhunk, bear-e-i, bearnes-and-nobles; `lineup.png` is a reference only | 465×800 transparent PNGs, all at one scale and anchored at the bottom, so they stand behind the counter as they are (don't trim or rescale them). `serious-businessman-arm.png` is a second layer that goes in front of the counter. The game loads copies from `public/assets/shopkeepers/` (not the lineup). See `design/06-ranger-stations.md` |
| `art/` | challenge-bear, challenge-fallen-tree | Early challenge pop-up art (superseded by `challenges/`) |
| `challenges/` | One 1920×1080 JPEG per challenge and Trial (96), named after it (`flies.jpg`, `the-grim-sleeper.jpg`…) | Challenge and Trial pop-up art at 16:9. The game loads shrunk copies (960×540 JPEG) from `public/assets/challenges/<id>.jpg`, via `cardArt(card)` |
| `opportunities/` | One 1920×1080 JPEG per opportunity (17): `snake-slots.jpg`, `citro-tub.jpg`… | Opportunity pop-up art. Shrunk copies (960×540) in `public/assets/opportunities/`, via `cardArt(card)` |
| `wonders/` | One 1920×1080 JPEG per Wonder (7): `crater-lake.jpg`, `multnomah-falls.jpg`… | The Wonder pop-up's full-width banner. Shrunk copies (1600×900) in `public/assets/wonders/`, via `wonderArt(id)` |
| `night-events/` | One 1920×1080 JPEG per night event creature (15): `raccoons.jpg`, `cultists.jpg`… | The night event window's banner. Shrunk copies (960×540) in `public/assets/night-events/<id>.jpg`, via `ASSETS.nightEvent(id)` |
| `public/assets/traits/` (Phase 10b) | 160 trait icons, white on transparent, cut with almost no margin | Named by the trait's **name** in lowercase with dashes (`dog-mom.png`). Shared ones: `puller`, `glutton`, `node-finder`, `node-hound`, `node-thumb`, `location`, `action`, `conservationist`; `thrill-seeker` and `thrill-seeker-morale`; `tag-team`. Drawn through a CSS mask in the type's ring color, filling and clipped to the badge. Garbage Gut's is out of the game since Dec 21 (spec 79), kept in `assets/icons/traits/garbage-gut.png` |
| `public/assets/portraits/` (Phase 10b; holiday hikers; Ben and Mindy on Dec 6) | 43 portraits (750 × 620, already framed for the card's portrait window) and `portraits.json` | Draw each at the full window from the top-left, never cropped one by one. `portraits.json` gives each one's `faceY` (0 top, 1 bottom) for wherever only part shows. Humans share one head size and pets another; Gdog and Leah are short on purpose. Follower Finn's and Ellie the Devourer's are gone since Dec 21 (spec 79). The holiday update added the other variants (Agility Finn, Nosework Ellie, Prepared Wink, Graduate Mom, Showqueen Gdog) and the 4 holiday hikers (Grammy Clause, Lelf, Grinch, Redolf). Costume art fits the whole costume, so it isn't on the others' head scale, on purpose: never rescale it |
| `public/assets/portraits/list/` and `public/assets/cards/list/` (Dec 13, `66-hiker-select-light.md`, section 4) | Small copies of the card art: the 45 portraits, and the three scenes and four watercolors | Hiker Select's list and chosen cards, and any card drawn that small, use these; the lifted card and anything bigger use the originals. Made from the originals: portraits 400 px wide, WebP quality 86; the scenes and watercolors 800 px wide (800 × 500), WebP quality 84; transparency kept in both (a test checks it). New portraits' copies come with the package that adds them; until then the card falls back to the full file |
| `public/assets/cards/` (Phase 10b) | `forest.png` and `pixel-pattern.png` (the portrait background, 1600 × 930 since the holiday update, so they stay sharp), and `family/` (human, dog, cat, plush, duo and the variant star) | The family icons are white on transparent, drawn in `#1A1A1A` through a mask |
| `public/assets/map/` (Phase 10.5) | `stamps/` (12 placeholder stamps: conifer, leafy-tree, autumn-tree, bush, rock, peak, cabin, fire-lookout, bridge, tent, deer, waterfall), `palettes.json` (the land colors and land rules for meadow, boreal and alpine; the old rainforest entry is unused since Phase 12d) and `oregon-names.json` (place names). **Phase 12d:** `stamps/boreal/` (spruce, birch, aspen, blueberry bush, granite boulder, moose: 6) and `stamps/alpine/` (subalpine fir, two krummholz, heather, snow-capped boulder, snowy peak, mountain goat: 7), placeholders in the same flat style; a biome without its own stamp uses the Meadow's | The illustrated map. Stamps are side-on with the base at the bottom center; Wyatt's painted ones will replace them with the same names, and a missing one is skipped. The mockups are in `docs/mockups/illustrated-map/` |
| `src/shaders/hiker-select-bg.frag` (Phase 10b) | The selection screen's animated background, a WebGL2 fragment shader | Colors from the family update: `#0C1411`, `#1D3129`, `#476055`, `#E9B44C`; without WebGL2, plain `#0C1411` |

**Game copies.** The game loads smaller copies from `public/assets/`. The scavenge backdrops are 400 px JPEGs (they have no transparency), and the rays and back icons are 400 px PNGs. The item card type icons and rays are 300×420 PNGs. The masters in `/assets` stay full size.

## Scavenge card layers

From back to front:

1. **Blank backdrop** for the card's node (or caps, items, any-node).
2. **Rays**, in the matching color, rotating slowly:
   - Draw the rays at about 145% of the card size, centered, so the corners stay covered while it turns.
   - Opacity:

| Backdrop | Rays file | Opacity |
| --- | --- | --- |
| forest | forest | ~35% |
| river | river | ~35% |
| wildlife | wildlife | ~35% |
| mountain | mountain | ~35% |
| caps | caps | ~32% |
| any-node | any-node-cream | ~22% |
| items | items-white | ~22% |

3. **Content:**
   - the resource icon(s) and ×2/×3 badge;
   - or the Game Quotes `?` / `!` glyph;
   - or the caps icon;
   - or an item card back.
4. **Card backs only:** the hex icon, plus the pixel texture at about 55%.

## Item card layers

All item cards are 5:7 (Wyatt's files are 1500×2100). The game builds every card from these layers, so new items only need an icon. See the "Item cards" board (`ItemCards.dc.html` / `ItemCard.dc.html`).

**Back**, from back to front:
1. The type's gradient, animated: a CSS `linear-gradient(155deg, …)` of the type's colors, with `background-size` about 260% and a slow position shift (about 9 s, alternating). `gradients/<type>.png` is the reference for how it should look.
2. `rays/<type>.png` at about 28%, drawn at 150% of the card height, centered, rotating slowly.
3. The pixel texture at about 18%.
4. `type-icons/<type>.png`, a white icon already positioned on a full-size canvas.

**Front**, from back to front:
1. The same animated gradient.
2. `front-background.png`: the brown card with the cloud. Its transparent margin (about 2.4% at the sides and 2.7% at the top and bottom) lets the gradient show through as the border.
3. The type's rays, masked to the cloud area at about 40%, rotating slowly.
4. The item's art from `items/` (141 of them). The Pumpkin Pie, Energy Drink and Ring have none yet, so they show their type icon.
5. Text below the cloud, in the game fonts:
   - name (Edit Undo) and tier;
   - type and slot;
   - effect (DM Sans), with Quality-scaled values marked (X);
   - Quality pips (tools, food and clothes only) and uses or days.

**Type colors** (sampled from Wyatt's palette page; dark to light):

| Type | Colors |
| --- | --- |
| Tool | `#ed642b` `#f08c35` `#f0ab35` `#ecf035` |
| Clothes | `#5e3023` `#895637` `#c18553` `#e6b389` |
| Food | `#3a7752` `#45a86c` `#c7da7b` `#dced9a` |
| Shelter | `#83c4ed` `#545c8e` |
| Trinket | `#e2a9f1` `#d675ef` `#9a3f64` `#cd1f66` |

The palette page's labels for the second clothes swatch, the second food swatch and the fourth food swatch were copied from other rows. The values above are the swatches' real colors.

## Backdrop layers

The sky is a CSS gradient that changes with the phase (see "UI patterns" in the build plan), so no cloud layers are used. `sky/sun.png` and `sky/moon.png` sit on the sky, and stars are Edit Undo `*` characters. Stack the land layers back to front:

| Biome | Land layers |
| --- | --- |
| Meadow | 241 mountains-blue → 240 ridge-green-with-trees → 247 grass-hills-foreground |
| Boreal Forest | 242 hills-teal → 239 forest-misty → 247 grass-hills-foreground |
| Alpine | 241 mountains-blue → 250 snowy-pines-watercolor |
| Ranger station window wall (Phase 9) | 241 mountains-blue → 271 pine-row-navy → 266 pine-forest-dense → 265 pine-row-bright, darkened to about 42–60% brightness behind wooden window frames |

**Using the backdrop in the game**
- Behind the map, add a light cream wash (about 25–35%) by day so tiles and lines stay readable. At night, use almost none.
- The cloud and sky layers (243, 244, 245, 248, 249) and 246, 251, 252 and 253 are spare. The watercolor ones could suit the title, station or end screens.
- **Layers 260–271** (originals 6400×4000; here 3200×2000) give the biomes more variety:
  - snow and ice peaks: 260, 261, 263;
  - purple and gold peaks with a meadow: 262;
  - green forests and pine rows: 264, 265, 266;
  - a bushes frame: 267;
  - snow drifts and snowy pines: 268, 269;
  - navy pine rows: 270, 271.
- The ranger station uses 265, 266 and 271 (game copies in `public/assets/backgrounds/`). Ask Wyatt which others to use. For example, Alpine could be 263 → 261 → 269 → 268, and the Boreal Forest could add 266 or 264.

## Minigames (Phase 10.8)

- **Bearrels in the GPS greens** (removed Nov 26 with the game; it was in `public/assets/minigames/bearrels/` and `assets/minigames/bearrels/`): Detailed pixel (1 px per scene unit) and Drawn 2D (4 px per unit) versions of the same 320 × 240 scene: the background, the foreground grass, the log, the bear (hidden, aiming middle, aiming to the side), barrels and shadows in three sizes, the crosshair, the muzzle flash, and each hiker from behind at three sizes (100, 80, 62). `layout.json` (in `bearrels/`) has every position for both, plus the ten LCD greens. The `_reference-*.png` frames show the expected result; they're kept in `assets/` only and never loaded.
- **Puzzle minigames, placeholder art** (`public/assets/minigames/`, originals in `assets/minigames/`; Phase 10.8 step 2), all in the LCD greens: `traildle/` (the wooden sign and its arrows), `find-object/snacks/` (12 trail snacks at 16 × 16; `_snacks-sheet-8x.png` is a reference sheet, kept in `assets/` only), `remember-path/` (the ranger facing down, up and sideways, and footprints) and `forest-tiles/` (hidden, trees, trail, lit and trailhead tiles, shared by Remember the Path and Find the Path). Real art comes later.
- **Dodge, placeholder art** (`public/assets/minigames/dodge/`, originals in `assets/minigames/dodge/`; Phase 10.8 step 3), in the LCD greens: the party sprite (`person.png`, its white pixels tinted in the active hiker's color), two bee frames, the bear's head and the sword. Added in step 3b: the bobcat's and squirrel's heads, a claw mark, the jaw, a honey drop, three acorn stages and their crumbs, the acorn bomb (plain and lit), shrapnel, a running squirrel, a pinecone and a moose. Added in step 3c: a nut for Wall scurry, and the Woods Monster's art (his head, a hooded cultist, a candle, two flame frames, a wisp, a rune, the eye and a grasping hand). Real art comes later.
- **Trail Map, Memory Puzzle, Picture Puzzle and Thin Ice, placeholder art** (`public/assets/minigames/trail-map/`, `memory/`, `picture-puzzle/` and `thin-ice/`, originals in `assets/minigames/`; Phase 10.8 step 4), in the LCD greens: five trail pieces (dead end, straight, corner, tee, cross) at 16 × 16, each with a lit version; a card back and face at 22 × 26 (the snacks come from `find-object/snacks/`); four 120 × 120 pictures cut from the Bearrels scenes (bear, peaks, oak, camp; replaced by Wyatt's photos in step 6 and deleted); and the lake's ice, open ice, hole and flag at 12 × 12. Real art comes later.
- **Trail Blocks, Sleeping Bear and Whackoon, placeholder art** (`public/assets/minigames/trail-blocks/`, `sleeping-bear/` and `whackoon/`, originals in `assets/minigames/`; Phase 10.8 step 5), in the LCD greens: the first-person trail backdrop; the axe, pickaxe, bucket and whistle in their frames (160 × 124), each with a `-sleeve` layer tinted in the hiker's color; the tree and rocks in five stages, the felled tree, rock chips, a splash, the water's surface, whistle waves and four animals; the sleeping bear (two sleep frames, stir, awake, roar), the bear's backdrop, Zzz and a walking hiker (tinted); and Whackoon's campsite, trash cans, raccoon and skunk frames, the frying pan, the spray and stars. Real art comes later.
- **After the playtest** (Phase 10.8 step 6): Dodge's solid portraits (`public/assets/minigames/dodge/portraits/solid/` and `solid-red/`: bee, bear, bear-sword, bobcat, squirrel, moose, woods-monster and cultist, each with a `-blink` frame; one dark green with the details cut out, and red accents in `solid-red`); Wyatt's six photos for Picture Puzzle (`picture-lake-island`, `-mountain-lake`, `-green-valley`, `-foggy-forest`, `-canyon-trail` and `-rocky-butte`, 120 × 120, tinted into the GPS greens), which replace the placeholder pictures; Trail Map's trail sign (plain and lit); and Whackoon's raccoon masks (`raccoon-up-mask`, `-peek-mask` and `-bonk-mask`, tinted in a hiker's color).
- **Step 7** (end screens, fixes and the lane games): Dodge's portraits are now only `solid-red/` (the plain `solid/` folder is gone), with `<name>-bob` and `<name>-bob-blink` frames for the idle-bob animals; the Woods Monster's hands (`monster-hand`, `-grab`, and their `-light` versions for inside the box; `eye.png` is gone). Wyatt's reference sprites for the Trail Blocks, recolored into the GPS greens (credited in `assets/minigames/trail-blocks/CREDITS.md`): the tools on their own (`tool-axe`, `-pickaxe`, `-bucket`, `-whistle`) and their swing frames, the pine `tree-0` to `tree-4` with `tree-stump`, the rock pile `rocks-0` to `rocks-4`, `rock-chips` and `splash` (the `-sleeve` layers and `tree-cleared.png` are gone). Whackoon's ribbed `can` and `can-open` (36 × 44) and the mallet (`mallet-ready`, `mallet-whack`; the frying pan is gone). Placeholder art for the lane games in `crossing/` (tiles, vehicles, logs, turtles and critters), `train/` (rail, engine, boxcar, tanker and headlight) and `rafting/` (water, bank, raft, rocks, rapids and dock).
- **The quick games, placeholder art** (Phase 10.8 step 8; `public/assets/minigames/trail-blazes/`, `firefly-catch/`, `size-up/`, `safari/`, `fly-swatter/` and `raccoon-shuffle/`, originals in `assets/minigames/`), in the GPS greens: the woods backdrop, trunk and blazes (plain and lit); the night meadow, the firefly (bright and dim) and the jar with 0 to 3 fireflies; the field-guide page, the ground and six finds, each with a sketch (pinecone, acorn, mushroom, leaf, feather, paw print); the hillside, a bush, a sign and eight animals with two walking frames each (deer, raccoon, turkey, rabbit, fox, bear, bird and Bigfoot); the picnic blanket, the fly, the bee, the swatter (ready and swatting) and a splat; and the trailhead pad, the raccoon's card and the EMPTY tag. Raccoon Shuffle reuses Whackoon's `can`, `can-open` and `raccoon-up`. Real art comes later.
- **Signs and trails, placeholder art** (Phase 10.8 step 8; `public/assets/minigames/fake-signs/`, `trails/`, `crossroads/` and `rock-climb/`, originals in `assets/minigames/`), in the GPS greens: the sign's ends (square, pointy, round) and post (Fake Trail Signs uses the Trail Blocks' `bg-trail.png`); the trail tiles (forest, rock, path, two water frames) and a checkpoint flag with a white cloth to tint; the arrow, the crossroads and the clearing; and the climbing wall, a hold with a light top to tint, the climber hanging and leaping, and the aim arrow.
- **Step 8 fixes:** Wyatt's new axe frames (`axe-ready`, replaced, and `axe-raise`, `axe-chop-1`, `axe-chop-2`; `axe-raised` and `axe-strike` are gone), the whistle at rest and leaning (`whistle-rest`, `whistle-lean-105`, `-125`, `-145`, `-165`; `whistle-hold` and `whistle-blow` are gone), and his hammer as Whackoon's mallet (`mallet-ready`, `mallet-whack`, 35 × 37; credited in `assets/minigames/whackoon/CREDITS.md`).
- **Step 9** (the Nov 26 update): `public/assets/resources-green/` holds the 16 resources and `energy` as 12 × 12 pixel icons in the GPS greens, for resources drawn on the GPS screen (Raccoon Shuffle's cards); the painted `resources/` icons stay for the pop-up and the rest of the UI. Dodge gets Bear with a Gun (`dodge/bear-gun/`: bullet, pellet, muzzle flash, crosshair and locked crosshair, three holes, open, closed and shadow traps) and Ants (`dodge/ants/`: two ant frames, two fire-ant frames, two booms, three anthill stages, a leaf and a crumb), with their Solid + red portraits (`bear-gun`, `ant`, each with blink and bob frames). Camp Cleanup (`camp-cleanup/`): the checkered ground, four kinds of trash and a bag (light parts tinted), and rocks, stumps, logs and tents. Trails' Ridgeline: `tile-drop`, `tile-scree`, `ridge-edge`, two wind frames and the gust arrow. Bearrels' art (`minigames/bearrels/`) is gone with the game.
- **Step 11** (the Nov 26 third-round update, `23-minigames-final.md` section 11): new folders for Sketchy Bridge (`sketchy-bridge/`), Falling Rocks (`falling-rocks/`), Fly Block (`fly-block/`), Squirrel Theft (`squirrel-theft/`), Birdsong (`birdsong/`, white note heads to tint), Pack It Up (`pack-it-up/`, 10 px a cell) and Minefield (`minefield/`, the Dog Waste Zone). Thin Ice keeps its old art and adds `cracked.png`, `shore.png` and `ice-pick.png`. Dodge gets `dodge/eagle/` and `dodge/snow/`, and five new solid-red portraits (`eagle`, `toupee-eagle`, `freeagle`, `snow-leopard`, `snowgirl`), each with blink and bob frames.
- **Step 12** (the Nov 26 evening update, `24-challenges-reset.md` sections 6 and 7): Spooky Ghost! (`spooky-ghost/`: `ghost-1.png` and `ghost-2.png`, 20 × 22 float frames, and `mitten.png`, 12 × 12, white to tint with the hiker's color) and Cracked Pots (`cracked-pots/`: `pot-1.png` to `pot-3.png`, 76 × 96, cut into shards in code). Until posters are painted, the new challenges reuse the old challenge art in `assets/challenges/` named in `24`, section 4.
- **Step 10** (the Nov 26 second-round update): Raccoon Shuffle's `card.png` is wider (30 × 26, with a red minus on the left). Rock Climb gets `climber-body.png` (26 × 30, from behind, no arms; the arms are drawn in code), `hand-open.png` (14 × 14) and `hand-grip.png` (12 × 10), whose light parts take a hiker's color; they replace `climber-hang.png` and `climber-leap.png`. Bear with a Gun gets `trap-arming.png` (the gray trap before it arms).
- **Hiker art in minigames:** color-coded hikers seen from behind in Bearrels, and colored circles with an initial in the puzzle games. Wyatt will draw detailed hikers later.
- **Posters** (`public/assets/posters/`, 1200 × 1800): `bear-country.png`. Wyatt is painting the rest; a challenge without one shows a plain cream panel.
- **Card posters** (`public/assets/posters/<card id>.webp`, or `<card id>--<version>.webp`; listed in `src/content/posters.ts`): 55 from the Dec 5 evening update (`49`, section 8) and 15 more on Dec 6 (`50`, section 11: Sleeping Bear, Fly Swatter, Fly Block, Squirrel Theft, Raccoon Shuffle, Firefly Catch, Incoming Bike!, Snake Slots, Citro Tub, Secret Tunnel, Airlift, Nap Time, Mysterious Berries, Mysterious Pill and Hiker Dice).
- **Sing-Along's instruments** (Dec 6, `50`, section 7): `public/assets/audio/sfx/mg-sing-<guitar|sansula|keys|electric>1–6`, Wyatt's notes tuned to D major pentatonic (`docs/audio/sing-along-notes.json` gives each file's note; `docs/mockups/dec6/tools/audio/make_notes.py` made them).
- **The party GPS** is drawn in CSS and SVG: no image files.

## Item cards (Phase 11)

- **The drink's cup** (`assets/item-cards/drink-cup.svg`, 40 × 56, white; copied to `public/assets/item-cards/drink-cup.svg`): the drink type's icon on the TrailMate item cards (`31-trailmate-item-cards.md`): the top strip and the back's embossed logo. The other types use the type icons the game already has. The rest of the device cards (shells, bezels, LCD screens, LEDs, walkie-talkie backs) are drawn in CSS.

## Packing screen (Phase 10.9)

- **The cabinet's squirrel in its wheel** (`assets/packing/squirrel-wheel.svg`): an inline SVG with named parts (`.legs-a`, `.legs-b`, `.legs-sit`, `.tongue`, `.sweat`, `.eye-shut`; `#wheel` rotates), so it animates in code. The rest of the Lucky Trail Outfitters cabinet (the sign, the bulbs, the hiking-pole lever, the log reels and the drawers) is drawn in code. Wyatt may want to redraw any of it.
- **TrailMate's LCD greens recipe** (`assets/packing-trailmate/greenify.py`): how the TrailMate look turns item art into 4 LCD greens with a dark outline (about 42 px, drawn at 2× with crisp pixels). The game does the same in code, so there are no extra files.
- **Reused art:** the acorn cap (`icons/acorn-caps.png`) in the cabinet's respin tray; Squirrel Theft's pixel squirrel (`minigames/squirrel-theft/squirrel.png` and `squirrel-happy.png`) as TrailMate's mascot; Dodge's pixel acorn (`minigames/dodge/acorn-0.png`) for TrailMate's jackpot rain; the green resource icons (`resources-green/`) on TrailMate's reels; and the item type icons (`item-cards/type-icons/`) on its badges.
- **The device itself** (the TrailMate shell, antenna, SCAN button, battery and screens) is drawn in CSS, like the party GPS.

## Phase 12: sound and the UI overhaul

- **Sounds** (`public/assets/audio/`): `manifest.json` lists every sound id (342) with its files, bus and status; `sfx/` has each file as `.ogg` and `.mp3` (410 files). They were made in code by `tools/audio/` (Python), some cut from Pixabay recordings (credits in `tools/audio/rec/CREDITS.md`; the recordings themselves aren't in the repo). The sound list is `docs/design/33-sound-list.md`.
- **Music** (`public/assets/audio/music/`): the Meadow, Day and Night (Phase 12b), with the music manifest and its loop points. **Wyatt's biome songs and the menu song** (Dec 2, `docs/design/45-biome-songs.md`): Forest Loop on the title, and Day and Night songs for the Boreal Forest, the High Desert, the Lava Lands, the Oregon Coast and the Marshland. **The UNDERTALE placeholders** (`ut-*.ogg`, `.mp3`, Nov 30): 14 songs by Toby Fox for the Alpine, each weather and the minigames by tier (Ruins, the Boreal Forest's, was retired by `45`) (`docs/design/40-music-placeholders.md`). They're committed and deployed by Wyatt's choice; if a takedown notice comes, delete them and their manifest entries. Wyatt is making the other songs in Suno (`docs/design/34-music.md`); each piece drops into the manifest. **The Andante** (`andante.ogg`, `.mp3`) is Wyatt's licensed recording for the wacky places (hiker select, packing, the Ranger Station's record player and the challenge pop-up). Since Phase 12g (44-phase-12g.md, section 12) it's committed and deployed by Wyatt's choice, so the live site plays it too.
- **Phase 12b sounds:** the manifest now lists 370 ids (454 files), with Wyatt's recordings for the river, eating and the man's and woman's hurt sounds and yawns, the TrailMate hum, the rangers' voices and the new Dodge sounds. `trans.door` and `amb.station` are gone.
- **Phase 12b art** (`public/assets/ui/`): the token's lantern (`lantern.svg`), the station's radio and jukebox (`station-radio.svg`, `station-jukebox.svg`; the game draws them in code from these, so the dial and tubes can glow) and an example station sign (`station-sign-example.svg`, the look the game's sign follows, drawn in code too). The sign's name uses Alfa Slab One (`@fontsource/alfa-slab-one`).
- **UI art** (`public/assets/ui/`): the title logo (`logo-4-mint-grown-over.png`, 2200 × 940, Wyatt's mint lettering grown over, for now), and the workbench top (`workbench.svg`), with the three bought crafting table skins beside it (`bench-stump.svg`, `bench-rangerSteel.svg`, `bench-futuristic.svg`, 1140 × 200, made by `tools/art/dec7c/bench_skins.mjs` from the Dec 7 mock's drawings). The station's front doors were removed in Phase 12b (the check-in's sign and clock wipe replaced them). Wyatt's stone square, the reference for the Mountain brush cover, is with the mockups (`docs/mockups/ui-overhaul/stone-square-wyatt.png`). The deer on the Wildlife scavenge poster (`deer.png`) is the prototype's. The poster scenes, brush covers and loading-screen sprites are drawn in code, ported from the prototype.

## Phase 12c: items, the infoboard and the title

- **Item art** (`assets/items/`, copied to `public/assets/items/`; 384 × 384, transparent): Wyatt's pictures for the 18 new items (fire-kindling, karaoke-machine, super-fertilizer, weather-totem, substitute-friend, caprisun, creek-water, lacroix, water-bottle, hot-cocoa, thermos, punch-bowl, fitbit, associates-degree, lucky-clover, mysterious-pen, book-for-dummies, youtube-tutorial), for four that had none (field-notebook, merit-badge, pumpkin-pie, kirkland-energy-drink) and for three renamed ones (clothes-iron, trail-camera, costume). The Potions keep the Serum pictures (`appetite-serum.png` and the rest).
- **Trail Infoboard textures** (`assets/infoboard/`, copied to `public/assets/infoboard/`): 8 seamless 512 px WebP tiles made from noise (wood-plank, wood-sign, bark, cork, steel-green, paper, kraft, shingle). Everything else on the kiosk (the shingle roof, the routed sign, the posters, the map, the notes, the fee boxes) is CSS or SVG over them (`39-phase-12c.md`, #2).
- **Hiker trading cards** (Phase 12d, `41-phase-12d.md`, section 1): the scene behind each portrait is one of the backdrops already in `public/assets/backgrounds/`, by family for now: dogs `239-forest-misty`, humans (and anyone else) `241-mountains-blue`, cats `266-pine-forest-dense`. The class glyphs and morale glyphs are the Phase 10.7 placeholders.
- **Pack It Up's items** (Phase 12e, `42-phase-12e.md`, section 3): 15 sprites, 14 × 14 in the GPS greens, in `minigames/pack-it-up/items/` (can, sock, apple, flashlight, bottle, mug, matches, banana, paper, compass, first aid, mitten, granola, map, rope). Claude drew them as placeholders; Wyatt may redraw. **Raccoon Shuffle's stat cards** use two new 12 × 12 green icons, `resources-green/appetite.png` (a fork and knife) and `morale.png` (a heart), drawn by Claude as placeholders.
- **Phase 12e's new steps and trinkets** (`42-phase-12e.md`, sections 12 and 20): Duke's and Brutus's steps, Mom's Travel Planner and MBA levels, and Wink's Smith Path have no icons yet (each shows its badge shape with the class glyph). The four catalogues use the Instruction Manual's picture as a placeholder.
- **Title art** (`assets/title/`, copied to `public/assets/title/`): the pixel logo (`title-logo.png`, 230 × 74), the acorn cursor (`title-cursor-acorn.png`, 7 × 9) and the SOON tag (`title-soon-tag.png`, 20 × 9), all shown at 5× with crisp pixels. The scene behind them is drawn in code from a fixed seed (`39-phase-12c.md`, section 24). Logo 4 (`public/assets/ui/logo-4-mint-grown-over.png`) stays in the assets.
- **Silkscreen** (`assets/fonts/silkscreen-latin-400-normal.woff2`, copied to `public/assets/fonts/`): the title menu's pixel font. SIL Open Font License, beside it as `silkscreen-OFL.txt`.
- **Poppins** (`public/assets/fonts/poppins-400.woff2`, `-500`, `-700` and `-400i`) and **Archivo Black** (`archivo-black.woff2`): the booklet's words and its headings, tabs and buttons, like Wyatt's pamphlet (`78-the-booklet.md`, section 4.5). Used only in the booklet. SIL Open Font License, beside them as `poppins-OFL.txt` and `archivo-black-OFL.txt`.

## Phase 12g: the new biomes' ambience and the slurps

- **Ambience beds** (`public/assets/audio/sfx/`, `.ogg` and `.mp3`, 44.1 kHz stereo, cut and looped with a 4 s crossfade and levelled to the beds already there): `amb-coast` (waves with far gulls) and `amb-coast-night` (no gulls) for the Oregon Coast; `amb-desert` ("desert monolith") for the High Desert and the Painted Hills; `amb-glacier` (open wind) for Glacier Fields; `amb-lava` (Wyatt's lava loop with the wind low under it) for Lava Lands. Nights play the desert, glacier and lava beds at 80%.
- **Gulls** (`amb-gull-1` to `-6`): single calls, one-shots on the Oregon Coast by day.
- **Slurps** (`item-drink-1` to `-3`): a slurp and swallow, a sip, a sip; they replaced the two made blips for `item.drink`.
- **Credits:** from Pixabay (Pixabay Content License): soundsforyou, sound_garage, scottishperson, stereogenicstudio and freesound_community (the desert, the sips and the lava loop).

## Phase 12g: trimmed icons

- **The packing machine's sheets** (`public/assets/items/green/`, 59-injuries-slots-and-black-diamond.md, section 7): `items-green.png` (every findable item in TrailMate's LCD greens, 42 px cells, 16 a row, plus the acorn cap) and `items-thumb.png` (the same items in color at 96 px, for the cabinet), each with a `.json` map of item id to cell. Made in the browser by the game's own code on `#debug-green-sheet` (dev server): save its four files here and commit them whenever an item is added (a test fails until then). **Pixel versions for the greens** (`public/assets/items/pixel/`, section 15): `fire-flower.png` is the Fire Flower without its flame wash; `ASSETS.itemPixelSource(art)` uses a file here when `PIXEL_ART` in `src/config/assets.ts` lists it.
- **Trimmed item and resource icons** (`public/assets/items/trim/`, `public/assets/resources/trim/`): copies of every item and resource icon cropped to its drawing with a 4% margin, so a fixed box shows them at about the same size (44-phase-12g.md, section 9.1). Written by `tools/art/trim_icons.py` (Python 3 and Pillow); run it again whenever art is added, and commit the copies with the art. The Ranger Station's shelf loads them via `ASSETS.itemTrim(art)` and `ASSETS.resourceTrim(id)`.

## Dec 4: the card reveal

- **Card backs** (`public/assets/cards/backs/`, `47-opportunities-and-new-challenges.md`, section 3.2): `challenge-1.webp` to `challenge-5.webp` and `opportunity-1.webp` to `opportunity-5.webp`, 560 × 784 (2× a 280 × 392 card) with transparent rounded corners. Wyatt's design, drawn by `docs/mockups/cards/backs2.html` (`?one=c3` draws one card). The game shows them as images.
- **Reveal stings** (`public/assets/audio/sfx/`, `.ogg` and `.mp3`, 1.7–2 s each, leveled to the other sounds): `reveal-challenge-1` to `-5` (a cinematic tom, a taiko hit, then war drums with orchestra stabs) and `reveal-opportunity-1` to `-3` (arpeggio runs, low to high). Manifest ids `reveal.challenge.1`–`5` and `reveal.opportunity.1`–`3`; they replace `card.challenge` at the reveal's "!".
- **Credits, "reveal stings":** Freesound and Pixabay drum hits, orchestra hits (freesound_community, "orchestra hit A7–A8") and an arpeggio loop, cropped and layered. Wyatt found them (also in `tools/audio/rec/CREDITS.md`).
- **Two more UNDERTALE placeholders** (`public/assets/audio/music/`, `47`, section 4.1): `ut-its-showtime` (It's Showtime!, the opportunities) and `ut-spookwave` (Spookwave, the spooky games), by Toby Fox, like the others in `40-music-placeholders.md`. Deleting them and their manifest entries falls back to what played before.
- **Reskin placeholders** (`47`, section 9.1), drawn in the GPS greens by `tools/art/reskin_placeholders.py` (Python 3, standard library only) until Wyatt draws them: Fossil Dig's eight fossils (`minigames/find-object/fossils/`: ammonite, tooth, leaf, fish, trilobite, bone, shell, fern; 16 × 16), Mosquito Swatter's `mosquito-1` and `-2` (`minigames/fly-swatter/`, 14 × 12), and Rattlesnake's coiled snake on its rock (`minigames/sleeping-bear/snake-sleep-1`, `-sleep-2`, `-stir`, `-awake`, `-roar`; 120 × 66). The rattlesnake has no sounds of its own yet (it doesn't snore or roar).
- **Posters** (`public/assets/posters/<card id>.webp`, `47`, section 10): Wyatt is painting the new cards' posters. A card with no art yet points at this path and shows a placeholder poster drawn in code (its back's color, faint contour lines, the name, POSTER COMING SOON) until the file is there, so each one drops in with no code change. None are there yet.

## Dec 5: the bear jumpscare

- **The jumpscare's art** (`public/assets/minigames/creepy-station/`, `48-hikers-games-and-gallery.md`, section 7): `jumpscare-bear.png` (320 × 240, white on transparent, 1-bit: only the eyes, nose and roaring mouth, drawn from scratch with Wyatt's photo as the pose reference) and `jumpscare-claws.png` (7 frames of 320 × 240 side by side: four red pixel claw slashes). The scripts that drew them and the preview video are in `docs/mockups/jumpscare/`.
- **Its sounds** (`public/assets/audio/sfx/`, `.ogg` and `.mp3`): `jumpscare-bear` (Wyatt's sting and roar, mixed into one hit; `mg.jumpscare`) and `jumpscare-slash` (a claw swish; `mg.jumpscareSlash`), on the minigame bus.

## Dec 5: Line-Off

- **Line-Off placeholders** (`public/assets/minigames/line-off/`, `48-hikers-games-and-gallery.md`, section 6.3), drawn by `tools/art/lineoff_placeholders.py` (Python 3, standard library only) until Wyatt draws them: the ants (`ant-red-1`, `-2` for the lead ant and `ant-black-1`, `-2` for the rest; 9 × 7, facing right, two walking frames), five crumbs (`crumb-1` to `-5`: bread, cookie, cracker, cheese, berry; 7 × 7), the sugar cube (`sugar`, 7 × 7), and the obstacles (`rock`, 16 × 16, stretched to a 2 × 2 block, and `stick`, 32 × 8, turned for an upright one).

## Dec 5: the phone apps

- **Placeholder item art** (`public/assets/items/`, 384 × 384, `48-hikers-games-and-gallery.md`, section 5): a pixel phone with each app's icon on its screen, drawn by `tools/art/phone_app_placeholders.py` (Python 3, standard library only): `weather-app`, `goggle-maps`, `facetome`, `fib-social`, `pinteresting`, `amazin` and `uber-treats`. Wyatt's phones in the TrailMate item-card style will replace them with the same names. `weather-totem.png` stays in the folder but nothing uses it now.
- **Wyatt's Tier IV app icons (Dec 6 evening, `51-past-hikes-pop-up-shops-and-trail-signs.md`, section 9)** replace those placeholders under the same names: each a rounded square with a topo-line texture, cropped from his 750 × 1050 sheets and set on the 384 × 384 item canvas with a 16 px margin. Their trimmed copies are in `items/trim/` (cropped the way `tools/art/trim_icons.py` does it). `tools/art/phone_app_placeholders.py` stays, but nothing uses its phones now.
- **Wyatt's magma** (`public/assets/minigames/lava/magma.png`, `50-gallery-mode-fixes-and-new-looks.md`, section 9): a seamless 32 × 32 tile in his four lava colors (`#620E26`, `#B22D24`, `#ED7423`, `#F9C344`), drawn by `tools/art/dec6/layers.py` from the mock-ups' `magma_tile()`. Floor Is Lava's rising lava fills with it (Dodge's hot floor used it until the Dec 6 evening). Lava keeps its own colors, an exception to the greens.
- **Dodge's hot floor (Dec 6 evening)** (`public/assets/minigames/lava/hot-floor.png`, `51-past-hikes-pop-up-shops-and-trail-signs.md`, section 7, and `52`, section 3): a seamless 64 × 64 tile of gray stones with a lit top-left edge and a shaded bottom-right, and 1 px orange cracks with red flecks where they meet, at 80 % brightness. Drawn by `tools/art/dec6/hotfloor.py` (`python3 hotfloor.py OUT_DIR [DIM]`; it needs Pillow). It's still: no drift or glow.
- **Dodge's sand (Dec 6 evening)** (`public/assets/minigames/dodge/sand.png`, `52-gallery-dodge-biome-games-and-muffin.md`, section 2): a seamless 32 × 32 muted tan with broken wind ripples (lit above, shaded below) and a few specks, one pixel per scene unit. Drawn by `tools/art/dec6/sand.py` (`python3 sand.py OUT_DIR`; it needs Pillow). Replaced on Dec 7 (below).
- **Dodge's sand, spotted (Dec 7)** (`public/assets/minigames/dodge/sand.png`, `53-dec-7-fixes-games-and-dodge-weather.md`, section 8): a seamless 32 × 32 warm sand with darker and lighter specks and a few pebbles, no ripples (like Stardew Valley's), one pixel per scene unit. Drawn by `tools/art/dec7/floors.py` (`python3 floors.py OUT_DIR`; it needs Pillow). The sand in the box is one smooth shape filled with it: no cell edges or outline, rounded outer corners. The puffs behind the sprite are drawn in code. Real color like the hot floor, an exception to the greens (`TODO(wyatt)`: a greens version is easy if the tan looks out of place).
- **Dodge's snow (Dec 7)** (`public/assets/minigames/dodge/snow.png`, `53-dec-7-fixes-games-and-dodge-weather.md`, section 9.3): a seamless 32 × 32 white-grey snow with soft blue-grey and white specks, one pixel per scene unit, for the snow patches when it snows. Drawn by `tools/art/dec7/floors.py` with the sand. Like the sand, each patch is one smooth shape filled with it; the ice patches beside them are drawn in code (blue-grey with lighter stripes). Real color, an exception to the greens (`TODO(wyatt)`: a greens version if it looks out of place).
- **The Dec 6 pixel tooling** (`tools/art/dec6/`, Python 3, standard library only): copies of the mock-ups' scene scripts (`docs/mockups/dec6/tools/`) on a stdlib `px.py` with the same Canvas API (the mock-ups' needs Pillow). `python3 tools/art/dec6/layers.py` renders the game's layers into `public/assets/minigames/`; `layers.py scenes <folder>` renders the full mock-up scenes to compare (they match the mock-ups' PNGs to within 0.25% of pixels, on ellipse and line edges). The chunky 14 × 30 hiker is in code as `CHUNKY_HIKER` (`src/ui/minigames/shell/pixelSprites.ts`), drawn by `PixelHiker` in any hiker's color.
- **Cocoa Counter's layers** (`public/assets/minigames/cocoa-counter/`, `50-gallery-mode-fixes-and-new-looks.md`, sections 6 and 10, and `52-gallery-dodge-biome-games-and-muffin.md`, section 7), drawn by `tools/art/dec6/layers_cocoa.py` with the mock-ups' own `cc.py`, one pixel per scene unit: `room.png` (320 × 240: the log wall, the HOT COCOA sign's board and string lights, the door, the rail and the kitchen's checkered floor), `counter.png` (169 × 14, one counter with its end cap) and `brewer.png` (29 × 28: a brewer with its plaque, spout and lights' slot; the look of `docs/mockups/dec6-evening/cocoa-counter.png`). Patrons, mugs, the kinds' symbols, wish bubbles, the brewers' lights and rings and the panels are pixel sprites in `src/ui/minigames/cocoaCounter/art.ts`.
- **Hiker Dice and Raccoon Cards' new looks** (`50-gallery-mode-fixes-and-new-looks.md`, section 10), drawn by `tools/art/dec6/layers_dice_cards.py` from the mock-ups' scene scripts (`python3 tools/art/dec6/layers_dice_cards.py`). `public/assets/minigames/hiker-dice/`: `bg` (320 × 240: the backdrop, the picnic table, the LUCKIER–RISKIER strip and the empty ROLL panel), `tray` (196 × 36), the die's body in three colors (`die-prize`, `die-red`, `die-purple`; 39 × 39, its face icon drawn in code) and `die-shadow` (47 × 11). `public/assets/minigames/raccoon-cards/`: `bg` (320 × 240: the backdrop, the felt table, the speech bubble and the empty IN THE DECK and THE POT panels), the pixel Rocco dealer in his visor and bow tie (`rocco-smug`, `rocco-laugh`; 53 × 77), the paw-print `deck` (44 × 60), one `card-back` (40 × 56) and the wrong card's `stamp` (15 × 15). The rest (the face boxes, icons, pips, cards, rungs and all the text) is drawn in code.
- **New looks for Floor Is Lava, Rope Swing, Corral and Hailstorm** (`50`, section 10), drawn by `python3 tools/art/dec6/layers_games2.py` from the mock-ups' shapes, one pixel to a scene unit, fitted to the boxes the games' logic uses, in the GPS greens:
  - `floor-is-lava/`: `shaft.png` (320 × 180, the back wall and side walls, repeating as the camera climbs), `rim.png` (the sky over the rim, its grass and flag) and `heat.png` (the heat over the lava, in the lava's red);
  - `rope-swing/`: `far.png` (sky, mountains and pines, tiling, with a slow parallax), `gorge.png` (the river gorge and the leafy branch, tiling across the course), `near-cliff.png` (the start ledge's cliff) and `far-cliff.png` (the landing ledge's cliff, placed where the landing ledge starts) (52, section 5: the course is 2 to 4 screens long);
  - `corral/`: `background.png` (the pines and the meadow, fitted to the code's 256 × 160 meadow) and `fence.png` (the fence, over the trampled grass);
  - `hailstorm/`: `background.png` (storm clouds, snowy pines, the snowfield and the hiker's shadow) and `hail-big.png`, `hail-medium.png` and `hail-small.png` (at the logic's radii).
  The moving pieces (ledges, ropes, the elk and fox, snowballs, the crosshair, sparks and streaks) are pixels in code, in each game's own folder.
- **Trail Gauntlet's, Incoming Bike!'s and Coastal Cliff's new looks** (`50-gallery-mode-fixes-and-new-looks.md`, section 10), drawn by `tools/art/dec6/layers_games3.py` from the mock-ups' scenes (`layers.py` renders them too), at 1 pixel a scene unit in the greens:
  - `trail-gauntlet/`: removed with the game on Dec 8 (`57-minigame-changes.md`, section 11); `layers_games3.py` can still draw it.
  - `incoming-bike/`: `trail` (320 × 240, hills and the trail to the far point; the pines, bikers and hiker are drawn in code).
  - `coastal-cliff/`: `coast` (640 × 200, sky, sea and sea stacks, panned at half the camera's speed), `cliff` (916 × 89, the cliff top the world's width), `rock` (19 × 10) and `gauge` (the speed gauge's frame, 12 × 70; its 10 segments are drawn in code). The mock-up's far cliff is left out: the game has one cliff.

## Dec 7, part 2: How Hard?'s trail map

- **The trail map's three looks** (`public/assets/ui/`, `54-difficulty-storm-and-food.md`, section 5.3), Wyatt's art from `art/ui/`, each 1720 × 600 (the map's 860 × 300 at 2×): `how-hard-map.png` (Painted, the default: shaded hills, woods and a snowy peak), `how-hard-map-neutral.png` (Bold: flat shapes and fine contour lines, in browns) and `how-hard-map-color.png` (Bold color). The **Trail map look** setting picks one. The trails, their tags, the start marker and the area names are drawn in code over it (`src/ui/levels/TrailMap.tsx`), from the points in `src/content/howHardTrails.ts`.

## Dec 7, part 2: the Storm's clouds

- **The Storm on the map** (`public/assets/map/storm/`, `54-difficulty-storm-and-food.md`, section 6.4), Wyatt's art, made by `docs/mockups/dec7b/tools/storm_clouds.py`: `storm-field.png` (512 × 512, tiles both ways: the cloud cover) and `storm-front.png` (512 × 240, tiles left to right: the ragged front, its cloud tops about 60 px down and its bottom 60 px fading over the field). Slate cloud masses lit from the upper left, like the map's trees. `src/ui/map/StormLayer.tsx` lays them over the covered rows, with the shadow, the drift and the lightning drawn in CSS.

## Dec 7, part 3: the Trading Post

- **The vending machine** (`public/assets/shop/machine/`, `55-medium-fixes-caps-and-the-shop.md`, section 11.1): `cabinet-swirl.png` and `marquee-swirl.png`, Wyatt's static purple-and-red swirls, made by `docs/mockups/dec7c/tools/machine_swirl.py`. The trim, bulbs, glass, coils, tags, tray, keypad and sticker are drawn in code (`src/ui/shop/packs/`).
- **The packs** (`public/assets/shop/packs/`, section 11.5): Wyatt's pack art in `art/` (one per pack, 1120 × 1800), clipped to `pack-mask.png` with `pack-overlay.png` on top; the Booster Box is his picture (`art/booster-box.png`). The foil stand-ins (`base.png`, `random*.png`, `class.png`, `family.png`, `difficulty.png`, `variants.png`, `booster-*.png`, under `shade.png` and `spec.png`) show only if his art fails to load. The kits that made them are in `docs/art/pack-art-kit/` and `docs/art/pack-icons/`.
- **Opening a pack's sounds** (`public/assets/audio/sfx/shop-*`, section 14.1), Wyatt's from Pixabay (Pixabay Content License), cut and leveled:
  - `shop-crinkle-1`…`5`, `shop-rip-1`…`4` and `shop-sparkle` (`docs/mockups/dec7c/tools/shop_sfx_cut.py`), from recordings by tanweraman, freesound_community, kai_audio, scottishperson, geriart, dragon-studio and davidgallie;
  - `shop-choir-common`, `-rare`, `-epic` and `-legendary`, his suspense choir by poorartistt, cut so each ends on the choir's cut-off at 1.1, 1.6, 2.2 and 3.0 s (`docs/mockups/dec7c/tools/shop_choir_cut.py`).
- **The face-down hiker card** in a pack is drawn in code (`src/ui/shop/opening/CardBack.tsx`): the Trail Post stamp's perforated edge, a night-sky panel and a gold mountain. Wyatt may want to paint it.

## Dec 7, part 3: hats

- **The hats** were removed on Dec 21 (`76-daily-paths-geocache-and-gallery.md`, section 2): `public/assets/hats/`, their `hat` anchors in `portraits.json`, the Hat Fitter and `src/ui/hats/` are gone. Wyatt's pictures are still in `art/hats/`, and the hat sheet kit in `docs/art/hat-sheet-kit/`.

## Dec 8: the Nightmare Lands' map

- **The three areas' map colors** (`public/assets/map/palettes.json` as `nightmare-ash`, `nightmare-ember` and `nightmare-blaze`, `56-custom-black-diamond-and-shop.md`, section 11.4), Wyatt's from `art/map/nightmare-palettes.json`: cold greys and black crowns, then charred browns with ember specks, then crowns on fire over a glowing floor. They share their land rules, so one map blends them by row.
- **Their stamps** (`public/assets/map/stamps/nightmare-ash/`, `nightmare-ember/` and `nightmare-blaze/`, six each: conifer, leafy-tree, autumn-tree, bush, rock and peak), Wyatt's, made by `docs/mockups/dec8/tools/nightmare_stamps.py`: bare snags and a cold stump, then smoldering ones, then on fire. The Blaze's flames, the embers and the Ashes' falling ash are drawn over them in code (`src/ui/map/NightmareLayers.tsx`).
- **Its place names** (`public/assets/map/oregon-names.json` as `biomes.nightmareLands`), from `art/map/nightmare-names.json`.

## Dec 8: the stations' pixel art

- **The ranger stations' sprites** (`public/assets/minigames/station/`, `57-minigame-changes.md`, section 2): `station-sprites.png` (200 × 36, one sheet in the GPS greens, 1 pixel a scene unit, a cell 8 × 8) and `station-sprites.json` (each sprite's `x`, `y`, `w`, `h` on the sheet), drawn by `docs/mockups/dec8/tools/station_sprites.py` (`station-sprites-preview.png` shows them at 6×). The furniture in 3/4 view (`locker`, `barrel`, `crate`, `footlocker`, and the 2-cell `desk`, `shelf`, `cot`), each with a `.torn` version; the boards (`floor.a`, `floor.b`), `floor.grime`, `floor.dust` and `floor.hole`; the walls (`wall`, `wall.face`, `wall.claw`, `wall.window` and `.broken`, `wall.map` and `.crooked`); `rug` and `rug.torn` (3 × 2 cells), `runner` (2 × 1); and what lies about (`papers`, `paws`, `splinters`, `chair`, `chair.over`, `lantern`, `lantern.over`, `claws`, `cobweb`, `books`, `stuffing`). Both stations use them: Abandoned torn up by the bears, Bountiful dusty. `src/minigames/station/art.ts` places them and `src/ui/minigames/station/stationSprites.ts` bakes the floor layer; until the sheet loads, the stations draw their old flat look. A real heavy bear step on boards is still needed (`station.bearStep` plays `foot.pawHard`'s files lower and louder for now).

## Dec 8: Birdsong's chirps

- **The notes and decoys** (`public/assets/audio/sfx/`, `57-minigame-changes.md`, section 10.2), Wyatt's own recordings of birds:
  - `mg-note1`…`8` (`.ogg`, `.mp3`): one clear whistle from his third recording (at 15.65 s), pitched to a G major pentatonic ladder, lowest to highest (orange, blue, yellow, purple, red, teal, pink, white), about 0.24 s each. They replace the made-in-code `mg-note1`–`6`; `mg.note7` and `mg.note8` are new.
  - `mg-birdDecoy-1`…`5`: other birds' calls (warbles and buzzy calls) from his other two recordings, for `mg.birdDecoy`.
  - Cut by `make_chirps.py` (with `find_chirps.py`, which finds single chirps in a recording), in the Dec 8 update's `mockups/tools/`. The recordings themselves aren't in the repo.

## Dec 21: the booklet

- **The cut-outs** (`78-the-booklet.md`, section 10; `81-booklet-second-edition.md`, section 4.5), all Wyatt's: four sheets (`assets/booklet/art-sheet-1.png` to `-4.png`, 3200 × 2000 on transparent) cut into 76 pieces. The full-size, trimmed originals are in `assets/booklet/cutouts/`; the game's copies, at most 640 px on the long side, are `public/assets/booklet/*.webp`. `src/content/booklet/art.ts` lists them, and `pages.ts` places them. Spares on no page yet: `golden-key`, `slot-hearts`, `trophy-watercolor`, `stump`, `camp-stove-red`.
- **The Biomes page's pictures** (`public/assets/booklet/biomes/*.webp`, 440 × 590): the 12 biomes' map stills (`public/assets/menu/maps/`), cropped to the trail and made small, so three at once stay light on a phone. All twelve biomes have a still since Dec 21 (spec 79); five came from Wyatt's capture (`tools/dec21c-capture-stills.js.txt`).
- **The pamphlet** (`assets/booklet/pamphlet-page-175.png`, `-176.png`): two pages of the card game's pamphlet, the booklet's look.
- **Also used:** `backgrounds/239-forest-misty.webp` (the backdrop's pines) and `title/title-cursor-acorn.png` (the secret line's acorn).

## Dec 22: the Woods Monster's entrance

- **His pixel art** (`84-woods-monster-entrance-gift-and-song.md`, section 2.4), in `public/assets/woods-monster/`, made from his Dodge art by `tools/woods-monster/` (`sprites.py`, `body.py`, `tomes.py`): his head and its blink, his body under a cape of leaves, his arms and hands (right, and mirrored `-l`), and the gift's tomes, shut and `-open`, one a gift (`tome-item-` has five colors). Drawn at 8 (arms) and 10 (him) stage px a pixel.
- **His song, The Woods Await** (section 6): Wyatt's recording, looped by `tools/audio/woods-await-loop.py`: `public/assets/audio/music/the-woods-await.ogg` and `.mp3`.

## Still missing

- **Bigger icon:** a hi-res mushroom.
- **Illustrated map stamps (Phase 10.5):** Wyatt's painted versions of the 12 placeholder stamps in `public/assets/map/stamps/`, with the same file names.
- **Wind (Phase 10.6):** the animated Wind icon is a placeholder drawn in code (three curved gusts, `src/ui/weather/WeatherIcon.tsx`), and so is its small stroke icon. The wood table, the paper sheet and the map's corner pieces are drawn in code too.
- **Holiday trait icons:** the 14 holiday traits (`gift-wrapper.png`, `down-the-chimney.png`, `checking-it-twice.png`, `wreck-the-halls.png` and the rest, named after the trait). Their badges show initials until they arrive.
- **Skill Trails icons (Phase 10.7):** 14 traits have no icon yet. Their badges show a placeholder: the badge shape in the class color with a small class glyph drawn in code (`src/ui/trails/glyphPaths.ts`). Name each file after the trait in lowercase with dashes, and an upgrade uses its first version's file:
  - Finn: Never Alone (`never-alone.png`).
  - Ellie: Garbage Connoisseur (I–III), Furrager (I–II), Fur Trade.
  - Mom: Agility Class (I–II).
  - Gdog: Family Cookbook, Clothing Catalogue, Homemade.
  - Wink: Lead the Way (I–II), Floor Plans, Packed Toolbox, The Proper Way, Prepper.
  - Wyatt: Toy Chest.
  - Muffin (`52-gallery-dodge-biome-games-and-muffin.md`, section 8): Early Cat Gets the Bird (I–IV), Food Finished, Catsumer, Restless (I–II).
  - The rest reuse the old traits' icons: Leash Puller (`puller`), Whatcha Up To? (`follower`), Copydog, Singer, Loud, Dog Mom, MBA, Experienced Traveler (`wanderlust`), Short, Just Around the Next Corner, Rain Lover, Rule Changer, and the Artisan and Master steps (`artisan-cook`/`master-cook` for Chef, `-tailor` for Seamstress, `-architect`, and `-crafter` for Smith).
- **Morale type symbols (Phase 10.7):** the 7 types (Extrovert, Introvert, Ambivert, Foody, Energetic, Wanderlust, Homebody) use placeholder line symbols drawn in code (`src/ui/trails/glyphPaths.ts`), from the legend board.
- **Class glyphs (Phase 10.7):** the 19 small class glyphs in placeholder badges are drawn in code too.
- **Item art:** the Tier V placeholders (Tier V Tool, Tier V Clothes, Lucky Charm) show their type icon. The Pumpkin Pie, Kirkland Energy Drink, Costume, Field Notebook and Merit Badge arrived in Phase 12c. Super Fertilizer's name and the seven new drinks' names are placeholders until Wyatt names them.
  - **Magic Dust** (`magic-dust.png`) and **Magic Hammer** (`magic-hammer.png`), the Dec 7 trinkets (`53-dec-7-fixes-games-and-dodge-weather.md`, section 20). Until they arrive, Magic Dust borrows the Star's picture and Magic Hammer the Pickaxe's (`src/content/items/trinkets.ts`). When they do, copy them into `public/assets/items/` and drop the two `art:` lines.
- **Special-space icons:** the mockups use simple stroke icons (`docs/mockups/Ic.dc.html` has the SVG paths).
- **Biome layers:** a Boreal Forest foreground, and alpine snow and rock layers in the flat style.
- **Ranger station (Phase 9):** the stone fireplace (`src/ui/station/fireplace-stones.svg` and CSS flames), the hanging sign, the counter and the brass caps plaque are drawn in code. The specials (Cement Mixer, Scout Report, Taxi Service) and the shop's blueprint squares use stroke icons. Wyatt may want to paint any of them.
- **The Traveling Trader's portrait** (`51-past-hikes-pop-up-shops-and-trail-signs.md`, section 3): 465 × 800, transparent, standing behind the blanket like the rangers do at their counters. Until it arrives the Trader's window shows a dark silhouette with a "?" (`src/ui/trail/TrailShopWindow.tsx`). The Merchant's pop-up uses its ranger's station portrait, and both shops' map icons (an awning over a stall or a swap arrow) are drawn in code (`src/ui/icons/paths.ts`, `popup` and `swap`).
- **The Woods Monster's poster** (`52-gallery-dodge-biome-games-and-muffin.md`, section 1.3, and `53-dec-7-fixes-games-and-dodge-weather.md`, section 17): `public/assets/posters/woods-monster.webp` (2:3, like the other card posters), for his card (`woods-monster`), the rare surprise that takes a challenge's place. Until it arrives his pop-up shows the placeholder poster drawn in code, and his tile in the Gallery's DODGE chip shows his solid + red fight portrait on cream (`src/ui/gallery/CreatureHead.tsx`). When it arrives, list it in `src/content/posters.ts` (the Art wall then shows it, seen once he's been met); the Gallery tile and his page need a small change to show it.
- **The Woods Monster's sting** (`53`, section 17): his card reveal plays the Tier V challenge sting (`reveal.challenge.5`) as his black card finishes turning, until he has one of his own (`MONSTER_STING` in `src/ui/reveal/revealTimeline.ts`).
- **Empty scavenge card (Phase 9.5):** a placeholder face, drawn in code. It shows the node's backdrop, faded, with "EMPTY" in Edit Undo (`src/ui/scavenge/ScavCard.tsx`). Wyatt may want to paint one.
- **Test hikers (Phase 10a):** no art, on purpose. They're drawn as a colored circle with their initials (`src/ui/hikers/portraitArt.ts`) and never appear in the real roster.

- **Sounds that need recordings (Phase 12b):** 13 sounds have no file yet and stay silent until they arrive: the night animals (raccoons, foxes, coyotes, hyenas, the Raccoon Gang), the man's and woman's cheers, and the dog and cat voices (a cheer, an "oof", a yawn). 10 more are placeholders a real recording would improve (birds, an owl, a frog, a far wolf, the wolves, opossums, raccoon and squirrel chitters, the Woods Monster). The list is in `docs/design/33-sound-list.md` and the debug panel's Sound tab. Pixabay or Freesound (CC0) is fine.
- **Music (Phase 12):** the songs after the Meadow (`docs/design/34-music.md`, "Made so far").

Until real art arrives, use clearly marked placeholders.

## Licensing

- **Edit Undo:** freeware from Brian Kent. See `fonts/edit-undo-README.txt`.
- **Game Quotes:** © Typia Nesia. Wyatt confirmed his license covers use in the game on the web.
- **Silkscreen** (the title menu, Phase 12c): SIL Open Font License, © The Silkscreen Project Authors. See `fonts/silkscreen-OFL.txt`.
- **Poppins** and **Archivo Black** (the booklet, Dec 21): SIL Open Font License. See `public/assets/fonts/poppins-OFL.txt` and `archivo-black-OFL.txt`.
- **DM Sans** and **Fraunces** (the illustrated map's place names, italic 600, Phase 10.5): SIL Open Font License, bundled from the `@fontsource` npm packages, so nothing to copy into `public/`.
