# Game text for specs 87, 88 and 89: online co-op (Dec 24)

Every new word. Edit Undo in capitals unless it says DM Sans. `{NAME}` is a player's name, `{HIKER}` a hiker's, `{PLACE}` a tile's place name, and `{N}` a number. No emojis.

## 87. The online hike

### The lobby

| When | Text |
| --- | --- |
| An empty spot | `WAITING FOR A PLAYER…` |
| The host's buttons | `START HIKE` · `START TEST` |
| START HIKE with one player | `START HIKE` (greyed), and DM Sans under it: Needs at least one more player. |
| The room is full (the fifth player) | DM Sans: This room already has four players. |

### Hiker Select

| When | Text |
| --- | --- |
| A spot's tag | `{NAME}` |
| A hiker another player took | `{NAME} HAS THEM` |
| The host gives a spot (3 players) | DM Sans hint: Tap a player to give them this spot. |
| Waiting for READY | `READY` · `WAITING FOR {NAME}…` |
| How Hard? on a joiner's screen | `{NAME} IS PICKING HOW HARD` |

### Planning and DONE

| When | Text |
| --- | --- |
| A planned move's tag | `WAITING` |
| The button | `DONE` |
| After pressing | `DONE · WAITING FOR {NAME}` (more than one: `DONE · WAITING FOR 2 PLAYERS`) |
| Everyone done | `HERE WE GO` (a short toast while the moves start) |
| A move that couldn't happen (log, DM Sans) | {HIKER}'s move was called off: {reason}. They can still act. |
| An extra round, for the others | `WAITING FOR {NAME}` and DM Sans under it: ({HIKER} can still act) |
| A player chip's states | `PLANNING` · `DONE` · `READING` · `AWAY` |

### Move All requests

| When | Text |
| --- | --- |
| On the mover's hiker card | `{HIKER} · REQUESTED`, then `COMING` or `STAYING` |
| The other player's window | `{NAME} WANTS TO BRING {HIKER} TO {PLACE}.` · `YES` · `NO` |
| Their plan would be replaced | DM Sans: {HIKER}'s planned move will be replaced. |
| The hiker already acted (mover's toast) | `{HIKER} ALREADY ACTED.` |
| Their DONE while a request waits | `ANSWER {NAME} FIRST` |
| The mover can cancel | `CANCEL REQUEST` |

### The party's windows and votes

| When | Text |
| --- | --- |
| CONTINUE strip | the players' chips; DM Sans under it: Waiting for {NAME}. |
| A vote opens | `{NAME} WANTS TO END THE HIKE.` · `AGREE` · `NOT YET` (also `…TO ABANDON THE HIKE.` and `…TO KEEP GOING.`) |
| Someone said NOT YET | DM Sans toast: {NAME} isn't ready to end the hike. |
| The Woods Monster's gift | DM Sans: Tap a tome. The most taps wins. |
| Sold out (shops) | `SOLD OUT` and DM Sans: {NAME} got the last one. Your caps are back. |
| Giving to another player's hiker (their toast) | DM Sans: {NAME} gave {HIKER} {item}. |

### Dropping out

| When | Text |
| --- | --- |
| Everyone | `{NAME} LOST CONNECTION` |
| The host's buttons | `WAIT` · `PLAY {NAME}'S HIKERS` |
| The host is gone | `WAITING FOR {NAME}…` and DM Sans: The hike is safe on their device. |
| Back | DM Sans toast: {NAME} is back. |
| Leaving | `LEAVE HIKE` → `LEAVE THE HIKE? {HOST} WILL TAKE YOUR HIKERS.` · `LEAVE` · `STAY` |
| Past Hikes, for a player who left | `LEFT EARLY` |
| Reopening an online save alone | `PLAY ON ALONE` · `WAIT FOR PLAYERS` |
| The slot's tag | `ONLINE` |

### Noticing it's your move

| When | Text |
| --- | --- |
| The tab title | `YOUR MOVE! · HIKE IN THE WOODS` |
| A nudge arrives | DM Sans toast: {NAME} is waiting for you. |
| Custom's timer | `TURN TIMER` · `OFF` / `{N} S` |

## 88. Minigames online

| When | Text |
| --- | --- |
| The count-in for a live game | `EVERYONE AT ONCE` (as today) |
| A side-by-side game's corner strip | each player's chip and score, no words |
| Watching | `{NAME} IS PLAYING` |
| A result came from the bot | DM Sans, on the end screen: {NAME}'s result came in late, so the bot finished for them. |
| The Gallery toggle | `PLAY TOGETHER` |
| The lobby's button to the Gallery (Claude's call: the spec has no way there) | `GALLERY` |
| A co-op game without a link | `PLAY TOGETHER TO TRY` |
| Spooky Ghost!'s and Squirrel Theft's bars | `{NAME}'S SANITY` · `{NAME}'S HAPPY` |
| Abandoned Ranger Station's cameras (Claude's call: the spec has none) TODO(wyatt) | `YOU'RE ON THE CAMERAS` · `CAM {N}` · `OUT` · `HOLD TO FIX` · `HONEY` · `HONEY {SECONDS}` · `AREA {N}` · `WATCHING THE CAMERAS` |
| Its hint line, on a computer | `CLICK A ROOM TO LOOK. HOLD ON A CAMERA THAT'S OUT TO FIX IT. HONEY DRAWS THE BEARS THERE.` |
| On a phone, whose buttons are `HONEY` and `FIX` | `TAP A ROOM TO LOOK · HOLD FIX WHEN ITS CAMERA IS OUT · HONEY DRAWS THE BEARS THERE` |
| Fallen Branch's hint line, two to a saw (Claude's call) TODO(wyatt) | `PRESS {A OR D} IN TIME, IN TURN WITH THE OTHER HANDLE. CUT EVERYONE'S LOG.` · on a phone `SWIPE OR PRESS SAW, IN TURN WITH THE OTHER HANDLE. CUT EVERYONE'S LOG.` |

