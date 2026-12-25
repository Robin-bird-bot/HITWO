# 81: The Booklet's text, second edition (Dec 21)

Every word in the tutorial booklet, page by page, in reading order. Spec 81 says how it's built. This file is the source for `src/content/booklet/pages.ts`: copy it over word for word. It replaces `78-booklet-text.md`.

**What changed since 78:**
- Wyatt's own edits from the booklet text Doc (Dec 21): pages 2, 3, 5, 7, 10, 11, 13, 14, 17, 18 and 21 (new numbers).
- A new page 4, **Morale** (Wyatt's pick: its own page). Its words are Claude's, so check them. Every page after it moves up one: 35 pages.
- Presents are gone from Item Types.
- Skill Trails says what leveling a step costs (spec 80, section 3).
- Every page's **Demo** line names its demo from spec 81, section 7. Every page has one now, except the contents, Black Diamond and the back cover.
- Page 27's CONTINUE line follows spec 82, section 5 (CONTINUE always lets you pick).
- Four small fixes to Wyatt's new lines (Claude's, also laid as suggestions in the Doc): "affects" for "effects" (page 2), "can recover" for "can recovers" (page 11), "usable" for "useable" (page 13), and a colon and a full stop in the Trinkets line (page 13).
- A heading can start with a game icon: `{wheel:sleep}` is the action wheel's own Sleep button, and `{mode:daily}` the menu's Daily icon (spec 81, section 5.3). Pages 11 and 32 use them.

## How to read this file

- `{token}` is a number filled in from the game's own settings (`src/ui/booklet/numbers.ts`). The value it shows today is in the token table at the end. When a setting changes, the booklet changes with it.
- `[[page-id|words]]` is a link to another page. It shows `words` in the color of the section it goes to.
- `**words**` is bold. A line that starts with `- ` is a bullet, and one that starts with `1. ` is a numbered step.
- `####` starts a small heading inside a page.
- Under each page's title:
  - **Part** is the small tab beside the section tab. The contents page lists the parts.
  - **Art** names the cut-outs from `public/assets/booklet/`.
  - **Demo** names the live piece from spec 81, section 7.
- On page 31, the list under "(Live list. Today it says:)" comes from the game itself. The game shows its own list there, so it never goes stale. It's here only so you can read it.
- `> SECRET:` marks the hidden line on the Settings page (spec 78, section 7; unchanged).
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
- **Demo:** `day`: the top bar's real day and phase, three hikers' frames, **END MORNING** and the big gold button.

#### The hike
You lead a party of up to {party.size} hikers from the trailhead to the summit. The trail crosses a few different biomes, and each one ends at a checkpoint with a [[stations|Ranger Station]].

#### A day on the trail
Each day has three phases: **Morning**, **Afternoon** and **Night**. In each phase, every hiker can take **one action**: move, scavenge, craft, rest and more.

You may end the phase at any time by pressing the button in the bottom right, or by pressing the big button that appears when all hikers have acted.

#### Three bars
Every hiker has three bars to represent their condition. Each ranges from 0-{stats.max}.
- **Energy** is used for most actions, like scavenging and crafting.
- **Appetite** is used to move or move others.
- **Morale** rises and falls depending on the condition a hiker is in, and their preferences. Higher or lower [[morale|morale]] affects your luck.

Try to keep conditions high. Low statuses can hinder or slow a hiker down, and running out of appetite or energy causes an injury. See [[bars|Bars and Injuries]].

---

## Page 3 · `bars` · Bars and Injuries

