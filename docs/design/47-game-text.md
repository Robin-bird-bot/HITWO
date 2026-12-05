# New: December 4

The words for everything new in the December 4 update (opportunities, new challenges and the card reveal). They’re Claude’s first drafts: edit them like the other tabs. Claude Code builds with whatever is here, and the text audit checks these lines with the rest. Empty Description columns are yours to write (the flavor line under the title). The IDs are the ones the code will use.

Ranges are at the card’s first tier, like the Challenges tab. A **Fall** is a random Buzzed, Clumsy, Dejected, Sluggish or Brain Fog, for 1 phase at Tier I, 2 phases at II, 1 day at III, 2 days at IV and 3 days at V.

## New challenges (10)

| Challenge | Tier | Nodes | Where | Minigame | Card text | Description | ID |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Rope Swing | I | Forest, River | Every biome | Rope Swing | If failed: go back, and a Fall for 1 phase. |  | `card:rope-swing` |
| Beekout | I | Forest, Wildlife | Every biome | Beekout | If stung: lose 1–2 Energy, and Allergies for 1 day. |  | `card:beekout` |
| Line-Off | I | Wildlife, Forest | Every biome | Line-Off | If failed: the ants carry off 1–2 Food. |  | `card:line-off` |
| Creepy Ranger Station | II | Any | Every biome | Creepy Ranger Station | If caught: Bleeding for 2–3 phases (1 injury from Tier III). |  | `card:creepy-ranger-station` |
| Rock Skipping | I | River | Every biome | Rock Skipping | If failed: lose 1–2 Energy. |  | `card:rock-skipping` |
| Coastal Cliff | I | Any | Oregon Coast | Coastal Cliff | Short of the goal: go back, and lose 1–2 Energy. Over the edge: stay on this tile, with a Fall for 1 phase. |  | `card:coastal-cliff` |
| Floor Is Lava | I | Mountain | Lava Lands | Floor Is Lava | If the lava catches you: go back, and gain 2 Burning. |  | `card:floor-is-lava` |
| Rattlesnake | I | Forest, Wildlife | High Desert | Sleeping Bear | If caught: go back, and Bleeding for 2 phases. |  | `card:rattlesnake` |
| Mosquito Swatter | I | Forest, River | Marshland | Fly Swatter | Lose 1 Energy for every mosquito that gets through. If 3 get through, you fail: lose 1–2 Appetite. |  | `card:mosquito-swatter` |
| Fossil Dig | I | Any | Painted Hills | Find the Object | If failed: lose 1–2 Appetite. |  | `card:fossil-dig` |

## Changed challenge lines (4)

These change cards already in the Challenges tab. Your edit there wins if the two disagree.

| Challenge | Card text now | What changed | ID |
| --- | --- | --- | --- |
| Fly Swatter | Lose 1 bite on 1 food item for every fly that gets through. If 3 get through, you fail: lose 1–3 Energy. | Your line, with the fly limit (3 at Tier I up to 7 at Tier V) as the fail. | `card:fly-swatter` |
| Rock Climb | If failed: go back, and a Fall for 2 phases (each slip already cost 1 Energy). | Adds the Fall. | `card:rock-climb` |
| Falling Rocks | If failed: go back, Bleeding for 2–3 phases (1 injury from Tier III), and a Fall for 2 phases. | Adds the Fall. | `card:falling-rocks` |
| Sketchy Bridge | If failed: whoever breaks it gets Bleeding for 2 phases (1 injury from Tier III) and a Fall for 1 phase. Those behind go back, and lose 1 Energy. | Adds the Fall for whoever breaks it. | `card:sketchy-bridge` |

## Opportunities (13)

Every opportunity (but Hot Springs): each hiker on the tile can use it once, and keeps what they win. Higher tiers give bigger prizes, and some resource prizes become Morale (small ones) or Energy or Appetite (bigger ones) instead.

