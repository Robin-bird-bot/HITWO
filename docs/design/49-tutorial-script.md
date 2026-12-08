# Hike in the Woods: the tutorial script

Made from the lessons in `src/content/tutorial/` by `npm run tutorial:script`.
Don’t edit this file: change a lesson file and run the script again. Numbers
are filled from `balance.ts`. Highlights are `data-tut` ids on the screen
(`next-tiles:<hiker>` and `line:<hiker>` are worked out from where the hiker
stands). Each subsection starts fresh from its setup (`src/tutorial/setups.ts`).

Full Tutorial plays every lesson in order and ends on the end box, with
START A HIKE and BACK TO MENU.

## Lesson 1. Getting Started

Passes, slots, picking your party and packing. (id `getting-started`)

### 1.1 Trail passes and slots

Screen: menu. Setup: `menu`.

1. This is your trail pass. Each player has their own. It keeps your hikes and everything you unlock. Click it to switch passes.
   - Highlights: `pass-chip` (arrow)
   - Waits for: NEXT
2. CONTINUE picks up your last hike. It shows once you have a hike going.
   - Highlights: `menu-continue` (arrow)
   - Waits for: NEXT
3. SINGLEPLAYER starts a new hike: pick Standard, then a trail slot.
   - Highlights: `menu-single` (arrow)
   - Waits for: NEXT
4. Your pass has 3 trail slots. Each holds one hike. Pick a slot to continue its hike, or to start a new one there.
   - Highlights: `slots`
   - Waits for: NEXT
   - Also: Pick a Trail Slot shows

### 1.2 The hiker list

Screen: select. Setup: `select`.

**Step 1**

1. Every hiker is here. 10 are open from the start.
   - Highlights: `hiker-list`
   - Waits for: NEXT
2. ORDER sorts the list. GROUP BY puts the hikers in rows: by class, morale type, species, difficulty or family. SHOW LOCKED shows or hides the hikers you can’t pick yet.
   - Highlights: `list-bar` (arrow)
   - Waits for: NEXT
3. Each circle is a row. Click one to jump to it. × hides a row, and + brings it back.
   - Highlights: `category-strip` (arrow)
   - Waits for: NEXT

**Step 2**

1. Click a card to lift it. Then click its left or right side to turn it over.
   - Highlights: `hiker-list`, `lifted-card`
   - Waits for: on screen: `flipCard`
2. The back shows the hiker’s paths. PATHS on a card opens their Skill Trails, to look through.
   - Highlights: `lifted-card`
   - Waits for: NEXT

### 1.3 Picking your party

Screen: select. Setup: `select`.

1. Drag a card onto one of the four spots, or double-click it. Put a hiker in a spot.
   - Highlights: `hiker-list`, `party-spots`, `lifted-card`
   - Waits for: on screen: `placeHiker`
2. A hike takes up to 4 hikers. × on a spot takes that hiker out.
   - Highlights: `party-spots`
   - Waits for: NEXT
3. The tabs on a hiker’s card pick the path they start on. Click a tab to change it.
   - Highlights: `party-spots`
   - Waits for: NEXT
4. RANDOM fills the empty spots.
   - Highlights: `random-button` (arrow)
   - Waits for: NEXT

### 1.4 The Team Builder

Screen: select. Setup: `select`.

1. The Team Builder picks a party by class. Click TEAM BUILDER.
   - Highlights: `team-button` (arrow)
   - Waits for: on screen: `teamOpen`
2. YOUR TEAM at the top is a class for each spot. Under it are PRE-MADE and CUSTOM lineups. Click a lineup to copy it into YOUR TEAM.
   - Highlights: `team-builder`
   - Waits for: NEXT
3. Drag a class from the bottom onto a spot to change a lineup. Drag it off to empty the spot. Your CUSTOM lineups are kept.
   - Highlights: `team-classes`
   - Waits for: NEXT