- **Part:** How to Play & Movement. **Art:** water-bottle (coming out of the page's right edge), injured-kid (by Injuries).
- **Demo:** `bars`: Wyatt's frame, with − and + on each bar.

#### Low bars
- Energy {thresholds.fatigued} or less: **Fatigued**. {thresholds.exhausted} or less: **Exhausted**, and the hiker can only sleep.
- Appetite {thresholds.hungry} or less: **Hungry**. {thresholds.famished} or less: **Famished**, and the hiker can't move or scavenge.

#### Injuries
When Energy or Appetite reaches 0, the hiker gains an injury: displayed as an X diamond by their name. An injury clears every bad condition, and stats below {raiseTo.easy} come back up to {raiseTo.easy} ({raiseTo.medium} on Medium, {raiseTo.hard} on Hard and up).

Receiving too many injuries causes a hiker to pass out. The number they can receive varies based on the difficulty: {passOut.easy|nth} injury on Easy, {passOut.medium|nth} on Medium, {passOut.hard|nth} on Hard. Another hiker can carry them, or stay with them. Left alone for {passOut.nights} nights, they leave the hike.

Bandages and a Medkit each heal one injury.

#### Conditions
Conditions are the dots on a hiker's portrait. Open their frame with ▾ to see each one and how long it lasts.
- **Good:** Energized, Motivated, Lucky, Happy and Inspired.
- **Bad:** Wet, Sluggish, Bleeding, Burning and Shivering.

---

## Page 4 · `morale` · Morale

- **Part:** How to Play & Movement. **Art:** smug-dog (by Morale and Luck), grumpy-dog (by Low Morale).
- **Demo:** `morale`: Wyatt's Morale bar, with − and +, and what his Luck does at each Morale.

Morale is how a hiker feels about the hike, from 0 to {stats.max}. Running out of it never causes an injury, but it changes their luck.

#### Morale and Luck
Morale sets a hiker's **Luck**: {luck.atZero} at 0, none at {luck.evenAt}, and +{luck.atTen} at {stats.max}. Luck finds rarer resources and turns up fewer **Empty** cards when they [[scavenge-tend|scavenge]], and it raises the Quality of what they [[crafting|craft]].

Other things change Luck too, like being **Hungry** (−{hungry.luck}) and some traits.

#### Low Morale
At {night.lowMorale} Morale or less, a [[day-night|night event]] is likelier to find that hiker, and likelier still at {night.veryLowMorale} or less.

#### What changes it
- Each hiker's **morale type** checks at the end of every phase: +1, −1 or nothing. An Extrovert gains with company and loses when alone. See [[meet-hikers|Meet the Hikers]].
- [[rest|Sitting by the Fire]] with company gives +{fire.morale}.
- A **Rough** line costs {move.roughMorale} Morale to walk.
- Some abilities, items, conditions and night events raise or lower it.

---

## Page 5 · `movement` · Movement

- **Part:** How to Play & Movement. **Art:** boots (bottom left), map-bright.
- **Demo:** `move`: the game's own map view, simplified: Wyatt on a little trail with every kind of line. Drag him (with the game's drag arrow and cost) or tap him for a wheel with Move and Move All, and a **MOVE ALL** tab that puts the others on his tile.

#### Three ways to move
First, pick a hiker: tap their token on the map, or their frame. Then:
1. Drag the token onto a tile next to it, or
2. Tap a tile next to it, then press **Move**, or
3. Press **Move** on the action wheel, then tap a tile.

#### What a step costs
Most lines cost {move.appetite} Appetite. Some lines are special, however, and have an additional cost:
- **Paved:** free.
- **Steep:** +{move.steepEnergy} Energy.
- **Muddy:** +{move.muddyAppetite} Appetite.
- **Rough:** +{move.roughMorale} Morale.

At [[day-night|night]], every step costs {move.nightAppetite} more Appetite.

#### Move All
**Move All** brings everyone on the tile along. The mover pays their own step, plus {moveAll.perHiker} Appetite for each hiker they bring. Moving other hikers does still take their turn.

---

## Page 6 · `special-tiles` · Special Tiles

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

## Page 7 · `nodes` · Nodes and Abundance

- **Part:** Special Tiles & Nodes. **Art:** pines, rock.
- **Demo:** `abundance`: the five node icons (tap one to see what it gives) and the real Abundance bar to drag, with what each level means.

#### Nodes
Nodes are the places you find resources. Each tile has a few:
- **Forest**, **River**, **Wildlife** and **Mountain** nodes each give their own resources.
- A **Cap node** makes acorn caps likelier when you scavenge.

