# 78: The Booklet's text (Dec 21)

Replaced by 81-booklet-text.md (Dec 21).

Every word in the tutorial booklet, page by page, in reading order. Spec 78 says how it's built. This file is the source for `src/content/booklet/pages.ts`: copy it over word for word.

## How to read this file

- `{token}` is a number filled in from the game's own settings (`src/ui/booklet/numbers.ts`). The value it shows today is in the token table at the end. When a setting changes, the booklet changes with it.
- `[[page-id|words]]` is a link to another page. It shows `words` in the color of the section it goes to.
- `**words**` is bold. A line that starts with `- ` is a bullet, and one that starts with `1. ` is a numbered step.
- `####` starts a small heading inside a page.
- Under each page's title:
  - **Part** is the small tab beside the section tab. The contents page lists the parts.
  - **Art** names the cut-outs from `public/assets/booklet/`.
  - **Demo** names the live piece from spec 78, section 6.
- On page 30, the list under "(Live list. Today it says:)" comes from the game itself. The game shows its own list there, so it never goes stale. It's here only so you can read it.
- `> SECRET:` marks the hidden line on the Settings page (spec 78, section 7).
- `Demo lines:` at the end of a page holds words its demo shows (the class lines). They aren't printed on the page itself.

---

## Page 1 · `contents` · Contents

- **Section:** none (the cover). **Art:** wordmark, signpost (on its board: `A game made for Mom`). Behind them: the sunburst.
- **Demo:** none. The four section tabs are buttons.

Kicker: `YOUR WILDERNESS GUIDE`

Welcome to a hike in the woods! This booklet is your guide to the trail. Read it front to back, or tap a tab to jump to what you need.

Turn the page with the arrows. **CONTENTS** brings you back here from any page.

