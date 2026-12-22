# Five item tiers (Phase 12c)

Wyatt's item audit, November 29. Items move from Tiers 1–3 to **Tiers I–V**. Where this doc and `03-items.md`, `29-core-loop.md` or `35-ui-overhaul.md` disagree, **this doc wins**. The design doc's **Items by tier** tab is the same list.

**Foods (Dec 7):** the food audit in `54-difficulty-storm-and-food.md`, section 1, wins over this doc for eleven foods (more bites, Butterfinger to Tier I) until its tables are updated.

Numbers in [brackets] are first guesses: put them in `balance.ts` with `TODO(wyatt)`. Ideas marked *(Claude's idea)* are mine, not Wyatt's.

---

## 1. What a tier means now

**Quality sets the numbers; tier sets what an item does** (Wyatt). Quality is the uses, the durability, the bites, or the X in an ability. Tier is the kind of effect.

| Tier | Rule | Example |
| --- | --- | --- |
| I | One plain effect for one hiker. Only numbers change with Quality; a downside is fine. | Bandaid: remove 1 condition |
| II | Tier I's effect plus a small extra, more choice, or no downside. | Hello Kitty Bandaid: and Morale |
| III | Reaches further (the whole tile, a row, every tile around) or a new kind of effect. | Healing Spray: every hiker on the tile |
| IV | Bends a rule: free actions, passing or removing a challenge, permanent changes. | Fire Flower: remove a challenge |
| V | Chance only. Rare items that change a run. None are designed yet. | Tier V placeholders |

The challenge tiers already run I–V. Item tiers use the same numerals, frames and colors as the challenge tiers where the UI shows them *(Claude's idea)*.

## 2. Where each tier comes from

Shops and finds follow the challenge table on Normal, so a biome's items match its challenges.

| | Meadow | Boreal Forest | Alpine |
| --- | --- | --- | --- |
| Challenges (Normal, unchanged) | I 80, II 20 | II 75, III 25 | III 75, IV 25 |
| `shops.tierWeights` (today 75/25; 15/75/10; 50/50) | I [75], II [25] | II [75], III [25] | III [75], IV [25] |
| Finds | The biome's weights; `findHigher` [10%] one tier higher | Same | Same; one higher from IV is a **V** |

- **Tier V never shows up** in shops, deals, recipes or the Workbench. It comes only from a find one tier up in the Alpine (about [2.5%] of Alpine finds) and from the 5-resource wish-list Present ([5%], below). `maxFoundTier` goes from 3 to 5.
- **Everything keyed by tier** grows to five steps:

| Setting in `balance.ts` | Today (1–3) | New (I–V) |
| --- | --- | --- |
| `shops.tierPrice` | 4 / 8 / 14 | [4 / 6 / 9 / 14], V not sold |
| `xp.craft` | 1 / 2 / 4 / 8 | [1 / 2 / 3 / 5 / 8] |
| `items.craft.teachMorale` | 4 / 6 / 8 | [3 / 4 / 6 / 8], V can't be taught |
| `items.durability` (clothes, days at Q1–5) | 1: 4/5/5/5/6, 2: 5/7/7/7/9, 3: 8/10/10/10/12 | I [4/5/5/5/6], II [5/7/7/7/9], III [7/8/8/8/10], IV [8/10/10/10/12], V [10/12/12/12/14] |
| `presents.tierOdds.plain` | 1: 50, 2: 35, 3: 15 | I [40], II [30], III [20], IV [10] |
| `presents.tierOdds.tier2plus` (3-resource wish list) | 2: 70, 3: 30 | III [70], IV [30] |
| `presents.tierOdds.tier3` (5-resource wish list) | 3: 100 | IV [95], V [5] |
| `shops.traderTierAbove` | biome +1, at most 3 | biome +1, at most IV |
| `items.craft.maxTier` | 3 | 4 (crafting never makes a V) |
| `items.craft.tierExtra` | +1/+1, +2/+2 | Replaced by the general recipes (section 4) |

## 3. Crafting

- **Every hiker crafts only Tier I** (Wyatt). `items.craft.startTier` stays 1.
- **The Workbench** at a station still adds 1 tier, as today.
- **Skill Trail steps unlock higher tiers with a Quality limit.** Gdog's Chef path and Wink's Architect path (`38-hiker-trees.md`) unlock Tiers II, III and IV of food and shelters, and Ellie's Garbage recipe reaches Tier II and III food. For Gdog and Wink, each tier starts at "Quality 2 or less", then "3 or less", then any Quality, one level at a time.
  - A Quality limit works like this: roll Quality as usual (odds, Luck, the Lodge's +1), then lower it to the limit.
  - It applies to everything that hiker crafts at that tier: general recipes and blueprints alike.
  - The Workbench's extra tier has no limit of its own *(Claude's call: keep it as today)*.
- **The Weather Totem**, which Wyatt's Rain Lover III teaches, can be crafted by him whatever his craft tier *(Claude's call: otherwise he could never craft his own Tier IV recipe)*. Wink's random tool blueprints (`38`) are Tier I tools, so they need no exception.
- **Nobody crafts Tier II+ tools, clothes or trinkets** outside the Workbench for now, since Gdog's Tailor path is gone. I've pointed this out to Wyatt.

## 4. General recipes, Tiers I–IV

The basic recipes (`src/content/items/basicRecipes.ts`). Each tier keeps the type's key and broad parts and adds an accent resource. As today, a key is all the same resource, picked from the list. Food and drinks share one recipe (Wyatt: hikers specialize through perks).

| Type | I (today's) | II | III | IV |
| --- | --- | --- | --- | --- |
| Tools | 2 metal or wood + 3 Mountain or Forest | 2 metal or wood + [1 flint or oil] + 4 Mountain or Forest | 3 metal or wood + [2 flint or oil] + 4 Mountain or Forest | 3 metal or wood + [2 flint or oil] + [2 shell] + 4 Mountain or Forest |
| Clothes | 2 fur or moss + 3 Wildlife or Forest | 2 fur or moss + [1 seaweed or grass] + 4 Wildlife or Forest | 3 fur or moss + [2 seaweed or grass] + 4 Wildlife or Forest | 3 fur or moss + [2 seaweed or grass] + [2 oil] + 4 Wildlife or Forest |
| Food and drinks | 2 fish, meat or mushroom + 2 Forest or River | 2 fish, meat or mushroom + [1 salt] + 3 Forest or River | 3 fish, meat or mushroom + [2 salt] + 3 Forest or River | 3 fish, meat or mushroom + [2 salt] + [2 grass] + 3 Forest or River |
| Shelters | 3 wood or stone + 2 any | 3 wood or stone + [1 clay] + 3 any | 4 wood or stone + [2 clay] + 3 any | 4 wood or stone + [2 clay] + [2 metal] + 3 any |
| Trinkets | 5 different, at random | 5 different + [1 shell, bones or metal] | 5 different + [2 of shell, bones or metal] | 5 different + [1 each of shell, bones and metal] |

- **The deal is a 3×3 grid** (Wyatt; the Phase 12 design in `docs/mockups/ui-overhaul/15-craft-basic-deal.png`, "flip 3, keep 1").
  - A general recipe deals 9 face-down cards: items of its tier, each [10%] likely to be one tier higher, with Quality rolled per card (shown as the green lights). A Tier IV deal never holds a V.
  - The hiker flips [3], then keeps 1 of the flipped cards. "Flips left" counts down beside the grid. KEEP works once a card is face up; flips not used are lost *(Claude's call)*.
  - **Anything that "draws another card" when crafting gives 1 more flip instead** (Wyatt): Efficient Crafter II, Garbage Connoisseur II, and the Tailgate for food. 2 more cards means 2 more flips, at most 9.
  - Blueprints don't deal; they make their item, as today.
- **Blueprints:** [6 / 7 / 9 / 11] resources at Tiers I–IV. An item whose tier changed gains or loses "any" resources to fit (Poo Bag 6 → 7, Swiss Army Knife 9 → 7, Survival Kit 7 → 9, Drone Camera 9 → 11). Trinkets have no blueprints, as today.
- **New blueprints:**
  - Super Fertilizer, Fire Kindling, Karaoke Machine, Weather Totem, Substitute Friend and the 7 new drinks, built from the type's resources at their tier's size.
  - Clothes Iron (was the Dry Clean Coupon, which couldn't be crafted) gets one too *(Claude's call)*.
  - The Resource Pack keeps "5 of its node".

## 5. Quality, brackets and Mana

- **How to read a range:** "[2–4]" over Qualities 1–5 means Quality 1 is the low end and Quality 5 the high end. Quality 3 is the middle, rounded down. Qualities 2 and 4 sit halfway between, rounded toward the middle.
  - Examples: [2–4] = 2/3/3/3/4, [1–3] = 1/2/2/2/3, [1–5] = 1/2/3/4/5, [1–2] = 1/1/1/1/2, [1–4] = 1/2/2/3/4.
  - When five numbers are written ("1/1/2/2/3"), use them as written.
- **Double brackets** "[[1–4]]" mean a fresh random roll each bite or use (Wyatt).
- **Shelters and trinkets gain a Quality.** For shelters, Quality sets setups and sleep Energy. For trinkets, it sets Mana.
  - They roll Quality like every other item and price by Quality.
  - Old saves give them Quality 3.
- **Mana** (Wyatt): durability for trinkets that work while carried. It drops 1 at each day's camp step, like clothing wear.
  - At 0 the trinket is gone.
  - It's shown the same way as other durability, with the word Mana in the card's label.
  - One-use trinkets (Associate's Degree, Diploma, Book for Dummies, YouTube Tutorial, Mysterious Pen, Costume) and permanent ones (Potions, Wallet) have none.

## 6. Shelters and sleep

- **Sleep Energy comes from the shelter,** per shelter and per Quality (table below). It replaces `sleep.shelteredEnergy: 4` and the Cabin and RV's "+1 more". Sleeping without a shelter stays 0.
- **Setups by Quality** replace `items.shelterDeployments`.
- **On top:** Pajamas +1; Hostel +1 with 2 or more hikers and +1 more with all 4.
- **RV:** every connected tile counts as sheltered at [3] Energy.
- **Medic Tent:** removes 1 injury the first time each hiker sleeps in it **in each biome** (Wyatt).
- **Tailgate (reworked):** food crafted on its tile gets 1 more flip in the 3×3 deal.

## 7. Other reworks in the list

- **Resource Pack** (Wyatt): the 5 packs (Forest, River, Wildlife, Mountain, any) become one item.
  - It counts as 2 entries in the Tier I deals and finds.
  - When it's made or found, it rolls its node: Forest, River, Wildlife or Mountain, or every node [10%]. Its card shows the node it rolled.
  - It gives [3–5] random resources of that node.
  - Remove `forestPack`, `riverPack`, `wildlifePack` and `mountainPack`. Old saves turn them into a Resource Pack of their node.
  - Rocco's bundles keep `packChance`.
- **Fertilizer line** (Wyatt):
  - Fertilizer: [1–5] Abundance, by Quality.
  - Industrial Fertilizer: Fertilizer's Abundance plus +[1–2] Luck when scavenging that tile this phase.
  - Super Fertilizer: both, plus 2 more cards when scavenging that tile for a day.
- **Survival Kit** (Wyatt): raises one stat to [6/7/7/7/8], not to full.
- **Scouting:**
  - Scanner: ! on 1 tile.
  - Binoculars: 3 challenges it could be, 2 at Quality 5. The decoys come from the biome's pool at the same tier, shuffled with the real one; on a tile with no challenge, it says so *(Claude's detail)*.
  - Trail Camera: look at 1 adjacent challenge. This is Binoculars' old effect.
  - Camera: reveal 1 adjacent challenge.
  - Linescan: reveal every challenge in a row.
  - Telescope: look at 1 challenge anywhere, with more uses.
  - Drone Camera: reveal every challenge on any tile and every tile around it.
- **Sit by the Fire items:** Fire Kindling and Substitute Friend (`39-phase-12c.md`, section 22).
- **Food:** bites now change with Quality for most foods (the Bites column).
- **Foods switched back on:** Khachapuri, Pelmeni, Butterfinger, Dill Rolls, Popcorn, Meatball Soup, Old Spaghetti Factory, Pumpkin Pie, Smoked Salmon, Kirkland Energy Drink (`energyDrink`) and Cheese Soufflé. Wyatt's art for Pumpkin Pie and Kirkland Energy Drink is in this package (section 8).

## 8. Renames, removals and new ids

Keep the old ids so saves load; change the names. Art files follow the name (`artName`).

| Id | Old name | New name |
| --- | --- | --- |
| `securityCamera` | Security Camera | Trail Camera |
| `dryCleanCoupon` | Dry Clean Coupon | Clothes Iron |
| `ring` | Ring | Costume |
| `appetiteSerum`, `energySerum`, `moraleSerum` | Appetite, Energy, Morale Serum | Appetite, Energy, Morale Potion |
| `energyDrink` | Energy Drink | Kirkland Energy Drink |

- **Removed:** `forestPack`, `riverPack`, `wildlifePack`, `mountainPack` (merged into `resourcePack`).
- **Tier V items removed** (Wyatt, Dec 21, spec 80). Tiers stop at IV.
- **New:**
  - Tools: `fireKindling`, `superFertilizer`, `karaokeMachine`, `weatherTotem`.
  - Clothes: `substituteFriend`, gear slot.
  - Drinks: `creekWater`, `caprisun`, `lacroix`, `waterBottle`, `hotCocoa`, `thermos`, `punchBowl`.
  - Trinkets: `fitbit`, `associatesDegree`, `luckyClover`, `mysteriousPen`, `bookForDummies`, `youtubeTutorial`.
- **Art (Wyatt):** 25 pictures are in `art/items/`. Copy them into `public/assets/items/`; they're already 384 × 384 with a transparent background, like the others.
  - New items: fire-kindling, karaoke-machine, super-fertilizer, weather-totem, substitute-friend, caprisun, creek-water, lacroix, water-bottle, hot-cocoa, thermos, punch-bowl, fitbit, associates-degree, lucky-clover, mysterious-pen, book-for-dummies, youtube-tutorial.
  - Items that had none: field-notebook, merit-badge, pumpkin-pie, kirkland-energy-drink.
  - Renamed items: clothes-iron, trail-camera, costume.
  - **The Potions keep the Serum pictures:** set `art: 'appetite-serum'`, `'energy-serum'` and `'morale-serum'` on them.
- **Placeholders:** `tier3Tool`, `tier3Clothes` and `tier3Trinket` become the Tier V placeholders.
- **Weather Totem** is learned only through Wyatt's Rain Lover III. It stays out of the random deals and finds *(Claude's call)*.

---

## 9. The item list

### Tools (50)

| Tier | Item | Was | What it does | Uses |
| --- | --- | --- | --- | --- |
| I | Bandaid | 1 | Remove 1 negative condition of your choice. | 1/1/1/1/2 |
| I | Binoculars | 1 | Look at an adjacent tile: it shows 3 challenges it could be, 1 of them right (2 at Quality 5). | 1/1/2/2/3 |
| I | Clothing Patch | 1 | One clothing item gains [1–3] durability. | 1 |
| I | Crutches | 1 | Remove 1 injury for [2–4] days; then it comes back. | 1 |
| I | Fertilizer | 1 | **Merged with Industrial Fertilizer (Wyatt).** Gain [1–5] Abundance on this tile. | 1/1/1/2/2 |
| I | Fire Kindling | new | **New (Wyatt).** This phase, every hiker who gains Morale sitting by the fire on this tile gains [+1–3] more. | 1/1/2/2/3 |
| I | Fishing Rod | 1 | When scavenging this phase, one card is sure to be River resources, a pair or better, even on a tile without a River node. At Quality 4 and 5, a Choice ×2 (spec 82, section 6). | 2/3/3/3/4 |
| I | Pickaxe | 1 | The same for Mountain. | 2/3/3/3/4 |
| I | Resource Pack | 1 | **The 5 packs in one (Wyatt).** Takes 2 slots in the Tier I deals. When you get it, it rolls a node (Forest, River, Wildlife or Mountain), or every node [10%]. Gives [3–5] random resources of it. | 1 |
| I | Sack | 1 | When scavenging this phase, keep [1–2] extra cards. | 1/2/2/2/3 |
| I | Scanner | 1 | Scan 1 adjacent tile. If it has a challenge, a red ! appears on it. | 2/3/4/4/5 |
| I | Shears | 1 | The same as Fishing Rod, for Wildlife. | 2/3/3/3/4 |
| I | Stuffed Animal | 1 | +[1–3] Morale. | 1/2/2/2/3 |
| I | Supply Map | 1 | Your next scavenge on this tile includes a Choice card for a random node on it. | 1/1/2/2/2 |
| I | Trowel | 1 | When scavenging this phase, see [1–2] extra cards. | 2/3/3/3/4 |
| I | Woodcutting Axe | 1 | The same as Fishing Rod, for Forest. | 2/3/3/3/4 |
| II | Bandages | 2 | Remove 1 injury, and Bleeding. | 1/1/1/1/2 |
| II | Bear Spray | 2 | This hiker can't be hit by night events for [1–3] nights. | 1 |
| II | Clothes Iron | 2 | Every clothing item this hiker is wearing gains [1–2] durability. | 1 |
| II | Hello Kitty Bandaid | 2 | Remove 1 negative condition and gain [1–3] Morale. | 1/1/1/1/2 |
| II | Industrial Fertilizer | 2 | **Reworked (Wyatt).** Fertilizer's Abundance, and +[1-2] Luck when scavenging on this tile for this phase. | 1/1/1/1/2 |
| II | Minesweeper | 2 | Shows how many challenges, opportunities and Trials are on the tiles around you. | 1/2/2/2/3 |
| II | Ointment | 2 | Remove every negative condition from this hiker. | 1/1/1/2/2 |
| II | Paver | 2 | Make a line from this tile 1 step better: Steep, Muddy or Rough becomes normal, and normal becomes Paved. | 1/2/2/2/3 |
| II | Poo Bag | 1 | Lower the challenge on an adjacent tile by 1 tier. | 1/1/1/1/2 |
| II | Shovel | 1 | Scavenging this phase costs no Energy. | 1/2/3/3/4 |
| II | Swiss Army Knife | 3 | Pick a resource: this phase it's ×[2–4] as likely when scavenging (the tile needs its node). | 2/2/3/3/3 |
| II | Trail Camera | 2 | Look at the challenge on an adjacent tile. | 1/2/2/3/3 |
| II | Treasure Map | 2 | +[1–3] Luck for[1-3] phases. | 1/1/2/2/2 |
| II | Ukulele | 2 | Every hiker on this tile gains [1–2] Morale. | 1/2/2/2/3 |
| III | Camera | 2 | Reveal the challenge on an adjacent tile. | 1/2/2/2/3 |
| III | Camping Lamp | 2 | Tonight, keeps watch over this tile and every tile next to it. | 1/2/2/2/3 |
| III | Healing Spray | 3 | Remove every negative condition from every hiker on this tile. | 1/1/1/1/2 |
| III | Karaoke Machine | new | **New (Wyatt).** Every hiker on this tile gains [2–4] Morale and is Motivated for a phase. | [1/1/2/2/3] |
| III | Liberal Policy | 2 | Even out Appetite, Energy and Morale across every hiker on this tile (each averaged, rounded down). | 1 |
| III | Linescan | 3 | Pick a row: reveal all challenges on that row | 1/1/1/2/2 |
| III | Medkit | 3 | Remove 1 injury and every negative condition. | 1 |
| III | Radar Scanner | 3 | Scan every unrevealed tile around you. A red ! appears on each one with a challenge. | 1/1/1/2/2 |
| III | Super Fertilizer *(placeholder name)* | new | **New (Wyatt).** Industrial Fertilizer's effects, and draw 2 more resources when scavenging on this tile for a day. | [1/1/1/1/2] |
| III | Survival Kit | 2 | **Reworked (Wyatt).** Raise Appetite, Energy or Morale (your choice) to [6/7/7/7/8]. Nothing happens if it's already higher. | 1 |
| III | Telescope | 3 | Look at the challenge on any tile. | 2/3/3/3/4 |
| III | Trampoline | 2 | Move to any tile next to you, even without a line, at no Appetite cost. | 1/1/1/2/2 |
| III | Walkie-Talkie | 2 | For this phase, this hiker can trade items and resources with any hiker on any tile. | 1/2/2/2/3 |
| III | Wheelbarrow | 2 | Every hiker who scavenges on this tile this phase sees [1–2] extra cards. | 1/2/2/2/3 |
| IV | Drone Camera | 3 | Reveal every challenge on any tile and every tile around it. | 1/1/2/3/3 |
| IV | Fire Flower | 3 | Remove the challenge on an adjacent tile. | 1/1/1/1/2 |
| IV | Humidifier | 3 | Every hiker on this tile removes 1 injury and every negative condition. | 1/1/1/1/2 |
| IV | Planter | 3 | Add a node of your choice (Forest, River, Wildlife or Mountain) to this tile. | 1/1/1/2/3 |
| IV | Star | 3 | For [1–2] phases, this hiker is immune to conditions, injuries and stat losses. | 1 |
| IV | Weather Totem | new | **New (Wyatt).** Change the weather to any kind you choose, Clear included, and the weather cycle starts over from today. Its blueprint comes from Wyatt's Rain Lover III. | 1 |
| V | Tier V Tool *(placeholder)* | 3 | Not designed yet. |  |

### Clothes (37)

Clothes last [4–6] days at Tier I, [5–9] at II, [7–10] at III and [8–12] at IV, by Quality.

| Tier | Item | Was | What it does |
| --- | --- | --- | --- |
| I | Birkenstocks | 1 | On a tile with its node (picked when made), a [60–90%] chance not to lose durability. |
| I | Cat Socks | 1 | At the start of each phase, a [50–80%] chance to gain 1 Morale for each cat on this tile (at most 1). **Chance raised (Wyatt).** |
| I | Dog Socks | 1 | The same, for each Dog. **Chance raised.** |
| I | Fanny Pack | 1 | Carry [1–5] more resources. |
| I | Hiking Stick | 1 | When Hungry, moving alone costs no Appetite; each time, the stick loses [1–3] durability. |
| I | Light-Up Skechers | 1 | Moving at night costs no extra Appetite. |
| I | Plain Shirt | 1 | No ability, but cheap, and lasts [1–3] days longer than other Tier I clothes. |
| I | Sleepy Socks | 1 | A [50–80%] chance to gain 1 Morale when sleeping, or at the start of a phase with 7 or more Energy. **Chance raised.** |
| I | Snack Pack | 2 | Each phase, a [30–50%] chance to gain 1 Appetite; each time, it loses 1 durability. *(Claude's idea: chance raised like the socks.)* |
| I | Soup Socks | 1 | Each time a hiker on this tile eats or crafts food, a [50–80%] chance to gain 1 Morale. **Chance raised.** |
| I | Speedy Socks | 1 | Each move, a [50–80%] chance to gain 1 Morale. **Chance raised.** |
| I | Substitute Friend | new | **New (Wyatt).** Gear slot. This hiker gains Morale from sitting by the fire even with no other hiker there. |
| I | Toe Shoes | 1 | Being brought along by another hiker's Move All costs no extra Appetite. |
| I | Trail Shoes | 1 | When moving, pay with Energy instead of Appetite if Appetite is lower than Energy. |
| II | Backpack | 2 | Carry [1–3] more items. |
| II | Engineering Vest | 2 | Clothes this hiker crafts get +[1–2] durability. |
| II | Flannel | 2 | When scavenging, see [1–2] extra cards. |
| II | Glasses | 1 | When scavenging, can reroll [1–2] cards. |
| II | Hardhat | 2 | Blocks the next injury, then breaks. |
| II | Heavy Jacket | 2 | A [20–35%] chance not to lose durability, from any source. |
| II | Hiking Crocs | 2 | Once a day, after passing a challenge: one free move that doesn't use an action and costs 1 less Appetite. It uses 1 extra durability. |
| II | Jeans | 1 | Scavenging costs 1 less Energy; each time, it loses 1 durability. |
| II | Pajamas | 1 | +[1–2] Energy from sleeping. Scavenging costs it 1 durability. |
| II | Rain Jacket | 1 | Can't become Wet or Soaked. |
| II | Roller Skates | 2 | Moving sideways or backward costs no Appetite. |
| II | Umbrella | 2 | Any durability this hiker's other clothes would lose comes off the Umbrella instead. |
| II | Work Boots | 2 | After crafting: one free move that doesn't use an action and costs 1 less Appetite. It uses 1 extra durability. |
| III | Cozy Sweater | 2 | +[1–2] to all Morale this hiker gains. |
| III | Disco Harness | 2 | Hikers on this tile are [40–60%] less likely to be hit by night events. |
| III | Fancy Attire | 3 | +[1–2] to all caps the party gains. |
| III | Puffer Jacket | 3 | Blocks a negative condition, at the cost of [1–3] durability. |
| III | Thinking Cap | 2 | +[1–2] XP from every source. |
| III | Trooper Mask | 3 | Ignores the extra costs of Steep, Muddy and Rough lines; each time, it loses 1 durability. |
| III | VR Headset | 2 | Gains [1–2] XP whenever another hiker on this tile gains XP. |
| IV | Harness | 3 | Turns a failed challenge into a pass, at the cost of [3–5] durability. |
| IV | Jogging Shoes | 3 | This hiker's first move each phase doesn't use their action. |
| IV | Lifted Boots | 3 | When using Move All with exactly 1 other hiker, that hiker gets another action. |
| V | Tier V Clothes *(placeholder)* | 3 | Not designed yet. |

### Food and drinks (33)

Food gives Appetite and drinks give Energy (Wyatt). Tier I is plain amounts, with a downside allowed; good effects start at Tier II. As today, Quality 1 food loses its good extra and may cause Food Poisoning. The drink names marked *new* are placeholders until Wyatt names them.

| Tier | Item | Kind | Was | What a bite or sip does | Bites |
| --- | --- | --- | --- | --- | --- |
| I | Costco Sample | Food | 1 | +1 Appetite; a [45%] chance the bite isn't used up. Loses its good condition. | [1–3] |
| I | Dog Food | Food | 1 | Dogs +[3] Appetite; anyone else +[2] and −1 Morale on the first bite. Loses the Dogs' Morale. | 2 |
| I | Khachapuri | Food | off | +[3] Appetite. | 1 |
| I | Pelmeni | Food | off | +1 Appetite. | [3–5] |
| I | Trail Mix | Food | 1 | +2 Appetite. Loses Lucky. | [2–4] |
| I | Caprisun | Drink | new | +[1] Energy and +[1] Appetite. | 1 |
| I | Coffee | Drink | 1 | +[2] Energy. Loses Energized. | [1-2] |
| I | Creek Water | Drink | new | +[[1–4]] Energy, and a [30%] chance of Nauseous. | 1 |
| I | LaCroix | Drink | new | +[3] Energy now, then −[1] Energy next phase. | 1 |
| I | Water Bottle | Drink | new | +1 Energy. | [3–5] |
| II | Butterfinger | Food | off | +[1-3] Appetite, Lucky for [1–2] phases. At Quality 1–2, also Butterfingers for 1 phase. | 1 |
| II | Dill Rolls | Food | off | +2 Appetite and Full for [1–2] phases. | [2–4] |
| II | Fish and Chips | Food | 2 | +[2–4] Appetite, and +1 Morale on the first bite. | 2 |
| II | Jerky | Food | 2 | +2 Appetite. Never loses Appetite value (Flies, night events). | [2–4] |
| II | Mystery Meat | Food | 1 | +[[2–10]] Appetite, and a [40–60%] chance of a random negative condition for [1–3] phases. | 1 |
| II | Popcorn | Food | off | +1 Appetite, +1 Morale. | [1-4] |
| II | S'mores | Food | 1 | +2 Appetite. At night: +2 more Appetite and +2 Morale. | 2 |
| II | 7-Up | Drink | 1 | +[1-3] Energy, and remove 1 random negative condition. | [1-2] |
| II | Citro Drink | Drink | 2 | +2 Energy, 2 stacks of Energized for [1–2] phases. | [1-2] |
| II | Hot Cocoa | Drink | new | +[1-3] Energy, +[1] Morale. | [1-3] |
| II | Piña Colada | Drink | 2 | +[1–4] Energy, then Energized or Buzzed [50/50, better odds at higher quality] for 1 day. | [1-3] |
| II | Wine | Drink | 2 | +[1–4] Energy, then Lucky or Unlucky [50/50, same as Pina Colada] for 1 day. | [1-3] |
| III | Meatball Soup | Food | off | +[1-3] Appetite. Every other food card carried by hikers on this tile gives +1 Appetite for good. | [1-2] |
| III | Old Spaghetti Factory | Food | off | +[2–5] Appetite, Inspired for 1 day. | [1-2] |
| III | Pumpkin Pie | Food | off | +[1–4] Appetite, Motivated for 1 day. | [1-2] |
| III | Smoked Salmon | Food | off | +[2–5] Appetite and 1 random positive condition. | [1-2] |
| III | Kirkland Energy Drink | Drink | off | Energized for 2 days, then Buzzed for [1–2] days. | [1-2] |
| III | Thermos | Drink | new | +[2] Energy, and 50% for each hiker on this tile to gain +2 energy | [2–3] |
| III | Vente Coffee Misto | Drink | 3 | +[[1–10]] Energy and +[[1–10]] Morale, each rolled separately. | 1 |
| IV | Cheese Soufflé | Food | off | +[4–8] Appetite, Full for [3–4] phases. | 1 |
| IV | Din Tai Fung | Food | 3 | Appetite equal to the bites left, counting this one. | [4–6] |
| IV | Rotisserie Chicken | Food | 3 | +3 Appetite to all hikers on this tile | [2–4] |
| IV | Punch Bowl | Drink | new | Every hiker on this tile gains +[1-6] Energy and +[1-4] Morale. | [1–3] |

Not counted: Puked Nuggets (+1 Appetite; only the Nugget Puker makes them). Still switched off: Advent Calendar, Buttered Noodles, Chocolate Rose, Domino's Pizza, Hotlips Pizza Stick, Salad, Salmon, Stinky Feet Popcorn, Talenti Ice Cream.

### Shelters (10)

Each shelter has its own sleep Energy (Wyatt): within a tier, fewer setups means more Energy. Quality sets both its setups and its Energy (Wyatt). Sleeping without a shelter gives 0. Shelters gain a Quality for this; they have none today.

| Tier | Shelter | Was | Setups | Sleep Energy | Also |
| --- | --- | --- | --- | --- | --- |
| I | Hammock | 1 | [2/3/3/4/4] | [1/1/1/2/2] |  |
| I | Tent | 1 | [1/2/2/2/3] | [1/2/2/3/3] |  |
| II | Cabin | 2 | [1/1/1/2/3] | [3/4/4/4/5] | Its old "+1 more Energy" is now its number. |
| II | Tailgate | 2 | [1/2/2/3/4] | [2/2/3/3/4] | Draw from an extra food card when crafting on this tile |
| II | Yurt | 2 | [2/3/4/5/5] | [1/2/2/2/3] | Hikers scavenging on this tile see 1 extra card. |
| III | Hostel | 2 | [2/3/4/4/5] | [2/3/3/3/4] | +1 more with 2 or more hikers on the tile, and +1 again with all 4. |
| III | Lodge | 3 | [3/3/4/5/6] | [2/3/3/3/4] | Tools and clothes crafted on this tile get +1 Quality. |
| III | Medic Tent | 3 | [2/2/3/3/4] | [3/4/4/4/5] | The first time each hiker sleeps here, they remove 1 injury per biome. |
| IV | RV | 3 | [2/3/5/5/6] | [4/5/5/5/6] | Every connected tile also counts as sheltered, sleeping at [3]. |
| IV | Tree-House | 3 | [2/3/5/5/6] | [3/4/4/4/5] | Also protects every connected tile from night events. |

Today every shelter gives 4 (Cabin and RV 5). Pajamas still adds +1 on top.

### Trinkets (16)

Trinkets that work while carried now have **Mana**: durability that drops 1 every day, marked like other durability (Wyatt). One-use and permanent trinkets have none. Mana is set by Quality, so trinkets gain a Quality, as shelters did. Mana in days: Tier I [3/4/4/4/5], II [4/5/5/5/7], III [6/7/7/7/9], IV [8/10/10/10/12].

| Tier | Trinket | Was | What it does | Mana |
| --- | --- | --- | --- | --- |
| I | Field Notebook | 2 | Double XP from scavenging. **Mana instead of 5 uses (Wyatt).** | [3/4/4/4/5] |
| I | Fitbit | new | **New (Wyatt).** +[1] XP each time this hiker moves. | [3/4/4/4/5] |
| I | Merit Badge | 2 | +3 XP each time this hiker passes a challenge. **Mana instead of 8 phases.** | [3/4/4/4/5] |
| II | Associate's Degree | new | **New (Wyatt).** Gain a random small amount of XP: [[20–40%]] of a level's (Diploma gives 60–100%). | One use |
| II | Costume | 2 | Changes a hiker's family to one of their choice for a set number of days. | One use |
| II | Lucky Clover | new | **New (Wyatt).** +1 Luck while carried. | [4/5/5/5/7] |
| II | Mysterious Pen | new | **New (Wyatt).** Reset a hiker's trait tree and refund all its points. | One use |
| II | Postcard | 1 | More XP from checkpoints and challenges. | [4/5/5/5/7] |
| II | Textbook | 1 | +XP from every scavenge and craft. | [4/5/5/5/7] |
| III | Book for Dummies | new | **New (Wyatt).** Gain 1 skill point. | One use |
| III | Diploma | 2 | Gain a random large amount of XP. | One use |
| IV | Appetite Potion | 3 | Permanently +1 maximum Appetite. | Permanent |
| IV | Energy Potion | 3 | Permanently +1 maximum Energy. | Permanent |
| IV | Morale Potion | 3 | Permanently +1 maximum Morale. | Permanent |
| IV | Wallet | 2 | Permanently +1 to all caps the party gains. | Permanent |
| IV | YouTube Tutorial | new | **New (Wyatt).** Gain [[1–5]] skill points. | One use |
| V | Lucky Charm *(placeholder)* | 3 | Not designed yet. |  |

## 10. Successors

For reference: item lines that get better tier by tier (Wyatt). Nothing to build yet.

Each row is a line: the same kind of help, getting better tier by tier (Wyatt). *gap* marks a step with no item yet: 20 spots for new items. A branch is a second item that grows from the one before it. *(Claude's idea)* The Workbench could later upgrade an item into its successor for a few resources.

### Tools

| Line | I | II | III | IV |
| --- | --- | --- | --- | --- |
| Fertilizer | Fertilizer | Industrial Fertilizer | Super Fertilizer |  |
| Conditions | Bandaid | Ointment; branch: Hello Kitty Bandaid | Healing Spray |  |
| Injuries | Crutches | Bandages | Medkit | Humidifier |
| Is something there? | Scanner | Minesweeper | Radar Scanner |  |
| See the challenge | Binoculars | Trail Camera | Camera; branches: Telescope, Linescan | Drone Camera |
| Resources | Fishing Rod, Pickaxe, Shears, Woodcutting Axe | Swiss Army Knife | *gap* | Planter |
| Scavenge cards | Trowel | *gap* | Wheelbarrow |  |
| Maps | Supply Map | Treasure Map |  |  |
| Morale | Stuffed Animal, Fire Kindling | Ukulele | Karaoke Machine |  |
| Clothes care | Clothing Patch | Clothes Iron |  |  |
| Lines |  | Paver | Trampoline |  |
| Night |  | Bear Spray | Camping Lamp |  |
| Challenges |  | Poo Bag | *gap* | Fire Flower |
| Stats |  |  | Survival Kit | Star |

No line yet: Resource Pack, Sack, Shovel, Liberal Policy, Walkie-Talkie, Weather Totem.

### Clothes

| Line | I | II | III | IV |
| --- | --- | --- | --- | --- |
| Scavenging |  | Glasses, Flannel |  |  |
| Carrying | Fanny Pack | Backpack |  |  |
| Morale | The 5 socks, Substitute Friend | *gap* | Cozy Sweater |  |
| Moving cost | Trail Shoes | Roller Skates | Trooper Mask |  |
| Free moves |  | Hiking Crocs, Work Boots | *gap* | Jogging Shoes |
| Moving together | Toe Shoes | *gap* | *gap* | Lifted Boots |
| Night | Light-Up Skechers | *gap* | Disco Harness |  |
| Weather |  | Rain Jacket | Puffer Jacket |  |
| Safety net |  | Hardhat | *gap* | Harness |
| Durability | Birkenstocks | Heavy Jacket; branch: Umbrella |  |  |
| XP |  |  | Thinking Cap, VR Headset |  |

No line yet: Plain Shirt, Snack Pack, Hiking Stick, Engineering Vest, Jeans, Pajamas, Fancy Attire.

### Food and drinks

| Line | I | II | III | IV |
| --- | --- | --- | --- | --- |
| Dumplings | Pelmeni | *gap* | *gap* | Din Tai Fung |
| Costco | Costco Sample | *gap* | *gap* | Rotisserie Chicken |
| Bread and cheese | Khachapuri | Dill Rolls | *gap* | Cheese Soufflé |
| Trail snacks | Trail Mix | S'mores |  |  |
| Meat |  | Mystery Meat, Jerky | Meatball Soup |  |
| Fish |  | Fish and Chips | Smoked Salmon |  |
| Sweets |  | Butterfinger, Popcorn | Pumpkin Pie |  |
| Coffee | Coffee | Citro Drink | Kirkland Energy Drink; branch: Vente Coffee Misto |  |
| Warm drinks | Water Bottle | Hot Cocoa | Thermos | Punch Bowl |
| Soda | LaCroix | 7-Up |  |  |
| Fruit | Caprisun | Piña Colada, Wine |  |  |

No line yet: Dog Food, Creek Water, Old Spaghetti Factory.

### Shelters

| Line | I | II | III | IV |
| --- | --- | --- | --- | --- |
| Tents | Tent | *gap* | Medic Tent |  |
| Up high | Hammock | *gap* | *gap* | Tree-House |
| Buildings |  | Cabin | Lodge |  |
| Vehicles |  | Tailgate | *gap* | RV |
| Groups |  | Yurt | Hostel |  |

### Trinkets

| Line | I | II | III | IV |
| --- | --- | --- | --- | --- |
| XP while carried | Field Notebook, Fitbit | Textbook |  |  |
| Badges | Merit Badge | Postcard |  |  |
| Degrees |  | Associate's Degree | Diploma |  |
| Skill points |  |  | Book for Dummies | YouTube Tutorial |
| Luck |  | Lucky Clover | *gap* | *gap*, then Lucky Charm at V |

No line yet: Costume, Mysterious Pen, Wallet, the three Potions.

## 11. Saves and tests

- **Saves:** bump the version. Item tiers live on the definitions, so most items need nothing. Old saves:
  - turn the 4 node packs into a Resource Pack of their node;
  - give shelters and trinkets Quality 3;
  - give carried trinkets that now have Mana their Quality 3 Mana;
  - move the 3 placeholders (`tier3Tool`, `tier3Clothes`, `tier3Trinket`) to Tier V.
- **Tests:**
  - every offered item has a tier from 1 to 5, and no shop, deal or recipe produces a V;
  - the shop and find tier weights by biome;
  - a Quality limit lowers a roll and never raises it;
  - the Resource Pack rolls a node and counts double in Tier I deals;
  - Mana drops 1 a day and the trinket goes at 0;
  - sleep Energy per shelter and Quality, 0 with none;
  - Binoculars shows 3 options (2 at Quality 5) with the real one among them;
  - the [range] reading rule gives the examples in section 5.
