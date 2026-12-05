# New: December 5

The words for everything new in the December 5 update (48-hikers-games-and-gallery.md). They're Claude's first drafts from Wyatt's notes: edit them like the other tabs. Claude Code builds with whatever is here. Levels of a step are split by " / ". Step IDs follow `<hiker>-<path>-t<tier>`.

## Renamed

| Was | Now | ID |
| --- | --- | --- |
| Daredevil (class) | Challenger | `class:challenger` |
| Merchant (class) | Moneymaker | `class:moneymaker` |
| Watcher (class) | folded into Support | `class:support` |
| (new class) | Controller | `class:controller` |
| (new class) | Academic | `class:academic` |
| Beekout | Honey Beekout | `game:beekout` |
| Creepy Ranger Station | Abandoned Ranger Station (the challenge) | `game:creepyStation` |
| Abandoned Ranger Station (the opportunity) | Bountiful Ranger Station | `game:abandonedStation` |
| Citro Tub (the fishing game) | Gone Fishin' | `game:goneFishin` |
| Weather Totem | Weather App | `item:weatherApp` |
| Jackson "The Homebody" | Jackson "The Nature Knower" | `hiker:jackson` |

## New hikers' paths

| Hiker | Path (class) | Tier | Step | Text (levels split by /) | ID |
| --- | --- | --- | --- | --- | --- |
| Kai | Support | I | Hyper | Once a phase, for 3 / 2 / 1 Appetite, a hiker on Kai's tile is Energized for a day. | `kai-support-t1` |
| Kai | Support | II | Hyper II | They get 2 / 3 stacks of Energized. | `kai-support-t2` |
| Kai | Support | III | Hyper III | They get another turn as well. | `kai-support-t3` |
| Kai | Packer | I | Carrier Dog | Kai can carry 1 / 2 / 3 / 5 more resources. | `kai-packer-t1` |
| Kai | Packer | II | Carrier Dog II | And 1 / 2 more items. | `kai-packer-t2` |
| Kai | Packer | III | Carrier Dog III | Challenges and night events can't take Kai's items or resources (he can still spend them) / can't take bites or durability either. | `kai-packer-t3` |
| Kai | Controller | I | Commander | Once a day, Kai moves Grandpa Sherman or Pearl. It costs Kai 1 more Appetite than it costs them / the same / nothing, and they pay their usual cost too. It doesn't use their turn. | `kai-controller-t1` |
| Kai | Controller | II | Commander II | Commander costs them nothing / works on every hiker / makes them Motivated for a phase. | `kai-controller-t2` |
| Kai | Controller | III | Commander III | Commander can be used once every 2 phases / once a phase. | `kai-controller-t3` |
| Boss & Gracie | Scavenger | I | Boss Mode | On/off. On: scavenging costs 2 more Energy and shows 1 / 2 / 3 more cards. | `bossgracie-boss-t1` |
| Boss & Gracie | Scavenger | II | Boss Mode II | On costs 1 more Energy / no more. Off: a 25% / 50% chance scavenging costs no Energy. | `bossgracie-boss-t2` |
| Boss & Gracie | Scavenger | III | Boss Mode III | On: 1 / 2 / 3 more flips when crafting. | `bossgracie-boss-t3` |
| Boss & Gracie | Scavenger | I | Gracie Mode | On/off. On: scavenging costs 3 Appetite and you keep 1 more card / a 25% chance it costs 2 / 50% / it costs 2 / 2, with a 25% chance of 1. | `bossgracie-gracie-t1` |
| Boss & Gracie | Scavenger | II | Gracie Mode II | Off: Wild cards likelier / even likelier / Choice cards likelier / even likelier. | `bossgracie-gracie-t2` |
| Boss & Gracie | Scavenger | III | Gracie Mode III | On: item cards likelier / Choice item cards likelier / even likelier. | `bossgracie-gracie-t3` |
| Boss & Gracie | both | IV | Double Trouble | With Boss Mode and Gracie Mode both on: 1 more card, and keep 1 more. | `bossgracie-double-t4` |
| Loki | Leader | I | Boss Cat | Loki gains 1 Energy leading a Move All / a 25% chance of 1 more / 50% / 2, with a 25% chance of 1 more / 50%. | `loki-leader-t1` |
| Loki | Leader | II | Boss Cat II | The hikers she brings gain it too. | `loki-leader-t2` |
| Loki | Leader | III | Boss Cat III | On/off. Off: Boss Cat's Energy is Appetite instead. | `loki-leader-t3` |
| Loki | Naturalist | I | Thunder God | Energized in Rain / in Snow too / in any weather. | `loki-naturalist-t1` |
| Loki | Naturalist | II | Thunder God II | 2 stacks / +1 Luck while Energized / Motivated the first day / +2 Luck. | `loki-naturalist-t2` |
| Loki | Naturalist | III | Thunder God III | Every hiker on her tile gets it / within 1 tile / everywhere. | `loki-naturalist-t3` |
| Loki | Hardy | I | Garfield | A 25% / 50% / 75% / 100% chance of +1 Appetite from food. | `loki-hardy-t1` |
| Loki | Hardy | II | Garfield II | +1 Morale from food / +1 Luck while at max Morale. | `loki-hardy-t2` |
| Loki | Hardy | III | Garfield III | A food's last bite gives +1 / +2 more Appetite. | `loki-hardy-t3` |
| Melissa | Controller | I | Bossy | Once a day, for 1 Energy / nothing, Melissa gives her turn to another hiker, anywhere. | `melissa-bossy-t1` |
| Melissa | Controller | II | Bossy II | They get +1 Luck / +1 Energy / +1 Appetite / +1 more Luck. | `melissa-bossy-t2` |
| Melissa | Controller | III | Bossy III | Bossy doesn't use Melissa's turn / she's Motivated after. | `melissa-bossy-t3` |
| Melissa | Controller | I | Soccer Mom | Once a day / every 2 phases / every phase, for 3 Energy, a human on her tile gets another turn. | `melissa-soccermom-t1` |
| Melissa | Controller | II | Coach | After beating a challenge, everyone on her tile is Energized for a phase / 2 phases / +1 stack / a day / and Motivated for a day after Tier III or higher. | `melissa-soccermom-t2` |
| Melissa | Controller | III | Soccer Mom II | Soccer Mom every 2 phases / every phase. | `melissa-soccermom-t3` |
| Melissa | Trekker | I | D1 Athlete | Moving herself in the Morning costs no Appetite / her Move All in the Morning costs 1 less / 2 less. | `melissa-trekker-t1` |
| Melissa | Trekker | II | D1 Athlete II | After her first Morning move she can still do something that isn't a move / anything / and she's Motivated. | `melissa-trekker-t2` |
| Melissa | Trekker | III | D1 Athlete III | +1 / +2 Energy every Morning. | `melissa-trekker-t3` |
| Jackson | Scavenger | I | Archeologist | Items likelier on Mountain nodes / likelier / likelier. | `jackson-scavenger-t1` |
| Jackson | Scavenger | II | Archeologist II | Items he scavenges are +1 Quality / +1 tier / +1 Quality / +1 tier. | `jackson-scavenger-t2` |
| Jackson | Scavenger | III | Archeologist III | On every node. | `jackson-scavenger-t3` |
| Jackson | Naturalist | I | Paleontologist | Tending adds 1 / 2 more Abundance. | `jackson-naturalist-t1` |
| Jackson | Naturalist | II | Paleontologist II | His scavenging takes no Abundance / adds 1. | `jackson-naturalist-t2` |
| Jackson | Naturalist | III | Mother Nature | At 75% Abundance or more, Jackson gets +1 Luck / 1 more card scavenging and crafting / +2 Luck / +1 Quality on items he scavenges or crafts. | `jackson-naturalist-t3` |
| Jackson | Naturalist | IV | Mother Nature II | For every hiker / at 50% or more / at 25% or more. | `jackson-naturalist-t4` |
| Jackson | Scavenger | I | Survivalist | Meat, Mushrooms and Fish a bit likelier / likelier / likelier. | `jackson-survivalist-t1` |
| Jackson | Scavenger | II | Survivalist II | A small chance of Meat on nodes that aren't Wildlife / a bigger chance / finding Meat shows another card. | `jackson-survivalist-t2` |
| Jackson | Scavenger | III | Survivalist III | He can carry 3 / 5 / 7 more resources. | `jackson-survivalist-t3` |
| Nosework Ellie | Scavenger | I | Truffle Hunter | A small chance of Mushrooms on nodes that aren't Forest / bigger / bigger / bigger. | `noseworkEllie-scavenger-t1` |
| Nosework Ellie | Scavenger | II | Truffle Hunter II | Mushrooms likelier on Forest nodes / likelier / +1 Appetite after taking Mushrooms. | `noseworkEllie-scavenger-t2` |
| Nosework Ellie | Scavenger | III | Truffle Hunter III | Mushrooms come in pairs more often / taking Mushrooms lets her keep 1 more card / in threes more often. | `noseworkEllie-scavenger-t3` |
| Nosework Ellie | Chef | I | Truffle Food | Learns Truffle Food: 2 Meat or Fish, 1 Mushroom, 1 Oil. Food, +1 Quality / 1 less Meat or Fish, 1 more Mushroom / +1 more Quality / 1 less Meat or Fish, 1 more Mushroom. | `noseworkEllie-chef-t1` |
| Nosework Ellie | Chef | II | Truffle Food II | Learns Tier II Truffle Food: 3 Meat or Fish, 2 Mushrooms, 1 Oil, +1 Quality, with the same levels. | `noseworkEllie-chef-t2` |
| Nosework Ellie | Chef | III | Truffle Food III | Both recipes +1 / +1 more Quality. | `noseworkEllie-chef-t3` |
| Nosework Ellie | Scout | I–III | Nose for Trouble | Duke's path, the same words. | `noseworkEllie-scout-t1` |
| Agility Finn | Trekker | I | Dogility | After a challenge, a 25% chance Finn can move again (once a phase) / 50% (twice) / 75% (three times) / 100%. | `agilityFinn-trekker-t1` |
| Agility Finn | Trekker | II | Dogility II | That move costs no Appetite. | `agilityFinn-trekker-t2` |
| Agility Finn | Trekker | III | Heel | Once a day, for 3 / 2 / 1 Appetite, Finn goes to any human. It uses his turn. | `agilityFinn-trekker-t3` |
| Agility Finn | Challenger | I | Speed Racer | Finn moves faster in Dodge / faster / faster. | `agilityFinn-challenger-t1` |
| Agility Finn | Challenger | II | Speed Racer II | Every hiker in the challenge with him moves as fast / every hiker, always. | `agilityFinn-challenger-t2` |
| Agility Finn | Challenger | III | Speed Racer III | Landing alone on a Dodge challenge: a free Prepare slot / alone or not. | `agilityFinn-challenger-t3` |
| Agility Finn | Moneymaker | I | Be Sexy | For 3 / 2 / 1 Energy and his turn, Finn earns 1 cap. | `agilityFinn-moneymaker-t1` |
| Agility Finn | Moneymaker | II | Be Sexy II | 2 / 3 caps. | `agilityFinn-moneymaker-t2` |
| Agility Finn | Moneymaker | III | Be Sexy III | Below 5 Energy, 1 more cap / 2 more / at 10 Energy too. | `agilityFinn-moneymaker-t3` |
| Madeline | Support | I | Therapist | Once a day, for 3 / 2 Morale, everyone on her tile gains 1 / 2 Morale. | `madeline-support-t1` |
| Madeline | Support | II | Therapist II | A 35% / 50% / 75% / 100% chance it shortens every bad condition on her tile by a phase. | `madeline-support-t2` |
| Madeline | Support | III | Therapist III | Every 2 phases / it makes them Happy. | `madeline-support-t3` |
| Madeline | Academic | I | Psychologist | Once a day, for 3 Energy and her turn, 2 / 3 / 4 XP for each hiker on her tile. | `madeline-academic-t1` |
| Madeline | Academic | II | Psychologist II | 2 Energy / 1 Energy / it doesn't use her turn. | `madeline-academic-t2` |
| Madeline | Academic | III | Psychologist III | Everyone on her tile is Inspired for 1 phase / 2 phases / a day. | `madeline-academic-t3` |
| Madeline | Follower | I | Family Trip | Bringing Madeline in a Move All with 3 others costs the mover 1 less Appetite / with 2 or more. | `madeline-follower-t1` |
| Madeline | Follower | II | Family Trip II | The others brought along gain 1 Appetite / a 25% chance of 1 more / 50%. | `madeline-follower-t2` |
| Madeline | Follower | III | Family Trip III | Once a day / once a phase, that Move All doesn't use the leader's turn. | `madeline-follower-t3` |
| Ben | Challenger | I | Dare Devil | After beating a Tier III or higher challenge, a 50% / 75% / 100% chance Ben is Motivated for a day (once a day). | `ben-challenger-t1` |
| Ben | Challenger | II | Dare Devil II | Once a day, another turn after passing a Tier III+ challenge / for everyone who passed with him. | `ben-challenger-t2` |
| Ben | Challenger | III | Dare Devil III | A free Prepare slot at Tier III+ challenges. | `ben-challenger-t3` |
| Ben | Challenger | IV | Dare Devil IV | Dare Devil once a phase / twice a phase. | `ben-challenger-t4` |
| Ben | Hardy | I | Brat | On a tile with 3 others: their Morale −2, his +1 / +2 / their −1 / his +3. | `ben-hardy-t1` |
| Ben | Hardy | II | Willpower | Once a phase, 4 Morale for 1 Energy / and 1 Appetite / 3 Morale / 2 Energy / 2 Appetite. Not his turn. | `ben-hardy-t2` |
| Ben | Hardy | III | Willpower II | +1 Luck at 10 Morale / Motivated for a phase after Willpower / +2 Luck / everyone on his tile Motivated. | `ben-hardy-t3` |
| Ben | Hardy | IV | Brat II | Brat with 2 others / with 1. | `ben-hardy-t4` |
| Ben | Smith | I–III | Artisan, Experienced and Master Smith | Ben can craft Tier II / III / IV tools at Quality 2 or less / 3 or less / any Quality. | `ben-smith-t1` |
| Coco | Hardy | I | Nocturnal | +1 / +2 Luck at night. | `coco-hardy-t1` |
| Coco | Hardy | II | Nocturnal II | A 25% / 50% / 75% / 100% chance no sleep costs no Energy. | `coco-hardy-t2` |
| Coco | Hardy | III | Nocturnal III | Motivated at night. | `coco-hardy-t3` |
| Coco | Hardy | IV | Nocturnal IV | Another turn at night. | `coco-hardy-t4` |
| Coco | Support | I | Mouser | Night events can't take resources on Coco's tile / or items. | `coco-support-t1` |
| Coco | Support | II | Mouser II | Or give injuries / or conditions. | `coco-support-t2` |
| Coco | Support | III | Mouser III | On the tiles next to her too. | `coco-support-t3` |
| Coco | Support | IV | Mouser IV | When Mouser stops one, Coco gains 1 Energy / so does the hiker it saved / 2 each. | `coco-support-t4` |

