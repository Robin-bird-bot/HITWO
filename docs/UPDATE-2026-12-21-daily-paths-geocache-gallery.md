# Update notes: Dec 21, Daily paths, the Geocache, the Art gallery, no hats, Fly Block and the Woods Monster

One spec, **76** (`76-daily-paths-geocache-and-gallery.md`), with its words in `76-game-text.md`.

This is part 1 of Wyatt's Dec 21 list: everything but the tutorial booklet. The booklet is the next package, once his animal cut-outs and title art are in and he's read its text.

## What's in it

| Section | What |
| --- | --- |
| 1 | **Daily paths:** a badge on each hiker shows their path. Class themes set it. Family Reunion, Plush Party, Green Horns, Mixed Bag and Who Let the Dogs Out let you pick. Sneak Peek, Top Tier and CATastrophe roll it at START and show the choices. Wild Card stays a surprise. |
| 2 | **Hats come out**, with no refund. |
| 3 | **The Geocache:** OPEN THE GEOCACHE gives 1–4 capsules (a type symbol and a tier numeral each). One per hiker on the tile, and fewer hikers find better tiers. Each is opened, then given to a hiker on the tile. |
| 4 | **Calmer minigame colors:** one slow, softened cycle in place of six steps a second. Still in the Gallery's previews. |
| 5 | **The Art gallery:** POSTERS, HIKERS, ITEMS, RANGERS, TRAITS and BIOMES, with silhouettes for what's unseen and a big view with more information. **Found on the way:** 26 traits already have an icon file nothing uses (5.4). |
| 6 | **The sip-sound bug** in the Minigame Gallery, and every gallery still muted. |
| 7 | **Claude's ideas** in Dodge (32 attacks) become ordinary attacks, and the switch goes. |
| 8 | **Fly Block's swat:** Space, a click on the swatter, or a tap on the phone. A [2] s cooldown ring. |
| 9 | **The Woods Monster:** fire that reaches the far wall in two waves with safe columns; rune circles in purple, red, yellow and blue. |
| 10 | **The SYLLABUS code** (+20 golden caps, once per pass), ready for the booklet's Settings page. |

## Files

| In this package | Goes to |
| --- | --- |
| `76-daily-paths-geocache-and-gallery.md`, `76-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-21-daily-paths-geocache-gallery.md` | `docs/` |
| `mockups/*.png` (24) | `docs/mockups/dec21/` |
| `tools/dec21-*` (7) | `tools/` |