| Opportunity | Kind | Where | Card text | Button words | Description | ID |
| --- | --- | --- | --- | --- | --- | --- |
| Rocco’s Shell Game | Minigame | Every biome | Rocco hides a prize under one bin and shuffles. Find it to win it, then take it or go double or nothing (up to 3 times). | TAKE IT · DOUBLE OR NOTHING |  | `card:roccos-shell-game` |
| Resource Memory | Minigame | Every biome | Match pairs of resources: every pair you find is yours. A wrong guess costs a life (4 lives). | — |  | `card:resource-memory` |
| Snake Slots | Minigame | Every biome | The first spin is free. Each spin after that costs 1 random resource from your pack. Cash out any time, but three snakes steal a prize back. Up to 5 spins. | SPIN · CASH OUT · NEXT SPIN: 1 WOOD FROM GDOG · NOTHING TO BET |  | `card:snake-slots` |
| Pinecone Plinko | Minigame | Every biome | Drop 3 pinecones. The middle slots are easy to hit; the edge slots are rare and pay the most. | DROP |  | `card:pinecone-plinko` |
| Citro Tub | Minigame | Every biome | Fish drinks out of the ice tub: cast, wait for the dip, then reel it in without snapping the line. 3 casts. | CAST · REEL |  | `card:citro-tub` |
| Abandoned Ranger Station | Minigame | Every biome | Search the dark station with your headlamp before time runs out (45 s). Keep whatever you find. | — |  | `card:abandoned-ranger-station` |
| Secret Tunnel | Button | Mountain tiles | Everyone who goes moves together to a random tile in the next row up, at no Appetite cost. That tile’s challenge triggers. | GO THROUGH |  | `card:secret-tunnel` |
| Airlift | Button | Every biome | Hikers on any tile can fly back to the start of this biome. Each one cures 1 injury and all conditions, and their Appetite refills. | CALL THE HELICOPTER |  | `card:airlift` |
| Nap Time | Button | Every biome | Gain 2 Energy, but next phase you can’t move, be moved, scavenge, Tend or craft. | TAKE A NAP |  | `card:nap-time` |
| Mysterious Berries | Button | Forest tiles | Gain 1–6 Appetite, with a 50% chance to gain a random negative condition for 1 day. | EAT THE BERRIES |  | `card:mysterious-berries` |
| Predator’s Den | Button | Wildlife tiles | Gain 1–4 Appetite a press, up to 3 times. Each press, a random unrevealed tile in this biome gets a challenge 1 tier higher. | +APPETITE |  | `card:predators-den` |
| Mysterious Pill | Button | Every biome | Gain a random condition for 1 day, good or bad. | TAKE THE PILL |  | `card:mysterious-pill` |
| Hot Springs | Button | Alpine, Glacier Fields, Lava Lands | Soak instead of acting this phase: gain 2 Energy and 3 Morale, and Refreshed for 1 day. 4 soaks left; then the spring is gone. (3–8 soaks, rolled when it’s found.) | SOAK · ALREADY ACTED · On the map: SOAK IN THE HOT SPRINGS · 3 LEFT |  | `card:hot-springs` |

## How to play the new minigames (13)

The words as the game’s pop-ups have them now (the games are built). Edit them here and Claude Code copies them in.

| Minigame | How to play | Harder at higher tiers (the pop-up’s rule lines) | ID |
| --- | --- | --- | --- |
| Rope Swing | Press to jump onto the first rope, press again to let go and fly to the next, and land on the far ledge. Let go on the forward swing to go far. Miss and you fall in the river. One hiker at a time. | Dots show where you’ll fly if you jump now (Tier I) · Dots show your first jump only (Tier II) · Wind gusts push you. Watch the leaves. (Tier III and up) · Frayed ropes (dashed) snap soon after you grab them. (Tier IV and up) | `game:ropeSwing` |
| Beekout | Bounce the bee off the honey dipper to break the comb, and catch every honey jar that falls. Drop the bee and you’re stung: the next hiker takes the dipper. The party shares one board. | A jar you miss: its block grows back. · Bee blocks let out another bee. (Tier II and up) · Dark comb takes two hits. (Tier IV and up) | `game:beekout` |
| Line-Off | Steer the party’s line to the food to grow longer than the ant line. Crashing into a wall or a line slows you and costs length. Be longer than the ants when the 60 seconds run out. | The ants plan the way to the food. (Tier III and up) · The ants cut you off when you get close. (Tier IV and up) | `game:lineOff` |
| Creepy Ranger Station | Find the 3 keys hidden in the dark station. Bears patrol the halls: if one sees you, hide in a locker or barrel before it catches you. Running is faster but loud. Keys you find stay found. | A caught hiker fails; the next one starts at the door. · Bears turn around now and then. (Tier III and up) · One bear wanders anywhere. (Tier V) | `game:creepyStation` |
| Rock Skipping | Each hiker throws one stone. Press the key in each ring before it closes to keep it skipping. The wrong key or a late one and it sinks. The party needs 12 skips in all. | Each ring is a little quicker than the last. · A, S, D and F join the arrows. (Tier III and up) | `game:rockSkipping` |
| Coastal Cliff | Stop the power meter to make a running jump onto the goal zone at the cliff’s edge. Too short and you go back. Too far and you go over the edge. One hiker at a time. | The flag shows the wind. It pushes your jump. (Tier III and up) · The tide slides the goal zone back and forth. (Tier V) | `game:coastalCliff` |
| Floor Is Lava | Run and jump up the ledges to the crater rim. The lava rises the whole time: if it catches you, you go back. One hiker at a time. | Cracked ledges crumble a moment after you land. (Tier II and up) · Some ledges slide, and the lava bursts up. (Tier IV and up) · The hot floor: you’re fast and hard to stop. (Tier V) | `game:floorIsLava` |
| Rocco’s Shell Game | Rocco hides a prize under one bin and shuffles. Follow it and tap its bin to win it. Then take it, or go double or nothing: miss and the pot is gone. One hiker at a time. | Up to 3 doubles. Each one shuffles longer and faster. | `game:roccoShellGame` |
| Resource Memory | Flip two cards at a time to find matching resources. Every pair you find is yours. A wrong guess costs a life (4 lives). One hiker at a time, each with a new deal. | Golden pairs give 2. (Tier III and up) | `game:resourceMemory` |
| Snake Slots | Pull the lever up to 5 times. The first spin is free; each one after costs a random resource from your pack, shown before you spin. Cash out to keep your tray: three snakes steal a prize back. One hiker at a time. | Three 7s win a Tier III item. | `game:snakeSlots` |
| Pinecone Plinko | Slide your pinecone along the top and drop it. It bounces down the knots into a slot. The edge slots are rare and pay the most. 3 drops each, one hiker at a time. | An edge slot can give a Tier III item. (Tier III and up) · A bumper slides along the middle and knocks cones outward. (Tier IV and up) | `game:pineconePlinko` |
| Citro Tub | Fish drinks out of the ice tub. Hold to cast and let go. Press when the bobber dips, not before. Then hold and let go to keep the line in the green while you reel. 3 casts each. | Hold too long and the line snaps; let go too long and it slips off. · Nibbles wiggle the bobber first. Wait for the dip. (Tier II and up) | `game:citroTub` |
| Abandoned Ranger Station | Search the dark station with your headlamp. Walk next to furniture and search it. Walls block your light. You have 45 seconds; keep whatever you find. One hiker at a time. | A footlocker holds a tool, clothes or a blueprint. (Tier II and up) | `game:abandonedStation` |