## New challenges and opportunities

| Card | Kind | Where | Card text | ID |
| --- | --- | --- | --- | --- |
| Cairn Stacker | Opportunity | Mountain nodes | Stack a cairn for prizes at rows 4, 8 and 12. Take a prize, or keep stacking for a bigger one. | `card:cairn-stacker` |
| Raccoon Cards | Opportunity | Any | Higher or lower? Each right guess grows the pot. Take it any time. | `card:raccoon-cards` |
| Cocoa Counter | Opportunity | Alpine, Glacier Fields | Warm up the cold: slide cocoa down the counters for Morale and Energy. | `card:cocoa-counter` |
| Campfire Sing-Along | Opportunity | Any | Sing round the fire: the better you sing, the more Morale. | `card:campfire-sing-along` |
| Berry Patch | Challenge (I) | Forest, Wildlife | If caught: lose 1–2 Appetite. | `card:berry-patch` |
| Ember Watch | Challenge (II) | Lava Lands | If failed: gain 1–2 Burning. | `card:ember-watch` |
| Hailstorm | Challenge (I) | Alpine, Glacier Fields | If failed: lose 1–2 Energy. | `card:hailstorm` |
| Corral | Challenge (II) | Wildlife | If the rope snaps: lose 1–2 Energy. | `card:corral` |
| Logjam | Challenge (I) | River | If failed: lose 1–2 Energy. | `card:logjam` |
| Trail Gauntlet | Challenge (III) | Any | If failed: lose 2–3 Energy. | `card:trail-gauntlet` |

