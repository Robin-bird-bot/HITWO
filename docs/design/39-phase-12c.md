# Phase 12c: game changes after the Phase 12b playthrough

Wyatt's list from playing Phase 12b (November 29), plus **Sit by the Fire** (section 22), the **3×3 crafting deal** (section 23), a **pixel-art title screen** (section 24) and **better rows in the packing slots** (section 25), which come in this update. The numbers are Wyatt's, so they match the design doc's UI tab ("Next update: Wyatt's list"). Items are in `37-item-tiers.md`, and trees in `38-hiker-trees.md`.

Numbers in [brackets] are first guesses: put them in `balance.ts` with `TODO(wyatt)`. *(Claude's idea)* marks mine.

---

## Map and windows

**1. Caps in the slot machine's starting bundles.**
- Add caps-only bundles: [3] caps, no resources.
- Other bundles can swap one resource for 1 cap.
- How often each shows: [1 in 6] for caps-only, [1 in 4] for a cap swap.
- Where: the packing machine's bundle reels (`src/ui/packing/machine.ts` and the bundle data it reads).

**2. The Trail Infoboard: a new look** (Wyatt: better textures and graphics, a blur instead of the wood background). Mockup: `mockups/phase-12c/infoboard.png`. A working page: `mockups/phase-12c/infoboard-prototype/index.html`; open it in a browser, and every part is CSS or SVG over the textures. **What it does is unchanged**: posters, PIN ONE MORE, WHERE IS IT?, the purse, the sounds. Only the look changes (`src/ui/infoboard/`).
- **Background:** no wood. The kiosk sits over the live trail map, blurred: `backdrop-filter: blur(14px) saturate(.95) brightness(.6) sepia(.15)`, with a dark vignette at the edges.
- **Textures** are in `art/infoboard/` (512 px tiles that repeat seamlessly, WebP). Copy them to `public/assets/infoboard/`. Each one is made from noise in the same way, so more can be added to match: wood-plank, wood-sign, bark, cork, steel-green, paper, kraft, shingle.
- **The parts, top to bottom:**
  - **Roof:** cedar shingles drawn in SVG. There are 7 rows of random-width shingles (30–60 px), each a tone from the list in the prototype with the bark texture laid over it. The bottom edge of each row shades the row below. A ridge cap and dark barge boards finish it. Use a fixed seed, so the roof never changes between openings.
  - **Fascia and header sign:** wood-sign. The sign is routed wood: cream Edit Undo letters with a dark edge above and a faint light edge below, a carved inner border, and two bolts. The text is "<BIOME> TRAILHEAD", with "TRAIL INFORMATION" under it.
  - **Posts:** bark, shaded like logs.
  - **Frame and ledge:** wood-plank, with a bolt in each corner.
  - **The board:** cork, with an inner shadow from the frame.
  - **Face-up posters:** paper, a peeled corner, the art with a little sepia and the paper's grain over it, the name in Edit Undo, the kind in Pixelify, and the tier pill. A glossy pushpin holds each one, in red, yellow, blue or green.
  - **Face-down posters:** kraft backs with a stamped "?" and "1 CAP TO PIN" in stamp ink.
  - **Map:** laminated, with a white border, a gloss streak, 4 silver tacks, a caption ("MEADOW · BIOME I") and a scale. Keep today's drawing (land colors by biome, trail, river, trees, checkpoint, YOU ARE HERE) and add a compass.
  - **Notes:** a yellow sticky held by tape ("PACK IT IN / PACK IT OUT") and a lined index card ("STAY ON THE TRAIL").
  - **Tip boxes become park fee boxes ("iron rangers"):** steel-green bodies with a lid, a coin slot, rivets and a few paint chips. Each has a cream plate with the acorn price and the action. They hang on the bottom of the frame. The acorn now drops into the slot; the jiggle, the shake and the red price stay.
  - **Party purse:** a stitched leather tag.
  - **Close:** a round wooden button, top right.
  - **A line under the board:** "HOVER A POSTER to read it. Drop 1 cap to pin up another, or 3 to find one on the map."

**3. Tile icons and their popups.**
- Better icons for challenges, campsites, opportunities, checkpoints and the rest.
- A small popup says what each is: on hover on a computer, on tap on touch. One line, plus a second line when the tile has something known (a revealed challenge's name and tier).

**4. Scavenging: flip first, then pick.**
- Clicking a face-down card only flips it.
- Clicking a face-up card selects it (`ScavCard.tsx`).
- The brush reveal (a setting) works as now.

**5. Party panel: open and close without selecting.**
- Clicking the portrait only selects the hiker.
- A small ▾ button under the portrait opens the panel.
- A ▴ arrow at the bottom of an open panel closes it, without selecting (`PartyFrames.tsx`).

**6. The Blueprints button in the bottom bar goes.** Blueprints are in the crafting window's Recipe Book. If anything only that button reaches, move it into the Recipe Book *(Claude's idea)*.

**7. Legend and zoom move** to a small stack at the map's bottom right, like map apps *(Claude's idea)*. They stay out of the way of the party panel and the next-step button (`MapControls.tsx`).

