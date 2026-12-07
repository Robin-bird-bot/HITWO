# New: Dec 7

The words for `53-dec-7-fixes-games-and-dodge-weather.md`. These are Claude's first drafts. Edit them like the other tabs; Claude Code builds with whatever is here. `{x}`, `{n}` and the like are filled in by the game.

## Map tools and Settings

| Where | Text | ID |
| --- | --- | --- |
| The strip's hide button, tooltip | Hide the map tools. Turn them back on in Settings. | `map:tools:hide` |
| Settings, in a hike | MAP TOOLS: SHOW · HIDDEN | `settings:mapTools` |
| Settings, in a hike, under the list | More choices (packing machine, loading screen, looks) are in the main menu's Settings. | `settings:more` |

## Resources

| Where | Text | ID |
| --- | --- | --- |
| Tooltip on a resource stack | Drag to move 1. Hold Shift to move them all. | `pack:dragHint` |
| The drag ghost, with Shift | ×{n} | `pack:dragAll` |

## The Merchant's pop-up: selling and new stock

| Where | Text | ID |
| --- | --- | --- |
| The sell crate | DROP HERE TO SELL | `popup:sell` |
| After a sale | SOLD FOR {n} CAPS | `popup:sold` |
| The whole-stock button | NEW STOCK · 3 CAPS | `popup:restock` |
| A tag's button, tooltip | Swap this one for something new: 1 cap. | `popup:reroll` |
| Not enough caps | Not enough caps. | `popup:poor` |
| The ranger, on new stock | Fresh off the truck! (each ranger gets a line in their voice; Claude's drafts are fine) | `popup:restockLine` |

## Dodge's weather

| Where | Text | ID |
| --- | --- | --- |
| Rule line, rain | Rain makes the floor slippery. | `game:dodge:rain` |
| Rule line, wind | Gusts push you around. Watch the arrow. | `game:dodge:wind` |
| Rule line, snow | Ice slides and snow slows you down. | `game:dodge:snow` |
| Rule line, heat wave | The heat slows you down. Step on a sun spot for a burst of speed. | `game:dodge:heat` |
| The wind chip | WIND {arrow} · CALM | `game:dodge:windChip` |
| MORE SETTINGS, weather | CLEAR · RAIN · WIND · SNOW · HEAT WAVE | `game:dodge:weathers` |

## Train!

| Where | Text | ID |
| --- | --- | --- |
| How to play | Run along the tracks and hop between them, grabbing the gear people dropped. Trains flash before they come, so get off that track. **Each hiker needs to grab {n} before time runs out.** A train hit costs a life. | `game:train:how` |
| Controls | RUN: A D or ← → · HOP TRACKS: W S or ↑ ↓ · on a phone: the Pad | `game:train:controls` |
| Hint | A D RUN · W S HOP TRACKS · GRAB THE GLOWING GEAR | `game:train:hint` |
| Meter | GRABBED {n}/{goal} | `game:train:meter` |

## Berry Patch

| Where | Text | ID |
| --- | --- | --- |
| How to play | Fill the basket with berries before the bears catch you. Each bear has its own ways. Pick up a honey pot and drop it to lure bears away, and stand still in tall grass to hide. | `game:berryPatch:how` |
| Rule lines | The big bear comes straight for you. · The cub tries to cut you off. · The grizzly guards his corner. · The black bear eats the berries. | `game:berryPatch:bears` |
| Controls | MOVE: arrows or WASD · DROP HONEY: E or SPACE | `game:berryPatch:controls` |
| Hint | ARROWS OR WASD · E DROPS THE HONEY · HIDE IN TALL GRASS | `game:berryPatch:hint` |
| Meter | BASKET | `game:berryPatch:meter` |
| The black bear eating | NOM | `game:berryPatch:nom` |

## Leaf Raker (changes)

| Where | Text | ID |
| --- | --- | --- |
| How to play | Rake everyone's leaves onto the tarp: each hiker's are in their color. Walk with WASD; the rake points the way the mouse is from the middle of the screen. **Each hiker needs {n} of their leaves on the tarp before time runs out.** | `game:leafRaker:how` |
| Hint | WASD MOVES · THE RAKE POINTS TOWARD THE MOUSE | `game:leafRaker:hint` |

## Bountiful Ranger Station (changes)

| Where | Text | ID |
| --- | --- | --- |
| Rule line | Some boxes are haunted. They shake in your light. Opening one costs time. | `game:abandonedStation:haunted` |
| Opening a haunted box | BOO! −{n} S | `game:abandonedStation:boo` |

## The Woods Monster

| Where | Text | ID |
| --- | --- | --- |
| The reveal | IT'S THE WOODS MONSTER! | `card:woods-monster:reveal` |
| Card text | Something big was waiting where the challenge should have been. | `card:woods-monster:text` |
| Card line | Dodge's boss, one tier higher than the card it replaced. | `card:woods-monster:line` |

## Cocoa Counter (changes)

| Where | Text | ID |
| --- | --- | --- |
| How to play, added | The whole party works one shift. Each patron wears a hiker's color: serve them right, and it counts for that hiker. | `game:cocoaCounter:party` |
| Rule line (Tier IV) | A chef walks the kitchen. Go around them. | `game:cocoaCounter:chef` |
| Results | {NAME} SERVED {n} | `game:cocoaCounter:served` |

## Grandpa Wink: Just Around the Next Corner

| Step | Text | ID |
| --- | --- | --- |
| Just Around the Next Corner (Tier 3) | +1 Morale when Grandpa Wink moves onto a tile 2 or fewer steps from the checkpoint. · Level 2: every hiker who moves onto one gains +1 Morale too. · Level 3: +1 Luck while he's on one. | `step:wink-leader-3` |

## Trinkets

| Item | Text | ID |
| --- | --- | --- |
| Magic Dust (Tier III trinket) | Everything this hiker crafts is +{q} Quality. Uses 1 Mana a craft. | `item:magic-dust` |
| Magic Hammer (Tier IV trinket) | Everything this hiker crafts is 1 tier higher. Uses 1 Mana a craft. | `item:magic-hammer` |
