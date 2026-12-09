# 58. New hikers' trees, tree changes, unlocks, gem colors, and crafters

This builds on specs 56 and 57, which are merged (PRs #172 to #183, Dec 8).

It comes from Wyatt's notes on the night of Dec 8 (22:29): trees for **Nathan, Mitchell, Leah and Prepared Wink**; new or reworked trees for **Wywee, Madeline, Wyatt, Grandpa Wink and Erin**; special cards, flags and TrailMate colors you **unlock**; **gem** ring colors; hikers in their **party colors in minigames**; **Entertainer** for Morale only; upgrade words that don't assume a maxed step; and help for **crafters**.

His answers to Claude's questions:
- Cards already bought stay.
- A crafter learns the next tier **per hiker, per item type**.
- Skill points: the party level is the least a level-up's wheel gives, **up to 5** ("At level 5 and onward, cap the minimum at 5").
- More gems: **Sapphire, Topaz, Opal and Onyx**, beside his Diamond, Emerald, Ruby and Amethyst.

**Then (Dec 8, 23:26):** Grandpa Wink's new tree replaces his Packer tree ("planner"), not Smith; Strong Starter is meant to make Nathan a strong Black Diamond pick; the rest of Claude's calls stand. And four more: a fire behind the Nightmare card, paddle strokes in Rafting, Snagged Pack's fill-every-cell from Tier III and the answer shown after a fail, and Berry Patch's berries open to anyone (Part F).

Wyatt's own numbers are written plain; Claude's guesses are in [brackets]. Both go in `balance.ts` with `TODO(wyatt)`. Mock-ups are in `docs/mockups/dec9/`; the words are in `58-game-text.md`.

What's in it:
- **Part A: the new hikers** (1 to 4). Nathan, Mitchell, Leah, Prepared Wink.
- **Part B: changes to hikers we have** (5 to 9). Wywee's third tree, Madeline's Therapist, Wyatt's Game Sight, Grandpa Wink's third tree, Erin's third tree.
- **Part C: rules for every tree** (10 to 12). Entertainer is for Morale, upgrade words follow what you've learned, and crafters keep up.
- **Part D: unlocks** (13 to 17). How unlocks work; Golden, Prismatic and the new Nightmare card; flags you unlock; TrailMate colors you unlock.
- **Part E: colors** (18, 19). Eight gem colors; hikers in their party colors in minigames.
- **Part F: minigame follow-ups** (20 to 22). Rafting's paddle strokes, Snagged Pack's rules by tier and the answer after a fail, Berry Patch's open berries.
- **The rest** (23 to 27). Saving, numbers, tests, not in this update, decisions.

**Branches, in order, one PR each:**
1. `tree-rules` (10, 11, 12). First, so the new trees are written the new way.
2. `new-hikers` (1 to 4).
3. `tree-changes` (5 to 9).
4. `unlocks` (13 to 17).
5. `gems-and-minigame-colors` (18, 19).
6. `minigame-follow-ups` (20 to 22).

**Before you start:** the `faster-tests` branch (Claude's message to Wyatt, Dec 8) should be merged. If it isn't, make it first.

---

# Part A: the new hikers

The four lose `wip` when their trees are in (`DESIGNED_HIKERS`). Each tree's steps are written with the tree kit (`step`, `lv`, `upgrades`, `changed`), like Madeline's in `treesDec5c.ts`, in a new `treesDec9.ts` with its effects in `effectsDec9.ts`. Their old `slots` go (as Prepared Wink's comment already asks). A "level" below is pressing a learned step again; the step's tier sets its cost as for every tree.

**How to read the tables:** each row is a step: its tier, its name, what kind it is, and its words at Level 1, then what each next level changes.

## 1. Nathan "The Singer"

Classes: **Entertainer, Hardy, Smith** (one a tree). Morale type: [Extrovert] (Claude's call).

**Tree 1, Entertainer: Singer**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Singer | usable | "Once a day, for 2 Energy, every hiker on Nathan's tile gains 1 Morale." | 1 Energy · once every 2 phases · free (no Energy) · once a phase |
| II | Choir (upgrades Singer) | usable | "…every hiker on Nathan's tile gains 1 Morale **for each human there** (Nathan too)." | "If Nathan has 10 or more Morale, they're also Happy for a phase." |
| III | Singer III (upgrades Choir) | usable | "It also reaches hikers on the tiles next to Nathan." | "and gives them +1 Luck for a phase" · "+2 Luck" |

- **Choir:** a hiker on the tile with two humans (Nathan and one more) gains 2. Dogs, cats and plush count as hikers to gain it, not as humans to raise it.
- **Luck for a phase:** the hiker's `luckBonus` (`until`: the end of this phase).
- **Happy** is the condition `happy`, for 1 phase.

**Tree 2, Hardy: Strong Starter**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Strong Starter | passive | "In the first biome, Nathan has +2 max Energy." | "+2 max Appetite" · "+3 max Energy" · "+3 max Appetite" |
| II | Strong Starter II (upgrades it) | passive | "…and what he crafts or scavenges there is +1 Quality." | "+2 Quality" · "and is more often a tier higher" · "and is even more often a tier higher" |
| III | Strong Starter III (upgrades it) | passive | "It also works in the mornings in the second biome." | "and the mornings in the third" · "all day in every biome" |

- **"A tier higher":** his crafting deal's and scavenge's chance of a higher-tier card goes up by [+10] points, then [+20].
- **Black Diamond** is one biome, so its areas count as biomes here: The Ashes is the first, The Embers the second, The Blaze the third. Endless loops count as the third. (Wyatt: "He is meant to be a strong Black Diamond pick.")
- **When it turns off** (leaving the first biome, or noon of a morning-only day): his max Energy and Appetite drop back. If he's above the new max, he keeps what he has until he spends it below (Claude's call: nothing is taken).

**Tree 3, Smith: Software Engineer** (tools)

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Software Engineer | passive | "When Nathan crafts a tool, he turns over 2 more cards." | "Tools he crafts are +1 Quality" · "+2 Quality" |
| II | Software Engineer II (upgrades it) | passive | "…and a 35% chance one of the cards he turns over is a tool a tier higher." | 50% · 75% · 100% |
| III | Software Engineer III (upgrades it) | passive | "Every card in his tool deals is more often a tier higher." | "and can be up to 2 tiers higher" · "even more often" |

- **Turning over more cards:** `flips` +2 for tool deals (the deal stays 9 cards).
- **"One of the cards he turns over":** when it hits, one card he turns over is swapped for a random tool of the next tier before it shows. If the deal is already at Tier IV, nothing changes.
- **"More often a tier higher":** the deal's higher-tier chance (`BALANCE.items.craft.higher`, 10%) goes to [25%], then [40%].
- **"Up to 2 tiers higher":** a higher card is a tier higher, or [30%] of the time two (never above IV).

## 2. Mitchell "Cat Lover"

Classes: **Challenger, Moneymaker, Chef** (was Crafter). Morale type: [Homebody] (Claude's call).

**Tree 1, Challenger: Soccer Player**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Soccer Player | passive | "When Mitchell beats a challenge, he gains 1 Appetite." | "and 1 Energy" · "2 Appetite and 1 Energy" · "2 Appetite and 2 Energy" |
| II | Soccer Player II (upgrades it) | passive | "…and after beating a Tier III or higher challenge, he gets another action." | "Tier II or higher" |
| III | Soccer President (upgrades it) | passive | "Every hiker on Mitchell's tile is a Soccer Player too." | "Every hiker, wherever they are." |

- **"Beats":** passes a challenge (a minigame, a cost card he pays, a trial). Not opportunities.
- **Another action:** a `freeAction` event, as Erin's Instructor gives.
- **Soccer President:** the others get Tier I's gains at Mitchell's level, and Tier II's extra action if he has it.

**Tree 2, Moneymaker: Customer Service Voice**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Customer Service Voice | passive | "Resources in shops cost Mitchell 1 cap less (never below 1)." | 2 less · 3 less · 5 less |
| II | Customer Service Voice II (upgrades it) | passive | "Items cost less too." | "and blueprints" |
| III | Knows a Guy | passive (new) | "The first time Mitchell visits a merchant in each biome, one random item there is free." | "and 1 free refresh at every merchant" · "2 free refreshes" |

- **"Shops":** the ranger stations' trading post and the merchants (`merchantBuy`), when Mitchell is the one buying.
- **Free item:** marked `FREE` on the merchant's shelf until he takes it or leaves the biome.

**Tree 3, Chef: Wine Tasting**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Wine Tasting | grant + passive | "Mitchell knows how to make Wine, and his Wine is +1 Quality." | "+2 Quality" · "With 10 or more Morale, his Wine is always Quality 5" · "8 or more Morale" |
| II | Wine Tasting II (upgrades it) | passive | "His Wine is Lucky 75% of the time and Unlucky 25%, and gives +2 Morale." | "always Lucky, and +1 Energy" · "+3 Morale" · "+2 Energy" |
| III | Wine Tasting III (upgrades it) | passive | "His Wine sells for 3 more caps." | 5 more · 7 more |

- **Knowing Wine:** the Wine blueprint (`grant`), as other grant steps give blueprints.
- **"His Wine":** Wine Mitchell crafted. Items don't remember their maker yet: add `madeBy?: HikerId` to `ItemInstance`, set when an item is crafted. Whoever drinks his Wine gets these effects.
- **Tier II** replaces Wine's own Lucky or Unlucky roll with its odds; the Energy is on top of Wine's.

## 3. Leah "The Short One"

Classes: **Follower, Support, Entertainer**. Morale type: [Ambivert] (Claude's call).

**Tree 1, Follower: Short**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Short | passive | "Bringing Leah in a Move All costs the mover no Appetite for her." | – |
| II | Tiny | toggle (new) | "When on: a 15% chance Leah isn't part of a challenge." | 25% · 35% · 50% |
| III | Short II (upgrades Short) | passive | "Being brought in a Move All doesn't use Leah's turn." | "She can be brought even after her turn" · "and gets another action after being brought" |

- **Tiny:** when the party lands on a challenge, roll for Leah. On a hit, she sits it out: no pass, no fail, no XP from it. If she's alone, the challenge doesn't trigger at all (it stays on the tile, unrevealed if it was). A toggle, since sitting out also means missing its XP.
- **"Another action":** `freeAction`, once a phase at most.

**Tree 2, Support: Chiropractic Assistant**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Chiropractic Assistant | usable | "Once a biome, for 4 Energy, Leah removes a bad condition from a hiker on her tile." | 3 Energy · 2 Energy · 1 Energy |
| II | Chiropractic Assistant II (upgrades it) | usable | "Once a day." | once every 2 phases · once a phase |
| III | Chiropractic Assistant III (upgrades it) | usable | "She can use it on herself." | "It works on every hiker on her tile at once." |

- **A bad condition:** she picks which (a small picker, as Therapist's). Bleeding included.

**Tree 3, Entertainer: Acts of Service**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Acts of Service | usable | "For 2 Energy and her turn, a hiker on Leah's tile gains 1 Morale." | 2 Morale · 1 Energy · 3 Morale |
| II | Acts of Service II (upgrades it) | usable | "It doesn't use her turn, but once a day." | once a phase |
| III | Acts of Service III (upgrades it) | usable | "It's free." | "and every other hiker on her tile has a 50% chance of 1 Morale" |

## 4. Prepared Wink

Classes: **Leader, Scout, Crafter** (was Scout). Morale type: Grandpa Wink's. His trees have **four tiers**, as Wyatt wrote them.

**Tree 1, Leader: Coming Prepared**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Coming Prepared | passive | "When Wink moves (or Moves All) onto a tile with a revealed challenge, he gains 2 Energy." | "A Move All onto a challenge costs 1 less Appetite" · 2 less · 3 less |
| II | Coming Prepared II (upgrades it) | passive | "Landing on a minigame challenge, the first Prepare cost is free." | the first two · the first three |
| III | No One Left Behind | passive (new) | "Moving All onto a challenge: hikers who fail aren't sent back." | "and lose 1 less Energy" · "and 1 less Appetite" · "and 1 less resource" |
| IV | No One Left Behind II (upgrades it) | passive | "Hikers who fail a challenge Wink moved them to still get half its XP." | "all its XP" |

- **Prepare costs:** the challenge pop-up's Prepare rows; "free" means that row costs nothing (the first ones picked, in the order picked).
- **No One Left Behind** covers hikers Wink brought in that Move All, and Wink.
- **"1 less":** each of a fail's losses, never below 0.

**Tree 2, Scout: Always Prepared**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Always Prepared | usable | "Once a day, for 2 Energy, Wink reveals a challenge on a connected tile. It doesn't use his turn." | 1 Energy |
| II | Always Prepared II (upgrades it) | usable | "…and its Tier." | twice a day · once a phase |
| III | Always Prepared III (upgrades it) | usable | "It reveals every challenge on the tiles next to him." | "within 2 tiles" |
| IV | Always Prepared IV (upgrades it) | usable | "A 15% chance to lower each challenge it reveals by a Tier." | 25% · 35% · 45% |

- **Revealing a challenge:** as Wyatt's Game Sight and the reveal opportunities do (`revealed` on the tile). A tile with no challenge says "No challenge here."
- **Lowering a Tier:** the tile's challenge tier goes down 1 (never below I), shown with a small down arrow.

**Tree 3, Crafter: Follows the Instructions**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Follows the Instructions | passive | "Items Wink crafts from a blueprint are +1 Quality." | **repeatable:** "Learn a random Tier I blueprint." |
| II | Follows the Instructions II (upgrades it) | passive | "…+2 Quality, and the blueprint's recipe drops its last resource." | **repeatable:** a random Tier II blueprint |
| III | Follows the Instructions III (upgrades it) | passive | "…+3 Quality, and drops its last 2 resources." | **repeatable:** a random Tier III blueprint |
| IV | Follows the Instructions IV (upgrades it) | passive | "Items he crafts from blueprints are always Quality 5, and using a tool gives him a random resource." | – |

- **Repeatable levels:** as Tinkerer does today (Grandpa Wink's Packer tree, going in 8: a `grant` step with many identical levels, each pressing learning one more blueprint). Each press learns a blueprint he doesn't know, of that tier; with none left, the button says `ALL KNOWN` and greys. Here the repeat is a step's later levels, after its first level's Quality.
- **Dropping resources:** the recipe's last spaces go (never below 1 space).
- **"Using a tool":** a tool's use (one of its uses), from any of the tool's actions.

---

# Part B: changes to hikers we have

## 5. Wywee: a third tree

Wywee's classes become **Trekker, Controller, Scout**.

**Tree 3, Scout: Hike and Seek**

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Hike and Seek | passive | "Moving from a tile with other hikers to one with none costs Wywee no Appetite." | "and he gains 1 Energy" · "and 1 Appetite" |
| II | Hike and Seek II (upgrades it) | passive | "Hikers moving onto a tile where Wywee is alone pay no Appetite." | "even if others are there too" |
| III | Seeker | usable (new) | "Once a day, Wywee learns whether a connected tile has a challenge. It doesn't use his turn." | "and its Tier" · "once a phase" |
| IV | Seeker II (upgrades Seeker) | usable | "It checks every connected tile at once." | "and reveals the challenges" |

- **Seeker's answer:** a mark on the tile, `!` (a challenge, and its Tier from Level 2) or `–` (none), until the challenge is revealed or the tile is left behind. At Tier IV Level 2 the challenges are revealed outright.

## 6. Madeline: Therapist reworked

Her **Support** tree (`madeline-support`) becomes Wyatt's. Points spent on the old steps come back (as every rework does; see 23).

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Therapist | passive | "Each phase, every hiker on Madeline's tile has a 15% chance not to lose Morale to their Morale type." | 25% · 35% · 45% |
| II | Therapist II (upgrades it) | passive | "At the same chance, each also gains 1 Morale." | the chance is 55% · 65% · "and they're Inspired" |
| III | Therapist III (upgrades it) | passive | "At the same chance, each bad condition on them (not Bleeding) is 1 phase shorter." | 2 phases shorter |

- **One chance for all of it:** Tier I's chance, raised by Tier II's levels. Each hiker rolls once a phase; a hit does everything she has learned (no loss, the Morale, Inspired, the shorter conditions).
- **"Inspired":** the condition `inspired`, for [1] phase.

## 7. Wyatt: Game Sight reworked

His **Scout** tree (`wyatt-scout`) becomes:

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Game Sight | passive | "Each phase, a 25% chance each minigame challenge next to Wyatt is revealed." | 50% |
| II | Game Sight II (upgrades it) | passive | "…up to 2 tiles from Wyatt." | 3 tiles |
| III | Game Sight III (upgrades it) | passive | "…a 75% chance." | "every one is revealed" |

The old Tier III (cost cards and opportunities) goes; its points come back.

## 8. Grandpa Wink: a new third tree

**Wyatt:** "Grandpa's Tree 3 is replacing planner, not the Smith tree." His **Packer** tree (Prepper, Tinkerer, Prepper II) goes; the shelter tree Erin has (`crafts(...)`, `'shelters'`) takes its place. His classes become **Leader, Smith, Architect**. Points spent on the Packer steps come back (23).

| Tier | Step | Level 1 | Next levels |
|---|---|---|---|
| I | Artisan Architect | "Wink can craft Tier II shelters at Quality 2 or less." | Quality 3 or less · any Quality |
| II | Experienced Architect (upgrades it) | "…Tier III shelters at Quality 2 or less." | 3 or less · any |
| III | Master Architect (upgrades it) | "…Tier IV shelters at Quality 2 or less." | 3 or less · any |

These are `BALANCE.trails.qualityLimit` (2, 3, 5), as Erin's. Prepper's effects (`onBiomeStart` reveal) and its numbers go with it (`B.prepper`, `B.prepperII`), unless another hiker uses them.

## 9. Erin: her third tree reworked

Her **Support** tree (`erin-support`): Chatter and Chatter II go (points back); Instructor stays, changed.

| Tier | Step | Kind | Level 1 | Next levels |
|---|---|---|---|---|
| I | Recycler | passive | "When Erin uses a tool, she gets a random resource back." | "A tool's last use gives one more." |
| II | Recycler II (upgrades it) | toggle | "When on, Recycler gives only resources from the tool's Tier I recipe; when off, any resource." | "When on, one more." |
| III | Instructor | usable | "Once a day, for 4 Morale, another hiker gets another action." | 3 Morale · 2 Morale |

- **"Another hiker":** any other hiker (Wyatt's words don't say her tile, so anywhere; Claude's reading).
- **A tool's Tier I recipe:** the general recipe's key and accent resources for that tool type at Tier I.

---

# Part C: rules for every tree

## 10. Entertainer is for Morale

**Wyatt:** "The entertainer class should only be those that affect morale--so trees like Pharoah should be support and not entertainer."

| Tree | Now | Morale? | Becomes |
|---|---|---|---|
| Ellie: Singer | Entertainer | yes | Entertainer |
| Pearl: Pharaoh | Entertainer | no (Luck) | **Support** |
| Scarlet: Fiery | Entertainer | yes | Entertainer |
| Hershal: Peacekeeper | Entertainer | yes | Entertainer |
| Nathan: Singer (new) | Entertainer | yes | Entertainer |
| Leah: Acts of Service (new) | Entertainer | yes | Entertainer |

- **Pearl's classes** become Trekker, Scavenger, **Support**.
- **Showqueen Gdog** still has slots (no trees); her Entertainer stays until she gets trees.
- **A test** keeps it so: every Entertainer tree has a step that changes Morale.

## 11. Upgrade words follow what you've learned

**Wyatt:** "Trait Tier upgrades and upgrade text should not assume the player has maxed out the previous perk."

- **Today:** an upgrade step's words are written with the step below at its top level (`therapyII` uses `THERAPY_TOP`, and so on: the `_TOP` constants). The game itself already uses the learned level (`atLv`), so **only the words are wrong**.
- **The fix:** a step's words can be built from the levels the hiker has learned. `TrailStep.text` and each level's `text` may be a function, `(lv: (stepId: string) => number) => string`, called with the hiker's learned levels (a step not learned counts as Level 1).
  - The Skill Trails window, its tooltips, the level-up preview and the trail log call it with that hiker's levels.
  - `changed` (the highlighted words) is worked out from the text before and after, as now.
- **The sweep:** every upgrade step that reads `_TOP` (about 136 upgrade steps across `trees*.ts`) changes to read the learned level. The new trees in this spec are written that way from the start.
- **A test:** a hiker with Psychologist at Level 1 sees Psychologist II's words with Level 1's XP; at Level 3, with Level 3's.

## 12. Crafters keep up

**Wyatt:** "Crafters aren't able to keep up with the tiers of items, when scavengers can more reliably find them while scavenging. Let's give more skill points overall… and let's figure out more ways for crafters to learn the recipe to craft higher tier items more reliably (maybe after they craft 5 items of that tier, they learn the recipe for the next tier?)"

### 12.1 More skill points

- **A level-up's wheel gives at least `min(the level reached, 5)` points.** A roll that lands lower gives that instead; the wheel shows the landed number crossed out and the new one (`2 → 4`).
- Bonus XP and the free trinket still roll again, as now.
- **About the points by level** (the expected points from each level-up, without Wise and rerolls):

| Level reached | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---|---|---|---|---|---|
| Now | 1.4 | 1.9 | 1.9 | 2.9 | 2.9 | 3.7 |
| New | 2.1 | 3.0 | 4.0 | 5.0 | 5.0 | 5.0 |

So about 24 points by Level 7, from about 15. (From Level 7 on, every roll gives 5, since the bands there are 3 to 5.)
- **Black Diamond** starts at Level 3 with 6 points, as now.

### 12.2 Learning the next tier by crafting

- **Each hiker counts what they craft, by type and tier,** on this hike (`hiker.crafted[type][tier]`). Blueprint crafts count; trinkets are a type of their own.
- **Five of a tier teach the next:** when a hiker has crafted [5] items of a type at Tier N, they can craft that type at Tier N+1 for the rest of the hike (never above IV). Tier II needs 5 at Tier I, Tier III needs 5 at Tier II, and so on.
- **Their crafting tier** for a type is the highest of: what they've learned this way, their traits (Artisan, Master and the rest), and 1. The Workbench and a catalogue still add 1 on top (never above IV). Quality limits from traits apply only to tiers from traits.
- **On screen:**
  - the craft tab shows each type's count toward the next tier: `TOOLS · 3 OF 5 TO TIER II`;
  - when it's reached: a banner, "{Name} learned to craft Tier II tools!", and the trail log says so.
- **Not in Custom with "Crafting off"** (56's Items tab), naturally.

---

# Part D: unlocks

## 13. How unlocks work

- **Earned once, kept:** an unlock is checked when a hike ends (and when a pass loads), and kept on the pass (`pass.unlocks: string[]`), even if what earned it changes later (a new hiker added to the roster doesn't take the Prismatic flag away).
- **Past hikes count:** a pass that already has a P on Hard earns the Diamond flag the first time it loads. The two new counts (minigame failures and Tier V wins, 17) start from this update; older hikes count as having failed none and won none.
- **Never from Custom or the Gallery** (Wyatt said so for the Nightmare TrailMate; Claude applies it to every unlock).
- **"A P":** a hike graded P or P+ overall (`card.overall`), on that difficulty or harder (Easy, Medium, Hard).
- **In the shop:**
  - a locked item shows dimmed with a lock, `LOCKED`, and what earns it ("A P on Hard or harder"), with progress where there is a count ("Tier V wins: 12 of 20");
  - once earned, its price, and a `NEW` tag until it's looked at;
  - a pass notice on the menu: "Unlocked in the shop: {thing}. You earned it: {how}."
- **Already bought stays:** anything a pass bought before this update stays (Wyatt). Only new purchases need the unlock.

## 14. Card art: Golden, Prismatic, and Nightmare

Mock-ups: `cards-unlocks-devices.png` (the three cards, their portraits in the game, and the TrailMate colors) and `nightmare-card.gif`.

| Card | Earned by (for that hiker) | Then costs |
|---|---|---|
| **Golden** | a P on any difficulty with them in the party | 120 golden caps (as now) |
| **Prismatic** | all 3 of their repeats collected (they've left the packs) | 10 prismatic caps (as now) |
| **Nightmare** (new) | summiting Black Diamond with them in the party | [12] prismatic caps |

- **In the party** means they started the hike in it (a hiker who left partway counts; Claude's call).
- **The Card Art tab:** each version's button shows its lock and what earns it, with progress for Prismatic (`REPEATS 2 OF 3`).
- **The starters join the packs** (Wyatt: "This also means we'd have to add the starting characters to the card pool as well"): Wyatt, Mom, Ellie, Finn, Gdog, Grandpa Wink, Cody, Grandpa Sherman, Pearl and Brutus can now come out of packs. They're owned, so they always come out as **repeats** (they pay their repeat reward, as 56 §23), until their 3rd, when they leave the packs and their Prismatic card can be earned.
  - Their rarity: [Common] (1 golden key), so their repeats pay Common's.
  - A pack's "at least one hiker you don't have" rule still counts only hikers the pass doesn't own.
- **If Black Diamond proves too hard** (Wyatt's fallback): `BALANCE.unlocks.nightmareCard.rows`, off (`null`) for now. Set it to a number and climbing that many rows of Black Diamond with them also earns it.

## 15. The Nightmare card

- **The paper:** near-black and deep red, crossed by thin red cracks like cooling lava, with red glows in two corners. It breathes slowly ([3.4] s, brighter and back).
- **The engraved panel:** black-red, with a red inner line.
- **The window: fire, in place of the mountains and trees** (Wyatt: "when it's the nightmare card we can also get rid of the old mountains/tree background and replace it with that"). The watercolor is hidden; behind the portrait, a dark red pixel fire burns up from the bottom of the window.
- **A subtle fire behind the whole card** (Wyatt: "add an animated subtle red fire background to it"): the same fire, fainter, burns up the paper from the bottom edge, showing in the margins around the panels and the window.
- **The fire** (the mock-up's `useFire` in `zzUnlocks.tsx`): the classic pixel fire. A grid of heat values, the bottom row kept hot; each frame every cell takes the heat of the cell below it, less 0 or 1 at random, drifting a cell sideways at random; the heat picks one of [17] reds, from clear through maroon and crimson to orange (no yellow or white, so it stays red). Drawn on a small canvas, scaled up crisp (`image-rendering: pixelated`):
  - **the window:** [64 × 44] cells, the bottom at heat [10] of 16, [90%] strong: flames reach about halfway up and the portrait stays clear;
  - **the paper:** [60 × 90] cells, heat [14], [50%] strong, `screen` blend, under the panels;
  - [18] frames a second (every [55] ms); still under reduced motion (one frame).
- **Only one at a time:** the fire runs only while a Nightmare card is on screen (the Card Art tab, a pack reveal); in-game portraits don't burn.
- **The portrait is red**, the way Golden's is gold (Wyatt: "makes the character's portrait red"): in grays under a red-to-crimson wash (`color` blend, masked to the portrait, as the Prismatic portrait's rainbow), with a dark edge and a red glow.
- **Header and footer:** ember-colored letters with a red glow; the footer reads `· NIGHTMARE`.
- **Name band:** black to deep red, red lines above and below, the name pale pink with a red glow.
- **Ribbon:** `NIGHTMARE`, black-red. **Medallion:** red.
- **Embers:** [7] small sparks rising from the bottom and fading ([3.2] s, staggered). The card's sparkles turn ember-red.
- **The postmark** turns red too.
- **Reduced motion:** still; no embers; the fire is one still frame.
- **In the game** (as Golden and Prismatic, 56 §21.2): with the Nightmare card shown, the hiker's portrait is red everywhere, with a red edge and glow on frames and a soft red glow from below; tokens keep the red and the edge.
- **The CSS:** `mockups/tools/zzUnlocks.tsx` (its `.nm` and `.pn` rules, and `tintOver` with the `ptn` class) goes into `HikerCard.module.css` (`[data-foil='nightmare']`) and `HikerPortrait.module.css`. `Foil` gains `'nightmare'`.

## 16. Flags you unlock

Mock-up: `flags-unlockable.png` (and the preview artifact).

| Flag | Earned by | Then costs | Moves |
|---|---|---|---|
| **Golden** (a white star on gold) | a P on Medium or harder | [150] golden caps | a gleam sweeps across |
| **Diamond** (a white gem on ice blue) | a P on Hard or harder | [6] prismatic caps | the gem twinkles, a glint passes |
| **Black Diamond** (the black diamond on white) | summiting Black Diamond | [8] prismatic caps | still |
| **Prismatic** (rainbow stripes) | every hiker unlocked (all that aren't WIP, at the time) | [10] prismatic caps | the rainbow flows |

- Their patterns and new letters are in `mockups/tools/unlock-flags.ts.txt`; their motion in the preview page's `FLAG_ANIM` (`goldFlag`, `diamondFlag`, `prismFlag`).
- `FlagDef` gains `unlock?: UnlockId`.

## 17. TrailMate colors you unlock

| Color | Earned by | Then costs |
|---|---|---|
| **Prismatic** (as now) | every minigame unlocked: every minigame tile in the Gallery open (the pass has met every game: `record.metGames`, as the Gallery's grid opens them) | [6] prismatic caps (as now) |
| **Golden** (new) | summiting a hike on Medium or harder **with no minigame failed** by anyone | [150] golden caps |
| **Nightmare** (new) | **20 Tier V minigames beaten**, across hikes (not the Gallery, not Custom; the same game can count again) | [10] prismatic caps |

- **The new counts:**
  - each hike counts its minigame failures: any hiker failing a minigame challenge (`PastHike.minigameFails`);
  - the pass counts Tier V minigame challenges the party beat (`record.tierVWins`): one a challenge, when at least one hiker passed it.
- **Their looks** (from the mock-up): Golden, a gold shell in several shades on the diagonal (as Prismatic's) with a gleam sweeping across every [2.6] s; Nightmare, a black-red shell with a red glow that breathes ([3.4] s), red buttons and a red `TRAILMATE`. Their numbers are in `zzUnlocks.tsx` (`GOLDEN`, `NIGHTMARE`).
- `DeviceColorId` gains `'golden'` and `'nightmare'`.

---

# Part E: colors

## 18. Gem colors

Mock-ups: `gem-colors.png`, `gem-colors-try.png`, and the preview artifact.

**Wyatt:** "Let's add animated gem colors to the hiker rings, that give a shine effect like gold. We could add Diamond, Emerald, Ruby, Amethyst," and then Sapphire, Topaz, Opal and Onyx.

| Color | Still shade | Its five facets, light to dark |
|---|---|---|
| Diamond | `#d8f3ff` | `#ffffff` `#e6f8ff` `#b9e3f7` `#8cc4e2` `#5f9cc4` |
| Emerald | `#2bb673` | `#b9f5d4` `#4fd08f` `#1f9d5c` `#127443` `#0a4d2c` |
| Ruby | `#d6203f` | `#ffc2cc` `#f2506a` `#d6203f` `#a0122c` `#62091b` |
| Sapphire | `#2a5fd6` | `#c4d8ff` `#5b8cf2` `#2a5fd6` `#1a3fa0` `#0d2463` |
| Amethyst | `#9a4fd6` | `#ecd3ff` `#c08af2` `#9a4fd6` `#6f2aa8` `#431a6b` |
| Topaz | `#f2a33a` | `#fff1c4` `#ffd27a` `#f2a33a` `#c9761c` `#8a4a0e` |
| Opal | `#e8eef6` | milky white with pink, blue, green and gold flecks, its hues slowly turning ([5] s) |
| Onyx | `#2a2730` | `#8a8494` `#4a4552` `#2a2730` `#18161c` `#0b0a0d` |

- **The look:** cut facets (a conic gradient of the five), with a white gleam sweeping across every [2.8] s.
- **The shine** (56 §19.1): all eight have it (the glint round the ring, the sparkles, the gleam on tags and frames, the glint on the Party Color flag), as Gold, Holographic and Prismatic.
- **Price:** [6] prismatic caps each (Claude's call, like Gold).
- **The order:** after Trippy, before Gold: … Trippy, Diamond, Emerald, Ruby, Sapphire, Amethyst, Topaz, Opal, Onyx, Gold, Holographic, Prismatic.
- **Dark words** on Diamond, Opal and Topaz (`light: true`).
- **On the Party Color flag:** facets by pixel, and the glint band; Opal's hues turn.
- **Reduced motion:** the facets, still.

## 19. Hikers in their party colors in minigames

**Wyatt:** "If possible, could we also have the hiker colors in minigames match their new party colors. Even with the animated effects if possible. If not just a still effect."

Mock-ups: `minigame-colors.png` (Rope Swing and Berry Patch with gem shades) and `minigame-colors.gif` (Fiery, Gold and Prismatic hikers moving through their colors).

- **Every minigame draws a hiker's color from `MinigameHiker.color`:** in a hike that's already their player color's still shade (`selection.ts`). Check every path:
  - **The Gallery:** its hikers take the pass's spot colors, in spot order (today they use the art's own `HIKER_COLORS`).
  - **The testing tab** and `#debug-minigame`: the four default colors, in order.
  - **Any game** that draws a hiker in a fixed color instead of `hiker.color` (search the games for `HIKER_COLORS` and hard-coded hiker colors) changes to `hiker.color`.
- **Animated colors move:** `MinigameHiker` gains `colorId`. A hook, `useMinigameColor(hiker)`, gives the color to draw this frame:
  - **solids:** the shade;
  - **animated colors:** a few keyframes from the color's look, stepped about [6] times a second (Fiery: dark red, red, orange, gold and back; Prismatic: the rainbow; and so on: each color's `keys` in `playerColors.ts`);
  - **shine colors** (the gems, Gold, Holographic, Prismatic): the shade, with a flash of their light facet every [2.6] s;
  - **reduced motion:** the shade.
- **Tinted sprites** (`useHikerSprites`) tint once per keyframe and cache them, so moving colors cost no more than a few extra tints.
- **Where it shows:** the hiker's figure or sprite, their badge and row in the bottom panel, their marks in the game (Berry Patch's berries, Snagged Pack's sockets where a game uses the hiker's color, and so on).

---

# Part F: minigame follow-ups

Three of spec 57's games, after Wyatt played them (Dec 8, 23:26).

## 20. Rafting: paddle strokes

**Wyatt:** "The new rafting game is much better--what if instead of fluid left and right movement though, we made it so that pressing A or (left) continuously moves the raft left, and d (or right) continuously moves it right. That way, to thread the small gaps, the player would have to rapidly press A and D together, like a real raft."

- **Each press is a paddle stroke:** pressing A (or ←) pushes the raft left, D (or →) right: each press adds [45] scene units a second of sideways speed that way (up to [150]).
- **The raft keeps going:** it doesn't stop when you let go. Its sideways speed fades only slowly ([0.35] a second, so it keeps most of it for a couple of seconds), and the current still nudges it toward the middle ([8] a second², as now). To stop or turn, stroke the other way.
  - So threading a narrow gap means quick strokes back and forth, A, D, A, D.
- **Holding a key** is one stroke (no repeat): tap again for another.
- **Banks:** reaching a bank stops the sideways speed (a bump, no harm).
- **Rapids:** strokes are [30%] weaker in them (as steering is now).
- **Touch:** a tap on the left or right half of the scene is a stroke that way; drag-to-steer goes.
- **On screen:** each stroke shows the paddle dipping on the side it pushes from (the right side to go left) with a small splash, and plays `raft.paddle`.
- **Under the hood:** `steer` (held direction) becomes `stroke(s, dir)`; `vx` keeps its value between frames; `BALANCE.minigames.rafting.steer` becomes `stroke: { push: [45], max: [150], fade: [0.35], current: 8, rapids: [0.3] }`.
- **The bot** strokes toward the middle of the widest way ahead, never more than [6] strokes a second.
- **The pop-up's steering row:** `PADDLE` · A D · or ← → · or tap a side of the screen. The hint: `TAP A OR D TO PADDLE · THE RAFT KEEPS DRIFTING`.

## 21. Snagged Pack: fill from Tier III, and the answer after a fail

**Wyatt:** "let's make it so that the rule that every space needs to be filled starts at Tier 3 and up, since Tier 5 is great but tier 3 is still slightly too easy. Let's also make it so that when a hiker fails, it briefly shows them the correct answer."

- **Fill every cell from Tier III:**

| Tier | Board, pairs | Marked spots | Colored spots | MAX | MIN | Fill every cell | Clock |
|---|---|---|---|---|---|---|---|
| I | 5×5, 4 | 2 | – | – | – | – | 40 s |
| II | 6×6, 5 | 2 | 2 | – | – | – | 50 s |
| III | 7×7, 6 | – | 2 | 1 | – | **yes** | 60 s |
| IV | 7×7, 7 | – | 2 | 1 | 1 | **yes** | 70 s |
| V | 8×8, 8 | – | 2 | 1 | 1 | yes | 80 s |

  Marked spots (the rings) go from Tier III, as at Tier V: filling every cell covers them.
- **The answer after a fail:** when a hiker runs out of time, their ropes fade and the board's answer draws in, each pair's rope sliding along its path in turn ([0.25] s each), under a banner `HERE'S HOW IT GOES`. It stays [2] s more, then the next hiker's board comes. About [3.5] to [4] s in all.
  - The answer is the one the board was made from (every board has one, 57 §9.2).
  - Not after a pass (they found one).
  - The bot's fails show it too.

## 22. Berry Patch: any hiker picks any berry

**Wyatt:** "each hiker should still be able to collect any hiker's color, the only difference is who fails should they get caught. Let's also make it like Rock climbing--when a hiker is caught, their colored berries each randomly change into another hiker's colors, so it's a bit easier for them to pass. If all of a hiker's berries are collected, take them out of the pool, so they can no longer fail. If they're currently active, switch them to the next hiker."

This replaces 57 §4.1's "a hiker picks only their own color".

- **Anyone picks any berry:** the hiker playing picks up every berry they walk over. Each counts for the hiker whose color it is (`picked[owner]`), whoever picked it.
- **Goals** stay as 57 §4.1 (the tier's share of each hiker's own berries, fixed at the start).
- **Reaching a goal takes a hiker out:** the moment a hiker's count reaches their goal, they **pass** and leave the pool: they can't fail any more (not by a catch, not by the clock), and they don't need a turn. A hiker filled by someone else's picking never has to play.
  - **If it's the hiker playing**, the turn goes to the next hiker still in the pool (they start at the start, the bears back in the den, as now).
- **A catch:** the hiker playing is caught, so **they fail** and leave the pool. Every berry still on the ground in their color changes, one by one at random, to the color of a hiker still in the pool, as Rock Climbing's holds do when a climber is out (each blinks from the old color to the new over [0.6] s). The next hiker in the pool starts.
- **A passed hiker's leftover berries** change the same way (Claude's call, so they still help someone); with no one left in the pool, nothing changes.
- **The clock:** one for the party, as 57 §4.2. Time's up: everyone still in the pool fails.
- **The end:** when the pool is empty.
- **The black bear** eats only spares, as now, counted by color as they are at that moment (after any change).
- **On screen:** each hiker's row says `NOW · 9 OF 14`, `WAITING · 4 OF 14` (others may have picked some of theirs), `PASSED`, `CAUGHT`; a hiker who passes from someone else's picking gets a small `PASSED!` pop over their row and a chime.
- **The bot** picks the nearest berries of the hiker closest to their goal, then any.
- **The pop-up's text** (57 game text, changed): "Pick berries before the bears catch you, and before the clock runs out. **Each berry counts for the hiker of its color,** whoever picks it; fill a hiker's share and they pass. Caught, you fail, and your berries go to the others. Pick up a honey pot and drop it to lure bears away. Stand still in tall grass and the bears walk right past you."

## 23. Saving

- **The hike save** (`SAVE_VERSION`):
  - `hiker.crafted` (12.2), empty for a hike in progress;
  - `ItemInstance.madeBy` (2), missing on items made before;
  - `pastHike.minigameFails`, counted from now (a hike in progress counts from here);
  - **reworked trees** (Madeline's Therapist, Wyatt's Game Sight, Erin's Support, Grandpa Wink's Packer): a hike in progress keeps its hikers' learned steps by id where the id stays; steps that went (Chatter, Chatter II, Prepper, Tinkerer, Prepper II, Game Sight III's old levels, Therapist's old levels beyond the new ones) give their points back to the party.
  - Pearl's tree's class changes; nothing to move.
- **The pass** (`PASS_VERSION`):
  - `unlocks: []`, then checked against Past Hikes at load (13);
  - `record.tierVWins: 0`;
  - owned cards, flags and devices stay (Wyatt).
- **Packs:** the starters joining doesn't change saved packs; unopened packs draw from the new pool when opened.

## 24. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Numbers |
|---|---|
| Nathan | Singer 2→1→0 Energy, once a day → every 2 phases → a phase; Choir +1 a human; Happy at 10 Morale; Luck +1, +2; Strong Starter +2/+3 Energy and Appetite, +1/+2 Quality, higher-tier [+10]/[+20] points; Software Engineer +2 flips, +1/+2 Quality, 35/50/75/100%, higher [25%]/[40%], two tiers up [30%] |
| Mitchell | Soccer +1/+2 Appetite and Energy; another action at Tier III+, then II+; shops −1/−2/−3/−5 caps (never below 1); Wine +1/+2 Quality, Q5 at 10, then 8 Morale; 75/25 Lucky, +2/+3 Morale, +1/+2 Energy; sells +3/+5/+7 |
| Leah | Tiny 15/25/35/50%; Chiropractic 4/3/2/1 Energy, a biome → a day → 2 phases → a phase; Acts of Service 2→1 Energy, 1/2/3 Morale, once a day → a phase, 50% to the others |
| Prepared Wink | +2 Energy; Move All −1/−2/−3 Appetite; Prepare 1/2/3 free; −1 Energy, Appetite, resource; half then all XP; Always Prepared 2→1 Energy, a day → twice → a phase, next tiles → 2 tiles, lower a Tier 15/25/35/45%; blueprints +1/+2/+3 Quality, −1/−2 resources |
| Wywee | +1 Energy, +1 Appetite; Seeker a day → a phase |
| Madeline | 15/25/35/45%, then 55/65%; +1 Morale; Inspired [1] phase; conditions −1/−2 phases |
| Wyatt | Game Sight 25/50%, 2/3 tiles, 75/100% |
| Grandpa Wink | quality limits 2, 3, any (as Erin) |
| Erin | Recycler +1 on a last use, +1 when on; Instructor 4/3/2 Morale, once a day |
| Skill points | at least min(level, 5) |
| Learning tiers | [5] of a tier teach the next |
| Unlocks | Nightmare card [12] prismatic; flags Golden [150] golden, Diamond [6], Black Diamond [8], Prismatic [10] prismatic; TrailMates Golden [150] golden, Nightmare [10] prismatic, 20 Tier V wins; Nightmare card's rows fallback `null` |
| Starters in packs | rarity [Common] |
| Gems | [6] prismatic each; gleam [2.8] s; Opal's hues [5] s |
| Minigame colors | keyframes [6] a second; shine flash every [2.6] s |
| Nightmare card | breathes [3.4] s; [7] embers at [3.2] s; fire: window [64 × 44] at heat [10], [90%]; paper [60 × 90] at heat [14], [50%]; [17] reds; every [55] ms |
| Rafting strokes | push [45], max [150], fade [0.35] a second, current 8, rapids [−30%]; bot ≤ [6] strokes a second |
| Snagged Pack | fill every cell from Tier III; rings only at I and II; the answer: [0.25] s a rope, then [2] s |
| Berry Patch | changing berries blink [0.6] s |

## 25. Tests

- **The new trees:** each step's words and effect at each level (as `hikersDec7.test.ts` does), including:
  - Choir with two humans and a dog on the tile gives each 2;
  - Strong Starter in Black Diamond's Embers counts as the second biome;
  - Software Engineer II at 100% always shows a higher tool among his flips;
  - Mitchell's Wine at 8 Morale (Wine Tasting Level 4) is Quality 5;
  - Customer Service never makes a price 0;
  - Tiny on: in 1000 seeded landings, Leah sits out about 15%;
  - Follows the Instructions' repeat gives a blueprint he didn't know, until none are left;
  - No One Left Behind: a failing hiker Wink brought stays on the tile.
- **The changed trees:** Madeline's chance is one roll for everything; Wyatt's Game Sight III at Level 2 reveals every minigame within 3 tiles; Grandpa Wink can craft Tier II shelters at Quality 2 after Artisan Architect; Erin's Recycler gives a Tier I recipe resource when on.
- **Entertainer:** every Entertainer tree changes Morale; Pharaoh is Support.
- **Upgrade words:** Psychologist II's words follow Psychologist's learned level (1 and 3); no tree file reads a `_TOP` constant in a step's words.
- **Skill points:** reaching Level 3, a roll of 1 gives 3; Level 8, a roll of 3 gives 5; a roll of 5 at Level 8 stays 5.
- **Learning tiers:** 5 Tier I tools let a hiker craft Tier II tools, not Tier II food; with a Workbench, Tier III; never above IV.
- **Unlocks:**
  - a pass with a P on Easy (Duke in the party) can buy Duke's Golden card; without one, can't;
  - a Custom P earns nothing;
  - Prismatic opens at Duke's 3rd repeat;
  - a starter comes out of a pack as a repeat and pays it;
  - each flag and TrailMate opens on its condition, from Past Hikes at load and from a hike's end;
  - a bought card stays owned after the update even if not earned;
  - an unlock stays when its condition stops being true.
- **Gems:** all eight are in the shop in order, priced, with `shine`.
- **Minigame colors:** the Gallery's hikers take the pass's spot colors; a Fiery hiker's color changes between frames; reduced motion holds the shade.
- **Grandpa Wink:** no Packer steps; the Architect tree crafts Tier II shelters; a save with Prepper learned gets its points back.
- **The Nightmare card:** its window has no watercolor; the fire canvas runs only while the card is on screen.
- **Rafting:** one press of D moves the raft right and it keeps moving after the key is up; a press of A then slows it; holding D is one stroke; it stops at a bank; the bot finishes Tier III with a life left in most seeded runs ([80%]).
- **Snagged Pack:** Tier III and IV boards need every cell filled and have no rings; a fail shows the answer, a pass doesn't.
- **Berry Patch:**
  - a hiker picks another's berry and it counts for its owner;
  - a hiker whose goal is reached by someone else passes and never plays;
  - the playing hiker reaching their goal hands over to the next;
  - a catch fails the playing hiker and changes all their berries on the ground to hikers still in the pool;
  - a passed hiker can't fail when the clock runs out.

## 26. Not in this update

- Showqueen Gdog's trees (she keeps her slots and her Entertainer).
- Art for the new hikers' Skill Trails icons, if any are missing (Claude Code lists them).
- Other unlockable things (hats, table skins, covers).

## 27. Decisions (Claude's, for Wyatt to check)

- **Classes:** Nathan Entertainer, Hardy, Smith; Mitchell Challenger, Moneymaker, Chef (not Crafter); Leah Follower, Support, Entertainer; Prepared Wink Leader, Scout, Crafter; Wywee gains Scout; Pearl's Entertainer becomes Support. (Grandpa Wink's Packer becoming Architect is Wyatt's.)
- **Morale types:** Nathan Extrovert, Mitchell Homebody, Leah Ambivert, Prepared Wink as Grandpa Wink.
- **Readings of Wyatt's words:**
  - Choir: each hiker gains 1 for each human there;
  - "Higher tier tools have a 35% chance to be revealed": one of the cards Nathan turns over is swapped for a higher tool;
  - Soccer President shares Mitchell's levels;
  - Tiny: sitting a challenge out means no XP from it, and alone means it doesn't trigger;
  - Coming Prepared's "free" Prepare costs are the first ones picked;
  - Seeker's mark (`!` or `–`) until revealed or left behind;
  - Madeline's three effects share one roll;
  - Erin's Instructor reaches any hiker, not only her tile;
  - the Nightmare card's "beating Black Diamond" is its summit.
- **Unlocks:** none from Custom or the Gallery; a hiker who left still counts as in the party; earned unlocks are kept; old hikes count for P's and summits but not for the two new counts.
- **Prices:** the Nightmare card, the four flags, the two TrailMates, and the gems.
- **Starters' rarity in packs:** Common.
- **Learning tiers:** traits' quality limits apply only to tiers from traits; trinkets count as their own type.
- **Rafting:** a press is one stroke (holding doesn't repeat); the raft's sideways speed fades slowly rather than never; a bank stops it.
- **Snagged Pack:** the rings go from Tier III; the answer's timing.
- **Berry Patch:** a passed hiker's leftover berries change too; the bot's choice.
- **The Nightmare card's fire:** the classic pixel fire, kept red, under the panels on the paper.