## How to play the new games

As the built pop-ups have them (popups/dec5.ts). Numbers fill in by tier.

| Game | How to play | ID |
| --- | --- | --- |
| Cairn Stacker | A row of stones slides back and forth. Press to drop it on the cairn: stones that miss the row below fall off. Prizes wait at rows 4, 8 and 12. Take the prize, or keep stacking for a bigger one: if the cairn topples, you get nothing. One hiker at a time. | `game:cairnStacker` |
| Raccoon Cards | Rocco turns up a card. Will the next one be higher or lower? Each right guess grows the pot: small, medium, big, then double. Take the pot any time; one wrong guess and it's gone. One hiker at a time. | `game:raccoonCards` |
| Cocoa Counter | Cold hikers and critters shuffle down the counters toward your cocoa pot. Slide a mug down their counter to warm them up. 3 misses end your shift: a mug that slides off the end, or someone who reaches the pot still cold. Serve 4, 8 or 12 for Morale and Energy. | `game:cocoaCounter` |
| Campfire Sing-Along | Notes fall in three lanes toward the line over the fire. Press the lane's key as each one reaches the line. The better you sing, the more Morale: up to +3. If the whole party sings well, everyone is Happy for a phase. One verse each. | `game:campfireSingAlong` |
| Berry Patch | Walk the hedge maze eating berries. A bear that catches you ends your turn. Honey pots in the corners send the bears running, and you can catch them then. The party shares the patch. | `game:berryPatch` |
| Ember Watch | Embers rain down on the camp. Click where to throw water: it splashes a moment later and puts out every ember it touches. Lose more than 1 tent and you fail. One wave each. | `game:emberWatch` |
| Hailstorm | Hail drifts across the clearing. Aim and throw snowballs: big hail breaks into smaller hail, and the smallest melts. Hail that hits you costs a heart. Clear the hail or outlast the storm. One hiker at a time. | `game:hailstorm` |
| Corral | Walk the fence, step off it to lay rope, and meet the fence again to rope off a piece of meadow. If the elk touches your rope, it snaps and you're out. The party shares the meadow. | `game:corral` |
| Logjam | Logs jam the river. Each slides only along its length. Slide them out of the way and free the canoe through the gap on the right before time runs out. A new jam for each hiker. | `game:logjam` |
| Trail Gauntlet | Quick little games in a row: swat, catch, jump, duck, stop, mash, pick and dodge. A big word says what to do. Miss one and you lose a life. Finish with a life left. | `game:trailGauntlet` |

