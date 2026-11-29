# UI mockups

These files are the source of the design canvas Wyatt and Claude made ("Hike in the Woods — UI Concept"). They are written in a canvas markup format, not React. Treat them as a detailed spec for layout, sizes and colors, not as code to copy.

- **Images won't load.** The `/_blob/...` URLs pointed to the canvas's private storage. The constant names next to each URL say what it is: `BG.forest`, `R.wood`, `POR.ellie`, `BACK.tool` and so on. The matching files are in `/assets`; see `docs/ASSETS.md`.
- **Reading the markup:**
  - Data and computed layout values are in each file's `renderVals()` script at the bottom.
  - `{{name}}` in the markup reads one of those values.
  - `<sc-for>` is a loop.
  - `<sc-if>` is a conditional.
  - `<dc-import name="X">` embeds another file as a component.
- **Screenshots:** ask Wyatt for PNGs of each board, and save them next to these files as `Main.png`, `Scavenge.png` and so on.

| File | Board |
| --- | --- |
| `Main.dc.html` | The game screen, landscape 1600×1000: collapsible panels (trail log shown minimized), Backpack-expanded bag |
| `Scavenge.dc.html` | The scavenge pop-up: translucent, blurred, bonuses hidden behind a pill |
| `ScavengeMods.dc.html` | The same pop-up with the bonuses pop-over open |
| `Backdrops.dc.html` / `Backdrop.dc.html` | Land layers for each biome with the phase skies (morning, afternoon, night), and the backdrop component used by `Main` |
| `NightLandscape.dc.html` | A full-size night landscape: stars, moon, dimmed land |
| `ItemCard.dc.html` | The item card component, with the final front layout (Nov 7) |
| `ItemCardAnatomy.dc.html` / `ItemCardAnatomy.png` | The labeled reference for tool, clothes and food cards: art, title, type, effect, tier numeral, Quality diamonds and the uses, durability or bites counter |
| `ItemCardsArt.dc.html` / `ItemCardArt.png` | 12 real item cards with their art |
| `ItemCards.dc.html` | Item card backs built from layers |
| `ScavTypes.dc.html` | Gallery of every scavenge card type and rarity |
| `ScavCard.dc.html` | The reusable square scavenge card |
| `Challenge.dc.html` / `ChallengeParty.dc.html` / `ChallengeOpportunity.dc.html` | Challenge pop-up: each-hiker and whole-party versions (red), and an opportunity (blue) |
| `Wonder.dc.html` / `WonderRewards.dc.html` / `Wonder.png` | The Wonder pop-up (purple, 1400×956): goals and rewards before the goals are met, and the reward picking after |
| `NightEvent.dc.html` | The night event side window (Phase 6): midnight-blue ribbon, creature art, one line per hiker hit |
| `Weather.dc.html` / `WeatherIcons.dc.html` | The weather change screen (Phase 6, Snow shown), and the 5 animated weather icons plus the 3 new nodes. Copy the icons' SVG and keyframes from `WeatherIcons.dc.html` |
| `Station.dc.html` / `StationAhead.dc.html` | The ranger station (Phase 9): the room, the shopkeeper, the counter and the hikers' packs; and the same screen with "What's ahead?" open |
| `Kit.dc.html` | Visual kit: tile states, tokens, special icons, bars, condition icons, palette |
| `Ic.dc.html` | Stroke icon set (SVG paths), including binoculars, chat, trendUp and trendDown for the station |
| `Px.dc.html` | Old pixel icon component (unused) |
| `illustrated-map/` (Phase 10.5) | JPEG boards for the illustrated map: `MapTopDown.jpg` (the chosen look, mid-run), `MapTrailLines.jpg` (path types, walked colors, the route view), `MapTileLooks.jpg` (look **A, dark glass**, is chosen), `MapLayers.jpg` (the land layer by layer, and the stamp kit), `MapIdeas.jpg` (night, rain, snow) `MapTilted.jpg` (not built) and `MapEdge.jpg` (Phase 10.6: the paper map on a wood table, with the section box and compass printed in its corners). `look/` has full-size renders of the land on its own to match, plus `edge-table.jpg` (the chosen edge) and `edge-clouds.jpg` (the edge Wyatt didn't pick, for comparison). Made by the prototype in `docs/design/illustrated-map/reference/` |
| `skill-trails/` (Phase 10.7) | JPEG boards for the Skill Trails window: `skill-trails-window.jpg` (look **A, trail map**, the chosen one) and `skill-trails-legend.jpg` (badge shapes, new trait or upgrade, the three trail states, and the morale types with the Morale bar forecast) |
| `minigames/` (Phase 10.8) | JPEG boards for Bearrels in the GPS greens: `1-playing-gps-pixel.jpg` and `2-playing-gps-drawn.jpg` (playing on the turned GPS in each version), `3-bear-poses.jpg`, `4-aiming-and-firing.jpg`, and `5-pixel-assets.jpg` and `6-drawn-assets.jpg` (the parts). Kept from earlier: `4-vertical-gps-preview-then-turn.jpg` (the vertical GPS in the pop-up, its preview and the turn; option B), `7-game-states-reference.jpg` (the order of Bearrels' states) and `8-testing-tab-reference.jpg` (the testing tab) |
| `minigames/puzzles/` (Phase 10.8 step 2) | PNG boards at 1280 × 960 (4× the 320 × 240 scene) for the four puzzle minigames: `1-line-up.png`, `2-traildle.png`, `3-find-object-still.png`, `4-find-object-windy.png`, `5-find-object-dark.png`, `6-remember-path-watch.png`, `7-remember-path-repeat.png`, `8-find-the-path.png` and `9-find-the-path-fog.png`, plus the fixes after testing: `10-traildle-fit.png`, `11-find-object-dark-windy.png`, `12-find-object-round-card.png`, `13-remember-path-ranger-enters.png`, `14-remember-path-start-below.png` and `15-find-path-hidden-after-run-out.png` |
| `minigames/dodge/` (Phase 10.8 steps 3, 3b, 3c, 6 and 7) | PNG boards at 1280 × 960 for Dodge: `1-bees.png`, `2-bear-with-a-sword.png` and `3-hit-switch-joystick.png`, plus the second batch of animals: `4-bear.png`, `5-bear-claudes-ideas.png`, `6-bear-with-a-sword.png` (claws, jabs and poke-ups), `7-bobcat.png`, `8-squirrel-army.png` and `9-stampede.png`; and the tuning pass: `10-bear-shout-claws-hug.png`, `11-sword-wave-thrown.png`, `12-bobcat-stalk-zigzag.png`, `13-squirrel-scurry-nuts.png`, and the Woods Monster in `14-woods-monster-fire.png` and `15-woods-monster-ritual.png`; and the solid portraits (step 6): `16-portraits.png`, `17-in-game-bear-solid.png`, `17-in-game-bees-solid.png` and `17-in-game-monster-solid-red.png`; and step 7: the Woods Monster's `18-woods-monster-long-arms.png` and `19-woods-monster-glare.png`, and `20-portrait-motion.gif` (the float and the idle bob) |
| `minigames/puzzles-2/` (Phase 10.8 steps 4 and 6) | PNG boards at 1280 × 960 for the third batch of minigames: `1-trail-map.png`, `2-trail-map-hikers.png`, `3-memory-preview.png`, `4-memory-play.png`, `5-memory-tier-3.png`, `6-picture-puzzle.png` and `7-thin-ice.png`; and after the playtest (step 6): `8-trail-map-signs.png`, `9-memory-clock.png`, `10-picture-photos.png` and `11-picture-photos-all.png` |
| `minigames/trail-blocks/` (Phase 10.8 steps 5 to 8) | PNG boards at 1280 × 960 for the new challenges, step 1: `0-board.png` (all six at a glance), `1-chop-tree.png`, `2-mine-rockslide.png`, `3-river-flood.png`, `4-clear-animals.png`, `5-sleeping-bear.png`, `5b-sleeping-bear-awake.png` and `6-whackoon.png`. Step 7 replaced `1-chop-tree.png` to `4-clear-animals.png` and `6-whackoon.png` with Wyatt's new art (and added `1b-chop-tree-strike.png`); step 8 added `chop-tree-axe.gif`, `clear-animals-whistle.gif` and `whackoon-mallet.png` |
| `minigames/0-board-minigame-changes.png` (Phase 10.8 step 6) | The overview of the changes after Wyatt's playtest: solid portraits, Easy bees, Trail Map signs, Memory's clock, Picture Puzzle's photos and Whackoon's Colors mode |
| `minigames/end-screens/` (Phase 10.8 step 7) | The shared end screen: `challenge-passed.png` and `challenge-failed.png`, the moving transitions in `challenge-passed.gif` and `challenge-failed.gif`, and stills of the clock wipe (`challenge-passed-wipe.png`) and the drips (`challenge-failed-drips.png`) |
| `minigames/lanes/` (Phase 10.8 step 7) | The lane games: `1-road-crossing.png`, `2-river-crossing-mix.png`, `3-critter-crossing.png`, `4-train.png`, `5-train-fog.png` and `6-rafting.png` |
| `minigames/0-board-end-screens.png`, `0-board-fixes.png` and `0-board-lanes.png` (Phase 10.8 step 7) | Overviews of the end screens, the step-1 fixes with Wyatt's new art, and the lane games |
| `minigames/quick-games/` (Phase 10.8 step 8) | The quick games: `1-trail-blazes.png`, `2-firefly-catch.png`, `3-size-up.png`, `4-size-up-reveal.png`, `5-safari-parade.png`, `6-safari-question.png`, `7-safari-night.png`, `8-fly-swatter.png`, `9-raccoon-shuffle-show.png`, `10-raccoon-shuffle-swap.png` and `11-raccoon-shuffle-night.png` |
| `minigames/signs-trails/` (Phase 10.8 step 8) | Fake Trail Signs, Trails, Crossroads and Rock Climb: `12-fake-signs-rules.png`, `13-fake-signs-sign.png`, `14-fake-signs-wrong.png`, `15-fake-signs-rules-hidden.png`, `15b-fake-signs-mixed-ends.png`, `16-trails-switchbacks.png`, `17-trails-off.png`, `18-crossroads-arrows.png`, `18b-crossroads-wrong.png`, `19-crossroads-walk.png`, `20-rock-climb-aim.png` and `21-rock-climb-leap.png` |
| `minigames/challenge-popup/` (Phase 10.8 steps 9 and 10) | The pop-up, version 3: **`prototype.html`, a working prototype to match** (open it in a browser), and its screenshots `v3-1-start.png`, `v3-2-pick.png`, `v3-3-what.png`, `v3-4-who.png`, `v3-5-filled.png` and `v3-6-small-hidpi.png` (the scanline fix); and Raccoon Shuffle's cards before and after the step 9 fix (`raccoon-cards-before.png`, `raccoon-cards-after.png`) |
| `minigames/final-games/` (Phase 10.8 step 11) | Sketchy Bridge (`40`), Falling Rocks (`41`), Fly Block (`42`), Squirrel Theft's intro and gallery (`43a`, `43b`), Birdsong's listening and answering (`44a`, `44b`), Minefield (`45`), the new Thin Ice (`46`), Pack It Up (`47`), and Dodge's Eagle, Toupeeagle, Freeagle, Snow Leopard and Snowgirl (`48` to `52`), with their portraits (`53-dodge-portraits.png`) |
| `minigames/new-challenges/` (Phase 10.8 step 12) | Spooky Ghost! (`54-spooky-ghost.png`) and Cracked Pots (`55-cracked-pots.png`) |
| `minigames/fixes-nov-26-evening/` (Phase 10.8 step 12) | Dodge's Comb-Over arrows (`56`), the bigger Avalanche gap (`57`) and Camp Cleanup's countdown (`58`) |
| `infoboard/` (Phase 10.8 step 12) | **The Trail Infoboard: `prototype.html`, a working prototype to match** (open it in a browser), and its screenshots `ib-1-start.png` to `ib-6-reveal.png` (start, hover, the acorn, a new poster pinned, picking a poster, the reveal) |
| `packing-trailmate/` (Phase 10.9) | **The packing screen's TrailMate look, the default: `prototype.html`, a working prototype to match** (open it in a browser; the top-right buttons force every bonus), and its screenshots `00-boot.png` to `20-drawers-open.png` in order (`19` is the card preview, `20` the drawers) |
| `packing/` (Phase 10.9) | **The packing screen's Lucky Trail Outfitters cabinet: `prototype.html`, a working prototype to match**, and its screenshots `01-items-start.png` to `20-drawers-open.png`, in the same order as TrailMate's. Phase 11 re-took them all with a press before each free spin, and added `00-press-to-start.png` and `12a-resources-press.png` (TrailMate's set too) |
| `minigames/quick-games-2/` (Phase 11) | The four quick games that replace cost cards: Incoming Bike! with keys (`59`) and phone swipes (`60`), Wrong Turn (`61`), Fallen Branch (`62`) and Snagged Pack (`63`) |
| `item-cards/` (Phase 11) | **The TrailMate item cards: `cards.html`, a mock to match** (open it in a browser): fronts, walkie-talkie backs, LEDs, an unrolled card and the bag's small screens. `board.png` is a picture of it; `board-fronts-2x.png` is the fronts, bigger |
| `minigames/revisions-nov-26/` (Phase 10.8 step 10) | Raccoon Shuffle's wide cards and take-away (`33`, `34`), Rock Climb's aim, fall and top (`35a` to `35c`), Bear with a Gun's arming traps, Ricochet and Bullet Ring (`36` to `38`), and Sword Volley (`39-sword-volley.png`) |
| `minigames/dodge-new/` (Phase 10.8 step 9) | Bear with a Gun (`22-gun-aimed-shot.png` to `25-gun-rapid-fire.png`), Ants (`26-ants-lines.png` to `29-ants-hill.png`), Camp Cleanup (`30-camp-cleanup.png`, `30b-camp-cleanup-crash.png`), the new Ridgeline (`31-ridgeline.png`) and the Rock Climb grab (`32-rock-climb-grab.png`) |
| `ui-overhaul/` (Phase 12) | **The UI overhaul: `prototype/index.html`, a working prototype to match** (serve the folder and open it; hash links such as `#main`, `#scav`, `#craft-tm`, `#night`, `#title`, `#load` and `#trans` jump to a screen), and its 27 screenshots `01-main-wheel.png` to `27-doors-open.png` (the table at the end of `35-ui-overhaul.md` says what each is). `stone-square-wyatt.png` is Wyatt's stone square, the reference for the Mountain brush cover |
| `phase-12b/` (Phase 12b) | **The fixes and polish after the first playthrough: `prototype/index.html`** (serve the folder and open it; `#night-map`, `#night` and `#trans` jump to the night lanterns, the recap and the check-in), its 13 pictures `01-night-lanterns.png` to `13-ranger-talking.png`, and two pictures of the game before it (`ref-current-pack-dots.png`, `ref-current-night.png`). The table at the end of `36-phase-12b.md` says what each is |

**Geometry from `Main.dc.html`**
- Hexes are 112×128.
- The left party panel is 288 px wide, from y 120 to 984.
- Map coordinates use `PX(x)=760+(x-460)*1.6` and `PY(y)=760+(y-545)*1.6`, which map a design grid onto the stage.
| `TraitBadges.dc.html` / `TraitBadges.png` | Trait badges (Phase 10a; icons in the type's ring color since the 10b polish update): diamonds for always-on traits, circles for usable ones, their states, the hiker panel's badge row and hover window, the Abilities panel, and the trait warnings |
| `HikerCards.dc.html` / `HikerCards.png` | The hiker card (Phase 10b), front and back, 300 × 420 |
| `HikerPortraits.dc.html` / `HikerPortraits.png` | Every portrait in its card window, with the forest and pixel-pattern background (Phase 10b) |
| `HikerSelect.dc.html` / `HikerSelect.png` / `HikerSelect-background.png` | The hiker selection screen (Phase 10b): spots, the list, and the darker animated background (family update) |
| `HikerSort.dc.html` / `HikerSort.png` | The selection list sorted, with group ribbons (Phase 10b) |
| `SortRibbons.dc.html` / `SortRibbons.png` | Every sort's ribbons, the FAMILY sort's included (Phase 10b family update) |
| `LevelUp.dc.html` / `LevelUp.png` | The level-up screen (Phase 10b), replacing the 10a placeholder window |