**8. The party goal window** comes out of the informative view for now (`TopBar.tsx`, `SimpleTop.tsx`). Keep the code; objectives come back in Phase 13.

**9. Traits you can switch or use** go at the top of the hiker's inventory panel, as buttons with their uses left. Examples: Leash Puller, Alpha Dog II, Beggar II, Singer, Agility Class, Minigame Master.

**10. Bug: the portrait's ray effect** draws over the portrait and the name banner. Draw it behind both.

**11. The night XP screen:** drop the top banner ("Day · Meadow · the party makes camp").

**12. Bug, still open from Phase 12b: party panels show over the challenge preview.** `layers.ts` fixed the stacking, but panels still sit above the preview.
- New rule: while any main window is open, every other panel hides. Main windows include the challenge preview, crafting, scavenging, the station and the infoboard.
- Panels come back when it closes.
- Test it with the challenge preview and every frame open.

**13. Recipes show every resource that fits.** A slot that takes "fish, meat or mushroom" or "Forest or River" shows all of them, not just the first.
- *(Claude's idea)* The slot's icon cycles through the choices every [1.5 s] with a quick fade.
- Where there's room (the Recipe Book's open page), show them all side by side.

**14. Squirrel Theft gets a time limit:** [6 s] *(first guess)*. When it runs out with the squirrel's happiness bar still too low, the squirrel gets away with what it stole (Wyatt).

**15. Taking resources back while scavenging** (Bundle of the Wild and other pick-your-resources cards).
- Each picked resource gets a − to take 1 back.
- The Clear button gets bigger and uses the Edit Undo font.

**16. The night wheel.** Crafting and scavenging are missing at night.
- The top half holds the night's main actions (Sleep, Keep Watch, Sit by the Fire).
- The bottom half holds the rest: Scavenge, Craft, Tend, Move, Move All, Use item.
- An action that will cost Energy at night is purple, except Keep Watch.
- Where: `wheel.ts`, `ActionWheel.tsx`, and the side grid in the same order.

**17. Night lights.**
- **One lantern per tile.** The hiker who got there first, or led the group there, holds it. A hiker alone keeps their own.
- **A setting, "Night light":**
  - Lanterns (default).
  - Headlamps: each hiker's beam follows the mouse; on touch, it points at the last tap.
  - Red headlamps: the same, in red, like real hiking headlamps in red mode.
- Where: `NightLights.tsx`, `nightPools.ts`, and the settings table in `35-ui-overhaul.md`.

**18. Side-grid mode:** smaller action buttons, about [80%] of today's.

**19. Skill Trails screen.**
- A clearer sign that a tier waits on party level: a gate on the path with "Party Level N".
- Lower the split, so the step's cost doesn't hide it.
- Each of the 3 paths starts at the trailhead itself, instead of one path splitting in 3.
- Every path type is called "Path": Leader Path, Daredevil Path (`AREA_WORD` in `classes.ts`).
- Where: `src/ui/trails/`.

