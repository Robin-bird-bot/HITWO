# 48. New hikers, ten new games, the Gallery's Minigames, and more (Dec 5)

Wyatt's lists from December 4 and 5: ten hikers' paths, class changes, the phone-app tools, changes to the December 4 games, ten new games picked from old arcade and console games, the bear jumpscare, the trailcam night window, and the Gallery's Minigames tab.

**Already written** (Wyatt asked for real code for the games): `patches/`, three commits on top of `main` at `4682106`:

1. `01-challenger-academic.patch`: Daredevil → **Challenger**, the new **Academic** class (save v37). *Sent on Dec 4; skip it if it's merged.*
2. `02-classes.patch`: Merchant → **Moneymaker**, Watcher folded into **Support**, the new **Controller** class (save v38).
3. `03-dec5-minigames.patch`: the **ten new games**, playable in the testing tab with their bots, tests and pop-ups, not yet on cards. Plus `&demo=1` on `#debug-minigame`.

Sections 9 and 1 describe what that code does; where they differ, the code and its doc comments are right. Everything else here is for Claude Code to build. Every number in [brackets] is a first guess: `TODO(wyatt)`.

## Contents
1. Classes
2. Paths: two-path hikers and Tier 4 steps
3. Rules: another turn, Energized, Luck
4. The new hikers' paths
5. The phone-app tools (Tier IV)
6. Changes to the December 4 games
7. The bear jumpscare
8. The night event window: a trailcam
9. The ten new games (built)
10. The Gallery and its Minigames tab
11. Numbers
12. Tests
13. Ask Wyatt
14. Not in this update

---

## 1. Classes

**Built** (patches 01 and 02). The classes now:

| Area | Class | About | Color |
| --- | --- | --- | --- |
| Movement | Leader | Move All, and paying for the group | #DC3B44 |
| Movement | Follower | Moving with others for free | #E8806A |
| Movement | Scout | Revealing what's ahead | #3E8FC9 |
| Movement | Trekker | Moving alone, far and cheap | #B0473A |
| Resources | Scavenger, Crafter, Chef, Smith, Tailor, Architect, Packer, Naturalist | as before | as before |
| Resources | **Moneymaker** | Caps, buying and selling (was Merchant) | #1FA39A |
| Utility | **Support** | Caring for others, and protecting them at night (Watcher folded in) | #F0AB35 |
| Utility | **Controller** (new) | Giving other hikers turns, and moving them | #4A5FA8 (Watcher's old blue) |
| Utility | Entertainer | Morale and Luck for the party | #D675EF |
| Utility | **Academic** (new) | XP and skill points | #8E5BB5 [first guess] |
| Utility | Hardy | Looking after themselves | #E27A2B |
| Utility | **Challenger** | Challenges (was Daredevil) | #B23A48 |
| Utility | Jack | Odd, mixed, changing | #5F7487 |

- **Moved paths:** Hershal's Wise → Academic; Catie's Language Teacher → Academic; Hershal's Guard Dog → Support; Mom's Dog Mom / Agility Class → Controller; Wyatt's Rule Changer → Challenger.
- **Leader is for Move All.** Giving others turns is Controller (Wyatt).
- Tree and step ids keep their old names (`wyatt-daredevil-t1`, `hershal-watcher-t2`), so saves keep their learned steps. Only the class ids changed, with migrations.
- Icons: Challenger a trophy, Academic a graduation cap, Controller a game controller.
- **The Game Text doc** (Skill Trees and Hikers tabs) already has the new names.

### 1.1 Which classes need attention

Counting the 17 hikers with paths and the new paths in section 4 (79 paths):

| Class | Paths | Who |
| --- | --- | --- |
| Tailor | 1 | Gdog |
| Architect | 1 | Erin |
| Jack | 1 | Brutus |
| Smith | 2 | Wink, Ben |
| Moneymaker | 2 | Mom, Agility Finn |
| Follower | 3 | Finn, Scarlet, Madeline |
| Scout | 3 | Wyatt, Duke, Nosework Ellie |
| Academic | 3 | Hershal, Catie, Madeline |
| Challenger | 3 | Wyatt, Agility Finn, Ben |
| Controller | 4 | Mom, Kai, Melissa ×2 |
| Chef, Packer, Entertainer | 4 each | |
| Leader, Trekker, Crafter | 5 each | |
| Support, Naturalist | 6 each | |
| Hardy | 8 | |
| Scavenger | 9 | |

- **Thinnest:** Tailor, Architect and Jack; then Smith and Moneymaker.
- **Most alike:** Smith, Tailor and Architect (and Gdog's and Anni's Chef) are all the same Artisan → Experienced → Master template. Erin's and Catie's Crafter paths are the same Artist path.
- **Crowded:** Scavenger and Hardy.

---

## 2. Paths: two-path hikers and Tier 4 steps

Wyatt: "Some will have 2 paths with more depth, especially the cats (excluding Loki) and plushes." "I want 4 step paths, which cost even more points and are only available at level 4."

