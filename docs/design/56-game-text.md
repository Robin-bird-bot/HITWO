# 56. Game text: Custom mode, the new Black Diamond, Shop changes, plush hikers, and minigame changes

The words for spec 56 and spec 57 (Part E). A copy of the Game Text doc's **New: Dec 8, Custom** tab.

# Part A: Custom mode

## How Do You Hike?

- **Custom** (no longer `SOON`): "Change the rules: biomes, challenges, weather, minigames, items and more."

## The Custom Hike window

- **Kicker:** `CUSTOM · SLOT {n}`
- **Title:** Custom Hike
- **Presets row:** `PRESETS` · `SAVE AS PRESET` · `RESET`
  - **On a loaded preset's ▾ menu:** `SAVE` · `RENAME` · `DELETE`
  - **Naming a preset:** "Name this preset" · placeholder "Custom {n}" · `SAVE` · `CANCEL`
  - **Deleting one:** "Delete {name}?" · `DELETE` · `CANCEL`
  - **At the limit:** "You have 6 presets. Delete one to save another."
- **Beside a changed rule:** `MEDIUM: {value}`

### The tabs

| Tab | Its line |
|---|---|
| Trail | "Where you hike, and how long each biome is." |
| Challenges | "How many challenges there are, and how hard." |
| Survival | "Injuries, hunger, luck and what you start with." |
| Shops | "Prices at the ranger stations and the Merchant." |
| Weather & Nights | "The Storm, the weather and what happens at night." |
| Minigames | "Which minigames can come up as challenges." |
| Items | "Which items can be found, crafted, bought or packed." |
| Twists | "Extra rules: twists for more golden caps, helpers for fewer." |

### The rules

| Rule | Choices | The line under it |
|---|---|---|
| Biomes | 1 · 2 · 3 | "Pick each biome, or leave it Random." |
| (each biome) | the 12 biomes · Random | `BIOME {n}` under its picture; Random: "Random from the biomes that place can be."; the Nightmare Lands: `BURNED · ABUNDANCE DROPS ×2` |
| Tiles a biome | 4 · 5 · 6 · 7 · 8 · 9 | "How many rows of tiles each biome has between its trailhead and checkpoint." |
| Challenges | 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 in 10 tiles · Every tile | "How many tiles hold a challenge." |
| Challenge tier | 2 easier · 1 easier · As the biome · 1 harder · 2 harder · III → IV → V · Always V | "Every challenge's tier, moved from the biome's usual. III → IV → V is Black Diamond's: the trail in thirds." |
| Opportunities | 0 · 1 · 2 · 3 | "Extra opportunity tiles in each biome." |
| Injuries | The 1st · 2nd · 3rd · 4th | "Which injury passes a hiker out." |
| Appetite each phase | 0 · 1 · 2 | "Appetite every hiker loses at the end of each phase." |
| Luck | −2 · −1 · 0 · +1 · +2 | "Added to every hiker's Luck for scavenging and crafting." |
| Rare finds | Much rarer · Rarer · Usual · More · Many more | "How often scavenging turns up something better than common." |
| Packing | +2 items · +1 · Usual · At most 3 · At most 2 | "What the packing machine gives at the start." |
| The party starts at | Level 0 · 1 · 2 · 3 · 4 · 5 | "With 2 points a level to spend before the first step. Black Diamond starts at Level 3." |
| Prices | ×0.75 · ×0.9 · Usual · ×1.15 · ×1.3 | "Every price at the ranger stations and the Merchant." |
| The Merchant | Every biome · Now and then | "Whether the Merchant's pop-up shop is in every biome." |
| The Storm | Off · Last biome · Every biome · Every biome, faster in the last third | "A storm follows the party up the trail, one row a morning." |
| Weather | As the biome · Always clear · Always rain · Always snow · Always wind · Always heatwave · Changes every day | "What the sky does." |
| Night events | Fewer · A few less · Usual · More · Many more · Every night | "How often something happens to a hiker in the night." |