4. Press PICK MY TEAM. Open hikers who fit the classes fill your party.
   - Highlights: `team-builder`
   - Waits for: on screen: `pickTeam`
5. Your party is in the spots. Each hiker starts on the path of their spot’s class.
   - Highlights: `party-spots`
   - Waits for: NEXT

### 1.5 Locked hikers and keys

Screen: select. Setup: `select`.

1. A dark card with a padlock is a Locked hiker: a key opens them on this pass. A WIP hiker isn’t finished yet and can’t be picked.
   - Highlights: `hiker-list`
   - Waits for: NEXT
2. Press KEYS, click a Locked hiker, then press UNLOCK. Keys are free here; on your pass they come from the Trading Post.
   - Highlights: `keys-button`, `hiker-list`, `unlock-ask` (arrow)
   - Waits for: on screen: `unlock`
3. That hiker can join your party now. Hikers unlocked in the tutorial aren’t kept.
   - Highlights: `hiker-list`
   - Waits for: NEXT

### 1.6 Packing

Screen: pack. Setup: `pack`.

1. Before the hike, the party packs with this scanner. It finds your starting items, then each hiker’s resources.
   - Highlights: `pack-machine`
   - Waits for: NEXT
2. Press SCAN to scan. Then drag something from a screen onto a hiker, or click it and then the hiker.
   - Highlights: `pack-machine`, `pack-party`
   - Waits for: on screen: `pack`
3. With 4 hikers, the party takes 6 items, with 3 rescans. Then each hiker takes 2 resource bundles, with 2 rescans of their own.
   - Highlights: `pack-party`
   - Waits for: NEXT
4. When everyone has packed, START THE HIKE begins it.
   - Waits for: NEXT

## Lesson 2. Goals

How to reach the summit, and how your hike is scored. (id `goals`)

### 2.1 The summit

Screen: game. Setup: `start`.

1. This is the trail map. Your hikers start at the trailhead and hike to the checkpoint at the end of the trail.
   - Highlights: `map`
   - Waits for: NEXT
2. A hike crosses 3 biomes. Each one ends at a checkpoint with a Ranger Station. The last checkpoint is the summit: reach it to finish the hike.
   - Waits for: NEXT

### 2.2 Days and phases

Screen: game. Setup: `start`.

1. Each day has three phases: Morning, Afternoon and Night. This shows the day and the phase.
   - Highlights: `day-pill` (arrow)
   - Waits for: NEXT
2. Each hiker takes one action each phase. When everyone has acted, the phase ends and the next one starts.
   - Highlights: `party-frames`
   - Waits for: NEXT

### 2.3 The score

Screen: game. Setup: `start`.

1. At the end, the hike is scored in seven rows: Challenges passed, Caps collected, Items crafted, Party level, Days on the trail, Injuries sustained and Hikers abandoned.
   - Waits for: NEXT
2. Each row gets a grade, and so does the hike. If every row gets a P, the hike gets a P (a P+ if one row got a P+). Otherwise it gets A+ down to F.
   - Waits for: NEXT
3. What helps: passing challenges, collecting caps, crafting and leveling up. What hurts: many days on the trail, injuries, and hikers abandoned.
   - Waits for: NEXT

### 2.4 When a hike ends early

Screen: game. Setup: `start`.

1. If every hiker is abandoned, the hike ends early. A hike that ends early is graded F, from F− to F++.
   - Highlights: `party-frames`
   - Waits for: NEXT

## Lesson 3. The Screen

What each part of the screen is for. (id `screen`)

### 3.1 The top bar

Screen: game. Setup: `start`.

1. The day, the phase and the weather. Click the weather to see what it does.
   - Highlights: `day-pill` (arrow)
   - Waits for: NEXT
2. The Abundance bar shows how much there is to find. Beside it are the party’s caps, the money you spend at Ranger Stations.
   - Highlights: `caps-pill` (arrow)
   - Waits for: NEXT
3. The party’s level. Click it to open the Skill Trails.
   - Highlights: `party-level` (arrow)
   - Waits for: NEXT