Numbers in these lines (lives, spins, drops, casts, seconds, skips) are filled in by the game for the card’s tier and the party size; the ones shown are Tier I with 3 hikers.

## The reveal, the end screens and other words

| Where | Text | ID |
| --- | --- | --- |
| Card back ribbon | CHALLENGE · OPPORTUNITY | `reveal:ribbon` |
| Under the face-up card | CLICK TO OPEN (TAP TO OPEN on a phone) | `reveal:hint` |
| Opportunity end screen title | WINNINGS! · NO LUCK | `end:opportunity-title` |
| End screen row, nothing won | NOTHING | `end:nothing` |
| End screen, full pack | NO ROOM: 2 LOST | `end:no-room` |
| End screen moves | BACK ONE TILE · STAYS ON THE TILE | `end:moves` |
| End screen, Fluff Armor | FLUFF ARMOR: NOTHING LOST | `end:fluff-armor` |
| End screen and log, the shortfall penalty | NOT ENOUGH WOOD: −4 ENERGY · Gdog didn’t have enough Wood: −4 Energy (Tier I). | `log:shortfall` |
| Rules, the shortfall penalty | Not enough to lose? The punishment takes what you have, then adds the tier’s penalty. Tier I: lose 4 Energy. II: lose 4 Energy, and Bleeding for 2 phases. III: 1 injury. IV: 1 injury, and lose 4 Energy. V: 2 injuries. | `rules:shortfall` |
| Rules, a Fall | Fall: a random Buzzed, Clumsy, Dejected, Sluggish or Brain Fog, for 1 phase (Tier I), 2 phases (II), 1 day (III), 2 days (IV) or 3 days (V). | `rules:fall` |
| Fly Swatter’s counter | FLIES 2/3 | `mg:flySwatter:flies` |
| Rock Skipping’s counter | SKIPS 9 / 12 | `mg:rockSkipping:skips` |
| Line-Off’s meters | YOU · ANTS | `mg:lineOff:meters` |
| Dodge card lines by biome | On ice: you slide. · Hot ground: you’re fast and hard to stop. | `card:dodge-floor` |
| Placeholder posters | POSTER COMING SOON | `poster:placeholder` |
| Split Path, under the two cards | PICK ONE | `reveal:split-path` |

## More changes (section 15)

| Where | Text | ID |
| --- | --- | --- |
| Mystery space tip | Mystery: contains either a challenge or opportunity of a random tier. | `space:mystery` |
| Encounter button, Merchant | VISIT THE MERCHANT | `map:encounter-merchant` |
| Encounter button, Trader | VISIT THE TRADER | `map:encounter-trader` |
| Encounter button, Trail Infoboard | READ THE INFOBOARD | `map:encounter-infoboard` |
| Encounter button, Hot Springs | SOAK IN THE HOT SPRINGS · 3 LEFT | `map:encounter-hot-springs` |
| Hot Springs log | Gdog soaked in the hot springs: +2 Energy, +3 Morale, Refreshed. | `log:hot-springs` |
| Hot Springs used up (log) | The hot springs have gone cold. | `log:hot-springs-gone` |
| Skill tree level chips | ✓ LEARNED · NEXT · 2 POINTS · 3 POINTS | `trails:level-chips` |
| Trail slot delete button | DELETE | `slots:delete` |
| Delete confirm | Delete Slot 2? · Boreal Forest, Day 4. It’s gone for good. · DELETE · KEEP IT | `slots:delete-confirm` |
| Chaotic Crafter, a changed card face down | CHAOS: NOW A TOOL (the new type) | `craft:chaos-ribbon` |
