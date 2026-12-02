# 42. Phase 12e: Wyatt's December 1 list, Duke and Brutus, and new trees for Mom, Gdog and Wink

Wyatt's list for the evening of December 1, with his answers to Claude's questions:
- **Wink's Smith Path replaces his Architect Path**, as written. No hiker crafts Tier II+ shelters now, except at the Workbench or with the Ikea Catalogue.
- **The classes of the new paths** are Claude's proposal: Duke's Delicate is Naturalist, Nose for Trouble is Scout, Middle Red is Packer. Brutus's Chaotic Crafter is Crafter, Lost is Scavenger, Confused is Jack. Mom's Travel Planner is Packer.
- **Gdog's clothes path** is Artisan, Experienced and Master **Seamstress** (not "Sewer").
- **Pack It Up:** every block becomes its own small packable item.

Numbers in [brackets] are first guesses (`TODO(wyatt)`). Anything marked *(Claude's call)* is a suggestion, not Wyatt's decision.

| # | What | Pictures and prototypes (`mockups/phase-12e/`) |
| --- | --- | --- |
| 1 | Gains and losses from anywhere show clearly | `popups.png` |
| 2 | Raccoon Shuffle steals more, and steals Energy, Appetite and Morale | – |
| 3 | Pack It Up: every block is an item | `pack-it-up.png` |
| 4 | Crafting: the rest of the cards turn over after the pick | – |
| 5 | Binoculars: a pop-up like the Choice Space | `popups.png` |
| 6 | Sleep All at night | `wheel-night.png` |
| 7 | Items: no confirmations; drag to give, use or drop | `popups.png` |
| 8 | Weather: heavier, overcast rain; a more orange heat wave | `weather.png` |
| 9 | The action wheel: round, spread out, sized and colored | `wheel-day.png`, `wheel-night.png` |
| 10 | The map's tools in one row along the bottom | `wheel-day.png` |
| 11 | Skill Trails: steps written out, new parts in yellow, every level listed | `skill-trails-levels.png` |
| 12 | Four catalogue trinkets | – |
| 13 | Fatigued and Hungry change | – |
| 14 | Scavenging: no Not now | – |
| 15 | Four steps finished: Trespasser, Alpha Dog II, Prepper II, Red Pack II | – |
| 16 | The Alpine: snowier, near the peak | `alpine-map.png` |
| 17 | Loading screens in the biome's colors | `loading-colors.png` |
| 18 | Hiker select: Order, Group by, one card per path, the category strip | `hiker-select*.png`, `hiker-select-prototype/` |
| 19 | Hiker cards: lift to the middle, turn by side, a detailed back, trait shapes | `card-lifted.png`, `card-back.png`, `hiker-select-prototype/` |
| 20 | Duke and Brutus, and new trees for Mom, Gdog and Wink | `hiker-select-prototype/` (every new text is in its `data.js`) |

---

## 1. Gains and losses show clearly

Wyatt: "Make alternative sources that give resources more clear: when opening a pack, make it clear what resources were acquired, when Mom gets a resource from Dog Mom, do the same. Also for losing resources, such as after a minigame that makes you lose X random resources."

- **Which gains:** any resource or item a hiker gains or loses that **isn't** from their own scavenge window, crafting window, eating, or a drag in the pack. That covers at least: opening a Resource Pack or a present, Dog Mom, Travel Planner (section 20), Fur Trade, night events, minigame and cost-card punishments ("lose X random resources"), Raccoon Shuffle's steals, and a hiker giving to another.
- **The strip** (see `popups.png`): a paper strip slides out to the right of the hiker's party frame with the source's name on a tag ("DOG MOM", "RESOURCE PACK", "RACCOON SHUFFLE") and a chip per resource or item, each with its icon and a count: **+2** on green for gains, **−1** on red for losses. It holds for [2.5 s] plus [0.3 s] for each chip after the first, then the chips fly into the frame (gains) or the strip fades out (losses), and the frame's resource count pulses once. Hovering it keeps it open.
- **Several at once** queue per hiker, [0.4 s] apart. Different hikers' strips show at the same time.
- **No room:** a resource that couldn't fit (the resource limit) shows greyed with "No room" under it, so the player knows it was lost.
- **A minigame's punishment** also lists exactly what each hiker lost on its end screen, with the same chips, before the strip shows on the map.
- **The Trail Log** gets a line each time: "Mom · Dog Mom: +1 Wood."
- *(Claude's call)* One sound for a gain strip (a soft paper slide and a coin-like tick per chip) and one for a loss.

## 2. Raccoon Shuffle steals more

Wyatt: "Have Raccoon Shuffle steal more resources at higher tiers, also have some of the Raccoons steal conditions, like Energy, Appetite, or Morale, at higher amounts and more often at higher tiers."

Today each raccoon's card is one unit of a resource from the hiker's pack, or 1 Energy once the pack runs out. New, by tier (in `BALANCE.minigames.raccoonShuffle.tiers`):

| Tier | Each resource card takes | Share of raccoons that steal a stat | Each stat card takes |
| --- | --- | --- | --- |
| I | [1] | [0%] | [1] |
| II | [1] | [15%] | [1] |
| III | [2] | [25%] | [2] |
| IV | [2] | [35%] | [2] |
| V | [3] | [50%] | [3] |

- **A resource card** shows the resource with "×2" or "×3". It takes that many of it, but never more than the hiker carries: with only 1 Metal it shows ×1. Cards are still drawn from what the pack actually holds.
- **A stat card** shows Energy, Appetite or Morale ([equal chance]) with the amount ("−2 MORALE"). A Plush hiker has no Appetite: an Appetite card becomes Morale for them *(Claude's call)*.
- **When the pack runs out,** the rest of the cards are stat cards, as today.
- The pop-up's line becomes: "If failed: the raccoon steals what's on its card: resources, and from Tier II, Energy, Appetite or Morale."
- The losses use section 1's strip.

## 3. Pack It Up: every block is an item

Wyatt chose: every block becomes its own small packable item (see `pack-it-up.png`).

- **The art:** 15 sprites at 14 × 14 in `public/assets/minigames/pack-it-up/items/`: can, sock, apple, flashlight, bottle, mug, matches, banana, paper, compass, first aid, mitten, granola, map, rope. They're in the GPS greens, like the rest of the screen. Claude drew them as placeholders; Wyatt may redraw.
- **Each piece** draws its cells as today, each with one item centered on it. Items in a piece are picked at random without repeats inside the piece (seeded with the game).
- **The gear picture** over each piece goes (the `.gear` image). The piece's `gear` field can stay for the piece's name, or go.
- **Telling pieces apart:** each piece gets one of [3] light green shades in turn (#C9D3A8, #B3C08F, #DCE4BE), a dark outline only on its outside edges, and a light top-left bevel. Without that, the pieces blur together once everything is items.
- **Turning a piece** keeps each item with its cell; the sprites stay upright.
- **In the tray** the same sprites scale down to the tray's cells (pixelated).

## 4. Crafting: the rest turn over after the pick

After the player takes a card in the crafting deal, the cards they didn't flip turn over one by one ([60 ms] apart, the flip sound quietly). They're greyed and can't be taken; the taken card stays lit. The window closes as it does today once they're all shown, plus [0.8 s], or at a click.

## 5. Binoculars: a pop-up like the Choice Space

Wyatt: "Binoculars do not clearly show which challenges it's showing, make it a pop-up like split-path tiles."

Using Binoculars on a tile opens a window built like the Choice Space's "PICK ONE" (see `popups.png`):
- **The banner:** "BINOCULARS · TIER II" on the left, **ONE OF THESE** in the middle, the uses left on the right.
- **The cards:** the {options} challenge cards side by side, in the Choice Space's card look (art, name, tier, kind and punishment line).
- **The line:** "One of these is on Elk Meadow. Binoculars can't tell which." and a CLOSE button.
- Afterwards the tile keeps a small binoculars mark. Hovering or clicking it opens the same window again, look only. The Trail Infoboard lists the options for that tile too.

## 6. Sleep All

A **SLEEP ALL** button sits just above the next-step button at night (see `wheel-night.png`), with "· 4 haven't acted". It puts every hiker who hasn't acted and can sleep to sleep, in party order, each getting their own sleep (shelter, Day Napper and so on). Hikers who can't sleep are skipped. It shows only at night, while at least [2] hikers haven't acted. The sleep sound plays once, and each token gets its "z". The next-step button then counts down as usual.

## 7. Items: no confirmations, drag to give, use or drop

Wyatt: "Remove confirmation pop ups before eating or using tools, also remove the option to trade or drop when clicking on an item. If a player wants to delete an item, have them drag it out of the inventory to the trail area, if they let go, then have it ask if they want to use it or drop it. Also remove the confirmation/other options when dragging to another hiker's frame, just give it to them and they can use it from their inventory if wanted."

- **A click in the pack** does the item's one thing at once: eat a bite, put on clothes, use a tool or a trinket. There's no "Are you sure?" step (`StashMenu`'s second ask, and the tool's "Use the X? Yes, use it / Not now" `ConfirmDialog`).
  - A choice that is part of the use still shows, because it isn't a confirmation: which hiker, which tile, which way to use it.
  - A tool used on a tile: picking the tile uses it.
  - A short line confirms what happened ("Ate a bite of Trail Mix.").
- **The click menu loses** Give, Drop and Return to nature. A resource has no click menu; clicking it shows its tooltip.
- **Drag out to the map:** dragging an item or a resource out of the pack and letting go over the trail map (not over a window or a frame) opens a small menu at the drop point (see `popups.png`):
  - an item: its use (EAT, PUT ON or USE) and **DROP**;
  - a resource: **RETURN TO NATURE (+1 Abundance)**.

  An × or a click away cancels, and the item snaps back. Choosing doesn't ask again.
- **Drag onto another hiker's party frame:** it's given at once when it can be (the same tile, or a Walkie-Talkie), with the frame flashing and section 1's strip on both frames. When it can't be, it snaps back and the frame shows why ("Not on the same tile").
- **Dragging onto a token on the map** works the same as onto the frame *(Claude's call)*.

## 8. Weather: heavier rain, more orange heat

Wyatt: "The weather conditions look good. Add more drops during rain, and more of an overcast shade. More orange during the Heatwave." See `weather.png`. The tested change is `reference/weather-overcast-heat.patch`, against `main` (38365fe).

- **Rain:**
  - drops [520] → [900];
  - the tint becomes a grey overcast, rgba(60,70,82) at [0.3] (it was a blue at 0.2);
  - the map under the weather turns a little greyer and darker, with `backdrop-filter: saturate([72%]) brightness([93%])` on the weather canvas, easing in and out over 2.5 s in CSS;
  - soft cloud shadows drift across: [6] clouds at [0.12], moving [14 px] a second, drawn once and slid.
- **Heat wave:**
  - the tint becomes rgba(255,140,52) at [0.22] (it was 0.12);
  - the edges are rgba(255,128,40) at [0.34] (it was 0.16);
  - the map under it gets `sepia([20%]) saturate([115%])`.
- With Weather set to Off, no filter is used.
- Check 60 fps on Wyatt's laptop. If the filter costs too much, drop it and raise the tint instead.
- `sim.test.ts` checks for 520 drops in 4 places. With the patch those fail (900): have them read `BALANCE.ui.mapWeather.rain.drops` instead. The other map tests pass.

## 9. The action wheel

Wyatt: "Color code items in the wheel that have special limited-time interactions, such as movement after using hiking crocs. Make the wheel more round, and more spread out, they're all clumped together at the moment. Maybe emphasize certain items using size, for example during night make the circles for sleep and keeping watch a bit bigger." See `wheel-day.png` and `wheel-night.png`.

- **Round:** the buttons sit evenly around a full circle centered on the hiker's tile, radius [150 px] (stage px), with a faint dotted ring through them. If the ring would leave the map's view, the map scrolls to fit it. `wheelOpensBelow` goes.
- **Sizes:**
  - **big** [70 px], **normal** [54 px] and **small** [44 px];
  - by day, Move and Scavenge are big and the rest normal;
  - at night, Sleep and Keep Watch are big, Sit by the fire is normal, and the rest (Scavenge, Craft, Tend, Move, Move all, purple as today) are small.
- **Order, clockwise from the top:**
  - by day: Move, Scavenge, Craft, Tend, Abilities, Sit by the fire, Move all;
  - at night: Sleep and Keep Watch side by side at the top (−112.5° and −67.5°), then Sit by the fire, Scavenge, Craft, Tend, Move, Move all.
- **Names:** each button keeps its cost badge, with its name in small letters under the badge. The bubble ("Pick an action…" and each action's line) sits above the ring.
- **Color coding:** an action that's better right now for a limited time gets a **gold** button with a soft glow and a tag over it naming the bonus, and its line says what ends it. Examples:
  - "FREE MOVE" after Hiking Crocs or Work Boots;
  - Wanderer III's free move (once a phase);
  - an extra action from Agility Class or Tank Butt III;
  - anything else with a "once a day" or "this phase" bonus that changes the action's cost.

  Sit by the fire's orange (joining pays) stays its own color. A purple night action stays purple.
- Keys 1 to 8 follow the new clockwise order.

## 10. The map's tools along the bottom

Wyatt: "Move the zoom, legend, center, and routes button, and make them toggleable. Maybe put them across the bottom." See `wheel-day.png`.

- **One row** in a paper strip, along the bottom of the map between the Trail Log and the next-step button: **◂ MAP** | LEGEND | ROUTES | − 100% + | CENTRE.
- **Legend and Routes** are toggles: when on, they're dark with gold letters.
- **The zoom** shows its percent between − and +.
- **◂ MAP** folds the row into just that tab, and ▸ MAP opens it again. Whether it's folded is remembered on the device.
- The stacked buttons by the side rail go.

## 11. Skill Trails: written out, new parts in yellow, every level

Wyatt: "Instead of the trait upgrades reading 'as X' in the upgrade trees, actually write them out, and add the new stuff in yellow. Add a way to see what each step does for upgrades, maybe have each level show in the text sidebar and allow the player to scroll down to see them." See `skill-trails-levels.png`.

- **No more "As X":** 36 steps today start with "As …" (from Leash Puller II and Whatcha Up To? II to Red Pack III; search `trees.ts` for `'As `). Rewrite each one in `trees.ts` as a full sentence or two: the step it builds on, written out at that step's top level, then what's new. Use the same plain voice as the rest. Example, Water Dog III: "+1 Luck and 1 more card when scavenging a tile with a River node, and his scavenges there don't lower Abundance. Moving onto a tile with a River node costs Cody no Appetite for himself. **Scavenging a tile with a River node costs Cody no Energy.**" The bold part is the new part.
  - `hiker-select-prototype/data.js` has a written-out version of every step, made by a script. It's a starting point, but it's mechanical: smooth the sentences by hand.
- **New parts in yellow:** the `changed` parts show in yellow (#F2C94C on dark, #B8860B on paper) wherever the step's words show: the Skill Trails sidebar, hover tips on badges, the level-up screen, the camp recap's level-up chips and the card's back.
  - For an upgrade's first level, `changed` is everything it adds over the step it upgrades.
  - For a later level, it's what changed from the level before (as now).
- **Every level in the sidebar:** under the step's name, its path and "UPGRADE · 3 LEVELS · PARTY LEVEL 4", the sidebar lists each level as a small card:
  - its header: "LEVEL 2", and a chip saying LEARNED ✓, NEXT · 1 POINT, or just its cost;
  - its full text, with what's new at that level in yellow.

  The learned level has an outline. Later levels are a little dimmer. The list scrolls. A key at the bottom reads "■ New at this level". On the select screen's Paths window (look only), no level is learned, so none has an outline.

## 12. Four catalogue trinkets

Wyatt: "Add the following Trinkets: Home Depot Catalogue, Cook Book, Macy's Catalogue, and Ikea Catalogue, which each increase the tier a hiker can craft Tools, Food, Clothes, and Shelter respectively."

| Trinket | Raises crafting of |
| --- | --- |
| Home Depot Catalogue | Tools |
| Cook Book | Food |
| Macy's Catalogue | Clothes |
| Ikea Catalogue | Shelters |

- **Keep trinkets** (they work while carried), Tier [II], with Mana by Quality like the other Keep trinkets *(Claude's call)*. They're found like other trinkets (Item cards, station shops, presents) and craftable with the generic trinket recipe.
- **The effect:** the carrier crafts that type **one tier higher** than they could without it.
  - A hiker with no step for that type goes from Tier I to Tier II.
  - Gdog with Artisan Chef goes from Tier II food to Tier III.
  - Never above Tier IV.
- **The catalogue's extra tier** is made at Quality [2] or less (a `craftQualityLimit` for that type and tier only) *(Claude's call)*. Without that, a catalogue would beat Experienced Chef.
- **Two of the same catalogue don't stack.** Only the hiker carrying it gains.
- **Card text:** "While carried: craft Tools one tier higher (at Quality 2 or less)."
- **Icons:** placeholders until Wyatt's.

## 13. Fatigued and Hungry

Wyatt: "Fatigue should now affect actions — make it still so you can only sleep at night, but also make it so that actions that use energy are worse. Don't describe what that means on the status definition to save space, but the result is that scavenging should show 2 fewer cards, Crafting should have lower quality and show 6 fewer cards, and tend should only increase abundance by 1. Instead of not showing the cards though, have them grayed out to show it's from being fatigued. Respectively, Hungry should only make it so you can't move the group, and maybe have it reduce luck by 1."

**Fatigued** (Energy [6] or less, unchanged):
- **At night,** it can still only sleep.
- **Scavenging:** the deal shows every card, but [2] of them are greyed with a small "z" mark and "FATIGUED" on hover. They can't be flipped or taken. The positions are random (seeded).
- **Crafting:** [6] of the 9 cards are greyed the same way, and the rest are [1] Quality lower (never below 1).
- **Tend** raises Abundance by [1] instead of 2.
- **The status line:** "At night, can only sleep. Energy actions are worse." (no details, as Wyatt asked).
- Exhausted is unchanged: it can only sleep.

**Hungry** (Appetite [5] or less, unchanged):
- It can't move the group (Move All), and has −[1] Luck.
- It no longer stops scavenging.
- **The status line:** "Can't move the group. −1 Luck."
- Famished is unchanged.

Low Stuffing (Plush) is unchanged *(Claude's call)*.

## 14. Scavenging: no Not now

Wyatt: "Remove the not now button for scavenging, if a hiker has seen what cards there are, they should be locked into it." Once a scavenge window opens, a card has to be taken. The Not now button goes, and Esc does nothing there. The rule in `ScavengeWindow`'s comment ("Not now is free until you look") goes too.

## 15. Four steps finished

- **Trespasser I–III (Sherman):** crossing where there's no line.
  - **"Next to him"** means the 6 tiles around his tile in the section's grid that aren't joined to it by a trail line, and that are inside the section and on land. While choosing a move, they show as targets with a dotted line through the grass.
  - **Trespasser:** moving alone there costs the move's Appetite plus [3].
  - **Trespasser III:** his Move All can cross too. Each hiker brought pays their own +[3].
  - The 15% chance not to set off the landing tile's challenge (Trespasser II) applies to these moves too.
  - The "waiting" mark on these steps goes.
- **Alpha Dog II, levels 1–3 (Cody):** each hiker Cody brings onto a challenge has the level's chance (`B.alphaDogII.skip`) not to face it.
  - A hiker who skips stays on the tile but sits that challenge out, as if not there for it.
  - The challenge pop-up names them: "Alpha Dog: Pearl sits this one out."
- **Prepper II (Wink):** the 50% chance to drop a tier applies to **every challenge Wink reveals**, however he reveals it: Prepper, a tool or trinket he uses (Binoculars' tile, Telescope, Drone and so on) or his own Infoboard check. Each challenge rolls once, ever.
- **Red Pack II (Scarlet):** being brought along by Cody's or Duke's Move All never uses Scarlet's action, however many others come along and in whatever order they were picked. Add a test with Cody bringing 3 hikers, Scarlet picked last.

## 16. The Alpine: snowier, near the peak

Wyatt: "Make the Alpine even more snowy in its art, it should look like they're getting close to the peak." See `alpine-map.png`. The tested change is `reference/alpine-snow.patch`, against `main` (38365fe), with `art/map/palettes.json` and the 4 stamps.

- **The snow line** comes down: `snowAbove` [0.5] → [0.24]. Most open ground is snow, with rock and a little cold grass showing through.
- **Snow under the trees:** a new land rule `snowForest`. The forest floor above the snow line is snow too, a tone darker in the trees' shade. The Alpine's forest floor is also a snowy blue-grey everywhere.
- **Snow on the trees:** a new land rule `snowTrees` [0.3] (how far below the snow line trees start to carry snow).
  - Each conifer crown gets a white star inside its own, so its dark tips still show, and more snow the higher it is.
  - The conifer, bush, leafy-tree and autumn-tree stamps have snow on their tops.
- **Fewer trees, more rock:** `forestAt` [0.5] → [0.56], `rockAt` [0.42] → [0.4].
- **Colder colors:** paler, greyer meadows, an icy blue haze, and rivers and ponds that look half frozen (pale shallows, a light teal).
- `LandLook` gains `snowForest?` and `snowTrees?`; `Crown` gains `snow?`.

## 17. Loading screens in the biome's colors

Wyatt: "For the loading screen for Boreal Forest and Alpine, let's make the color coded to the biome. Instead of the usual green, make it blue for Boreal Forest, and White for Alpine." See `loading-colors.png`. That picture is a recolor of today's screen, so its label still reads "the Meadow".

The Runner's colors become CSS variables set by the biome, and the runner's three canvas colors (`INK`, `MID`, `LIGHT` in `runner.ts`) come from the same table:

| Part | Meadow (today) | Boreal Forest | Alpine |
| --- | --- | --- | --- |
| Screen | #C3D49A | #B9D0E0 | #F3F6FA |
| Ink (words, runner, bar border) | #1D2918, #111A10 | #0E1A26, #0A131C | #1C2735, #141D28 |
| Mid (ground, the bar's track) | #3C4E2F | #2F4C63 | #6D7F95 |
| Light (the bar's fill, label, runner's light) | #BAC995, #859A66 | #A9C2D6, #7F9DB4 | #E6ECF3, #C9D4E1 |
| Scanlines and vignette | rgba(20,30,10) | rgba(10,20,30) | rgba(30,40,55) |

The Node wheel look (paper) is unchanged.

## 18. Hiker select: sorting and categories

Wyatt: "Add the ability to sort by Morale type. Bring the sorting categories together on one side and make two drop downs — one for the order, and one for the category… Also, add a checkbox to separate character card paths into multiple different cards… When not checked, have characters repeat in categories that they have trees for… When sorting by Categories, have an Icon list of all the categories and the name of each category… Have clicking them show/hide that category, and add a search button that appears in a corner of the icon when hovering over it that scrolls the player down to that category."

Open `hiker-select-prototype/index.html`. It works: try the drop-downs, the checkbox, the strip, and clicking cards. Its address can start it in a state: `?group=morale&hide=none`, `?group=species&order=difficulty&perPath`, `?lift=duke&back&read=2.1`.

- **The bar,** sticky at the top of the list: "HIKERS · 12 to pick from, 32 locked" on the left. On the right, together:
  - **ORDER ▾:** Unlock order (default), A to Z, Difficulty, Species;
  - **GROUP BY ▾:** None, Class (default), Morale type, Species, Difficulty, Family. Family is today's households sort, kept *(Claude's call)*;
  - a **☐ ONE CARD PER PATH** checkbox.

  Groups are made by GROUP BY and sorted inside by ORDER, so Class with Difficulty shows each class's hikers from easiest to hardest. Locked hikers stay at the end of each group.
- **One card per path:**
  - **Checked** (today's BY STARTING TRAIT): each designed hiker shows once per path, with that path's row outlined, the others dimmed, and a "LEADER START" tag. Picking that card picks that start. In a class group, only the matching path's card shows.
  - **Unchecked:** one card per hiker. Grouped by class, a hiker shows under each class they have a path in, with that path's row outlined but nothing dimmed.
- **The filter chips** (ALL, HUMANS, DOGS, CATS, PLUSH, VARIANTS, BY STARTING TRAIT) go. Group by Species does what the family chips did, and the checkbox does what BY STARTING TRAIT did. The difficulty number in the corner (debug) stays.
- **The category strip,** under the bar whenever GROUP BY isn't None: a chip per category, with its glyph on its color, its name, and "4 hikers · 2 locked".
  - **Glyphs:** class glyphs, morale glyphs, the family marks for species, bars for difficulty, a house for family.
  - **Clicking a chip** hides or shows that group. A hidden chip is greyed and struck through.
  - **Hovering a chip** shows a magnifier in its top-right corner. Clicking it scrolls smoothly to that group's ribbon (showing it first if hidden), and the group flashes once.
  - A line under the strip says how it works.
- **Morale type** groups: Extrovert, Introvert, Ambivert, Foody, Energetic, Wanderlust, Homebody, then "Not set yet" for locked hikers with no type.
- **Remembered on the device:** ORDER, GROUP BY, the checkbox, and which chips are hidden for that GROUP BY.
- **The collector's number** counts the designed hikers: "No. 11 / 12" for Duke and "No. 12 / 12" for Brutus. Unlock order is that number, then the locked hikers in roster order.

## 19. Hiker cards: lift, turn, a detailed back, trait shapes

Wyatt: "I love the character trading cards, and how they tilt when you hover over them. Let's make them a bit more colorful and interesting, while also keeping the New-Deal park design. I want the traits to keep their shape, so Diamond, Square, or Circle. Also, when clicking, let's make them maximize and get lifted up to the middle… then if one of the sides is clicked, have it flip over, or if the player clicks off the card, it returns to its spot. Also, let's give the back more detail…" See `card-lifted.png`, `card-back.png` and the prototype.

- **The look:** the "more colorful and interesting" restyle waits for Wyatt to pick one of the card designs Claude is making next. Build this section in today's 12d look; the new look will swap in later.
- **Lift:** a click on a card (not a drag) lifts it from its place to the middle of the screen.
  - It grows to [84%] of the screen's height in [0.42 s], easing out, with the rest of the screen blurred and darkened behind it.
  - Its spot in the list stays empty while it's up.
  - The tilt and shine still follow the pointer.
  - A hint at the top: "Click the card's left or right side to turn it over · click anywhere else to put it back."
- **Turn:** a click on the card's left half turns it over to the left, on its right half to the right ([0.55 s]). On the back, ◂ TURN and TURN ▸ buttons sit under the card, since the back's own parts take hovers.
- **Put back:** a click off the card, or Esc, turns it face up and flies it back to its place in [0.38 s].
- **Drag** still starts from the list or a spot, as today; a drag never lifts. Spots' cards lift the same way.
- **Trait shapes:** wherever a step shows as a badge, it keeps its shape from `stepLook`:
  - a **diamond** for always-on and gifts;
  - a **circle** for usable;
  - a **rounded square** for toggles.

  On the card's front, each path row ends with its Tier I step's badge in its shape.
- **The back:**
  - **the header:** the family mark, the name and the collector's number;
  - **a facts row:** the morale type and its rule, the difficulty band (EASY, MEDIUM, HARD, EXPERT, in its color) and the household tags;
  - **a band per path:** the class glyph and name on the class color, then the path's 3 steps along a dashed line, each as its badge (shape and glyph), its name, and a dot per level;
  - **a reading panel** at the bottom (dark, like the sidebar). It says "Hover a trait to read it" until a badge is hovered or tapped. Then it shows the step's name, "Packer Path · Tier II · Always on · 4 levels" and every level's text, with what's new in yellow (section 11). It scrolls when long.

  The starting bag, which the back shows today, moves to a line in the facts row ("Starts with: …") when there is one.
- **Locked hikers:** a click lifts them too. Their back says "Their paths come in a later update." There's no PATHS button on their front.

## 20. Duke and Brutus, and new trees for Mom, Gdog and Wink

Wyatt's designs. Each level's text below is Claude's wording, written out in full (section 11); the prototype's `data.js` has all of it. Points, party-level gates and the leveled-step rules are the same as the other trees. Steps are always on (diamond) unless marked.

### Duke (dog, "The Middle Red", difficulty 5): Ambivert *(Claude's call, from his old Close Company)*

**Naturalist Path: Delicate**

| Step | Levels |
| --- | --- |
| I · Delicate | When Duke scavenges, a [25%] / [50%] / [75%] chance Abundance doesn't drop. |
| II · Delicate II | At Delicate's chance, Abundance goes **up** by [1] / [2] / [3] instead of dropping. |
| III · Delicate III | Delicate II, and while Abundance is above [75%], Duke has +[1] Luck / above [50%] / +[2] Luck. |

**Scout Path: Nose for Trouble**

| Step | Levels |
| --- | --- |
| I · Nose for Trouble | At the start of each phase, each tile next to Duke with no challenge has a [10%] / [15%] / [25%] / [35%] chance to be marked safe (today's "Scouted: no challenge here." mark). |
| II · Nose for Trouble II | It reaches tiles up to [2] / [3] tiles from Duke. |
| III · Nose for Trouble III | Moving onto a tile it marked costs Duke [1] less Appetite / Duke, Cody and Scarlet / every hiker. |

**Packer Path: Middle Red**

| Step | Levels |
| --- | --- |
| I · Middle Red | +[1] / +[2] item slots while Duke shares a tile with Cody or Scarlet / while Cody or Scarlet is on his tile or next to it / while any hiker is on his tile or next to it. |
| II · Middle Red II | Room for [2] / [5] more resources (the resource limit), with the same widening: Cody or Scarlet on his tile, then on or next to it, then any hiker. |
| III · Middle Red III | When Duke scavenges with Cody or Scarlet on his tile, he sees [1] / [2] more cards / and it costs him no Energy / with any hiker on his tile. |

- **Wyatt's "+3 additional resources"** reads as 3 more on top of the 2, so [5] in all. Say if it meant 3 in all.
- **Each tier's condition widens on its own:** Middle Red II starts again at "Cody or Scarlet on his tile", whatever Middle Red's level.
- **Leaving Cody's tile while carrying more than the normal limit:** Duke keeps what he has, but can't take more until he's under the limit *(Claude's call)*.

### Brutus (dog, "Doesn't Know Where He Is", difficulty 3): Homebody *(Claude's call: the only empty morale type, and his old Simple Pleasures was about resting)*

**Crafter Path: Chaotic Crafter**

| Step | Levels |
| --- | --- |
| I · Chaotic Crafter | Items Brutus crafts are [2] / [1] / [0] Quality lower, but each card in his crafting deal has a [10%] chance to be a random item of another type (same tier). |
| II · Chaotic Crafter II | That chance becomes [15%] / [20%] / [25%] / [30%]. |
| III · Chaotic Crafter III | A card that changed type gets +[1] Quality / +1 Quality and +[1] tier / +[2] Quality and +1 tier / +2 Quality and +[2] tiers. Never above Quality 5 or Tier IV. |

**Scavenger Path: Lost**

| Step | Levels |
| --- | --- |
| I · Lost | Each card in Brutus's scavenge has a [15%] / [25%] / [35%] / [45%] chance to come from a random node instead (any node, not only the tile's). |
| II · Lost II | He sees [1] / [2] more cards when scavenging. |
| III · Lost III | Cards Lost switched become a Choice card / a Pick of the Wild / a Pair of the Wild / a Bundle of the Wild. |

**Jack Path: Confused**

| Step | Levels |
| --- | --- |
| I · Confused | At the start of each day, a [5%] / [10%] / [15%] / [25%] chance Brutus gains 1 Energy, Appetite or Morale (one at random). |
| II · Confused II | It rolls at the start of every phase / and gives [2]. |
| III · Confused III | When Confused gives Brutus something, a random hiker on his tile gets the same / every hiker on his tile / every hiker on his tile or the tiles next to it. |

Wyatt's wording for Confused III is "When Brutus gains condition from morale"; this reads it as "gains something from Confused".

### Mom: all three paths rewritten (Support, Merchant, and a new Packer Path in place of Trekker)

| Path | Step | Levels |
| --- | --- | --- |
| Support | I · Dog Mom | When a Dog scavenges on Mom's tile, a [50%] / [75%] / [100%] chance she gains a random resource from one of the tile's nodes. |
| Support | II · Agility Class (usable, once a day) | For [2] / [1] / no Energy, a Dog on Mom's tile gets another action this phase. |
| Support | III · Agility Class II (usable) | Agility Class, and Mom has +[1] / +[2] / +[3] Luck while a Dog is on her tile. |
| Merchant | I · MBA | Caps are more likely when Mom scavenges / even more likely / and her Caps cards lean toward more Caps (each Caps card rolls its 1–3 twice and keeps the higher *(Claude's call)*). Weights [×2] / [×3] / [×3]. |
| Merchant | II · MBA II | Caps cards she finds give [1] / [2] / [3] more Caps. |
| Merchant | III · MBA III | Caps cards in her scavenge are kept automatically, and she still picks another card / and each Caps card she draws draws [1] more card. |
| Packer | I · Travel Planner | When the party enters a new biome, Mom gains [2] / [3] / [4] random resources. The first biome counts, at the start of the hike *(Claude's call)*. |
| Packer | II · Travel Planner II | And a [50%] chance of a random item / a random item / one of Tier II or higher / one of Tier III or higher. |
| Packer | III · Travel Planner III | Travel Planner also has a [5%] / [10%] / [20%] chance to happen on each tile Mom enters for the first time this section. |

Wanderlust (Trekker) goes. Her morale type stays Wanderlust.

### Wink: Smith Path in place of Architect

Artisan Smith (Tier II tools), Experienced Smith (Tier III), Master Smith (Tier IV), each at Quality 2 or less, then 3 or less, then any Quality. It's the same shape as the Chef and Architect paths: use `crafts(winkSmith, 'Wink', 'tools', ['Artisan Smith', 'Experienced Smith', 'Master Smith'])`. His Leader and Packer paths stay.

### Gdog: Tailor Path in place of Trekker

Artisan Seamstress (Tier II clothes), Experienced Seamstress (Tier III), Master Seamstress (Tier IV), the same shape. The class is Tailor; the steps say Seamstress. Short (Trekker) goes, and its numbers (`BALANCE.trails.short`) can go with it.

### For all of these

- **Old saves:** points spent on a removed path come back. That covers Wink's Architect, Gdog's Short, and Mom's Wanderlust and her old Support and Merchant steps. The steps are reset and the points refunded to the party, with a line in the Trail Log *(Claude's call)*.
- **Duke and Brutus** become playable (`DESIGNED_HIKERS`) with their morale types. Their old `slots` traits go, as the other hikers' did.
- **Icons:** new steps use a placeholder icon until Wyatt's.
- **Classes after this update** (36 paths):
  - Leader 4, Scavenger 4;
  - Packer 3, Naturalist 3, Entertainer 3, Hardy 3;
  - Trekker 2, Follower 2, Chef 2, Scout 2, Crafter 2;
  - Merchant 1, Support 1, Daredevil 1, Smith 1, Tailor 1, Jack 1;
  - Architect **0**, Watcher **0**.

## Tests

1. **Section 1:** a Resource Pack opened, Dog Mom firing and a punishment that takes 2 resources each make a strip with the right chips and a Trail Log line. A resource that doesn't fit shows "No room".
2. **Section 2:** at Tier V with a seed, cards show ×3 and stat cards. A hiker with 1 Metal never shows Metal ×2. A Plush hiker never gets an Appetite card.
3. **Section 4:** after a pick, every card is face up and only the picked one can be taken.
4. **Section 6:** Sleep All puts the 3 hikers who haven't acted to sleep, skips one who can't, and leaves one who already kept watch alone.
5. **Section 7:** eating from a click takes one bite with no dialog. Dropping an item over the map, then DROP, removes it. Dragging to a frame on another tile snaps back with the reason.
6. **Section 13:** a Fatigued hiker's scavenge has exactly 2 greyed cards, which can't be taken. Their craft has 6, and the rest are 1 Quality lower. Their Tend gives +1. A Hungry hiker can scavenge, can't Move All, and has −1 Luck.
7. **Section 14:** no Not now in a scavenge, and Esc does nothing.
8. **Section 15:**
   - Trespasser to a tile with no line costs +3 Appetite, and Trespasser III's Move All charges each hiker;
   - Alpha Dog II's skip leaves the skipper out of the challenge;
   - a challenge Wink reveals with a Telescope can drop a tier, and never twice;
   - Red Pack II with Cody bringing 3, Scarlet picked last.
9. **Section 18:** Group by Class with Order Difficulty sorts inside each class. Hiding a chip removes its group and is remembered. The magnifier scrolls to the group. The checkbox off shows Mom once under each of her classes.
10. **Section 20:** every new step's text and numbers at every level (snapshot). Delicate II raises Abundance. Nose for Trouble marks only tiles without a challenge. Middle Red's limits follow Cody's tile. Chaotic Crafter's changed cards get their bonus. Lost III's switched cards become the level's card. Confused III shares with the tile. Dog Mom at 50%. Travel Planner on a new biome. Old saves refund the removed paths' points.
