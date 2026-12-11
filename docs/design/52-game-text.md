# New: Dec 6 evening, part 2

The words for `52-gallery-dodge-biome-games-and-muffin.md`. These are Claude's first drafts. Edit them like the other tabs; Claude Code builds with whatever is here. `{x}`, `{n}` and the like are filled in by the game.

## The Minigame Gallery

| Where | Text | ID |
| --- | --- | --- |
| Hiker pick, kicker · title | MINIGAMES · {PASS} · Who's Playing? | `gallery:pick:title` |
| Hiker pick, line | Pick 1 to 4 of your hikers. They play in the order you pick them. | `gallery:pick:line` |
| Hiker pick, footer | {n} PICKED: {NAMES} · NOBODY PICKED YET | `gallery:pick:count` |
| Hiker pick, buttons | ◀ Back · PLAY ▶ | `gallery:pick:buttons` |
| The Dodge chip | Dodge | `gallery:chip:dodge` |
| Dodge's tile, in Movement | Dodge | `gallery:dodge:name` |
| Dodge's page, the picker's label | CREATURE | `gallery:dodge:creature` |
| A creature not met yet | Meet it on the trail to play it here. | `gallery:dodge:locked` |
| The Woods Monster's tile | Woods Monster | `gallery:dodge:monster` |

## Dodge's sand floor

| Where | Text | ID |
| --- | --- | --- |
| MORE SETTINGS, the floor | NORMAL · ICE · HOT · SAND | `game:dodge:floors` |
| Rule line (Painted Hills and High Desert) | Sand slows you down. | `game:dodge:sand` |

## Leaf Search (Autumn Hardwoods)

| Where | Text | ID |
| --- | --- | --- |
| Card text | Everyone dropped a mitten in the leaves. Find them before your hands freeze. | `card:leaf-search:text` |
| How to play | Each hiker's mitten is hidden somewhere under the leaves, in their color. Drag leaves out of the way to uncover them. Leaves on top have to move before the ones under them. **Any mitten still hidden when time runs out fails its hiker.** | `game:leafSearch:how` |
| Rules (by tier) | Gray gloves hide in the leaves too. They don't count. (III) · Leaves keep falling. (IV) | `game:leafSearch:rules` |
| Controls | DRAG: mouse or finger | `game:leafSearch:controls` |
| Hint | DRAG LEAVES AWAY · FIND EVERYONE'S MITTEN | `game:leafSearch:hint` |
| Found | {NAME}'S MITTEN! | `game:leafSearch:found` |
| Penalty | If your mitten isn't found: lose {x} Appetite. | `card:leaf-search:penalty` |

## Beach Glass (Oregon Coast)

| Where | Text | ID |
| --- | --- | --- |
| Card text | Sea glass in everyone's colors, somewhere under the stones. | `card:beach-glass:text` |
| How to play | Each hiker has a piece of sea glass in their color under the stones. Drag stones out of the way to find it. **Any glass still hidden when time runs out fails its hiker.** | `game:beachGlass:how` |
| Rules (by tier) | Plain glass hides there too. It doesn't count. (III) · Waves roll in and shift the stones. (IV) | `game:beachGlass:rules` |
| Hint | DRAG STONES AWAY · FIND EVERYONE'S GLASS | `game:beachGlass:hint` |
| Found | {NAME}'S GLASS! | `game:beachGlass:found` |
| Penalty | If your glass isn't found: lose {x} Appetite. | `card:beach-glass:penalty` |

## Leaf Raker (Autumn Hardwoods)

| Where | Text | ID |
| --- | --- | --- |
| Card text | The ranger wants the trail cleared. Rake every leaf onto the tarp. | `card:leaf-raker:text` |
| How to play | Walk with WASD or the arrows. Your rake reaches toward the mouse, and leaves it touches move with it. **Get enough leaves onto the tarp before time runs out.** | `game:leafRaker:how` |
| Rules (by tier) | Gusts blow leaves around. (III) · Leaves near the tarp's edge can blow off. (IV) | `game:leafRaker:rules` |
| Controls | MOVE: WASD or ← ↑ → ↓ · AIM THE RAKE: mouse, or drag on a phone | `game:leafRaker:controls` |
| Hint | WASD MOVES · THE RAKE POINTS AT THE MOUSE | `game:leafRaker:hint` |
| Meter | LEAVES {n}/{goal} | `game:leafRaker:meter` |
| Penalty | If failed: lose {x} Energy. | `card:leaf-raker:penalty` |

## Pile Dive (Autumn Hardwoods)

Called Pile Jump until Dec 11 (62-posters-covers-and-colors.md, section 2); its ids (`pile-jump`, `pileJump`) stay.

| Where | Text | ID |
| --- | --- | --- |
| Card text | A cliff, a long way down, and a big pile of leaves at the bottom. Probably. | `card:pile-jump:text` |
| How to play | Jump and steer as you fall. **Miss the branches and birds, and land in the leaf pile.** Each hit costs a heart. | `game:pileJump:how` |
| Rules (by tier) | Gusts push you sideways. (III) · Birds fly in flocks. (IV) | `game:pileJump:rules` |
| Controls | STEER: A D or ← → · on a phone: tap ◀ ▶ | `game:pileJump:controls` |
| Hint | A D OR ← → TO STEER · LAND IN THE PILE | `game:pileJump:hint` |
| Meter | DOWN | `game:pileJump:meter` |
| Penalty | Missed the pile, or out of hearts: a Fall for {fall}. | `card:pile-jump:penalty` |