### 3.2 The party frames

Screen: game. Setup: `start`.

1. A frame for each hiker: their Energy, Appetite and Morale bars, and their conditions. Click a frame to pick that hiker.
   - Highlights: `party-frames`
   - Waits for: NEXT

### 3.3 The trail map

Screen: game. Setup: `start`.

1. The trail map. Tiles are joined by lines, and hikers move along the lines. Some tiles are special spaces.
   - Highlights: `map`
   - Waits for: NEXT
2. The map’s tools. The legend shows what each mark on the map means.
   - Highlights: `map-tools` (arrow)
   - Waits for: NEXT

### 3.4 The turn panel

Screen: game. Setup: `start`.

1. The turn panel shows the picked hiker: their tile, abilities, what they wear, their bag and their resources.
   - Highlights: `panel-turn`
   - Waits for: NEXT

### 3.5 The action wheel

Screen: game. Setup: `start`.

1. The action wheel opens around the picked hiker’s token. Each button is an action, and the number on it is what it costs.
   - Highlights: `action-wheel`
   - Waits for: NEXT

### 3.6 The log and the Infoboard

Screen: game. Setup: `start`.

1. The trail log lists everything that happens. Click its + to open it.
   - Highlights: `panel-log` (arrow)
   - Waits for: NEXT
2. On the trailhead, READ THE INFOBOARD shows this biome’s challenges.
   - Highlights: `encounter-infoboard`, `infoboard-button` (arrow)
   - Waits for: NEXT

### 3.7 The menu and the gold button

Screen: game. Setup: `acted`.

1. The menu button opens the settings, and lets you leave the hike.
   - Highlights: `menu-button` (arrow)
   - Waits for: NEXT
2. When everyone has acted, this gold button shows. Press it to end the phase.
   - Highlights: `next-step` (arrow)
   - Waits for: NEXT

## Lesson 4. Movement

Moving your hikers, alone or together. (id `movement`)

### 4.1 Picking a hiker

Screen: game. Setup: `quiet`.

1. Click Wyatt’s token on the map, or Wyatt’s frame on the left, to pick Wyatt.
   - Highlights: `token-wyatt`, `frame-wyatt` (arrow)
   - Waits for: on screen: `selectHiker` (wyatt)

### 4.2 Three ways to move

Screen: game. Setup: `quiet`.

1. One way: drag Wyatt’s token onto a tile next to it, then press Move.
   - Highlights: `token-wyatt`, `next-tiles:wyatt`, `move-pop` (arrow)
   - Waits for: the game action `move` (wyatt)
2. Another way: click Wyatt’s token, click a tile next to it, then press Move in the pop-up.
   - Highlights: `token-wyatt`, `next-tiles:wyatt`, `move-pop` (arrow)
   - Waits for: the game action `move` (wyatt)
   - Also: every hiker has their action again first
3. The last way: click Wyatt’s token to open the action wheel, press Move, then click a tile.
   - Highlights: `token-wyatt`, `action-wheel`, `next-tiles:wyatt` (arrow)
   - Waits for: the game action `move` (wyatt)
   - Also: every hiker has their action again first

### 4.3 What moving costs

Screen: game. Setup: `quiet`.

1. Moving along a line costs Appetite: 1 on most lines, 0 on a paved one.
   - Highlights: `line:wyatt` (arrow)
   - Waits for: NEXT
2. Some lines cost more. Steep: 1 Energy. Muddy: 1 more Appetite. Rough: 1 Morale. At Night, each move costs 1 more Appetite.
   - Highlights: `line:wyatt`
   - Waits for: NEXT
3. This is Wyatt’s Appetite. A move is blocked when the hiker has already acted, or can’t pay a rough line’s Morale. The move pop-up says why.
   - Highlights: `appetite-wyatt` (arrow)
   - Waits for: NEXT

### 4.4 Move All

Screen: game. Setup: `quiet`.

