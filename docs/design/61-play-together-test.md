# 61. Play Together: the multiplayer test (Dec 11)

> "How in the game will we connect the two players for multiplayer. Is there a screen they go to, what's the UI look like for connecting, etc."
>
> "Let's start by packaging the test mode, and add a test screen that's dodge with no enemies, so I can move around and see how it looks."

This is the first multiplayer update. **It builds:** the connection between two computers (or two windows on one computer), the screens for hosting and joining a room, and a test where each player moves their own hiker in Dodge's box while seeing the other's. **It doesn't build:** multiplayer hikes. Nothing in a hike, a save or a pass changes. The test is how Wyatt checks the connection on his two computers before the real thing gets built on top of it.

Wyatt's rules for multiplayer, decided Dec 11 (they shape this code; the hikes themselves come later, see the design doc's Roadmap and multiplayer tab):
- **Each computer runs its own player's character** and sends where it is. The other player's character shows on your screen too, **a little see-through**. That way nobody lags behind, and you still see each other.
- **Each player owns hikers.** (Later: player 2 controls hikers 3 and 4, and plays the games that follow one hiker when it's their hiker's turn.)

Numbers in [brackets] go in `balance.ts` (`BALANCE.together`) with a `TODO(wyatt)`. The words are in `61-62-game-text.md`. Mock-ups: `docs/mockups/dec11/together-*.png`. The prototype is `tools/zzConnect.tsx`: throwaway code, but the look and sizes are right.

Branches: `together-link` (§1–5, §9–11), then `together-screens` (§6–8, §12).

---

## Part A: How the two computers connect

### 1. The plan

- **One player hosts, the other joins.** The host makes a **room** with a **room code** (a word and a number, like `MAPLE 42`). The other player types the code.
- **Two computers:** through **PeerJS** (`npm install peerjs`, version 1.5 or later, MIT). Its free cloud server introduces the two browsers; after that they talk directly (WebRTC), on the same Wi-Fi with very little lag. If a network blocks a direct link, PeerJS's default setup can pass messages through a relay, a little slower. Nothing to sign up for.
- **Two windows on one computer:** through `BroadcastChannel`, with no network at all. Same screens, same code: a join tries this window-to-window way first, for [0.4 s], and uses PeerJS only if nobody answers. So Wyatt (and Claude Code) can test with two windows side by side.
- **The game needs the internet only for the handshake.** Once two computers are linked, the PeerJS server isn't used.

### 2. The code

New folder `src/net/`, kept apart from the engine (the engine stays pure; nothing in `src/engine/` imports it):

| File | What |
| --- | --- |
| `roomCode.ts` | The words, making a code, reading what someone typed, the PeerJS id. Pure. |
| `protocol.ts` | The messages, their version, and a check that a message is well formed. Pure. |
| `transport.ts` | `Transport`: `send(msg)`, `onMessage(fn)`, `onClose(fn)`, `close()`, `kind` (§4). Plus `memoryPair()` for tests: two transports joined in memory, with optional lag. |
| `localLink.ts` | Host and join over `BroadcastChannel`. |
| `peerLink.ts` | Host and join over PeerJS. The only file that imports `peerjs`. |
| `session.ts` | The Play Together state as a pure reducer (§5), and `usePlayTogether()`, the hook that runs it with real links and timers. |
| `ping.ts` | Round trips: the average, and how many signal bars. Pure. |
| `smooth.ts` | The other player's position, smoothed (§8). Pure. |
| `linkKind.ts` | Which way the link goes, from the connection's stats (§4). |

### 3. Room codes

- **The words** ([48], all 3–6 letters, easy to say and spell): ACORN, ASPEN, BEAR, BIRCH, BISON, BLAZE, BROOK, CABIN, CAIRN, CANOE, CEDAR, CLIFF, CREEK, DEER, EAGLE, ELK, FERN, FINCH, FROG, GROVE, HAWK, HERON, HIKER, LAKE, LARCH, LODGE, LYNX, MAPLE, MARSH, MOOSE, MOSS, OTTER, OWL, PEAK, PINE, QUAIL, RAVEN, RIDGE, RIVER, ROBIN, SPRUCE, STONE, SUMMIT, TRAIL, WILLOW, WREN, BADGER, MEADOW.
- **A code:** a word and a number from [10] to [99], shown `MAPLE 42`.
- **Reading what someone typed:** case doesn't matter, and spaces and dashes are ignored, so `maple42`, `Maple 42` and `MAPLE-42` all read as `MAPLE 42`. A word not on the list, or no number, isn't a code: JOIN stays off.
- **The PeerJS id:** `hitwo-` + the word and number in lowercase (`hitwo-maple42`). The `BroadcastChannel` is `hitwo-room-maple42`.
- **If the code is taken** (PeerJS says the id is in use), the host quietly picks another.