**The tools are for reference only. Nothing in the build or the tests needs them.**
- The `.py` files redraw the Dodge, Fly Block and color pictures over real frames. They need Pillow and the Inter font.
- The `.txt` files are the scratch code the mock-ups were made with.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/76-daily-paths-geocache-and-gallery.md` | Dec 21: Daily paths (`path` per theme: set by class, pick, random shown, surprise; a badge and pop-up on each hiker; picks on `pass.daily.paths`; rolls in `state.daily.paths`). Hats removed (no refund). The Geocache (openGeoCache: 1–4 capsules by weight, a type and a tier shifted by how many hikers stand there; pickCapsule, giveCapsule to a hiker on the tile, closeGeoCache; unopened ones lost). Calmer minigame colors (one [8] s softened cycle in [24] steps; shine flashes as soft fades; Gallery stills hold the shade). The Art gallery's sections (POSTERS, HIKERS, ITEMS, RANGERS, TRAITS, BIOMES; `seenItems`, `metRangers`; traits shown once an owner is unlocked; stepIcon's name fallback). The Gallery stills muted and Cocoa Counter's sip fixed. Claude's ideas folded into Dodge (no `claudesIdea`, no switch; moreAttacks.ts). Fly Block's swat ([40] units, [2] s cooldown). The Woods Monster's fire (full height, two waves, safe columns) and rune circles (purple, red, yellow, blue). The SYLLABUS code. SAVE_VERSION 70, PASS_VERSION 7. Mock-ups in docs/mockups/dec21/. |

## Branches

After `phone-memory-2` (spec 75), in this order, one PR each:

1. **`dec21-cleanups`:** §2 (hats), §6 (the sip), §7 (Claude's ideas), §10 (SYLLABUS).
   - This PR does **both version bumps** (SAVE_VERSION 70 and PASS_VERSION 7) and adds every new optional field's type and normalizing for the whole spec, so the later PRs only use them.
2. **`dec21-daily-paths`:** §1.
3. **`dec21-geocache`:** §3.
4. **`dec21-gallery`:** §5, with the trait-icon fallback.
5. **`dec21-minigames`:** §4, §8, §9.

Each PR lists its Claude's calls and the [bracketed] numbers it added.

## Wyatt's item 7: what's still silent or a placeholder

### Sounds

**Silent (24):** the game asks for them, but there's no file yet:
- night animals: `night.coyotes`, `night.foxes`, `night.hyenas`, `night.raccoons`, `night.raccoonGang`;
- voices: `voice.dog.cheer`, `voice.dog.oof`, `voice.dog.yawn`, `voice.cat.cheer`, `voice.cat.oof`, `voice.cat.yawn`, `voice.man.cheer`, `voice.woman.cheer`;
- minigames: `berryPatch.honeyDrop`, `berryPatch.nom`, `dodge.burn`, `mg.dodge.sunSpot`, `leafRaker.rake`, `leafSearch.wave`, `pileJump.leafLand`, `train.grab`;
- the shop and station: `shop.whirr`, `station.boo`, `station.rattle`.

**Placeholders (18):** they play, but they're stand-ins:
- `amb.bird`, `amb.frog`, `amb.owl`, `amb.wolfFar`;
- `dodge.monster`, `night.monster`, `night.opossums`, `night.wolves`;
- `raccoon.chitter`, `squirrel.chitter`;
- `raft.log`, `raft.splash`, `raft.whirl`, `rope.slide`;
- `station.bearStep`, `ui.crateDrop`, `ui.crateOpen`, `ui.unlock`.

The new Geocache uses `ui.crateDrop` and `ui.crateOpen` too, so new files for those would cover both.

**Made in code (5):** `packing.*`. These are synthesized, not silent.

**The sip:** that was a bug (section 6), not a missing file.

### Art

**Items with no art of their own (9):**
- Metal Detector, Carrier Pack, Leash, Magnifying Glass, Phone, Tier V Tool, Tier V Clothes, Lucky Charm;
- Present (on purpose);
- Magic Dust and Magic Hammer borrow other items' art.

**Challenge and opportunity cards:** 115 cards (not counting Trials).

`POSTER COMING SOON` shows on **10**:
- Blisters, Upset Stomach, Splinter;
- Ember Watch, Leaf Search, Beach Glass;
- The Woods Monster;
- Rocco's Shell Game, Raccoon Cards, Cocoa Counter.

**32 more** have no poster yet and show their older card art:
- Thirsty Trail, Heavy Pack, Sunburn, Fox with a Specific Taste, Tummy Rumbling, Tourist Trap;
- Black Cat, Rolled Ankle, Cold Snap, Allergy Season, Bug Bites, Crow Collector, Frozen Fingers;
- Lost Map, Leeches, Stampede!, Sketchy Bridge, Trail Blazes, Wrong Turn, Fallen Branch, Mosquito Swatter;
- Gone Fishin', Bountiful Ranger Station, Predator's Den, Snake Salesman, Hikers Exchange;
- Old Trail Sign, Old Firewatch Tower, Ruins, Predator Bait, Hungry Animals, Raccoon Friend.

(Claude's chat reply said 38 of 139 earlier. These are the corrected counts, from the game's own poster list.)

**Skill Trail trait icons:** this was much bigger than Claude first said ("about 30"). Of the traits in the Skill Trails:
- only **11** show their own icon today;
- spec 76 (§5.4) wires up **28 more** whose file is already in `public/assets/traits/`, named after them;
- the rest, **103 different traits**, show their class glyph until they're drawn.

By hiker:
- **Finn:** Never Alone
- **Ellie:** Garbage Connoisseur, Furrager, Fur Trade
- **Mom:** Agility Class, Travel Planner
- **Gdog:** Artisan Chef, Efficient Crafter
- **Grandpa Wink:** Lead the Way, Artisan Smith
- **Wyatt:** Minigame Master, Game Sight
- **Cody:** Food Fiend, Bigger Belly, Water Dog
- **Pearl:** Pharaoh
- **Scarlet:** Fiery, Fireside, Fire Keeper, Beggar, Red Pack
- **Duke:** Delicate, Nose for Trouble, Middle Red
- **Brutus:** Chaotic Crafter, Lost, Confused
- **Hershal:** Guard Dog, Peacekeeper, Uplifting
- **Sinjon:** Doghouse, Pillow
- **Erin:** Recycler, Instructor
- **Anni:** Artisan Chef, Wine Expert, Plane Ticket
- **Catie:** Language Teacher, Family Gathering
- **Kai:** Hyper, Carrier Dog, Commander
- **Boss & Gracie:** Boss Mode, Double Trouble, Gracie Mode
- **Loki:** Boss Cat, Thunder God, Garfield
- **Melissa:** D1 Athlete
- **Jackson:** Paleontologist, Mother Nature, Survivalist
- **Nosework Ellie:** Truffle Hunter, Truffle Food, Nose for Trouble
- **Agility Finn:** Dogility, Heel, Speed Racer, Be Sexy
- **Madeline:** Psychologist, Family Trip
- **Ben:** Dare Devil, Brat, Willpower, Artisan Smith
- **Muffin:** Early Cat Gets the Bird, Food Finished, Catsumer, Restless
- **Mindy:** Best Friend, First Aid, Seen Some Things, Field Medic, Live Laugh Love
- **Wywee:** Trooper, Super Trooper, Dictator, LAH!, Hike and Seek, Seeker
- **Graduate Mom:** Academic Weapon, Supply and Demand, Insider Trading, Surplus Seller, Long Distance Logistics
- **Pepper:** Hidden, Teleport, Troublemaker, Always Awake
- **Goldie:** Golden Child, Golden Hand, Golden Crafter, Super Golden Crafter
- **Nathan:** Strong Starter, Software Engineer
- **Mitchell:** Soccer Player, Customer Service Voice, Knows a Guy, Wine Tasting
- **Leah:** Tiny, Chiropractic Assistant, Acts of Service
- **Prepared Wink:** Coming Prepared, No One Left Behind, Always Prepared, Follows the Instructions

**Unused files that might fit some of these** (Wyatt's pick; nothing wires them):

| Trait | File |
| --- | --- |
| Hyper | `hype-dog` |
| Strong Starter | `strong` |
| Food Fiend | `foody` |
| Furrager | `forager` |
| Language Teacher | `linguist` |
| Instructor | `teacher` or `trainer` |
| Coming Prepared, Always Prepared | `prepared` |
| Artisan Chef | `artisan-cook` |
| Garbage Connoisseur | `garbage-gut` |

**Other placeholder art:**
- the 7 morale glyphs and 19 class glyphs (drawn shapes);
- the map's stamps;
- the Woods Monster's poster (in the 10 above);
- the Traveling Trader's portrait;
- most minigame sprites.

## Checking it

**On the computer:**
1. **Daily:** open today's Daily Challenge (Dec 21 is Commando).
   - Every hiker has a Hardy badge, and the pop-up shows the Hardy steps.
   - Tomorrow's Family Reunion lets you pick. Pick, start, and the hike has that path.
   - To check the other kinds, add `?debug&day=2027-01-15` to the address (Sneak Peek, Random) or `?debug&day=2027-01-11` (Wild Card).
2. **Geocache:** play until a Geocache space.
   - Land with one hiker and with three, and compare the tiers.
   - Fill a bag first to see `Bag full`.
3. **Gallery → ART:**
   - Each section: TRAITS should show only unlocked hikers' traits.
   - Alpha Dog, Nocturnal, Trespasser and the others from §5.4 show their icons, here and on the Skill Trails.
4. **Minigame Gallery:** scroll fast and press Cocoa Counter's buttons. There should be no sip.
5. **Fly Block:** Space to swat. Watch the ring refill.
6. **Dodge → Woods Monster:** Attack: Fire tongues, then Rune circle, at Tiers I, III and V.
7. **Trading Post → Cosmetics:** no HATS.
8. **Settings → ENTER A CODE:** `SYLLABUS` (+20), then again (already used).

**On the iPhone:**
- the Daily pop-up (centered, two columns);
- the Geocache window;
- Fly Block's SWAT button and tap.

## The words

See `76-game-text.md`.
