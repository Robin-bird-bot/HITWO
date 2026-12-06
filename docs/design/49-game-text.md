# New: Tutorial update

The words for the tutorial update (49-tutorial-gallery-and-rewards.md). Claude's first drafts: edit them like the other tabs, and Claude Code builds with whatever is here. The tutorial's own lines are written by Claude Code from the game and exported to `49-tutorial-script.md` for you to edit.

## Renamed cards

The ids don't change.

| Card | Was | Now | ID |
| --- | --- | --- | --- |
| Stay on the Trail, forest version | Stay on the Trail | Forest Trail | `card:stay-on-the-trail:forest` |
| Stay on the Trail, riverbank version | Stay on the Trail | Riverbank Trail | `card:stay-on-the-trail:riverbank` |
| Stay on the Trail, switchbacks version | Stay on the Trail | Switchbacks Trail | `card:stay-on-the-trail:switchbacks` |
| Stay on the Trail, ridgeline version | Stay on the Trail | Ridgeline Trail | `card:stay-on-the-trail:ridgeline` |
| Crossing, road version | Crossing | Traffic Crossing | `card:crossing:road` |
| Crossing, river version | Crossing | River Crossing | `card:crossing:river` |
| Crossing, critter version | Crossing | Critter Crossing | `card:crossing:critter` |
| Eagle Attack!, Tier I | Eagle Attack! | Eagle Attack! | `card:eagle-attack:eagle` |
| Eagle Attack!, Tier II | Eagle Attack! | Toupee Eagle Attack! | `card:eagle-attack:toupee-eagle` |
| Eagle Attack!, Tier III+ | Eagle Attack! | God Fearin' Freeagle Attack! | `card:eagle-attack:freeagle` |
| Line-Off | Line-Off | Ants Line-Off | `card:line-off` |
| Whackoon | Whackoon | Whaccoon! | `card:whackoon` |
| Size Up | Size Up | Size-Match Challenge | `card:size-up` |
| Broken Trail Signs | Broken Trail Signs | Broken Trail Sign | `card:broken-trail-signs` |
| Hot Springs | Hot Springs | Hotsprings | `card:hot-springs` |
| Snowgirl Attack! | Snowgirl Attack! | Abominable Snowgirl Attack! | `card:snowgirl-attack` |
| Whackoon (the game) | Whackoon | Whaccoon! | `game:whackoon` |
| Size Up (the game) | Size Up | Size-Match | `game:sizeUp` |

## The Gallery

| Where | Text | ID |
| --- | --- | --- |
| Chooser, kicker | GALLERY · {pass} | `gallery:kicker` |
| Chooser, title | What Do You Want to See? | `gallery:title` |
| Minigames button | Minigames: Every game you've met. Play any of them, at any tier. | `gallery:minigames` |
| Patches button | Patches: The patches on your pass, sewn on as you earn them. | `gallery:patches` |
| Art button | Art: Posters of the cards you've seen on the trail. More art to come. | `gallery:art` |
| Gallery window | BACK | `gallery:back` |
| Art, chips | ALL · CHALLENGES · OPPORTUNITIES | `gallery:art:chips` |
| Art, count | SEEN {n} / {total} | `gallery:art:count` |
| Art, an unseen poster | ??? | `gallery:art:unseen` |
| Art, unseen tooltip | Find this card on the trail to see its poster. | `gallery:art:unseenTip` |
| A Gallery game, TrailMate button | STOP | `gallery:stop` |

## Locked hikers and keys

| Where | Text | ID |
| --- | --- | --- |
| Hiker Select, button | KEYS ∞ | `select:keys` |
| Key mode, banner | Pick a locked hiker to unlock. | `select:keys:banner` |
| Unlock prompt | Use a key to unlock {hiker}? | `select:keys:ask` |
| Unlock prompt, buttons | UNLOCK · CANCEL | `select:keys:buttons` |
| After unlocking | {hiker} has joined your hikers! | `select:keys:done` |
| A locked card | LOCKED | `select:locked` |
| A locked card's tooltip | Locked. Use a key to unlock this hiker. | `select:locked:tip` |
| A WIP card | WIP | `select:wip` |
| A WIP card's tooltip | Work in progress: this hiker's Skill Trails aren't in the game yet. | `select:wip:tip` |

## The Team Builder

| Where | Text | ID |
| --- | --- | --- |
| Hiker Select, button | TEAM BUILDER | `team:button` |
| Window, title | Team Builder | `team:title` |
| Window, the big spots | YOUR TEAM | `team:yours` |
| A blank spot | ANY CLASS | `team:any` |
| The pick button | PICK MY TEAM | `team:pick` |
| Left column | PRE-MADE | `team:premade` |
| Right column | CUSTOM | `team:custom` |
| The classes strip | DRAG A CLASS ONTO A LINEUP | `team:classes` |
| Pre-made names | Balanced · Explorers · Campers · Thrill-seekers | `team:premadeNames` |
| Custom names | Custom 1 · Custom 2 · Custom 3 · Custom 4 | `team:customNames` |
| No hiker fits | No open hiker is a {class} yet. | `team:noneFit` |

