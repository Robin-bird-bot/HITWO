# 43. Phase 12f: Trail Post cards, the station's new counter, eight new biomes, and the score

Wyatt's picks from three rounds of concepts on December 1, and two Biome 3 options he added after (the UI Concept canvas, "Phase 12e concepts" and its Round 2 and Round 3 rows):
- **The hiker cards** become the **Trail Post** stamp, with his changes from rounds 2 and 3.
- **The Ranger Station** keeps today's room and gets a new counter. The wood stays today's dark brown.
- **Eight new biomes.** Each run picks each biome from a pool:
  - **Biome 1** is one of the Meadow, the Oregon Coast, the High Desert or Lake Country;
  - **Biome 2** is one of the Boreal Forest, the Marshland, the Painted Hills or the Autumn Hardwoods;
  - **Biome 3** is one of the Alpine, Lava Lands or Glacier Fields.
- **No twists.** Wyatt: "The main differences should be how common certain nodes and weathers are, and maybe specific resources. I like the idea of bones being more common in the painted hills for example. Maybe later we can add challenges specific to each of the biomes."
- **The Marshland's boardwalks** replace only paved paths.

This phase comes after Phase 12e (`42-phase-12e.md`) and builds on it: section 19's cards, section 17's loading colors and section 16's Alpine.

