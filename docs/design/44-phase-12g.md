# Phase 12g: cards that turn by their sides, one row per category, crafting's fixes, five new hikers and the level-up reel

Wyatt's list after playing Phase 12f, his five new hikers and his answers (Dec 2). Numbers in [brackets] are first guesses for Wyatt to tune.

Builds on main after Phase 12f (4ee1c53). **Wins over 09, 38, 42 and 43 where they disagree.**

| # | What | Pictures and prototypes (`docs/mockups/phase-12g/`) |
| --- | --- | --- |
| 1 | A turning arrow on the lifted card's sides; a click on either side turns it, front or back | `card-lifted-front.png`, `card-lifted-back.png`, `prototype/select/` |
| 2 | The back: one row per path, like the Merit Patch concept, in round 3's pastels | `card-backs.png`, `card-lifted-back.png` |
| 3 | Cards in the list: hover a trait to read it, click it to pick it; only the rest of the card lifts it | `select-rows-sidebar.png` |
| 4 | Hiker select: one row per category that scrolls sideways, the circle strip, Show locked, and the sidebar | `select-strip.png`, `select-rows-sidebar.png`, `select-morale-no-locked.png` |
| 5 | Dragging the mouse never highlights text | (everywhere) |
| 6 | Crafting: the reveal shows the cards, waits for CONTINUE, and can be skipped | `craft-reveal-today.png`, `craft-reveal-fixed.png`, `craft-reveal-skipped.png`, `prototype/craft/` |
| 7 | Crafting: any tier up to the crafter's, the Energy paid after, and one trinket recipe | (rules) |
| 8 | The map: a click on a hiker's token always selects them; the tools move and toggle | `map-tools-menu.png`, `map-tools-moved.png`, `prototype/maptools/` |
| 9 | The Ranger Station: icons the same size, more goods on a shelf that scrolls, no Scout Report | `station-shelf.png`, `station-shelf-scrolled.png`, `station-icons-before-after.png`, `prototype/station/` |
| 10 | More challenge variety in every biome | (rules) |
| 11 | Sounds: the Coast, High Desert, Painted Hills, Lava Lands and Glacier Fields ambience, gulls, and slurping | `art/audio/sfx/` |
| 12 | The Andante goes in the repo | (why it was silent) |
| 13 | Five new hikers (Hershal, Sinjon, Erin, Anni, Catie), the Happy and Inspired conditions, and every hiker's difficulty re-rated | `new-hikers.png`, `new-hikers-backs.png`, `prototype/index.html?board=new` |
| 14 | Level-ups: a reel that rolls skill points, and dearer steps | `levelup-reel.gif`, `levelup-reel-*.png`, `prototype/levelup/` |

The prototypes are one page each (open `prototype/index.html` for the cards, `prototype/select/` for hiker select). They share `cards.css` and `cards.js`, the Trail Post card from 43, with this phase's back.

---

## 1. The lifted card turns by its sides

Wyatt: "Add a little arrow on the side of the character cards when the cursor is on the side to show that you can flip it over." And: "When a card is flipped over, make clicking on one of the sides of the card flip it over, if not clicking a trait."

On the lifted card (12e section 19), front **and** back:
- **The sides** are the outer [25%] of the card's width on each side.
- **With the pointer on a side**, a round cream button with a turning arrow (↶ on the left, ↷ on the right, dark ink, [40 px] at the card's scale) pops in half over the card's edge at its middle, and a soft light shades that side ([38%] cream, fading inward). The cursor is a pointer. Leaving the side, both fade in [0.15 s].
- **A click on a side turns the card** toward that side (left turns it left, right turns it right), as the ◂ TURN and TURN ▸ buttons do. They stay.
- **Not on a trait:** over a trait tab, a stamp on the back, or the morale chip, the side does nothing: no arrow, and the click does what that thing does (pick, read, show morale).
- **The middle** of the card does nothing (no turn, no put back).
- The hint at the top says: "Click the card's left or right side to turn it over · click outside it to put it back".

## 2. The back: one row per path

Wyatt: "On the back of the cards, let's go back to the more horizontal layout of paths rather than the linear one from the stamp design, as shown in the attached concept, but keep the stamp art and everything the same. Let's also return to the slightly more pastel coloring it was before."

The concept is card concept B, Merit Patch (`Ui12eCardsB` on the canvas): each path is a row. Everything else on the back stays (the gummed paper, the perforated edge, the name and SHEET, the morale chip and rule, the reading panel).
- **The sheet** is 3 rows, one per path, in the card's path order, [4 px] apart.
- **Each row:** the path's **badge** on the left ([50 px] column): a [30 px] circle in the class color with its class glyph in white, a cream ring and a thin dark rim, and the class name under it ([6.5 px] Bitter caps, in the class color's dark). Then the path's **3 steps** across in equal columns.
- **Each step** is a mini stamp **in pastel**, as in round 3: a [20%] tint of the class color on cream, a [1.5 px] inner rim at [55%], dark words. Its shape badge (diamond, circle or square, as now) on top, its name under it on up to 2 lines.
- **Hovered:** a [30%] tint, lifted [1 px]. **Picked:** a [36%] tint with a [2.5 px] rim in the class color's dark.
- **The reading panel** takes a pastel of the picked step's class color too ([30%] on cream) with a [2 px] rim in its dark, and dark words. The LEVEL tags are cream on the class color's dark. The changed words stay highlighted yellow.
- The START tag on the picked path's first step goes (it doesn't fit the row look; the front shows the pick).