The Woods Monster rule is gone (Wyatt).

### Twists

- **The head:** `TWISTS ×{t}` · `HELPERS ×{h}` · `GOLDEN CAPS ×{m}`
- **The sections:** `TWISTS · HARDER, MORE GOLDEN CAPS` · `HELPERS · EASIER, FEWER GOLDEN CAPS`
- **A dial a twist or helper overrides:** `RANDOM MODE DECIDES` · `NO NIGHT EVENTS IS ON`

| Twist | Steps | Its line |
|---|---|---|
| Random Mode | Off · On | "Any challenge can be any tier, from any biome." |
| Smog | Off · Smog · Perma Smog | "Smog each afternoon and night. Perma Smog: in the morning too." |
| Energy Drain | Off · −1 a phase · −2 a phase | "Every hiker loses Energy at the end of every phase." |
| Quality Control | Off · Quality Control · Garbage Mode | "Every item −2 Quality. Garbage Mode: every item is Quality 1." |
| Burned Woods | Off · Burned · Scorched | "Abundance drains twice as fast everywhere (Scorched: three times)." |
| Heavy Packs | Off · −1 slot · −2 slots | "Each bag holds fewer items." |
| Fragile Gear | Off · Fragile · Paper Thin | "Clothes wear out twice as fast (Paper Thin: three times)." |
| Closed Shops | Off · On | "Ranger stations sell nothing. The Merchant still comes." |
| One Life | Off · On | "A hiker who passes out is out of the hike." |
| No Tending | Off · On | "Tend can't be used." |
| Speed Hike | Off · On | "Reach the summit in time, or the hike ends." |

| Helper | Its line |
|---|---|
| Perfection Tracker | "A window with what each row needs for a perfect grade, and where you are." |
| No Night Events | "Nothing happens to hikers in the night." |
| All Crafting Revealed | "All 9 crafting cards face up, not just the 3 you flip." |
| Better Crafting Luck | "Higher-tier items come up more when crafting." |
| Map Revealed | "Every tile's nodes and challenges show from the start." |
| Extra Heart | "One more heart, life or strike in every minigame." |
| Slower Minigames | "Minigames run a little slower." |
| Bigger Packs | "Each bag holds 2 more items." |

### On the hike, from twists and helpers

- **The Perfection Tracker:** the top bar's button `PERFECT?`; the window's title `Perfection Tracker`; each row `{now} · P AT {p} · P+ AT {p+}` with `ON TRACK` or `BEHIND`; Days: "A P needs the summit by day {n}."; the hikers' strip `{NAME} · {passed}/{faced} PASSED · {crafted} CRAFTED · {injuries} INJURIES`
- **Speed Hike:** the day bar `DAY {d} OF {n}`; the end: "Out of time: the party didn't reach the summit by day {n}."
- **One Life:** the trail log "{Name} passed out, and is out of the hike (One Life)."
- **No Tending:** "Tending is off on this hike."

### Minigames

- **Header:** `{n} OF {total} ON` · `ALL ON` · `ALL OFF`
- **Each category's header:** `{CATEGORY}` · `ALL` · `NONE`
- **A closed tile:** `???`
- **Too few:** "Turn on at least 8 minigames."

### Items

- **Tabs:** Tools · Clothes · Food · Shelters · Trinkets
- **Each tab:** `{n} OF {total} ON` · `ALL ON` · `ALL OFF`
- **Too few:** "Keep at least 3 {type} on." ("Keep at least 3 foods on.")

### The foot

- **The meter:** `HARDNESS {h}` and one of:
  - `EASIER THAN EASY`
  - `ABOUT EASY`
  - `BETWEEN EASY AND MEDIUM`
  - `ABOUT MEDIUM`
  - `BETWEEN MEDIUM AND HARD`
  - `ABOUT HARD`
  - `BETWEEN HARD AND BLACK DIAMOND`
  - `ABOUT BLACK DIAMOND`
  - `HARDER THAN BLACK DIAMOND`