1. Move All takes everyone on the tile along with the picked hiker. The mover pays their own move, plus 1 Appetite for each hiker brought along. Each hiker pays a line’s extra cost themselves.
   - Highlights: `wheel-moveAll` (arrow)
   - Waits for: NEXT
2. Press Move all on Mom’s wheel, click a tile, check who comes along, then press Go.
   - Highlights: `action-wheel`, `next-tiles:mom`, `move-pop`
   - Waits for: the game action `moveAll`

### 4.5 Ending the phase

Screen: game. Setup: `acted`.

1. Everyone has acted, so the gold button shows. Press it to end the phase. End phase in the turn panel does the same.
   - Highlights: `next-step`, `end-phase` (arrow)
   - Waits for: the game action `endPhase`
2. It’s Afternoon now, and everyone can act again.
   - Highlights: `day-pill` (arrow)
   - Waits for: NEXT

## Lesson 5. Actions

Scavenging, crafting, eating, items and rest. (id `actions`)

### 5.1 Work costs Energy

Screen: game. Setup: `quiet`.

1. This is Mom’s action wheel. The badge on each button shows what it costs. Work costs Energy: Scavenge 1, Craft 1, Tend 1. Moving costs Appetite.
   - Highlights: `action-wheel` (arrow)
   - Waits for: NEXT
2. A hatched, faded button can’t be used right now. The trailhead has no resource nodes, so Scavenge and Tend are hatched here. Point at any button to see what it does, or why it’s blocked.
   - Highlights: `wheel-scavenge`, `wheel-tend` (arrow)
   - Waits for: NEXT

### 5.2 Scavenging

Screen: game. Setup: `work`.

1. Scavenging deals 3 cards from this tile’s nodes, face down. Flip them, then keep one. It uses the hiker’s action. Some traits let a hiker reroll a card.
   - Highlights: `wheel-scavenge` (arrow)
   - Waits for: NEXT
2. Press Scavenge on Mom’s wheel. Flip the cards, click one to pick it, then press Take.
   - Highlights: `wheel-scavenge`, `scavenge-window` (arrow)
   - Waits for: the game action `scavengeTake`
3. Taking a card lowered the biome’s Abundance. The lower it gets, the more cards come up Empty. It rises 1 each night.
   - Highlights: `abundance` (arrow)
   - Waits for: NEXT

### 5.3 Tending

Screen: game. Setup: `tend`.

1. This is the biome’s Abundance, up to 20. Tending raises it by 2. It costs 1 Energy, uses the action, and only works by day on a tile with resource nodes.
   - Highlights: `abundance` (arrow)
   - Waits for: NEXT
2. Press Tend on Mom’s wheel, then Tend.
   - Highlights: `wheel-tend`, `confirm` (arrow)
   - Waits for: the game action `tend` (mom)

### 5.4 Crafting

Screen: game. Setup: `craft`.

1. Crafting turns resources into an item. Pay a recipe, and 9 cards are dealt face down. Flip 3 of them, then keep one. It costs 1 Energy and uses the action.
   - Highlights: `wheel-craft` (arrow)
   - Waits for: NEXT
2. Press Craft on Mom’s wheel. Click a recipe in the book to fill the bench, press CRAFT, flip cards, then keep one.
   - Highlights: `wheel-craft`, `craft-go`, `craft-window` (arrow)
   - Waits for: the game action `craftTake`
3. Each item has a Quality from 1 to 5: the higher, the better its numbers. A blueprint makes one exact item every time. Ranger stations sell blueprints, and a hiker can teach one to another on the same tile.
   - Highlights: `craft-window`
   - Waits for: NEXT

### 5.5 Eating and drinking

Screen: game. Setup: `food`.

1. Food restores Appetite, and drinks restore Energy. Eating or drinking doesn’t use the action. Each food has a few bites, and each click eats one.
   - Highlights: `bag` (arrow)
   - Waits for: NEXT