## 3. Cards in the list and the spots

Wyatt: "Have hovering over a character's trait on their card read what it does, and clicking on it select it for them. The card is only maximized if they click on the card somewhere other than the traits or morale."

On every card in hiker select, in the list and in the party spots (not the lifted card, which already has its back):
- **Hovering a trait tab** shows its reading in a tooltip above the tab, after [0.15 s]:
  - a cream box with a [2 px] rim in the class color and a small pointer down to the tab;
  - a caps line in the class color's dark: "LEADER PATH · STEP 1 · TURN ON OR OFF" (with its uses, if it has them);
  - the step's name (Alfa Slab, [14 px]) and its Level 1 words;
  - a last line: "CLICK TO PICK THIS PATH", or "PICKED · CLICK TO UNPICK".
  - It stays inside the screen (it slides sideways at the edges) and is drawn above everything, not inside the card.
- **Clicking a trait tab** picks that path for the hiker (the stamp turns its color, as 43 section 1 does); clicking the picked one unpicks it.
- **Clicking the morale chip** shows its tooltip only.
- **Clicking anywhere else on the card** lifts it (12e section 19). A press that moves [6 px] or more is still a drag.

## 4. Hiker select

### 4.1 One row per category

Wyatt: "When sorting by categories, make each category take up only 1 row, and allow the player to scroll to the side to see the rest."

With GROUP BY on anything but None:
- **Each category is one row** under its ribbon. Its cards sit in a line; the row scrolls sideways (trackpad, shift + wheel, dragging the scrollbar, or the arrows). It snaps gently to cards.
- **The arrows:** a round cream button with ‹ or › at each end, half over the cards, when there's more that way. A click scrolls [80%] of the row's width. A dark fade marks each end that has more.
- **The scrollbar:** thin, gold on dark, under the row.
- The rows leave room on the right for the sidebar (section 4.4).
- With GROUP BY None, the cards wrap in a grid as today.

### 4.2 The category strip

Wyatt: "Make the category icons at the top bigger and just circle icons, with a little banner at the bottom with the name of the class. Same for morale categories. Also, have clicking on them scroll you to it, and replace the search button in the corner with an X that removes them."