## Cliff Dive (Oregon Coast)

| Where | Text | ID |
| --- | --- | --- |
| Card text | The locals say it's safe. The locals are gulls. | `card:cliff-dive:text` |
| How to play | Jump and steer as you fall. **Miss the rocks and gulls, and land in the deep water.** Each hit costs a heart. | `game:cliffDive:how` |
| Hint | A D OR ← → TO STEER · LAND IN THE DEEP WATER | `game:cliffDive:hint` |
| Penalty | Missed the deep water, or out of hearts: a Fall for {fall}. | `card:cliff-dive:penalty` |

## Rope Swing (changes)

| Where | Text | ID |
| --- | --- | --- |
| How to play | Swing across the gorge, rope to rope. **Hold Space to power up a jump:** the bar climbs and falls, so let go when it's high and the rope is swinging forward. Miss a rope and you fall in the river. | `game:ropeSwing:how` |
| Controls | POWER UP: hold SPACE, a click, or the button · JUMP: let go | `game:ropeSwing:controls` |
| Hint | HOLD SPACE TO POWER UP · LET GO TO JUMP | `game:ropeSwing:hint` |

## Floor Is Lava (changes)

| Where | Text | ID |
| --- | --- | --- |
| Rule line | Throw rocks with E at whatever's in the way. (II) | `game:floorIsLava:rocks` |
| Rule lines (by tier) | Bats flap back and forth. (II) · Embers float up from the lava. (III) · Crows dive from the rim. (IV) · They take more hits. (IV) | `game:floorIsLava:enemies` |
| Controls, added | THROW A ROCK: E (aim with the mouse) · on a phone: tap where to throw | `game:floorIsLava:throw` |
| Hint | ← → OR A D RUN · SPACE JUMPS · E THROWS A ROCK AT THE POINTER | `game:floorIsLava:hint` |

## Cocoa Counter (changes)

| Where | Text | ID |
| --- | --- | --- |
| How to play | Cold hikers and critters come in and wait at the counters, each wanting a kind of cocoa. Walk the kitchen to the brewers, take mugs, and slide them down the counters. Your mugs go in the order you took them. A mug nobody wants, or someone who reaches you still cold, is a miss. 3 misses end your shift. | `game:cocoaCounter:how` |
| Rules | A brewer holds {n} mugs. When it runs dry it brews a new batch, faster while you hold E there. Your tray holds 4. | `game:cocoaCounter:rules` |
| Controls | WALK: WASD or ← ↑ → ↓ · E: take a mug, hold to brew faster, or slide your next mug | `game:cocoaCounter:controls` |
| Hint | WASD MOVES · E: TAKE A MUG, HOLD TO BREW, SLIDE A MUG | `game:cocoaCounter:hint` |
| The kinds and their symbols | Classic (square) · Marshmallow (circle) · Peppermint (triangle) · Mint (snowflake) | `game:cocoaCounter:kinds` |
| Brewing | BREWING… | `game:cocoaCounter:brewing` |

## Muffin's paths

Muffin, the Cat. Scavenger and Hardy (Wyatt).

| Step | Text | ID |
| --- | --- | --- |
| Early Cat Gets the Bird (Tier 1) | +1 Luck in the Morning. · Level 2: also +1 Morale at the start of each Morning. · Level 3: +2 Morale. | `step:muffin-scavenger-1` |
| Early Cat Gets the Bird II (Tier 2) | Scavenging in the Morning shows 1 more card. · Level 2: 2 more cards. · Level 3: and keep 1 more. | `step:muffin-scavenger-2` |
| Early Cat Gets the Bird III (Tier 3) | Items are likelier when Muffin scavenges in the Morning. · Level 2: +2 Luck in the Morning. | `step:muffin-scavenger-3` |
| Early Cat Gets the Bird IV (Tier 4) | Muffin gets another turn in the Morning. | `step:muffin-scavenger-4` |
| Food Finished (Tier 1) | When a hiker on Muffin's tile eats the last bite of a food, Muffin gains its Appetite too. · Level 2: their first bite gives Muffin 1 Appetite. · Level 3: every bite but the last gives Muffin 1 Appetite. | `step:muffin-hardy-1` |
| Catsumer (Tier 2, a switch) | On: Appetite Muffin would gain is Energy instead. · Off: Muffin gains Appetite as usual. | `step:muffin-hardy-2` |
| Restless (Tier 3) | Night events can't happen to Muffin while his Energy is full. · Level 2: at 9 or more. · Level 3: at 8 or more. · Level 4: at 7 or more. | `step:muffin-hardy-3` |
| Restless II (Tier 4) | When a phase starts with Muffin's Energy full, he gets another turn that phase. | `step:muffin-hardy-4` |