### How each game is played together

One rule line, first under How to play, tagged `TOGETHER` (Claude's words, in `src/minigames/popups/together.ts`). TODO(wyatt)

| Game | Line |
| --- | --- |
| Side by side | Everyone plays at once, each with their own hikers. |
| Watched | You play your own hikers' turns, and watch the others'. |
| Dodge | Each player has a hiker in the box, all at once. |
| Crossing | Each player crosses with a hiker of their own, all at once. |
| Train! | Each player runs with a hiker of their own, all at once. |
| Rafting | Each player paddles on one side of the raft. |
| Camp Cleanup | Each player steers a line of their own hikers. Everyone still needs their bags. |
| Line-Off | Each player steers a line of their own hikers, and theirs has to be longer than the ants'. |
| Trail Blocks | Each player clears a way of their own. |
| Whaccoon! | One raccoon, one whack: the first to whack it gets it. |
| Fallen Branch | You share a saw: one pulls left, one pulls right. (2 players) · Two players share a saw: one pulls left, one pulls right. (3 or 4) |
| Ember Watch | Everyone throws, in every wave. |
| Campfire Sing-Along | Everyone sings at once, each with their own notes. |
| Leaf Raker | Each player has a rake of their own. |
| Sleeping Bear | Everyone sneaks past at the same time. |
| Berry Patch | Each player picks with a hiker of their own, all at once. |
| Corral | Each player lays rope with a hiker of their own, all at once. |
| Cocoa Counter | Each player has a hiker and a tray of their own. |
| Spooky Ghost! | Each player has a smaller light and their own sanity. Anyone can find anyone's mittens. |
| Floor Is Lava | Each player climbs with a hiker of their own, all at once. |
| Bountiful Ranger Station | Each player searches with a hiker of their own, all at once. |
| Abandoned Ranger Station | One of you searches with only a small light. The other watches the cameras, and puts honey out to draw the bears. (2 players) · Two of you search with only a small light. The rest watch the cameras, and put honey out to draw the bears. (3 or 4) |
| Traildle | Everyone guesses, whoever's pair it is. The guesses are split between you. |
| Fake Trail Signs | Each player has a rule only they can see, and real signs follow all of them. |
| Memory Puzzle | The picks go round the players, one card each, so a match takes two of you. |
| Find the Object | Anyone can find anything. |
| Leaf Search | Anyone can find anyone's mitten. |
| Remember the Path | You walk your own hikers' paths. Everyone can see them. |
| Trail Map | You turn the tiles while your hiker's up. |
| Picture Puzzle | Anyone can move a piece. One that someone's holding is theirs until they let go. |
| Cracked Pots | Anyone can move a piece. One that someone's holding is theirs until they let go. |
| Pack It Up | Anyone can move a piece. One that someone's holding is theirs until they let go. |
| Minefield | Turns go round the players, one square each. |
| Safari | The questions go round the players. |

## 89. Co-op games and pair tiles

### Pair tiles

| When | Text |
| --- | --- |
| A scouted pair tile's card | `ALONE: {GAME}` and `TOGETHER: {GAME}` |
| A scan that knows kind and tier | `CHALLENGE · TIER {N} · PAIR` |
| The badge's tooltip (DM Sans) | A pair tile: land here with another player's hiker for a co-op game. |
| The pop-up's tag | `TOGETHER` |
| The testing tab's category | `TOGETHER` |

### Line up jobs

| Game | 1st | 2nd | 3rd | 4th |
| --- | --- | --- | --- | --- |
| Supply Line (2) | `UP AND DOWN` | `LEFT AND RIGHT` | | |
| Supply Line (3) | `UP` | `DOWN` | `LEFT AND RIGHT` | |
| Supply Line (4) | `UP` | `DOWN` | `LEFT` | `RIGHT` |
| Map & Compass | `WALKS` | `READS THE MAP` | `WALKS` | `READS THE MAP` |
| Canoe Carry | `FRONT` | `BACK` | `MIDDLE` / `FRONT RIGHT` | `BACK RIGHT` |
| Cover Me! | `PICKS` | `SLINGSHOT` | `PICKS` | `SLINGSHOT` |
| Trail Crew | `AXE` | `PICKAXE` | `BUCKET` | `WHISTLE` |

Line up's line under the jobs (DM Sans): Move a hiker higher or lower to swap jobs.

### Sort Resource

| When | Text |
| --- | --- |
| Notes heading | `{NAME}'S FIELD NOTES` |
| Tool tray | `YOUR TOOLS` · `PIPETTE` · `MAGNIFYING GLASS` · `UV LAMP` · `SCALE` |
| Tool hints (DM Sans) | A drop turns some things purple for a moment. · Shows whether tiny bugs live on it. · Some things glow under it. · Weighs it: heavy or light. |
| Tool armed (DM Sans) | Tap an item to use the {tool}. |
| Tool tags | `CHANGED` / `NO CHANGE` · `BUGS` / `NO BUGS` · `GLOWS` / `NO GLOW` · `HEAVY` / `LIGHT` |
| Cooling down (toast) | `THE {TOOL} IS STILL COOLING DOWN` |
| Wrong bin (toast) | `NOT IN {BIN}: IT WENT BACK TO THE TABLE` |
| The bar | `{N} OF {N} SORTED` · `MISTAKES COST 5 S` or `MISTAKES` with boxes |
| The radio | a crossed-out old line, and `RADIO: {KINDS} ARE {A} NOW, NOT {B}.` |
| Radio toast | `RADIO: ONE OF THE NOTES JUST CHANGED` |
| End | `ALL SORTED!` · `TIME'S UP` · `TOO MANY MISTAKES` |

The note lines themselves come from the generator: `{Things} are {property}.`, `{Property} things go in {bin}.`, `Things {descriptor} go in {bin}.`, `{B} {A-nouns} are {descriptor}.` The words for properties, descriptors and herrings are in `SR` in `sort.js`.

### Build-a-Tent

| When | Text |
| --- | --- |
| The pieces bar | `GROUND CLOTH` · `POLES` · `TARP` · `STAKES` · `MALLET` · `ROPE` · `RAIN FLY` |
| A hiker's hands | `EMPTY HANDS` · `{PIECE}` · `FLASHLIGHT` |
| The raccoon (toast) | `A RACCOON MADE YOU DROP IT!` |
| End | `TENT'S UP!` · `TIME'S UP` and DM Sans: Still out in the maze: {pieces}. |

### Trail Crew

| When | Text |
| --- | --- |
| The bar | `BLOCKS LEFT {N}` |
| By a stump | `E TO SWAP` (phone: `SWAP`) |
| A ribbon gate, to someone else | `ONLY {NAME}` |
| Tools | `AXE` · `PICKAXE` · `BUCKET` · `WHISTLE` |
| End | `TRAIL CLEAR!` · `TIME'S UP` |

### Supply Line

| When | Text |
| --- | --- |
| The bar | `TO CAMP {N} M OF {N} M` |
| Bumps | `BUMPS {N} OF 3` |
| A clock | `+5` |
| Back to a post (toast) | `BACK TO THE LAST POST` |
| End | `SUPPLIES IN!` · `TIME'S UP` |

### Lost in the Maze

| When | Text |
| --- | --- |
| The bar | `DUSK` |
| Holler | `SPACE TO HOLLER` · on a holler, over the rings: `OVER HERE!` |
| The gardener (toast) | `THE GARDENER SENT YOU BACK` |
| End | `FOUND EACH OTHER!` · `IT'S DARK` |

### Map & Compass

| When | Text |
| --- | --- |
| Chips | `{NAME}'S SCREEN · WALKING` · `{NAME}'S SCREEN · THE MAP` |
| Off the trail | `LOST! BACK TO THE LAST LANDMARK` |
| Map marks | `START` and a flag (no other words on the map) |
| End | `MADE IT!` · `TIME'S UP` |

### Shadow Puppets

| When | Text |
| --- | --- |
| The bar | `SHAPES {N} OF {N}` |
| The tray | `LEFT HAND` · `RIGHT HAND` · `GEL` · `TURN` |
| The target card | `MAKE THIS` |
| Depth tags over the hikers | `IN FRONT` · `BEHIND` (3 or 4 players: `IN FRONT` · `MIDDLE` · `BEHIND`, or `1ST` to `4TH` from the lantern) |
| A player's chip | `{NAME} · IN FRONT · {GEL}` |
| A part right | the part glows (no words) |
| End | `WHAT A SHADOW!` · `TIME'S UP` |

### Canoe Carry

| When | Text |
| --- | --- |
| The bar | `SCRATCHES {N} OF 5` |
| Over a log | `LIFT!` |
| End | `IN THE LAKE!` · `IT CRACKED` · `TIME'S UP` |

### Cover Me!

| When | Text |
| --- | --- |
| The bar | `BERRIES {N} OF {N}` |
| A sting (toast) | `STUNG! -2 BERRIES` |
| End | `BASKET FULL!` · `TIME'S UP` |