#### Abundance
The Abundance bar shows how bountiful the current biome is, up to {abundance.max}. Every resource you take from scavenging lowers it, and the lower it gets, the more cards come up **Empty**.

Abundance rises naturally by {abundance.night} each night. [[scavenge-tend|Tending]] raises it by {tend.abundance}. Additionally, dragging a resource onto the map returns it to nature for {abundance.return} Abundance.

---

## Page 8 · `action-wheel` · The Action Wheel

- **Part:** Actions. **Art:** hiker-woman.
- **Demo:** `wheel`: the real wheel around Wyatt on the game's own map view, with a DAY / NIGHT switch.

Tap a hiker to open their action wheel. Each button is an action, and its badge shows what it costs.

- **By day:** Move, Scavenge, Craft, Tend, Abilities, Sit by the Fire and Move All.
- **At night:** Sleep and Keep Watch join them at the top, and Abilities leaves. Tend stays, but only works by day.

A faded, striped button can't be used right now. Point at it, or press and hold it on a phone, to see why.

Eating, drinking and using items don't take your action. Do them any time on your turn.

Prefer buttons in a row? Switch **Actions** to **Side grid** in [[settings|Settings]].

---

## Page 9 · `scavenge-tend` · Scavenge and Tend

- **Part:** Actions. **Art:** forager (by Scavenge), produce-bag. The backpack moves to Your Pack.
- **Demo:** `scavenge`: node chips to pick what's on Wyatt's tile, and a big **OPEN THE SCAVENGE WINDOW** button.

#### Scavenge
Costs {scavenge.energy} Energy. You're dealt {scavenge.cards} cards from your tile's [[nodes|nodes]], face down. Flip them, then keep one. Some traits let a hiker take more, or deal again.

Each hiker carries up to {resources.max} resources.

#### Tend
Costs {tend.energy} Energy. The biome's Abundance goes up {tend.abundance}. Tend only works by day, on a tile with nodes.

---

## Page 10 · `crafting` · Crafting

- **Part:** Actions. **Art:** woodworker, seamstress, camp-stove-green.
- **Demo:** `craft`: the five basic Tier I recipes (Tool, Clothes, Food, Shelter and Trinket). Tapping one opens a small craft window with it filled in. Under Blueprints, a few example blueprints.

Crafting turns resources into an item. It costs {craft.energy} Energy.
1. Press **Craft** and pick a recipe in the book.
2. Pay its resources to fill the bench, then press **CRAFT**.
3. {craft.cards} cards are dealt face down. Flip {craft.flips} of them, then keep one.

#### Quality
Every item has a Quality from {quality.min} to {quality.max}. The higher it is, the better the item's numbers.

#### Blueprints
A blueprint makes one exact item. They're learned after crafting an item for the first time, or [[stations|Ranger Stations]] can sell them, and a hiker can teach one to another hiker on the same tile for a morale cost.

---

## Page 11 · `rest` · Rest and the Fire

- **Part:** Actions. **Art:** sleeping-woman (by Sleep), campfire-friends (by Sit by the Fire), campfire, cat-lying.
- **Demo:** `rest`: each heading starts with its real button from the action wheel. Tap one to see what it does.

#### {wheel:sleep} Sleep
Sleep is important. At night, hikers who don't sleep lose {night.noSleepEnergy} Energy. Sleeping without shelter prevents this, but does not give additional Energy. Sleeping with shelter can recover some of the energy hikers have lost, with the energy gain dependent on the kind and quality of the shelter.

The **SLEEP ALL** button puts everyone who hasn't acted to bed at once.

#### {wheel:watch} Keep Watch
The hiker stays up, and everyone on their tile is safe from the [[day-night|night event]].

#### {wheel:fire} Sit by the Fire
With {fire.company} or more hikers by the fire, each gains {fire.morale} Morale.

#### {wheel:abilities} Abilities
Some traits are abilities you use from the wheel. Ellie's **Singer**: once a day, for {singer.energy} Energy, everyone on her tile gains {singer.morale} Morale.

---

## Page 12 · `items` · Your Pack

