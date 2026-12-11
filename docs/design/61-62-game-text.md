# Game text for specs 61 and 62 (Dec 11)

Every new word the player sees in this update. `{name}` and the like fill in. Edit Undo unless it says DM Sans.

---

## Play Together (spec 61)

### In Settings → TESTING (main menu only)

| Where | Words |
| --- | --- |
| The button | `Play Together` |
| Its small line | `· Test the connection between two computers.` |

### HOST or JOIN

| Where | Words |
| --- | --- |
| Top chip | `PLAY TOGETHER · TEST` |
| Back | `‹ BACK` |
| Left half | `HOST` / `START A ROOM ON THIS COMPUTER` |
| Right half | `JOIN` / `TYPE IN A FRIEND'S ROOM CODE` |
| Between | `OR` |
| Bottom | `BOTH COMPUTERS NEED THE INTERNET · THE SAME WI-FI IS BEST` |
| Debug only, under it | `TRY IT WITH A PRETEND PLAYER` |

### Hosting

| Where | Words |
| --- | --- |
| Small | `PLAY TOGETHER · YOU'RE HOSTING` |
| Heading | **Your room code** |
| The steps (DM Sans, the path in Edit Undo) | On the other computer, open the game and go to **SETTINGS → TESTING → PLAY TOGETHER → JOIN**. Then type this code. |
| Where to open it (not on localhost) | `OPEN {address}` |
| Waiting | `WAITING FOR PLAYER 2...` |
| Button | `CANCEL` |
| Small, under it | `TWO WINDOWS ON THIS COMPUTER WORK TOO` |

### Joining

| Where | Words |
| --- | --- |
| Small | `PLAY TOGETHER · JOIN A ROOM` |
| Heading | **Type the room code** |
| Under it (DM Sans) | It's on the host's screen: a word and a number. |
| Buttons | `‹ BACK` · `JOIN` |
| While joining: heading | **Joining {CODE}** |
| While joining (DM Sans) | Finding the host's computer. This takes a few seconds. |
| While joining: button | `CANCEL` |

**When joining fails** (DM Sans, after a red `!`):

| Why | Words |
| --- | --- |
| No room with that code | No room called {CODE}. Check the code on the host's screen, and that the host is still waiting. |
| Couldn't reach it (or 10 seconds passed) | Couldn't reach the room. Check that this computer is online. A VPN or an ad blocker can get in the way too. |
| The room has two players | That room already has two players. |
| The versions differ | The two computers have different versions of the game. Reload the game on both. |

### The lobby

| Where | Words |
| --- | --- |
| Small | `PLAY TOGETHER · ROOM {CODE}` |
| Heading | **You're connected!** |
| Card ribbon | `PLAYER 1` … `P1`, `PLAYER 2` … `P2` |
| Under a name | `THIS COMPUTER · HOST` · `HOST` · `JOINED` · `THIS COMPUTER` |
| No pass | `Player 1` · `Player 2` |
| An empty spot (the joiner left) | `WAITING FOR PLAYER 2...` |
| The test (DM Sans) | In the test, you each move your own hiker in Dodge's box, with nothing to dodge. You'll see the other hiker too, a little see-through. |
| Host's buttons | `LEAVE` · `START TEST` |
| Joiner's buttons | `LEAVE` · `WAITING FOR {HOST} TO START` |

### The link chip

`{KIND} · {N} MS`, after the signal bars. The kinds:

| Kind | Words |
| --- | --- |
| Two windows | `SAME COMPUTER` |
| Same network | `DIRECT ON YOUR WI-FI` |
| Over the internet | `DIRECT OVER THE INTERNET` |
| Through a relay | `THROUGH A RELAY` |

### The test

| Where | Words |
| --- | --- |
| Top left chip | `PLAY TOGETHER TEST` |
| Top right chip | `YOU: P1 · HOST` · `YOU: P2` |
| Over your hiker | `YOU` |
| Over theirs | `{NAME}` |
| Bottom | `MOVE WITH WASD OR THE ARROWS · ESC TO LEAVE` |
| On a phone, bottom | `MOVE WITH THE STICK` |
| The `D` box's lines | `SENT {n}/S` · `GOT {n}/S` · `LAST {n} MS AGO` · `PING {low}–{high} MS, {avg} AVERAGE` · the kind |
| The pretend player's name | `Pretend` |

### Lost the connection

| Where | Words |
| --- | --- |
| Small | `PLAY TOGETHER` |
| Heading | **Lost the connection** |
| Why (DM Sans) | {Name}'s computer stopped answering. It may have gone to sleep, closed the game or lost the Wi-Fi. |
| Buttons | `TRY AGAIN` · `LEAVE` |
| The host left: heading | **The host left** |
| The host left (DM Sans) | {Name} closed the room. |
| The host left: button | `OK` |

---

## How are you playing? (spec 62, section 3)

| Where | Words |
| --- | --- |
| Left half | `COMPUTER` / `MOUSE AND KEYBOARD` |
| Right half | `PHONE` / `TOUCH, HELD SIDEWAYS` |
| Between | `OR` |
| The last pick | `LAST TIME` |
| Bottom | `CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS` |
| For screen readers | Computer: mouse and keyboard · Phone: touch, held sideways |

The plate (`BEFORE WE START` / How are you playing?) is gone.

---

## Pile Dive (spec 62, section 2)

Every `Pile Jump` the player reads becomes `Pile Dive`: the card, its pop-up, the Gallery tile, the tile subtitle (`PILE DIVE · TIER II`), the testing tab and the end screen. Cliff Dive is unchanged.

---

## Pass covers (spec 62, section 4)

### Names, in the shop's order (after Sunset)

`Aurora` · `Galaxy` · `Ocean` · `Campfire` · `Snowfall` · `Lava Lamp` · `Golden` · `Prismatic` · `Nightmare`

### What earns the last three (shown on the locked card, like the flags you unlock)

| Cover | What earns it | Progress |
| --- | --- | --- |
| Golden | Reach 10 summits | `SUMMITS {n} OF 10` |
| Prismatic | Visit every biome | `BIOMES {n} OF {total}` |
| Nightmare | Summit Black Diamond 3 times | `BLACK DIAMOND SUMMITS {n} OF 3` |

Under them, as for every unlock: Custom hikes and the Gallery don't count.

The pass notice, in its usual shape ("Unlocked in the shop: {thing}. You earned it: {why}."):

| Cover | {thing} | {why} |
| --- | --- | --- |
| Golden | the Golden pass cover | 10 summits |
| Prismatic | the Prismatic pass cover | every biome visited |
| Nightmare | the Nightmare pass cover | 3 Black Diamond summits |

---

## Player colors (spec 62, section 5)

| Color | Name |
| --- | --- |
| Rain (new look) | `Rain` (unchanged) |
| New | `Thunderstorm` |
| Heat Wave (new look) | `Heat Wave` (unchanged) |
