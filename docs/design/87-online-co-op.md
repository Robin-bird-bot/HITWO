# 87. Online co-op (split screen): one hike on 2 to 4 screens (Dec 24, second pass)

Wyatt, Dec 23:

> "The relay is working perfectly. So now we can start building multiple-device multiplayer. At max, I want to be able to have 4 players playing, each controlling 1 hiker, but it could also be 3-2 players, with 2 players and 2 hikers being the main way to play. With multi device, both players should be going at the same time… I think waiting for movement until both are dones is best though."

And Dec 24: "make sure we have everything we need to make the split-screen co-op mode, and package it."

This is that mode. "Split screen" here means **separate devices** (Wyatt, Dec 24): each player plays on their own computer or phone. Two windows on one computer also work, for testing. It's built on:

- spec 61 (Play Together: rooms, links, the lobby);
- spec 65 (the relay; Wyatt's `ICE_SERVERS` secret is set);
- spec 72 (pass and play: hiker owners, colors, the score);
- spec 74 (Move All with another player's hiker);
- the plan in the design doc's **Online co-op** tab (Dec 23).

The minigames online are spec 88. Pair tiles and the nine co-op games are spec 89.

- **What changed in the second pass (Dec 24, afternoon):**
  - the way in, from the Multiplayer window (§2.1);
  - the Trailhead, a lobby you can walk around in, with a tent for each player and the settings board (§2.3);
  - Hiker Select dims the other players' spots (§3.1);
  - packing online: picks per player, scans that wait for everyone with picks, and resources all at once (§3.2);
  - a note on a versus mode, for later (§11).
- **Branches:**
  - already merged, from package 46's version of this spec: `online-lobby` (PR #262: the room for 4, Hiker Select together) and `online-engine` (PR #263: §4);
  - `online-host` (§5 to §8), as package 46 had it;
  - `online-trailhead` (§2, this pass): the way in, and the Trailhead with tents and the settings board, in place of the merged lobby;
  - `online-start` (§3, this pass): Hiker Select's own spots, and packing online.
- **Numbers** in [brackets] go in a new `BALANCE.online`, with `TODO(wyatt)`.
- **The words** are in `87-89-game-text.md`.
- **Mock-ups** (in `docs/mockups/dec24/`):
  - `87-lobby.png`, `87-lobby-tent.png`, plus the playable Trailhead in `coop-prototype/`;
  - `87-lobby-settings-host.png`, `87-lobby-settings-custom.png` and `87-lobby-settings-joiner.png` (the real How Hard? window, with Custom as a fifth level and the co-op panel under it);
  - `87-hiker-select-online.png`;
  - `87-slots-items.png` and `87-slots-resources.png`.
  - There are none for the hike screens: every new piece there reuses one that exists (the move arrow and cost chip, the player color chips, the pop-up windows, the handoff box's look).
- **Pass and play doesn't change.** Every rule here applies only when `state.coop.mode === 'online'`.

## 1. What it is

| Players | The usual split |
| --- | --- |
| 2 (the main way) | 2 and 2 |
| 3 | 2 for the host, 1 and 1 |
| 4 | 1 each |

The host hands out the party's four hiker boxes at the settings board (§2.3), so any split works, with up to 4 hikers, as long as every player has at least one.

- **Who acts:** a player acts only for their own hikers. The engine already checks this for pass and play (`ownerOf`, `turnReason`).
- **Instant actions:** scavenging, crafting, eating and the rest happen as soon as they're picked.
- **Moves wait:** a move waits until every player has pressed DONE. Then all the moves happen, one at a time in party order.
- **Challenges:** they play after the moves, one at a time. Hikers who landed on the same challenge play it together.
- **Extra rounds:** hikers who can still act get another round.
- **Colors:** each player's hikers wear that player's color, as in pass and play (spec 72, section 6).
- **The host:** the player who makes the room. Their device runs the hike and keeps the save.

## 2. The way in, and the Trailhead

### 2.1 The way in

Today Play Together is only in Settings → Testing, and the Multiplayer window's second button, **Two Screens**, says `COMING LATER` (`src/ui/menu/MultiWindow.tsx`).

- **That button becomes Play Together:** `Play Together`, with DM Sans under it: "2 to 4 players, each on their own device." Its side label reads `ONLINE ▸`. (Claude's call: the code and spec 61 already call it Play Together, and "Two Screens" undersells four.)
- **The shake, the `COMING LATER` tag and its note go.** The `aria-label` becomes "Play Together".
- **It opens spec 61's screens** as today: HOST or JOIN, the room code and link, the link check. After those comes the Trailhead (§2.3), instead of today's lobby panel.
- **The Settings → Testing row stays**, for the Dodge test.

### 2.2 The room grows to 4

Today a room holds two (`session.ts` sends `full` when `conn` is taken).

- **A star:** joiners connect to the host only. The host relays what each needs. Joiners never link to each other.
- **The room** holds up to [4] players. The fifth gets `full`.
- **Color clashes:** as §6.5 of spec 61, extended to 4. A joiner whose color is taken moves to the first free default (orange, blue, yellow, purple).
- **`PROTOCOL_VERSION`** goes to 2. A version-1 joiner gets `version`, as today.
- **Two windows on one computer** keep working over `BroadcastChannel` (`localLink.ts`), now for up to 4 windows, for testing. The mode itself is for separate devices.

### 2.3 The Trailhead (the lobby)

Wyatt, Dec 24:

> "Let's also make a fun lobby while waiting for other players. It would be nice if it was one you could interact with, maybe move around or do things while waiting."

The lobby is a small clearing at the start of the trail. Everyone who has joined is there as a little hiker in their color, and they can all walk around and do things while the others arrive.

Wyatt, later on Dec 24:

> "What if instead of the cabin, each player had their own colored tent around the middle. They could go to the tent to pull up a window, which would allow them to access things like changing their color, or maybe even the shop/opening new packs if it wouldn't be too difficult or costly. The board could become a settings board, where the players can go look at the current settings and mode, and the host can pick them (such as what difficulty, size, etc.)"

And: "let's make it match the one from the actual menu when choosing the difficulties."

Wyatt, Dec 25:

> "For the lobby: make the smores take longer to roast, and replace 'perfect' with 'golden,' since my mom actually prefers them burnt. Add fishing, to the top of the pond, and doing it pulls out a random river resource. Add some other little camping interactions to do--maybe have things the player can interact with to collect resources, like a bush/tree, a rock/ore vein, etc. And a cooking setup and a crafting bench where they can look at recipes for items they have revealed in the gallery."

He chose that the resources are for cooking and crafting in the lobby, and later:

> "Let's move the fire to the middle of the camp, make it a bit bigger and better animation, and have little stumps around it that players can sit on. Let's move the stone to the side where the fire was, and make it go much less far when the player kicks it, so they can dribble it. We can also replace the bell with one of the new resource spots or crafting station if it's feeling a bit crowded, since I don't think we need the bell. Let's make it so the crafting window shows a grid layout of squares with the pictures of the items you can make on one side, and then a window on the other side which shows the currently selected item. That window shows you the name, the art in bigger detail, the tier, the description of it's effect, the recipe, and even allows you to change the quality to see how the different levels change the item. We also don't need the text pop-up at the top to appear for everything, like a player cooking something, since it kind of crowds the space. Let's have a text pop-up that shows how many players are waiting at the trail head/ out of the total players, when there are players waiting, and other important things like a player joining, or the host changing the settings."

("The stone" is read as the pinecone, the one thing you kick.)

- **Try it:** the co-op games page's first card, The Trailhead, is playable. There the other players are bots that join over time. Its source is `docs/mockups/dec24/coop-prototype/src/lobby.js`, and its numbers (the map, the speeds, the times) are the ones to use.
- **Mock-ups:**
  - `87-lobby.png` (redrawn Dec 25): three players and their tents; Wyatt mines the ore vein with his second hiker behind him, Mom fishes with a bite on her line, and Player 3 roasts a marshmallow on a stump by the fire, in the middle of camp;
  - `87-lobby-kitchen.png` and `87-lobby-bench.png`: the camp kitchen and the workbench (the grid and the picked item, with its Quality);
  - `87-lobby-pouch.png`: your pouch;
  - `87-lobby-tent.png`: Wyatt's tent window;
  - `87-lobby-settings-host.png`, `87-lobby-settings-custom.png` and `87-lobby-settings-joiner.png`: the board's windows, made from the real How Hard? window.

**The look**

- A 320×240 pixel scene in the minigame greens (spec 89's look), scaled up with crisp pixels.
- **The clearing:**
  - trees all around the edge, with a gap at the top for the trail and one at the bottom where players arrive;
  - a tent for each player, in their color, around the pitch in the middle (by spot: Wyatt top left, Mom top right, Player 3 bottom left, Player 4 bottom right). A tent pops up when its player joins, and folds away when they leave;
  - the settings board (top right), with `SETTINGS` over it and the hike's settings on a label under it;
  - the trailhead arch at the top;
  - **the campfire in the middle of camp** (Dec 25), bigger than before: a ring of stones, crossed logs, five flame tongues that flicker on their own (outlined dark so they read on the grass), rising embers, and a soft glow on the ground that breathes with the flames; **six stumps** around it to sit on;
  - **the pinecone pitch on the left** (where the fire was): mown grass, a halfway line, and two pairs of stumps as the goals, [64] px apart, with the pinecone between them;
  - the lake and its dock at the bottom right, and **the fishing rock** on the pond's top shore, with a bucket and a rod leaning on it;
  - **the gathering spots** (Dec 25): the bush (top left, where the bell was), the game trail (a fallen log with paw prints, top left), the rock and the ore vein (top, between the arch and the board), the woodpile (a chopping stump with its axe and split logs, right, by a tree), and the cooler (bottom left, by the kitchen). Each shows how many finds it has left: mushrooms and tufts of grass at the bush's foot, chips by the rock, glints in the ore, logs on the pile, fur or bones by the log;
  - **the camp kitchen** (bottom left): a table with a camp stove, a pot on it and a cutting board, and steam for a moment after someone cooks;
  - **the workbench** (top left, between the bush and the arch): a saw, a hammer and a vise on top.
- **No bell** (Wyatt, Dec 25).
- **Where everything is:** the prototype's `LOBBY` (in `lobby.js`) has every place and size; use its numbers.
- **Everyone** is a small hiker in their player color, with their name over them. Labels are HTML over the canvas, at screen size, as in the minigames.
- **A player with more than one hiker** has the others following behind them in a line, in the same color, [11] px apart along the path they walked (Wyatt, Dec 24). Only the leader has a name. Followers stop when the leader stops, go into the tent with them, and can kick the pinecone too.
- **The side panel** shows:
  - the room code, big;
  - the four spots, each with name, color and state (`JOINING…`, `HERE`, `IN THE TENT` or `AT THE TRAILHEAD`), plus the link chip (`local`, `lan`, `internet`, `relay`) and the ping; `HOST` under the host; an empty spot reads `WAITING FOR A PLAYER…`;
  - the room's goals and best skip, once there are any (`GOALS 2 · 1   BEST SKIP 5`);
  - for the host, `START HIKE` (from 2 players up) and `START TEST` (the Dodge test, as today); the others see `{NAME} STARTS THE HIKE` there;
  - a short help.

**Controls**

| | Computer | Phone |
| --- | --- | --- |
| Walk | WASD or the arrow keys, or click where to go | Tap where to go |
| Use | E near something (a hint shows what); hold E for the woodpile, the ore vein and the marshmallow | A `USE` button appears near something (held the same way) |
| Your pouch | P, or click the pouch chip | Tap the pouch chip |
| Say | 1 to 4 | A `SAY` button with the four |

**Things to do**

| Thing | How | What happens |
| --- | --- | --- |
| Your tent | E at its door | Your tent window opens (below). Your hiker goes inside, the door lights up, and the others see `IN THE TENT`. Another player's tent only shows their name (`MOM'S TENT`). |
| The settings board | E in front of it | How Hard?, with Custom as a fifth level and the co-op panel under it (below). The host can change them; everyone else can look. |
| The pinecone | Walk into it | A short kick (Dec 25): it rolls at [72] px/s and slows fast ([0.05] of its speed left after a second), so it goes about [25] px and you can dribble it. It bounces off trees, tents and stumps. Between a pair of goal stumps it scores: `GOAL!` in a bubble at that goal, the panel counts that side's goal, and the pinecone goes back to the pitch's middle. |
| A stump by the fire | E | You sit on it, facing the fire (the stump hides your legs). Any key to walk stands you up. One player a stump. |
| The campfire | Hold E, sitting on a stump or standing beside it | A marshmallow browns on a stick, slower than before (Dec 25). Let go: under [2] s `GOOEY`, under [4.5] s `GOLDEN`, under [6.5] s `TOASTY`, longer `BURNT!`. It shows over your head for everyone. None is the best: the hint says `LET GO WHEN IT’S HOW YOU LIKE IT`. |
| The dock | E at the dock | A stone skips 1 to 7 times (low counts most often): `{N} SKIPS!`. The panel shows the room's best. |
| The fishing rock | E to cast, E again when it bites | Below. |
| The bush, the woodpile, the rock, the ore vein, the game trail, the cooler | E (hold E at the woodpile and the ore vein) | You find a resource for your pouch. Below. |
| The camp kitchen, the workbench | E | Their windows open. Below. |
| Your pouch | P, or the pouch chip at the top left | Its window opens. Below. |
| Say something | 1 to 4 | `HI!`, `LET'S GO!`, `WAIT UP!` or `WOO!` (with a hop), in a bubble for [2.2] s. |

**Gathering and fishing** (Dec 25)

Every spot gives a resource from its node, by weight, into your pouch. A find is 1, or [25%] of the time 2. It floats up from your hiker as the resource's icon and `+1` or `+2`.

| Spot | How | Gives (weight) |
| --- | --- | --- |
| The bush | E | Grass (4), Moss (3), Mushroom (3) |
| The woodpile | Hold E for [1] s (a bar fills over your head) | Wood |
| The rock | E | Stone (7), Flint (3) |
| The ore vein | Hold E for [1.4] s | Metal (6), Salt (4) |
| The game trail | E | Fur (5), Bones (5) |
| The cooler | E | Meat (6), Oil (4) |
| The fishing rock | E to cast; E again after the bite | Fish (4), Clay (2), Shell (2), Seaweed (2) |

- **Spots run out and come back:** each spot has [3] finds for the whole room, and one comes back every [6] s. An empty spot's hint says `NOTHING LEFT · BACK SOON`, and its look shows fewer things.
- **Letting go early** of a hold finds nothing. Walking away stops it.
- **Fishing has no limit.** E casts: your line runs to a bobber on the water. After [1.5]–[4] s the bobber dips, rings spread, and a `!` shows over it: E within [0.8] s catches. E before the bite: `TOO SOON`. Too late: `IT GOT AWAY`. Walking off reels in. The hint says `E WHEN IT BITES`, then `E: CATCH IT!`.
- **Your pouch holds [9]** of each resource. Over that: `NO ROOM FOR MORE {RESOURCE}`.

**Your pouch** (Dec 25)

- **The pouch chip** at the top left of the scene shows what you have (each resource's icon and count) and `MADE {N}`. P or a tap on it opens the window.
- **The window** (`87-lobby-pouch.png`, the Trailhead's greens): FINDS, all 16 resources with their counts (none dimmed); MADE, each thing you made with its tier and Quality pips, and:
  - food: `EAT` (`YUM!` over your head, with a hop, and it's gone);
  - anything else: `SHOW` (its picture over your head for everyone, [2.5] s);
  - `GIVE TO {NAME}` when another player is within [28] px (it goes to their pouch, its picture shows over their head, and you say `FOR YOU, {NAME}!`); greyed `GIVE` otherwise, with `Stand next to someone to give them something.`
- **Lobby only:** `Lobby only: your finds and what you make stay at the Trailhead.` Nothing in the pouch goes into the hike.

**The camp kitchen and the workbench** (Dec 25)

E at the kitchen opens the CAMP KITCHEN (food); E at the workbench opens the WORKBENCH (tabs TOOLS, CLOTHES, SHELTERS; trinkets have no recipes). Both are the same window in the Trailhead's greens (`87-lobby-kitchen.png`, `87-lobby-bench.png`):

- **Top:** the title, CLOSE, the tabs (the workbench), and a strip with your pouch.
- **Left, the grid:** a square for every item of that type **your pass has seen in the Gallery** (`record.seenItems`), by tier then name: its picture and its tier in the corner. Squares you can make now are bright with a light edge; the others are dimmer. Then a dashed `?` square for each item of the type not seen yet. A tap picks a square.
- **Right, the picked item:**
  - its picture big on a light square, its name, `TIER {N} {TYPE}`, and its counter at that Quality (`2 BITES`, `3 USES`, `2 DEPLOYMENTS`);
  - **QUALITY:** five buttons of pips (`◆◇◇◇◇` to `◆◆◆◆◆`); picking one changes the words and the counter to that Quality's (`itemText(def, q)` and `fullCounters(def, q)`, the item card's own). An item with one fixed Quality shows `ALWAYS {N}` with the buttons greyed. The window remembers your Quality while it's open;
  - what it does at that Quality, in a dark box;
  - **RECIPE:** each part as a chip with the resource's icon, `have/need` and its name (`0/1 CLAY`), dashed red when you're short; `ANY {N}` and `{N} OF ONE KIND` chips for the recipe's open parts;
  - **COOK AT QUALITY {N}** (the kitchen) or **MAKE AT QUALITY {N}** (the workbench), or greyed `NOT ENOUGH IN YOUR POUCH`.
- **Under it:** `{N} more to find: an item you've seen on a hike (it's in the Gallery) shows up here.` and `Lobby only: what you cook here stays at the Trailhead.` (or `make`).
- **Paying:** the recipe's named resources first; a part that wants one kind of a node takes the kind you have most of; `ANY` parts take from what you have most of. Making takes them from your pouch, and the item goes in at the Quality picked.
- **When you make something,** you say `COOKED A {ITEM}!` (or `MADE AN {ITEM}!`) in your bubble, its picture shows over your head for everyone, and the kitchen steams. No toast.

**The top line** (Dec 25)

The toasts at the top of the scene are only for what everyone should know:

- `{N} OF {M} AT THE TRAILHEAD` whenever anyone who's HERE is under the arch (not a toast that fades: it stays while they wait), then `STARTING IN 3`, `2`, `1`;
- `{NAME} JOINED` and `{NAME} LEFT`;
- the host's settings: `{NAME} SET THE LEVEL TO HARD` (or the length or preset) and the hiker box toasts.

Everything else is a bubble over the player who did it (`COOKED A BURGER!`, `FOR YOU, MOM!`, `3 SKIPS!`, `GOLDEN`), or in the scene where it happened (`GOAL!` at the goal). The top line sits above an open window, as now.

**Your tent**

A window in the Trailhead's greens, like the prototype's (`87-lobby-tent.png`). E, Esc or CLOSE shuts it, and your hiker steps back out.

- **YOUR COLOR:** the player colors your pass owns, as swatches with their names.
  - Pick one and your hiker, tent, name chip and spot change to it on every screen.
  - A color another player is using is dim, with their name, and can't be picked (the color clash rule, §2.2).
  - A color your pass doesn't own is dim, with `TRADING POST` under it.
  - Your pass remembers the color for the next room. (Claude's call.)
- **TRADING POST:** `OPEN THE TRADING POST` opens the game's own Trading Post (`src/ui/shop/TradingPost.tsx`), the same one as on the menu, with its packs, card art and cosmetics, from your own pass.
  - It opens over the Trailhead. The room stays connected underneath: the others keep playing, your hiker waits in your tent, and your device keeps sending its place.
  - Its EXIT (or Esc) comes back to your tent window.
  - Anything you get there is yours at once: a new color shows in YOUR COLOR, and a new hiker reaches Hiker Select (your device sends its updated unlocks, §5.1).
  - **If it turns out costly** (the shop's background on a phone while the room runs, say), build the tent with YOUR COLOR first and bring the Trading Post in a follow-up branch, and say so in the PR.

**The settings board**

Wyatt, Dec 24: "What if we made custom mode a separate difficulty that shows up under black diamond, and then we have a separate window/section below the main window which displays the settings for co-op."

The board opens the game's own How Hard? window (`src/ui/levels/HowHardWindow.tsx`), in its own look, as on the menu, with a second panel under it for the co-op settings. Neither is redrawn in pixels.

- **Mock-ups,** all made from the real How Hard? window:
  - `87-lobby-settings-host.png`: the host's, with Medium picked, and the boxes as Wyatt, Wyatt, Mom and empty;
  - `87-lobby-settings-custom.png`: the host's, with Custom picked, and three players;
  - `87-lobby-settings-joiner.png`: a joiner's, closed for changes.
- **The window is a little shorter** than the menu's (about 770 high in the 1600×1000 stage, from 960), so the co-op panel fits under it. The trail map keeps its size; the space it loses is the empty gap under the pane and the window's bottom margin.

*How Hard?*

- **As today:** the levels on the left, and the level's pane on the right (its line, LENGTH, the three cards, what it adds, and the trail map).
- **A fifth level, Custom,** under Black Diamond, with Custom's gear mark and color (`CUSTOM_MARK`, `CUSTOM_COLOR` in `config/difficulty.ts`). The five buttons share the column's height. Picking it shows Custom's pane instead of a level's:
  - `Custom`, and the line "Your own rules, from {your / {HOST}'s} presets.";
  - **PRESETS:** the host's saved presets as chips, and `LAST RULES` first (the rules of the host's last Custom hike, or the defaults);
  - **three cards** from the picked rules: BIOMES, TILES A BIOME and CHALLENGES;
  - **the hardness meter and the caps line,** as in the Custom Hike window's bottom row;
  - **for the host, `Edit the rules ▶`,** which opens the Custom Hike window (`src/ui/custom/CustomHikeWindow.tsx`) with the picked preset's rules. Its Back and START both come back to this window, keeping the rules (START doesn't start the hike here). Joiners see the pane without the button.
  - LENGTH and the trail map aren't shown for Custom: its rules set the biomes.
- **Custom here is online only.** The menu's How Hard? keeps its four levels; single player still gets Custom from the Singleplayer window, as today. (Claude's call: say if the menu should get the fifth level too.)
- **The kicker** reads `ONLINE · ROOM {CODE} · {HOST}'S SLOT {N}`. The slot is the host's next free one. With none free, the host's kicker reads `PICK A SLOT` and opens Pick a Trail Slot, as today.
- **The bottom row:** the host's `Back` and `DONE` both close it, and the dev box's place says `EVERYONE SEES THESE ON THE BOARD`.

*The co-op panel (under How Hard?)*

A second window in the same parchment look, as wide as How Hard?, about 190 high, from the window's left edge:

- **Left:** the kicker `ONLINE · ROOM {CODE}` and the title `Playing Together`.
- **Middle:** MODE, in LENGTH's style: `CO-OP` (picked) and `VERSUS · LATER` (greyed, §11). Under it, a line of help (below).
- **Right, HIKERS: four boxes** in a row, one per hiker in party order (Wyatt, Dec 24: "4 boxes with a character icon in each, color coded to which hiker is controlling them, and with that player's name").
  - A box holds the hiker icon (the menu's Singleplayer hiker, `menuIcons.tsx`), the player's name and `HIKER {N}`, on that player's color. On a light color (`light: true` in `playerColors.ts`) the icon and words are dark; otherwise cream.
  - An empty box is grey and dashed, with a grey X and `NO HIKER`.
  - **The host clicks a box to cycle it:** through the players HERE in spot order, then empty, then back to the first player. A toast tells everyone: `WYATT GAVE HIKER 3 TO MOM` or `WYATT LEFT HIKER 4 EMPTY`.
  - **Every player needs a hiker.** While a player has none, the help line turns red (`EVERY PLAYER NEEDS A HIKER: MOM HAS NONE`), and START HIKE and the arch countdown wait.
  - **The usual split** (the table in §1) fills the boxes when the room opens. While the host hasn't changed them, they follow the usual split as players join.
  - **After the host changes them:** a player who joins takes the first empty box, or else the last box of whoever has the most. A player who leaves leaves their boxes empty.
  - **The help line:** the host's says "Click a box to give that hiker to the next player, or leave it empty." A joiner's says "{HOST} hands out the hikers."
- Its picked buttons use the kicker's green.

*On a joiner's screen*

Both windows are the same, closed for changes:

- the unpicked levels are at [45%], and LENGTH, the presets, MODE and the hiker boxes can't be pressed;
- Back is hidden, and DONE reads `CLOSE`;
- the note reads `ONLY THE HOST, {NAME}, CAN CHANGE THESE`.

*Everyone*

- **Black Diamond** is open if it's open on the host's pass. The presets are the host's.
- **Changes show at once** on every device: the label under the board, any open copy of the windows, the followers in the clearing, and a toast: `{NAME} SET THE LEVEL TO HARD` (or the length or preset), or the box toasts above.
- **START HIKE uses them:** How Hard? is no longer asked after START HIKE (§3).

**Starting**

- **The host's START HIKE** works any time 2 or more players are HERE.
- **Or the arch:** when everyone who's HERE (2 or more) stands under the arch for [3] s, the hike starts. A bar fills under the arch, then `STARTING IN 3`, `2`, `1`. It stops if anyone steps out, or if a new player joins.
- Either way, every device goes on to §3.

**Joining and leaving**

- A joiner walks in from the bottom path, and everyone sees the toast `{NAME} JOINED`.
- A player who leaves fades out: `{NAME} LEFT`.

**Sounds**

- Use today's sounds where they fit (footsteps, the UI pop).
- New ones: a kick, a splash and a skip, a crackle near the fire (louder the closer you are), a rustle (the bush), chops (the woodpile), a crack (the rock), pick taps (the ore vein), the cooler's lid, a cast, a plop and a reel (fishing), a sizzle (the kitchen), and a saw-and-hammer (the workbench). Make them with the toolkit (`tools/audio/`), as the other sounds.
- No new music: the menu's keeps playing.

**Nothing is saved** from the room itself: the goals, the best skip, every pouch and everything made belong to that room only, and go when the hike starts. Your color (above) and anything from the Trading Post are saved on your own pass, as on the menu.

**The network** (spec 61's link, with the Dodge test's smoothing, `smooth.ts`)

- **Your own hiker moves at once**, with no wait. Each device sends its hiker's place [15] times a second in a `lob` message: `{ x, y, facing, doing }`. The host passes everyone's on (the star). Other players' hikers are smoothed as in the Dodge test.
- **The host runs the pinecone:**
  - When a device sees its hiker touch the pinecone, it sends `kick { dir, speed }`.
  - The host applies the kick, and sends the pinecone's place in its [15] Hz `lob`.
  - The kicker's own screen moves the pinecone at once, then eases to the host's.
- **Events:** says, marshmallow results, skips, finds, catches, makes, eats and shows are worked out on the device that did them. Each is sent as a `lobEvent` and shown on every device when it arrives. Sitting is part of `doing` in `lob` (`sit:{stump}`), and a stump another player sits on can't be taken.
- **The spots' finds are the host's:** E at a spot sends `take { spot }`; the host answers `took { spot, ok }` and sends `spots { left }` to everyone when a count changes. On `ok`, the device rolls its own find. Fishing needs no `take`.
- **Giving:** `give { to, item, q }` goes through the host to that player, who adds it to their pouch.
- **The arch countdown is the host's:** it watches everyone's place and sends `countdown { n }` or `countdown { cancel }`.
- **In the tent:** `doing` is `tent` while your tent window or the Trading Post is open, and the others draw your hiker inside.
- **Your color:** a joiner sends `color { color }`. The host checks it against the others' and sends the room's colors to everyone (or refuses a clash).
- **The settings are the host's:** the host sends `settings { level, length, boxes, custom, slot }` whenever they change, and to every player who joins. `boxes` is the four boxes, each a player's spot or `null`. `level` can be `custom`, and then `custom` holds the rules and the preset's name. A joiner's copy of the windows only shows them.
- **After the Trading Post:** a joiner sends `pass { unlocked, colors }`, so Hiker Select and the color list know what's new.

**The code**

- **Pure, with tests** (`src/net/trailhead.ts`): the clearing's map, walking and collisions, the tents, the pinecone, the goals and the arch, the stumps, and the spots.
  - Trees, tents, the board, the fire, the stumps, the spots' rocks and stumps, the kitchen, the workbench, the lake and the edges stop you.
  - A kick goes about [25] px; a goal needs the pinecone moving into the goal.
  - Sitting: one player a stump; walking stands you up.
  - A spot's finds: [3], one back every [6] s, a hold that ends early finds nothing; the weights.
  - Fishing: too soon, caught, got away.
  - E at your own tent's door opens it; at another player's tent it doesn't.
  - A kick between the stumps scores for that side, and the pinecone goes back to the middle.
  - The arch countdown starts with everyone under it, and stops when one steps out or a new player joins.
  - The bots from the prototype, for tests and for trying it alone.
- **Cooking and making, pure, with tests** (`src/net/campCraft.ts`): which recipes a pass sees (`record.seenItems`, the Gallery's own items), paying a recipe from a pouch (named parts, then node parts, then `ANY`), refusing when short, and the pouch's [9] each.
- **The windows:** `src/ui/together/CampCraft.tsx` (the kitchen and workbench window: the grid and the picked item, with the item card's own words through `itemText` and `fullCounters`) and `CampPouch.tsx`, in the tent window's greens, with the game's item art (`ASSETS.itemArt`) and resource art.
- **The settings, pure, with tests** (`src/net/roomSettings.ts`): the usual split for 1 to 4 players; cycling a box (players in spot order, then empty); a join taking an empty box, or the last box of whoever has the most; a leave emptying that player's boxes; "every player needs a hiker"; and a joiner's `settings` refused.
- **Followers, pure, with tests** (in `src/net/trailhead.ts`): each device keeps every leader's recent path and places that player's followers along it, [11] px apart. Followers aren't sent over the network.
- **The scene** is a canvas in `src/ui/together/Trailhead.tsx`, which replaces today's `Lobby` panel in `TogetherScreens.tsx`. The side panel keeps what that panel shows today.
- **How Hard? online:** `HowHardWindow` takes an optional `online` prop: the kicker, Custom as a fifth level (its pane reuses the Custom Hike window's presets row, hardness meter and caps line), the co-op panel under it, and `readOnly` for joiners. Without it, the menu's How Hard? doesn't change.
- **The Trading Post over the Trailhead:** `TradingPost` is shown as a layer over the Trailhead (its `onExit` goes back to the tent), so the room's session isn't unmounted.
- **Already built** (`online-lobby`, PR #262): the room for 4, `OnlineSetup.tsx` and Hiker Select together. This section changes that branch's lobby into the Trailhead, and moves How Hard? from `OnlineSetup` to the board.

## 3. Starting an online hike

1. **START HIKE** (or the arch, §2.3) goes straight on, with the settings from the board (§2.3). Nobody waits on How Hard? here any more.
2. **Hiker Select** opens on every device (§3.1).
3. **Packing** runs on every device (§3.2).
4. **The save:** the hike goes in the host's next free slot, marked `ONLINE`, with every player's name.
5. **Everyone's pass** gets the hike in Past Hikes at the end, with its stamps and summits, as pass and play does (spec 72, section 8). Caps and unlocks go to each pass for its own hikers.

### 3.1 Hiker Select online

Wyatt, Dec 24:

> "In the select a hiker menu, have the slots that the player is not controlling at low opacity, and the one that's theirs normal so they know which slot they control. They can't put hikers in slots other than their own."

**Mock-up:** `87-hiker-select-online.png`, made from the real pass-and-play screen (Wyatt's screen; Ellie is in his spot, Finn in Mom's).

- **Spots are tagged by player,** as in pass and play (spec 72, section 2).
- **Your spots** look as they do today.
- **Other players' spots** are at [35%] opacity with a little less color, and closed to you: no dropping, no tapping, no trait picks. Their hiker and traits appear there live as they pick.
- **Only into your own spots:** you can drag a hiker only into your own spots. One dropped on another player's spot goes back.
- **The pool:**
  - Each card shows only your own pill, not one per player.
  - A hiker another player took is greyed, with `{NAME} HAS THEM` in their color.
- **The hint:** pass and play's "Tap a spot's name tag to give it to the other player." becomes, online: "Drag a hiker into your spots. The dim spots are {NAME}'s: they pick on their own screen." With more players: "The dim spots are the other players'."
- **The spots follow the board's hiker boxes** (§2.3): each spot belongs to its box's player, and an empty box means no spot, so the party has as many hikers as filled boxes. Nobody hands out spots here any more.
- **Unlocks:** each player picks from **their own pass's** unlocked hikers. A joiner sends its unlocked list with `hello` (§5.1).
- **Starting traits:** each player picks their own hikers'.
- **RANDOM and TEAM BUILDER** fill only your own spots. Keys come from your own pass.
- **READY:** each player presses READY once their own hikers and traits are picked. The host's START HIKE waits for everyone's.

### 3.2 Packing online

Wyatt, Dec 24:

> "For the slots, maybe we give each player 1 or 2 picks for the item slots, depending on how many players there are, and the slots only respin when all players that have picks yet have selected respin. For the resource slots, we could have every player spin their own slots at the same time, so people don't have to wait for others."

**Mock-ups:** `87-slots-items.png` and `87-slots-resources.png`, both made from the real TrailMate screen.

- **TrailMate stays as it is.** Packing is pure and seeded (`src/packing/logic.ts`), so online it runs like the hike:
  - each tap is an action sent to the host in a `pack` message (§5.1);
  - the host applies the actions in order and passes them to everyone.

**Items: one machine, shared**

- **Everyone sees the same 5 reels.**
- **Picks per player.** The party's picks are as today: 2, plus 1 per hiker (`picksFor`), plus extras and the level's. Online they're split between the players in party order, as evenly as possible. Earlier players get the extra one.

  | Players | Hikers | The party's picks | Each player's |
  | --- | --- | --- | --- |
  | 2 | 2 and 2 | 6 | 3 and 3 |
  | 3 | 2, 1 and 1 | 6 | 2, 2 and 2 |
  | 4 | 1 each | 6 | 2, 2, 1 and 1 |

  - **Packed Toolbox's** extra picks go to the player whose hiker brought it.
  - **The level's** extra pick (Easy +1) joins the split.
  - **Black Diamond's** cap (3 at most) is split the same way, so with 4 players the last player gets none, and sees `NO PICKS ON BLACK DIAMOND`.
  - **Full bags:** a player whose hikers can't hold their share passes the rest to the next player.
  - Wyatt said "1 or 2 each". See Claude's calls (§10) for that.
- **Taking:**
  - You take from any lit reel, but only into your own hikers' bags: click the reel then your hiker, or drag.
  - Other players' trays are at [35%] opacity and closed to you.
  - On every screen, the reel's shutter shows which hiker it went to.
- **Two at once:** when two players reach for the same reel, the first to reach the host gets it. The second sees `{NAME} GOT IT FIRST` and keeps the pick.
- **Scans wait for everyone who still has picks:**
  - SCAN becomes a vote. Pressing it marks you ready (`RESCAN · 1 OF 2`), and pressing it again takes that back.
  - The reels spin once every player who still has picks has pressed.
  - The strip by the antenna shows who has pressed: one color chip per player, dim once they've pressed, as in the CONTINUE strip (§4.7), with `RESCAN · WAITING FOR {NAME}`.
  - The first free scan works the same way, so nobody misses the first look. So does Second Wind's free scan.
  - A player with no picks left can't press. Their button reads `YOUR PICKS ARE IN`, and the scan doesn't wait for them.
  - A rescan uses one of the party's battery cells (3, shared, as today). With none left, SCAN is greyed for everyone.
- **The plate** reads `YOUR PICKS: {N} LEFT`, with everyone's under it: `WYATT 1 LEFT · MOM 1 LEFT`.
- **As today**, for the one shared machine: rows, the jackpot lock, cap bonuses and Second Wind. After a jackpot, the first take locks the rest for everyone.
- **When every pick is in**, everyone sees `ALL PACKED`, and after [2] s the step moves on by itself, so nobody waits for a press on NEXT: RESOURCES.

**Resources: everyone at once**

- **Each player gets their own 3-reel machine** for their own hikers, taken in party order. Everyone scans at the same time, so no one waits.
- **As today:** each hiker takes 2 bundles, with a free scan and their own 2 rescans.
- **The trays:** your hikers' trays are lit, and other players' are dim. Their bundles appear there as they take them.
- **Each player's machine has its own random stream** (from the hike's seed and the player), so one player's scans never change another's reels.
- **Done first:** you see `WAITING FOR {NAME}`, with what they still have to take (`MOM · FINN 1 OF 2`). The Odds and Paytable still open.
- **When everyone's done,** the host's `START THE HIKE` lights. The others see `{NAME} STARTS THE HIKE`.

**The code**

- **The state:** `PackingState` gets an optional `online` part.
  - For the items: `playerOf` (each seat's player), `share` (each player's picks) and `votes` (who has pressed SCAN).
  - For the resources: `machines`, one per player, each with its own `rng`, `reels`, `respins`, `freeSpin`, `jackpotOpen`, `turn` (which of that player's hikers is up) and `last`.
- **The functions:** `picksLeftFor(s, p)`, `targetsFor(s, p)`, `vote(s, p)` and `unvote(s, p)`. `spin` and `take` take the player.
- **Without `online`, everything is as today.** Single player and pass and play don't change, and their tests pass untouched.
- **Tests:**
  - the split for 2, 3 and 4 players, with Packed Toolbox, Easy and Black Diamond;
  - a take into another player's hiker is refused;
  - a scan waits for every player with picks, and skips those with none;
  - two takes of one reel: the second is refused and keeps its pick;
  - the resource machines run at once, and one player's scans don't change another's reels;
  - the same actions on two copies give the same state.

## 4. The engine: players at once

All of §4 is pure engine (`src/engine`), with tests, before any networking. A test can play an online hike with no network by applying actions for each player in turn.

### 4.1 The online mode

- `CoopState` gets `mode: 'pass' | 'online'`. Older saves have no `mode` and read as `'pass'`.
- `PlayerIndex` widens to `0 | 1 | 2 | 3`.
  - `players` becomes an array of 2 to 4.
  - Pass and play still makes exactly 2, and every pass-and-play check (`turn`, `holder`, `passDevice`) stays.
- In online mode there are no turns: `upHikers` is every able hiker, and `turnReason` only checks the owner.

### 4.2 Windows per player

Today the game has one slot for each window. Online, a second player's scavenge would overwrite the first's.

**Your own windows** move into a map keyed by player, `state.coop.windows[player]`:

| Today's slot | Online |
| --- | --- |
| `scavenge` | `windows[p].scavenge` |
| `crafting` | `windows[p].crafting` |
| `traitPick` | `windows[p].traitPick` |
| `crates` | `windows[p].crates` (each player picks for their hikers who played) |
| `geoCache` | `windows[p].geoCache` (the opener's player) |
| `tacticalPicks` | `windows[p].tacticalPicks` |
| presents (spec 85) | `windows[p].crafting`, as today |

The other windows are **the party's**: `challenge`, `challengeQueue`, `station`, `summitChoice`, the night recap and night events, the Woods Monster's entrance and gift, the level-up reel, storm and smog notices.

- **The getters:** a few functions read the slot for a player: `scavengeOf(state, p)`, `craftingOf(state, p)` and so on. In single player and pass and play they return today's slot, so the UI changes in one place.
- **`somethingOpen`** becomes `somethingOpenFor(state, p)` for that player's own windows, plus `partyOpen(state)`.
- **Two at once:** two players can scavenge the same tile at once. The host settles them in the order the actions arrive. The second window reads the live Abundance and redraws, and a confirm is checked again when it arrives.
- **Shops:** Ranger Station, Merchant and Traveling Trader are party windows. Everyone shops for their own hikers at once. Caps and stock are shared: when two reach for the last one, the first gets it and the second sees `SOLD OUT` and keeps what they'd have paid.
- **Giving, tending and teaching** another player's hiker are allowed on the same tile. Its owner sees a toast. Taking from another player's hiker still needs that hiker passed out, as in pass and play.

### 4.3 Planned moves and DONE

New actions:

| Action | What it does |
| --- | --- |
| `planMove { hikerId, path }` | Stores the move in `state.coop.plans[hikerId]` with its cost. Nothing moves and nothing is paid. Planning again replaces it. |
| `cancelPlan { hikerId }` | Drops it. |
| `done { player }` | That player is done planning. Instant actions still work, and planning again un-does DONE. |
| `undone { player }` | Takes DONE back. |

- **The look:** the arrow and cost chip of a real move, dotted, in the player's color, with a `WAITING` tag. Every device draws every plan live.
- **The map stays put:** instant actions see hikers where they stand now. So giving an item needs both hikers on the same tile before the moves.
- **The last DONE** runs the moves. They happen one after another in party order (hiker 1 first), each as a normal `move` action, so every move rule still runs:
  - each is checked again when its turn comes;
  - one that can't happen anymore (the path is blocked, Appetite went, the shoes were given away) is cancelled, the hiker keeps their action, and the log says why;
  - checks like "alone" or "with another hiker" see only the moves made before it.
- **Free moves** (Jogging Shoes, Fast, Stalker) don't use the hiker's action, so the hiker can still act after (§4.5).
- **Stalker** moves to where its target is at the moment Stalker's own move happens.

### 4.4 Challenges after the moves

Arrivals reveal their tiles as today. Challenges, opportunities and trials wait until every hiker has landed, then open one at a time in party order. That's `challengeQueue` as today, filled by the round.

- Hikers who landed on the same tile this round play its challenge together, even if they belong to different players. Pair tiles (spec 89, §1) choose a co-op game here.
- **Prepare** (the challenge pop-up): each player prepares their own hikers, and it starts when they're all READY.
- **Minigames** are spec 88. Until 88 is in, every minigame plays one hiker at a time with everyone watching (spec 88, §5), so step 2 is playable.

### 4.5 Extra rounds

After the moves and the challenges, any hiker who still has an action gets another round. That covers a free move, an action given back (Motivated, the refund effects, Redolph's MOVE AGAIN) and a cancelled move.

- Only those hikers' players plan. The others see `WAITING FOR MOM` and can still give, look and read.
- Moves in that round wait for those players' DONE only, then happen the same way.
- At most [3] extra rounds a phase, so a loop can't hold the hike.
- **The phase ends** when no hiker has an action left, or when every player presses END. It never ends while any window is open, anyone's own or the party's.
- **Night** works the same way. Sleeping and keeping watch happen as soon as they're picked. Sleep All and Rest and Go cover only the pressing player's own hikers.

### 4.6 Move All with another player's hiker

Spec 74's rule, with the window on the other device instead of passed across.

| | The mover (Wyatt) | The other player (Mom) |
| --- | --- | --- |
| Move All | His own hikers on the tile are planned at once. Each of Mom's there gets a request: `ELLIE · REQUESTED`. | A window in Wyatt's color: `WYATT WANTS TO BRING ELLIE TO THE RIVER.` YES / NO. It sits on top, and she can keep planning around it. |
| Mom already planned Ellie | | YES replaces it, and the window says so. |
| Ellie already acted | No request: `ELLIE ALREADY ACTED.` | Nothing |
| Waiting | Ellie's arrow is grey. Wyatt can cancel. | Her DONE reads `ANSWER WYATT FIRST`. |
| Mom says NO | Wyatt's own hikers still go. | |

New actions: `requestMove { hikerId, path, by }`, `answerRequest { hikerId, yes }`, `cancelRequest { hikerId }`.

### 4.7 The party's windows and votes

- **CONTINUE:** a party window moves on when every player has pressed CONTINUE. A strip of color chips shows who's still reading, and a chip goes dim when its player has pressed.
  - The state lives in `state.coop.ready: PlayerIndex[]`, with a `partyContinue { player }` action.
  - The last one closes the window, using today's close action.
- **Votes:** keep going, end the hike and abandon need every player. The first press opens the vote on every screen (`MOM WANTS TO END THE HIKE. AGREE / NOT YET`). NOT YET closes it for everyone.
- **The Woods Monster's gift** (three tomes): each player taps one. The most taps wins, and a tie goes to the player whose hiker met him.
- **Infoboard, Trail Sign, Overlook:** anyone opens them, only on their own screen. Pins are shared.
- **The booklet, Settings, the log, the camera** are local only. Nothing is sent.

### 4.8 Tests (engine)

- Two players scavenge one tile at once, and their windows never mix. The second sees the first's Abundance.
- **Plans:**
  - Two players plan, both press DONE, and the moves happen in party order.
  - A plan made impossible by an earlier move is cancelled with its action kept.
- **Move All:** a request, then YES, NO and cancel. DONE is blocked until an answer.
- **Free moves:** a free move gives an extra round. Three extra rounds is the cap.
- **Phase end:** the phase can't end with any window open.
- **Shops:** the last item goes to the first buyer, and the second keeps their caps.
- **Pass and play:** every pass-and-play test still passes untouched.
- **Determinism:** the same action list applied to two copies gives the same state (a fingerprint match).

## 5. The host and the list of actions

### 5.1 Messages (protocol 2)

| Message | From | What it carries |
| --- | --- | --- |
| `hello` | joiner | version, player card, colors, **unlocked hikers** |
| `welcome` | host | everyone's cards, your spot |
| `lobby` | host | the spots as they stand (cards, links, pings) |
| `lob` | both | the Trailhead: each device's hiker place `{ x, y, facing, doing }` [15] times a second; from the host, everyone's and the pinecone's |
| `kick` | joiner | `{ dir, speed }`: its hiker touched the pinecone |
| `lobEvent` | both | a say, a marshmallow result, a skip, a find, a catch, cooked or made, eaten, shown |
| `take`, `took`, `spots` | joiner, host, host | a spot's finds: `take { spot }`, `took { spot, ok }`, and everyone's `spots { left }` |
| `give` | both | `{ to, item, q }`, through the host |
| `countdown` | host | the arch: `{ n }` or `{ cancel }` |
| `color` | both | a joiner's new color from its tent; from the host, everyone's colors (or a refusal) |
| `settings` | host | the board's settings: `{ level, length, boxes, custom, slot }` (`level` may be `custom`; `boxes` is four spots or `null`), on every change and to each joiner |
| `pass` | joiner | after the Trading Post: its updated `{ unlocked, colors }` |
| `select` | both | Hiker Select picks and READY |
| `pack` | both | packing: a joiner's tap as a packing action (scan vote, take); from the host, `{ seq, action, by }` |
| `act` | joiner | `{ id, action }`: a tap, as an engine action |
| `applied` | host | `{ seq, action, by }` to every device |
| `refused` | host | `{ id, reason }` to the one who sent it (shown as a toast, as today) |
| `fp` | everyone | `{ seq, hash }` every [20] actions |
| `state` | host | the whole state, when a fingerprint doesn't match or a player rejoins |
| `mg` | both | minigame traffic (spec 88) |
| `nudge` | host | play the nudge sound |
| `ping`, `pong`, `bye` | both | as today |

### 5.2 How an action travels

1. A tap makes an engine action, as today.
2. A joiner sends it to the host as `act`. The host's own taps skip the network.
3. The host checks it with today's `validate`, including that the hiker is the sender's. A refusal comes back as `refused` and shows as today's toast.
4. The host applies it, gives it the next `seq`, saves, and sends `applied` to everyone.
5. Every device applies every `applied` action in `seq` order to its own copy. The engine is pure and seeded, so all copies stay the same.

- **A tap** costs one trip to the host and back (about 50–200 ms, more through the relay). The host's own taps are instant.
- **Drag and windows** feel instant on every device, because dragging an arrow or flipping through a window is local until confirm.
- **Fingerprints:** every [20] actions each device sends a short hash of its state, leaving out the log's text and anything local. On a mismatch the host sends that device `state`, and the log notes `RESYNCED` (debug only).
- **No clock or `Math.random` in the engine:** a test greps `src/engine` for `Date.now`, `performance.now` and `Math.random` (outside `rng.ts` and tests) and fails if it finds any.

### 5.3 Dropping out and rejoining

- **A player drops:** the others carry on planning. That player's DONE waits. Every screen shows `MOM LOST CONNECTION`, and the host also gets WAIT and PLAY HER HIKERS.
  - PLAY HER HIKERS hands her hikers to the host until she's back.
  - In a minigame, the game's bot plays her hikers (spec 88, §1).
- **Rejoining:** she rejoins with the same room code, gets `state`, and has her hikers back.
- **The host drops:** everyone sees `WAITING FOR WYATT`. The hike is saved on the host after every action, so he reopens it from his slot (it reopens as a room with the same code) and the others rejoin. The host can't be switched in this spec.
- **Leaving for good:** LEAVE HIKE asks to confirm. The host takes over that player's hikers, and the hike carries on. Her pass still gets the hike in Past Hikes, marked `LEFT EARLY`.

### 5.4 Noticing it's your move

- When something waits for you (planning starts, a request, a party window, your turn in a minigame), play a soft sound. If the tab is hidden, its title becomes `YOUR MOVE! · HIKE IN THE WOODS`.
- The waiting strip names who it waits for. The host can tap a waiting player's chip to send a **nudge** (a sound on their device), at most once every [15] s.
- **Turn timer:** none by default. Custom mode gets an optional one ([60] s a round; at zero the player is DONE as planned).

## 6. What each screen shows

- **The players bar** (from pass and play's `PlayersBar`): one chip per player, with their color and name, and their state: `PLANNING`, `DONE`, `READING` or `AWAY`.
- **The DONE button** sits where END TURN is in pass and play. It reads `DONE`, then `DONE · WAITING FOR MOM`. Pressing again un-does it.
- **END** (end the phase) asks every player, and shows as a chip on the bar.
- **Your own hikers** are full color. Other players' hikers have a small color chip and can't be dragged, but can be tapped to look.
- **Windows** you didn't open never appear on your screen, except party windows.

## 7. Saving

- The host's slot keeps the save, marked `ONLINE`, with every player's name and card.
- Joiners keep no save of the hike. A joiner's device keeps the room code and their spot for [24] h, so a rejoin after closing the tab finds it.
- Reopening an online save without the others: the host gets `PLAY ON ALONE` (the host takes every hiker, and it becomes a single-player hike) or `WAIT FOR PLAYERS` (the room opens).

## 8. Tests (network)

The pretend player from spec 61 (§9) stands in for joiners in tests.

- **Lobby:** four links on one `BroadcastChannel`, and the fifth gets `full`.
- **The Trailhead:** three links on one `BroadcastChannel` see each other walk; a kick from a joiner moves the host's pinecone; the arch countdown starts with all three under it and stops when one steps out.
- **Tents and the board:** a joiner's color change reaches the others, and one that clashes is refused; the host's settings reach a joiner who arrives late; a joiner's `settings` is ignored; the boxes set each player's followers on every screen; START HIKE carries the board's settings into Hiker Select (the boxes set each player's spots).
- **Selection:** Hiker Select refuses a hiker another player took, one not on that player's unlocked list, and a drop into another player's spot.
- **Packing:** two links pack together: a take into the other's hiker is refused, a scan waits for both votes, and the resource machines run at once.
- **Ordering:** `act`, `applied` and `refused` run round trip through the local link. The host refuses another player's hiker.
- **Drift:** a deliberate drift (one copy given an extra action) is caught by `fp`, and `state` fixes it.
- **Drop and rejoin:** a player drops, then rejoins and gets the same state.
- **Host restart:** the host closes, reopens from the slot, and the joiner rejoins.

## 9. Trying it

- **Claude Code:** two or three windows on one computer (`npm run dev`, then Multiplayer → Play Together in each): meet at the Trailhead, pick hikers, pack, and play a hike to the first night. Then the same through the relay, which the spec 65 Details panel shows as `THROUGH A RELAY`.
- **Wyatt's check:**
  1. Host on the laptop, join from the desktop and the phone.
  2. At the Trailhead: kick the pinecone into a goal, roast a marshmallow, change your color in your tent, open the Trading Post and come back, and look at the settings board from a joiner's screen while the host changes the level. Then all stand under the arch.
  3. In Hiker Select, check that the other players' spots are dim and closed.
  4. Pack: take your picks, press SCAN and watch it wait for the others, then scan resources at the same time.
  5. Play a day with 2 hikers each. Both plan, DONE, and the moves happen.
  6. Scavenge at the same time.
  7. Move All with the other player's hiker, and answer.
  8. Close the phone's tab mid-day and rejoin.

## 10. Claude's calls (for Wyatt to check)

These were the open questions on the Online co-op tab. Each takes the suggestion there.

- **Party windows** wait for every player's CONTINUE, with the chip strip.
- **Who takes how many hikers** is the host's, with the four boxes on the settings board (§2.3).
- **A dropped player:** the host gets both WAIT and PLAY HER HIKERS.
- **Leaving for good:** the host takes over, and the hike carries on.
- **The Woods Monster's gift:** most taps wins, and ties go to the player who met him.
- **Turn timer:** none by default, optional in Custom.
- **No mock-ups** for the hike screens: every piece reuses one that exists. If any part looks wrong once built, Claude can draw it.
- **The host is fixed:** the host can't be switched mid-hike in this spec.

Added in the second pass (Dec 24, afternoon):

- **Item picks per player: the party's picks are split, not capped.** Wyatt said "1 or 2 each". With 3 or 4 players the split gives exactly that (2, 2, 2 and 2, 2, 1, 1). With 2 players, the party's 6 picks split 3 and 3, so an online party doesn't get fewer items than pass and play. To cap it at 2 each instead (the party then packs 4 items with 2 players), set `BALANCE.online.maxPicksEach` [none] to 2.
- **The first scan waits for everyone too**, like the rescans, so nobody misses the first look.
- **The items step moves on by itself** [2] s after `ALL PACKED`, instead of waiting for a press.
- **START THE HIKE after packing is the host's**, like START HIKE at the Trailhead.
- **The button's name:** `Play Together`, the name the code and spec 61 use, instead of "Two Screens".
- **Two ways to start from the Trailhead:** the host's START HIKE, or everyone under the arch for [3] s.

Added with the tents and the board (Dec 24, evening):

- **The tent window is in the Trailhead's greens**, like the prototype, because it's part of the scene. The Trading Post and How Hard? open in their own looks, as on the menu.
- **Your color is remembered** on your pass for the next room.
- **Custom is a fifth level, online only** (Wyatt's idea): its rules come from the host's presets, and `Edit the rules` opens the Custom Hike window. The menu's How Hard? keeps four levels. The Daily Challenge stays single player.
- **MODE is in the co-op panel:** CO-OP, and VERSUS greyed as `VERSUS · LATER`.
- **The hiker boxes start at the usual split** (2 each with 2 players, 2 for the host with 3, 1 each with 4), and any split works after that.
- **An empty box is allowed;** a player with no box isn't, so START HIKE waits until everyone has a hiker.
- **Joining and leaving** after the host has changed the boxes: a joiner takes an empty box or one from whoever has the most; a leaver's boxes go empty, so the host decides who gets them.
- **Followers** are drawn on each device from the leader's path, so they cost nothing on the network.
- **"Size"** in Wyatt's note is read as both LENGTH (normal or full) and the hiker boxes. If he meant something else, like map size, it's one more row in the co-op panel.
- **The Trading Post can come in a follow-up branch** if putting it over the Trailhead turns out costly.

Added with the camp (Dec 25):

- **Resources are for the lobby** (Wyatt's pick): you cook and make with them at the Trailhead, and nothing goes into the hike.
- **Four node sources:** the bush and the woodpile (forest), fishing (river), the game trail and the cooler (wildlife), the rock and the ore vein (mountain), so every recipe can be made.
- **The spots are shared** and come back over time, so four players don't empty them; fishing has no limit since it takes timing.
- **What you make takes the Quality you picked,** since it's only for the lobby.
- **No bell;** the bush stands where it was.
- **"The stone"** is the pinecone.
- **The fire stays in the greens,** outlined dark, like everything else in the scene.

## 11. Later: a versus mode (not in this spec)

Wyatt, Dec 24:

> "Let's also work on a versus mode later, which is a 1v1 or 2v2 where each hiker either controls 1-3 hikers of their own in 1v1, or 1 of their own in a 2v2. We could also add versus minigames for that. But let's save that for once we're sure cooperative works."

Nothing here is built. It's recorded so the online pieces don't close the door on it.

- **The shape:**
  - 1v1: each player has 1 to 3 hikers of their own;
  - 2v2: each player has 1 hiker, on a team of two;
  - versus minigames to go with it.
- **When:** after online co-op is in and Wyatt is sure it works.
- **What it can reuse:** the room, the Trailhead, the host and its action list, Hiker Select's own spots, and packing's per-player machines.
- **Open for then:** how a side wins, whether the sides share a map, and which minigames turn into versus ones.
- **One thing to keep in mind now:** `PlayerIndex` and the per-player windows (§4.2) shouldn't assume everyone is on one side.

It's on the Roadmap tab as a later item.

## Files in this package for this spec

- `87-online-co-op.md` (this file)
- `87-89-game-text.md` (the words, §87)
- `UPDATE-2026-12-25-co-op-camp-and-final-clean-up.md` (this package: what changed, order, checks)
- `docs/mockups/dec24/`: `87-lobby.png` (redrawn Dec 25), `87-lobby-kitchen.png`, `87-lobby-bench.png`, `87-lobby-pouch.png`, `87-lobby-tent.png`, `87-lobby-settings-host.png`, `87-lobby-settings-custom.png`, `87-lobby-settings-joiner.png`, `87-hiker-select-online.png`, `87-slots-items.png` and `87-slots-resources.png`, and the updated `coop-prototype/` (the Trailhead's `src/lobby.js` with the camp, `src/lobbyItems.js`, and `img/res/`, `img/items/`)
- From package 46, already in the repo: `UPDATE-2026-12-24-online-co-op.md`, and the rest of `docs/mockups/dec24/`