- **Part:** Items & Types. **Art:** backpack, walkie-hand.
- **Demo:** `bag`: Wyatt's real bag and worn slots, Finn's frame beside him and a tile of map: use, give and drop for practice.

Each hiker has {bag.slots} bag slots and {equip.slots} worn slots: **Body**, **Feet** and **Gear**.
- **Use:** tap an item in the bag. Tap clothes to put them on.
- **Give:** drag it onto another hiker's frame. You can only give to someone on your tile.
- **Drop:** drag it onto the map, then press **DROP**.

Items come from [[crafting|crafting]], scavenging, [[challenges|challenge crates]], [[stations|Ranger Stations]] and the [[resource-slots|Resource Slots]] before a hike.

---

## Page 13 · `item-types` · Item Types

- **Part:** Items & Types. **Art:** thermos, tent (by Shelters), chef (by Food).
- **Demo:** `items`: one real item card of each type, no Present. Tap a card to turn it over. Point at one (or press and hold it on a phone) for its big preview, as in the game.

- **Tools** are usable items. They can do things like scout tiles ahead, treat injuries, or help scavenge.
- **Clothes** can be worn, and give their effect as long as they're on. They wear down as they're worn.
- **Food** fills Appetite, and **drinks** give Energy. Each has a few bites, and each tap eats one.
- **Shelters** set up on your tile. Everyone there sleeps inside, recovering energy and staying safe from night events.
- **Trinkets** are unique: they affect XP and skills. Some are usable, and some give an effect to the hiker carrying them.

---

## Page 14 · `day-night` · Day and Night

- **Part:** Day & Night. **Art:** moon, raccoon (by Night events).
- **Demo:** `phases`: a little board on the game's own map view with MORNING, AFTERNOON and NIGHT buttons, and a TRAILCAM row of real night events to open.

#### Morning and Afternoon
Hikers work and move. Tending only works by day.

#### Night
You can still work and move, but it costs more: each step takes {move.nightAppetite} more Appetite, and scavenging takes {night.scavengeEnergy} more Energy. A hiker who doesn't [[rest|sleep]] loses {night.noSleepEnergy} Energy.

#### Night events
When the night ends, something may wander into camp. Hikers are safe on a tile with a shelter, or where someone keeps watch. At the start of the next day, a trailcam will show what came, and who it affected.

Night is also when the party [[leveling|levels up]].

---

## Page 15 · `summit` · The Summit

- **Part:** Objective & How to Win. **Art:** summit-climber, trophy (by The score).
- **Demo:** `score`: the real score board for an example hike, with A GOOD HIKE and A ROUGH HIKE to switch between two.

#### Reach the summit
Each biome ends at a checkpoint. When every hiker gets there, they check in, each gaining {xp.checkIn} XP, and the [[stations|Ranger Station]] opens. The last checkpoint is the summit. Reach it, and you've finished the hike!

#### The score
At the end, the hike is graded on seven rows: Challenges passed, Caps collected, Items crafted, Party level, Days on the trail, Injuries sustained and Hikers abandoned.

Each row gets a grade, from F up to A+, or P for perfect. The hike gets one too.
- **Helps:** passing challenges, collecting caps, crafting and leveling up.
- **Hurts:** a lot of days on the trail, injuries and hikers left behind.

If every hiker leaves the hike, it ends early with an F.

---

## Page 16 · `stations` · Ranger Stations and Caps

- **Part:** Objective & How to Win. **Art:** ranger-hat, acorn-cap (by Caps).
- **Demo:** `station`: an example Ranger Station's counter and sell box, with demo caps to try.

#### Caps
**Caps** are the party's money, shared by everyone. Find acorn caps when you scavenge (likelier on a Cap node), win them in [[opportunities|opportunities]], and sell things at a Ranger Station. Every cap you earn also counts toward your score.

#### The station
The shelf sells items, resource bundles and blueprints. Tap something to buy it. To sell, drag something from a pack onto the sell box. Prices change every visit.

#### On the trail
The **Merchant** sells items for caps. The **Traveling Trader** swaps their item for one of yours.

---

## Page 17 · `challenges` · Challenges