- **Caps:**
  - `HALF GOLDEN CAPS · ABOUT {b} FOR A B, {a} FOR AN A`, or with a multiplier `HALF GOLDEN CAPS · ×{m} · ABOUT {b} FOR A B, {a} FOR AN A`
  - `NO GOLDEN CAPS · {n} MINIGAMES AND {m} ITEMS ARE OFF` (only the part that applies: `{n} MINIGAMES ARE OFF`, `1 ITEM IS OFF`)
- `◀ Back` · `START ▶`

## During and after

- **Trail slot and trail sign:** `CUSTOM · HARDNESS {h}`
- **The game menu:** `RULES`, then one line for each rule that differs from Medium: "{Rule}: {choice}" (e.g. "Challenges: 8 in 10 tiles", "The Storm: every biome", "The party starts at: Level 2", "Minigames: 41 of 49 on", "Items: 3 off"), then "Twist: {name}" and "Helper: {name}" for each that's on
- **The end board's golden caps strip:**
  - `CUSTOM · HARDNESS {h} · HALF CAPS` (and `· ×{m}` with a multiplier)
  - `CUSTOM · NO GOLDEN CAPS (MINIGAMES OR ITEMS WERE OFF)`
- **Past Hikes:** the chip `CUSTOM {h}`, and the preset's name if one was loaded.

# Part B: the new Black Diamond

## The Nightmare Lands

- **Name:** Nightmare Lands · in a sentence "the Nightmare Lands" · on signs `NIGHTMARE LANDS`
- **Its summit:** Three Fingered Jack
- **The shopkeeper's tip:** "It all burned up there. What's left goes fast, so only take what you need."
- **The biome card's line:** `BURNED · ABUNDANCE DROPS ×2`
- **The Abundance card, on hover:** "BURNED · Scavenging here drains twice as much."

## The areas

| Area | Name | On its line's sign |
|---|---|---|
| 1 | The Ashes | `AREA 1 · THE ASHES · TIER III` |
| 2 | The Embers | `AREA 2 · THE EMBERS · TIER IV` |
| 3 | The Blaze | `AREA 3 · THE BLAZE · TIER V` |

- **The map's corner box:** `NIGHTMARE LANDS`, then `AREA {n} · {NAME} · TIER {t}`
- **Going deeper (the banner):** `AREA 2 · THE EMBERS`, "Every challenge from here is Tier IV. The storm catches up to this line at dawn." (then `AREA 3 · THE BLAZE`, Tier V)
- **The trail log:** "The party reached the Embers. Every challenge from here is Tier IV." (then "the Blaze", "Tier V")
- **The storm catching up (trail log, at dawn):** "The storm caught up to the Embers' edge. It will wait a day."
- **The Hike graph's marks:** `AREA 2` · `AREA 3`
- **The Skill Trails window at the start:** `BLACK DIAMOND STARTS AT PARTY LEVEL 3 · 6 POINTS TO SPEND`
- **The storm's notice, when it speeds up:** "The storm is speeding up: two rows a morning from here."

## Smog