2. Mom is hungry. Click the Trail Mix in Mom’s bag to eat a bite.
   - Highlights: `bag` (arrow)
   - Waits for: the game action `eat` (mom)
3. Mom’s Appetite went up. The Coffee gives Energy the same way. Dragging a food onto the hiker’s own frame eats it too.
   - Highlights: `appetite-mom` (arrow)
   - Waits for: NEXT

### 5.6 Items

Screen: game. Setup: `items`.

1. Each hiker has 4 bag slots and 3 equipped slots: Body, Feet and Gear. Click clothes in the bag to put them on. Clothes wear down as they work.
   - Highlights: `bag`, `equipped` (arrow)
   - Waits for: NEXT
2. Tools have uses. The lights on a tool’s card count what’s left. Click a tool to use it.
   - Highlights: `bag`
   - Waits for: NEXT
3. Give an item: drag it from Mom’s bag onto another hiker’s frame. Hikers can only give to someone on the same tile.
   - Highlights: `bag`, `party-frames` (arrow)
   - Waits for: the game action `give`
4. To drop an item for good, drag it onto the map and press DROP. Drag a resource onto the map to return it to nature for 1 Abundance. Each hiker carries up to 10 resources.
   - Highlights: `resources` (arrow)
   - Waits for: NEXT

### 5.7 Rest

Screen: game. Setup: `camp`.

1. At Night, Sleep is at the top of the wheel. Sleeping without a shelter gives 0 Energy. In a shelter, it gives the shelter’s Energy.
   - Highlights: `wheel-sleep` (arrow)
   - Waits for: NEXT
2. This is Mom’s tent. Click a shelter in the bag to set it up on the hiker’s tile. Everyone on that tile sleeps in it, safe from the night event.
   - Highlights: `shelter` (arrow)
   - Waits for: NEXT
3. Keep Watch: the hiker stays up, and everyone on the tile is safe from the night event. A night without sleep costs 2 Energy. Sit by the fire: with 2 or more there, each gains 1 Morale.
   - Highlights: `wheel-watch`, `wheel-fire`
   - Waits for: NEXT
4. Press Sleep on Mom’s wheel, then Sleep. SLEEP ALL puts everyone who hasn’t acted to sleep at once.
   - Highlights: `wheel-sleep`, `confirm`, `sleep-all` (arrow)
   - Waits for: the game action `sleep` or `sleepAll`

## Lesson 6. Bars and Conditions

Energy, Appetite, Morale, injuries and conditions. (id `bars`)

### 6.1 Energy, Appetite, Morale

Screen: game. Setup: `bars`.

1. Each hiker has three bars, up to 10: Energy, Appetite and Morale. Work costs Energy, moving costs Appetite, and Morale goes up and down with the hike. Higher Morale makes a hiker luckier.
   - Highlights: `energy-mom`, `appetite-mom`, `morale-mom` (arrow)
   - Waits for: NEXT
2. Low bars hold a hiker back. Energy 6 or less: Fatigued. 3 or less: Exhausted, and they can only sleep. Appetite 5 or less: Hungry. 2 or less: Famished, and they can’t move or scavenge.
   - Highlights: `frame-mom` (arrow)
   - Waits for: NEXT
3. When Energy or Appetite runs out, the hiker gains an injury. Morale can run out without one.
   - Highlights: `frame-mom`
   - Waits for: NEXT

### 6.2 Injuries and Health

Screen: game. Setup: `bars`.

1. The diamonds by Wyatt’s name are injuries. Each new injury raises any bar below 5 back up to it. At 3 injuries, a hiker passes out.
   - Highlights: `frame-wyatt` (arrow)
   - Waits for: NEXT
2. A passed-out hiker can’t act. Another hiker can carry them, or stay on their tile. Left alone for 2 nights, they leave the hike.
   - Highlights: `frame-wyatt`
   - Waits for: NEXT