- **Part:** Challenges & Opportunities. **Art:** osprey, cat-thumbs-down (by IF YOU FAIL).
- **Demo:** `challenge`: a real challenge card to turn over, and PLAY A ROUND.

Each tile has a chance to contain a challenge on it, which is revealed when a hiker travels to that tile. A **challenge** is a minigame all hikers who traveled there must pass, or face its consequences. Its tier, I to V, says how hard it is, and the tiers climb as the hike goes on.

Tap the card to open it:
- **HOW TO PLAY** says what to do.
- **IF YOU FAIL** shows what each hiker loses.
- **PREPARE** cards make it easier. Nothing is spent until **START**.
- Some have **SKIP IT**. Pay it, and the party gets past without playing.

Everyone on the tile plays, one at a time. Each hiker who passes gains {xp.passPerTier} XP for each tier.

#### Reward crates
Pass one on a Challenge or Extreme space, and the party opens crates: {crates.base}, plus {crates.perHiker} for each other hiker who passed, and {crates.extreme} more on an Extreme space.

---

## Page 18 · `opportunities` · Opportunities

- **Part:** Challenges & Opportunities. **Art:** dice, cards, cat-thumbs-up.
- **Demo:** `opportunity`: a real opportunity card to turn over, and PLAY A ROUND, like Challenges.

An **opportunity** is a game for prizes. Nobody can fail one: instead, each hiker keeps what they win, and each can play an opportunity once.

At Line up, a hiker can **SIT OUT**. Unlike challenges, not all opportunities are minigames. Some opportunities are just a button: press it for each hiker, then **DONE**.

---

## Page 19 · `weather` · Weather

- **Part:** Weather & Biomes. **Art:** rain-cloud, wind-cloud, snowflake, sun (around the page, drifting).
- **Demo:** `weather`: the game's five weather icons, each with its name and line under it. Tap one to see its forecast.

Today's weather is at the top of the screen. Tap it to see the forecast for the next {weather.forecast} days. A weather lasts {weather.daysMin} to {weather.daysMax} days, and changes at the start of a day.

Weather changes what you find when you scavenge:
- **Clear:** nothing changes.
- **Rain:** more River resources.
- **Snow:** more Mountain resources.
- **Wind:** more Forest resources.
- **Heatwave:** more Wildlife resources.

Some items change the weather, like the Weather App.

---

## Page 20 · `biomes` · Biomes

- **Part:** Weather & Biomes. **Art:** moose, peak-flag.
- **Demo:** `biomes`: three boxes, BIOME 1, BIOME 2 and BIOME 3, each showing a biome's map. Tap a box to switch to another biome of its row.

A hike crosses two or three biomes, one from each row, and each is harder than the last:
- **Biome 1:** Meadow, Oregon Coast, High Desert or Lake Country.
- **Biome 2:** Boreal Forest, Marshland, Painted Hills or Autumn Hardwoods.
- **Biome 3:** Alpine, Lava Lands or Glacier Fields.
- **Black Diamond:** the Nightmare Lands. See [[black-diamond|Black Diamond]].

Each biome has its own look, challenges and resources. At the trailhead, **READ THE INFOBOARD** shows the biome's challenges.

---

# HIKERS

## Page 21 · `meet-hikers` · Meet the Hikers

- **Part:** The Hikers. **Art:** samoyed-standing, cat-tabby, teddy-bear (one for each family).
- **Demo:** `card`: a real hiker card, big, with lines from the FAMILIES and MORALE TYPES headings to its family icon and morale ribbon. Tap it to lift it, then tap a side to turn it over.

Every hiker has their own strengths, quirks, and abilities, shown on their hiker card.

#### Families
- **Humans** have no changes.
- **Dogs** get one more card to choose from when they scavenge, but craft lower Quality items.
- **Cats** move for no Appetite, but have one less bag slot.
- **Plush** hikers have one bar, **Stuffing**, for both Energy and Appetite. But they can't move on their own: someone has to bring them.