(Then the four tabs, each listing its parts and their page numbers. The game makes the list from the pages, so it's not written here.)

---

# GAMEPLAY

## Page 2 · `how-to-play` · How to Play

- **Part:** How to Play & Movement. **Art:** bear (bottom right).
- **Demo:** none.

#### The hike
You lead a party of up to {party.size} hikers from the trailhead to the summit. The trail crosses a few biomes, and each one ends at a checkpoint with a [[stations|Ranger Station]].

#### A day on the trail
Each day has three phases: **Morning**, **Afternoon** and **Night**. In each phase, every hiker takes **one action**: move, scavenge, craft, rest and more.

When everyone has acted, the gold button shows. Press it to end the phase.

#### Three bars
Every hiker has three bars, each up to {stats.max}:
- **Energy** pays for work.
- **Appetite** pays for moving.
- **Morale** rises and falls with the hike. The higher it is, the luckier the hiker.

Keep them up. Low bars slow a hiker down, and empty ones hurt. See [[bars|Bars and Injuries]].

---

## Page 3 · `bars` · Bars and Injuries

- **Part:** How to Play & Movement. **Art:** water-bottle.
- **Demo:** `bars`: a hiker's frame and three buttons.

#### Low bars
- Energy {thresholds.fatigued} or less: **Fatigued**. {thresholds.exhausted} or less: **Exhausted**, and the hiker can only sleep.
- Appetite {thresholds.hungry} or less: **Hungry**. {thresholds.famished} or less: **Famished**, and the hiker can't move or scavenge.

#### Injuries
When Energy or Appetite runs out, the hiker gains an injury: a diamond by their name. Each new injury lifts any bar below {injuries.raiseTo} back up to it.

Too many, and the hiker passes out: the {passOut.easy|nth} injury on Easy, the {passOut.medium|nth} on Medium, the {passOut.hard|nth} on Hard. Another hiker can carry them, or stay with them. Left alone for {passOut.nights} nights, they leave the hike.

Bandages and a Medkit each heal one injury.

#### Conditions
Conditions are the dots on a hiker's portrait. Open their frame with ▾ to see each one and how long it lasts.
- **Good:** Energized, Motivated, Lucky, Happy and Inspired.
- **Bad:** Wet, Sluggish, Bleeding, Burning and Shivering.

---

## Page 4 · `movement` · Movement

- **Part:** How to Play & Movement. **Art:** boots (bottom left), map-bright.
- **Demo:** `move`: Wyatt on a little trail with every kind of line.

#### Three ways to move
First, pick a hiker: tap their token on the map, or their frame. Then:
1. Drag the token onto a tile next to it, or
2. Tap a tile next to it, then press **Move**, or
3. Press **Move** on the action wheel, then tap a tile.

#### What a step costs
Most lines cost {move.appetite} Appetite. A line's look tells you more:
- **Paved:** free.
- **Steep:** +{move.steepEnergy} Energy.
- **Muddy:** +{move.muddyAppetite} Appetite.
- **Rough:** +{move.roughMorale} Morale.

At [[day-night|night]], every step costs {move.nightAppetite} more Appetite.

#### Move All
**Move All** brings everyone on the tile along. The mover pays their own step, plus {moveAll.perHiker} Appetite for each hiker they bring.

---

## Page 5 · `special-tiles` · Special Tiles

- **Part:** Special Tiles & Nodes. **Art:** fire-tower (by the Overlook line), map-compass.
- **Demo:** `tiles`: the real tile icons. Tap one to read it.

Most tiles hold a face-down card: a [[challenges|challenge]] or an [[opportunities|opportunity]]. Some show an icon instead.

- **Challenge:** a tier harder, with a bonus for passing.
- **Extreme:** {extreme.minTiers} or more tiers harder, with better rewards.
- **Choice:** pick one of two challenges.
- **Mystery:** a challenge or an opportunity, of any tier.
- **Trail Sign:** while a hiker stands on it, it shows the challenges on some tiles ahead.
- **Overlook:** shows every tile joined to it.
- **Campsite:** a sheltered place to sleep.
- **Narrow Path:** only a few hikers fit.
- **Geocache:** a box of capsules with items inside. Opening it is free, and the fewer hikers on the tile, the better the finds.

Beside the trail you may meet the **Merchant**, who sells items for caps, and the **Traveling Trader**, who swaps an item for one of yours.

---

## Page 6 · `nodes` · Nodes and Abundance

- **Part:** Special Tiles & Nodes. **Art:** pines, rock.
- **Demo:** `abundance`: an Abundance bar with SCAVENGE, TEND and NIGHT buttons.

#### Nodes
Nodes are the places you find resources. Each tile has a few:
- **Forest**, **River**, **Wildlife** and **Mountain** nodes each give their own resources.
- A **Cap node** makes acorn caps likelier when you scavenge.

#### Abundance
The Abundance bar shows how much the biome has left, up to {abundance.max}. Every resource you take lowers it, and the lower it gets, the more cards come up **Empty**.

Abundance rises {abundance.night} each night. [[scavenge-tend|Tending]] raises it {tend.abundance}. Drag a resource onto the map to give it back to nature for {abundance.return} Abundance.

---

## Page 7 · `action-wheel` · The Action Wheel

- **Part:** Actions. **Art:** hiker-woman.
- **Demo:** `wheel`: the real wheel around a hiker, with a DAY / NIGHT switch.

Tap a hiker to open their action wheel. Each button is an action, and its badge shows what it costs.

- **By day:** Move, Scavenge, Craft, Tend, Abilities, Sit by the Fire and Move All.
- **At night:** Sleep and Keep Watch join them at the top, and Abilities leaves. Tend stays, but only works by day.

A faded, striped button can't be used right now. Point at it, or press and hold it on a phone, to see why.

Eating, drinking and using items don't take your action. Do them any time on your turn.

Prefer buttons in a row? Switch **Actions** to **Side grid** in [[settings|Settings]].

---

## Page 8 · `scavenge-tend` · Scavenge and Tend

- **Part:** Actions. **Art:** backpack.
- **Demo:** `scavenge`: an OPEN THE SCAVENGE WINDOW button.

#### Scavenge
Costs {scavenge.energy} Energy. You're dealt {scavenge.cards} cards from your tile's [[nodes|nodes]], face down. Flip them, then keep one. Some traits let a hiker take more, or deal again.

Each hiker carries up to {resources.max} resources.

#### Tend
Costs {tend.energy} Energy. The biome's Abundance goes up {tend.abundance}. Tend only works by day, on a tile with nodes.

---

## Page 9 · `crafting` · Crafting

- **Part:** Actions. **Art:** camp-stove-green.
- **Demo:** `craft`: an OPEN THE CRAFT WINDOW button.

Crafting turns resources into an item. It costs {craft.energy} Energy.
1. Press **Craft** and pick a recipe in the book.
2. Pay its resources to fill the bench, then press **CRAFT**.
3. {craft.cards} cards are dealt face down. Flip {craft.flips} of them, then keep one.

#### Quality
Every item has a Quality from {quality.min} to {quality.max}. The higher it is, the better the item's numbers.

#### Blueprints
A blueprint makes one exact item, every time. [[stations|Ranger Stations]] sell them, and a hiker can teach one to another hiker on the same tile.

---

## Page 10 · `rest` · Rest and the Fire

- **Part:** Actions. **Art:** campfire, cat-lying (by Sleep).
- **Demo:** none.

#### Sleep
At night, Sleep tops the wheel. Sleeping in the open gives no Energy, but it saves you the {night.noSleepEnergy} Energy a sleepless night costs. A shelter or a campsite gives Energy back.

**SLEEP ALL** puts everyone who hasn't acted to bed at once.

#### Keep Watch
The hiker stays up, and everyone on their tile is safe from the [[day-night|night event]].

#### Sit by the Fire
With {fire.company} or more hikers by the fire, each gains {fire.morale} Morale.

#### Abilities
Some traits are abilities you use from the wheel. Ellie's **Singer**: once a day, for {singer.energy} Energy, everyone on her tile gains {singer.morale} Morale.

---

## Page 11 · `items` · Your Pack

- **Part:** Items & Types. **Art:** walkie-hand.
- **Demo:** `bag`: a hiker's bag and worn slots, with a few items to try.

Each hiker has {bag.slots} bag slots and {equip.slots} worn slots: **Body**, **Feet** and **Gear**.
- **Use:** tap an item in the bag. Tap clothes to put them on.
- **Give:** drag it onto another hiker's frame. You can only give to someone on your tile.
- **Drop:** drag it onto the map, then press **DROP**.

Items come from [[crafting|crafting]], scavenging, [[challenges|challenge crates]], [[stations|Ranger Stations]] and the [[resource-slots|Resource Slots]] before a hike.

---

## Page 12 · `item-types` · Item Types

- **Part:** Items & Types. **Art:** thermos, tent (by Shelters).
- **Demo:** `items`: one real item card of each type. Tap a card to turn it over.

- **Tools** have uses. The lights on the card count what's left.
- **Clothes** go on Body, Feet or Gear. They wear down as they work.
- **Food** fills Appetite, and **drinks** give Energy. Each has a few bites, and each tap eats one.
- **Shelters** set up on your tile. Everyone there sleeps inside, safe from the night event.
- **Trinkets** have no Quality. **Keep** trinkets work while you carry them. **Use** trinkets are gone once used.
- **Presents** are wrapped gifts with an item inside.

---

## Page 13 · `day-night` · Day and Night

- **Part:** Day & Night. **Art:** moon, raccoon (by Night events).
- **Demo:** `phases`: a little board with MORNING, AFTERNOON and NIGHT buttons.

#### Morning and Afternoon
Hikers work and move. Tending only works by day.

#### Night
You can still work and move, but it costs more: each step takes {move.nightAppetite} more Appetite, and scavenging takes {night.scavengeEnergy} more Energy. A hiker who doesn't [[rest|sleep]] loses {night.noSleepEnergy} Energy.

#### Night events
When the night ends, something may wander into camp. Hikers are safe on a tile with a shelter, or where someone keeps watch. The trailcam shows what came and who it found.

Night is also when the party [[leveling|levels up]].

---

## Page 14 · `summit` · The Summit

- **Part:** Objective & How to Win. **Art:** summit-climber, trophy (by The score).
- **Demo:** none.

#### Reach the summit
Each biome ends at a checkpoint. When every hiker gets there, they check in, each gaining {xp.checkIn} XP, and the [[stations|Ranger Station]] opens. The last checkpoint is the summit. Reach it, and you've finished the hike!

#### The score
At the end, the hike is graded on seven rows: Challenges passed, Caps collected, Items crafted, Party level, Days on the trail, Injuries sustained and Hikers abandoned.

Each row gets a grade, from F up to A+, or P for perfect. The hike gets one too.
- **Helps:** passing challenges, collecting caps, crafting and leveling up.
- **Hurts:** a lot of days on the trail, injuries and hikers left behind.

If every hiker leaves the hike, it ends early with an F.

---

## Page 15 · `stations` · Ranger Stations and Caps

- **Part:** Objective & How to Win. **Art:** ranger-hat, acorn-cap (by Caps).
- **Demo:** none.

#### Caps
**Caps** are the party's money, shared by everyone. Find acorn caps when you scavenge (likelier on a Cap node), win them in [[opportunities|opportunities]], and sell things at a Ranger Station. Every cap you earn also counts toward your score.

#### The station
The shelf sells items, resource bundles and blueprints. Tap something to buy it. To sell, drag something from a pack onto the sell box. Prices change every visit.

#### On the trail
The **Merchant** sells items for caps. The **Traveling Trader** swaps their item for one of yours.

---

## Page 16 · `challenges` · Challenges

- **Part:** Challenges & Opportunities. **Art:** osprey, cat-thumbs-down (by IF YOU FAIL).
- **Demo:** `challenge`: a real challenge card to turn over, and PLAY A ROUND.

Step onto a face-down card and it turns over. A **challenge** is a minigame to pass. Its tier, I to V, says how hard it is, and the tiers climb as the hike goes on.

Tap the card to open it:
- **HOW TO PLAY** says what to do.
- **IF YOU FAIL** shows what each hiker loses.
- **PREPARE** cards make it easier. Nothing is spent until **START**.
- Some have **SKIP IT**. Pay it, and the party gets past without playing.

Everyone on the tile plays, one at a time. Each hiker who passes gains {xp.passPerTier} XP for each tier.

#### Reward crates
Pass one on a Challenge or Extreme space, and the party opens crates: {crates.base}, plus {crates.perHiker} for each other hiker who passed, and {crates.extreme} more on an Extreme space.

---

## Page 17 · `opportunities` · Opportunities

- **Part:** Challenges & Opportunities. **Art:** dice, cards.
- **Demo:** `opportunity`: a real opportunity card, and PLAY A ROUND.

An **opportunity** is a game for prizes. Nobody fails one: each hiker keeps what they win, and each can play an opportunity once.

At Line up, a hiker can **SIT OUT**. Some opportunities are just a button: press it for each hiker, then **DONE**.

---

## Page 18 · `weather` · Weather

- **Part:** Weather & Biomes. **Art:** rain-cloud, wind-cloud, snowflake, sun (small, around the page).
- **Demo:** `weather`: the five weather chips. Tap one to see what it does.

Today's weather is at the top of the screen. Tap it to see the forecast for the next {weather.forecast} days. A weather lasts {weather.daysMin} to {weather.daysMax} days, and changes at the start of a day.

Weather changes what you find when you scavenge:
- **Clear:** nothing changes.
- **Rain:** more River resources.
- **Snow:** more Mountain resources.
- **Wind:** more Forest resources.
- **Heatwave:** more Wildlife resources.

Some items change the weather, like the Weather App.

---

## Page 19 · `biomes` · Biomes

- **Part:** Weather & Biomes. **Art:** moose, peak-flag.
- **Demo:** `biomes`: a card for each biome. Tap one to see its look.

A hike crosses two or three biomes, one from each row, and each is harder than the last:
- **Biome 1:** Meadow, Oregon Coast, High Desert or Lake Country.
- **Biome 2:** Boreal Forest, Marshland, Painted Hills or Autumn Hardwoods.
- **Biome 3:** Alpine, Lava Lands or Glacier Fields.
- **Black Diamond:** the Nightmare Lands. See [[black-diamond|Black Diamond]].

Each biome has its own look, challenges and resources. At the trailhead, **READ THE INFOBOARD** shows the biome's challenges.

---

# HIKERS

## Page 20 · `meet-hikers` · Meet the Hikers

- **Part:** The Hikers. **Art:** samoyed-standing, cat-tabby, teddy-bear (one for each family).
- **Demo:** `card`: a real hiker card. Tap it to lift it, then tap a side to turn it over.

Every hiker has their own strengths and quirks. Their card shows who they are.

#### Families
- **Humans** play by the usual rules.
- **Dogs** get one more card to choose from when they scavenge, but craft lower Quality items.
- **Cats** move for no Appetite, but have one less bag slot.
- **Plush** hikers have one bar, **Stuffing**, for both Energy and Appetite. They can't move on their own: someone has to bring them.

#### Morale types
Each hiker gains Morale from one thing and loses it from another. An **Extrovert** loves company and hates being alone, and an **Introvert** is the other way round. The others are Ambivert, Foody, Energetic, Wanderlust and Homebody.

---

## Page 21 · `traits` · Traits and Abilities

- **Part:** Traits. **Art:** coyote.
- **Demo:** `traits`: Finn's traits. Tap one to read it.

**Traits** are what a hiker is good at. Every hiker starts with one, and learns more on their [[skill-trails|Skill Trails]].

Most traits just work. Some are **switches**, like Finn's Leash Puller: turn them on or off any time on that hiker's turn.

An **ability** is a trait you use, from **Abilities** on the [[action-wheel|wheel]].

Tap any trait, anywhere in the game, to read what it does.

---

## Page 22 · `classes` · Classes

- **Part:** Classes. **Art:** none (the class chips fill the demo side).
- **Demo:** `classes`: a chip for each class, in its color. Tap one to see its line (below) and the hikers who have it.

Each of a hiker's paths is a **class**: something that path makes them good at. Classes come in three kinds.

#### Movement
Leader, Follower, Scout and Trekker: getting the party down the trail.

#### Resources
Scavenger, Crafter, Chef, Smith, Tailor, Architect, Packer, Naturalist and Moneymaker: finding, making and earning.

#### Utility
Support, Controller, Entertainer, Academic, Hardy, Challenger and Jack: helping out, staying tough, and shining in challenges.

Tap a class to see what it's good at, and who has it.

Demo lines:
- **Leader:** moves the party together.
- **Follower:** travels well with others.
- **Scout:** sees what's ahead.
- **Trekker:** covers ground for less.
- **Scavenger:** finds more, and better.
- **Crafter:** makes better items.
- **Chef:** cooks food that does more.
- **Smith:** makes and mends tools.
- **Tailor:** makes better clothes.
- **Architect:** builds better shelters.
- **Packer:** carries more.
- **Naturalist:** looks after nodes and Abundance.
- **Moneymaker:** earns caps.
- **Support:** helps the hikers around them.
- **Controller:** gives other hikers extra turns.
- **Entertainer:** keeps Morale high.
- **Academic:** earns more XP.
- **Hardy:** shrugs off hunger, cold and injuries.
- **Challenger:** shines in challenges.
- **Jack:** a little of everything.

---

## Page 23 · `leveling` · Leveling Up

- **Part:** Leveling Up. **Art:** climber, ribbon.
- **Demo:** `levelup`: the real level-up reel. Press STOP.

#### XP
Every hiker's XP fills one bar for the whole party. XP comes from checking in at a checkpoint ({xp.checkIn} each), passing challenges, crafting, lucky scavenges and the fire.

Crafting, scavenging and the fire only count on a hiker's first day on a row of the map, so keep moving!

#### New levels
The first level takes {xp.firstLevel} XP, and each one after takes more. The party levels up at night. Then a reel spins: it lands on points to spend, or on Bonus XP or a free trinket and another spin.

---

## Page 24 · `skill-trails` · Skill Trails

- **Part:** Leveling Up. **Art:** peak-small-flag.
- **Demo:** `trails`: Finn's Skill Trails, with a few points to try. Nothing is kept.

Each hiker has three paths, one for each of their [[classes|classes]]. A path's steps go up in tiers, and each step is a new trait or a better one. Every hiker starts with one step learned.

- **Tier II:** {trails.tierTwo} points, from party level {trails.levelTierTwo}.
- **Tier III:** {trails.tierThree} points, from level {trails.levelTierThree}.
- **Tier IV:** {trails.tierFour} points, from level {trails.levelTierFour}.
- **Another path's first step:** {trails.openTree} points.

Learn steps at night or at a [[stations|Ranger Station]]: press **PARTY LV**, pick a hiker, then tap a step that's ready.

---

## Page 25 · `unlocking` · Unlocking Hikers

- **Part:** Unlocking Hikers. **Art:** key-unlock, padlock.
- **Demo:** `unlock`: a Locked card with an UNLOCK button (free in the booklet, and nothing is kept).

{keys.openFromStart} hikers are open from the start. The rest are **Locked**: a dark card with a padlock.

#### Keys
- **Golden keys** open a hiker. Most take {keys.common} or {keys.rare}, and the rarest take more.
- A **prismatic key** opens anyone, on its own.

#### Golden caps and the shop
Every hike you finish pays **golden caps**: more for harder hikes and better grades. Spend them in the shop on the main menu:
- **Keys**, for golden or prismatic caps.
- **Hiker packs**: a new hiker in a pack is yours, and a repeat pays golden caps or keys.

#### To unlock
In [[hiker-select|Hiker Select]], press **KEYS**, tap a Locked hiker, then press **UNLOCK**. Your unlocks stay with your trail pass.

A **WIP** hiker isn't finished yet, so you can't pick them.

---

# GETTING STARTED

## Page 26 · `start` · Starting a Hike

- **Part:** Your Trail Pass. **Art:** map-topo, compass.
- **Demo:** none.

#### Your trail pass
Each player has their own trail pass. It keeps your hikes and everything you unlock. Tap it on the menu to switch passes.

Your pass has {slots.count} trail slots, and each holds one hike. **CONTINUE** picks up your last one.

#### Setting out
1. Pick a mode: **Standard**, or one of the [[special-modes|special modes]].
2. Pick a slot, then a [[difficulties|difficulty]].
3. Choose your [[hiker-select|hikers]].
4. Pack at the [[resource-slots|Resource Slots]].
5. Hit the trail!

---

## Page 27 · `difficulties` · Difficulties

- **Part:** Difficulties. **Art:** cat-man.
- **Demo:** `levels`: the four level cards from How Hard?. Tap one to see its facts.

#### Easy
*"Grandpa might even let Grandma do this one on her own."* Gentle challenges, and {challenges.easy} challenges in 10 tiles.

#### Medium
*"The standard family hike."* Challenges climb each biome, {challenges.medium} in 10 tiles.

#### Hard
*"For the more dedicated families."* A tier above Medium, {challenges.hard} challenges in 10 tiles, a storm in Biome 3, more night events, and the Woods Monster shows up more.

#### Black Diamond
*"For only the most dedicated. How far can you get?"* It opens once you reach a Hard summit. See [[black-diamond|Black Diamond]].

On Easy and Medium, you also pick the hike's length: **Normal** (2 biomes) or **Full** (3).

---

## Page 28 · `hiker-select` · Hiker Select

- **Part:** Hiker Select. **Art:** hiker-poles (small), samoyed-sitting.
- **Demo:** `select`: four real cards and two spots. Drag one in.

#### Picking your party
- Drag a card onto a spot, or tap it and press **ADD TO PARTY**.
- **×** on a spot takes that hiker out. **RANDOM** fills the empty spots.
- The tabs on a hiker's card pick the path they start on. Each hiker needs a **starting trait** before you go.

When everyone's ready, press **START HIKE**.

#### Finding hikers
**ORDER** sorts the list. **GROUP BY** puts the hikers in rows, by class, morale type, species, difficulty or family. Tap a circle to jump to its row.

Tap a card to lift it, then tap its side to turn it over. The back shows the hiker's paths.

Want the game to pick for you? Try the [[team-builder|Team Builder]].

---

## Page 29 · `resource-slots` · The Resource Slots

- **Part:** Resource Slots. **Art:** slot-777.
- **Demo:** `slots`: one item reel and one resource reel to spin.

Before the hike, the party packs at the slot machine.

#### Items
Five reels land on tools, food, clothes and shelters. The party takes {pick.base} items plus {pick.perHiker} for each hiker, with {pack.itemRespins} respins. Tap a reel and then a hiker, or drag the item onto them.

#### Resources
Then each hiker takes {pack.bundles} resource bundles from three reels, with {pack.bundleRespins} respins of their own. Tap a lit reel to take it.

#### Bonuses
Matching reels side by side pay a free respin, and better items or bigger bundles. When all three resource reels show caps, the party gets {caps.bonus} caps.

Rather keep it simple? Set **Packing machine** in [[settings|Settings]] to TrailMate's simple reels.

---

## Page 30 · `black-diamond` · Black Diamond

- **Part:** Black Diamond. **Art:** black-diamond-sign, wolf, cat-shocked (by "Then it gets hard").
- **Demo:** none. The list under the first paragraph comes live from the game (How Hard?'s own list), so it's always right.

Black Diamond is one long biome, the **Nightmare Lands**, in three areas: **The Ashes**, **The Embers** and **The Blaze**, at Tiers III, IV and V. Every tile is a challenge.

The party starts at Level {bd.startLevel} with {bd.startPoints} points to spend. Then it gets hard:

(Live list. Today it says:)
- A storm the whole way, catching up at each area (2 rows a day in the last)
- Scavenging drains Abundance twice as fast
- No ranger station until the summit
- Smog every afternoon and night in the last area: you only see the tiles next to you
- The party shares 3 injuries. When they're full, an injury knocks a hiker out.
- At most 3 items to start
- −1 Luck for every hiker
- A night event every night without a watch
- No Merchant you can count on
- Shop prices are higher
- Rare finds are much rarer
- Hikers lose 1 Appetite every day

Reach the summit, and you can keep going: **Endless**.

---

## Page 31 · `special-modes` · Special Modes

- **Part:** Special Modes. **Art:** walkie-orange, walkie-hand.
- **Demo:** none.

#### Daily Challenge
A new themed hike every day, with its own biomes, hikers and extra rules. It's the same hike for every try that day, and your try is kept in its own Daily slot.

#### Custom
Change the rules: biomes, challenges, weather, minigames, items and more. Save the rules you like as a preset.

#### Pass and Play
Two players take turns on one device, each with their own hikers. Pick it under **MULTIPLAYER**.

#### Endless
After a [[black-diamond|Black Diamond]] summit, keep going as far as you can.

---

# ADVANCED

## Page 32 · `team-builder` · The Team Builder

- **Part:** Party Builder. **Art:** ranger-1, ranger-2 and ranger-3, side by side.
- **Demo:** `builder`: a lineup and the class chips. Drag a class onto a spot, then press PICK MY TEAM.

The Team Builder picks a party by class. In [[hiker-select|Hiker Select]], press **TEAM BUILDER**.

- **YOUR TEAM** is a class for each of the four spots. A blank spot takes any class.
- Under it are four **PRE-MADE** lineups (Balanced, Explorers, Campers and Thrill-seekers) and four **CUSTOM** ones that your pass keeps. Tap a lineup to copy it into YOUR TEAM.
- Drag a class onto a spot to change it, or drag it off to empty the spot.

Press **PICK MY TEAM**. Open hikers who fit fill your party, each starting on that class's path. A spot nobody can fill stays empty, and says so.

---

## Page 33 · `settings` · Settings

- **Part:** Settings. **Art:** lantern (small).
- **Demo:** `settings`: an OPEN SETTINGS button.

Open Settings from the menu button, on the main menu or during a hike.

- **Sound:** Music, Ambience and Sound effects, and Mute.
- **Actions:** the round **Wheel**, or a **Side grid** of buttons.
- **Scavenge reveal:** **Deal and flip**, or **Brush** the leaves off each card.
- **Looks:** Crafting look, Loading screen, Night light, Trail map look, Weather effects, Injury flash, Map style and the Packing machine.
- **Move this pass** to another computer.
- **ENTER A CODE:** some codes hold a gift.

> SECRET: Psst, hiker: every good class starts with the **syllabus**.

---

## Page 34 · `happy-trails` · Happy Trails!

- **Section:** none (the back cover). **Art:** bear, moose, campfire, signpost (on its board: `Made by Wyatt`).
- **Demo:** none. Two buttons: **BACK TO CONTENTS** and **CLOSE THE BOOKLET**.

That's everything you need. Pack your bag, lace up your boots, and hit the trail.

See you at the summit!

---

## Tokens

The value each token shows today. Old ones come from `src/tutorial/numbers.ts`; the new ones (marked **new**) are added in spec 78, section 5.2.

| Token | Today | Where it comes from |
| --- | --- | --- |
| party.size | 4 | `BALANCE.party.size` |
| stats.max | 10 | |
| slots.count | 3 | |
| keys.openFromStart | 10 | |
| keys.common **new** | 1 | the lowest key cost in `BALANCE.keys.cost` |
| keys.rare **new** | 2 | `BALANCE.keys.fallback` |
| thresholds.fatigued / exhausted | 6 / 3 | |
| thresholds.hungry / famished | 5 / 2 | |
| injuries.raiseTo | 5 | |
| passOut.easy / medium / hard **new** | 4 / 3 / 2 | each level's `injuryLimit` |
| passOut.nights | 2 | |
| move.appetite / paved | 1 / 0 | |
| move.steepEnergy / muddyAppetite / roughMorale | 1 / 1 / 1 | |
| move.nightAppetite | 1 | |
| moveAll.perHiker | 1 | |
| extreme.minTiers | 2 | |
| abundance.max / night / return | 20 / 1 / 1 | |
| scavenge.energy / cards | 1 / 3 | |
| tend.energy / abundance | 1 / 2 | |
| resources.max | 10 | |
| craft.energy / cards / flips | 1 / 9 / 3 | |
| quality.min / max | 1 / 5 | |
| night.noSleepEnergy / scavengeEnergy | 2 / 1 | |
| fire.company / morale | 2 / 1 | |
| singer.energy / morale | 2 / 1 | |
| bag.slots / equip.slots | 4 / 3 | |
| xp.checkIn / passPerTier / firstLevel | 10 / 2 / 20 | |
| crates.base / perHiker / extreme | 3 / 1 / 1 | |
| weather.forecast / daysMin / daysMax | 3 / 1 / 3 | |
| trails.tierTwo / tierThree / tierFour / openTree | 2 / 3 / 4 / 2 | |
| trails.levelTierTwo / Three / Four | 2 / 4 / 6 | |
| challenges.easy / medium / hard **new** | 4 / 5 / 7 | `levelFacts(id).challengesOf10` |
| pick.base / perHiker **new** | 2 / 1 | `BALANCE.packing.picks` |
| pack.itemRespins / bundles / bundleRespins | 3 / 2 / 2 | |
| caps.bonus **new** | 5 | `BALANCE.packing.caps.allThreeBonus` |
| bd.startLevel / startPoints **new** | 3 / 6 | Black Diamond's `startLevel` and `startPoints` |

The ordinals on page 3 ("4th", "3rd", "2nd") are written with a helper, `{passOut.easy|nth}`, so they stay right if the numbers change. See spec 78, section 5.2.
