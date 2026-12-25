# 93. Game text: continuing a saved online hike (Dec 25)

Every line the player sees from spec 93, §2. `{HOST}`, `{NAME}` and the rest are filled in. Pixel-font lines are upper case as shown; DM Sans lines are in sentence case. No emojis.

## The Playing Together panel

| Where | Text |
| --- | --- |
| The row's label | `HIKE` |
| The choices | `NEW HIKE` · `CONTINUE · {N}` |
| Help line, new hike (as now) | Click a box to give that hiker to the next player, or leave it empty. |
| Help line, continuing | The save keeps who plays which hiker. |
| Help line, CONTINUE with none saved | No online hikes saved yet. |
| A knocked-out hiker's chip | `OUT` |

## Continue a Hike (the window)

| Where | Text |
| --- | --- |
| Kicker | `ONLINE · ROOM {CODE} · {HOST}'S SLOT {N} · CONTINUING` |
| Title | Continue a Hike |
| A hike's button | `Slot {N}` · `{LEVEL} · DAY {D} · {PHASE}` · each player's name |
| Tag: a saved player who isn't here | `{NAME} ISN'T HERE` |
| Tag: someone else takes their place | `{NEW} PLAYS FOR {OLD}` |
| Tag: saved for fewer than are here | `FOR {N} PLAYERS · {M} ARE HERE` |
| Empty spot, the host | Only online hikes are here. |
| Empty spot, a joiner with a save of their own | You have an online hike with {HOST} in your **Slot {N}**. To play it, host a room and pick it here. |
| Empty spot, any other joiner | Only {HOST}'s online hikes are here. |
| The pane's corner | `SLOT {N} · LAST PLAYED {MON} {D}` |
| The pane's line | Day {D}, {Phase}, in the {Biome} (biome {B} of {total}). |
| The pane's line, Black Diamond | Day {D}, {Phase}, in {Area}, area {A} of 3. |
| Box: hikers | `HIKERS` · `{N}` · {N} knocked out |
| Box: length | `LENGTH` · Normal · 2 biomes, or Full · 3 biomes (Black Diamond: One biome · 3 areas) |
| Box: caps | `CAPS` · `{N}` · in the pouch |
| The map's corner | `{BIOME} · BIOME {B}` |
| Bottom row, the host (as How Hard?) | `Back` · `EVERYONE SEES THESE ON THE BOARD` · `DONE` |
| Bottom row, a joiner (as now) | `ONLY THE HOST, {HOST}, CAN CHANGE THESE` |

## The clearing

| Where | Text |
| --- | --- |
| The board's label | `CONTINUING · {LEVEL} · DAY {D}` and under it `{NAME} {N} · {NAME} {N}` |
| The host's button | `CONTINUE HIKE` |
| Toast: picked | `{HOST} PICKED A SAVED HIKE · {LEVEL} · DAY {D}` |
| Toast: back to new | `{HOST} PICKED A NEW HIKE` |
| Toast: too many now | `{NAME} JOINED · THAT HIKE IS FOR {N}` |

`{PHASE}` is MORNING, AFTERNOON or NIGHT (Morning, Afternoon, Night in the pane's line). `{LEVEL}` is EASY, MEDIUM, HARD, BLACK DIAMOND or CUSTOM.
