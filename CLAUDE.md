# Hike in the Woods: project guide for Claude Code

A browser game version of a co-op card game Wyatt made for his mom. The player guides a party of 4 hikers (people, dogs, cats) up a branching trail through 3 biomes. Each hiker takes one action per phase (Morning, Afternoon, Night). Along the way they scavenge resources, craft items, survive challenges and check in at checkpoints. At the end the run is scored X out of Y.

**Who it's for:** Wyatt's mom, playing on a laptop first and a phone (landscape) later. She is not a hardcore gamer. Clarity beats cleverness: readable text, big click targets, a clear "what can I do now", and nothing lost to a misclick (confirm anything that can't be undone). Things she does often, like moving and scavenging, must feel quick and light.

## Where things are

| Path | What |
| --- | --- |
| `docs/BUILD_PLAN.md` | The phased plan. Work through it in order, one phase at a time. |
| `docs/design/01-design-doc.md` | Rules and systems. **Source of truth for how the game works.** |
| `docs/design/02-traits-and-conditions.md` | Every trait and condition with exact wording, plus the term glossary. |
| `docs/design/03-items.md` | Every item with its tier, uses, bites or durability, Quality values, effect, recipe and art. **Source of truth for items.** |
| `docs/design/04-challenges.md` | Every challenge and Trial: tier, nodes, who pays, cost, penalty and art. **Source of truth for challenge content.** |
| `docs/design/05-nights-and-weather.md` | Night events, weather, and the nodes and conditions they add. **Source of truth for nights and weather.** |
| `docs/design/06-ranger-stations.md` | Every station theme and shopkeeper, the stock, and the shop rules (Quality, prices, market, selling). **Source of truth for stations.** |
| `docs/design/07-characters.md` | The classes, the Plush family, every character and the new traits that came from them. **Source of truth for characters.** |
| `docs/design/08-overhaul-plan.md` | The gameplay overhaul (Phases 10.6–10.8 and the Phase 12 UI ideas). **Wins over the older design docs where Phase 10.6 changed them.** |
| `docs/design/09-hikers.md` | Skill Trails, party XP, morale types and the first 6 hikers' trees (Phase 10.7). The trees as data are in `docs/design/skill-trails/`. **Source of truth for hikers; wins over 07 and 08 where they disagree.** |
| `docs/design/10-minigames.md` | The vertical party GPS (preview, then turn and zoom), the GPS-greens art (Detailed pixel and Drawn 2D) and the Minigame testing tab (Phase 10.8). Its pop-up section is replaced by `20`, and Bearrels was removed (Nov 26). |
| `docs/design/11-minigames-puzzles.md` | The four puzzle minigames (Traildle, Find the Object, Remember the Path, Find the Path), the shared Line up step, and their testing-tab settings (Phase 10.8 step 2). |
| `docs/design/12-minigames-dodge.md` | Dodge, the Undertale-style animal encounter (Bees, Bear, Bear with a Sword, Bobcat, Squirrel Army, Wild Predator Stampede, and the Woods Monster boss; Ants and Bear with a Gun are in `21`), its shared attack library, tiers and levels, pacing and overlaps, the Solid + red portraits and their motion, and its testing-tab settings (Phase 10.8 steps 3, 3b, 3c, 6 and 7). |
| `docs/design/13-minigames-puzzles-2.md` | Four more puzzle and memory minigames (Trail Map, Memory Puzzle, Picture Puzzle, Thin Ice), their testing-tab settings, and the testing tab's categories (Phase 10.8 steps 4 and 6). |
| `docs/design/14-minigames-trail-blocks.md` | The passing-challenge rules, the four Trail Blocks (Chop Tree, Mine Rockslide, River Flood, Clearing Animals), Sleeping Bear and Whackoon, the fixes after Wyatt played them (including the axe, whistle and mallet), and their testing-tab settings (Phase 10.8 steps 5 to 8). |
| `docs/design/15-challenge-tiers.md` | Challenge tiers I to V: what Tiers IV and V are, the fallback rule for games without their own IV and V numbers, and which tier a challenge gets in runs, by biome and difficulty (Phase 10.8 steps 6 and 7). |
| `docs/design/16-challenge-end-screen.md` | The Challenge Passed / Challenge Failed end screen every minigame shares: the drips, the clock wipe, the title and each hiker's result (Phase 10.8 step 7). |
| `docs/design/17-minigames-lanes.md` | The lane games: Crossing (Road, River, Critter and Mixed), Train! and Rafting, and their testing-tab settings (Phase 10.8 step 7). |
| `docs/design/18-minigames-quick.md` | Six short games: Trail Blazes, Firefly Catch, Size Up, Safari, Fly Swatter and the Raccoon Shuffle challenge (made harder Nov 26), and their testing-tab settings (Phase 10.8 steps 8 and 9). |
| `docs/design/19-minigames-signs-trails.md` | Fake Trail Signs (with its rule generator), Trails, Crossroads and Rock Climb, and their testing-tab settings (Phase 10.8 step 8). |
| `docs/design/20-challenge-popup.md` | The challenge pop-up, version 3: How to play with every rule that matters (rule lines that show only when they apply), Controls, a bot playing a demo, solid tan bars, per-hiker values, and Prepare as cost cards (pick the thing, then what it does, then who gets it), plus every game's text, rules, bars and cards (Phase 10.8 step 10). **Source of truth for the pop-up.** |
| `docs/design/21-minigames-dodge-camp.md` | Bearrels removed; Bear with a Gun and Ants in Dodge; Camp Cleanup; the new Ridgeline; the Rock Climb grab fix (Phase 10.8 step 9). |
| `docs/design/22-minigame-revisions.md` | Revisions after Wyatt played step 9: Raccoon Shuffle's wider cards and bins taken away, Rock Climb's tries, top line and new look, Bear with a Gun's arming traps, faster Ricochet and Bullet Ring, Ants at Easy, and Sword Volley replacing the Sword sweep (Phase 10.8 step 10). **Wins over 12, 18, 19 and 21 where they disagree.** |
| `docs/design/23-minigames-final.md` | The last minigame batch (Phase 10.8 step 11): Sketchy Bridge, Falling Rocks, Fly Block, Squirrel Theft, Birdsong and Pack It Up; Thin Ice renamed Minefield (Dog Waste Zone) and a new crossing Thin Ice; Dodge's Eagle (three versions), Snow Leopard and Snowgirl with ice physics; and every new game's pop-up content and testing-tab settings. **Source of truth for these games.** |
| `docs/design/24-challenges-reset.md` | The challenge reset (Nov 26 evening): resource categories, one list of punishments with the backup rule, general costs, the 45 minigame challenges and 22 cost cards (no risk cards for now), what Prepare costs by category, and two new games, Spooky Ghost! and Cracked Pots. **Source of truth for challenges; wins over 04, 20, 22 and 23 where they disagree.** |
| `docs/design/25-challenges-on-the-map.md` | Challenges on the trail map: each biome's pool placed on tiles when the biome is made, the Trail Infoboard on the trailhead tile (prototype in `docs/mockups/infoboard/`), minigame challenges played from tiles with real packs, and the new costs and punishments for cost cards. |
| `docs/design/26-fixes-and-wyatt-trees.md` | The bar audit, Camp Cleanup's smaller fields and countdown, Dodge's arrows and bigger Avalanche gap, a calmer Sketchy Bridge, and Wyatt's new trees with levels within a step. **Wins over 09, 21 and 23 where they disagree.** |
| `docs/design/27-packing-screen.md` | The packing screen between hiker select and the hike (Phase 10.9): a slot machine for the starting items and resource bundles, with every rule, number, bonus and animation, the Lucky Trail Outfitters cabinet look, and the two looks over one set of rules. Prototype in `docs/mockups/packing/`. **Source of truth for packing.** |
| `docs/design/28-packing-screen-trailmate.md` | The packing screen's TrailMate look (the default): the GPS-themed device, its LCD reels and symbols, its animations and sounds, and its dark hiker-select background. Prototype in `docs/mockups/packing-trailmate/`. |
| `docs/design/29-core-loop.md` | Phase 11, the core loop: work costs Energy and moving costs Appetite, more Energy from sleep, drinks, crafters' leveled free crafting, half the map as challenges, every challenge a minigame, no starting kits (the packing machine is the whole start), the slots waiting for a press, and a run clock. **Wins over 01, 07, 24, 25 and 27 where they disagree.** |
| `docs/design/30-quick-minigames.md` | Four quick minigames that take over four cost cards: Incoming Bike!, Wrong Turn, Fallen Branch and Snagged Pack, with their tiers, pop-ups, bots and tests. |
| `docs/design/31-trailmate-item-cards.md` | The item cards in the TrailMate style: device fronts with LCD screens, walkie-talkie backs, LEDs that count uses, and the bag's small screens. Card mock in `docs/mockups/item-cards/cards.html`. **Source of truth for the item card's look.** |
| `docs/design/32-audio-system.md` | Phase 12, the sound: files and the manifest, the audio engine and its buses, the Sound settings, ambience, the music player, the wiring rules and the debug Sound tab. **Source of truth for how the game plays sound.** |
| `docs/design/33-sound-list.md` | Every sound (386): when it plays, what it is, and whether it's made. Its "When it plays" column is where to hook each one up. |
| `docs/design/34-music.md` | The music plan: 30 songs with their Suno prompts, the priority list and how the game plays them. No music files yet. |
| `docs/design/35-ui-overhaul.md` | Phase 12, the UI overhaul: four new settings, paper tags, party frames, the action wheel, using items from the pack, poster scavenging and the brush reveal, the workbench and recipe book, the night camp recap, the title, loading screens and the spotlight. Prototype in `docs/mockups/ui-overhaul/prototype/`. **Source of truth for the Phase 12 UI.** |
| `docs/design/36-phase-12b.md` | Phase 12b, the fixes and polish after Wyatt's first playthrough: one stacking scale, loading screens that wait, the TrailMate hum, night lanterns, the blurred night recap, the next-step button, the station's sign, clock wipe, radio and jukebox, bigger rangers that talk, hiker voices, more Dodge sounds, the Meadow and the Andante, Energy and the crafter perks revert. Prototype in `docs/mockups/phase-12b/prototype/`. **Wins over 32 and 35 where they disagree.** |
| `docs/design/37-item-tiers.md` | Phase 12c, items in Tiers I–V: what each tier means (Quality sets the numbers, tier sets the effect), where each tier comes from, crafting and the Quality limit, the general recipes for Tiers I–IV and the 3×3 deal, Quality for shelters and Mana for trinkets, sleep Energy per shelter, the merged Resource Pack, the renames, every item and their successors. **Source of truth for items; wins over 03, 29 and 35 where they disagree.** |
| `docs/design/38-hiker-trees.md` | Phase 12c, the Skill Trails: levels on low-tier steps, the upgrade rules, the updated trees for the first 6 hikers and new trees for Cody, Grandpa Sherman, Pearl and Scarlet. **Source of truth for hikers' trees; wins over 09 and 26 where they disagree.** |
| `docs/design/39-phase-12c.md` | Phase 12c, Wyatt's list after playing Phase 12b: 21 game and UI changes (with the Trail Infoboard's new look), Sit by the Fire, the 3×3 crafting deal, the pixel-art title screen and the packing slots' new rows. Prototypes in `docs/mockups/phase-12c/`. **Wins over 27, 35 and 36 where they disagree.** |
| `docs/design/40-music-placeholders.md` | The UNDERTALE placeholder songs (Nov 30): where each of the 15 plays (the Boreal Forest, the Alpine, each weather, and minigames by tier), the loops, the code and the tests. If a takedown notice comes, delete the `ut-*` files and their manifest entries. **Source of truth for the placeholder music; `34` is still the plan for the real songs.** |
| `docs/design/41-phase-12d.md` | Phase 12d (Dec 1): trading-card hiker cards and their Paths window, the night wheel without Use item (Sleep at the top), Biome 2 renamed the Boreal Forest, the Boreal Forest and Alpine maps, painted weather on the map, wildlife on the title, rarer caps in the resource slots with a cap bonus, and the Camp Cleanup trap fix. Pictures and prototypes in `docs/mockups/phase-12d/`. **Wins over 27, 35 and 39 where they disagree.** |
| `docs/design/42-phase-12e.md` | Phase 12e (Dec 1 evening): clearer gains and losses, Raccoon Shuffle's stat steals, Pack It Up's item blocks, crafting's reveal, the Binoculars pop-up, Sleep All, items without confirmations (drag to give, use or drop), heavier rain and a more orange heat wave, the round action wheel, the map's tools along the bottom, written-out steps with every level, four catalogue trinkets, the new Fatigued and Hungry, no Not now in scavenging, four finished steps, a snowier Alpine, loading screens in the biome's colors, hiker select's Order and Group by, cards that lift and turn, Duke and Brutus, and new trees for Mom, Gdog and Wink. Pictures and the hiker-select prototype in `docs/mockups/phase-12e/`. **Wins over 02, 35, 38 and 41 where they disagree.** |
| `docs/design/43-phase-12f.md` | Phase 12f (Dec 1, late): the Trail Post hiker cards and their hover-only holo shine, the Ranger Station's new counter (record player, a tabbed shelf of hanging tags, a caps jar, packs, and What's ahead as a corkboard), eight new biomes picked per run (no twists: only nodes, weather, a few resources and trail lines change), their maps with moving water, kayaks and boardwalks, the Cement Mixer and Taxi Service removed, Alphys for wind, the score (seven rows, P and P+), and Summit Reached and Hike Abandoned in pixel art (Wyatt's pick). Pictures and prototypes in `docs/mockups/phase-12f/`. **Wins over 03-06, 41 and 42 where they disagree.** |
| `docs/design/44-phase-12g.md` | Phase 12g (Dec 2): lifted cards that turn by their sides, the back in rows per path, trait tooltips on the list cards, hiker select's one row per category with the circle strip, Show locked and the sidebar, no highlighted text, crafting's reveal with CONTINUE (and a setting to skip it), crafting any tier up to the crafter's with the Energy paid after, one trinket recipe, the map tools that move and toggle, the station's trimmed icons and scrolling shelf, more challenge variety, the new biomes' ambience, the Andante in the repo, five new hikers (Hershal, Sinjon, Erin, Anni, Catie) with Happy and the new Inspired, and the level-up reel. Pictures and prototypes in `docs/mockups/phase-12g/`. **Wins over 09, 38, 42 and 43 where they disagree.** |
| `docs/design/45-biome-songs.md` | The biome songs and the menu song (Dec 2): Wyatt's songs for the Boreal Forest, High Desert, Lava Lands, Oregon Coast and Marshland (each with a Day and a Night), and Forest Loop on the title; their loops, where each plays, and Ruins retired. **Wins over 34 and 40 for these songs.** |
| `docs/design/46-menu-and-trail-passes.md` | The menu, trail passes and hike slots (Dec 3): Who's Hiking? with trail passes (stamp, fly-off, white flash), each pass's record and 3 hike slots, the save code, the trail-map menu (scrolling stills, hopping hikers, biome fades), the colored buttons, How Do You Hike? and Pick a Trail Slot. Prototype in `docs/mockups/menu/`. **Replaces the pixel-art title (39, section 24) and the single autosave.** |
| `docs/design/47-opportunities-and-new-challenges.md` | Opportunities, new challenges and the card reveal (Dec 4): the end screen's real changes, the shortfall penalty (replaces the backup rule), Fly Swatter's per-fly cost, Fall conditions, the "!" + deal + flip reveal with tier card backs and stings (Split Path deals two), It's Showtime! and Spookwave, opportunities rebuilt (everyone plays, own winnings, one use each, the prize ladder; six minigames, six one-button, Hot Springs with 3–8 soaks), seven new challenges, three biome reskins, ice and hot Dodge floors, biome-only cards; the station engine; section 15: Chaotic Crafter backs, skill-tree level looks, deleting slots, the encounter button, Mystery spaces. |
| `docs/design/48-hikers-games-and-gallery.md` | New hikers, ten new games and the Gallery (Dec 5): the classes now (Challenger, Academic, Moneymaker, Controller; Watcher folded into Support), two-path hikers and Tier 4 steps, Energized as stacks that pay Energy first, ten hikers' paths, the Tier IV phone apps, changes to the Dec 4 games (Honey Beekout, Abandoned and Bountiful Ranger Stations, Coastal Cliff's run, Gone Fishin', the new Citro Tub…), the bear jumpscare, the trailcam night window, ten new games (Cairn Stacker, Raccoon Cards, Cocoa Counter, Campfire Sing-Along, Berry Patch, Ember Watch, Hailstorm, Corral, Logjam, Trail Gauntlet) and the Gallery's Minigames tab. |
| `docs/design/49-tutorial-gallery-and-rewards.md` | The tutorial and more (Dec 5, evening): the Gallery chooser and the Art poster wall (seenCards), the TrailMate STOP in the Minigame Gallery, locked/WIP hikers and Character Keys, the Team Builder, Hiker Dice, reward crates after challenge spaces, extreme challenge spaces, the 55 posters with version posters and the cards renamed to their titles, ribbon fixes, and the tutorial (Ranger Finn, lessons, steps, highlights, the progress rail). |
| `docs/design/50-gallery-mode-fixes-and-new-looks.md` | Dec 6: the Minigame Gallery as its own mode (hiker pick, no tabs, a tile per variation with posters, MORE SETTINGS for all), the strip's current-first order, the Memory Puzzle swap fix, station crafting in its own window, the workbench's Tier I and +2 flips, balance for Memory Puzzle, Ember Watch, Honey Beekout, Bountiful Ranger Station, Cairn Stacker and Floor Is Lava, Cocoa Counter rebuilt (four kinds and pots), Sing-Along's instruments, Coastal Cliff's alternating run, Dodge's magma floor, and new looks for ten games (mock-ups in docs/mockups/dec6/). |
| `docs/design/51-past-hikes-pop-up-shops-and-trail-signs.md` | Dec 6 evening: the summit screen's frozen-first-frame fix, Past Hikes in the Gallery (every finished hike on its pass, replayable) and a safe end screen, the Merchant as a moving pop-up Ranger Station (one per biome, a version per ranger), the Traveling Trader's 3 trades, big shop icons on tiles, shop stock above the biome's tier at Quality 3+, the Trail Sign and Overlook made to work, a calmer hot floor, the Painted Hills' desert songs, and the Tier IV app icons (mock-ups in docs/mockups/dec6-evening/). |
| `docs/design/52-gallery-dodge-biome-games-and-muffin.md` | Dec 6 evening, part 2: the Gallery's portrait-only hiker pick, the grid keeping its place, Dodge as one tile with a creature picker plus a Dodge chip (the Woods Monster too), Dodge's sand floor and dimmer hot floor, five biome games (Leaf Search, Leaf Raker, Pile Jump, Beach Glass, Cliff Dive), Rope Swing's power bar, Floor Is Lava's rocks and enemies, Cocoa Counter's free movement and batch brewers, and Muffin's Scavenger and Hardy paths. |
| `docs/design/53-dec-7-fixes-games-and-dodge-weather.md` | Dec 7: eight bugs, the map tools strip anywhere and hideable, a shorter in-hike Settings, Shift-drag stacks, the caps target near 20, the Merchant's selling and restocks, Dodge's spotted sand in clumps and its weather (rain, wind, snow, heat), Bountiful Ranger Station, Logjam, Train! and Berry Patch reworked, Pile Jump's birds, Leaf Raker for the party, big leaves and stones, the Woods Monster's surprise, Cocoa Counter for the party, Wink's step and two trinkets (mock-ups in docs/mockups/dec7/). |
| `docs/design/54-difficulty-storm-and-food.md` | Dec 7, part 2: the food audit (eleven foods, Butterfinger to Tier I), four levels (Easy, Medium, Hard, Black Diamond) picked on How Hard? with its trail map, 2- or 3-biome Easy and Medium with length scoring, per-level knobs and injury limits, the Storm as clouds and Lost, Black Diamond scored in rows climbed, How the Hike Went (the hike graph), smaller sun spots, and the rules for building with levels (mock-ups in docs/mockups/dec7b/). |
| `docs/design/55-medium-fixes-caps-and-the-shop.md` | Dec 7, part 3: fixes after Medium (coast waves along the coast, Abandoned Ranger Station on one screen with spare keys and safe hiding, injury ✕ markers, pack counts while dragging, caps and crafting targets, the graph's lines, the results table and turn by turn, Rock Climb's poster), golden and prismatic caps, and the Trading Post: its own screen and background, a vending machine in a purple-and-red swirl (hiker packs and keys, key costs by rarity, the Lucky Pack leaning rarer), opening packs to Wyatt's suspense choir with rarity glows, golden and prismatic card art, hats with a Hat Fitter, flags, table skins, token rings, device colors and pass covers (mock-ups in docs/mockups/dec7c/); Part C: Skill Trails for Mindy, Wywee, Graduate Mom, Pepper and Goldie (Pepper and Goldie Legendary), and the plush rule. |
| `docs/design/56-custom-black-diamond-and-shop.md` | Dec 8: Custom mode (the Custom Hike window's eight tabs, twists and helpers with a golden caps multiplier, state.custom and difficultyOf, switching minigames and items off, the hardness score, half golden caps, presets); the new Black Diamond (one long Nightmare Lands biome, burned: Abundance drains double; three areas, The Ashes/Embers/Blaze, Tier III/IV/V, more fiery each; smog every afternoon and night in the last; the storm catching up at each area; party starts at Level 3 with 6 points; Endless past the summit; fire walls in Dodge; three music tracks in 56-black-diamond-music.md; fixedTiers, stage); the Shop (player colors in place of token rings, picked in Hiker Select, animated ones in prismatic caps with a shine on Gold, Holographic and Prismatic; eighteen new flags, three animated; no choice packs, a 4 × 3 machine; repeats pay as they're revealed; a cooler Prismatic card and gold or prismatic portraits in the game); plush traits off at Very Low Stuffing (5). Mock-ups in docs/mockups/dec8/. |
| `docs/design/57-minigame-changes.md` | Dec 8 balance pass: Abandoned Ranger Station's bear footsteps (distance, pan) and an easier bear at Tiers I–II; pixel art for both stations (a baked floor layer and furniture sprites; torn for Abandoned, dusty for Bountiful); Rope Swing grabs anywhere and slides, red tops slip from Tier III; Berry Patch's per-hiker colors and goals, one party clock, grass that really hides, a black bear that eats only spares; Corral resets the foxes after a catch; Floor Is Lava's new ledges after a pass; new birds every dive; Rafting overhauled (free steering, logs, branches, whirlpools, chutes, new art); Snagged Pack's spots, colored spots, MAX/MIN and fill-every-cell; Birdsong's chirps, the extra-notes fix and decoys; Trail Gauntlet removed. |
| `docs/design/58-hikers-unlocks-and-crafters.md` | Dec 9: trees for Nathan, Mitchell, Leah and Prepared Wink (treesDec9.ts; repeatable levels; ItemInstance.madeBy); Wywee's third tree, Madeline's Therapist, Wyatt's Game Sight, Grandpa Wink's Architect tree (in place of Packer), Erin's Recycler; Entertainer only for Morale (Pharaoh to Support); upgrade words from learned levels (no _TOP in words); at least min(level, 5) skill points; 5 crafts of a tier teach the next (hiker.crafted); unlocks kept on pass.unlocks (Golden card: a P; Prismatic: 3 repeats, starters in packs; new Nightmare card: a Black Diamond summit; Golden, Diamond, Black Diamond, Prismatic flags; Prismatic, Golden, Nightmare TrailMates; PastHike.minigameFails, record.tierVWins); eight gem colors with shine; minigames in party colors (useMinigameColor); Rafting paddle strokes, Snagged Pack fill from Tier III and the answer after a fail, Berry Patch's any-color picking with recoloring on a catch; the Nightmare card's pixel fire. Mock-ups in docs/mockups/dec9/. |
| `docs/design/59-injuries-slots-and-black-diamond.md` | Dec 10: the injury flash (a small strip: the cause's icon and a line) with Wyatt's sounds (hurt.crack, hurt.grunt, hurt.groan); Black Diamond's 3 party injuries (fill, knock out, one back each area); the 3-2-1 count-in (countIn); the demo-mute fix and a gallery sound gate; Fallen Branch as a team (a log each, one clock, a gliding needle, binding only off the bar); the first spin's lag (a pre-made greens sheet); click to claim and hiker-first in packing; at least as many reels as items owed; prices without NEED; repeats that pay a little or cash in (the Mini Pack cashes in both); the Nightmare card by area (20, 10, free); Black Diamond, Double Black Diamond and Nightmare Conqueror flags; eight brighter solids and four weather colors; the Fire Flower's pixel look; item numbers in color (effectiveNumbers); tan empty slots; Black Diamond's Appetite a day; P at 3/5; XP for removed or skipped challenges. Mock-ups in docs/mockups/dec10/. |
| `docs/design/60-phone-controls.md` | Dec 10: phone, part 1. How are you playing? (Computer/Phone, every launch) and Phone mode (useDevice, in place of every pointer: coarse guess); turn sideways; iPhone Home Screen (manifest, icons, the tip, safe areas, no zoom); minigames on a phone layer, full height with side strips; the kit (sticks fixed or float, buttons, toggles, gestures, virtual keys, PhoneScheme); the pop-up's phone layout with per-device Controls and a remembered switch; every game's touch controls (flashlights FINGER/STICK, Dodge STICK/DRAG, Incoming Bike's swipes and combos, Rock Skipping's swipes); touch ways for the trail and menus (long-press info, pinch, cancel buttons, the stack handle, Click→Tap). Part D: the phone layouts planned for next. |
| `docs/design/61-play-together-test.md` | Dec 11: multiplayer, part 1, the test. Play Together in the main menu's Settings → TESTING (and `#debug-together`): HOST or JOIN in the split look, a room code (a word and a number), joining, the lobby with each player's card and the link chip (same computer, Wi-Fi, internet or relay, and the ping), lost connection; `src/net/` (roomCode, protocol, transport with memoryPair, localLink over BroadcastChannel, peerLink over PeerJS, session reducer, ping, smooth, linkKind); the test, Dodge's box with nothing to dodge, each computer running its own hiker and drawing the other's see-through, smoothed 100 ms behind; the pretend player. Nothing saved. Mock-ups in docs/mockups/dec11/. |
| `docs/design/62-posters-covers-and-colors.md` | Dec 11: ten posters (Rattlesnake, Berry Patch, Hailstorm, Corral, Pile Dive, Cliff Dive, Leaf Raker, Snagged Pack, Logjam, Fossil Dig); Pile Jump renamed Pile Dive (id kept); How are you playing? in the split look with pixel icons (PixelIcon); nine animated pass covers drawn as layers (CoverArt, cvArt): Aurora, Galaxy, Ocean, Campfire, Snowfall, Lava Lamp to buy, and Golden (10 summits), Prismatic (every biome) and Nightmare (3 Black Diamond summits) to earn; Rain as Downpour, the new Thunderstorm, Heat Wave as Mirage. Mock-ups in docs/mockups/dec11/. |
| `docs/mockups/*.dc.html` | UI mockups (layout, sizes, colors). Reference only; see `docs/mockups/README.md`. |
| `docs/ASSETS.md` | What every art file is, and what art is still missing. |
| `tools/audio/` | The Python that made the sounds (optional, not part of the build). Python 3, numpy, scipy, ffmpeg; `python3 render.py` remakes the sounds. |
| `assets/` | Original art and fonts. Copy what the game uses into `public/assets/`. All hikers use the placeholder portrait for now. |

When the design docs and this file disagree, the design docs win. When the docs are silent or ambiguous, **ask Wyatt. Don't invent rules.** Put a temporary rule in `src/config/balance.ts` with a `// TODO(wyatt):` comment and list it in your summary.

## Stack

- TypeScript (strict), Vite, React 18, plain CSS (CSS modules or one stylesheet per component).
- Vitest for tests.
- No backend. The game saves to `localStorage`.
- Deployed to GitHub Pages by a GitHub Action on every push to `main`.

Commands, once Phase 0 sets them up:

```
npm install
npm run dev        # local dev server
npm test           # vitest (SLOW_TESTS=1 npm test for every sample)
npm run build      # production build
npm run lint
```

## Architecture rules

1. **The engine is pure and separate from the UI.**
   - `src/engine/` has no React, no DOM and no `Math.random`.
   - The whole game is one serializable `GameState`. Every change goes through `applyAction(state, action) => state`.
   - The UI only reads state and dispatches actions.
   - This is what makes autosave, undo, tests and replaying a bug possible.
2. **All randomness comes from a seeded RNG stored in the state.** The same seed and the same actions must give the same game.
3. **Every tunable number lives in `src/config/balance.ts`.** Costs, thresholds, odds, rarity weights, XP, tree size and so on. The design doc lists these as "adjustable settings from day one". No magic numbers in engine code.
4. **Content is data.**
   - Traits, conditions, items, scavenge card types, challenges, night events, objectives, biomes and characters live in `src/content/` as typed data.
   - Trait and item effects plug into engine **hooks** (for example `modifyMoveCost`, `onScavengeDraw`, `onStartOfDay`, `onCraft`). They are never `if (trait === 'Leader')` checks scattered through the engine.
   - Set up the hook points early, even before most traits exist.
5. **Use the glossary's exact terms** (Energy, Appetite, Morale, phase, action, free action, alone, adjacent, Luck, chance, tile, node, line, checkpoint, Abundance, caps) in code names and UI text. Write UI text in gender-neutral language.
6. **Placeholder content is marked.** Anything you make up to test with gets `placeholder: true`, so Wyatt's real content can replace it cleanly.
7. **Saves are versioned.** `GameState` has `saveVersion`. Bump it when the shape changes and either migrate old saves or discard them gracefully. Never crash on an old save.
8. **Fixed stage, scaled to fit.**
   - The game screen is laid out on a 1600×1000 logical stage, the same size as the mockups, and scaled to fit the window with letterboxing.
   - This keeps the layout identical on laptop and phone landscape.
   - The map area inside it scrolls and zooms.

## Look and feel

The art direction is modern national-park-poster art (Olly Moss style) with a light Oregon Trail pixel touch:
- layered flat-color landscapes with slow parallax;
- Wyatt's pixel halftone texture;
- slowly rotating sunburst rays behind scavenge cards;
- dark translucent panels, with a blur for pop-ups;
- pixel fonts for headings and numbers, and a clean sans for body text.

The shared UI rules for collapsible panels, slots that grow, and motion are in `docs/BUILD_PLAN.md` under "UI patterns". Respect `prefers-reduced-motion`.

| Token | Value |
| --- | --- |
| Panel background | `rgba(29,34,32,0.9)`; page `#1D2220` |
| Text / muted | `#F1EADB` / `#C9C2B2`, `#9C9585` |
| Accent gold | `#E9B44C` |
| Trail (yellow) / Utility (green) / Morale (purple) | `#F2B950` / `#9CC3A8` / `#CDA6EE` |
| Condition rings: positive / negative / threshold state / injury | `#7FC29B` / `#E5624A` / `#E9B44C` / solid `#E5624A` |
| Rarity: Common → Mythic | `#C9C2B2`, `#7FC29B`, `#E9B44C`, `#CDA6EE`, `#F0875A`, `#7FD3E6` |

Fonts (in `assets/fonts/`):
- **Edit Undo:** headings, labels, numbers.
- **Edit Undo Dot:** big stat readouts.
- **Game Quotes:** the `?` and `!` glyphs on Wild and Choice cards, ×2/×3/+N badges, and other punchy callouts. Wyatt's license covers web use.
- **DM Sans** (Google Fonts): body text.
- **Pixelify Sans** (`@fontsource/pixelify-sans`): the text on the TrailMate item cards (`31-trailmate-item-cards.md`) and the kind line on the Trail Infoboard's posters (`39-phase-12c.md`, #2). Also the menu's and the parchment windows' small labels, and the trail passes (`46`).
- **Silkscreen** (`public/assets/fonts/silkscreen-latin-400-normal.woff2`, OFL): the pixel-art title screen's menu only (`39-phase-12c.md`, section 24).
- **Alfa Slab One** (`@fontsource/alfa-slab-one`): the station's name on its sign at check-in (`36-phase-12b.md`, section 6), and the Trail Post hiker cards' name banner and sheet header (`43-phase-12f.md`, section 1). Also the menu's title, its buttons and the parchment windows (`46`).
- **Bitter** (`public/assets/fonts/bitter.ttf`, OFL): the rest of the Trail Post hiker cards' text (`43-phase-12f.md`, section 1).

Which font for what:
- **Edit Undo** for short text people read at a glance: names (including item card names), labels, buttons, numbers, and all shopkeeper or ranger dialogue.
- **DM Sans** only for longer descriptions and rules text.

## Writing style

Player-facing text (cards, buttons, tooltips, dialogue) is short and plain. Follow this from Phase 10 on (Nov 14 update):
- Say what the player does or gets ("Pick an item." "Gain 2 Morale."), not how the rule works inside. Full explanations can go in a rules screen later.
- Use one word for one thing everywhere: Appetite, Energy, Morale, Abundance, tile, node, hiker, caps.
- No code-like wording: no "trigger", "proc", "on use", "X%" placeholders, or square brackets in player text.
- If a line doesn't help the player decide something, cut it.
- Keep numbers on cards; keep explanations off them.

## How to work

- Do one phase at a time. Start each phase in plan mode, confirm the plan, then build.
- Before a phase starts, read that phase's "Ask Wyatt first" list and ask any question that blocks you.
- Engine work comes with Vitest tests: costs, thresholds, draws with a fixed seed, and save/load round-trips.
- Running the checks:
  - While working, run only the tests for the folders you changed: `npx vitest run <folder>` (for example `npx vitest run src/minigames/rafting`).
  - Run the full `npm test`, `npx tsc -b` and `npm run lint` once, before opening each PR.
  - `npm test` runs two Vitest projects: "logic" (everything outside `src/ui` and `src/audio`, sharing modules between files) and "ui" (`src/ui`, `src/audio`, each file with fresh modules). A test that keeps module state belongs in "ui".
  - The slowest tests check a few samples; `SLOW_TESTS=1 npm test` runs every sample. Run it before changing what those tests cover.
- End each phase with:
  - a short summary of what's playable now;
  - every `TODO(wyatt)` you added;
  - how to try it.
- Commit at sensible points on a branch per phase (`phase-3-game-screen`) and open a PR when the phase is done.
- Keep a dev-only debug panel (toggle with backtick). It should set the seed, give resources, jump phases, reveal the map, and set stats. It's how Wyatt will playtest and balance.
