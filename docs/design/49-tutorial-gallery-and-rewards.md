# 49. The tutorial, the Gallery menu, locked hikers, the Team Builder, Hiker Dice and reward crates

Wyatt's update of December 5 (evening). This is **a rough build for a friend to test**: everything here should work and be clear, but it doesn't need to be polished. The words are in `49-game-text.md` (the Game Text doc's **New: Tutorial update** tab). Numbers in [brackets] are first guesses for `balance.ts`, marked `TODO(wyatt)`.

What's in it:

1. The Gallery menu: Minigames, Patches and Art, and the Art section's poster wall.
2. In the Gallery only: the TrailMate's buttons stop the game.
3. Locked hikers, Character Keys and WIP hikers.
4. The Team Builder.
5. A new opportunity: Hiker Dice.
6. Reward crates after challenge spaces.
7. Extreme challenge spaces.
8. The posters (55 of them), the card renames, and two ribbon fixes.
9. The tutorial, taught by Ranger Finn.
10. Numbers. 11. Tests. 12. Decisions.

Wyatt's answers this time:
- The Gallery's options are **Minigames, Patches and Art**. Art shows the posters for now, and only the ones seen in a hike; the rest are blacked out.
- The crates **replace** the challenge space's old reward (an item, Lucky or double XP).
- Cards **take their posters' titles**, version by version where they differ, and **keep the name ribbon**.
- The tutorial is **only offered from the menu**, never prompted.

---

## 1. The Gallery menu

### 1.1 The chooser

The menu's **Gallery** button now opens a chooser window like **How Do You Hike?** (`ModesWindow`): the same parchment window, kicker `GALLERY · <PASS NAME>`, and three big buttons in the same style, each with its icon, name and line:

| Button | Color | Opens |
| --- | --- | --- |
| Minigames | `#2E7D6B` | The Gallery window on its Minigames tab |
| Patches | `#7A5AA6` | The Gallery window on its Patches tab |
| Art | `#D99A2B` | The Gallery window on its Art tab (section 1.2) |

- The Gallery window keeps its tabs, so you can still switch inside it. Its × closes everything. A **BACK** in its corner (or Esc) goes back to the chooser.
- `menuFlow.ts`: a `galleryPick` window between the menu and `gallery`; the dev-only Minigame testing link still goes straight to the Minigames tab.

### 1.2 Art: the poster wall

Art stops saying SOON and shows **the posters**, as a start on the section; hiker art, rangers and the rest come later.

- **A grid of posters** (2:3), 6 to a row, scrolling, in the Minigames tab's style: each poster with its card's name under it (the version's name for a version poster, section 8.2).
- **Seen posters** show in full. **Unseen ones are blacked out**: a dark silhouette of the poster's shape (like the Minigames tab's locked games), with ??? for the name.
- **Seen** means the card was revealed in a hike on this pass, in that version when the poster belongs to a version. Keep a list on the pass record, `record.seenCards: string[]`, of poster keys (`honey-beekout`, `crossing--river`…), added as cards are revealed: the same game-store hooks `metGames` uses (`src/store/metGames.ts`), at the reveal. A card revealed face up counts. Old passes start with an empty list.
- **Chips** along the top: ALL · CHALLENGES · OPPORTUNITIES, and a count: SEEN 12 / 55.
- **Clicking a seen poster** opens it big over the window (as tall as the window allows), with its name, kind and tier range under it. Click or Esc closes it. Unseen posters do nothing but shake.
- **Dev mode** (`?debug`): every poster is seen.
- Only cards with a real poster appear (section 8.1); cards still on old art don't, until their posters come in.

---

## 2. The Gallery's TrailMate buttons stop the game

In the **Minigame Gallery only**, while a game is playing on the TrailMate, its two side buttons (`PartyGps`'s `buttonLeft` and `buttonRight`, now decoration) work:

- On hover a button lights up and a small tag says **STOP**.
- Pressing either one stops the game at once and goes back to the game's page in the Gallery (its pre-game screen with PLAY and the sliders). There's no result, no end screen, and nothing is recorded.
- In a real hike, the buttons stay decoration and do nothing.

---

## 3. Locked hikers, Character Keys and WIP

### 3.1 Who's locked

| State | Who | Can be picked? |
| --- | --- | --- |
| **Open from the start** | Mom, Wyatt, Finn, Ellie, Gdog, Grandpa Wink | Yes |
| **Locked**: unlocked with a key | Every other hiker with Skill Trails (21): Cody, Grandpa Sherman, Pearl, Brutus, Duke, Scarlet, Hershal, Sinjon, Kai, Boss & Gracie, Loki, Coco, Catie, Melissa, Erin, Jackson, Anni, Ben, Madeline, Agility Finn, Nosework Ellie | After a key |
| **WIP**: no Skill Trails yet | Pepper, Goldie, Muffin, Leah, Mitchell, Nathan, Mindy, Follower Finn, Ellie the Devourer, Prepared Wink, Graduate Mom, Showqueen Gdog, Wywee, Grammy Clause, Lelf, Grinch, Redolf | No, not even with a key |

- Work out WIP from the data, not a list: a hiker is WIP when `HIKER_TREES` has no trees for them. When a WIP hiker's trees land later, they become Locked automatically.
- Today's `locked` flag on the roster (the 17 WIP hikers) becomes WIP. The open six are a list in `balance.ts` (`keys.openFromStart`).
- **Unlocks are kept per pass**: `record.unlocked: HikerId[]`.
- **Dev mode** (`?debug`): every Locked hiker is open; WIP stay WIP.
- Hikes already in a slot keep their hikers. Locks only matter in Hiker Select.
- RANDOM and the Team Builder only pick open hikers.

### 3.2 How they look

- **Locked:** today's locked look (the silhouette card), with a **padlock** on it.
- **WIP:** the same silhouette, with a **WIP** stamp instead of the padlock. Its tooltip says the hiker isn't ready yet.
- SHOW LOCKED (the select screen's toggle) shows or hides both.

### 3.3 Character Keys

- **A KEYS button** in Hiker Select's top bar, beside RANDOM: a key icon and the count. Until the Shop sells keys, the count is **∞**, and using one costs nothing. Store nothing for the count yet. When the Shop arrives, it becomes `record.keys`.
- **Pressing KEYS** turns on key mode: Locked cards glow and show a keyhole, the rest dim, and a banner says to pick a hiker to unlock. KEYS again, Esc or a click on empty space leaves key mode.
- **Clicking a Locked hiker** (in key mode, or any time) asks: use a key to unlock this hiker? **UNLOCK** / **CANCEL**.
- **Unlocking:** the padlock springs open and falls away, the silhouette fills in with the hiker's card (a short flip, about 600 ms), with a sound (`ui.unlock`; a placeholder from the existing sounds is fine). The hiker is open from then on, on this pass.
- **Clicking a WIP hiker** shakes the card and shows its WIP note.

---

## 4. The Team Builder

### 4.1 Opening it

A **TEAM BUILDER** button in Hiker Select's top bar, beside RANDOM and KEYS, opens a parchment window over the select screen.

### 4.2 The window

From top to bottom:

1. **Your team:** four big blank card spots in a row. They show the lineup you've picked, each spot a class card (the class's color, glyph and name). A blank spot means any class. **PICK MY TEAM** sits beside them.
2. **The lineups:** two columns of four rows; each lineup is a row of four small class cards, in the class colors.
   - **Left column, PRE-MADE** (section 4.4).
   - **Right column, CUSTOM**: four lineups that start empty.
3. **The classes:** at the bottom, one card for each of the 20 classes, in two rows.

How it works:

- **Clicking a lineup** selects it (it gets a ring) and copies it into the four big spots.
- **Dragging a class card** from the bottom onto any spot of any lineup fills that spot, replacing what was there. Dragging onto the big spots changes this pick only. Dragging a spot's card off a lineup, or its ×, empties that spot.
- **PICK MY TEAM** closes the window and fills the party (section 4.3). With all four big spots blank, it's like RANDOM.
- **Closing without picking** (× or Esc) changes nothing.
- **Pre-made lineups go back to how they were** when the window closes, whatever was dragged onto them.
- **Custom lineups are kept** on the pass: `record.teamBuilds: (ClassId | null)[][]` (4 × 4).

### 4.3 Picking the team

For the four spots, in order:

- Pick a **random open hiker who has that class** on one of their paths, who isn't already picked and isn't blocked by the no-cloning rule (variants), the same rules as RANDOM.
- Solve it as a **matching**, so that when a full team exists one is found. For example, if Leader would take Grandpa Wink and a later spot needs Wink's Smith, try another order (a shuffled backtrack is plenty for four spots).
- **Each hiker starts on that class's path**: the starting path/trait pick goes to the path with the spot's class.
- **A blank spot** takes any open hiker.
- **A spot no open hiker can fill** stays empty, and the select screen says so briefly, e.g. "No open hiker is a Smith yet."
- The new team **replaces** the party in the four spots.

### 4.4 The pre-made lineups

Claude's picks; every one can be filled by the six starting hikers. [Wyatt to change any.]

| Lineup | Classes | With the starters, for example |
| --- | --- | --- |
| Balanced | Leader, Scavenger, Crafter, Packer | Finn, Ellie, Gdog, Mom |
| Explorers | Scout, Leader, Follower, Packer | Wyatt, Wink, Finn, Mom |
| Campers | Chef, Scavenger, Smith, Moneymaker | Gdog, Finn, Wink, Mom |
| Thrill-seekers | Challenger, Entertainer, Controller, Leader | Wyatt, Ellie, Mom, Finn |

---

## 5. A new opportunity: Hiker Dice

Like Pig Dice: roll for prizes, stop any time to keep them, and lose them all on a bad roll.

### 5.1 The card

| | |
| --- | --- |
| Name | Hiker Dice |
| Kind | Opportunity |
| Where | Any node, from Tier I [Claude's call] |
| Who | Every hiker on the tile who joins in, one at a time |
| Category (Gallery) | Luck |

### 5.2 The die

- **Six faces.** Across the top of the screen, **a row of six boxes shows every face**, ordered from **luckiest on the left to least lucky on the right**. The box the die lands on lights up.
- **Prize faces, luckiest first:** Item, ×2, Energy, Appetite, Resource, Morale [Claude's order].
- **One face starts red.** Each hiker starts with the rightmost face red: Item, ×2, Energy, Appetite, Resource, **RED**.
- **After every 2 rolls**, the rightmost prize face turns red too. After 8 rolls only Item is left; after 10, every face is red.
- **The purple face:** with 3 or more hikers playing, from **the third hiker on**, one more face turns **purple** at the start of their turn: the rightmost prize face.
- Each hiker starts their turn with a fresh die: one red, and the purple face if they're third or later.

### 5.3 A hiker's turn

- **ROLL** (or Space): the die tumbles for about 0.8 s and lands. The face's box lights up and the prize flies into the hiker's pot, shown under the table.
  - **Energy, Appetite or Morale:** +[1 / 1 / 2 / 2 / 3] at Tiers I–V.
  - **Resource:** [1 / 1 / 2 / 2 / 3] of one random resource.
  - **Item:** a random item of the card's tier (Tier IV at most while Tier V items are placeholders).
  - **×2:** the next prize counts double. Two in a row make ×4 [the most].
  - **Red:** the hiker's pot is lost and their turn ends.
  - **Purple:** **every** hiker's winnings, banked or not, are lost, and the opportunity ends for everyone at once.
- **STOP** (or Enter) banks the pot and ends the turn. It only shows after the first roll: **everyone who plays rolls at least once.**
- The banked pots are handed out when the opportunity ends, which is why a purple roll can still take them.

### 5.4 Sitting out

The **Line Up** screen (the order screen, `LineUp.tsx`) gets a **SIT OUT** toggle on each hiker's card for this game. A hiker who sits out doesn't roll and can't lose anything. At least one hiker has to play; with everyone sitting out, Go says so. With one hiker there's no Line Up: they play, or skip the opportunity as usual.

### 5.5 The rest

- **The screen:** the GPS greens, with the red and purple faces in their real colors. The die is a big pixel cube in the middle, and each hiker's pot is a row of prize icons with counts.
- **The pop-up:** how to play, rules, controls and bars as the other games have them (`popups/`), in `49-game-text.md`. Its bars, which Prepare can change:
  - **RED FACES TO START** [1]
  - **ROLLS BEFORE ANOTHER RED** [2] (Prepare: [+1])
- **The bot** (demo, Gallery previews): rolls until its pot has [3] prizes or the die has [3] red faces, then stops.
- Register it like the December 5 games: catalog, popups, runners and stills, icon, balance block and tests.

---

## 6. Reward crates after challenge spaces

### 6.1 When

When a **challenge space's** challenge is over and **at least one hiker passed**, closing its pop-up opens the **reward screen**. It **replaces** today's reward (`spaceRewards`: an item, Lucky or double XP), which goes.

- **Who:** the hikers who passed.
- **Not after:** ordinary challenges, opportunities, or a challenge space everyone failed or skipped.

### 6.2 The screen

- **The trail stays behind it**, blurred and darkened (a dark overlay at about 70%, with the map blurred about 8 px).
- **The crates drop in** from the top, one after another, about 120 ms apart, each landing with a small bounce and a thud.
- **Each crate is wooden and stenciled with one label:** RESOURCES, ENERGY, APPETITE, MORALE or ITEM. **Only the label shows.** The amount, the kind of resource and the item stay hidden until it opens.
- **How many:** 3 crates for one passing hiker, **plus 1 for each more** (2 hikers: 4 crates, 3: 5, 4: 6). An extreme space adds 1 more (section 7).
- **The labels are random** [weights: Resources 25, Energy 20, Appetite 20, Morale 15, Item 20], and repeats are allowed.

### 6.3 Picking

- The passing hikers pick in turn order. A chip over the crates shows whose pick it is: their portrait and PICK A CRATE.
- **Clicking a crate picks it:** an outline and glow in **the hiker's color**, with their portrait on it. A picked crate can't be picked again. Picks are final.
- **When everyone has picked,** the picked crates open together: lids pop, **a golden glow** pours out, and **the reward rises out** and shows itself, as the icon and amount ("+4 Energy", "3 × Pine Cones") or the item's card. The rest stay shut.
- **CONTINUE** gives each hiker their reward and closes the screen. Full packs and full bars work as anywhere else.

### 6.4 How much

By the challenge's shown tier. Wyatt set Tier II's numbers; the rest are [first guesses] going up from there.

| Shown tier | Resources | Energy | Appetite | Morale | Item |
| --- | --- | --- | --- | --- | --- |
| II | 3–4 | 2–3 | 2–3 | 3–4 | Tier II |
| III | [4–5] | [3–4] | [3–4] | [4–5] | Tier III |
| IV | [5–6] | [4–5] | [4–5] | [5–6] | Tier IV |
| V | [6–8] | [5–6] | [5–6] | [6–8] | Tier IV [until Tier V items are real] |

- **Items are always Quality 4 or 5** [each half the time], and always Quality 5 from an extreme space.
- **Resources** are one random kind, the amount of it.

---

## 7. Extreme challenge spaces

- **A new special space, `extreme`**, in **dark crimson** [`#6E0F1A`], with its own icon: two chevrons or a double "!" [Claude Code's pick]. It shows wherever a challenge space shows (map, legend, Infoboard, card back).
- **Rarer than challenge spaces:** a weight of [4] in `SPECIAL_WEIGHTS` (challenge spaces have 15). None in the first biome's first section [Claude's call: it's too early].
- **Tiers:** its challenge is **at least 2 tiers above** the biome's, with a [25%] chance of 1 more, and then a [10%] chance of 1 more again. Cards above Tier III scale up as they do now. It's capped at V.
- **The card and pop-up** say EXTREME and how many tiers it added, e.g. EXTREME · +3 TIERS.
- **Rewards:** the crates as on a challenge space, with **one more crate**, bigger amounts (from its higher tier) and **Quality 5 items**.
- **Fib Social** still makes ordinary challenge spaces. The debug actions can place an extreme space like any other.

---

## 8. Posters, card names and the ribbon

### 8.1 The posters

**55 posters** come in `posters/`, already WebP at 1200 × 1800, named by card id, plus a version key for version posters:

- `<card id>.webp` for a whole card;
- `<card id>--<version>.webp` for one version. The version key is the version's settings value in kebab case (`type`, `version` or `eagleVersion`: `toupeeEagle` → `toupee-eagle`).

| Card | Version posters |
| --- | --- |
| Stay on the Trail | `--forest`, `--riverbank`, `--switchbacks`, `--ridgeline` |
| Crossing | `--road`, `--river`, `--critter` |
| Eagle Attack! | `--eagle`, `--toupee-eagle`, `--freeagle` |

Everything else has one poster per card. Gun Bear Attack!'s new poster (the rifle) replaces Bear Country on the card; leave `bear-country.png` in the repo for the Art section later.

**The lookup:**
- `content/posters.ts` lists the keys that have a file, with a test that the list matches the folder.
- `posterFor(card, version)` checks, in order: the version's poster, the card's poster, the old art, then the placeholder.
- Today, old art wins over a poster file. That has to flip: **a real poster always wins**.
- The `POSTERS` map goes.

### 8.2 The new names

Cards take their posters' titles. **Only the names change, never the ids**: `mg()` and the builders take an `id`, and these cards pin their old ones (ids come from `slug(name)` today, and saves, passes and `seenCards` use them).

| Card id | Was | Now |
| --- | --- | --- |
| `stay-on-the-trail` | Stay on the Trail | **By version:** Forest Trail · Riverbank Trail · Switchbacks Trail · Ridgeline Trail |
| `crossing` | Crossing | **By version:** Traffic Crossing (road) · River Crossing · Critter Crossing |
| `eagle-attack` | Eagle Attack! | **By version:** Eagle Attack! · Toupee Eagle Attack! · God Fearin' Freeagle Attack! |
| `line-off` | Line-Off | Ants Line-Off |
| `whackoon` | Whackoon | Whaccoon! |
| `size-up` | Size Up | Size-Match Challenge |
| `broken-trail-signs` | Broken Trail Signs | Broken Trail Sign |
| `hot-springs` | Hot Springs | Hotsprings |
| `snowgirl-attack` | Snowgirl Attack! | Abominable Snowgirl Attack! |

- **Version names:** a `name` on each version, and `nameFor(card, version)` everywhere a card's name shows (the reveal ribbon, the pop-up's title, the log, the Art wall). The card's own name (Stay on the Trail, Crossing) stays for anywhere no version is known yet.
- **The minigames' names** in the Gallery follow where the game shares the card's old name: Whackoon → **Whaccoon!**, Size Up → **Size-Match**.

### 8.3 Two ribbon fixes (from the poster checks)

- **Long names shrink to fit.** The ribbon's text (22 px) gets smaller, down to [14 px], before it would cut off. Today "Abandoned Ranger Station" shows as "ABANDONED RANGER ST…", and the new long names (Abominable Snowgirl Attack!, God Fearin' Freeagle Attack!) need this too.
- **The Tier I opportunity ribbon is too light**: white text on light blue is hard to read. Darken its blue until the text passes 4.5:1.

---

## 9. The tutorial

Replaced by the booklet (78-the-booklet.md), Dec 21.

### 9.1 Where it starts

- **Singleplayer → How Do You Hike? → Tutorial** stops saying COMING SOON and opens the **Tutorials** window: a parchment window like How Do You Hike?, kicker `TUTORIAL · <PASS NAME>`.
- **At the top, FULL TUTORIAL** (wide, the tutorial color): every lesson in order.
- **Under it, a button for each lesson** (section 9.6), with its number, name and a line. Lessons you've finished show a check (`record.tutorials: string[]`, kept per pass).
- **The game never prompts for it** (Wyatt).

### 9.2 Ranger Finn

- **Ranger Finn teaches it.** His portrait is `art/tutorial/ranger-finn.png` (Wyatt's art: Finn in a ranger hat and scarf, cut out, 465 × 800), shown beside every text box, cropped to his head and scarf. A name tag says RANGER FINN.
- **No personality for now (Wyatt):** plain, clear instructions. A voice comes later.

### 9.3 How it runs

- **In the real screens:** the menu, Hiker Select, packing and the game screen. A tutorial controller sits over the app and drives them.
- **A tutorial hike is a normal game state with a fixed seed**, set up by script. **Nothing is saved:** no slot is used, the pass's records don't change (except `tutorials`), and nothing counts toward the score, Gallery or Art.
- **Each subsection has a `setup`** that builds the state it needs from scratch: who's in the party, where they stand, which tiles are special, what's in the bags, the time of day, the weather, a card waiting. That's what makes skipping and rewinding safe. Use the debug actions (`src/engine/actions/debug.ts`) and direct state edits freely; it's a teaching sandbox.
- **The tutorial party** [Claude's call]: Wyatt, Mom, Finn and Ellie, in the Meadow, on a short trail section.

### 9.4 Steps

Each subsection is a list of steps. A step can have:

- **One or more text boxes**, shown one after another with ← BACK / NEXT and dots for where you are (e.g. Movement's three ways to move, one box each). Enter is NEXT.
- **A highlight:** everything dims (about 60% black) except the target or targets, which get a soft rounded cut-out and a glow ring.
- **An arrow:** a bouncing arrow pointing at the target, from whichever side has room.
- **What it waits for:**
  - **NEXT**, to read on; or
  - **an action**, such as "move Wyatt one tile". The box says what to do, NEXT hides, and only the highlighted things take clicks (anything else gives a small shake). It moves on when the game reports the action. A small **SKIP THIS STEP** link does it for them.

The details:
- **Targets** are marked with `data-tut="…"` attributes on the UI. Add them as needed.
- **The box** sits near the target without covering it; bottom center when nothing is highlighted.
- **Esc** opens LEAVE THE TUTORIAL? **LEAVE** goes back to the Tutorials window; **STAY** carries on.
- **The game's own pop-ups** (the card reveal, the challenge pop-up, level-up) work as normal inside the tutorial, and the tutorial can point at things in them.
- **The script is data:** `src/content/tutorial/` holds one file per lesson with the steps and their text, so wording is easy to change. Export the script to `docs/design/49-tutorial-script.md` (a test or script that writes it) so Wyatt can read and edit it.

### 9.5 The progress rail

A vertical rail on the **left edge** for the whole tutorial, like Hiker Select's category sidebar:

- **A circle for each lesson**, numbered and with its icon. Done ones are filled, the current one is bigger and ringed, and later ones are hollow.
- **The current lesson opens up** to show its subsections under it as small dots, with the current one ringed.
- **Hovering** any circle or dot shows its title in a tooltip, e.g. "4 · Movement" or "4.2 · Three ways to move".
- **Clicking** one jumps there, forward or back, and runs that subsection's setup.
- **In a single-lesson run** the rail still shows every lesson, so you can jump to another.

### 9.6 The lessons

Full Tutorial runs them in this order. For each subsection: **what it teaches**, the **targets** it highlights, and what it **waits for**. Claude Code writes the actual text from the game as it is, plainly, and checks every number against `balance.ts`.

**1. Getting Started** (the menu and Hiker Select)

| | Teaches | Highlights | Waits for |
| --- | --- | --- | --- |
| 1.1 Trail passes and slots | The pass is your profile; Continue and Singleplayer; Pick a Trail Slot: 3 slots, each holding one hike, continue or start new | Pass chip, Continue, Singleplayer, the slots window | NEXT |
| 1.2 The hiker list | Cards, flipping a card (its sides) and the Paths window; ORDER and GROUP BY; the category strip and rows; SHOW LOCKED | The bar, the strip, a card | Flip a card |
| 1.3 Picking your party | Drag a card to a spot, or Enter or double-click; × removes; 1 to 4 hikers; the starting path (trait tabs); RANDOM | The four spots, a card's trait tabs | Put a hiker in a spot |
| 1.4 The Team Builder | Lineups, pre-made and custom; dragging classes; PICK MY TEAM | TEAM BUILDER, the window's parts | Pick a team |
| 1.5 Locked hikers and keys | Locked, WIP, KEYS and unlocking | KEYS, a locked card | Unlock a hiker |
| 1.6 Packing | The packing screen: what you can bring and how to pack it | The packing screen's parts | Pack one thing |

**2. Goals**

| | Teaches | Highlights | Waits for |
| --- | --- | --- | --- |
| 2.1 The summit | Three biomes, each in sections with checkpoints; reaching the summit ends the hike | The map, the top bar's biome | NEXT |
| 2.2 Days and phases | Morning, Afternoon and Night; each hiker acts each phase; the run clock | The day and phase card, the run clock | NEXT |
| 2.3 The score | The seven score rows and the grades (P+, P, A+ … F); what helps (challenges faced and passed, caps, crafting, level) and what hurts (days, injuries, abandoned hikers) | — (a sample score card) | NEXT |
| 2.4 When a hike ends early | Every hiker out (abandoned) ends it, graded F | — | NEXT |

**3. The Screen**: one part at a time, each highlighted on its own

| | Part |
| --- | --- |
| 3.1 | The top bar: biome, day, phase and weather, Abundance, caps |
| 3.2 | The party frames: each hiker's bars and conditions |
| 3.3 | The trail map: tiles, lines, special spaces and the legend |
| 3.4 | The turn panel: the selected hiker's actions, abilities, tile, equipment, bag and resources |
| 3.5 | The action wheel around the token |
| 3.6 | The log and the Infoboard |
| 3.7 | The menu and settings button, and the gold EVERYONE HAS ACTED button |

All wait for NEXT.

**4. Movement**

| | Teaches | Highlights | Waits for |
| --- | --- | --- | --- |
| 4.1 Picking a hiker | Click a token or a party frame | A token, the frames | Select Wyatt |
| 4.2 Three ways to move | **One box each:** (a) drag the token to a tile next to it; (b) click the hiker, click a tile, press MOVE in the pop-up; (c) the action wheel's move | The token, the next tiles, the pop-up's MOVE | One move each way (three moves) |
| 4.3 What moving costs | Appetite, along the lines; line kinds cost more; why a move can be blocked | A line, the Appetite bar | NEXT |
| 4.4 Move All | Move a group: who comes along, who pays | The Move All button and list | A Move All |
| 4.5 Ending the phase | When everyone has acted: the gold button, and End phase | The gold button | End the phase |

**5. Actions**

| | Teaches | Highlights | Waits for |
| --- | --- | --- | --- |
| 5.1 Work costs Energy | The cost badges on actions; why some are hatched | The wheel's badges | NEXT |
| 5.2 Scavenging | The scavenge window: flip, take, reroll; Abundance drops | Scavenge, the window | Take a card |
| 5.3 Tending | Tending raises Abundance | Tend, the Abundance bar | Tend |
| 5.4 Crafting | Recipes, flips, Quality, blueprints | Craft, the window | Craft something |
| 5.5 Eating and drinking | Food restores Appetite, drinks restore Energy | A food in the bag | Eat something |
| 5.6 Items | Put on clothing, tools' uses, give to a hiker on your tile, drop or return to nature | The bag, the equipped slots | Give an item |
| 5.7 Rest | Sleep, Sleep All and Keep Watch; shelters and the fire | Sleep, the shelter | Sleep |

**6. Bars and Conditions**

| | Teaches | Waits for |
| --- | --- | --- |
| 6.1 Energy, Appetite, Morale | What each does, and what happens when one runs out | NEXT |
| 6.2 Injuries and Health | Injuries, Bleeding, how they heal | NEXT |
| 6.3 Good conditions | Energized (stacks that pay Energy first), Motivated, Lucky, Happy, Inspired | NEXT |
| 6.4 Bad conditions | Burning and the rest, and how long they last | NEXT |

**7. Challenges and Opportunities**

| | Teaches | Waits for |
| --- | --- | --- |
| 7.1 Card spaces | Landing on one, the card reveal, tiers I–V, Choice spaces | Land on a card space |
| 7.2 The challenge pop-up | Who's in it, Prepare slots, pay the cost or take the penalty, SKIP IT | Prepare one slot |
| 7.3 Playing the game | The TrailMate, turns, the Line Up order | Play it (a Tier I game the bot could win) |
| 7.4 Challenge and extreme spaces | They raise the tier; the reward crates | Pick a crate |
| 7.5 Opportunities | Optional games for prizes; sitting out | Play or skip one |

**8. Night and Weather**

| | Teaches | Waits for |
| --- | --- | --- |
| 8.1 Night | Night events (the trailcam window), Keep Watch, what night costs | NEXT through a night event |
| 8.2 Weather | The kinds and what each does; weather items (the Weather App) | NEXT |

**9. Traits and Leveling Up**

| | Teaches | Waits for |
| --- | --- | --- |
| 9.1 XP and the party level | Where XP comes from, the party level | NEXT |
| 9.2 Leveling up | The level-up screen and its roll | Level up (set up just short of a level) |
| 9.3 Skill Trails | Paths and their classes, tiers, points, learning a step; the Paths window | Learn a step |
| 9.4 Traits and abilities | Toggling traits, using an ability | Use an ability |

**10. Ranger Stations**

| | Teaches | Waits for |
| --- | --- | --- |
| 10.1 Caps | Earning and spending caps | NEXT |
| 10.2 The station | Buying, selling and trading; the special; checking in | Buy something |

**The end of Full Tutorial:** a last box, "That's everything you need", with **START A HIKE** (to Pick a Trail Slot) and **BACK TO MENU**.

---

## 10. Numbers (`balance.ts`, `TODO(wyatt)`)

| Block | Numbers |
| --- | --- |
| `keys` | `openFromStart`: mom, wyatt, finn, ellie, gdog, grandpaWink; `infinite: true` |
| `teamBuilder` | the four pre-made lineups (section 4.4) |
| `minigames.hikerDice` | faces (luckiest first), `redsToStart` [1], `rollsPerRed` [2], `prepareRollsPerRed` [+1], `amounts` [1, 1, 2, 2, 3], `maxMultiplier` [4], purple `fromHiker` 3, bot `stopAtPrizes` [3], `stopAtReds` [3] |
| `rewards.crates` | `base` 3, `perExtraHiker` 1, `extremeBonus` 1, label weights, amounts by tier (section 6.4), item Quality 4–5 (extreme 5), item tier cap [4] |
| `trail.specialWeights.extreme` | [4]; not in the first biome's first section |
| `extreme` | `minTiers` 2, `moreChances` [0.25, 0.1], cap 5, color `#6E0F1A` |
| ribbon | `minFontPx` [14] |

---

## 11. Tests

- **Gallery:** the chooser's three buttons open the right tabs; BACK returns; Art shows seen posters and blacks out the rest; a reveal adds to `seenCards` (with the version key for version posters); dev mode sees all.
- **Gallery stop:** the TrailMate buttons stop a Gallery game and go back to its page with nothing recorded; in a hike they do nothing.
- **Locks:**
  - the open six;
  - WIP worked out from trees;
  - a key unlocks only Locked hikers;
  - unlocks are kept per pass;
  - dev mode opens Locked hikers but not WIP;
  - RANDOM and the Team Builder pick only open hikers.
- **Team Builder:**
  - the matching finds a full team when one exists;
  - each hiker starts on that spot's class path;
  - a blank spot takes anyone;
  - a spot nobody can fill stays empty and says so;
  - pre-made lineups revert on close;
  - custom lineups are kept.
- **Hiker Dice (logic):**
  - faces in order;
  - a red face every 2 rolls;
  - purple from the third hiker with 3 or more;
  - ×2 and ×4;
  - red loses that hiker's pot;
  - purple loses every pot and ends the game;
  - STOP banks;
  - at least one roll;
  - SIT OUT;
  - the bot.
- **Crates:**
  - the count (3 + extra hikers, + 1 extreme);
  - picks are unique;
  - amounts in range by tier;
  - item Quality 4+ (5 when extreme);
  - only after a passed challenge space;
  - the old space reward is gone.
- **Extreme spaces:** the weight; none in the first section; the tier is at least +2 and capped at V; the extra crate.
- **Posters and names:**
  - every file in `posters/` is listed;
  - `posterFor` prefers version, then card poster, then old art;
  - renamed cards keep their ids;
  - `nameFor` gives version names.
- **Ribbon:** a long name fits at the smallest size.
- **Tutorial:**
  - every subsection's setup runs from a fresh start;
  - jumping forward and back works;
  - an action step moves on when the action happens;
  - nothing is saved and the pass changes only `tutorials`;
  - every `data-tut` target in the script exists on its screen (a test that renders each screen and checks).

---

## 12. Decisions

**Wyatt:**
- The Gallery opens a chooser (Minigames, Patches, Art), and Art shows the posters seen in hikes, with the rest blacked out.
- The TrailMate's buttons stop a Gallery game.
- Six hikers open from the start; the rest are Locked (keys) or WIP; keys are infinite until the Shop.
- The Team Builder: four big spots, pre-made and custom lineups, class cards to drag, pre-made reverting and custom kept, a random hiker per class.
- Hiker Dice: the six faces, red every 2 rolls, purple from the third hiker, roll at least once, sitting out.
- Crates after challenge spaces, replacing the old reward: 3 plus 1 per extra hiker, labels only, a pick each in their color, a golden opening, Tier II amounts, items Quality 4+.
- Extreme spaces: dark crimson, rarer, +2 tiers or more, an extra crate, Quality 5 items.
- The posters, and cards renamed to their titles with the ribbon kept.
- The tutorial: Ranger Finn, no personality yet, the lessons he listed, text boxes, highlights, arrows, set-up states and the side rail; only from the menu.

**Claude's calls:**
- The chooser's colors and lines.
- The Art wall's layout, chips and big view.
- The `seenCards` rule (revealed, by version).
- The key-mode look and the unlock animation.
- The Team Builder's layout details and the four pre-made lineups.
- The matching and starting each hiker on their spot's class path.
- Hiker Dice's face order, amounts, ×4 cap, where the card appears, bars and bot.
- The crate label weights and the amounts above Tier II.
- The extreme weight, its extra-tier chances and color, and none in the first section.
- The version poster names (`--forest`…).
- Reading the posters' small top words (Toupee, God Fearin', Abominable) as part of the names, as Sword, Gun and Snow already are.
- The tutorial's extra lessons (The Screen, Bars and Conditions, Challenges and Opportunities, Night and Weather, Ranger Stations), its order, the party, and SKIP THIS STEP.

**Ask Wyatt (later):** Ranger Finn's voice, once the rough build has been played; real key prices for the Shop; posters still to come (section 2 of the Art needed tab).