### 4. The links

- **Host:** opens the `BroadcastChannel` and a PeerJS `Peer` with the room's id, and waits. The first player to say hello gets in; anyone after gets `full`.
- **Join:** posts hello on the room's `BroadcastChannel`; an answer within [0.4 s] means a window on this computer. Otherwise it opens a PeerJS `Peer` (any id) and connects to `hitwo-<code>`, with `serialization: 'json'`.
- **Which way the link goes** (`kind`), shown as a chip with signal bars:

  | `kind` | The chip says | When |
  | --- | --- | --- |
  | `local` | `SAME COMPUTER` | the `BroadcastChannel` link |
  | `lan` | `DIRECT ON YOUR WI-FI` | PeerJS, the chosen pair's local candidate is `host` |
  | `internet` | `DIRECT OVER THE INTERNET` | `srflx` or `prflx` |
  | `relay` | `THROUGH A RELAY` | either side is `relay` |

  Read from `peerConnection.getStats()`: the transport's selected candidate pair, or the `succeeded` pair that's nominated. Check again every [5 s] (it can change).
- **Pings:** each side sends `ping` every [1 s]; the answer gives the round trip. The chip shows the average of the last [5] in ms. Signal bars: 4 under [40 ms], 3 under [80], 2 under [150], else 1.
- **Lost:** no message at all for [5 s], or the link closes. (A window on the same computer that closes says `bye` first if it can.)

### 5. The messages and the flow

`protocol.ts`, every message an object with `t`:

| `t` | From | Carries |
| --- | --- | --- |
| `hello` | joiner | `v` (the protocol version), the joiner's player card |
| `welcome` | host | both player cards, as the host fixed them (the joiner's color may change, §6.5) |
| `full` | host | (the room has two players) |
| `version` | host | the host's `v` (the versions differ) |
| `start` | host | (open the test) |
| `back` | host | (end the test; both go back to the lobby) |
| `pos` | both | `seq`, `x`, `y` (scene units), `moving` |
| `ping`, `pong` | both | `id` |
| `bye` | both | (leaving) |

- **A player card:** `name`, `portrait` (a hiker id) and `colorId`.
- **The version:** `PROTOCOL_VERSION = 1`. The host refuses a joiner with another; both then see the version message (§7).
- **Anything else** (bad shape, unknown `t`) is dropped, never thrown.
- **The flow** (`session.ts`'s reducer; the screens in §6 are its states): `pick` → `hosting` (code shown, waiting) or `joining` (typing, then connecting) → `lobby` (both in) → `test` → back to `lobby`, or to `lost` from any linked state. `LEAVE` and `CANCEL` say `bye` and go back to `pick`. Closing the screen goes back to the menu.

---

## Part B: The screens

### 6. Play Together

Mock-ups: `together-pick.png`, `together-pick-hover.png`, `together-host.png`, `together-join.png`, `together-join-error.png`, `together-joining.png`, `together-lobby-host.png`, `together-lobby-joiner.png`, `together-lost.png`.

#### 6.1 Where it is

- **The main menu's Settings → TESTING:** a new button, `Play Together`, with the small line `· Test the connection between two computers.` Only in the main menu's Settings (not in a hike's). TESTING shows only where the debug tools are on: in `npm run dev`, or on the live site with `?debug` in the address (`https://robin-bird-bot.github.io/HITWO/?debug`).
- **`#debug-together`** opens it straight away (where debug is on), for testing.
- It fills the window at the window's own size, like How are you playing? (not on the 1600 × 1000 stage), over the same Who's Hiking backdrop. Closing it (BACK on the first screen, or Esc there) goes back to the menu.

#### 6.2 HOST or JOIN

Mock-ups: `together-pick.png`, `together-pick-hover.png`.

- **The split look** of the new How are you playing? (62 §3): the screen in two halves with a dashed line and an `OR` circle between them. Click or tap a half.
  - Left: **HOST**, a pixel tent with a flag and a small campfire, `START A ROOM ON THIS COMPUTER`.
  - Right: **JOIN**, a pixel hiker with a pack and a stick walking toward an arrow, `TYPE IN A FRIEND'S ROOM CODE`.
  - Hovering a half lights it and dims the other, as on How are you playing?.
- **Top middle:** a chip `PLAY TOGETHER · TEST`. **Top left:** `‹ BACK`.
- **Bottom:** `BOTH COMPUTERS NEED THE INTERNET · THE SAME WI-FI IS BEST`.
- **Where debug is on, a third way** (small, under the bottom line): `TRY IT WITH A PRETEND PLAYER`. It joins a pretend second player on this computer (§9), straight to the lobby.
- The icons are painted the same way as How are you playing?'s (62 §3, `PixelIcon`); `paintTent()` and `paintHiker()` are in `tools/zzConnect.tsx`.

#### 6.3 Hosting

Mock-up: `together-host.png`.

- **A dark glass panel** in the middle (the split look's family: `rgba(6,12,10,.62)` with a blur, a light 2 px border, round corners, white Edit Undo).
- `PLAY TOGETHER · YOU'RE HOSTING` small, then **Your room code**, then the code in big tiles, one letter or digit each, a gap between the word and the number.
- **The steps for the other computer:** "On the other computer, open the game and go to **SETTINGS → TESTING → PLAY TOGETHER → JOIN**. Then type this code."
- **Where to open it:** when the game isn't on `localhost`, a line under it: `OPEN robin-bird-bot.github.io/HITWO/?debug` (this page's address, with `?debug`). On `localhost` there's no line (the other computer needs the dev server's Network address instead; the UPDATE notes say how).
- **Waiting:** the small pixel hiker and `WAITING FOR PLAYER 2...`, the dots blinking in turn.
- `CANCEL` (back to HOST or JOIN). Small under it: `TWO WINDOWS ON THIS COMPUTER WORK TOO`.
- When someone joins, it goes straight to the lobby.

#### 6.4 Joining

Mock-ups: `together-join.png`, `together-join-error.png`, `together-joining.png`.

- `PLAY TOGETHER · JOIN A ROOM`, **Type the room code**, "It's on the host's screen: a word and a number."
- **One big text box** (Edit Undo, capitals), focused at once. Enter joins.
- `‹ BACK` and `JOIN`. JOIN is dim until the box reads as a code (§3).
- **Joining:** **Joining MAPLE 42**, a spinner, "Finding the host's computer. This takes a few seconds." and `CANCEL`. Give up after [10 s].
- **When it fails,** the box turns red and a line with a red `!` says why (the words are in the game text), and the code stays to fix: no room with that code, couldn't reach it, the room is full, or the versions differ.

#### 6.5 The lobby

Mock-ups: `together-lobby-host.png`, `together-lobby-joiner.png`.

- `PLAY TOGETHER · ROOM MAPLE 42`, **You're connected!**
- **Two player cards** side by side: a ribbon in the player's color (`PLAYER 1` … `P1`, drawn with `colorBar`, so an animated color moves), the pass's favorite hiker's portrait, the pass's name, and under it `THIS COMPUTER · HOST`, `HOST`, `JOINED` or `THIS COMPUTER`.
- **Who's who:** the host is Player 1, the joiner Player 2. Each brings the name and favorite of the pass picked on Who's Hiking? (no pass: `Player 1` or `Player 2`, and Finn), and their pass's first spot color (`pass.style.colors[0]`). If the two colors are the same, the joiner shows their second spot's color instead (`colors[1]`).
- **The link chip** (§4): signal bars, then the kind and the ping, like `DIRECT ON YOUR WI-FI · 9 MS`.
- "In the test, you each move your own hiker in Dodge's box, with nothing to dodge. You'll see the other hiker too, a little see-through."
- **Host:** `LEAVE` and `START TEST` (gold). **Joiner:** `LEAVE` and a dim `WAITING FOR {HOST} TO START`.

#### 6.6 Lost the connection

Mock-up: `together-lost.png`.

- Over whatever was showing: **Lost the connection**, the reason, `TRY AGAIN` and `LEAVE`.
- **TRY AGAIN:** the host waits again with the same code; the joiner joins the same code again.
- **The host left** (a `bye` from the host): **The host left**, and `OK` back to HOST or JOIN.

### 7. The words

All in `61-62-game-text.md`, "Play Together". Put them in `src/ui/together/togetherWords.ts`.

### 8. The test: Dodge with nothing to dodge

Mock-up: `together-test.png`.

- **Opens on both computers** when the host presses `START TEST`.
- **The look:** Dodge's scene with its box at Tier I's size and its normal floor (the dark green box with the light border, on the light green), shown the way `#debug-minigame` shows a game (the scene scaled to fit the window). No attacker, no attacks, no clock, no hearts, no weather.
- **Your hiker:** Dodge's person sprite in your color (Dodge's tinting; animated colors step through their keys, as `useMinigameColor` does). It moves exactly like Dodge on a normal floor: the same keys (WASD, the arrows), the same speed, kept inside the box. On a phone, Dodge's stick (60 §8).
- **The other hiker:** the same sprite in their color at [55%] opacity, drawn where `smooth.ts` says (below).
- **Names:** a small tag over each, in its color: `YOU` over yours, the other's name over theirs.
- **The top bar,** three dark chips in Dodge's style: `PLAY TOGETHER TEST` · the link chip (bars, kind, ping) · `YOU: P1 · HOST` (or `YOU: P2`).
- **The bottom:** `MOVE WITH WASD OR THE ARROWS · ESC TO LEAVE`.
- **Esc or LEAVE:** the host's ends the test for both (`back`, both to the lobby); the joiner's leaves the room (`bye`; the host sees the lobby with the joiner's card empty and `WAITING FOR PLAYER 2...`).
- **Sending:** each computer sends its hiker's `pos` [30] times a second while it moves, and [4] times a second while it stands still (so a lost message is soon made good).
- **Smoothing** (`smooth.ts`): keep the other's last [10] positions with the time each **arrived** (this computer's clock, so no clock sync is needed); draw them [100 ms] behind, sliding between the two around that time. With nothing new for longer, hold the last place. Older `seq`s that arrive late are dropped.
- **`N` shows the numbers** (a small box in a corner, for testing): sends and receives a second, the last message's age, the ping's lowest, average and highest, and the kind. `N` again hides it. (It was `D` until Dec 11, when Wyatt moved it: `D` is also WASD's right.)

---

## Part C: Testing it

### 9. The pretend player

Where debug is on (§6.2): a `Transport` made by `memoryPair()` whose other end is a small bot. It joins with the name `Pretend`, Finn's portrait and the next free color; in the test it walks slow loops around the box. It sends with lag [60 ms], wobble [±20 ms] and drops [5%] of `pos` messages, so smoothing has something to do. It's how to see the see-through hiker without a second computer, and how Claude Code tests the screens.

### 10. Tests (Vitest, no browser needed)

- **`roomCode`:** codes are a listed word and a number in range; every way of typing one reads back the same; bad ones don't read; ids and channel names.
- **`protocol`:** good messages pass; bad shapes and unknown `t` are dropped; the version check.
- **`ping`:** the average of the last 5; the bars at each threshold.
- **`smooth`:** halfway between two positions at the right time; holds the last when nothing new comes; drops a late `seq`.
- **`linkKind`:** `local`, `host`, `srflx`, `prflx` and `relay` stats give the right kind (made-up stats objects).
- **`session`, end to end on `memoryPair()`:** host and join reach the lobby with the right cards; the same color gets changed; `start` opens the test on both; `pos` messages arrive; `back` returns both; a third joiner gets `full`; another version gets `version`; [5 s] of silence (fake timers) means lost; `bye` from the host means "The host left".
- **`localLink`:** if `BroadcastChannel` exists in the test environment (Node 18+ has it), two links on one channel reach each other and a third gets `full`. Otherwise skip it.

PeerJS itself isn't unit-tested (it needs real browsers); `peerLink.ts` stays small, and everything around it is tested on `memoryPair()`.

### 11. Trying it yourself (Claude Code)

- **Two windows:** `npm run dev`, then open `http://localhost:5173/HITWO/#debug-together` in two windows side by side. Host in one, join in the other with its code. Click a window before moving its hiker: only the window in front gets the keys.
- **The pretend player:** `TRY IT WITH A PRETEND PLAYER`.

### 12. Wyatt's two-computer check (the UPDATE notes repeat this)

1. Both computers on the same Wi-Fi, with Chrome or Safari, and no VPN or ad blocker on the game's page.
2. After this merges, open `https://robin-bird-bot.github.io/HITWO/?debug` on both (no `?debug`, no Testing section).
3. Menu → Settings → TESTING → Play Together. HOST on one, JOIN on the other with the code.
4. In the lobby, check the chip: it should say `DIRECT ON YOUR WI-FI`. Note the ping.
5. START TEST. Move on each computer and watch the other. Press `N` for the numbers.
6. Try leaving, trying again, and closing a window, to see "Lost the connection".

To try a branch before it merges: `npm run dev -- --host` on the Mac, then on the other computer open the **Network** address it prints, plus `/HITWO/#debug-together`. If macOS asks whether to accept incoming connections, click Allow.

---

## 13. Saving and settings

Nothing is saved. The test touches no pass, hike or save. No new settings.

## 14. Claude's calls (for Wyatt to check)

- **Where it lives:** Settings → TESTING in the main menu only, because the test leaves the menu, and the Testing section is already where test tools go.
- **The codes:** a word and a number, so they're easy to say across the room. Two windows on one computer use the same screens.
- **The colors:** each player brings their own pass's first color; a clash moves the joiner to their second.
- **The pretend player,** for testing without a second computer.
- **PeerJS's free server and its default relay**, with no account. If the free server proves unreliable, the fallback is a small room server of our own (Cloudflare's free plan), as the Roadmap tab says.

## Files in this package for this spec

- `mockups/together-*.png` (10) → `docs/mockups/dec11/`.
- `tools/zzConnect.tsx` → `docs/mockups/dec11/tools/`: the screens' prototype, with `paintTent()` and `paintHiker()`.