## The phone apps (Tier IV tools)

| Tool | Text | ID |
| --- | --- | --- |
| Weather App | Change the weather to any kind you choose, Clear included. | `item:weatherApp` |
| Goggle Maps | Every challenge and opportunity in this biome shows for this phase. | `item:goggleMaps` |
| Facetome | This hiker gets another turn this phase. | `item:facetome` |
| Fib Social | Pick a tile next to you: it becomes a challenge space. | `item:fibSocial` |
| Pinteresting | Motivated for a phase (and Lucky, at Quality 4 or more). | `item:pinteresting` |
| Amazin' | 3 random items arrive. | `item:amazin` |
| Uber Treats | A random food arrives. | `item:uberTreats` |

## Other words

| Where | Text | ID |
| --- | --- | --- |
| Gallery tabs | MINIGAMES · PATCHES · ART | `gallery:tabs` |
| Gallery, a game not met | ??? | `gallery:locked` |
| Gallery, sort chips | ALL · MOVEMENT · PUZZLE · MEMORY · SEARCH · REACTION · RHYTHM · LUCK · OPPORTUNITIES | `gallery:sort` |
| Gallery, tier mode | TIER I · II · III · IV · V | `gallery:tier` |
| Gallery, a game's page | PLAY · RESET · MORE SETTINGS (dev) | `gallery:game` |
| Gallery, Art | SOON | `gallery:art` |
| Settings | Jump scares: On / Off | `settings:jumpscares` |
| Night event window | ● REC · NIGHT EVENT · DAY 4 · CAM 02 · 34°F · 03:12 AM | `night:trailcam` |
| Energy bar, Energized | ENERGIZED ×2 (pays first) | `bar:energized` |
| Abandoned Ranger Station, after the keys | THE EXIT → | `mg:creepyStation:exit` |