- **A hiker has 2 or 3 paths.** `HikerTrees.trees` becomes `readonly Tree[]` (2 or 3). Hiker cards, the Paths window, Skill Trails and Group by Class show what's there: two-path hikers' paths sit wider apart.
  - Two-path hikers now: Boss & Gracie and Coco.
- **A path has 3 or 4 steps.** `Tree.steps` becomes `readonly TrailStep[]` (3 or 4); `TrailStep.tier` becomes `1 | 2 | 3 | 4`.
- **Tier 4:** costs [4] points (`BALANCE.trails.cost.tier4`) and unlocks at party level [6] (`unlockLevel[4]`).
  - Tier III already needs level 4, so Tier 4 needs a later level. Wyatt said "level 4"; [6] is Claude's call. TODO(wyatt).
  - In Skill Trails a fourth stop on the path, past Tier III, with a heavier trail marker.
- **A shared Tier 4** (Boss & Gracie's Double Trouble): one step at the end of both paths, where they meet. It needs both paths' Tier III. The trails draw it as the two paths joining.
- Save migration: none (old trees are unchanged).

---

## 3. Rules: another turn, Energized, Luck

- **"Another turn"** in the new paths is **another action this phase**, as Mom's Agility Class already does (Wyatt: yes).
- **Energized** (Wyatt):
  - It **stacks.** "2 stacks" is 2.
  - **Each stack pays 1 Energy of a cost:** the next action that costs Energy takes the stacks first (a 2-Energy action uses 2 stacks), then Energy.
  - It **no longer gives +1 Energy** while it lasts (no `shift`).
  - **The Energy bar shows the stacks** past the Energy as extra segments in another color ([#E9B44C], gold), so the player sees them as "Energy that goes first".
  - It still lasts its time (or until its stacks are used).
  - Save migration: a hiker with Energized loses the +1 shift it was given (take 1 Energy back, never below 0) and has 1 stack.
- **"+1 Luck" lines** last only while their condition holds (Loki at max Morale, Ben at 10 Morale, Jackson's Mother Nature).
- **Inspired and Happy:** already done in Phase 12g. Happy is the old Inspired (every Morale gain +1); Inspired doubles the XP *that hiker* earns.

---

## 4. The new hikers' paths

Wyatt's words, with his Dec 5 answers. Levels are separated by "/"; each line after the first at a tier is a further level of that step. Write them as `HIKER_TREES` entries in `src/content/trails/trees.ts` (steps `step: 'new'` or `'upgrade'` as Wyatt marks "Upgrade:"), numbers in `BALANCE.trails`, and the words in the Game Text doc's **New: Dec 5** tab (48-game-text.md).

### 4.1 Kai (dog, "Crazy Like His Dad"): Support, Packer, Controller
- **Hyper** (Support):
  - T1: once a phase, spend **3 / 2 / 1 Appetite** (Wyatt: Appetite, not Energy) to give a hiker on Kai's tile **Energized for a day**.
  - T2 Upgrade: 2 stacks / 3 stacks.
  - T3 Upgrade: they get another turn as well.
- **Carrier Dog** (Packer):
  - T1: room for +1 / 2 / 3 / 5 resources.
  - T2 Upgrade: +1 / 2 items.
  - T3 Upgrade: Kai can't lose items or resources from challenges or night events (he can still spend them) / can't lose bites or durability either (only to those).
- **Commander** (Controller):
  - T1: once a day, move Grandpa Sherman or Pearl (not Move All). Kai pays 1 more Appetite than the move would cost them / the same / nothing; at Tier I they also pay their normal move cost. It doesn't use their turn. Kai needn't be on their tile.
  - T2 Upgrade: they pay nothing from Commander / it works on every hiker / they're Motivated for a phase.
  - T3 Upgrade: once every 2 phases / once a phase.

### 4.2 Boss & Gracie (dogs, "Danger Duo"): Scavenger, Scavenger (2 paths), meeting at Tier 4
- **Boss Mode** (a toggle):
  - T1: when on, scavenging costs +2 Energy and reveals +1 / 2 / 3 cards.
  - T2: the extra is +1 Energy / none; then **when off, scavenging has a 25% / 50% chance to cost no Energy** (Wyatt, Dec 5).
  - T3 Upgrade: when on, +1 / 2 / 3 crafting flips (same Energy).
- **Gracie Mode** (a toggle):
  - T1: when on, scavenging costs 3 Appetite to pick 1 more card / 25% chance it costs 2 / 50% / costs 2 / 2 with a 25% chance of 1.
  - T2 Upgrade: when off, Wild cards likelier / even likelier / Choice cards likelier / even likelier.
  - T3 Upgrade: when on, item cards likelier / Choice item cards (Choice Tool, Food, Clothes, Shelter, Trinket) likelier / even likelier.
- **T4, both paths: Double Trouble:** with both modes on, reveal 1 more card and pick 1 more when scavenging.

### 4.3 Loki (cat, "The Mean"): Leader, Naturalist, Hardy
- **Boss Cat** (Leader):
  - T1: Loki gains 1 Energy leading a Move All / 25% chance of 1 more / 50% / 2, with a 25% chance of 1 more / 50%.
  - T2 Upgrade: the hikers she brings gain it too (the same five levels).
  - T3 Upgrade, a toggle: when off, these Energy gains are Appetite instead.
- **Thunder God** (Naturalist):
  - T1: Energized in Rain / in Snow too / in any weather but Clear. It lasts the weather, or until its stacks are used.
  - T2 Upgrade: 2 stacks / +1 Luck while it holds / Motivated the first day she's Energized / +2 Luck.
  - T3 Upgrade: every hiker on her tile gets it / within 1 tile / everywhere.
- **Garfield** (Hardy):
  - T1: 25 / 50 / 75 / 100% chance of +1 Appetite from food.
  - T2 Upgrade: +1 Morale from food / +1 Luck while at max Morale.
  - T3 Upgrade: the last bite of a food gives +1 / +2 Appetite more.

### 4.4 Melissa (human, "The Bossy"): Controller, Controller, Trekker
- **Bossy** (Controller):
  - T1: once a day, spend 1 Energy / nothing to give another hiker, **anywhere**, her turn.
  - T2 Upgrade: that hiker gets +1 Luck / +1 Energy / +1 Appetite / +1 more Luck.
  - T3 Upgrade: Bossy doesn't use her turn / she's Motivated after.
- **Soccer Mom** (Controller):
  - T1: once a day / once every 2 phases / once a phase, for 3 Energy, a human on her tile gets another turn.
  - T2 **Coach**: every hiker on her tile is Energized for a phase after beating a challenge / 2 phases / +1 stack / a day / Motivated for a day after beating a Tier III+ challenge.
  - T3 Soccer Mom Upgrade: once every 2 phases / once a phase.
  - TODO(wyatt): T1's levels and T3 say the same thing; maybe T1 is 3 / 2 / 1 Energy?
- **D1 Athlete** (Trekker):
  - T1: moving herself in the Morning costs no Appetite / her Move All in the Morning costs 1 less / 2 less.
  - T2 Upgrade: after her first Morning move she can still take a non-move action / any action / she's Motivated after it.
  - T3 Upgrade: +1 / +2 Energy every Morning.

### 4.5 Jackson (human, now **"The Nature Knower"**): Scavenger, Naturalist, Scavenger
- **Archeologist** (Scavenger):
  - T1: items likelier on Mountain nodes / even likelier / even likelier.
  - T2 Upgrade: items he scavenges are +1 Quality / +1 tier / +1 Quality / +1 tier.
  - T3 Upgrade: every node.
- **Paleontologist** (Naturalist; the name stays, "preserving nature"):
  - T1: Tending adds +1 / +2 more Abundance.
  - T2 Upgrade: his scavenging costs no Abundance / adds +1.
  - T3 **Mother Nature**: at 75%+ Abundance, **Jackson** gets +1 Luck / +1 card scavenging and crafting / +2 Luck / items he scavenges or crafts +1 Quality. (Abundance starts each biome at 75%: on from the start, as Wyatt intends.)
  - T4 Mother Nature Upgrade: for every hiker / at 50%+ / at 25%+.
- **Survivalist** (Scavenger):
  - T1: Meat, Mushrooms and Fish a bit likelier / more / more.
  - T2 Upgrade: a small chance of Meat on **non-Wildlife** nodes / larger / finding Meat reveals another card.
  - T3 Upgrade: room for +3 / +2 more / +2 more resources.

### 4.6 Nosework Ellie (variant of Ellie): Scavenger, Chef, Scout
Her own three paths; Garbage Connoisseur isn't hers.
- **Truffle Hunter** (Scavenger):
  - T1: a small chance of Mushrooms on non-Forest nodes / higher ×3.
  - T2 Upgrade: Mushrooms likelier on Forest nodes / even likelier / +1 Appetite after taking Mushrooms.
  - T3: Mushrooms more often in pairs / taking Mushrooms lets her pick 1 more card / more often in bundles of 3.
- **Truffle Food** (Chef):
  - T1: learns Truffle-infused food: 2 Meat or Fish, 1 Mushroom, 1 Oil; food as the basic recipe, +1 Quality / 1 less Meat or Fish and 1 more Mushroom / +1 more Quality / 1 less Meat or Fish and 1 more Mushroom (all Mushroom at the end: intended).
  - T2: the Tier II version: 3 Meat or Fish, 2 Mushrooms, 1 Oil; Tier II food +1 Quality, with the same four levels. Learning it lets her make Tier II food with it whatever her craft tier.
  - T3: both recipes +1 / +1 more Quality.
- **Nose for Trouble** (Scout): Duke's path, shared as it is (Wyatt: "some trees are meant to be shared across multiple hikers").

### 4.7 Agility Finn (variant of Finn): Trekker, Challenger, Moneymaker
- **Dogility** (Trekker):
  - T1: after a challenge, a 25% chance he can move again (at most once a phase) / 50% (twice) / 75% (three times) / 100%.
  - T2 Upgrade: that move costs no Appetite.
  - T3 **Heel**: once a day, 3 / 2 / 1 Appetite to go to any human hiker anywhere. It uses his action. It sets off that tile's challenge only if it hasn't gone off.
- **Speed Racer** (Challenger):
  - T1: faster in Dodge / faster / faster.
  - T2 Upgrade: every hiker in the challenge with him / every hiker always.
  - T3 Upgrade: landing alone on a Dodge tile gives a **free Prepare slot** / not alone too.
- **Be Sexy** (Moneymaker):
  - T1: 3 / 2 / 1 Energy and his turn: 1 cap.
  - T2 Upgrade: 2 / 3 caps.
  - T3 Upgrade: below 5 Energy, +1 cap / +1 more / at 10 Energy too.

### 4.8 Madeline (human, "The Crazy Therapist"): Support, Academic, Follower
- **Therapist** (Support):
  - T1: once a day, 3 / 2 Morale: every hiker on her tile +1 Morale / +1 more.
  - T2 Upgrade: a 35 / 50 / 75 / 100% chance it shortens every bad condition on her tile by a phase.
  - T3 Upgrade: once every 2 phases / it gives **Happy** (Dec 5: Happy, not Inspired).
- **Psychologist** (Academic):
  - T1: once a day, 3 Energy and her turn: +2 XP for each hiker on her tile / +1 more / +1 more.
  - T2 Upgrade: 2 Energy / 1 / it doesn't use her turn.
  - T3 Upgrade: everyone on her tile Inspired for 1 phase / 2 phases / a day.
- **Family Trip** (Follower):
  - T1: being brought along in a Move All with 3 others costs the mover 1 less Appetite / with 2 or more.
  - T2 Upgrade: the others brought along gain +1 Appetite / a 25% chance of 1 more / 50%.
  - T3 Upgrade: once a day / once a phase, the hiker leading that Move All keeps their turn.

### 4.9 Ben (human): Challenger, Hardy, Smith
- **Dare Devil** (Challenger):
  - T1: a 50 / 75 / 100% chance he's Motivated for a day after beating a Tier III+ challenge (once a day).
  - T2 Upgrade: once a day, another turn after passing a Tier III+ challenge / for every hiker who passed with him.
  - T3 Upgrade: a free Prepare slot at Tier III+ challenges.
  - T4 Upgrade: Dare Devil can happen once a phase / twice a phase.
- **Brat** (Hardy):
  - T1: on a tile with 3 other hikers: their Morale −2, his +1 / +1 more / their loss 1 less / +1 more.
  - T2 **Willpower**: 4 Morale for +1 Energy / +1 Appetite / 3 Morale / +1 more Energy / +1 more Appetite. Once a phase; not his turn.
  - T3 Willpower Upgrade: +1 Luck at 10 Morale / Motivated for a phase when he uses it / +1 more Luck / Motivated for everyone on his tile.
  - T4 Brat Upgrade: with 2 others / with 1.
- **Smith** (Smith): Artisan Smith (Tier II tools at Quality 2 / 3 / any), Experienced Smith (Tier III), Master Smith (Tier IV). The same template as Wink's (`crafts()`).

### 4.10 Coco (cat, "The Cat"): Hardy, Support (2 paths)
- **Nocturnal** (Hardy):
  - T1: +1 / +2 Luck at night.
  - T2 Upgrade: a 25 / 50 / 75 / 100% chance not to lose Energy for not sleeping.
  - T3 Upgrade: Motivated at night.
  - T4 Upgrade: another turn at night.
- **Mouser** (Support):
  - T1: night events can't touch resources on her tile / items either.
  - T2 Upgrade: injuries are blocked / conditions too.
  - T3 Upgrade: on the tiles next to her too.
  - T4 Upgrade: +1 Energy for Coco when she blocks one / the protected hiker too / +1 more each.

---

## 5. The phone-app tools (Tier IV)

Wyatt's tools, in **Tier IV** (Wyatt: "I meant Tier IV not Tier V"), with his parody names. Uses by Quality 1–5 in brackets.

| Tool | Effect | Uses |
| --- | --- | --- |
| **Weather App** (was the Weather Totem) | Change the weather to any kind | 1/1/1/2/3 |
| **Goggle Maps** | Reveal every challenge and opportunity for 1 phase; they hide again after | 1/1/1/1/2 |
| **Facetome** | This hiker gets another turn | 1/2/3/4/5 |
| **Fib Social** | Turn a tile next to you (the player picks) into a challenge space, at the biome's tier (higher, as challenge spaces are) | 1/1/2/2/3 |
| **Pinteresting** | Motivated for a phase; Lucky too at Quality 4+ | 1/2/3/3/4 |
| **Amazin'** | 3 random items; tier and Quality random, by the app's Quality | 1/1/1/1/2 |
| **Uber Treats** | A random food; tier and Quality random, at least 2 each, by the app's Quality | 2/3/3/4/5 |

- **The Weather App** is a normal Tier IV tool now (found, sold, dealt), but **only Wyatt has its recipe** (Rain Lover III). `notFound` and `notSold` go; `craftAnyTier` stays; the id becomes `weatherApp` with `RENAMED_ITEMS` mapping `weatherTotem`.
- Fib Social helps only hikers who like challenges (Ben, Melissa's Coach, XP).
- Art: a phone in the TrailMate item-card style with each app's icon. TODO(wyatt).

---

## 6. Changes to the December 4 games

Each is Wyatt's list with his answers. Claude Code makes these (they're changes to built games).

### 6.1 Floor Is Lava
- Higher tiers: ledges that slide side to side (Tier IV has them; also at III), **spike ledges** whose spikes pop in and out ([1.2 s] cycle; touching them **bounces you off** the ledge), and slow **erupting rocks** from the lava that knock you back a few cells if they hit you.

### 6.2 Dodge on the lava floor (Lava Lands)
- **You never stop:** the heart keeps moving at a steady pace (not ice's slide) in the last direction pressed, and **bounces off the walls**. Changing direction gives a short burst of speed ([×1.5] for [0.25 s]).

### 6.3 Line-Off
- Real little **ant sprites** (a red head, black bodies), and **pixel-art crumbs** in several shapes.
- **Speed food** (a sugar cube): +[50%] speed for [0.5 s] (Wyatt: "half a second or so").
- From Tier III a few **obstacles**, mirrored left and right (rocks, a stick).
- Low tiers: the ants blunder into your line sometimes (and pay for it), rather than hitting walls on their own.
- From Tier III the ants are aggressive (they go for your head); higher tiers smarter: they **try to encircle** you (Tier V).

### 6.4 Creepy Ranger Station → **Abandoned Ranger Station** (the challenge)
- Wyatt: "rename Spooky Ranger Station to Abandoned Ranger Station" (meaning Creepy). The challenge takes the name.
- **Hide spots get an icon** (a locker door / barrel lid) and **unsearched searchable furniture is highlighted** (a soft outline) so the two can't be confused.
- **A bigger station** that **scrolls with the hiker centered** (the headlamp aims from the middle of the screen). Searchables spread out more. [9–14] rooms by tier.
- **After the third key, an arrow beside the hiker points to the exit.**
- **Scattered resources** to pick up even in the challenge; a hiker the bear catches **loses what they picked up**.
- **The bear jumpscare** when caught (section 7).

### 6.5 The old Abandoned Ranger Station → **Bountiful Ranger Station** (the opportunity)
- More resources, a chance of items, **rangers** on patrol: caught means kicked out, keeping what you found.
- **Ghosts:** a ghost kept in the headlamp too long takes time off the clock: [5 s] after [1.5 s] in the light at Tier I, down to [0.5 s] at Tier V.

### 6.6 Coastal Cliff
- **Run, then jump**, as in Mario & Sonic at the Olympics:
  1. Mash **Space** (or alternate **A/D** or **← →**, or tap) to fill the speed bar. It drains a little all the time ([slower at Tier I]).
  2. At the edge the game goes slow-motion and shows a key prompt. Press it in time: when you press sets the takeoff point, so it changes the distance too.
  3. Miss the prompt: you trip on a rock, the same as short (go back, lose Energy).
- Distance = speed × the takeoff's quality; the goal zone and over the edge are as before.

### 6.7 **Honey Beekout** (renamed from Beekout)
- **Each hiker has 3 chances.** Every bee that drops (brick bees too) costs 1 Energy and a chance; the game moves on at the third.
- **Swap bricks:** breaking one passes the dipper to the next hiker at once. The swapped-out hiker comes back later with the chances they had left.
- **Brick bees** are slower and fly off after a few hits.
- **Tougher bricks toward the back** (2, then 3 hits), darker as they get tougher.
- **A timer**, forgiving ([60 s]); each honey jar caught adds [5 s].
- **Tiers I–II:** a missed jar turns another brick into a honey brick.
- **Tier III+:** no regrowing. Leeway: [3] spare honey bricks at III, [1] at IV, none at V. Fail as soon as there aren't enough honey bricks left.
- Allergies still after the third loss.

### 6.8 Resource Memory
- **1 wrong guess allowed at Tier I, +1 a tier** (fewer resources at low tiers anyway).
- **Tier III+:** after the preview the cards shuffle (visible swaps).
- **Tier IV+:** in the dark with a flashlight (the station's light code).
- Fix: the rewards on the end screen run off the edge (wrap them, or a smaller chip size).

### 6.9 Snake Slots
- The most caps a line pays: [5] (not 15).
- Better art, and the **packing slot machine's sounds** (`packing.reels`, `packing.rows`) for the spins and wins.

### 6.10 Rocco's Shell Game = **Raccoon Shuffle, giving**
- Exactly Raccoon Shuffle's game (its tiers, cards and shuffle), but the cards are prizes (resources on the ladder, Appetite, Morale, Energy) that the hiker **wins** instead of loses. No double or nothing (that's Cairn Stacker's and Raccoon Cards' now).

### 6.11 Pinecone Plinko
- **The slots show their prizes:** resource sprites, "!" for an item.
- **Prizes move:** placed at random for each hiker, but **the rarest never in the middle 3**.
- **One drop per hiker.** A bounce sound on each knot.

### 6.12 Citro Tub (new game) and **Gone Fishin'** (the old Citro Tub)
- **Citro Tub:** a top view of bottles in an ice tub (as in Wyatt's original picture). Pick one: its label shows **0–3 Energy**; some give Morale or Appetite. Pure luck. 1 pick each; more for **2 caps** each, **at most 5 extra across the party**.
- **Gone Fishin':** the arcade hook game. Arrows move the hook, Space drops it. Resources float by left to right; chests with items lie on the bottom. The first thing hooked is reeled in with the old Citro Tub's tension bar, which now **waits [1 s]** before it starts to move.

### 6.13 Firefly Catch → an opportunity
- More fireflies; **the ring drifts toward the pointer** instead of jumping to it.
- **Plain fireflies give Energy; colored ones give resources; a rare golden one gives an item** and only stays a moment.
- It leaves the challenge lists.

---

## 7. The bear jumpscare

When the bear catches a hiker in Abandoned Ranger Station (6.4). Art and sounds are in this package; a preview is `mockups/jumpscare/preview.mp4`.

- **Art:**
  - `jumpscare-bear.png`: 320 × 240, white on transparent, 1-bit: **only the eyes, nose and roaring mouth** (Wyatt: no fur). Drawn from scratch with Wyatt's photo as the pose reference.
  - `jumpscare-claws.png`: 7 frames of 320 × 240 side by side: **four red pixel claw slashes** drawn in (2× pixels, dark red edges, a bright edge).
- **The moment** (about 2 s):
  1. The game freezes; the heartbeat stops; the screen dims [0.25 s].
  2. Black for [0.08 s].
  3. The bear lunges in: scale 0.55 → 1.12 → 1.0 over [0.26 s] (nearest-neighbor, so it stays pixelly), with a hard screen shake.
  4. At [0.54 s] the claws slash across ([0.03 s] apart, each in [0.1 s]), with another shake.
  5. It holds, breathing a little, to [1.5 s], then dissolves to black with a 4 × 4 ordered dither over [0.45 s].
  6. Back to the game: the hiker's caught.
- **Sounds:**
  - `jumpscare-bear`: Wyatt's sting and roar mixed into one hit, at the bear's lunge.
  - `jumpscare-slash`: a claw swish, at the slash.
  - Add both to the sound manifest as `mg.jumpscare` and `mg.jumpscareSlash` (bus `minigame`).
- **A setting:** Settings → Sound and screen: **Jump scares: On / Off** (default On). Off: the bear face shows still for [1 s] with no lunge, slash or sting (the roar only).
- **Reduced Motion:** no shake, no lunge; the slash still draws.
- No flashing (nothing goes full white).

---

## 8. The night event window: a trailcam

`mockups/night-event/` (a page and a picture) shows it.
- **Keep the window dark** and small, beside the right-hand panel, still draggable, and shrinkable with −.
- **The whole window looks like a trailcam screen:**
  - scanlines over everything (1 px light lines every 3 px) and a soft vignette;
  - **Edit Undo**, white, for every word (`public/assets/fonts/edit-undo.ttf`, already in the game);
  - the header: a red **● REC**, NIGHT EVENT, DAY 4, and the − button;
  - **the trailcam picture top-center**, inside camera corner marks, with a stamp bar along its bottom: CAM 02, the temperature, the moon, DAY 4, the time;
  - the creature's name big below it, a dashed rule;
  - each hiker hit: their portrait (grayscale, in a ring of their color), the line, and a red-outlined chip;
  - the safe hikers, gray, under a dashed line;
  - an outlined OK (white when hovered).
- **The stamp's numbers:** CAM 01–04 by the tile; the temperature by the biome and weather ([34°F] in snow, [88°F] in a heatwave); the moon by the night; a time between 11 PM and 4 AM (seeded).

---

## 9. The ten new games (built)

**Built** in patch 03, not yet on cards. All are in the testing tab and in `#debug-minigame?game=<id>&tier=<n>&demo=1`. Stills are in `mockups/minigames-dec5/`.

Each game's doc comment has its rules; the numbers are in `BALANCE.minigames.<id>`.

### 9.1 Cairn Stacker (`cairnStacker`), an opportunity
- A row of stones slides across, a cell at a time; press to drop it on the cairn. Stones that miss the row below fall off; miss completely and it topples.
- **Prizes at rows 4, 8 and 12** (small, medium, big on the ladder). At 4 and 8: **TAKE IT** or **KEEP STACKING** (double or nothing). The top may hold an item too, from Tier III ([25–50%]).
- Rows start [4] wide ([3] from Tier III) and each slides [6%] faster.
- **The card:** any biome, Mountain nodes, from Tier I.

### 9.2 Raccoon Cards (`raccoonCards`), an opportunity
- Rocco deals from 30 trail cards (1–10, three suits). Guess higher or lower. The pot climbs **small, medium, big, double** with each right guess; TAKE IT any time. Wrong: gone. A tie draws again below Tier III, loses from III.
- **The card:** any biome, any node, from Tier I.

### 9.3 Cocoa Counter (`cocoaCounter`), an opportunity
- Tapper: cold hikers and critters walk down 3 counters (4 from Tier III) toward the pot. ↑ ↓ to change counters, Space (or tap a counter) to slide a mug. Misses: a mug off the end, or someone reaching the pot cold. 3 misses or the clock ([35–40 s]) end the shift.
- **Winnings:** 4 served: Morale (small prize's Morale); 8: Energy (medium); 12: more Energy and Morale.
- The bot serves about 12 at Tier I; people will serve fewer.
- **The card:** the Alpine and the Glacier Fields (cold biomes), any node, from Tier I.

### 9.4 Campfire Sing-Along (`campfireSingAlong`), an opportunity
- Three lanes of notes fall to the line over the fire: ← ↓ → (A S D, or tap the lane). Perfect and Good windows ([0.07 s], [0.14 s]). Each hit plays the next note (`mg.note1`–`6`).
- **One verse each** ([32–40] beats, [96–128] bpm, eighths and two-lane chords higher up).
- **Morale:** [50%] +1, [70%] +2, [90%] +3 (a Good counts half). The party averaging [85%]: everyone Happy for a phase.
- **The card:** any biome, any node, from Tier I. Ties to Nathan ("The Singer") later.

### 9.5 Berry Patch (`berryPatch`), a challenge
- Pac-Man in a mirrored hedge maze with no dead ends. Bears ([1, 2, 2, 3, 4]) chase [8 s], wander home [4 s]. Honey in the corners sends them running ([7–4 s]); catch one then and it goes back to the den.
- **The party shares the patch:** eat [60–100%] of the berries. A caught hiker fails; the next starts at the bottom.
- The bot clears it at Tiers I and III, not at V (all berries, 4 bears).
- **The card:** nodes Forest and Wildlife, from Tier I. "If caught: lose {x} Appetite."

### 9.6 Ember Watch (`emberWatch`), a challenge
- Missile Command: embers fall on three tents. Click to throw water (it lands [0.25 s] later and splashes); keys move an aim. Split embers from Tier III, fast ones from IV.
- **Each hiker defends one wave** ([22 s], [10–22] embers). Pass losing at most [1] tent ([0] from Tier IV).
- **The card:** Lava Lands only, nodes Mountain and Forest, from Tier II. "If failed: gain {y} Burning."

### 9.7 Hailstorm (`hailstorm`), a challenge
- Asteroids: hail drifts and wraps; aim (pointer or ← →) and throw snowballs. Big hail splits into two middling, those into two small; small melts. Hearts [3, 3, 2, 2, 1].
- **Pass:** clear the hail or last the storm ([30–38 s]).
- **The card:** the Alpine and the Glacier Fields, node Mountain, from Tier I. "If failed: lose {x} Energy."

### 9.8 Corral (`corral`), a challenge
- Qix: walk the fence; step off to lay rope; meet the fence again to rope off the side without the elk. The elk touching the rope snaps it. From Tier III a fox runs the fence.
- **The party shares the meadow:** rope off [55–75%]. A snapped rope fails that hiker.
- The bot manages Tier I but not III (it ignores the fox): TODO(wyatt) after playing.
- On a phone, a d-pad.
- **The card:** node Wildlife, from Tier II. "If the rope snaps: lose {x} Energy."

### 9.9 Logjam (`logjam`), a challenge
- Rush Hour: drag logs along their length (or Tab and the arrows) to free the canoe out of the gap. Each hiker gets their own jam and clock ([60–100 s]).
- **The puzzle bank:** 10 per tier, from 3–5 moves (Tier I) to 15–29 (Tier V), made by `tools/logjam/gen.mjs`; each comes with its answer, which the bot plays and the tests check.
- After a fail, the answer plays out, as in Snagged Pack (spec 83, section 3).
- **The card:** node River, from Tier I. "If failed: lose {x} Energy."

### 9.10 Trail Gauntlet (`trailGauntlet`), a challenge
- WarioWare: [5–7] little games in a row, each [4–2.8 s] and quicker each time, after a big word: SWAT!, CATCH!, JUMP!, DUCK!, STOP ON N!, MASH!, PICK THE ODD ONE!, DODGE!. Lives [3, 3, 2, 2, 1].
- **The card:** any node, **from Tier III**. "If failed: lose {x} Energy."

### 9.11 Wiring them to cards (Claude Code)
- The four opportunities as minigame opportunities (47, 8.8: `resolveMinigameOpportunity` with `wins`), with the `resources` setting.
- The six challenges as minigame challenge cards in `minigameChallenges.ts`, with the nodes, biomes, From tiers and punishments above (words in `48-game-text.md`).
- `endInfo`: Berry Patch "patch", Corral "meadow", Ember Watch "camp".
- Prepare: none yet. TODO(wyatt).

---

## 10. The Gallery and its Minigames tab

The menu's **Gallery** button (now SOON) opens the Gallery, in the menu's new look (46: the parchment windows, the colored buttons, the pixel title font).

### 10.1 The Gallery
- Three tabs along the top: **MINIGAMES**, **PATCHES**, **ART**.
- **Patches:** the pass's patches (46, 3.7), earned ones sewn on, the rest as stitched outlines with how to earn them.
- **Art:** SOON for now. Later it holds the hiker art, challenge posters, rangers and more (Wyatt: "we'll work on the Gallery later").

### 10.2 The Minigames tab (like Mario Party's minigame screen)
- **A grid of stills**, each with the game's name underneath: [5] across, scrolling. A still is the game's preview (`PREVIEWS[id]`, the still the pop-up already uses), drawn when it scrolls into view.
- **Locked games** (not met yet) are a dark silhouette of the still with "???" (Wyatt: unlock as met).
  - A pass remembers the games it has met: `pass.record.metGames: string[]`, added to whenever a minigame is played on a hike (challenge or opportunity).
  - **Dev mode** (`?debug`) shows every game, unlocked.
- **Hover a still** (desktop): after [0.4 s] it plays a live demo in that tile (the game with `DemoContext` on, muted, its bot playing). One at a time; leaving goes back to the still.
- **Sort by type:** a row of chips above the grid: ALL, MOVEMENT, PUZZLE, MEMORY, SEARCH, REACTION, RHYTHM, LUCK, OPPORTUNITIES (`CATEGORIES`), with a count each.
- **Tier mode:** a segmented TIER I–V at the top; every game opened plays at that tier.
- **Picking a game** opens its page:
  - the still big, the name, the How to play, Controls;
  - **TIER** (I–V, starting at the tier mode's);
  - **the game's bars as sliders**, the same bars the pop-up shows and that Prepare changes (time, lives, zone and so on). Drag each between its lowest and highest at any tier. A bar whose id isn't one of the game's settings shows but doesn't move;
  - **PLAY** (with the testing tab's hikers, or the pass's favorite and three more);
  - a small **RESET** to the tier's values.
- **Not in dev mode:** only that. **In dev mode:** a "MORE SETTINGS" fold with every setting (as the testing tab has now).
- The current Minigame testing link on the menu (dev only) opens this tab.
- A prototype isn't in this package; build from this section and the menu's look.

---

## 11. Numbers

The new games' numbers are in the patch's `BALANCE.minigames` (`cairnStacker` … `trailGauntlet`). New numbers for Claude Code to add:

```ts
trails: {
  cost: { tier2: 2, tier3: 3, tier4: 4, openTree: 2, level: 1 },
  unlockLevel: { 2: 2, 3: 4, 4: 6 },
},
conditions: {
  energized: { color: '#E9B44C' },
},
ui: {
  jumpscare: {
    dimSec: 0.25, blackSec: 0.08, lungeSec: 0.26, lungeFrom: 0.55, overshoot: 1.12,
    slashAtSec: 0.54, slashGapSec: 0.03, slashSec: 0.1, holdUntilSec: 1.5, dissolveSec: 0.45,
    shakePx: 7,
  },
  gallery: { columns: 5, hoverSec: 0.4 },
},
minigames: {
  // section 6
  lineOff: { speedFood: { boost: 1.5, sec: 0.5 } },
  beekout: { chances: 3, clockSec: 60, jarSec: 5, leeway: { 3: 3, 4: 1, 5: 0 } },
  snakeSlots: { lotOfCaps: 5 },
  citroTub: { extraCost: 2, extraMax: 5 },
  bountifulStation: { ghostSec: { 1: 1.5, 2: 1.2, 3: 1, 4: 0.75, 5: 0.5 }, ghostCost: 5 },
},
```

---

## 12. Tests

- **Classes** (built): the migrations; every class has a name, color, area and glyph; Group by Class.
- **Two-path hikers and Tier 4:** a two-path hiker's card and trails; a Tier 4 step costs [4] and needs level [6]; Double Trouble needs both Tier IIIs.
- **Energized:** stacks pay for Energy costs first, one per Energy; no shift; the bar shows them; the migration.
- **Each new hiker's path:** a test per step, as `hikers12g.test.ts` does.
- **The phone apps:** each effect; the Weather App's rename and recipe.
- **The game changes (section 6):** each game's own tests for what changed.
- **The new games** (built): 47 tests in the patch (each game's rules, its bot at Tier I, and every Logjam puzzle solved by its answer).
- **The Gallery:** locked and unlocked, `metGames` filling, sorting, tier mode, the sliders changing settings, dev mode.
- **The jumpscare:** the setting off; Reduced Motion.

## 13. Ask Wyatt (and the `TODO(wyatt)`s)

- Every number in [brackets].
- **Tier 4's level:** [6] (Tier III already needs 4)?
- **Soccer Mom's** first step and third step say the same; should Tier I's levels be Energy costs?
- **Academic's color** ([#8E5BB5]) and the new icons.
- **The new games' cards:** nodes, biomes, From tiers and punishments (section 9).
- **Corral's fox** might be too hard from Tier III; play it.
- **The phone apps' art.**

## 14. Not in this update

- The Gallery's Art section (Wyatt: later).
- The other variants' paths (Follower Finn, Ellie the Devourer, Prepared Wink, Graduate Mom, Showqueen Gdog, Wywee, the holiday four).
- Hikers still without paths: Pepper, Goldie, Muffin, Leah, Mitchell, Nathan, Mindy.
- The text audit and the balance helper.