3. Wyatt is Bleeding. When it runs out, Wyatt gains an injury, unless it’s cured first. Bandages cure Bleeding.
   - Highlights: `frame-wyatt`
   - Waits for: NEXT
4. Injuries don’t heal on their own. Bandages and a Medkit each remove one.
   - Highlights: `frame-wyatt`
   - Waits for: NEXT

### 6.3 Good conditions

Screen: game. Setup: `bars`.

1. Conditions show as a dot on the portrait, with how many. Open a frame with ▾ to see each condition and how long it lasts.
   - Highlights: `frame-finn` (arrow)
   - Waits for: NEXT
2. Finn is Energized: the gold stacks on the Energy bar. Each stack pays for one point of an Energy cost before Finn’s own Energy does.
   - Highlights: `energy-finn` (arrow)
   - Waits for: NEXT
3. Motivated: the next action is free. Lucky: +1 Luck when scavenging and crafting. Happy: every Morale gain is 1 larger. Inspired: every XP gain is doubled.
   - Highlights: `frame-finn`
   - Waits for: NEXT

### 6.4 Bad conditions

Screen: game. Setup: `bars`.

1. Bad conditions take something away for a while. Wet: −1 Morale each day without clothes or a shelter. Sluggish: moving costs more. Each lasts some phases or days, shown on its chip.
   - Highlights: `frame-ellie` (arrow)
   - Waits for: NEXT
2. Burning and Shivering stack up instead, and last until their weather ends. Each Burning stack lowers the most Energy a hiker can have. At 5 stacks, the hiker gains an injury and it starts over.
   - Highlights: `energy-ellie` (arrow)
   - Waits for: NEXT
3. Shivering at 3 makes a hiker Frozen: they can’t move. At 5, an injury. A Bandaid removes one bad condition, and Ointment removes them all.
   - Highlights: `frame-ellie`
   - Waits for: NEXT

## Lesson 7. Challenges and Opportunities

Cards, tiers, minigames and rewards. (id `challenges`)

### 7.1 Card spaces

Screen: game. Setup: `cards`.

1. Most tiles hold a card, face down. Landing on one turns it over: a challenge to pass, or an opportunity.
   - Highlights: `next-tiles:mom`
   - Waits for: NEXT
2. Special spaces show an icon. A Choice space deals two challenges, and the party picks one. The legend in the map tools lists every kind.
   - Highlights: `map-tools` (arrow)
   - Waits for: NEXT
3. Move Mom onto a tile next to the trailhead.
   - Highlights: `token-mom`, `action-wheel`, `next-tiles:mom`, `move-pop` (arrow)
   - Waits for: the game action `move` (mom)
4. The card turns over. Its tier, I to V, says how hard it is, and tiers go up as the hike goes on.
   - Highlights: `card-reveal`, `challenge-popup`
   - Waits for: NEXT
   - Also: every click goes to the screen

### 7.2 The challenge pop-up

Screen: game. Setup: `challenge`.

1. Click the card to open the challenge.
   - Highlights: `card-reveal`
   - Waits for: on screen: `cardOpen`
   - Also: every click goes to the screen
2. The banner says who’s in it: everyone on the tile. HOW TO PLAY says what to do. IF YOU FAIL shows what each hiker loses if they don’t pass.
   - Highlights: `popup-who`, `popup-how`, `popup-fail`
   - Waits for: NEXT
3. PREPARE cards make the game easier. Click an empty slot, pick what to pay with, then who gets it. Nothing is spent until START.
   - Highlights: `prepare`, `challenge-popup` (arrow)
   - Waits for: on screen: `prepare`
4. Some challenges also have SKIP IT. Fill it, and the party gets past without playing.
   - Highlights: `challenge-popup`
   - Waits for: NEXT

### 7.3 Playing the game

Screen: game. Setup: `challenge`.

1. Open the card and press START. With more than one hiker, Line up comes first: drag the cards to set the order. The game plays on the TrailMate, one hiker’s turn at a time.
   - Highlights: `card-reveal`, `challenge-popup`
   - Waits for: the game action `resolveMinigameChallenge`
   - Also: every click goes to the screen