Numbers in [brackets] are first guesses (`TODO(wyatt)`). Anything marked *(Claude's call)* is a suggestion, not Wyatt's decision.

| # | What | Pictures and prototypes (`mockups/phase-12f/`) |
| --- | --- | --- |
| 1 | Trail Post hiker cards: front, back, picking a tree | `cards-picking.png`, `cards-states.png`, `cards-all.png`, `prototype/index.html` |
| 2 | The cards' holo shine, only when hovered or moved | `card-holo.gif`, `cards-states.png`, `prototype/index.html` |
| 3 | The Ranger Station's counter and What's ahead corkboard | `station-shop.png`, `station-ahead.png`, `station/station.html` |
| 4 | Each run picks its biomes | – |
| 5 | What changes by biome: nodes, weather, resources, trail lines | `biome-odds.png` |
| 6 | Each new biome's map | `maps/*.png`, `reference/biome-maps.patch` |
| 7 | Water that moves; hikers on a lake tile | `prototype/water/index.html` |
| 8 | The Marshland's boardwalks | `boardwalks.png`, `reference/biome-maps.patch` |
| 9 | The Cement Mixer and Taxi Service go (if 12e didn't already) | – |
| 10 | Music: Alphys for wind, Bird That Carries You for the summit | `art/audio/music/` |
| 11 | The score | `prototype/summit/score.js` |
| 12 | Summit Reached, in pixel art or painted (**Wyatt picks one**) | Pixel: `summit.gif`, `summit-alpine.png`, `-lava`, `-glacier`, `-plus`, `-climb`, `prototype/summit/index.html`. Painted: `summit-painted.gif`, `summit-painted*.png`, `prototype/summit/painted.html` |
| 13 | Hike Abandoned (in the same style as 12) | `abandoned.png`, `abandoned-painted.png`, `?mode=abandoned` on either page |

---

## 1. Trail Post hiker cards

Wyatt picked concept D, the Trail Post Stamp, then asked for changes in two rounds. This is the "more colorful and interesting" look that `42-phase-12e.md` section 19 was waiting for. Section 19's lift, turn and put-back stay as they are. Only the look changes, everywhere a `HikerCard` shows: the list, the party spots, the lifted card and the Paths window.

The prototype is the reference for every color and size: `prototype/index.html` (`?board=1`, `?board=3` and `?board=2` are the pictures). The card stays 300 × 420 and scales as a whole.

### The front
- **The stamp:**
  - cream paper (#F7F1E3) with a perforated edge, 15 px holes in the screen's background color all round;
  - inside it, **the engraved panel** in the stamp color, with faint horizontal engraving lines (white at 6%, every 3 px).
- **The stamp color:**
  - **A tree picked:** the panel is that path's class color mixed [42%] toward #1E1A2A. The art window and the name use the same color.
  - **No tree picked yet:** the panel drifts slowly through all three of the hiker's class colors (each darkened the same way), a 115° gradient moving back and forth over [9 s]. The art window behind the portrait drifts the same way, in the colors mixed [55%] toward the paper.
  - A pick or unpick fades the color in [0.5 s]. Under reduced motion it doesn't drift: it holds the first color.
- **When it's picked:**
  - In a party spot, the path tabs are the starting-trait picker, as today: picking one picks the starting tree.
  - With 12e's "One card per path" checked, each card is already its path, so it shows that path's color.
  - Elsewhere (the list unchecked, the Paths window) nothing is picked, so it drifts.
- **The header:** "HIKE IN THE WOODS" in small spaced capitals, cream.
- **The art window:**
  - The portrait is unchanged, in its own colors, with a soft drop shadow.
  - Behind it is the **background art**, see below, taken into the stamp's color: it shows only its light and dark, as a background.
  - The window is [204 px] tall with a 2 px cream border.
- **The species mark:** top left, over the window. The game's own family mark (`FamilyMark`, `public/assets/cards/family/`: the paw, the person, the cat, the teddy bear), 34 px, filled cream (#F7F1E3) with a 2 px dark drop shadow on its wrapper, and **no label**. Wyatt: "make the icons for the player card just the normal icons." A duo or variant hiker uses its base family's mark.
- **The postmark** at the top right: a ring with the household's name, "OREGON" and "2026" *(Claude's call; the prototype says "DEC 1")*, and wavy cancel lines, in dark ink at 50%.
- **The name banner** runs right across the card, edge to edge, on cream. It's 34 px tall with a line of the stamp color above and below. The name is in Alfa Slab, uppercase and fitted, in the dark stamp color; in the drift it's #2B2520.
- **The title** is under the banner in cream italics: "The Middle Red".
- **The path tabs:**
  - three side by side, each on its class color at [16%] over the paper, outlined in the class color;
  - each shows **its Tier I step's badge in its shape** (12e section 19: diamond, circle or rounded square), with the class glyph, then the class name in small capitals and the Tier I step's name ("SCOUT · Nose for Trouble");
  - the picked tab fills with its class color.

  The prototype draws every badge as a circle, so use the shapes, not the prototype, for this.
- **Morale:** a small **holographic** pill under the tabs with **just the type's name** ("AMBIVERT"), no glyph and no rule text. Wyatt: "make the Morale trait the holographic look from the playing card iteration of the playing cards, and make it just text instead of the icon."
  - **The foil:** a pastel rainbow (#FFB6DC, #FFE7A0, #B5F5D8, #A9DCFF, #CDB8FF) sliding slowly along it ([6 s] a lap), with a fine diagonal foil grain and a white glint that sweeps across it every [3.2 s]. It has a thin white inner rim and a faint dark outline.
  - **The words:** dark (#2B2520), small capitals, Bitter 800.
  - It's the same on every hiker: the foil replaces the morale colors.
  - **Hovering or long-pressing it** shows a paper tooltip above it: "AMBIVERT MORALE", then "+1 2 or 3 hikers on the tile" in green and "−1 Alone, or 4 or more" in red.
  - Under reduced motion the foil holds still.
- **The footer:** "TRAIL POST · NO. 11" in spaced cream capitals, with the collector's number.
- **Locked hikers:** the stamp in a flat grey (#55524C), the silhouette, no tabs, no morale pill and no postmark.

### The background art
Wyatt sent four watercolor landscapes: "use only these… make their coloring blend in with what's behind them, so they're more of a background." They're in `art/cards/backgrounds/`, with see-through skies.

| File | What | Hikers *(Claude's call)* |
| --- | --- | --- |
| `forest-mist.webp` | Misty firs with birds | Finn, Wyatt, Pearl |
| `sunset-hills.webp` | Hills at sunset | Ellie, Scarlet, Grandpa Wink |
| `mountain-range.webp` | A snowy range over forest | Mom, Duke, Grandpa Sherman |
| `mirror-pines.webp` | Mirrored pines in mist | Gdog, Cody, Brutus |

Every other hiker takes them in turn by collector number. Put the choice in the hiker's card data (`cardArt`) so Wyatt can change it.

**How it blends:**
- **In the window:** the art covers it (`cover`), anchored at the bottom; the mountain range is anchored at [75%].
  - It's drawn with `mix-blend-mode: luminosity` at [62%] over the window's own fill: the stamp color mixed [26%] into the paper at the top and [58%] at the bottom.
  - A fade of the stamp color at [30%] rises over the bottom 45%.
  - The result: the art's lights and darks in the stamp's hue.
- **On the panel:** the same art, mirrored, over the bottom 62% of the engraved panel. It uses luminosity at [22%], so the trees show faintly behind the tabs.

The window needs `isolation: isolate` so the blend stays inside it.

### The back
Keep 12e section 19's parts and turning, in the Trail Post look (`?board=3`, the two backs on the right):
- **The paper:** gummed paper (#EFE6CF) with the same perforated edge.
- **The header:** "DUKE · SHEET" in Alfa Slab.
- **A facts row:**
  - the morale's holo name (as on the front, smaller) and its rule;
  - then 12e's difficulty band, household tags and "Starts with" line, in the same small italic.
- **The sheet:** a 3 × 3 grid of mini stamps, rows Tier I to III and columns the three paths. Wyatt: "make the boxes on the back which show the traits more vibrant."
  - **Each is its full class color:** a soft top-to-bottom shade (the color lightened [12%] at the top, darkened [18%] at the bottom), a thin white inner rim, and its badge in its shape: cream, outlined dark, with the class glyph in the class color.
  - **The step's name** is white, or dark (#2B2520) when the class color is light (luminance over [0.42]).
  - **The one being read** rises [2 px] with a 2.5 px dark outline and a small shadow.
  - The picked path's Tier I mini stamp carries a small dark START tag.
- **The reading panel** (dark 1.5 px outline) **takes the color of the trait being read.** Wyatt: "make the textbox on the bottom turn the color of whichever trait is currently selected."
  - **The fill:** the panel fills with that trait's class color ([0.3 s] fade) and its words turn white, or dark on a light color, as above. Before anything is picked it's cream.
  - **On the color:** the rules and the LEVEL tags use the words' color, and what's new is highlighted in yellow (#FFD84D) with dark words, so it shows on any color.
  - **What's in it:**
    - the step's name in Alfa Slab;
    - "Scout Path · Tier II · Always on" in italics over a rule;
    - **each level as its own section:** a small "LEVEL 2" tag, then that level's text, with a dashed rule between levels and a little space around each. Wyatt: "separate the different upgrades within the tier out a bit, maybe add a line between each text section." What's new stays in yellow (12e section 11).

    It scrolls when long.

## 2. The holo shine when a card is hovered or moved

Wyatt asked first for "a little shine/glint effect when you move the stamp cards around", then: "make it more of a holographic look like they're playing cards", and last: "make the holographic look on the cards much more subtle--as more of a holographic shine when hovered over." So it's a soft sheen with a hint of rainbow, only while the pointer is on the card or the card is moving. It replaces 12d's holo shine. It works the same in the list, in the spots, while dragging and on the lifted card (12e section 19). Under reduced motion there's none of it, as today.

**The shine** (`.glint` in the prototype) sits **inside the engraved panel**, over the art window, the banner and the tabs. It never covers the paper or the perforated edge. It has two layers:
- **The rainbow sheen:** repeating bands at 112°, each running pink, gold, green, blue and violet with a clear gap after it (hsl 330, 45, 160, 210, 275).
  - It's drawn with `color-dodge` at only [34%].
  - The bands are [360%] the panel's size, and their position follows the light (below), so they slide as the card moves and tilts.
  - **A tight radial mask** keeps it to a small patch round the light: full at the light, half by [22%] of the panel away, gone by [48%]. It's a gleam, never a wash over the card.
- **The glare:** a white glow round the light, `soft-light` at [45%], gone by [40%] of the panel away.
- There's **no foil grain**.

**How strong:**
- **At rest:** none. The card is plain paper and ink.
- **Hovered:** [80%] of the above.
- **Picked up:** [60%]; while dragging, [45%] when still, up to full the faster it moves.
- **The sweep** (on pick-up and drop) runs at [70%].
- **The back:** [70%] of the front's.

**Where the light is:**
- **Hovering:**
  - the card leans toward the pointer: up to [6°] around the vertical and [5°] around the horizontal;
  - the light sits at the pointer, and the bands' position moves with the pointer's x;
  - the shine fades in to [80%];
  - leaving, it fades out and the card settles back in [0.35 s].
- **Picking it up to drag** (a press that moves more than [6 px]; a plain click still clicks):
  - the card lifts to [1.05×] with a deeper shadow;
  - **a sweep:** the rainbow runs across the whole panel once in [0.9 s];
  - a small four-point **sparkle** pops near the top right as it passes.
- **While dragging:**
  - the card follows the pointer and leans into the motion: [1.1°] per px of sideways speed up to [16°], and [0.9°] per px of vertical speed up to [12°];
  - the bands slide by [0.55×] the sideways and [0.25×] the vertical motion, wrapping round;
  - the shine is brighter the faster it moves ([45%] still, full at [12 px] a frame);
  - a sparkle pops where the light crosses the top part of the card, at most every [0.65 s], when moving fast;
  - after [90 ms] without motion it straightens up.
- **Dropping:** another sweep as it settles into its place.
- **The sparkle:** a 26 px four-point star (cream white with a soft glow), [0.55 s]. It grows to full size, turns [80°] and fades.

`card-holo.gif` shows a card at rest, a hover, a pick-up, a drag and a drop, frame by frame. `cards-states.png` shows a dragged and a hovered card. The prototype does it live.

**A click must still work** on a tab, a mini stamp or the morale pill. Start a drag only once the press moves, not on pointer-down; capturing the pointer on press swallows clicks. Also, only the face toward the player may take clicks (`pointer-events: none` on the hidden face). Some browsers hit-test a hidden backface.

## 3. The Ranger Station: a new counter

Wyatt: "I like the background of the original ranger station, but there are some changes I like from the new one." Then, in round 3: "let's make the wood that darker brown again… add a bit of tilt and offset for each of the tags… make the sell box just 'drag here to sell' again." See `station-shop.png`, `station-ahead.png` and `station/station.html` (`?m=shop`, `?m=ahead`).

### What stays
The room is unchanged: the fireplace, the mantel radio, the window, the sign, the shopkeeper, Rest & Go, and the Shop and Workbench tabs. The wood keeps today's colors:
- the counter #5E3A21 to #4E2E1A;
- its rim #A8743F;
- its border #3A2112;
- the floor below #2E1B10.

### What changes
- **The jukebox becomes a record player** on a little table (right of the shopkeeper; the SVG is in `station.html`):
  - a red case, a black record with a gold label, a tone arm and a brass horn;
  - the track's name underneath ("♪ ANDANTE");
  - it does what the jukebox did: a click turns the music off and on, with its sounds, and the choice is remembered.

  Rename `jukebox` to `recordPlayer` in `stationDevices`. Read an old `station-jukebox` setting once as the new one.
- **The speech bubble** is the paper one: cream (#F8F0DD), a 2.5 px dark outline, 12 px corners and a dark pointer toward the shopkeeper.
  - The shopkeeper's name in small brown capitals, then the line, then the answer chips (WHAT'S SELLING?, WHAT'S AHEAD?, JUST LOOKING).
  - The chosen chip is dark green (#2F4A3A) with cream text.
- **One shared shelf with tabs.** The item cards row and the blueprints and resources row become one area.
  - Tabs along its top: **ALL 12 · ITEMS 6 · RESOURCES 3 · BLUEPRINTS 3**, with the count in each. Inactive tabs are dark wood with cream text; the active one is cream.
  - The area is a grid, [6] across and [2] high, and scrolls sideways when there's more, with today's dark-wood bar.
- **Goods are their icons, not cards.** Each good is its icon (about 74 px) standing on a short plank shelf. Under it hangs a **paper tag** on a short string, with:
  - its kind in small caps ("CLOTHES · FEET", "TRINKET", "RESOURCES", "BLUEPRINT");
  - its name;
  - its quality pips (◆◆◆◇◇);
  - its price with the acorn.

  Some goods look different:
  - **Resources** show "×3" on the icon and "bundle" for quality.
  - **Blueprints** are a small blue blueprint card with the item's icon in white, and "learn it".
  - **The station special** (Scout Report) keeps its animated gold border, round its icon.
  - **Mystery goods** (Rocco's) show a "?" icon until bought.
- **Each tag hangs a little crooked:** a fixed tilt and offset per slot, so it doesn't change as you look. Tilt is in degrees, x and y offsets in px, swinging from the string:

  | Slot | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Tilt (°) | −3 | 2.5 | −1.5 | 4 | −4 | 1.5 | 3 | −2.5 | 5 | −3.5 | 2 | −1 |
  | x (px) | −5 | 4 | 2 | −3 | 6 | −6 | 3 | −2 | 6 | 4 | −4 | 2 |
  | y (px) | 2 | 0 | 5 | 1 | 3 | 0 | 4 | 1 | 2 | 0 | 5 | 2 |

  The table repeats after 12.
- **The details aren't lost:** hovering or long-pressing a good shows its full item card (today's `ItemCard`), through `Previewable` as other previews do. Buying and its dialog are unchanged. A tag dims when the party can't afford it.
- **The sell box:** the dark dashed box on the left, as today: the acorn outline in gold and "DRAG HERE TO SELL". Nothing else. Dropping still shows the price first.
- **Party Caps:** a glass jar of caps with the number under it, on the right, replacing the brass plaque.
- **The party's packs:** each hiker's inventory is a backpack in their party color. A hiker who has left the hike has no pack. Each pack has:
  - two straps on top;
  - a darker flap on the left with the round portrait badge, the name and "BAG 2/4";
  - 4 item slots (dashed while empty);
  - the resources with counts under them.

  Dragging between packs, from a pack to the sell box and from the shelf to a pack all work as today.

### What's ahead: the corkboard
WHAT'S AHEAD? swaps the shelf for a corkboard with pinned paper notes (`station-ahead.png`), in the same space. JUST LOOKING or WHAT'S SELLING? swaps back. The notes are all made from the next biome's real numbers, so `BIOME_AHEAD`'s placeholder chips go:
- **The forecast:** the next 3 days' weather, day number, icon and name. Section 5 redraws the forecast for the next biome at check-in, so this is true.
- **Challenges ahead:**
  - the next section's mix by tier, as colored counts (I · 4, II · 9, III · 3), from what the talk reads today.
- **What it's like:** made from section 5's table:
  - its two most common nodes ("Lots of River and Forest nodes");
  - its likeliest weather after Clear ("Rain often");
  - any resource at ×2 or more ("Bones turn up a lot");
  - any line kind at ×1.5 or more ("More muddy lines").
- **A tip** in the shopkeeper's voice, on yellow paper, from the table below *(Claude's call: every line is a placeholder)*.
- **The trail map:** today's `PreviewTrail` of the next section, drawn as a pencil sketch on the paper, with "YOU ARE HERE" and the checkpoint.

| Next biome | Tip |
| --- | --- |
| Oregon Coast | "Bring something warm. The wind off the ocean goes right through your fur!" |
| High Desert | "Fill every bottle you've got. Out there the water hides." |
| Lake Country | "So many lakes! Some trail markers are right out on the water." |
| Boreal Forest | "Rain most days up there. Keep your bedroll dry." |
| Marshland | "Stay on the boardwalks. The mud wants your shoes." |
| Painted Hills | "Watch the ground! Old bones everywhere in those hills." |
| Autumn Hardwoods | "The leaves are turning! Mushrooms everywhere under them." |
| Alpine | "Snow and whiteouts up top. It's the last push to the summit!" |
| Lava Lands | "That black rock is sharp! Watch your paws on the lava, all the way to the crater rim." |
| Glacier Fields | "Ice the whole way up. Mind the blue cracks, they go down forever." |

## 4. Each run picks its biomes

- **Slots** replace `BALANCE.run.biomes`. Wyatt named the options; keeping the Meadow and the Boreal Forest in their pools is *(Claude's call)*:
  ```ts
  run: {
    slots: [
      ['meadow', 'oregonCoast', 'highDesert', 'lakeCountry'],
      ['borealForest', 'marshland', 'paintedHills', 'autumnHardwoods'],
      ['alpine', 'lavaLands', 'glacierFields'],
    ],
    /** Each option's chance in its slot. TODO(wyatt): all [1]. */
    slotWeights: {} as Partial<Record<BiomeId, number>>,
  }
  ```
- **The new ids:** `BiomeId` gains `oregonCoast`, `highDesert`, `lakeCountry`, `marshland`, `paintedHills`, `autumnHardwoods`, `lavaLands` and `glacierFields`.
- **The pick:** a new hike picks one biome per slot on the run seed's own stream (`run:biomes`). It's kept in the state as `runBiomes: BiomeId[]`, beside `seed`, and shown nowhere until the section starts.
- **Old saves:**
  - bump the save version;
  - a save without `runBiomes` gets `['meadow', 'borealForest', 'alpine']`.
- **Every reader of `BALANCE.run.biomes` reads the state's list instead:**
  - `challenges/pick.ts` and `challenges/pool.ts`: use `state.sectionIndex`, not the biome's index;
  - `station/stock.ts`: the next biome;
  - `station/checkIn.ts`: the slot count;
  - `actions/debug.ts`;
  - `audio/music.ts`;
  - `DebugPanel.tsx`;
  - `PreviewTrail.tsx`.
- **One table for the biomes.** The new `src/content/biomes.ts` replaces the seven scattered name maps, in:
  - `InfoboardWindow`;
  - `DebugMap`;
  - `describeSave`;
  - `StationScreen`;
  - `PreviewTrail`;
  - `TopBar`;
  - `IllustratedOverlay`;
  - `describeLog`.

  Each biome's entry holds:
  - its name ("Oregon Coast", "the Oregon Coast", "OREGON COAST");
  - its slot;
  - its map palette;
  - its weather leaves (below);
  - its loading colors (below);
  - its Infoboard colors;
  - its backdrop layers;
  - its ambience and music keys;
  - its tip (section 3).
- **Sounds and music** *(Claude's call)*: until a biome has its own, it uses its slot's. Biome 1 options use the Meadow's beds and music, Biome 2 options the Boreal Forest's (`rainforest`), and Biome 3 options the Alpine's, including Premonition in the rain.
- **The backdrop** *(Claude's call)*: the new biomes use the Meadow's land layers until they have art, as the Boreal Forest and the Alpine do now.
- **Debug:**
  - the debug panel gets a select per slot to set this run's biome (it remakes that section if it's the current one or later);
  - `DebugMap`'s biome list gets all eleven;
  - `?mapPalette=marsh` in a dev build paints any section with that palette (in the reference patch).

## 5. What changes by biome

No rules change. A biome only changes how often things turn up. See `biome-odds.png`. Every number is a first guess.

### Resource nodes (`BALANCE.biomes.nodeWeights`, the existing table)
| Biome | Forest | River | Wildlife | Mountain |
| --- | --- | --- | --- | --- |
| Meadow (today) | 1 | 1 | 1 | 1 |
| Oregon Coast | [2] | [3] | [2] | [1] |
| High Desert | [1] | [0.5] | [2] | [3] |
| Lake Country | [2] | [4] | [1] | [1] |
| Boreal Forest (today) | 3 | 3 | 2 | 1 |
| Marshland | [2] | [4] | [2] | [0.5] |
| Painted Hills | [0.5] | [1] | [2] | [3] |
| Autumn Hardwoods | [4] | [1] | [3] | [1] |
| Alpine (today) | 1 | 1 | 1 | 3 |
| Lava Lands | [1] | [0.5] | [1] | [4] |
| Glacier Fields | [0.5] | [1] | [1] | [4] |

### Weather (new: `BALANCE.biomes.weatherOdds`, in %)
Today every biome uses `BALANCE.weather.schedule.odds`, the Meadow's. Each biome gets its own:

| Biome | Clear | Rain | Wind | Heatwave | Snow |
| --- | --- | --- | --- | --- | --- |
| Meadow | 40 | 25 | 20 | 15 | 0 |
| Oregon Coast | [25] | [35] | [35] | [5] | [0] |
| High Desert | [45] | [5] | [20] | [30] | [0] |
| Lake Country | [40] | [30] | [20] | [10] | [0] |
| Boreal Forest | [30] | [35] | [25] | [5] | [5] |
| Marshland | [25] | [45] | [15] | [15] | [0] |
| Painted Hills | [45] | [10] | [25] | [20] | [0] |
| Autumn Hardwoods | [35] | [25] | [35] | [0] | [5] |
| Alpine | [30] | [10] | [25] | [0] | [35] |
| Lava Lands | [30] | [5] | [30] | [25] | [10] |
| Glacier Fields | [25] | [5] | [30] | [0] | [40] |

- `nextSpell` reads the odds of the biome the day falls in.
- **At check-in**, the forecast past today is redrawn with the next biome's odds. The station's corkboard then shows its real weather.
- A hike still starts Clear.
- The weather's effect is unchanged: each weather still brings more of its node (Rain River, Wind Forest, Heatwave Wildlife, Snow Mountain). So a wet biome full of River nodes leans hard toward River resources, as intended.

### Resources (new: `BALANCE.biomes.resourceWeights`)
A resource's weight on a scavenge card, against the other resources of its node (each 1): Bones ×3 in the Painted Hills makes about half of Wildlife's cards Bones. Applied as one scavenge source per biome, through the same `resourceWeight` that items and weather use. Its label shows with the others: "Painted Hills: Bones more likely", tone info.

| Biome | More likely | Less likely |
| --- | --- | --- |
| Oregon Coast | Shell [×2], Seaweed [×2], Salt [×1.5] | – |
| High Desert | Flint [×2], Salt [×1.5] | Fish [×0.5], Moss [×0.5] |
| Lake Country | Fish [×2], Shell [×1.5] | – |
| Marshland | Moss [×2], Grass [×2], Clay [×1.5] | Stone [×0.5] |
| Painted Hills | Bones [×3], Clay [×2] | Wood [×0.5], Fish [×0.5] |
| Autumn Hardwoods | Mushroom [×2], Wood [×1.5], Fur [×1.5] | – |
| Alpine | Metal [×1.5] | – |
| Lava Lands | Flint [×2] (obsidian), Stone [×1.5], Metal [×1.5] | Fish [×0.5] |
| Glacier Fields | Metal [×1.5] | Wood [×0.5] |

The Meadow and the Boreal Forest have none.

### Trail lines (new: `BALANCE.biomes.lineKinds`, multipliers on today's 60 / 12 / 12 / 8 / 8)
| Biome | Changes |
| --- | --- |
| High Desert | Rough [×2] |
| Marshland | Muddy [×2], Paved [×2] (drawn as boardwalks, section 8) |
| Painted Hills | Steep [×1.5], Rough [×1.5] |
| Autumn Hardwoods | Muddy [×1.5] |
| Alpine | Steep [×2] |
| Lava Lands | Rough [×2] |
| Glacier Fields | Steep [×2], Rough [×1.5] |

The rest are as now. *(Claude's call: the trail lines are one more lever Wyatt can cut. 12d's What's ahead chips already promised "more muddy lines" in the Boreal Forest and "more steep lines" in the Alpine, and nothing did either until now. The Boreal Forest stays as now, so that chip goes with the rest.)*

### Later
Challenges made for each biome. Each biome's entry can get its own challenge pool when Wyatt writes them.

## 6. Each new biome's map

The maps are the game's own illustrated map: a palette, a few land rules, recolored stamps and place names. `reference/biome-maps.patch` is the tested change. `maps/*.png` were rendered from it with `?mapPalette=`.

### Palettes and stamps
- **The palettes:** `art/map/palettes.json` is 12e's file with eight palettes added: `coast`, `desert`, `lakes`, `marsh`, `painted`, `hardwoods`, `lava` and `glacier`.
- **The stamps:** `art/map/stamps/<palette>/` has recolored stamps for `coast`, `desert`, `marsh`, `painted`, `hardwoods`, `lava` (dark pines, black rock, a red and black cinder cone with a snow cap) and `glacier` (12e's snowy Alpine set with an ice-blue peak and grey moraine rock). Lake Country uses the Meadow's.
- **The legacy entries:** the `rainforest` palette isn't used; leave it where it is.

### The land rules
These are new `LandLook` fields in the patch:

| Biome | Look | Rules |
| --- | --- | --- |
| Oregon Coast | The ocean down the west side, a sand beach, dark rock headlands, spruce to the sand | `ocean`: the land west of the westmost tile is ocean. It's one huge pond [120] units past that tile, with a smooth shore (`MAP_STYLE.land.ocean`). |
| High Desert | Sand and sagebrush, red rock, sparse junipers | Little forest (`forestAt` [0.72]), small trees |
| Lake Country | Big blue lakes, some with a tile out on the water | `lakes` [7] kettle lakes at `lakeScale` [3×]; `lakeGap` and `lakePathGap` below zero, so lakes may lie under tiles and paths |
| Marshland | Dark murky ponds everywhere, reeds, few trees | [80] small murky ponds (`lakeScale` [1.05], `lakeGap` [30], `lakePathGap` [14]); boardwalks (section 8) |
| Painted Hills | Red, gold and cream bands that follow the hills | `stripes`: open ground and rock are drawn in [6] color bands by height (`stripeK`), bent a little by noise |
| Autumn Hardwoods | A red, orange and gold canopy | Mostly broadleaf (`conifers` [0.08]), `autumnShare` [0.88] |
| Lava Lands | Black lava flows over tan pumice, rust cinder ground, dark pines, snow only at the very top, black and glinting specks for obsidian | Lots of rock (`rockAt` [0.22]) in near-black tones; `snowAbove` [0.88]; the `flowers` dots are obsidian colors |
| Glacier Fields | White and pale-blue ice in bands that follow the slope, with thin deep-blue crevasses, grey moraine ridges, a few small snowy pines, milky turquoise meltwater | `stripes`: [10] ice bands, one of them crevasse blue, cut [18] times over the height; `stripeRock` false keeps the rock grey; few trees (`forestAt` [0.8]) |

### No trees in the water
Crowns and edge trees skip water cells. The ocean and Lake Country's lakes reach into the woods, and no tree may stand in them.

### Place names
- `art/map/biome-names.json` has names for each new biome by kind. Merge it into `oregon-names.json` under `biomes`.
- A biome's list for a kind replaces the shared list; kinds it leaves out use the shared list.
- The coast's ocean gets one label, "Pacific Ocean", in the water color, along the ocean's middle.

### The loading screens (12e section 17's table, eight more)
| Biome | Screen | Ink | Mid | Light | Scanlines |
| --- | --- | --- | --- | --- | --- |
| Oregon Coast | #B7D3D6 | #0F2427, #0A1A1C | #2E5B60 | #A6C9CB, #7EA9AC | rgba(10,30,32) |
| High Desert | #E3CFA5 | #2E2010, #20160A | #7A5A32 | #D9BF8C, #B89A62 | rgba(40,28,10) |
| Lake Country | #A9D3E3 | #0B2230, #071822 | #2A6A86 | #9CCBDD, #6FA6BE | rgba(8,28,40) |
| Marshland | #A9B88E | #1A2216, #11170E | #4A5A3A | #9AAA7E, #76875C | rgba(18,24,12) |
| Painted Hills | #E2B48C | #3A1A10, #28110A | #9A4A2A | #D9A27A, #B97A52 | rgba(50,20,10) |
| Autumn Hardwoods | #E8C07A | #3A220C, #281606 | #9A5A1E | #E0B468, #C08A3E | rgba(50,28,8) |
| Lava Lands | #D8C7B4 | #1C1416, #120C0E | #6A3A2C | #CDB59C, #A88B70 | rgba(30,15,10) |
| Glacier Fields | #E3EEF8 | #12243A, #0B1828 | #4E6F96 | #D2E2F1, #AFC8E1 | rgba(20,35,55) |

### The weather's leaves (`LEAVES` in `weather/sim.ts`, by biome)
| Biome | Colors |
| --- | --- |
| Oregon Coast | The Boreal Forest's |
| High Desert | #B9B38A, #9AA07A, #D8C79A, #8A7A5A (sage and sand) |
| Lake Country | The Meadow's |
| Marshland | #6E7A4A, #8A9A5A, #5A6A3A, #A8A070 (reeds) |
| Painted Hills | #C9763E, #E2A35A, #8A4A2A, #D9B070 |
| Autumn Hardwoods | #C2412D, #E07B2E, #E8B23A, #9A3A22, #D9932E |
| Lava Lands | #3A3438, #6A5E54, #9A8C7C, #2F4A36 (ash and needles) |
| Glacier Fields | The Alpine's |

### The Infoboard
The Infoboard's three tones per biome are the loading screen's Screen color and its two Light colors.

## 7. Water that moves

Wyatt: "Let's improve the look of the water a bit, make it nicer with better animation, especially for Lake Country… maybe add a little effect when hikers are on that, either show them slightly submerged in the water, or on a little kayak." Open `prototype/water/index.html`; `?t=2.5` holds it at one moment.

**A new map layer,** `MapWater`:
- a canvas over the painted land and under the paths, tiles and tokens;
- drawn from the land model's water cells (`land.type === LAND.water`) and a distance from the shore, both made once with the land;
- it follows the map weather's setting: Full, at half the amounts on Light, and nothing on Off or under reduced motion;
- it pauses when the map isn't on screen.

Every lake, pond and the ocean gets:
- **Glints:** small white flecks ([5 × 1.4] units) on open water ([70] per lake the size of Lake Country's, fewer on small ponds). Each flashes on its own clock: `max(0, sin(t·1.6·s + φ))⁶`.
- **Wind ripples:** short light arcs ([16–38] units) drifting east at [14] units a second, fading in and out. They drift faster in Wind weather [×2].
- **The shore lapping:** a dashed light line ([14] on, [10] off) along each shore, its dashes creeping at [18] units a second. Its brightness breathes ([55–80%]) on a [4.8 s] cycle.

The Oregon Coast's ocean also gets **waves**:
- two foam fronts at a time roll in from [26] cells out to the beach every [3.2 s], each a soft band [1.6] cells wide that brightens as it nears and fades on the sand;
- the sand next to the water darkens as each wave pulls back.

The Marshland's murky ponds get glints and ripples at [half] the amounts, and no lapping *(Claude's call: still water)*.

### Hikers on a lake tile
In Lake Country some tiles sit on a lake. This is only a look; nothing about the tile changes.
- **The rule:** a tile is on the water when its center is a water cell.
- **On the tile:** its glass is tinted the water's color at [25%].
- **A hiker's token there:**
  - **In a kayak,** when the tile's center is more than [24] units from the shore:
    - a kayak in the hiker's party color with a dark rim, a darker cockpit and a double paddle;
    - it bobs [±2.2] units on a [2.9 s] cycle, rocks [±0.08] rad, and the paddle swings;
    - a wake of three fading arcs trails behind.
  - **Waist-deep,** nearer the shore: the token sits low, cut off at a waterline that rises and falls [1.5] units. A ring of the water's color sits round it, and two rings spread out and fade every [2.2 s].
- **When it shows:** walking onto the tile, the kayak or the waterline fades in over [0.4 s]; walking off, it fades out. Several hikers on one tile each get their own, in their token's usual spot.

## 8. The Marshland's boardwalks

Wyatt: "make the boardwalks a bit darker and better textured, and make them only the replacement for paved paths." See `boardwalks.png`.

- **Which paths:** in a biome whose palette says `"paths": { "boardwalk": true }` (the `marsh` palette), a **paved** path is drawn as a boardwalk. Every other kind stays as it is.
- **The layers,** bottom to top (`MAP_STYLE.paths.boardwalk`):
  1. a shadow on the ground;
  2. posts sticking out to each side every [18] units;
  3. a dark plank bed;
  4. the planks laid across it, with thin gaps;
  5. a lighter grain down the middle of each plank;
  6. a nail line.
- **Walked:** a thin line in the walker's party color runs down the middle.
- **The rest is unchanged:** a paved path's cost (free), its FREE badge, and bridges where it crosses a river.
- **The Legend** in the Marshland says "Paved · boardwalk, free" with a boardwalk sample. `pathStrokes(kind, walker, routes, boardwalk)` takes the flag; the Legend needs the section's biome to pass it.

## 9. The Cement Mixer and Taxi Service go

Wyatt asked on December 1 to remove these two station specials. If 12e's branch already did it, skip this.
- Stations stop offering the Cement Mixer and the Taxi Service (the `rejoin` offer). Keep the Scout Report.
- Remove their `SPECIAL_LOOK` entries, where the engine makes them, their balance numbers and their Trail Log lines.
- A save that holds one just drops it.
- **Note in the PR:** with the Taxi Service gone, a hiker who left the hike can't come back.

---

## 10. Music: Alphys for wind, Bird That Carries You for the summit

Wyatt: "Make the music Bird Carrying you a Long Distance, and change the wind music to Alphys."
- **Wind on the trail** plays **Alphys** (Undertale): `art/audio/music/ut-alphys.mp3` and `.ogg`.
  - Cut and leveled like the other tracks: −16.3 LUFS, peaks under −1.8 dBTP, 44.1 kHz.
  - It's one 35-bar loop of 4/4 at [99.502] BPM: it starts on its first beat at 0 s, and its loop ends at 84.4204 s, on bar 35's line, just after its last note.
- **The summit screen** plays **Bird That Carries You Over a Disproportionately Small Gap**: the file the wind used, `ut-bird-that-carries-you`, now under a new piece, `summit`. `GameScreen` already asks for the `summit` place at the summit; it just had no piece.
- **`art/audio/music/manifest.json`** is today's manifest with only those two changes: `weatherWind` points at `ut-alphys` with its numbers, and the new `summit` piece. Copy it over `public/assets/audio/music/manifest.json` (merge by hand if 12e changed that file).
- **Hike Abandoned** keeps the `over` place's silence *(Claude's call: a song for it can come later)*.

## 11. The score

Wyatt's categories, in his order. Each has its own cap for a perfect score, "difficult but reasonable, so getting perfect isn't nearly impossible", and a higher P+ target past it. `summit/score.js` is the reference math; port it to `src/engine/score.ts` with the same rules and numbers.

### What the engine counts
A new `state.score` tally, saved with the game. Every count starts at 0 on a new hike.

| Count | What adds to it |
| --- | --- |
| `faced` | +1 for each challenge the party takes on (one per challenge, however many hikers try it) |
| `attempts` | +1 for each hiker's try at a challenge, retries included |
| `passes` | +1 for each hiker who passes a try |
| `capsGained` | Every cap the party gains, from any source. Spending doesn't lower it: "not the total at the end" |
| `crafted` | +1 for each item crafted |
| `injuries` | +1 for each injury any hiker takes, including Submit to Injury |

Read at the end, not counted:
- **Party level:** the party level then.
- **Days:** `state.day` then.
- **Hikers abandoned:** hikers whose status is `abandoned`.

**Old saves:** start the tally at 0 when they load, mark it `partial: true`, and show a small "Counted from when scoring arrived" under the board.

### The targets scale with the trail
Wyatt chose "targets scale with the trail". Every target is per **trail row**: the hike's middle rows, all three sections together.
- Medium is 3 × 5 = 15. Easy, Hard and Nightmare have their rows ×[0.8], ×[1.2] and ×[1.4] (12, 18, 21).
- **A hike that ends early** uses the rows the party crossed, so its targets shrink to how far it got.
- **The difficulty** shows under the overall grade: "ON MEDIUM".

### The rows
| # | Row | Shown | Value | P at | P+ at |
| --- | --- | --- | --- | --- | --- |
| 1 | Challenges passed | `41/48 ×1.9` | X/Y × Z, where X = `passes`, Y = `attempts`, and Z = `faced` ÷ (the difficulty's `challengeShare` × trail rows), at most ×2 | [1.6] | [1.9] |
| 2 | Caps collected | `96 / 75` | `capsGained` | [5] a row (Medium 75) | [7] a row (105) |
| 3 | Items crafted | `14 / 15` | `crafted` | [1] a row (15) | [1.4] a row (21) |
| 4 | Party level | `11 / 10` | party level | [2/3] of the rows (10) | P + [2] |
| 5 | Days | `19 / 18` | days, fewer better | within [1.2] a row (18) | within [1.0] a row (15) |
| 6 | Injuries sustained | `−2` | `injuries` ÷ party size | at most [0.5] each (2 for 4 hikers) | 0 |
| 7 | Hikers abandoned | `−0` | hikers abandoned | 0 | – (P is the best) |

**Z, the challenges multiplier.** Wyatt chose "×2 at double the route". The straight route through Medium meets about 7.5 challenges (half of 15 rows), so facing 7 or 8 is ×1 and facing 15 or more is ×2. Facing fewer than the route lowers it below ×1. Wyatt: "if the player skipped a lot of challenges they get a lower score."

**Points and letters:**
- **Rows 1 to 4** score `100 × value ÷ P target`.
- **Days** scores `100 × P days ÷ days`.
- **The row's letter:**
  - **P+** at its P+ target;
  - **P** at its P target;
  - otherwise by points: **A+** [90], **A** [80], **B** [70], **C** [55], **D** [40], and **F** below.
- **Injuries** count letters by injuries per hiker: P+ 0, P [0.5], A+ [0.75], A [1], B [1.5], C [2], D [2.75], F more.
- **Hikers abandoned:** 0 is P, 1 is B, 2 is D, 3 or more F.
- **Those two rows score** their letter's points: P 100, A+ 95, A 85, B 75, C 62, D 47, F 20.

### The overall grade
1. **The average:** the seven rows' points, each counted at most at 100.
2. **P:** every row is P or P+.
3. **P+:** every row is P or P+, and at least one is P+.
4. **Otherwise**, a letter by the average, **at most A+**. Wyatt: "If a player does better than perfect in one category, but doesn't get perfect in another, they cannot get a P score then, only an A+ at most."

Sample hikes on Medium, from `score.js`:

| Hike | Rows | Overall |
| --- | --- | --- |
| Typical | C, C, C, B, B, B, P | **B** (74) |
| Strong | A+, P, A+, P, A+, P, P | **A+** (98) |
| Perfect | all P | **P** |
| Perfect+ | P+, P+, P, P, P, P, P | **P+** |
| P+ in two rows, A in one | P+, P+, A, P, P, P, P | **A+** |

### A hike that ends early
Wyatt: "the grade is always F, but it can be F- - F++ if done especially well."
- **The rows** score the same way against the rows crossed.
- **Days** becomes "Days on the trail", with its number and no letter, and doesn't count.
- **The overall** is **F++** at an average of [80] or more, **F+** at [60], **F** at [35], and **F−** below.

### Kept
The finished hike's tally and grade go into the save's history *(Claude's call)*: the date, the difficulty, the biomes, the rows and the overall. Nothing shows it yet. A best-grade line on the title screen could come later.

## 12. Summit Reached

Wyatt: "Make an animation for when they reach the peak, showing a Summit Reached screen with animated text, and an animation of the peak in the background in the art style. Make it exciting, show all the scores in text, descending down the rows and revealing what each category is, and then the actual score. Also show how much it was out of."

It replaces `HikeOverScreen` for a summit.

**There are two looks, and Wyatt picks one.** Build only the one he picks; if he hasn't said, ask before starting this section.
- **Pixel art** (`prototype/summit/index.html`, `summit.gif`): drawn like the title screen. The scene is described just below.
- **Painted** (`prototype/summit/painted.html`, `summit-painted.gif`): drawn like the illustrated trail map. See "The painted alternative" at the end of this section.

Both share everything else here: the timing, the title, the board and its rows, the letters, the sounds and the music. Each page links to the other (top left). On either page:
- `?mode=summit` (with `biome=alpine`, `lava` or `glacier`, and `run=strong`, `perfect`, `plus` or `typical`);
- `?t=8` holds one moment.

### The scene (pixel art)

It's drawn like the title screen (`pixelScene.ts`): 320 × 200 art pixels shown at 5×, nearest-neighbour, with the same tools:
- seeded noise;
- wave lines;
- the tiered pine;
- the hiker and dog sprites;
- Bayer-dithered sky bands.

Back to front, it has:
- **A sunrise sky:** 8 dithered bands, a rising sun with a dithered glow.
- **Two far ranges** with lit tips.
- **A sea of clouds** that drifts slowly sideways.
- **The peak:** a big mountain to the top of the frame. It has:
  - a lit face and a shaded face either side of a wandering ridge;
  - nine creases running down from near the top (each a dark line with a lit edge);
  - a dithered darkening toward the foot;
  - a snow cap with a ragged edge that reaches down the creases;
  - a few speckles;
  - a dotted switchback trail narrowing to the top.
- **A row of pines** along the bottom, seen as the view starts low.

**The summit biome changes the peak:**

| Biome 3 | Sky | Peak |
| --- | --- | --- |
| Alpine | Dawn pinks and golds | Blue-grey rock and snow |
| Lava Lands | Orange and plum | Black rock with an ash cap, a glowing crater at the top and two lava streaks down the creases |
| Glacier Fields | A clear cold blue | White and pale-blue ice with short blue crevasses |

The prototype has each palette (`PAL`).

**The party** are the title's sprites in their party colors: humans in their jacket color, dogs in their coat.

**Debug:** the debug panel gets SUMMIT SCREEN and HIKE ABANDONED buttons. They open each screen with this hike's tally, or a sample (typical, strong, perfect, P+), so Wyatt can tune the targets.

### What happens (seconds; any click or key skips to the end)
| When | What |
| --- | --- |
| 0 – 3.6 | The view rises up the mountain, the clouds and far ranges moving slower (parallax). The party climbs the last switchbacks, the leader first, each [3%] of the trail behind the one before |
| 3.4 | They reach the top. The leader plants a flag in their color (the pole grows in [0.35 s], then the flag waves). A burst of sparks, and the hikers hop |
| 3.8 | **SUMMIT REACHED** drops in letter by letter ([0.06 s] apart), each falling and bouncing. Gold over cream like the logo, with a thick dark outline, in the game's pixel font (EditUndo). A brightening shine runs over it once |
| 4.3 – 5.5 | The view slides right so the summit and flag sit left of the board |
| 5.0 | Under the title: the summit's name and the day ("MOUNT JEFFERSON · DAY 19") |
| 5.2 | The board slides up on the right: dark, with a cream pixel border |
| 5.8, then every [1.15 s] | **Each row in turn:** its name types out with a block cursor ([0.35 s]), its value counts up from 0, every number in it ("41/48 ×1.9", "96 / 75", [0.5 s] with ticks), then its letter **stamps** in from big and tilted ([0.22 s], a thump) |
| after the rows, [0.6 s] | **OVERALL**, "ON MEDIUM", and the big letter stamps in. The screen shakes once. For A and better, fireworks burst over the summit in six bursts |
| +1.0 | The party's portraits under the summit, each "REACHED THE TOP" (or "LEFT THE HIKE") |
| +1.6 | NEW HIKE and TITLE SCREEN |

**The peaks' names** *(Claude's call)*:
- the Alpine is "Mount Jefferson";
- Lava Lands is "Newberry Crater Rim";
- Glacier Fields is "Mount Hood".

Put them in each Biome 3 entry of `biomes.ts` as `summitName`.

### The letters
| Letter | Look |
| --- | --- |
| P+ | Holographic: the morale foil's pastel rainbow, sliding |
| P | Gold, dark letter |
| A+ | Green #2E9E57 |
| A | Green #4FB565 |
| B | Teal #23A39E |
| C | Mustard #C9A22B |
| D | Orange #E07A2B |
| F | Red #D2443A |

Each has a white letter, a 3 px dark outline and a drop shadow. A penalty value (injuries, abandoned) shows in a pale red.

### Sounds (new, in `tools/audio/sounds.py`)
| Sound | What |
| --- | --- |
| `score-type` | A soft typewriter tick per letter of a row's name |
| `score-count` | Rising ticks while a number counts |
| `score-stamp` | A rubber-stamp thump |
| `score-stamp-p` | The thump with a chime, for P and P+ |
| `score-overall` | A bigger stamp with a cymbal swell |
| `fireworks` | Soft pops and crackle |
| `flag` | The flag's flap |

The music (section 10) starts as the screen opens.

### The painted alternative
Wyatt: "could we also try more of a painted style too to match the trail art and style? Don't get rid of the pixel art one, just make this an alternative to see what it would be like." See `summit-painted.gif`, `summit-painted.png` (Alpine), `summit-painted-lava.png`, `summit-painted-glacier.png` and `summit-painted-climb.png`.

It's the same mountain and the same timeline, drawn with the trail map's own look (`IllustratedMapRenderer`) instead of pixels. It's drawn at full resolution with smoothing, with no 5× art pixels.
- **The sky:** a soft four-color gradient with long pale brush streaks across it, and a hazy sun.
- **The far ranges:** three flat bands with a lit top edge, paler with distance.
- **A sea of clouds:** soft cream lobes with a shaded underside, drifting slowly.
- **The peak:** painted like a map field.
  - **Blotches** in the biome palette's four tones, lighter on the lit face and darker on the shaded one.
  - **Creases** running down from near the top as darker streaks.
  - **A snow cap** with a soft ragged edge that reaches down the creases; a band of forest at the foot.
  - **The map's contour lines:** thin white lines at [30%], every [46 px] of height, wobbling.
  - **The map's stamps:** the biome's conifer stamps thick round the foot (in clumps, larger nearer the viewer), and its rock stamps scattered over the slope.
  - Lava Lands adds a glowing crater and lava runs down the creases; Glacier Fields adds short blue crevasses in the ice.
- **The trail:** the map's dotted path (a pale halo `rgba(244,237,218,.42)` [11 px] wide, dashes #77736A [11/8]). The part the party has walked is drawn solid in the leader's color.
- **The party:** the map's round tokens: each hiker's portrait in a ring of their color, [64 px]. They climb the switchbacks and gather round the flag, hopping at the top.
- **The flag:** a pennant in the leader's color.
- **Fireworks:** soft glowing sparks in the party's colors rather than pixel bursts.
- **A light paper grain** over the whole scene.
- **The board:** the map's cream paper (#F4EDDA) with ink (#2B2520) text, a dark ink rim and rounded corners, in place of the dark pixel board. The title keeps the pixel font, cream with a dark ink edge.
- **Palettes:** each biome uses its map palette (`palettes.json`): Alpine for Mount Jefferson, Lava Lands for Newberry Crater Rim, Glacier Fields for Mount Hood. `PAL` in `painted.html` has the sky, haze, far-range and cloud colors.

**Speed.** Drawing the peak pixel by pixel is slow, so draw the still layers once when the screen opens (the prototype works the peak out at half size and scales it up smoothly), then only move them. Show the screen once they're ready; the prototype waits about a second.

## 13. Hike Abandoned

Wyatt: "Make a unique Game over screen in red with scanlines, with text at the top that reads 'Hike Abandoned,' then show the tally like with the Summit, but the grade is always F, but it can be F- - F++ if done especially well." See `abandoned.png` and `?mode=abandoned`.

It replaces `HikeOverScreen` when no one is left who can keep hiking. It's in whichever look Wyatt picks in section 12 (`abandoned.png` is pixel art, `abandoned-painted.png` painted: the painted mountain in dark reds, with the same rain, scanlines and red board). It's the same layout and timing as section 12, without the climb:
- **The scene:**
  - the same pixel mountain in one dark-red palette (`PAL.abandoned`), the view held halfway up the slope;
  - red rain slanting across it;
  - a dim lightning flicker every [5.3 s].
- **Over everything:**
  - CRT scanlines (black, [34%], every 5 px);
  - a dark vignette;
  - a flicker of the whole screen now and then.
- **HIKE ABANDONED** drops in the same way, in red over dark red with a near-black outline. After it lands it glitches every [2.6 s]: two slices jump sideways for a frame.
- **Under it:** "NO ONE IS LEFT WHO CAN KEEP HIKING · DAY 9".
- **The board** is dark red with a red border. It shows the same rows, scored against how far the party got (section 11), with "Days on the trail" and no letter on that row. The row letters are dimmed toward the red.
- **FINAL GRADE**, "ON MEDIUM", and an **F−, F, F+ or F++** stamped in red outline, like a rubber stamp.
- **The party's portraits**, tinted red, each "LEFT THE HIKE" or "PASSED OUT".
- **TRY AGAIN** (a new hike with the same party and difficulty) and **TITLE SCREEN**.

## Tests

1. **Section 1:** a card with no tree picked has the drift class and all three colors. Picking a tab sets the stamp to that path's color, and picking it again unpicks. The species mark is the family's own `FamilyMark`. The morale pill shows its rule only on hover or focus. Each hiker gets their background art from the table.
2. **Section 1, the back:** a step with 3 levels reads as 3 sections with 2 rules between them.
3. **Section 2:** a press and release without movement on a tab picks it (no drag starts). A press that moves [7 px] starts a drag and lifts the card. On the back, a mini stamp takes the click, not the hidden front. A card at rest has no shine (`.glint` at opacity 0); hovering fades it in.
4. **Section 3:** the shelf's tabs count each kind, and each filters to it. Tags get the table's tilt and offset by slot. The sell box says only "DRAG HERE TO SELL". The record player toggles the music and reads an old jukebox setting. The corkboard's forecast is the next biome's.
5. **Section 4:**
   - a new hike's `runBiomes` has one biome from each slot (Biome 3 from the Alpine, Lava Lands and Glacier Fields), the same for the same seed;
   - an old save loads with Meadow, Boreal Forest, Alpine;
   - challenges in Biome 2 use Biome 2's tier table whichever biome it is;
   - the station after Biome 1 names the run's Biome 2.
6. **Section 5:**
   - in the Painted Hills, Bones weigh 3 within Wildlife against 1 for the others, so about half of Wildlife's resource cards are Bones (a quarter in the Meadow);
   - `nextSpell` in the Alpine can give Snow, and in the Meadow never does;
   - check-in redraws the days past today;
   - over many seeds, a Marshland section's lines are about [13%] paved and [20%] muddy, against the Meadow's 8% and 12% (the multipliers apply before the weights are shared out).
7. **Section 6:**
   - every palette in `PALETTE_NAMES` loads;
   - `paletteFor` maps all eleven biomes;
   - an Oregon Coast land has water along its west edge and no crowns in it;
   - a Lake Country land with a seed has at least one tile whose center is water;
   - a Painted Hills land's open ground uses only stripe colors, and Glacier Fields' rock keeps its rock colors.
8. **Section 7:** a token on a water tile far from the shore gets the kayak, and near the shore the waterline. Off and reduced motion draw no water layer.
9. **Section 8:** `pathStrokes('paved', undefined, false, true)` gives the boardwalk's layers. A Meadow section's paved line is unchanged.
10. **Section 10:** wind on the trail picks `weatherWind` (`ut-alphys`); the summit picks `summit` (`ut-bird-that-carries-you`).
11. **Section 11:**
    - each of the five sample hikes in section 11 gives its rows and overall from the same tally;
    - Z is ×2 at 15 faced on Medium and ×1 at 7.5;
    - an Easy hike's targets are 12/15 of Medium's;
    - spending caps doesn't lower `capsGained`;
    - an old save scores with `partial: true`.
12. **Section 12:** the summit screen, in the look Wyatt picked, runs its timeline, a click skips to the end, and reduced motion shows the end at once (no drops, no shake, no fireworks). If it's the painted look, the screen opens without a visible hitch while its layers are drawn.
13. **Section 13:** a hike that ends early shows Hike Abandoned with F− to F++ by the average, and "Days on the trail" has no letter.
