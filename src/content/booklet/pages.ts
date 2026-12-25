/**
 * The booklet’s 35 pages (78-the-booklet.md, section 5.1), in order: the
 * contents, Gameplay, Hikers, Getting Started, Advanced and the back cover.
 *
 * The words are docs/design/81-booklet-text.md’s, copied word for word (a
 * test reads that file and checks every page still matches). When Wyatt
 * changes the words, only that file and this one change.
 *
 * `art` is each page’s cut-outs (81-booklet-second-edition.md, section 4.4),
 * and `layout` how its words and demo share the page (section 5.1).
 * src/ui/booklet/layout.ts places them.
 */
import type { BookPage } from './sections';

export const BOOK_PAGES: readonly BookPage[] = [
  {
    id: 'contents',
    section: null,
    part: null,
    title: 'Contents',
    kicker: 'YOUR WILDERNESS GUIDE',
    layout: 'cover',
    text: `Welcome to a hike in the woods! This booklet is your guide to the trail. Read it front to back, or tap a tab to jump to what you need.

Turn the page with the arrows. **CONTENTS** brings you back here from any page.`,
    art: [
      { art: 'wordmark', at: 'on', size: 470, x: 176, y: 540 },
      { art: 'signpost', at: 'on', size: 330, x: 300, y: 748, label: 'A game made for Mom' },
    ],
  },
  {
    id: 'how-to-play',
    section: 'gameplay',
    part: 'How to Play & Movement',
    title: 'How to Play',
    text: `#### The hike
You lead a party of up to {party.size} hikers from the trailhead to the summit. The trail crosses a few different biomes, and each one ends at a checkpoint with a [[stations|Ranger Station]].

#### A day on the trail
Each day has three phases: **Morning**, **Afternoon** and **Night**. In each phase, every hiker can take **one action**: move, scavenge, craft, rest and more.

You may end the phase at any time by pressing the button in the bottom right, or by pressing the big button that appears when all hikers have acted.

#### Three bars
Every hiker has three bars to represent their condition. Each ranges from 0-{stats.max}.
- **Energy** is used for most actions, like scavenging and crafting.
- **Appetite** is used to move or move others.
- **Morale** rises and falls depending on the condition a hiker is in, and their preferences. Higher or lower [[morale|morale]] affects your luck.

Try to keep conditions high. Low statuses can hinder or slow a hiker down, and running out of appetite or energy causes an injury. See [[bars|Bars and Injuries]].`,
    art: [{ art: 'bear', at: 'bottomRight', size: 240 }],
    demo: 'day',
  },
  {
    id: 'bars',
    section: 'gameplay',
    part: 'How to Play & Movement',
    title: 'Bars and Injuries',
    text: `#### Low bars
- Energy {thresholds.fatigued} or less: **Fatigued**. {thresholds.exhausted} or less: **Exhausted**, and the hiker can only sleep.
- Appetite {thresholds.hungry} or less: **Hungry**. {thresholds.famished} or less: **Famished**, and the hiker can't move or scavenge.

#### Injuries
When Energy or Appetite reaches 0, the hiker gains an injury: displayed as an X diamond by their name. An injury clears every bad condition, and stats below {raiseTo.easy} come back up to {raiseTo.easy} ({raiseTo.medium} on Medium, {raiseTo.hard} on Hard and up).

Receiving too many injuries causes a hiker to pass out. The number they can receive varies based on the difficulty: {passOut.easy|nth} injury on Easy, {passOut.medium|nth} on Medium, {passOut.hard|nth} on Hard. Another hiker can carry them, or stay with them. Left alone for {passOut.nights} nights, they leave the hike.

Bandages and a Medkit each heal one injury.

#### Conditions
Conditions are the dots on a hiker's portrait. Open their frame with ▾ to see each one and how long it lasts.
- **Good:** Energized, Motivated, Lucky, Happy and Inspired.
- **Bad:** Wet, Sluggish, Bleeding, Burning and Shivering.`,
    art: [
      {
        art: 'water-bottle',
        at: 'edge',
        size: 260,
        side: 'right',
        along: 190,
        flip: true,
        rotate: 20,
        motion: 'bob',
      },
      { art: 'injured-kid', at: 'left', size: 190, shift: 340 },
    ],
    demo: 'bars',
  },
  {
    id: 'morale',
    section: 'gameplay',
    part: 'How to Play & Movement',
    title: 'Morale',
    text: `Morale is how a hiker feels about the hike, from 0 to {stats.max}. Running out of it never causes an injury, but it changes their luck.

#### Morale and Luck
Morale sets a hiker's **Luck**: {luck.atZero} at 0, none at {luck.evenAt}, and +{luck.atTen} at {stats.max}. Luck finds rarer resources and turns up fewer **Empty** cards when they [[scavenge-tend|scavenge]], and it raises the Quality of what they [[crafting|craft]].

Other things change Luck too, like being **Hungry** (−{hungry.luck}) and some traits.

#### Low Morale
At {night.lowMorale} Morale or less, a [[day-night|night event]] is likelier to find that hiker, and likelier still at {night.veryLowMorale} or less.

#### What changes it
- Each hiker's **morale type** checks at the end of every phase: +1, −1 or nothing. An Extrovert gains with company and loses when alone. See [[meet-hikers|Meet the Hikers]].
- [[rest|Sitting by the Fire]] with company gives +{fire.morale}.
- A **Rough** line costs {move.roughMorale} Morale to walk.
- Some abilities, items, conditions and night events raise or lower it.`,
    art: [
      { art: 'smug-dog', at: 'topRight', size: 180, motion: 'sway' },
      { art: 'grumpy-dog', at: 'left', size: 190, shift: 340 },
    ],
    demo: 'morale',
  },
  {
    id: 'movement',
    section: 'gameplay',
    part: 'How to Play & Movement',
    title: 'Movement',
    layout: 'wide',
    text: `#### Three ways to move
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
**Move All** brings everyone on the tile along. The mover pays their own step, plus {moveAll.perHiker} Appetite for each hiker they bring. Moving other hikers does still take their turn.`,
    art: [
      { art: 'boots', at: 'left', size: 170, shift: 345 },
      { art: 'map-bright', at: 'topLeft', size: 175, rotate: -7, motion: 'sway' },
    ],
    demo: 'move',
  },
  {
    id: 'special-tiles',
    section: 'gameplay',
    part: 'Special Tiles & Nodes',
    title: 'Special Tiles',
    text: `Most tiles hold a face-down card: a [[challenges|challenge]] or an [[opportunities|opportunity]]. Some show an icon instead.

- **Challenge:** a tier harder, with a bonus for passing.
- **Extreme:** {extreme.minTiers} or more tiers harder, with better rewards.
- **Choice:** pick one of two challenges.
- **Mystery:** a challenge or an opportunity, of any tier.
- **Trail Sign:** while a hiker stands on it, it shows the challenges on some tiles ahead.
- **Overlook:** shows every tile joined to it.
- **Campsite:** a sheltered place to sleep.
- **Narrow Path:** only a few hikers fit.
- **Geocache:** a box of capsules with items inside. Opening it is free, and the fewer hikers on the tile, the better the finds.

Beside the trail you may meet the **Merchant**, who sells items for caps, and the **Traveling Trader**, who swaps an item for one of yours.`,
    art: [
      { art: 'fire-tower', at: 'left', size: 340 },
      { art: 'map-compass', at: 'topRight', size: 165, motion: 'bob' },
    ],
    demo: 'tiles',
  },
  {
    id: 'nodes',
    section: 'gameplay',
    part: 'Special Tiles & Nodes',
    title: 'Nodes and Abundance',
    text: `#### Nodes
Nodes are the places you find resources. Each tile has a few:
- **Forest**, **River**, **Wildlife** and **Mountain** nodes each give their own resources.
- A **Cap node** makes acorn caps likelier when you scavenge.

#### Abundance
The Abundance bar shows how bountiful the current biome is, up to {abundance.max}. Every resource you take from scavenging lowers it, and the lower it gets, the more cards come up **Empty**.

Abundance rises naturally by {abundance.night} each night. [[scavenge-tend|Tending]] raises it by {tend.abundance}. Additionally, dragging a resource onto the map returns it to nature for {abundance.return} Abundance.`,
    art: [
      { art: 'pines', at: 'bottomLeft', size: 250 },
      { art: 'rock', at: 'bottomLeft', size: 125, shift: 200 },
    ],
    demo: 'abundance',
  },
  {
    id: 'action-wheel',
    section: 'gameplay',
    part: 'Actions',
    title: 'The Action Wheel',
    layout: 'wide',
    text: `Tap a hiker to open their action wheel. Each button is an action, and its badge shows what it costs.

- **By day:** Move, Scavenge, Craft, Tend, Abilities, Sit by the Fire and Move All.
- **At night:** Sleep and Keep Watch join them at the top, and Abilities leaves. Tend stays, but only works by day.

A faded, striped button can't be used right now. Point at it, or press and hold it on a phone, to see why.

Eating, drinking and using items don't take your action. Do them any time on your turn.

Prefer buttons in a row? Switch **Actions** to **Side grid** in [[settings|Settings]].`,
    art: [{ art: 'hiker-woman', at: 'bottomRight', size: 340, shift: -64 }],
    demo: 'wheel',
  },
  {
    id: 'scavenge-tend',
    section: 'gameplay',
    part: 'Actions',
    title: 'Scavenge and Tend',
    text: `#### Scavenge
Costs {scavenge.energy} Energy. You're dealt {scavenge.cards} cards from your tile's [[nodes|nodes]], face down. Flip them, then keep one. Some traits let a hiker take more, or deal again.

Each hiker carries up to {resources.max} resources.

#### Tend
Costs {tend.energy} Energy. The biome's Abundance goes up {tend.abundance}. Tend only works by day, on a tile with nodes.`,
    art: [
      { art: 'forager', at: 'on', size: 250, x: 470, y: 690 },
      { art: 'produce-bag', at: 'bottomLeft', size: 165, motion: 'bob' },
    ],
    demo: 'scavenge',
  },
  {
    id: 'crafting',
    section: 'gameplay',
    part: 'Actions',
    title: 'Crafting',
    layout: 'wide',
    text: `Crafting turns resources into an item. It costs {craft.energy} Energy.
1. Press **Craft** and pick a recipe in the book.
2. Pay its resources to fill the bench, then press **CRAFT**.
3. {craft.cards} cards are dealt face down. Flip {craft.flips} of them, then keep one.

#### Quality
Every item has a Quality from {quality.min} to {quality.max}. The higher it is, the better the item's numbers.

#### Blueprints
A blueprint makes one exact item. They're learned after crafting an item for the first time, or [[stations|Ranger Stations]] can sell them, and a hiker can teach one to another hiker on the same tile for a morale cost.`,
    art: [
      { art: 'woodworker', at: 'left', size: 230, shift: 330 },
      { art: 'seamstress', at: 'topRight', size: 190 },
      { art: 'camp-stove-green', at: 'bottomRight', size: 150 },
    ],
    demo: 'craft',
  },
  {
    id: 'rest',
    section: 'gameplay',
    part: 'Actions',
    title: 'Rest and the Fire',
    layout: 'words',
    text: `#### {wheel:sleep} Sleep
Sleep is important. At night, hikers who don't sleep lose {night.noSleepEnergy} Energy. Sleeping without shelter prevents this, but does not give additional Energy. Sleeping with shelter can recover some of the energy hikers have lost, with the energy gain dependent on the kind and quality of the shelter.

The **SLEEP ALL** button puts everyone who hasn't acted to bed at once.

#### {wheel:watch} Keep Watch
The hiker stays up, and everyone on their tile is safe from the [[day-night|night event]].

#### {wheel:fire} Sit by the Fire
With {fire.company} or more hikers by the fire, each gains {fire.morale} Morale.

#### {wheel:abilities} Abilities
Some traits are abilities you use from the wheel. Ellie's **Singer**: once a day, for {singer.energy} Energy, everyone on her tile gains {singer.morale} Morale.`,
    art: [
      { art: 'sleeping-woman', at: 'on', size: 230, x: 960, y: 330, motion: 'breathe' },
      { art: 'campfire-friends', at: 'on', size: 290, x: 930, y: 690 },
      { art: 'campfire', at: 'bottomRight', size: 190, motion: 'breathe' },
      { art: 'cat-lying', at: 'topLeft', size: 125 },
    ],
    demo: 'rest',
  },
  {
    id: 'items',
    section: 'gameplay',
    part: 'Items & Types',
    title: 'Your Pack',
    layout: 'wide',
    text: `Each hiker has {bag.slots} bag slots and {equip.slots} worn slots: **Body**, **Feet** and **Gear**.
- **Use:** tap an item in the bag. Tap clothes to put them on.
- **Give:** drag it onto another hiker's frame. You can only give to someone on your tile.
- **Drop:** drag it onto the map, then press **DROP**.

Items come from [[crafting|crafting]], scavenging, [[challenges|challenge crates]], [[stations|Ranger Stations]] and the [[resource-slots|Resource Slots]] before a hike.`,
    art: [
      { art: 'backpack', at: 'bottomLeft', size: 220 },
      { art: 'walkie-hand', at: 'right', size: 270 },
    ],
    demo: 'bag',
  },
  {
    id: 'item-types',
    section: 'gameplay',
    part: 'Items & Types',
    title: 'Item Types',
    text: `- **Tools** are usable items. They can do things like scout tiles ahead, treat injuries, or help scavenge.
- **Clothes** can be worn, and give their effect as long as they're on. They wear down as they're worn.
- **Food** fills Appetite, and **drinks** give Energy. Each has a few bites, and each tap eats one.
- **Shelters** set up on your tile. Everyone there sleeps inside, recovering energy and staying safe from night events.
- **Trinkets** are unique: they affect XP and skills. Some are usable, and some give an effect to the hiker carrying them.`,
    art: [
      { art: 'thermos', at: 'left', size: 270 },
      { art: 'tent', at: 'bottomLeft', size: 190 },
      { art: 'chef', at: 'topRight', size: 200 },
    ],
    demo: 'items',
  },
  {
    id: 'day-night',
    section: 'gameplay',
    part: 'Day & Night',
    title: 'Day and Night',
    text: `#### Morning and Afternoon
Hikers work and move. Tending only works by day.

#### Night
You can still work and move, but it costs more: each step takes {move.nightAppetite} more Appetite, and scavenging takes {night.scavengeEnergy} more Energy. A hiker who doesn't [[rest|sleep]] loses {night.noSleepEnergy} Energy.

#### Night events
When the night ends, something may wander into camp. Hikers are safe on a tile with a shelter, or where someone keeps watch. At the start of the next day, a trailcam will show what came, and who it affected.

Night is also when the party [[leveling|levels up]].`,
    art: [
      { art: 'moon', at: 'topRight', size: 175, motion: 'bob' },
      { art: 'raccoon', at: 'bottomLeft', size: 175 },
    ],
    demo: 'phases',
  },
  {
    id: 'summit',
    section: 'gameplay',
    part: 'Objective & How to Win',
    title: 'The Summit',
    text: `#### Reach the summit
Each biome ends at a checkpoint. When every hiker gets there, they check in, each gaining {xp.checkIn} XP, and the [[stations|Ranger Station]] opens. The last checkpoint is the summit. Reach it, and you've finished the hike!

#### The score
At the end, the hike is graded on seven rows: Challenges passed, Caps collected, Items crafted, Party level, Days on the trail, Injuries sustained and Hikers abandoned.

Each row gets a grade, from F up to A+, or P for perfect. The hike gets one too.
- **Helps:** passing challenges, collecting caps, crafting and leveling up.
- **Hurts:** a lot of days on the trail, injuries and hikers left behind.

If every hiker leaves the hike, it ends early with an F.`,
    art: [
      { art: 'summit-climber', at: 'topLeft', size: 195 },
      { art: 'trophy', at: 'bottomRight', size: 240, motion: 'sway' },
    ],
    demo: 'score',
  },
  {
    id: 'stations',
    section: 'gameplay',
    part: 'Objective & How to Win',
    title: 'Ranger Stations and Caps',
    text: `#### Caps
**Caps** are the party's money, shared by everyone. Find acorn caps when you scavenge (likelier on a Cap node), win them in [[opportunities|opportunities]], and sell things at a Ranger Station. Every cap you earn also counts toward your score.

#### The station
The shelf sells items, resource bundles and blueprints. Tap something to buy it. To sell, drag something from a pack onto the sell box. Prices change every visit.

#### On the trail
The **Merchant** sells items for caps. The **Traveling Trader** swaps their item for one of yours.`,
    art: [
      { art: 'ranger-hat', at: 'right', size: 330 },
      { art: 'acorn-cap', at: 'topLeft', size: 125, motion: 'spin' },
    ],
    demo: 'station',
  },
  {
    id: 'challenges',
    section: 'gameplay',
    part: 'Challenges & Opportunities',
    title: 'Challenges',
    text: `Each tile has a chance to contain a challenge on it, which is revealed when a hiker travels to that tile. A **challenge** is a minigame all hikers who traveled there must pass, or face its consequences. Its tier, I to V, says how hard it is, and the tiers climb as the hike goes on.

Tap the card to open it:
- **HOW TO PLAY** says what to do.
- **IF YOU FAIL** shows what each hiker loses.
- **PREPARE** cards make it easier. Nothing is spent until **START**.
- Some have **SKIP IT**. Pay it, and the party gets past without playing.

Everyone on the tile plays, one at a time. Each hiker who passes gains {xp.passPerTier} XP for each tier.

#### Reward crates
Pass one on a Challenge or Extreme space, and the party opens crates: {crates.base}, plus {crates.perHiker} for each other hiker who passed, and {crates.extreme} more on an Extreme space.`,
    art: [
      { art: 'osprey', at: 'topRight', size: 195, motion: 'bob' },
      { art: 'cat-thumbs-down', at: 'left', size: 260 },
    ],
    demo: 'challenge',
  },
  {
    id: 'opportunities',
    section: 'gameplay',
    part: 'Challenges & Opportunities',
    title: 'Opportunities',
    text: `An **opportunity** is a game for prizes. Nobody can fail one: instead, each hiker keeps what they win, and each can play an opportunity once.

At Line up, a hiker can **SIT OUT**. Unlike challenges, not all opportunities are minigames. Some opportunities are just a button: press it for each hiker, then **DONE**.`,
    art: [
      { art: 'cat-thumbs-up', at: 'left', size: 260 },
      { art: 'dice', at: 'bottomLeft', size: 150, motion: 'sway' },
      { art: 'cards', at: 'bottomLeft', size: 165, shift: 180 },
    ],
    demo: 'opportunity',
  },
  {
    id: 'weather',
    section: 'gameplay',
    part: 'Weather & Biomes',
    title: 'Weather',
    text: `Today's weather is at the top of the screen. Tap it to see the forecast for the next {weather.forecast} days. A weather lasts {weather.daysMin} to {weather.daysMax} days, and changes at the start of a day.

Weather changes what you find when you scavenge:
- **Clear:** nothing changes.
- **Rain:** more River resources.
- **Snow:** more Mountain resources.
- **Wind:** more Forest resources.
- **Heatwave:** more Wildlife resources.

Some items change the weather, like the Weather App.`,
    art: [
      { art: 'rain-cloud', at: 'topLeft', size: 160, motion: 'drift' },
      { art: 'wind-cloud', at: 'topRight', size: 150, motion: 'drift' },
      { art: 'snowflake', at: 'left', size: 170, motion: 'spin' },
      { art: 'sun', at: 'right', size: 190, motion: 'spin' },
    ],
    demo: 'weather',
  },
  {
    id: 'biomes',
    section: 'gameplay',
    part: 'Weather & Biomes',
    title: 'Biomes',
    text: `A hike crosses two or three biomes, one from each row, and each is harder than the last:
- **Biome 1:** Meadow, Oregon Coast, High Desert or Lake Country.
- **Biome 2:** Boreal Forest, Marshland, Painted Hills or Autumn Hardwoods.
- **Biome 3:** Alpine, Lava Lands or Glacier Fields.
- **Black Diamond:** the Nightmare Lands. See [[black-diamond|Black Diamond]].

Each biome has its own look, challenges and resources. At the trailhead, **READ THE INFOBOARD** shows the biome's challenges.`,
    art: [
      { art: 'moose', at: 'bottomLeft', size: 230 },
      { art: 'peak-flag', at: 'topRight', size: 185 },
    ],
    demo: 'biomes',
  },
  {
    id: 'meet-hikers',
    section: 'hikers',
    part: 'The Hikers',
    title: 'Meet the Hikers',
    text: `Every hiker has their own strengths, quirks, and abilities, shown on their hiker card.

#### Families
- **Humans** have no changes.
- **Dogs** get one more card to choose from when they scavenge, but craft lower Quality items.
- **Cats** move for no Appetite, but have one less bag slot.
- **Plush** hikers have one bar, **Stuffing**, for both Energy and Appetite. But they can't move on their own: someone has to bring them.

#### Morale types
Each hiker gains Morale from one thing and loses it from another. An **Extrovert** loves company and hates being alone, and an **Introvert** is the other way round. The others are Ambivert, Foody, Energetic, Wanderlust and Homebody.`,
    art: [
      { art: 'samoyed-standing', at: 'bottomRight', size: 280 },
      { art: 'cat-tabby', at: 'bottomLeft', size: 230 },
      { art: 'teddy-bear', at: 'bottomLeft', size: 175, shift: 230 },
    ],
    demo: 'card',
  },
  {
    id: 'traits',
    section: 'hikers',
    part: 'Traits',
    title: 'Traits and Abilities',
    text: `**Traits** are what a hiker is good at. Every hiker starts with one, and learns more on their [[skill-trails|Skill Trails]].

Most traits just work. Some are **switches**, like Finn's Leash Puller: turn them on or off any time on that hiker's turn.

An **ability** is a trait you use, from **Abilities** on the [[action-wheel|wheel]].

Tap any trait, anywhere in the game, to read what it does.`,
    art: [{ art: 'coyote', at: 'left', size: 300 }],
    demo: 'traits',
  },
  {
    id: 'classes',
    section: 'hikers',
    part: 'Classes',
    title: 'Classes',
    text: `Each of a hiker's paths is a **class**: something that path makes them good at. Classes come in three kinds.

#### Movement
Leader, Follower, Scout and Trekker: getting the party down the trail.

#### Resources
Scavenger, Crafter, Chef, Smith, Tailor, Architect, Packer, Naturalist and Moneymaker: finding, making and earning.

#### Utility
Support, Controller, Entertainer, Academic, Hardy, Challenger and Jack: helping out, staying tough, and shining in challenges.

Tap a class to see what it's good at, and who has it.`,
    art: [],
    demo: 'classes',
    demoLines: `- **Leader:** moves the party together.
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
- **Jack:** a little of everything.`,
  },
  {
    id: 'leveling',
    section: 'hikers',
    part: 'Leveling Up',
    title: 'Leveling Up',
    text: `#### XP
Every hiker's XP fills one bar for the whole party. XP comes from checking in at a checkpoint ({xp.checkIn} each), passing challenges, crafting, lucky scavenges and the fire.

Crafting, scavenging and the fire only count on a hiker's first day on a row of the map, so keep moving!

#### New levels
The first level takes {xp.firstLevel} XP, and each one after takes more. The party levels up at night. Then a reel spins: it lands on points to spend, or on Bonus XP or a free trinket and another spin.`,
    art: [
      { art: 'climber', at: 'right', size: 350 },
      { art: 'ribbon', at: 'topLeft', size: 165, motion: 'sway' },
    ],
    demo: 'levelup',
  },
  {
    id: 'skill-trails',
    section: 'hikers',
    part: 'Leveling Up',
    title: 'Skill Trails',
    layout: 'wide',
    text: `Each hiker has three paths, one for each of their [[classes|classes]]. A path's steps go up in tiers, and each step is a new trait or a better one. Every hiker starts with one step learned.

- **Tier II:** {trails.tierTwo} points, from party level {trails.levelTierTwo}.
- **Tier III:** {trails.tierThree} points, from level {trails.levelTierThree}.
- **Tier IV:** {trails.tierFour} points, from level {trails.levelTierFour}.
- **Another path's first step:** {trails.openTree} points.
- **Leveling up a step you've learned:** the same as its tier: {trails.levelUpOne} for Tier I, {trails.levelUpTwo} for Tier II, {trails.levelUpThree} for Tier III and {trails.levelUpFour} for Tier IV.

Learn steps at night or at a [[stations|Ranger Station]]: press **PARTY LV**, pick a hiker, then tap a step that's ready.`,
    art: [{ art: 'peak-small-flag', at: 'topRight', size: 185 }],
    demo: 'trails',
  },
  {
    id: 'unlocking',
    section: 'hikers',
    part: 'Unlocking Hikers',
    title: 'Unlocking Hikers',
    text: `{keys.openFromStart} hikers are open from the start. The rest are **Locked**: a dark card with a padlock.

#### Keys
- **Golden keys** open a hiker. Most take {keys.common} or {keys.rare}, and the rarest take more.
- A **prismatic key** opens anyone, on its own.

#### Golden caps and the shop
Every hike you finish pays **golden caps**: more for harder hikes and better grades. Spend them in the shop on the main menu:
- **Keys**, for golden or prismatic caps.
- **Hiker packs**: a new hiker in a pack is yours, and a repeat pays golden caps or keys.

#### To unlock
In [[hiker-select|Hiker Select]], press **KEYS**, tap a Locked hiker, then press **UNLOCK**. Your unlocks stay with your trail pass.

A **WIP** hiker isn't finished yet, so you can't pick them.`,
    art: [
      { art: 'key-unlock', at: 'topLeft', size: 145, motion: 'sway' },
      { art: 'padlock', at: 'left', size: 215 },
      { art: 'cat-in-box', at: 'bottomLeft', size: 210 },
    ],
    demo: 'unlock',
  },
  {
    id: 'start',
    section: 'start',
    part: 'Your Trail Pass',
    title: 'Starting a Hike',
    text: `#### Your trail pass
Each player has their own trail pass. It keeps your hikes and everything you unlock. Tap it on the menu to switch passes.

Your pass has {slots.count} trail slots, and each holds one hike. **CONTINUE** lets you pick which one to pick up, your last one first.

#### Setting out
1. Pick a mode: **Standard**, or one of the [[special-modes|special modes]].
2. Pick a slot, then a [[difficulties|difficulty]].
3. Choose your [[hiker-select|hikers]].
4. Pack at the [[resource-slots|Resource Slots]].
5. Hit the trail!`,
    art: [
      { art: 'map-topo', at: 'topLeft', size: 170, rotate: -6 },
      { art: 'compass', at: 'bottomRight', size: 200, motion: 'sway' },
    ],
    demo: 'pass',
  },
  {
    id: 'difficulties',
    section: 'start',
    part: 'Difficulties',
    title: 'Difficulties',
    text: `#### Easy
*"Grandpa might even let Grandma do this one on her own."* Gentle challenges, and {challenges.easy} challenges in 10 tiles.

#### Medium
*"The standard family hike."* Challenges climb each biome, {challenges.medium} in 10 tiles.

#### Hard
*"For the more dedicated families."* A tier above Medium, {challenges.hard} challenges in 10 tiles, a storm in Biome 3, more night events, and the Woods Monster shows up more.

#### Black Diamond
*"For only the most dedicated. How far can you get?"* It opens once you reach a Hard summit. See [[black-diamond|Black Diamond]].

On Easy and Medium, you also pick the hike's length: **Normal** (2 biomes) or **Full** (3).`,
    art: [
      { art: 'cat-man', at: 'bottomRight', size: 210 },
      { art: 'doge-shades', at: 'bottomLeft', size: 210 },
    ],
    demo: 'levels',
  },
  {
    id: 'hiker-select',
    section: 'start',
    part: 'Hiker Select',
    title: 'Hiker Select',
    layout: 'wide',
    text: `#### Picking your party
- Drag a card onto a spot, or tap it and press **ADD TO PARTY**.
- **×** on a spot takes that hiker out. **RANDOM** fills the empty spots.
- The tabs on a hiker's card pick the path they start on. Each hiker needs a **starting trait** before you go.

When everyone's ready, press **START HIKE**.

#### Finding hikers
**ORDER** sorts the list. **GROUP BY** puts the hikers in rows, by class, morale type, species, difficulty or family. Tap a circle to jump to its row.

Tap a card to lift it, then tap its side to turn it over. The back shows the hiker's paths.

Want the game to pick for you? Try the [[team-builder|Team Builder]].`,
    art: [
      { art: 'hiker-poles', at: 'left', size: 270 },
      { art: 'samoyed-sitting', at: 'bottomLeft', size: 175 },
    ],
    demo: 'select',
  },
  {
    id: 'resource-slots',
    section: 'start',
    part: 'Resource Slots',
    title: 'The Resource Slots',
    text: `Before the hike, the party packs at the slot machine.

#### Items
Five reels land on tools, food, clothes and shelters. The party takes {pick.base} items plus {pick.perHiker} for each hiker, with {pack.itemRespins} respins. Tap a reel and then a hiker, or drag the item onto them.

#### Resources
Then each hiker takes {pack.bundles} resource bundles from three reels, with {pack.bundleRespins} respins of their own. Tap a lit reel to take it.

#### Bonuses
Matching reels side by side pay a free respin, and better items or bigger bundles. When all three resource reels show caps, the party gets {caps.bonus} caps.

Rather keep it simple? Set **Packing machine** in [[settings|Settings]] to TrailMate's simple reels.`,
    art: [{ art: 'slot-777', at: 'bottomRight', size: 250 }],
    demo: 'slots',
  },
  {
    id: 'black-diamond',
    section: 'start',
    part: 'Black Diamond',
    title: 'Black Diamond',
    layout: 'words',
    text: `Black Diamond is one long biome, the **Nightmare Lands**, in three areas: **The Ashes**, **The Embers** and **The Blaze**, at Tiers III, IV and V. Every tile is a challenge.

The party starts at Level {bd.startLevel} with {bd.startPoints} points to spend. Then it gets hard:

{list:blackDiamond}

Reach the summit, and you can keep going: **Endless**.`,
    art: [
      { art: 'moon', at: 'topLeft', size: 115, shift: 90 },
      { art: 'black-diamond-sign', at: 'bottomLeft', size: 190, shift: -113 },
      { art: 'cat-shocked', at: 'on', size: 175, x: 900, y: 330, rotate: -6 },
      { art: 'wolf', at: 'bottomRight', size: 215 },
    ],
  },
  {
    id: 'special-modes',
    section: 'start',
    part: 'Special Modes',
    title: 'Special Modes',
    layout: 'words',
    text: `#### {mode:daily} Daily Challenge
A new themed hike every day, with its own biomes, hikers and extra rules. It's the same hike for every try that day, and your try is kept in its own Daily slot.

#### {mode:custom} Custom
Change the rules: biomes, challenges, weather, minigames, items and more. Save the rules you like as a preset.

#### {mode:multi} Pass and Play
Two players take turns on one device, each with their own hikers. Pick it under **MULTIPLAYER**.

#### {mode:endless} Endless
After a [[black-diamond|Black Diamond]] summit, keep going as far as you can.`,
    art: [
      { art: 'walkie-orange', at: 'right', size: 300, motion: 'sway' },
      { art: 'walkie-hand', at: 'bottomLeft', size: 215 },
    ],
    demo: 'modes',
  },
  {
    id: 'team-builder',
    section: 'advanced',
    part: 'Party Builder',
    title: 'The Team Builder',
    text: `The Team Builder picks a party by class. In [[hiker-select|Hiker Select]], press **TEAM BUILDER**.

- **YOUR TEAM** is a class for each of the four spots. A blank spot takes any class.
- Under it are four **PRE-MADE** lineups (Balanced, Explorers, Campers and Thrill-seekers) and four **CUSTOM** ones that your pass keeps. Tap a lineup to copy it into YOUR TEAM.
- Drag a class onto a spot to change it, or drag it off to empty the spot.

Press **PICK MY TEAM**. Open hikers who fit fill your party, each starting on that class's path. A spot nobody can fill stays empty, and says so.`,
    art: [
      { art: 'ranger-1', at: 'bottomLeft', size: 300 },
      { art: 'ranger-2', at: 'bottomLeft', size: 300, shift: 80 },
      { art: 'ranger-3', at: 'bottomLeft', size: 300, shift: 160 },
    ],
    demo: 'builder',
  },
  {
    id: 'settings',
    section: 'advanced',
    part: 'Settings',
    title: 'Settings',
    text: `Open Settings from the menu button, on the main menu or during a hike.

- **Sound:** Music, Ambience and Sound effects, and Mute.
- **Actions:** the round **Wheel**, or a **Side grid** of buttons.
- **Scavenge reveal:** **Deal and flip**, or **Brush** the leaves off each card.
- **Looks:** Crafting look, Loading screen, Night light, Trail map look, Weather effects, Injury flash, Map style and the Packing machine.
- **Move this pass** to another computer.
- **ENTER A CODE:** some codes hold a gift.

> SECRET: Psst, hiker: every good class starts with the **syllabus**.`,
    art: [{ art: 'lantern', at: 'bottomRight', size: 220, motion: 'sway' }],
    demo: 'settings',
  },
  {
    id: 'happy-trails',
    section: null,
    part: null,
    title: 'Happy Trails!',
    text: `That's everything you need. Pack your bag, lace up your boots, and hit the trail.

See you at the summit!`,
    art: [
      { art: 'signpost', at: 'bottomLeft', size: 270, label: 'Made by Wyatt' },
      { art: 'campfire', at: 'bottomLeft', size: 150, shift: 300 },
      { art: 'bear', at: 'bottomRight', size: 165, shift: 260 },
      { art: 'moose', at: 'bottomRight', size: 200 },
      { art: 'cat-shades', at: 'topRight', size: 190 },
    ],
  },
];