Each chip becomes:
- **A circle** [66 px] in the category's color, its glyph in white ([32 px]), with a white inner ring, a dark rim and a soft shadow. Species use the game's family marks; classes, morale types, difficulty and families use their glyphs, as today.
- **A banner** across the circle's bottom: the name in caps (Edit Undo [11 px]), cream on the color's dark, with notched ribbon tails.
- **A count** in a small cream pill on the top left: how many cards the row has.
- **Clicking the circle scrolls** to its row (smoothly, the row's top [20 px] from the top), and its ribbon flashes gold once.
- **An × on the top right** (dark disc, cream ×; it shows when hovering the chip) hides that row. A hidden chip greys out and its × becomes a gold **+**: clicking either brings the row back (the circle also scrolls to it).
- The note under the strip says: "Click a category to go to its row. Press × to hide a row, + to bring it back."
- The magnifier goes.

### 4.3 Show locked

Wyatt: "Add a checkbox in the character select that shows/hides locked characters cards, so you don't have to sift through them if you don't want to."

A checkbox, **SHOW LOCKED**, after ONE CARD PER PATH. On by default and remembered on the device. Off, locked hikers' cards are left out everywhere (rows, counts in the strip and the sidebar, and a category with only locked hikers). The HIKERS count adds "(hidden)" after the locked number.

### 4.4 The sidebar

Wyatt: "Add a sidebar when scrolling through the characters with a filter on that shows you what section you're in, can let you click to a different section, and has a button that returns you to the top."

With GROUP BY on anything but None, once the strip has scrolled out of view:
- **A slim rail** slides in at the right edge, centred top to bottom: a cream pill [52 px] wide with a dark rim.
- At its top, the GROUP BY's word in tiny caps (CLASS, MORALE, SPECIES…).
- **A [30 px] circle for each shown row**, in order, like the strip's.
- **The row you're in** (the last one whose top is above [40%] of the screen) is ringed and larger, with its **name tag** to the left: "SCOUT · 9" on the row's color, with a small pointer.
- **Hovering another circle** shows its name tag instead; **clicking it** scrolls to that row, as the strip does.
- **▲ TOP** at the bottom scrolls back to the top.
- It slides out again when the strip comes back into view.

## 5. No highlighted text

Wyatt: "Is there a way to make it so that dragging the mouse doesn't highlight the text?"

Yes: `user-select: none` (and `-webkit-user-select`) on the whole game (`body` in `global.css`), with text fields (`input`, `textarea`, `[contenteditable]`) set back to `text`. Nothing in the game needs selecting. The rules already there for `[data-previewable]` and `[data-draggable]` can go.

## 6. Crafting's reveal

### 6.1 The bug: the cards turn but stay blank

After KEEP, the other cards turn over greyed (12e section 4). Today they show their **backs** again. The grey is a `filter` on the card's 3D flipper (`.card[data-gone] .flip` in `CraftWindow.module.css`). A filter makes the browser flatten the 3D, so each card's back draws over its front. `craft-reveal-today.png` shows it.

**Fix:** put the grey on the two faces instead (`.card[data-gone] .back, .card[data-gone] .front`), never on `.flip`. The same goes for anything else on a 3D flipper: no `filter`, `opacity` below 1, `mask` or `overflow` on it.

### 6.2 Wait for CONTINUE

Wyatt: "Have them reveal the items. Also, wait for the player to hit continue to move on."

After KEEP:
1. The kept card stays lit with a **KEPT** tag (cream on dark) above it.
2. The others grey, and the face-down ones turn over one by one, [180 ms] apart (was 60), each with the flip sound at [35%].
3. Then the right side shows what was kept (its icon, name and Quality, "into Mom's bag"), the words "Here's what the other cards were. Take your time.", and a gold **CONTINUE ▸**.
4. The take (`craftTake`) happens on CONTINUE, not after [0.8 s] (`craftReveal.holdMs` goes). A click anywhere during the turning still finishes it at once and shows CONTINUE.
5. Under CONTINUE, small: "Don't want to see the others? Settings → Skip crafting's reveal."

### 6.3 A setting to skip it

Settings (in the game's menu and the title's Settings window), after "Skip packing":
- **Skip crafting's reveal** · "Keep your card and go straight on; the other cards stay face down." Off by default, remembered on the device.
- On: KEEP takes the card at once, with no reveal and no CONTINUE.
- Under reduced motion the reveal shows every card at once and still waits for CONTINUE.

## 7. Crafting's rules

### 7.1 Any tier up to the crafter's

Wyatt: "Upgrading the tier at which you can craft should not prevent you from crafting lower tier food, you should be able to craft all of the tiers below what you're currently at as well."

Today the bench offers each type's general recipe only at the crafter's tier (`craftables` in `bench.ts`). Instead:
- **Every tier from I up to the crafter's tier** is offered for each type (food and drinks, tools, clothes, shelters). At a station's Workbench, that's up to its raised tier. Trinkets have one recipe (section 7.3).
- **In the bench,** a type's row shows small tier chips: [I] [II] [III]. The highest is picked when the bench opens. Picking a chip shows that tier's recipe and what it costs. Each tier's recipe is the one it has now (`generalRecipe(type, tier)`).
- **The craft** (`craft` action) carries the tier for a general recipe. It must be at most the crafter's tier. The deal uses it: cards of that tier, [10%] a tier higher, as now.
- Blueprints already craft at any tier up to the crafter's; no change.

### 7.2 Energy after the craft

Wyatt: "Energy costs should come after the action is done--if Gdog is at 7 energy and crafts, it was bringing her down to 6 energy and giving her fatigued, when it really should have kept her at 7 until after she crafted."

Today `applyCraft` pays the Energy before dealing, so Fatigued greys the deal from the lower Energy. Instead:
- **The deal** (and its Fatigued greying, 12e section 13) uses the Energy the crafter has before crafting.
- **The Energy is paid at the end:** after the kept item is in the bag (on the take for a general recipe; right after the item for a blueprint), at the end of `finishCraft`. If nothing could be dealt, it's paid then.
- The pending craft remembers what it costs (`energyCost`). **Bump the save version.** An older save's pending craft has none and pays nothing more (it was paid already).
- Scavenging already pays after the take, and Tend after it tends; moving pays on the move, as it should. Only crafting changes.

### 7.3 Trinkets: one recipe, better odds of a high tier

Wyatt: "I don't want to make any hikers that can craft trinkets at higher tiers. Instead, just make one recipe for trinkets, and increase the odds of getting a higher tier one when crafting."
- **One recipe:** today's Tier I trinket recipe ([5] different random resources, a new set after every trinket). The Tier II–IV trinket recipes go (`basicRecipes.trinket.tiers` keeps one entry).
- **The deal:** each trinket card rolls its own tier: Tier I [55%], II [30%], III [12%], IV [3%]. The crafter's tier, the Workbench and section 7.1's tier chips don't apply to trinkets; the bench shows one TRINKET row with no chips.
- Quality and Mana work as now. Trinket blueprints (from catalogues) keep their own tier.

## 8. The map

### 8.1 A click on a hiker always selects them

Wyatt: "When a hiker is selected, clicking on the icon of a hiker on another tile brings up the move option--when clicking on an icon of another hiker should always switch control over to them rather than any other interaction."

Today a click on a token standing on a tile the selected hiker can move to picks that tile (`pickTile` in `HikerTokens.tsx`). Instead, **a click on a token always selects that hiker** (shift, ctrl or cmd still adds them to a group). To move onto a tile with hikers on it, click the tile anywhere off the tokens, or drag. Remove `pickTile` from the tokens.

### 8.2 The tools move and toggle

Wyatt: "Make the map buttons at the bottom movable and toggleable."

The tools strip (◂ MAP | LEGEND | ROUTES | − 100% + | CENTRE, 12e section 10) gets:
- **A grip** (⋮⋮) at its left end. Dragging it moves the strip anywhere over the map (the dashed gold outline shows the map's area while dragging). On release:
  - within [60 px] of an edge, it sticks to that edge, [14 px] in;
  - on the left or right edge it **stands up** (the buttons stack, the zoom becomes − / 100% / + top to bottom);
  - it never leaves the map's area.
- **A ⚙ at its right end** opens a small card, **SHOW ON THE TOOLS**, with a checkbox for each: ◂ MAP (FOLD), LEGEND, ROUTES, ZOOM − 100% +, CENTRE. Unchecked tools leave the strip. **PUT BACK** shows them all and returns the strip home (bottom centre); **HIDE ALL** hides every tool, leaving just the grip and ⚙.
- ◂ MAP still folds the strip to one tab.
- Where it is, which edge, and which tools show are remembered on the device.

## 9. The Ranger Station

Wyatt: "Some of the item icons in the ranger station are small, scale them all to fit a relatively similar size." And: "Add more resources and blueprints to the shop, add the ability to scroll to see more, and remove the scouting report from the shop."

### 9.1 Icons the same size

The item PNGs fill anywhere from half to all of their canvas (the Advent Calendar half, the resources nearly all), and the shelf draws them at their natural size up to [74 px]. Instead:
- **Trimmed art:** `tools/art/trim_icons.py` writes a copy of each item and resource icon cropped to its drawing with a [4%] margin (`public/assets/items/trim/`, `resources/trim/`). Run it once and commit the copies; run it again when art is added.
- **On the shelf** (and in the buy dialog), every good's icon is the trimmed copy, drawn **[66 × 66 px] with `object-fit: contain`**. A blueprint's white icon is [46 px] the same way.
- `station-icons-before-after.png` shows the change.

### 9.2 More goods, and the shelf scrolls

- **Items:** as now (6 at the first station, 1 more at each later one, at most 10).
- **Resource bundles:** [6] (was 2), each a different resource, 3 of it, at [4] caps (as now). Rocco's Random Resale's pack chance applies to each, as now.
- **Blueprints:** [6] (was 3).
- **The shelf scrolls** up and down: two rows show at a time (six goods each, as now). It snaps gently to rows. A thin gold scrollbar sits at its right, and the bottom fades while there's more, with a small **▼ SCROLL FOR 6 MORE** label under it (the count is how many are out of view). The tabs (ALL, ITEMS, RESOURCES, BLUEPRINTS) and their counts are as today.
- **The Scout Report goes** from the shop (`station.specials` is empty). What's ahead covers what's coming. Keep the code if it's easy to bring back; otherwise remove it and its tests.

## 10. More challenge variety

Wyatt: "Add more challenge variety for each biome, I got follow the Ranger 3 times in a row."

Each biome's pool is small (tiles ÷ 2.5, 3 to 7 cards), so a card lands on several tiles. With 51 challenges there's room for more. In `placePool` (`pool.ts`):
- **A bigger pool:** challenge tiles ÷ [1.6], rounded up, at least [5] and at most [10] cards.
- **At most [2] tiles per card** in a section (3 only when nothing else fits a tile).
- **No neighbours alike:** two tiles joined by a trail line don't get the same card when another fitting card is left.
- **Fresh cards first:** cards that were in the last biome's pool are picked last for the next one's.
- The Trail Infoboard shows the bigger pool as it does now (its posters already shrink to fit); check they still read at 10.

Wyatt (Dec 2): "We'll add new challenges later." Biome-specific challenges are for a later phase.

## 11. Sounds

Wyatt: "I've added some ambient sounds for other biomes, and a sipping sound effect for drinking." And: "Add slurping sound effect for drinking."

In `art/audio/sfx/` (`.ogg` and `.mp3`, 44.1 kHz stereo, cut, looped with a [4 s] crossfade and levelled to the beds already there):

| File | What it is | Where it plays |
| --- | --- | --- |
| `amb-coast` | Waves on the beach with far gulls ([40 s] loop, −22 LUFS) | The Oregon Coast's bed by day |
| `amb-coast-night` | The same waves, no gulls (−24 LUFS) | The Oregon Coast's bed at night |
| `amb-desert` | A dry, hollow wind ("desert monolith", [44 s] loop, −22 LUFS) | The High Desert's and the Painted Hills' bed, day and night (night at [80%]) |
| `amb-glacier` | Open wind ([60 s] loop, −22 LUFS) | Glacier Fields' bed, day and night (night at [80%]) |
| `amb-lava` | Wyatt's lava loop (bubbling and popping) with the wind low and dark under it ([37 s] loop, −23 LUFS) | Lava Lands' bed, day and night (night at [80%]) |
| `amb-gull-1` to `-6` | Single gull calls, [1–3 s] | One-shots on the Oregon Coast by day, every [8–20 s] |
| `item-drink-1` to `-3` | A slurp and swallow, a sip, a sip | `item.drink`: replaces the two made sounds |

- In the manifest: `amb.coast.day`, `amb.coast.night`, `amb.desert.day` and `.night`, `amb.glacier.day` and `.night`, `amb.lava.day` and `.night` (night with `volume` [0.8]), `amb.gull` (6 files), and `item.drink` with the 3 new files, all `status: made`.
- **Which biome uses which:** the Oregon Coast → `coast`; the High Desert and the Painted Hills → `desert`; Glacier Fields → `glacier`; Lava Lands → `lava`. Biome 3's Alpine keeps its own bed (already a mountain wind). Every other biome keeps its slot's bed.
- In `ambience.ts`, a biome with its own beds uses them; the rest keep their slot's (as now). The Coast's day one-shots are gulls and birds; it has no woodpecker.
- `amb.wind` (the weather layer) stays as it is; Glacier Fields' bed is quieter than a windy day's layer.
- Wyatt (Dec 2): "Wind can be the biome 3 ambient noise, unless you can think of a better ambient sound for Lava Fields." And: "Add Desert Monolith to painted hills as well." The wind is Glacier Fields' bed; Lava Lands gets Wyatt's lava loop (Dec 2) with the wind under it; the Alpine already has a mountain wind.
- Add the six rows to the sound list (`33-sound-list.md`) and credit the sources in `docs/ASSETS.md` (Pixabay: soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community (the desert, sips and lava loop)).

## 12. The Andante goes in the repo

Wyatt: "Andante is not playing in the Ranger Station, or other sections it's supposed to." Then (Dec 2): "Andante should be added to the github."

It was set up in 12b as Wyatt's bought copy, kept **out of git** (`public/assets/audio/music/andante.*` is in `.gitignore`), so the live site never had it and those places were silent there. Now:
- **Take `andante.*` out of `.gitignore`** and commit `andante.ogg` and `andante.mp3` from Wyatt's folder (`public/assets/audio/music/`). If they aren't in his folder, ask him for the files; don't make or fetch a stand-in.
- Its manifest entry stays as it is. Check it plays where 12b section 12 puts it: hiker select, packing (both looks), the Ranger Station's record player and the challenge pop-up (`briefing`).
- Note it in `docs/ASSETS.md` as Wyatt's licensed recording.
- **The record player's label** names the song only when it can play. With no file, it says "NO RECORD" and the record doesn't spin.

## 13. Five new hikers: Hershal, Sinjon, Erin, Anni and Catie

Wyatt's designs (Dec 2). Each level's text is Claude's wording of his notes; numbers in [brackets] are his, or first guesses where he gave none. Points, party-level gates and the leveled-step rules are the same as the other trees. Steps are always on unless marked. **Classes, morale types and difficulty are Claude's picks** until Wyatt says otherwise; so is anything marked *(Claude's call)*. The open questions are at the end of the section.

### Hershal (dog, "The Wise Old Man", difficulty [3]): Homebody

**Watcher Path: Guard Dog**

| Step | Levels |
| --- | --- |
| I · Guard Dog (usable at Night) | For [3] Appetite, every hiker on Hershal's tile is [15%] / [25%] / [50%] / [75%] less likely to be hit by tonight's night event. |
| II · Guard Dog II | It costs [2] / [1] Appetite / nothing, and from then on it's always on. |
| III · Guard Dog III | It also covers the hikers on [1] tile next to Hershal / [2] tiles next to him / every hiker in the party, wherever they are. |

- "Less likely" works like the Disco Harness: the hit chance is multiplied by (1 − the share), in `hitChance`. Several shields multiply.
- Using it is a free action at Night *(Claude's call)*.
- At Guard Dog III's levels 1–2, the tiles next to him with the most hikers are covered *(Claude's call)*. Level 3 is every hiker in the party (Wyatt).

**Support Path: Wise**

| Step | Levels |
| --- | --- |
| I · Wise | Each time Hershal earns XP, he earns [1] / [2] / [3] more. Level 4: +3, and then doubled. |
| II · Wise II | It counts for every hiker on Hershal's tile / for every hiker. |
| III · Wise III | Each level-up roll (section 14) gives [1] / [2] more skill points. |

**Entertainer Path: Peacekeeper**

| Step | Levels |
| --- | --- |
| I · Peacekeeper | While Hershal has 10 Morale, each Morale loss of a Dog on his tile has a [50%] / [75%] / [100%] chance not to happen. |
| II · Peacekeeper II | It works while Hershal has [8] or more Morale / [5] or more / always / and for every hiker on his tile, not only Dogs. |
| III · Uplifting | While Hershal has 10 Morale, each hiker on his tile has a [25%] / [50%] chance to gain 1 Morale at the start of each phase *(Claude's call: when it rolls)*. |

### Sinjon (dog, "Tough and Fluff", difficulty [3]): Energetic

**Hardy Path: Fluff Armor**

| Step | Levels |
| --- | --- |
| I · Fluff Armor (toggle) | While it's on, the first challenge Sinjon fails takes nothing from him (no punishment, no cost). Then it turns off and can't come back on until the next biome. Level 2: it also covers the hiker after him in the challenge's order; level 3: every hiker on his tile; level 4: every hiker on his tile and the tiles next to it. |
| II · Fluff Armor II | After it's used, it can come back on in [3] / [2] days, or at the next biome if that's sooner. |
| III · Fluff Armor III | When it's used, Sinjon gains [2] Fur / and is Motivated for a phase. |

- "Fails" means a minigame challenge failed; cost cards don't count *(Claude's call)*.
- **The hiker after him** (Wyatt): the order the hikers play in, picked on the challenge pop-up's start screen. If Sinjon plays last, it covers no one else at level 2.

**Naturalist Path: Doghouse** *(Claude's pick: Wyatt said Architect is only for crafting shelters. Naturalist is the class whose paths pay off on a kind of tile: rivers, weather, Abundance.)*

| Step | Levels |
| --- | --- |
| I · Doghouse | On a tile with a shelter, Sinjon has +[1] / +[2] Luck. |
| II · Doghouse II | Every hiker on his tile gets it too / every hiker on any tile with a shelter. |
| III · Doghouse III | The first phase a shelter is put down on his tile, Sinjon is Motivated. |

**Support Path: Pillow**

| Step | Levels |
| --- | --- |
| I · Pillow | Each hiker who sleeps on Sinjon's tile (Sinjon too) has a [25%] / [35%] / [45%] / [50%] chance to gain 1 Energy. |
| II · Pillow II | It gives [2] / [3] Energy instead. |
| III · Pillow III | Whoever it gives Energy to is also Energized / and Motivated, for [1] phase. |

- Wyatt wrote "energetic": that's a morale type, so this reads it as **Energized** (the condition, +1 Energy while it lasts).

### Erin (human, "Modern Art", difficulty [4]): Extrovert

**Architect Path:** Artisan Architect (Tier II shelters), Experienced Architect (Tier III), Master Architect (Tier IV), each at Quality 2 or less, then 3 or less, then any Quality. The same shape as the Chef, Seamstress and Smith paths: `crafts(erinArchitect, 'Erin', 'shelters', ['Artisan Architect', 'Experienced Architect', 'Master Architect'])`.

**Crafter Path: Artist**

| Step | Levels |
| --- | --- |
| I · Artist | Crafting gets [1] / [2] more flips. |
| II · Artist II | Items Erin crafts get +[1] / +[2] Quality (at most 5). |
| III · Artist III | The chance of a card a tier higher in her deal goes from [10%] to [20%] / [30%]. |

**Support Path: Chatter**

| Step | Levels |
| --- | --- |
| I · Chatter | While Erin sits by the fire, the hikers on her tile are [25%] less likely to be hit by tonight's night event / [50%], and on the tiles next to it / [75%], and up to [2] tiles away. |
| II · Chatter II | When Erin gains Morale by the fire, every hiker on her tile gains it too / and she gains [1] more. |
| III · Instructor (usable, once a day) | For [4] / [3] / [2] Morale, a hiker on Erin's tile gets another action this phase *(Claude's call: on her tile, like Agility Class)*. |

### Anni (human, "The Traveler", difficulty [5]): Wanderlust

**Chef Path:** Artisan Chef, Experienced Chef, Master Chef: the same path as Gdog's, word for word.

**Crafter Path: Wine Expert**

| Step | Levels |
| --- | --- |
| I · Wine Expert | Each food card in Anni's crafting deal has a [25%] / [50%] / [75%] chance to be a drink of the same tier instead. |
| II · Wine Expert II (toggle) | Level 1: it can be turned off; while it's off, drink cards in her deal turn into food at the same chance. Levels 2–3: crafting food gets [1] / [2] more flips. |
| III · Wine Expert III | A card Wine Expert turned gets +[1] Quality / +1 Quality and +[1] tier / +[2] Quality and +1 tier. Never above Quality 5 or Tier IV. |

- It works on the deal's cards, like Chaotic Crafter, so she sees what turned *(Claude's call)*.

**Trekker Path: Traveller**

| Step | Levels |
| --- | --- |
| I · Traveller (usable) | For [4] / [3] / [2] Energy, Anni can move again this phase. The move costs Appetite as usual. |
| II · Traveller II | When she moves on with Traveller, the tile she passes through is revealed, but its challenge or opportunity doesn't happen. If she stays there, it happens. |
| III · Plane Ticket (usable) | For [3] / [2] Energy, Anni moves to any tile with another hiker on it. |

- Traveller II means a challenge on the tile she reaches first waits until the end of her turn: it opens only if she doesn't move on. The map shows the tile's challenge with a "waiting" mark meanwhile.
- Plane Ticket costs no Appetite and uses her action *(Claude's call)*.

### Catie (human, "The Artist", difficulty [4]): Foody

**Hardy Path: Nugget Puker**

| Step | Levels |
| --- | --- |
| I · Nugget Puker | After Catie eats the last bite of a food or drink, she gets a Puked Nuggets (the item there already: Tier I, Quality 1, +1 Appetite a bite). It has [1] / [2] / [3] bites. |
| II · Nugget Puker II | When Catie eats Puked Nuggets, she gains [1] Morale / and [1] Energy. |
| III · Nugget Puker III | Catie can give Puked Nuggets to other hikers; whoever else eats them gets Food Poisoning / without the Food Poisoning. |

- Eating Puked Nuggets doesn't make more (as with the old trait). Until III, they can't be given, dropped into another bag, or sold *(Claude's call)*. With a full bag she gets none, and the Trail Log says so *(Claude's call)*.

**Crafter Path: Artist** (the same as Erin's).

**Entertainer Path: Language Teacher**

| Step | Levels |
| --- | --- |
| I · Language Teacher | Sitting by the fire gives every hiker sitting there with Catie [1] / [2] / [3] more XP *(Claude's call: everyone sitting with her, since she's teaching)*. |
| II · Language Teacher II | Sitting by the fire makes every hiker on her tile **Inspired** for [1] / [2] / [3] phases. |
| III · Family Gathering | When every active hiker sits by the fire on the same tile, they're all Motivated for a phase. |

- **Conditions renamed:** today's Inspired ("Every Morale gain is 1 larger.") becomes **Happy**, with the same effect. The new **Inspired**: "Every XP gain is doubled." Update everything that gives Inspired today to give Happy.

### For all five

- They become playable (`DESIGNED_HIKERS`) with these morale types; their old `slots` traits go, as the others' did.
- Their cards, portraits, titles and households are the ones they have; new steps use a placeholder icon until Wyatt's.
- **XP doubling doesn't stack** (Wyatt: fair): Wise's ×2, Inspired and Rain Lover II each double XP; two or three at once still double it once.
- **Repeated paths are on purpose** (Wyatt): Anni's Chef Path is Gdog's, and Erin and Catie share Artist.
- **Classes after this update** (51 paths): Crafter 5, Hardy 5, Entertainer 5, Support 4, Leader 4, Scavenger 4, Naturalist 4, Chef 3, Trekker 3, Packer 3, Follower 2, Scout 2, Architect 1, Watcher 1, Smith 1, Tailor 1, Merchant 1, Daredevil 1, Jack 1.

### Difficulty, re-rated from the trees

The numbers so far were the first guesses in `07-characters.md`, from the old traits. Re-rated from the trees *(Claude's picks, for Wyatt)*: 1–3 is mostly always-on, 4–5 has a usable or toggle or wants a certain place, 6–7 has several to time.

| Hiker | Was | Now | Why |
| --- | --- | --- | --- |
| Gdog | 4 | [2] | Every step is always on |
| Brutus | 3 | [2] | Random, all always on |
| Grandpa Wink | 5 | [3] | Always on; one Move All to time |
| Duke | 5 | [3] | Always on; wants company nearby |
| Finn | 2 | [3] | One toggle; Copydog wants others to scavenge first |
| Mom | 3 | [3] | Wants Dogs nearby; one usable |
| Hershal | 3 | [3] | One usable that becomes always on; wants 10 Morale |
| Sinjon | 2 | [3] | One toggle to time; wants shelters |
| Cody | 4 | [4] | A toggle to face challenges alone; food to manage |
| Pearl | 4 | [4] | Wants to be alone and near rivers |
| Scarlet | 3 | [4] | Wants the fire and Cody or Duke; two toggles |
| Erin | 4 | [4] | Wants the fire; one usable |
| Catie | 4 | [4] | Nuggets to manage; wants everyone at the fire |
| Ellie | 5 | [5] | Two usables and Loud |
| Anni | 2 | [5] | Two usables and a toggle |
| Grandpa Sherman | 7 | [5] | Day naps and off-line moves to time |
| Wyatt | 7 | [6] | Two usables and a toggle, twice a section |

### Wyatt's answers (Dec 2)

- **Wise:** "+1, +2, +3, then x2 on top."
- **Wise III:** the extra points now add to each level-up roll (section 14).
- **XP doubling:** "I think that's fair" (counts once).
- **Chatter:** "cap it at 75%."
- **Repeated paths:** "The paths are supposed to be repeated."
- **Classes:** "don't make Doghouse architect, since architect should only be for *crafting* shelter. The rest of the classes look good."
- **The hiker behind him:** "in relation to the hiker order in the minigame, picked at the starting screen."
- **Guard Dog's "All hikers":** "everyone in the party."
- **Traveller II and Plane Ticket:** as written.

## 14. Level-ups: a reel for skill points, and dearer steps

Wyatt: "each level should add more than 1 skill point. Let's make a system where you randomly get a range of skill points based on what level you're at, and let's also increase how much upgrades cost. Tier II should cost 2, and Tier III should cost 3. For the game, a horizontal slot should play once the level up happens, with a visual style similar to CS:GO crate openings, but in this game's art style, and matching the level up graphics. You press a button or click to stop it, and it randomly gives you a certain amount of skill points." And: "have a very rare chance to land on a spot which gives you a free trinket and lets you roll again, and less rare spaces which give you bonus xp (so you start a little further into the next level) and let you roll again."

See `levelup-reel.gif`, `levelup-reel-spinning.png`, `levelup-reel-points.png`, `levelup-reel-xp.png`, `levelup-reel-trinket.png` and `prototype/levelup/` (`?level=1`–`8`; `?force=3`, `xp` or `trinket` lands on that).

### 14.1 What a level gives

Each party level gives **one roll** instead of 1 point (`pointsPerLevel` goes). The roll's outcomes, by the level just reached:

| Level reached | +1 | +2 | +3 | +4 | +5 | Average |
| --- | --- | --- | --- | --- | --- | --- |
| 1–2 | [70] | [22] | [8] | | | 1.4 |
| 3–4 | [35] | [45] | [17] | [3] | | 1.9 |
| 5–6 | | [35] | [42] | [18] | [5] | 2.9 |
| 7 and up | | | [45] | [38] | [17] | 3.7 |

- These are weights among the point outcomes. On top, at every level: **Bonus XP + roll again** [6%] and **Free trinket + roll again** [1.5%]; the points share the other [92.5%].
- **Bonus XP:** [20%] of the XP the next level needs (e.g. Level 3 → 4 needs 50, so +10). It goes on the bar, so the party starts further into the next level. If it reaches another level, that level's roll comes after this one.
- **Free trinket:** a random trinket, its tier by section 7.3's odds, Quality [3]. A small "WHO CARRIES IT?" picker shows the party; hikers with a full bag are greyed. If every bag is full, it's [5] caps instead *(Claude's call)*.
- **Roll again:** after either special, the reel spins again for the same level.
- **Wise III** (section 13) adds its [1] / [2] to the points the roll gives, shown as "+1 WISE" next to the result.
- Over a hike of about 7 levels that's about 16 points (was 7).

### 14.2 Steps cost more

`trails.cost`: **Tier II [2]** (was 1), **Tier III [3]** (was 2). Another tree's Tier 1 ([2]) and a step's next level ([1]) stay. Points already spent in an old save stay spent.

### 14.3 The reel

It plays in the night recap (35 section 7), right after each "PARTY LEVEL N!" stamp, over the same spinning rays, under the XP bar.
- **The heading:** ROLL FOR SKILL POINTS on the left, "LEVEL 3 · 1 TO 4 POINTS" on the right (Edit Undo, cream and tan).
- **The window:** [1080 × 176 px], a dark panel with a gold rim and a dark outer rim, its ends fading to dark.
- **The tiles:** [128 × 140 px], [12 px] apart, dark with a faint rim, and a glowing bar along the bottom in the outcome's rarity color (the game's rarity colors, by its chance: 30% or more Common, 15% Uncommon, 6% Rare, 3% Epic, under 3% Legendary; Bonus XP is Epic purple; the trinket is Mythic cyan).
  - **Points:** a star in the rarity color, "+2" big, POINTS under it.
  - **Bonus XP:** "+10 XP", BONUS XP, and a ROLL AGAIN tag.
  - **Free trinket:** a trinket's picture, FREE TRINKET, and ROLL AGAIN.
  - The strip is drawn from the same odds, so rare tiles go by rarely.
- **The marker:** a gold line down the middle with a triangle at each end.
- **What's in it:** under the window, a chip for each outcome with its color and chance ("+3 POINTS 16%").
- **STOP!:** a big gold button that pulses; a click on the reel or Space does the same. Until then it spins at [2600 px/s] and keeps spinning (after [4 s] the hint under it brightens).
- **Stopping:** the roll happens when STOP is pressed (the engine's seeded roll; where it stops doesn't change it). The reel slows over [2.4 s] (ease-out) to land about [26] tiles on, with the marker stopping at a random spot on the tile, then settles onto the tile's middle in [0.26 s].
- **Landing:** the tile grows and glows in its color, the others dim, the marker fades, the rays spin faster, confetti bursts in its color, and the result stamps under the reel in the recap's tilted-stamp style: "+3 SKILL POINTS!" (orange), "BONUS XP +10! ROLL AGAIN" (purple, and the bar fills by that much), "FREE TRINKET! ROLL AGAIN" (cyan, then the carrier picker). A line under it: "3 points to spend in the Skill Trails".
- **Sounds:** a tick each time a tile passes the marker (made in code, like the packing reels: square wave, alternating [1100] / [1500 Hz], [40 ms]); landing plays `card.rare`, `card.reveal.rare` (under 20%) or `card.reveal.veryRare` (under 6%, and the trinket).
- **Then:** CONTINUE goes on to the next level's stamp and roll, or into the Skill Trails as today.
- **Reduced motion:** no spin; STOP shows the result after a short fade.
- **The Party LV pill** during the day shows "ROLL WAITING" instead of points when a level was reached and not rolled yet.

### 14.4 In the engine

- `party.rolls`: the levels waiting for a roll. `addPartyXp` adds to it instead of giving points.
- A `rollLevel` action takes the first waiting level, rolls with the state's RNG, and applies it: points, bonus XP (which may add another waiting roll), or a trinket (then `giveRollTrinket` with the chosen hiker, or caps).
- `BALANCE.trails.levelRoll`: the bands, the two specials' chances, the bonus XP share and the trinket's Quality. `BALANCE.items.trinketTierOdds` for section 7.3.
- **Old saves:** levels already reached keep the points they gave; no rolls are owed. Bump the save version.
- **Debug:** the debug panel can force the next roll's outcome.

---

## Tests

1. **Section 1:** on a lifted card, a click in the outer [25%] turns it toward that side, on the front and the back; a click on a trait, a stamp or the morale chip doesn't turn it; a click in the middle does nothing.
2. **Section 2:** the back has 3 rows of a badge and 3 steps; clicking a step reads it and tints the panel.
3. **Section 3:** hovering a tab shows its tooltip; clicking a tab picks or unpicks without lifting; clicking the picture lifts.
4. **Section 4:** with GROUP BY on, each category is one row; a chip's circle scrolls to its row; × hides it and + brings it back; SHOW LOCKED off leaves no locked card anywhere and is remembered; the sidebar shows past the strip, rings the row in view, jumps, and ▲ TOP returns.
5. **Section 6:** after KEEP every card shows its face; nothing is taken until CONTINUE; with the setting on, KEEP takes at once.
6. **Section 7.1:** a Tier II crafter can craft food at Tier I and II; the Tier I craft pays Tier I's recipe and deals Tier I cards (with the higher-tier chance); a craft above the crafter's tier is refused.
7. **Section 7.2:** a crafter at 7 Energy is not Fatigued during the deal and drops to 6 after the take; a save with a pending craft from before loads and pays nothing more.
8. **Section 8.1:** with a hiker selected, a click on another hiker's token on a reachable tile selects that hiker and doesn't move.
9. **Section 9:** the shelf holds the new stock, scrolls, and has no Scout Report; every icon fills its box.
10. **Section 10:** with a fixed seed, no section's pool card sits on more than 2 tiles when others fit, and no two joined tiles share a card when others fit.
11. **Section 11:** each new id is in the manifest with its files; the Coast plays its bed and gulls, the Painted Hills the desert bed, Lava Lands its own; drinking plays one of the 3 slurps.
12. **Section 12:** with a fresh clone (no local files), the Ranger Station plays the Andante.
13. **Section 13:** each new step at each level does what its row says, with a fixed seed where it rolls; Happy keeps the old Inspired's effect and the new Inspired doubles XP; XP doubling counts once; old saves with today's Inspired load as Happy.
14. **Section 7.3:** a trinket deal's tiers follow the odds with a fixed seed, whatever the crafter's tier.
15. **Section 14:** a level adds a waiting roll and no points; `rollLevel` gives points in the level's range with a fixed seed; Bonus XP adds 20% of the next level and keeps the roll waiting; a trinket goes to the chosen hiker (or caps with every bag full) and keeps the roll waiting; Tier II costs 2 and Tier III 3; an old save loads with its points and no rolls.
