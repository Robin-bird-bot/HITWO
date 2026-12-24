# 87. Online co-op (split screen): one hike on 2 to 4 screens (Dec 24)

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

- **Branches:** three, in order, each one playable:
  - `online-lobby` (§2 and §3);
  - `online-engine` (§4);
  - `online-host` (§5 to §8).
- **Numbers** in [brackets] go in a new `BALANCE.online`, with `TODO(wyatt)`.
- **The words** are in `87-89-game-text.md`.
- **Mock-ups:** none for the hike screens. Every new piece reuses one that exists: the move arrow and cost chip, the player color chips, the pop-up windows, the handoff box's look.
- **Pass and play doesn't change.** Every rule here applies only when `state.coop.mode === 'online'`.

## 1. What it is

| Players | Hikers each |
| --- | --- |
| 2 (the main way) | 2 and 2 |
| 3 | 2, 1 and 1 (the host sets who takes two) |
| 4 | 1 each |

- **Who acts:** a player acts only for their own hikers. The engine already checks this for pass and play (`ownerOf`, `turnReason`).
- **Instant actions:** scavenging, crafting, eating and the rest happen as soon as they're picked.
- **Moves wait:** a move waits until every player has pressed DONE. Then all the moves happen, one at a time in party order.
- **Challenges:** they play after the moves, one at a time. Hikers who landed on the same challenge play it together.
- **Extra rounds:** hikers who can still act get another round.
- **Colors:** each player's hikers wear that player's color, as in pass and play (spec 72, section 6).
- **The host:** the player who makes the room. Their device runs the hike and keeps the save.

## 2. Play Together grows to 4

Today a room holds two (`session.ts` sends `full` when `conn` is taken).

- **A star:** joiners connect to the host only. The host relays what each needs. Joiners never link to each other.
- **The room** holds up to [4] players. The fifth gets `full`.
- **The lobby** shows four spots: the host first, then joiners in the order they came. Each spot shows the player card (name, portrait, color), the link chip (`local`, `lan`, `internet`, `relay`) and the ping.
  - An empty spot reads `WAITING FOR A PLAYER…`.
  - The host has START HIKE (from 2 players up) and START TEST (the Dodge test, as today).
- **Color clashes:** as §6.5 of spec 61, extended to 4. A joiner whose color is taken moves to the first free default (orange, blue, yellow, purple).
- **`PROTOCOL_VERSION`** goes to 2. A version-1 joiner gets `version`, as today.
- **Two windows on one computer** keep working over `BroadcastChannel` (`localLink.ts`), now for up to 4 windows, for testing. The mode itself is for separate devices.

## 3. Starting an online hike

1. **START HIKE** (the host) opens Hiker Select on every device.
2. **Hiker Select online:** spots are tagged by player, as in pass and play (spec 72, section 2).
   - With 3 players, the host taps a player's chip on a spot to give them the second hiker. The default is the host.
   - Each player picks from **their own pass's** unlocked hikers. A joiner sends its unlocked list with `hello` (§5.1).
   - Two players can't take the same hiker. The second sees it greyed with that player's color chip.
   - Every player presses READY. The host's GO waits for all of them.
3. **How Hard?** is the host's pick. The others see it and wait.
4. **The save:** the hike goes in the host's next free slot, marked `ONLINE` with every player's name.
5. **Everyone's pass** gets the hike in Past Hikes at the end, with its stamps and summits, as pass and play does (spec 72, section 8). Caps and unlocks go to each pass for its own hikers.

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
| `select` | both | Hiker Select picks and READY |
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
- **Selection:** Hiker Select refuses a hiker another player took, and one not on that player's unlocked list.
- **Ordering:** `act`, `applied` and `refused` run round trip through the local link. The host refuses another player's hiker.
- **Drift:** a deliberate drift (one copy given an extra action) is caught by `fp`, and `state` fixes it.
- **Drop and rejoin:** a player drops, then rejoins and gets the same state.
- **Host restart:** the host closes, reopens from the slot, and the joiner rejoins.

## 9. Trying it

- **Claude Code:** two or three windows on one computer (`npm run dev`, then Play Together in each) and a hike played to the first night. Then the same through the relay, which the spec 65 Details panel shows as `THROUGH A RELAY`.
- **Wyatt's check:**
  1. Host on the laptop, join from the desktop and the phone.
  2. Play a day with 2 hikers each. Both plan, DONE, and the moves happen.
  3. Scavenge at the same time.
  4. Move All with the other player's hiker, and answer.
  5. Close the phone's tab mid-day and rejoin.

## 10. Claude's calls (for Wyatt to check)

These were the open questions on the Online co-op tab. Each takes the suggestion there.

- **Party windows** wait for every player's CONTINUE, with the chip strip.
- **With 3 players** the host sets who takes two hikers in Hiker Select.
- **A dropped player:** the host gets both WAIT and PLAY HER HIKERS.
- **Leaving for good:** the host takes over, and the hike carries on.
- **The Woods Monster's gift:** most taps wins, and ties go to the player who met him.
- **Turn timer:** none by default, optional in Custom.
- **No mock-ups** for the hike screens: every piece reuses one that exists. If any part looks wrong once built, Claude can draw it.
- **The host is fixed:** the host can't be switched mid-hike in this spec.

## Files in this package for this spec

- `87-online-co-op.md` (this file)
- `87-89-game-text.md` (the words, §87)
- `UPDATE-2026-12-24-online-co-op.md` (order, checks)