- **Its name:** Smog · the forecast's badge on an afternoon and night `SMOG`
- **The first time (a screen like the weather's):** `SMOG`, "Smoke rolls in every afternoon and stays through the night. Mornings are clear: scout while you can."
- **A covered tile's tooltip:** "Covered by smog."

## Endless

- **At the summit:** `THE TRAIL GOES ON`, "The Nightmare Lands don't end here. Keep going as far as you can? Everyone keeps everything they have." · `KEEP GOING ▶` · `END THE HIKE`
- **A loop's end (the banner):** `LOOP {n}`, "The Blaze goes on."
- **The map's corner box:** `NIGHTMARE LANDS`, then `ENDLESS · LOOP {n}`
- **The trail sign:** `BLACK DIAMOND · ENDLESS`
- **By the day bar:** `{rows} ROWS · BEST {best}`
- **The game menu:** `END THE HIKE` (in place of ABANDON)
- **The end board:** `BLACK DIAMOND · ENDLESS · LOOP {n} · {rows} ROWS`
- **Past Hikes:** the chip `ENDLESS · LOOP {n}`

## Dodge in the Nightmare Lands

- **MORE SETTINGS:** `Walls` · `Normal` · `Fire`
- **A burn (the hit line):** `{NAME} −1 · BURNED`

## How Hard?: Black Diamond's pane

- **Tiles:** `21 TILES · 3 AREAS`
- **In place of the length row:** `THE ASHES · THE EMBERS · THE BLAZE`
- **Tier:** `III`, and under it "then IV, then V, an area each"
- **Under the facts, in green:** `THE PARTY STARTS AT LEVEL 3 · 6 POINTS TO SPEND`
- **Added challenges, new lines:**
  - "Scavenging drains Abundance twice as fast"
  - "No ranger station until the summit"
  - "Smog every afternoon and night in the last area: you only see the tiles next to you"
  - "A storm the whole way, catching up at each area (2 rows a day in the last)" (in place of "A storm in every biome (2 rows a day in Biome 3)")
- **Under the list:** "At the summit, you can keep going: Endless."

## Past Hikes

- **An older Black Diamond try:** the chip `OLD TRAIL`

# Part C: Shop changes

## Player colors

- **The Cosmetics chip:** `PLAYER COLORS` (in place of `TOKEN RINGS`)
- **The colors, in order:** Orange · Blue · Yellow · Purple · Light Blue · Pink · Red · Green · Mint · Teal · Lime · Coral · Lavender · Navy · Brown · White · Charcoal · Fiery · Frost · Galaxy · Toxic · Lava Lamp · Electric · Neon · Ocean · Aurora · Trippy · Gold · Holographic · Prismatic
- **On a card:** its price or `OWNED`; the animated ones also say `ANIMATED`, and Gold, Holographic and Prismatic `SHINE`
- **The preview:** `TRY IT · {COLOR}` · `TRY ON PLAYER {n}` · `USE FOR PLAYER {n}`
- **Hiker Select's picker:** the owned colors, then `MORE IN THE SHOP ▸`
- **The ring refund, on the Trading Post's next visit:** "Token rings are gone, so their caps are back in your wallet: +{n} golden caps." (and, if any, "+{m} prismatic caps")

## New flags

Cherries · Pride · Sunflower · Moon and Stars · Clover · Snowflake · Heart · Smiley · Campfire · Fish · American · Canadian · Swiss · German · Mexican · Fiery · Tie Dye · Icy (the last three also say `ANIMATED`)

## The vending machine

- **The keypad:** `A` `B` `C` `◀` / `1` `2` `3` `4`
- **The Mega Pack's description:** "Draw 5. Every repeat pays. Choose 1 new hiker."
- **The choice pack refund:** "Choice packs are gone, so your unopened ones were paid back: +{n} golden caps."

## Opening a pack

- **The title:** `Choose 1 New Hiker`
- **Under it:** `TURN THEM OVER · REPEATS PAY AS THEY TURN · THEN CHOOSE 1 NEW HIKER`
- **A repeat, once turned:** `COLLECTED · REPEAT {n} OF 3` and what it paid
- **No new card:** the title `All Repeats` and the button `COLLECT ▶`
- **The Mini Pack with two repeats:** `DONE ▶`
- **Under the cards:** `REPEATS PAY WHEN THEY TURN OVER · EACH HIKER CAN REPEAT 3 TIMES`
- **A last repeat, as it turns:** "{Name} is complete! They won't be in packs any more."

# Part D: plush hikers

- **The condition chip's tooltip:** "Very low Stuffing (5 or less): can only sleep, and its traits are off."
- **The Skill Trails window, under its name:** `TRAITS OFF · STUFFING 5 OR LESS`
- **A refused trait action:** "{Name}'s Stuffing is too low to use their traits."
- **The trail log:** "{Name} went floppy: their traits are off until their Stuffing is above 5." · "{Name} perked back up: their traits are on again."

# Part E: minigame changes (spec 57)

## Abandoned Ranger Station

- **A new pop-up rule:** "Listen: a bear's steps get louder as it comes closer."

## Rope Swing

- **Pop-up rules:**
  - Tiers I and II: "Grab a rope anywhere and you slide down to the knot."
  - From Tier III: "**Don't grab the red:** you'll slip and fall."
- **When a hiker slips:** the banner `SLIPPED!`

## Berry Patch

- **The pop-up's text:** "Pick **your own color** of berries before the bears catch you, and before the clock runs out. Each bear has its own ways. Pick up a honey pot and drop it to lure bears away. Stand still in tall grass and the bears walk right past you."
- **Pop-up rules:**
  - "Each hiker needs {share}% of their berries."
  - "One clock for everyone: {seconds} seconds. A slow hiker leaves less for the rest."
  - "The black bear eats only spare berries."
- **The chips:** `ONE AT A TIME` · `{n} BEARS` · `{m}:{ss} FOR THE PARTY`
- **If it goes wrong:** `Caught, or out of time:` fails
- **The top bar:** `TIME {m}:{ss}`
- **Each hiker's row:** `NOW · {n} OF {goal}` · `WAITING · 0 OF {goal}` · `PASSED · {goal} OF {goal}` · `CAUGHT · {n} OF {goal}` · `OUT OF TIME · {n} OF {goal}`
- **Banners:** `BASKET FULL!` (a hiker passes) · `CAUGHT!` · `TIME'S UP!` · `THE PATCH IS PICKED!` (everyone passed)
- **The hint:** `ARROWS OR WASD · PICK YOUR COLOR · E DROPS THE HONEY · STAND STILL IN TALL GRASS`

## Corral

- **While the next hiker gets ready:** `READY…` over them for 2 seconds.

## Rafting

- **The pop-up's text:** "Steer the raft upriver to the dock. **Anything you hit costs a life.** Reach the dock with any life left and everyone passes."
- **Pop-up rules:**
  - "Rapids don't hurt, but they speed everything up and make the raft harder to steer."
  - "Logs drift across the river." (Tier I)
  - "Branches hang out over the water." (from Tier II)
  - "Whirlpools pull you in. Steer hard to get out." (from Tier III)
  - "Waterfall chutes: go through a gap." (from Tier IV)
- **The steering row:** `STEER` · A D · or ← → · or hold a side of the screen
- **The hint:** `A D OR ← → TO STEER · MISS EVERYTHING`

## Snagged Pack

- **The pop-up's text:** "Your pack is snagged! Drag each rope to the socket of the same color. **Ropes can't cross.** Each hiker untangles their own pack."
- **Pop-up rules:**
  - "A ring needs a rope through it, any color."
  - "A diamond needs its own color's rope through it." (from Tier II)
  - "MAX: that rope can't be longer than that." (from Tier III)
  - "MIN: that rope must be at least that long." (from Tier IV)
  - "Every cell needs a rope." (Tier V)
- **The tags on sockets:** `MAX {n}` · `MIN {n}`
- **Under the board (Tier V):** `EMPTY CELLS: {n}`
- **When every pair is joined but it isn't done:** `A RING NEEDS A ROPE` · `THE {COLOR} ROPE MUST GO THROUGH ITS DIAMOND` · `THE {COLOR} ROPE IS TOO SHORT` · `{n} CELLS ARE EMPTY`

## Birdsong

- **Pop-up rules:**
  - Tiers III and IV: "**Other birds chirp too.** Only remember the notes you see."
  - Tier V: "**The bird sings extra notes** that don't show. Only remember the notes you see."

## Trail Gauntlet

Gone: its card, its Gallery tile and its pop-up.