## Hiker Dice

| Where | Text | ID |
| --- | --- | --- |
| Card | Hiker Dice | `card:hiker-dice` |
| Card text | Roll for prizes, and stop before the dice turn on you. | `card:hiker-dice:text` |
| How to play | Roll the die for prizes: Energy, Appetite, Morale, a resource, an item, or ×2 on your next prize. Stop any time to keep what you've won. Roll a red face and you lose it all. Every 2 rolls, another face turns red. From the third hiker on, a purple face appears: roll it, and everyone loses everything. | `game:hikerDice:how` |
| Rules | Everyone who plays rolls at least once. The faces run from luckiest on the left to least lucky on the right. Winnings are handed out at the end. | `game:hikerDice:rules` |
| Controls | ROLL: Space or click · STOP: Enter | `game:hikerDice:controls` |
| Bars | RED FACES TO START · ROLLS BEFORE ANOTHER RED | `game:hikerDice:bars` |
| Buttons | ROLL · STOP | `game:hikerDice:buttons` |
| The red face | BUST | `game:hikerDice:red` |
| The purple face | WIPE OUT | `game:hikerDice:purple` |
| Red rolled | BUST! {hiker} loses their winnings. | `game:hikerDice:bust` |
| Purple rolled | WIPE OUT! Everyone loses their winnings. | `game:hikerDice:wipe` |
| Stopped | {hiker} keeps their winnings. | `game:hikerDice:kept` |
| Line Up toggle | SIT OUT | `game:lineUp:sitOut` |
| Line Up, nobody playing | Someone has to play! | `game:lineUp:nobody` |

## Reward crates

| Where | Text | ID |
| --- | --- | --- |
| Screen title | CHALLENGE CLEARED! | `crates:title` |
| Extreme title | EXTREME CHALLENGE CLEARED! | `crates:titleExtreme` |
| Whose pick | {hiker}: PICK A CRATE | `crates:pick` |
| Crate labels | RESOURCES · ENERGY · APPETITE · MORALE · ITEM | `crates:labels` |
| After the picks | CONTINUE | `crates:continue` |

## Extreme challenge spaces

| Where | Text | ID |
| --- | --- | --- |
| Map legend | Extreme challenge space: a challenge 2 or more tiers higher, with better rewards. | `space:extreme` |
| Card and pop-up | EXTREME · +{n} TIERS | `space:extreme:tag` |

## The tutorial

| Where | Text | ID |
| --- | --- | --- |
| How Do You Hike?, Tutorial | Tutorial: Ranger Finn shows you how to hike, one lesson at a time. | `mode:tutorial` |
| Window, kicker | TUTORIAL · {pass} | `tutorial:kicker` |
| Window, title | Learn to Hike | `tutorial:title` |
| Full Tutorial | FULL TUTORIAL: Every lesson, in order. | `tutorial:full` |
| Lesson 1 | Getting Started: Passes, slots, picking your party and packing. | `tutorial:1` |
| Lesson 2 | Goals: How to reach the summit, and how your hike is scored. | `tutorial:2` |
| Lesson 3 | The Screen: What each part of the screen is for. | `tutorial:3` |
| Lesson 4 | Movement: Moving your hikers, alone or together. | `tutorial:4` |
| Lesson 5 | Actions: Scavenging, crafting, eating, items and rest. | `tutorial:5` |
| Lesson 6 | Bars and Conditions: Energy, Appetite, Morale, injuries and conditions. | `tutorial:6` |
| Lesson 7 | Challenges and Opportunities: Cards, tiers, minigames and rewards. | `tutorial:7` |
| Lesson 8 | Night and Weather: Night events, keeping watch and the weather. | `tutorial:8` |
| Lesson 9 | Traits and Leveling Up: XP, levels, Skill Trails and abilities. | `tutorial:9` |
| Lesson 10 | Ranger Stations: Caps, and what to buy. | `tutorial:10` |
| Name tag | RANGER FINN | `tutorial:finn` |
| Box buttons | ← BACK · NEXT | `tutorial:buttons` |
| Action step | SKIP THIS STEP | `tutorial:skip` |
| Leaving | Leave the tutorial? · LEAVE · STAY | `tutorial:leave` |
| The end | That's everything you need to know. Ready for a real hike? | `tutorial:end` |
| The end, buttons | START A HIKE · BACK TO MENU | `tutorial:endButtons` |
