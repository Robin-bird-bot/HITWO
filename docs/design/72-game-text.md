# Game text for spec 72 (Dec 19): pass and play Co-op

Edit Undo unless it says DM Sans. `{P1}`, `{P2}` and `{player}` are pass names; `{hiker}` is a hiker's name. Names and labels show in capitals where the Edit Undo text around them does.

## Starting

| Where | Words |
| --- | --- |
| The menu's Multiplayer button, its line (was `CO-OP AND VERSUS ON ONE SCREEN · COMING LATER`) | `PASS AND PLAY ON ONE DEVICE` |
| The chooser: first choice | `PASS AND PLAY` |
| Its line (DM Sans) | `Two players take turns on this device.` |
| The chooser: second choice (dimmed) | `TWO SCREENS` · `COMING LATER` |
| Player 2's pass pick, title | `PLAYER 2, WHO’S HIKING?` |
| Its line (DM Sans) | `{P1} is player 1.` |
| The turns screen, title | `HOW DO YOU TAKE TURNS?` |
| Its line (DM Sans) | `{P1} and {P2} on this device` |
| NORMAL's line (DM Sans) | `{P1} plays first, then {P2}. The same every phase.` |
| SERPENTINE's line (DM Sans) | `Whoever went second goes first next phase.` |
| CHOSEN's line (DM Sans) | `Each morning, put the hikers in order. It holds for the whole day.` |
| Buttons | `BACK`, `NEXT` |
| A pass and play slot, under its name | `CO-OP WITH {P2}` |
| Continuing without player 2's pass (DM Sans) | `{P2}’s pass isn’t on this device, so only your pass gets this hike.` |

## Hiker Select

| Where | Words |
| --- | --- |
| The players bar's label | `PLAYERS` |
| A player's chip | `{player} ▾` |
| The bar's line (DM Sans) | `Tap a spot’s name tag to give it to the other player.` |
| A spot's tag (was `HIKER n ▾`) | `{player} ▾` |
| The tag's pick, title (a hiker in the spot) | `WHO PLAYS {hiker}?` |
| The tag's pick, title (an empty spot) | `WHO PLAYS THIS SPOT?` |
| A color the other player has, in the color pick (DM Sans) | `{player} has this one.` |
| START HIKE dimmed (DM Sans) | `Each player needs a hiker.` |

## The trail

| Where | Words |
| --- | --- |
| The turn chip | `{player}’S TURN` (Chosen: `{hiker}’S TURN`) |
| The hiker panel's header and the map's action tip, Normal and Serpentine (was `{HIKER}’S TURN`) | `{HIKER}` (Chosen keeps `{HIKER}’S TURN`) |
| The phone's turn card, under the hiker's name | `{player}’S TURN` |
| The acted count | `{n} OF {the current player's hikers} ACTED` |
| The END button, first player | `DONE · {next player}’S TURN` |
| The END button, Chosen (not the last hiker) | `DONE · {next hiker}’S TURN` |
| The END button, the last turn | `END MORNING` / `END AFTERNOON` / Sleep All, as today |
| Its small line | `{n} hikers haven’t acted` (as today) |
| The END check, title | `End your turn?` |
| Its message (DM Sans) | `{names} haven’t acted yet. End your turn anyway?` (`hasn’t` for one) |
| Its buttons | `KEEP PLAYING`, `END MY TURN` |
| The other player's hiker, its label | `{player}’S HIKER` |
| Tapping the other player's hiker (DM Sans) | `That’s {player}’s hiker.` |
| Tapping a hiker out of turn in Chosen (DM Sans) | `It’s {hiker}’s turn.` |

## The handoff

| Where | Words |
| --- | --- |
| The band across the top | `PASS THE DEVICE` |
| Big | `{player}’S TURN` |
| Its button | `CONTINUE` |
| Chosen only, under the hiker's portrait | `{HIKER}` |
| In a minigame (any kind) | The same three: `PASS THE DEVICE`, `{player}’S TURN`, `CONTINUE` |
| The split timer, inside each player's segment | `{player}` |

Nothing else goes on the handoff: no phase, no hikers' names (except Chosen's one hiker), no seconds.

## Chosen's order screen

| Where | Words |
| --- | --- |
| Title | `DAY {n} · WHO GOES WHEN?` |
| Its line (DM Sans) | `The order holds all day: morning, afternoon and night.` |
| The help line (DM Sans) | `Drag a hiker, or use the arrows. Either player can change it.` |
| The button | `START DAY` |

## The score

| Where | Words |
| --- | --- |
| The team's column head | `THE PARTY` |
| A player's column head | `{player} · {n} HIKERS` (`HIKER` for one) |
| Party level and Days in a player's column | `team` |
| Caps nobody's hiker earned (DM Sans) | `+{n} shared` |
| Injuries in a player's column (DM Sans) | `of {n} hikers` (`of 1` for one) |
| Under the board (DM Sans) | `Each player’s column counts their own hikers.` |
| A Past Hike entry, under its name | `CO-OP WITH {other player}` |

## Testing (debug and the Gallery's MORE SETTINGS)

| Where | Words |
| --- | --- |
| The switch | `PASS AND PLAY` |
| Its line (DM Sans) | `Two pretend players, two hikers each.` |