2. Each hiker who passes gains 2 XP for each tier. Each hiker who fails pays what IF YOU FAIL said.
   - Waits for: NEXT

### 7.4 Challenge and extreme spaces

Screen: game. Setup: `crates`.

1. A challenge space is a tier harder. An extreme space is 2 or more tiers harder. Pass one, and the party opens reward crates.
   - Highlights: `crates`
   - Waits for: NEXT
2. There are 3 crates, plus 1 for each other hiker who passed, and 1 more on an extreme space. Each hiker picks one in turn: click a crate.
   - Highlights: `crates`
   - Waits for: the game action `pickCrate`
   - Also: every click goes to the screen
3. Once everyone has picked, press CONTINUE to open them.
   - Highlights: `crates`
   - Waits for: NEXT
   - Also: every click goes to the screen

### 7.5 Opportunities

Screen: game. Setup: `opportunity`.

1. An opportunity is a game for prizes. Nobody fails it: each hiker keeps what they win, and can use each opportunity once. Click the card to open it.
   - Highlights: `card-reveal`
   - Waits for: on screen: `cardOpen`
   - Also: every click goes to the screen
2. Press START to play Hiker Dice. At Line up, a hiker can SIT OUT and skip it. Some opportunities are just a button: press it for each hiker, then DONE.
   - Highlights: `challenge-popup`
   - Waits for: the game action `resolveMinigameOpportunity` or `closeOpportunity`
   - Also: every click goes to the screen

## Lesson 8. Night and Weather

Night events, keeping watch and the weather. (id `night`)

### 8.1 Night

Screen: game. Setup: `night`.

1. Night is the last phase of each day. Hikers can still work and move, but moving costs 1 more Appetite, scavenging 1 more Energy, and a hiker who doesn’t sleep loses 2 Energy.
   - Highlights: `day-pill` (arrow)
   - Waits for: NEXT
2. When the night ends, a night event can come to camp. Hikers are safe on a tile with a shelter, or where someone keeps watch. Tonight, nobody is.
   - Highlights: `party-frames`
   - Waits for: NEXT
3. Everyone is asleep. Press End phase. The night recap plays; press CONTINUE when it’s done.
   - Highlights: `next-step`, `end-phase`, `night-camp` (arrow)
   - Waits for: the game action `endPhase`
4. The trailcam shows what came in the night and who it hit. Press OK to close it.
   - Highlights: `night-window` (arrow)
   - Waits for: NEXT
   - Also: every click goes to the screen

### 8.2 Weather

Screen: game. Setup: `weather`.

1. Today’s weather is here. Clicking it shows the forecast for the next 3 days.
   - Highlights: `weather` (arrow)
   - Waits for: NEXT
2. Each weather lasts 1 to 3 days and changes at the start of a day. Rain brings more River resources, Wind more Forest, Snow more Mountain, and a Heatwave more Wildlife. Clear changes nothing.
   - Highlights: `weather`
   - Waits for: NEXT
3. Some items change the weather. The Weather App in Mom’s bag changes it to any kind you choose.
   - Highlights: `bag` (arrow)
   - Waits for: NEXT

## Lesson 9. Traits and Leveling Up

XP, levels, Skill Trails and abilities. (id `leveling`)

### 9.1 XP and the party level

Screen: game. Setup: `xp`.

1. Every hiker’s XP fills one bar for the whole party. Its level is here.
   - Highlights: `party-level` (arrow)
   - Waits for: NEXT
2. XP comes from checking in at a checkpoint (10 each), passing a challenge, crafting, a lucky scavenge and the fire. Crafting, scavenging and the fire count only on a hiker’s first day on a row of the map.
   - Waits for: NEXT
3. The first level needs 20 XP, and each level after needs more. Each new level gives a roll for points to spend on Skill Trails.
   - Highlights: `party-level`
   - Waits for: NEXT