#### Morale types
Each hiker gains Morale from one thing and loses it from another. An **Extrovert** loves company and hates being alone, and an **Introvert** is the other way round. The others are Ambivert, Foody, Energetic, Wanderlust and Homebody.

---

## Page 22 · `traits` · Traits and Abilities

- **Part:** Traits. **Art:** coyote.
- **Demo:** `traits`: four real traits, as the Art gallery shows them: two that just work, a switch and an ability. Tap one to read it.

**Traits** are what a hiker is good at. Every hiker starts with one, and learns more on their [[skill-trails|Skill Trails]].

Most traits just work. Some are **switches**, like Finn's Leash Puller: turn them on or off any time on that hiker's turn.

An **ability** is a trait you use, from **Abilities** on the [[action-wheel|wheel]].

Tap any trait, anywhere in the game, to read what it does.

---

## Page 23 · `classes` · Classes

- **Part:** Classes. **Art:** none (the class chips fill the demo side).
- **Demo:** `classes`: a chip for each class, with its icon from Hiker Select. Tap one to see its line (below) and the hikers who have it. A Locked hiker is a black shape named "?".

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

## Page 24 · `leveling` · Leveling Up

- **Part:** Leveling Up. **Art:** climber, ribbon.
- **Demo:** `levelup`: the real level-up and its points reel. LEVEL 1 to LEVEL 5 switch what the party is reaching.

#### XP
Every hiker's XP fills one bar for the whole party. XP comes from checking in at a checkpoint ({xp.checkIn} each), passing challenges, crafting, lucky scavenges and the fire.

Crafting, scavenging and the fire only count on a hiker's first day on a row of the map, so keep moving!

#### New levels
The first level takes {xp.firstLevel} XP, and each one after takes more. The party levels up at night. Then a reel spins: it lands on points to spend, or on Bonus XP or a free trinket and another spin.

---

## Page 25 · `skill-trails` · Skill Trails

- **Part:** Leveling Up. **Art:** peak-small-flag.
- **Demo:** `trails`: Finn's real Skill Trails, with a few points to try and lines naming each part. Nothing is kept.

Each hiker has three paths, one for each of their [[classes|classes]]. A path's steps go up in tiers, and each step is a new trait or a better one. Every hiker starts with one step learned.

- **Tier II:** {trails.tierTwo} points, from party level {trails.levelTierTwo}.
- **Tier III:** {trails.tierThree} points, from level {trails.levelTierThree}.
- **Tier IV:** {trails.tierFour} points, from level {trails.levelTierFour}.
- **Another path's first step:** {trails.openTree} points.
- **Leveling up a step you've learned:** the same as its tier: {trails.levelUpOne} for Tier I, {trails.levelUpTwo} for Tier II, {trails.levelUpThree} for Tier III and {trails.levelUpFour} for Tier IV.

Learn steps at night or at a [[stations|Ranger Station]]: press **PARTY LV**, pick a hiker, then tap a step that's ready.

---

## Page 26 · `unlocking` · Unlocking Hikers

- **Part:** Unlocking Hikers. **Art:** key-unlock, padlock, cat-in-box (by Hiker packs).
- **Demo:** `unlock`: a hiker pack and a Locked card. OPEN opens the pack and UNLOCK opens the card (free in the booklet, and nothing is kept).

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

## Page 27 · `start` · Starting a Hike

- **Part:** Your Trail Pass. **Art:** map-topo, compass.
- **Demo:** `pass`: a real trail pass with its three slots, and the five steps of setting out as small pictures. Tap a step to light it.

#### Your trail pass
Each player has their own trail pass. It keeps your hikes and everything you unlock. Tap it on the menu to switch passes.

Your pass has {slots.count} trail slots, and each holds one hike. **CONTINUE** lets you pick which one to pick up, your last one first.

#### Setting out
1. Pick a mode: **Standard**, or one of the [[special-modes|special modes]].
2. Pick a slot, then a [[difficulties|difficulty]].
3. Choose your [[hiker-select|hikers]].
4. Pack at the [[resource-slots|Resource Slots]].
5. Hit the trail!

---

## Page 28 · `difficulties` · Difficulties

