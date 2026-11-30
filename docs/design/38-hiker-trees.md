# Hiker trees, November 29 (Phase 12c)

Wyatt's updated Skill Trails for the first 6 hikers, and trees for 4 more: **Cody, Grandpa Sherman, Pearl and Scarlet**. He added levels to low tiers so there's something to spend points on at Party Level 1. This replaces the trees in `src/content/trails/trees.ts` and `docs/design/skill-trails/skill-trails-data.json`. The design doc's **Hiker trees** tab has the same tables.

Numbers in [brackets] go in `BALANCE.trails` with `TODO(wyatt)`. *(Claude's …)* marks my names, readings and calls.

---

## Rules for every tree

1. **Levels.** Each line under a step in Wyatt's list is a level: once a step is learned, pressing it again raises it one level for `trails.cost.level` [1] point. That is today's system (`levels` on a step). A Tier 1 step's levels need no party level, so points have a use from Party Level 1.
2. **A level states the step's whole value at that level.** "2: [50%]" means 50% from then on, not 50% more. Levels replace the level before unless the row says "and" (then they add).
3. **Levels stay with their step.** When a later step upgrades it, the earlier step keeps its level, and its levels can still be pressed. *(Claude's rule: many of Wyatt's upgrades sit on top of leveled steps.)*
   - Example: Leash Puller at level 2 (2 Energy) stays 2 Energy after Leash Puller II.
   - Example: Gdog keeps her Tier II limit from Artisan Chef after she learns Experienced Chef.
4. **"Upgrade" steps add to the step they upgrade.** "Upgrade/Change" steps also turn a passive into a toggle (Cody's Alpha Dog II, Scarlet's Beggar II).
5. **Quality limits** (Gdog's Chef, Wink's Architect): see `37-item-tiers.md`, section 3. A limit applies after every other Quality change, so Efficient Crafter III's +Quality can't lift an item over it *(Claude's call)*.
6. **Every tree is a "Path"** (Wyatt's list, `39-phase-12c.md` #19): `AREA_WORD` becomes "Path" for all three areas.
7. **Four more hikers become playable.**
   - Cody, `grandpaSherman`, Pearl and Scarlet get trees, so they join `DESIGNED_HIKERS` and unlock.
   - As with the first 6 in Phase 10.7, their old trait slots go (`slots: []`), and their roster classes become their 3 tree classes.
   - Morale types (Wyatt): **Cody Foody, Sherman Introvert, Pearl Wanderlust, Scarlet Extrovert.**
   - Duke stays locked, so Scarlet's "Cody or Duke" lines only work with Cody for now.
8. **Saves.** Trees changed under existing steps, so old saves reset every hiker's Skill Trails and refund their points.
9. **Removed:**
   - Gdog: Family Cookbook, the whole Tailor Path (Clothing Catalogue, Artisan Seamstress, Master Seamstress) and Homemade.
   - Wink: Floor Plans, Packed Toolbox, The Proper Way and the old Prepper (doesn't set off revealed challenges).
   - The Artisan and Master steps' extra crafting cards.
   - Ellie: Garbage Connoisseur's per-bite Appetite rule, and Furrager II's ×2/×3 and off-node Fur.
   - Clean out their `BALANCE.trails` numbers (`homemade`, `packedToolbox`, `properWay`, `garbageConnoisseur`, `artisanCards`, `masterCards`, `furrager.x2`, `offNodeChance`).
   - The Artisan and Master *traits* in `utility.ts` belong to locked hikers; leave them.
10. **Existing hooks** cover most of this (`onSitByFire`, `sleepsByDay`, `craftTier`, `takesGroupHarm`, Move All costs). Add new ones where needed.

---

## Finn: Leader, Follower, Scavenger (Extrovert)

**Leader Path** (`finn-leader`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Leash Puller | Toggle | On: Finn's Move All costs him [3] Energy instead of any Appetite. Off: nothing. | 2: [2] Energy. 3: a coin flip, [1] or [0] Energy. |
| 2 | Leash Puller II (upgrades 1) | Toggle | Off: each hiker Finn brings along has a [25%] chance to cost no extra Appetite and not use their action. On: as Leash Puller. | 2: [50%]. 3: [75%]. 4: [100%]. |
| 3 | Leash Puller III (upgrades 2) | Toggle | Finn can also bring hikers who already acted, on or off *(Claude's reading)*. | 2: each one has a [25%] chance to get their action back. 3: [50%]. |

Today: 2 Energy with no levels; II is 25%, and III is 50% with nobody losing an action.

**Follower Path** (`finn-follower`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Whatcha Up To? | Passive | Bringing Finn along costs the mover no extra Appetite for him. | 2: a [15%] chance the mover becomes Sated for [2] phases. 3: [25%]. 4: [35%]. 5: [45%]. |
| 2 | Whatcha Up To? II (upgrades 1) | Passive | Being brought along doesn't use Finn's action. | |
| 3 | Never Alone | Passive | Moving onto a tile where another hiker already is costs Finn no action and no Appetite. | 2: and he becomes Motivated for [1] phase. |

**Scavenger Path** (`finn-scavenger`): unchanged (Copydog, II and III). Copydog III's first scavenge costs no Energy, as today.

## Ellie: Chef, Scavenger, Entertainer (Foody)

**Chef Path** (`ellie-chef`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Garbage Connoisseur | Passive | Ellie learns her **Garbage recipe**: the food recipe with Metal, Stone or Flint allowed as the key in place of Meat, Fish or Mushroom. Food made with a stand-in is [2] Quality lower (at least 1). | 2: [1] lower. 3: no change. 4: [1] higher (at most 5). |
| 2 | Garbage Connoisseur II (upgrades 1) | Passive | The Garbage recipe gets [1] more flip in the 3×3 deal (`37`, section 4). | 2: [2] more, not 3. |
| 3 | Garbage Connoisseur III (upgrades 2) | Passive | Ellie can make Tier II food with the Garbage recipe (the Tier II food recipe with stand-ins). | 2: Tier III food. |

Today: stand-ins change each bite's Appetite.

**Scavenger Path** (`ellie-scavenger`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Furrager | Passive | Fur is [×2] as likely when Ellie scavenges. | 2: [×3]. 3: [×4]. |
| 2 | Fur Trade | Usable, no limit | Ellie learns a recipe: [5] Fur for 1 resource of her choice. It takes her action, like crafting. | 2: [4] Fur. 3: [3] Fur. |
| 3 | Furrager II (upgrades 1) | Passive | Every Fur she gets from scavenging comes with 1 more. | 2: and a [25%] chance of 1 more on top. 3: [50%]. |

Today: Furrager is ×3; Fur Trade is the Tier 3 step at 3 Fur; Furrager II gives ×2 or ×3 and Fur off its node.

**Entertainer Path** (`ellie-entertainer`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Singer | Usable, 1 per day | For [2] Energy, every hiker on Ellie's tile gains [1] Morale. | 2: [2] Morale. 3: [1] Energy. 4: no Energy. |
| 2 | Loud | Passive | When Ellie Keeps Watch, it also covers the tiles next to her. | |
| 3 | Singer II (upgrades 1) | Usable, 1 per day | Singer also reaches every hiker on the tiles next to Ellie. | 2: and everyone it reaches gets +1 Luck for a phase. |

## Mom: Support, Merchant, Trekker (Wanderlust)

Support Path and Merchant Path are unchanged. **Trekker Path:** Experienced Traveler is renamed **Wanderlust** (Wyatt), with the same numbers (I: [25%] alone; II: [50%] alone and [25%] brought along; III: never when brought along, +1 Morale each move).

## Gdog: Chef, Crafter, Trekker (Ambivert)

**Chef Path** (`gdog-chef`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Artisan Chef | Passive | Gdog can craft Tier II food at Quality 2 or less. | 2: 3 or less. 3: any Quality. |
| 2 | Experienced Chef (upgrades 1) | Passive | Tier III food at Quality 2 or less. | 2: 3 or less. 3: any Quality. |
| 3 | Master Chef (upgrades 2) | Passive | Tier IV food at Quality 2 or less. | 2: 3 or less. 3: any Quality. |

**Crafter Path** (`gdog-crafter`, replacing `gdog-tailor`; class Crafter)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Efficient Crafter | Passive | Crafting has a [25%] chance to cost Gdog no Energy. | 2: [50%]. 3: [75%]. 4: never costs Energy. |
| 2 | Efficient Crafter II (upgrades 1) | Passive | Crafting gets [1] more flip in the 3×3 deal (`37`, section 4). | 2: [2] more, not 3. |
| 3 | Efficient Crafter III (upgrades 2) | Passive | Items Gdog crafts get +[1] Quality (at most 5). | 2: +[2]. |

Wyatt took the crafters' free-Energy chance out in Phase 12b; this brings it back on purpose, for Gdog. Roster classes become `['chef', 'crafter', 'trekker']`.

**Trekker Path** (`gdog-trekker`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Short | Passive | Moving alone costs Gdog [1] less Appetite. −1 item slot. | |
| 2 | Short II (upgrades 1) | Passive | Being brought along by a Move All also costs [1] less Appetite for her, and the item slot comes back. | |
| 3 | Short III (upgrades 2) | Passive | When Gdog is brought along, the hiker leading the Move All gains [1] Appetite. +1 item slot (one more than normal). | |

## Wink: Leader, Architect, Packer (Ambivert)

**Leader Path** (`wink-leader`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Lead the Way | Passive | Wink's Move All costs [1] less Appetite in total. | 2: [2] less. |
| 2 | Lead the Way II (upgrades 1) | Passive | Hikers Wink brings along don't use their action. | |
| 3 | Just Around the Next Corner | Passive | Within [3] tiles of the checkpoint, each hiker in Wink's Move All has a [50%] chance to cost no Appetite. | 2: [75%]. 3: always free. |

Today, Tier 1 is the free action and Tier 2 adds the discount; they swap.

**Architect Path** (`wink-architect`): the same as Gdog's Chef Path, for shelters: **Artisan Architect** (Tier II), **Experienced Architect** (Tier III), **Master Architect** (Tier IV), each from Quality 2 or less to any Quality.

**Packer Path** (`wink-packer`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Prepper | Passive | At the start of each biome, [1] random challenge in it is revealed. | 2: [2] challenges. 3: and [1] opportunity. |
| 2 | Tinkerer *(Claude's name)* | Grant | Wink learns 1 random Tier I tool blueprint he doesn't know *(Claude's call: a tier he can craft)*. | Press again any number of times: 1 more, until he knows them all. |
| 3 | Prepper II (upgrades 1) | Passive | When Wink reveals a challenge (with Prepper or anything else), a [50%] chance to lower its tier by 1, never below I. | 2: always. |

## Wyatt: Naturalist, Daredevil, Scout (Energetic)

**Naturalist Path** (`wyatt-naturalist`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Rain Lover | Passive | During any weather (not Clear), +1 Luck and [1] more card when scavenging. | 2: +2 Luck. 3: [2] more cards. |
| 2 | Rain Lover II (upgrades 1) | Passive | During weather, all XP Wyatt earns is ×[1.5]. | 2: ×[2]. 3: all XP the whole party earns is ×[2]. |
| 3 | Rain Lover III (upgrades 2) | Grant | Wyatt learns the **Weather Totem** blueprint (Tier IV tool, `37`): change the weather to any kind, Clear included, and the weather cycle starts over from today. He can craft it whatever his craft tier. | |

Daredevil Path and Scout Path are unchanged.

## Cody: Leader, Hardy, Naturalist (Foody), new

**Leader Path** (`cody-leader`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Alpha Dog | Passive | Cody's Move All onto a tile with a challenge costs [1] less Appetite. The saving shows only after the move, so it never gives a challenge away. | 2: [2] less. 3: [3] less. |
| 2 | Alpha Dog II (upgrades 1) | Toggle | Alpha Dog either way. On: each hiker Cody brings onto a challenge has a [15%] chance not to face it. | 2: [25%]. 3: [40%]. 4: on, Cody faces the challenge alone for [2] Energy and the others skip it. |
| 3 | Alpha Dog III (upgrades 2) | Toggle | On: when hikers on Cody's tile would get injuries or Bleeding, Cody takes 1 injury instead and they take none. | |

**Hardy Path** (`cody-hardy`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Food Fiend | Passive | Cody eats 2 bites at once (both bites' Appetite) and gets +[1] Appetite more. | 2: +[2]. 3: and +[2] more from a food's last bite. |
| 2 | Bigger Belly | Passive | +1 maximum Appetite. | 2: +2 in total. 3: +4 in total. |
| 3 | Food Fiend II (upgrades 1) | Passive | Cody eats 1 bite at a time again, and keeps the bonus. | |

**Naturalist Path** (`cody-naturalist`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Water Dog | Passive | +1 Luck when scavenging a tile with a River node. | 2: and [1] more card there. 3: and his scavenges there don't lower Abundance. |
| 2 | Water Dog II (upgrades 1) | Passive | Moving onto a tile with a River node costs Cody no Appetite for himself, alone or leading a Move All. Others still cost the usual extra. | |
| 3 | Water Dog III (upgrades 2) | Passive | Scavenging a tile with a River node costs Cody no Energy. | 2: and his first River scavenge each day doesn't use his action. |

## Grandpa Sherman: Leader, Trekker, Hardy (Introvert), new

**Leader Path** (`sherman-leader`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Tank Butt | Passive | Sherman's Move All can bring hikers who already acted this phase, for [1] extra Appetite each. | 2: a [25%] chance each that it's free. 3: [50%]. 4: [75%]. 5: always free. |
| 2 | Tank Butt II (upgrades 1) | Passive | Bringing hikers who haven't acted costs no extra Appetite. | |
| 3 | Tank Butt III (upgrades 2) | Passive | Each hiker he brings who already acted has a [15%] chance to get another action. | 2: [25%]. 3: [50%]. |

**Trekker Path** (`sherman-trekker`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Trespasser | Passive | Moving alone, Sherman can cross to a tile next to him with no line, for [3] extra Appetite. | 2: [2]. 3: [1]. 4: no extra. |
| 2 | Trespasser II (upgrades 1) | Passive | Moving alone, a [15%] chance not to set off the challenge where he lands. | 2: [25%]. 3: [50%]. |
| 3 | Trespasser III (upgrades 2) | Passive | His Move All can cross where there's no line too, bringing the others. | |

**Hardy Path** (`sherman-hardy`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Day Napper | Passive | Sherman can Sleep in the Morning, for +[1] Energy. | 2: +[2]. |
| 2 | Day Napper II (upgrades 1) | Passive | He can Sleep in the Afternoon too, for the same Energy. | 2: +[1] more in the Afternoon. |
| 3 | Day Napper III (upgrades 2) | Passive | After sleeping in the day, he's Refreshed for [1] phase. | 2: [2] phases. |

Day sleep gives these set amounts, with or without a shelter *(Claude's reading)*. The old `dayNapper` utility trait stays for locked hikers.

## Pearl: Trekker, Scavenger, Entertainer (Wanderlust), new

**Trekker Path** (`pearl-trekker`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Wanderer | Passive | While Pearl is alone on her tile, night events are [25%] less likely to hit her. | 2: [50%]. 3: never. |
| 2 | Wanderer II (upgrades 1) | Passive | Leaving a tile she shares with another hiker for a tile with nobody on it costs [1] less Appetite. | |
| 3 | Wanderer III (upgrades 2) | Passive | That move doesn't use her action, but she can't spend the action on another move. | |

**Scavenger Path** (`pearl-scavenger`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Pirate | Passive | On a tile with a River node, each card Pearl is dealt is [5] percentage points more likely to be an Item find. | 2: [10]. 3: [25]. |
| 2 | Pirate II (upgrades 1) | Passive | The same on a tile with any node. | |
| 3 | Pirate III (upgrades 2) | Passive | Items Pearl finds by scavenging are always Quality 4. | 2: Quality 5. |

**Entertainer Path** (`pearl-entertainer`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Pharaoh | Passive | +1 Luck while at least 3 other hikers are on her tile. | 2: at least 2. 3: at least 1. 4: always. |
| 2 | Pharaoh II (upgrades 1) | Passive | While Pharaoh's Luck is on, she sees 1 more card when scavenging. | |
| 3 | Pharaoh III (upgrades 2) | Passive | While Pharaoh's Luck is on, every hiker on her tile gets +1 Luck too. | 2: and Pharaoh gives Pearl +2 Luck. |

## Scarlet: Entertainer, Hardy, Follower (Extrovert), new

**Entertainer Path** (`scarlet-entertainer`). Uses Sit by the Fire (`39`, section 22).

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Fiery | Passive | When Scarlet sits by the fire, a [45%] chance that everyone sitting there gets +1 more Morale. | 2: [75%]. 3: always. 4: +2 instead of +1. |
| 2 | Fireside *(Claude's name)* | Passive | Scarlet also counts as sitting by the fire on each tile next to her, so a hiker sitting alone there gets the 2-or-more Morale. | 2: and when she gains Morale by the fire, every hiker on her tile gains it too, sitting or not. |
| 3 | Fire Keeper *(Claude's name)* | Passive | Sitting by the fire doesn't use Scarlet's action. | |

**Hardy Path** (`scarlet-hardy`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Beggar | Passive | When another hiker on Scarlet's tile eats, a [25%] chance she gains +1 Appetite. | 2: [50%]. 3: always. 4: +2. |
| 2 | Beggar II (upgrades 1) | Toggle | On: Beggar. Off: she gains Energy instead of Appetite. | |
| 3 | Beggar III (upgrades 2) | Toggle | Whatever Scarlet gains by begging, Cody and Duke on her tile gain too. | |

**Follower Path** (`scarlet-follower`)

| Tier | Step | Kind | What it does | Levels |
| --- | --- | --- | --- | --- |
| 1 | Red Pack | Passive | Being brought along by Cody's or Duke's Move All costs [1] less Appetite for Scarlet. | 2: and the mover gains +1 Morale. 3: and the mover is Sated for a phase. |
| 2 | Red Pack II (upgrades 1) | Passive | Being brought along by Cody or Duke doesn't use Scarlet's action. | 2: and she's Energized for a phase. 3: Refreshed for a phase instead. 4: and Motivated for a day *(Claude's reading: on top of Refreshed)*. |
| 3 | Red Pack III (upgrades 2) | Passive | Red Pack works with anyone's Move All, not just Cody's or Duke's. | |

---

## Tests

- Every hiker with trees has 3 trees of 3 steps, valid classes, a morale type, and unique step ids.
- A level press costs 1 point and raises one step. An upgrade keeps the earlier step's level, and that step can still be pressed (rule 3).
- Quality limits: Gdog at Artisan Chef level 1 never crafts Tier II food above Quality 2, Efficient Crafter III or not.
- Old saves reset trails and refund points.
- The 4 new hikers can be picked; Duke can't.