### 9.2 Leveling up

Screen: game. Setup: `levelUp`.

1. Everyone is asleep, and the party has reached a new level. Press End phase. The night recap fills the bar, then the reel spins: press STOP.
   - Highlights: `next-step`, `end-phase`, `night-camp` (arrow)
   - Waits for: the game action `rollLevel`
   - Also: every click goes to the screen
2. The reel lands on points, or on Bonus XP or a free trinket and another spin. Press CONTINUE when it’s done.
   - Highlights: `night-camp`
   - Waits for: NEXT
   - Also: every click goes to the screen

### 9.3 Skill Trails

Screen: game. Setup: `trails`.

1. Each hiker has Skill Trails: paths, each of a class. A path’s steps go up in tiers, and each step is a new trait or a better one. Every hiker starts with one step learned.
   - Highlights: `party-level`
   - Waits for: NEXT
2. Steps cost points: Tier II 2, Tier III 3, Tier IV 4, and another path’s first step 2. Tier II needs party level 2, III level 4, IV level 6. Learn at night or at a ranger station.
   - Waits for: NEXT
3. Press PARTY LV, pick a hiker, then click a step that’s ready and learn it.
   - Highlights: `party-level`, `hiker-picker`, `skill-trails` (arrow)
   - Waits for: the game action `learnStep`
   - Also: every click goes to the screen

### 9.4 Traits and abilities

Screen: game. Setup: `abilities`.

1. Traits are what a hiker is good at, and most just work. Some are switches, like Finn’s Leash Puller, turned on or off any time on Finn’s turn.
   - Highlights: `frame-finn` (arrow)
   - Waits for: NEXT
2. Click Finn’s frame, then click Leash Puller at the top of FINN’S TURN to switch it.
   - Highlights: `frame-finn`, `token-finn`, `trait-buttons` (arrow)
   - Waits for: the game action `toggleTrait` (finn)
3. An ability is a trait a hiker uses. Ellie’s Singer: once a day, for 2 Energy, everyone on Ellie’s tile gains 1 Morale.
   - Highlights: `frame-ellie` (arrow)
   - Waits for: NEXT
4. Click Ellie’s frame, press Abilities on the wheel, then use Singer.
   - Highlights: `frame-ellie`, `token-ellie`, `action-wheel`, `wheel-abilities`, `abilities`, `trait-buttons` (arrow)
   - Waits for: the game action `useAbility` (ellie)

## Lesson 10. Ranger Stations

Caps, and what to buy. (id `stations`)

### 10.1 Caps

Screen: game. Setup: `caps`.

1. Caps are the party’s money, shared by everyone. The party’s caps are here.
   - Highlights: `caps-pill` (arrow)
   - Waits for: NEXT
2. Earn caps from Acorn caps cards when scavenging, likelier on a tile with a Cap node, from opportunities, and by selling at a ranger station. Every cap earned also counts toward the score.
   - Waits for: NEXT
3. Spend caps at ranger stations, and with Merchants met on the trail.
   - Highlights: `caps-pill`
   - Waits for: NEXT

### 10.2 The station

Screen: game. Setup: `station`.

1. When every hiker reaches the checkpoint, they check in and the ranger station opens. Each hiker gains 10 XP for checking in.
   - Waits for: NEXT
2. The shelf sells items, resource bundles and blueprints. To sell, drag something from a pack onto the sell box. Resource prices change each visit.
   - Highlights: `counter` (arrow)
   - Waits for: NEXT
3. Buy something: click a good on the shelf, then confirm. The caps come out of the party’s purse.
   - Highlights: `counter` (arrow)
   - Waits for: the game action `buy`
   - Also: every click goes to the screen
4. On the trail, a Traveling Trader swaps their item for one of yours. When the party is done here, Rest & Go gives a free night’s rest, then the next biome.
   - Waits for: NEXT
   - Also: every click goes to the screen