- **Part:** Difficulties. **Art:** cat-man, doge-shades.
- **Demo:** `levels`: the four level cards from How Hard?, opening on Easy. Tap one to see its facts. NORMAL and FULL switch the length on Easy and Medium.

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

## Page 29 · `hiker-select` · Hiker Select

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

## Page 30 · `resource-slots` · The Resource Slots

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

## Page 31 · `black-diamond` · Black Diamond

- **Part:** Black Diamond. **Art:** as its mock-up: moon (top left), black-diamond-sign (over the bottom-left corner), cat-shocked (on the page, beside the list), wolf (bottom right).
- **Demo:** none. The list under the first paragraph comes live from the game (How Hard?'s own list), so it's always right. It's one column, beside the cat.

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

## Page 32 · `special-modes` · Special Modes

- **Part:** Special Modes. **Art:** walkie-orange, walkie-hand.
- **Demo:** `modes`: each heading starts with the menu's own icon for that mode. Tap one to light its row.

#### {mode:daily} Daily Challenge
A new themed hike every day, with its own biomes, hikers and extra rules. It's the same hike for every try that day, and your try is kept in its own Daily slot.

#### {mode:custom} Custom
Change the rules: biomes, challenges, weather, minigames, items and more. Save the rules you like as a preset.

#### {mode:multi} Pass and Play
Two players take turns on one device, each with their own hikers. Pick it under **MULTIPLAYER**.

#### {mode:endless} Endless
After a [[black-diamond|Black Diamond]] summit, keep going as far as you can.

---

# ADVANCED

## Page 33 · `team-builder` · The Team Builder

- **Part:** Party Builder. **Art:** ranger-1, ranger-2 and ranger-3, side by side.
- **Demo:** `builder`: a lineup and the class chips. Drag a class onto a spot, then press PICK MY TEAM.

The Team Builder picks a party by class. In [[hiker-select|Hiker Select]], press **TEAM BUILDER**.

- **YOUR TEAM** is a class for each of the four spots. A blank spot takes any class.
- Under it are four **PRE-MADE** lineups (Balanced, Explorers, Campers and Thrill-seekers) and four **CUSTOM** ones that your pass keeps. Tap a lineup to copy it into YOUR TEAM.
- Drag a class onto a spot to change it, or drag it off to empty the spot.

Press **PICK MY TEAM**. Open hikers who fit fill your party, each starting on that class's path. A spot nobody can fill stays empty, and says so.

---

## Page 34 · `settings` · Settings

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

## Page 35 · `happy-trails` · Happy Trails!

- **Section:** none (the back cover). **Art:** bear, moose, campfire, signpost (on its board: `Made by Wyatt`), cat-shades.
- **Demo:** none. Two buttons: **BACK TO CONTENTS** and **CLOSE THE BOOKLET**.

That's everything you need. Pack your bag, lace up your boots, and hit the trail.

See you at the summit!

---

## Tokens

The value each token shows today, from `src/ui/booklet/numbers.ts`. Those marked **new in 81** are added in spec 81, section 5.2.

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
| raiseTo.easy | 7 | What an injury brings stats back up to (95). |
| raiseTo.medium | 6 | |
| raiseTo.hard | 5 | |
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
| luck.atZero / evenAt / atTen **new in 81** | −2 / 5 / 2 | `BALANCE.luck.fromMorale` (`evenAt`: the Morale where it gives 0; `atZero` shows with a real minus sign) |
| hungry.luck **new in 81** | 1 | `BALANCE.thresholdEffects.hungry.luck` |
| night.lowMorale / veryLowMorale **new in 81** | 5 / 2 | `BALANCE.nightEvents.chance.lowMorale` (the larger and the smaller `atMost`) |
| trails.levelUpOne / Two / Three / Four **new in 81** | 1 / 2 / 3 / 4 | `BALANCE.trails.cost.levelByTier` (spec 80, section 3) |

The ordinals on page 3 ("4th", "3rd", "2nd") are written with a helper, `{passOut.easy|nth}`, so they stay right if the numbers change. See spec 78, section 5.2.