**20. Night events that mix up resources** show which ones changed when clicked: before and after, side by side.

**21. Clearer negative conditions.**
- The party frame gets a red tint while a negative condition is active.
- A stat bar turns yellow, then red, while it's causing a penalty (Fatigued, Exhausted, Hungry and so on).
- The condition's own color doesn't change.

## 22. Sit by the Fire

It has been held since Phase 6. It comes in now (Wyatt).
- **When:** any phase, day or night.
- **Cost:** no Energy or Appetite, but it uses the hiker's action (Wyatt).
- **Morale:** when 2 or more hikers sit by the fire on the same tile in a phase, each of them gains 1 Morale.
  - It replaces the old rule (+1 per other hiker, up to 3).
  - It keeps its +1 XP (`xp.fire`).
  - *(Claude's idea)* Both gain the moment a second hiker sits; anyone who joins later that phase gains 1 too.
- **The wheel:** Sit by the Fire turns orange while a hiker on that tile is already sitting there, so you can see that joining pays. The same goes for the side grid. Its line becomes "Sit by the fire." (not "tonight"), and the "Soon" in `hikerInfo.ts` goes.
- **A fire on the map:** the campfire light pool and the warm glow (`nightPools.ts`, `illustrated/grade.ts`) show on any tile where someone is sitting by the fire, in the day too *(Claude's idea: a small fire sprite by day)*.
- **What switches on:** everything that waited on it.
  - Singer, Chatty (its +1 part), Storyteller, Comedian and Bah Humbug (`onSitByFire`, `onTileSitByFire`).
  - Frozen Fingers (a cost card now) and the old Bear Country's fire watch, where they still exist.
  - Scarlet's Entertainer Path (`38`).
  - Fire Kindling and Substitute Friend (`37`).
- **Fire Kindling (tool, Tier I):** this phase, every hiker who gains Morale sitting by the fire on this tile gains [+1–3] more.
- **Substitute Friend (clothes, gear, Tier I):** the wearer gains the fire's Morale even with nobody else sitting there.
- **Sound:** `act.sitByFire` plays when it's picked, and the `amb.fire` loop layers in while someone sits by the fire on the selected hiker's tile, by day too. Both are already made.
- **Tests:** 1 hiker alone gains nothing; 2 gain 1 each; a third who joins gains 1; Substitute Friend works alone; Fire Kindling adds its amount; the action still uses the hiker's action.

## 23. Crafting: the 3×3 deal

Wyatt picked the Phase 12 design for a general recipe's deal: 9 face-down cards, flip 3, keep 1. Anything that "draws another card" when crafting gives 1 more flip instead. The rules are in `37-item-tiers.md`, section 4; the mockup is `docs/mockups/ui-overhaul/15-craft-basic-deal.png`. Use the card backs and green Quality lights from that design, and the `card.flip` sound.

## 24. Title screen: a pixel-art trail, from day to night

> **Replaced by `46-menu-and-trail-passes.md` (Dec 3):** the game opens on Who's Hiking? and the trail-map menu. The pixel-art title is retired; its art stays in `public/assets/title/`.

Wyatt (November 30) wanted the autumn option's background, without the cabin, with the trail running across the screen. The sky goes from blue to an orange sunset and then a purple night. Small hikers walk the trail one way, then back, the view pans with them, and now and then it rains, snows or blows. The logo is new: cute, rounded letters set close together, like his "Town Keeper" example, with grass and little pines on "Woods". The menu is Singleplayer, Multiplayer, Gallery, Shop and Settings. (This replaces "Firefly Night", which Wyatt picked on November 29.)

**The reference is the working prototype:** `mockups/phase-12c/title-prototype/index.html`. Open it in a browser. Its "Preview controls" button jumps to any time of day, speeds it up and calls up the weather; they're only for the prototype. Pictures: `title.png` (day), `title-day-sunset-night-rain.png` and `title-singleplayer.png`. It replaces today's title screen in `src/ui/title/`: the backdrop layers, sunburst, halftone, falling leaves and logo 4. Keep logo 4 in the assets.

- **Real pixels.** The scene is drawn at 320 × 200 and shown at 5× on the 1600 × 1000 stage, nearest-neighbour. Positions below are in art pixels.
- **The scene** is `scene.js`, plain canvas code with no libraries. Port it to `src/ui/title/pixelScene.ts` with the same parts and numbers, and draw it on a canvas behind the logo and menu. Its art is made in code from a fixed seed, so there are no background images.
  - **Layers, back to front:**
    - the sky in 8 dithered bands, with the sun, moon and stars;
    - clouds;
    - far blue mountains;
    - far pines with lit tips;
    - nearer pines;
    - the ground, with the trail across it at row [174] and tufts of grass;
    - bare trees in front, as in the autumn option.
  - **Each layer is a map of palette slots**, so the scene is recoloured as the day goes by. The layers are redrawn every [120 ms]; the colours aren't recomputed every frame.
- **The day loop** takes [2 minutes] and opens on a blue morning (Wyatt picked a loop):
  - **Order:** day → a golden afternoon → an orange sunset (the autumn option's colours) → a purple dusk → night → a pink dawn → day.
  - **The colours** are listed per time of day at the top of `scene.js`. Between them, every slot blends smoothly.
  - **Sun and moon:** the sun rises on the left at dawn, passes behind the logo, and sets on the right at sunset. The moon does the same by night.
  - **Stars** come out at dusk and twinkle. **Fireflies** glow over the ground at night. A few **autumn leaves** drift down by day.
- **Hikers and dogs** (Wyatt: generic ones, not the game's hikers):
  - Each walk is a small group: 1–3 people with packs and hats in random colours, and 0–2 dogs.
  - They walk in from the left, cross the screen on the trail, and walk off the right side. After a short pause ([3–6 s]) the same group walks back. Each round trip brings a new group.
  - They walk at [16] art px/s, and each has a 2-frame walk.
  - At night each person wears a headlamp: a lit pixel and a faint beam on the trail ahead (the Night lights setting, #17, in small).
- **Parallax:** the view pans with the walkers at [5] art px/s, in their direction, and eases to a stop between walks. Nearer layers move faster: clouds ×0.18, mountains ×0.3, far pines ×0.48, near pines ×0.7, ground ×1 and bare trees ×1.5. Clouds also drift a little on their own. Draw the layers at whole stage pixels (a fifth of an art pixel), so the pan is smooth.
- **Weather, now and then:**
  - **Timing:** after [40–75 s] of clear weather, a spell of rain, snow or wind (never the same twice in a row) comes in over [3 s], lasts [14–22 s] and fades out. The first comes after [25–40 s].
  - **Rain** greys and darkens the scene and splashes on the ground. Hikers dim a little.
  - **Snow** paints the scene a little paler, and the flakes drift side to side.
  - **Wind** sends streaks across the screen and blows a flurry of leaves.
- **The logo** (`art/title/title-logo.png`, 230 × 74) sits at left 45, top 6.
  - **Look:** "HIKE IN THE" in orange over a big "WOODS" whose lower half is grass, with flowers in it. Pines peek out from behind both ends, with red mushrooms at its feet, a navy outline, a white rim and a shadow.
  - **Its entrance:** it drops in as today, with the `title.logo` thunk. The puff becomes square leaf bits in greens and cream, drawn **above** the logo (`overCanvas` in the prototype).
- **The menu:** a centered column from row [90], one item every [12] rows, in Silkscreen at 8 art px, with a 1-pixel dark outline and a shadow.
  - **Picked item** (hover, focus or the arrow keys): cream, lifted 1 pixel, with the pixel acorn cursor (`title-cursor-acorn.png`) bobbing to its left. The other items are tan.
  - **SINGLEPLAYER** opens a small menu in the same spot (Wyatt's pick):
    - **CONTINUE** shows only when there's a save. Under it is a short save line ("DAY 3 · MEADOW") in a tiny 3 × 5 pixel font, which is in the prototype as `tinyText`.
    - **NEW HIKE** goes to hiker select, as New Hike does today (`title.start`).
    - **BACK**. Escape also goes back.
  - **MULTIPLAYER, GALLERY and SHOP** are shown dimmed, with a SOON tag (`title-soon-tag.png`; Wyatt: "Coming soon"). Picking one shakes it, and "MULTIPLAYER: COMING SOON!" shows for a moment under the menu. They do nothing else yet.
  - **SETTINGS** opens the Settings window, as today.
  - **Controls:** Up and down (or W and S) move, Enter or Space picks. The items are real buttons, with the same sounds as today's title buttons.
- **Unchanged:** the build line, the notice and the dev buttons stay small in the corners.
- **Reduced motion:** the scene holds still on the blue morning, with no walkers, weather or particles, and the logo appears without dropping.
- **Fonts:** Silkscreen is in `art/fonts/` (OFL, its license beside it); add it to `public/assets/fonts/`.
- **Testing hooks in the prototype:** `?t=0.48` (time of day), `&w=rain`, `&hx=0.5` (walkers halfway across), `&page=single`. Keep similar hooks in the Testing tab if they're easy.

## 25. Packing slots: more Tier II, and bigger rows

Wyatt (November 30): "Make Tier IIs more common in slots." This changes the item reels of the packing machine (`27-packing-screen.md`, section 3.1). The bundle reels don't change.

- **Tier II is more common:** `packing.tier2Chance` goes from [2%] to [10%] *(first guess)*. The odds drawer shows the new number by itself.
- **What a row pays now** (Wyatt):

| Row | Today | New |
| --- | --- | --- |
| 3 in a row | +1 respin | **One of the three**, at random, turns Tier II. Plus +1 respin. |
| 4 in a row | One of the four turns Tier II. Plus +1 respin. | **All four** turn Tier II. Plus +1 respin. |
| All 5 (the jackpot) | All five turn Tier II; only one can be taken this round. Plus +1 respin. | **All five turn Tier III**; only one can be taken this round (the others lock until the next spin, as today). Plus +1 respin. |

- **Details:**
  - A row of 3 picks among its Tier I reels. If all three are already Tier II, nothing turns *(Claude's call)*.
  - In the jackpot, every reel turns into a random Tier III item of its type, from the Tier II ones too. The Tier III items are the Phase 12c ones (`37-item-tiers.md`).
  - A Tier III reel gets its own frame and a "III" badge, in the Tier III color the challenges use, and its label reads "TOOL · III".
- **Code** (`src/packing/logic.ts`):
  - `itemPool` and `itemOf` take Tier 1, 2 or 3; `upgrade(s, reel, tier)`.
  - `payBonus`: a row of 3 upgrades one plain reel, a row of 4 upgrades all four, and the jackpot upgrades all five to Tier III.
  - In `balance.ts`, replace `bonuses.fourUpgrades` with `bonuses.rowUpgrades: { 3: 1, 4: 4 }` and add `bonuses.jackpotTier: 3`.
- **Words** (the cabinet's and TrailMate's banners and paytables):
  - 3 in a row: "BONUS SPIN!", "3 IN A ROW · ONE TURNS TIER II".
  - 4 in a row: "4 IN A ROW!", "ALL FOUR TURN TIER II · FREE SPIN".
  - The jackpot: "TRAIL JACKPOT!", "ALL TIER III · TAKE ONE · FREE SPIN".
  - TrailMate says SCAN where the cabinet says SPIN, as today.
- **Tests:** a row of 3 turns exactly one Tier I reel to Tier II; a row of 4 turns all four; the jackpot gives five Tier III and locks the rest after one is taken; the forced spins in the Testing tab still work.
