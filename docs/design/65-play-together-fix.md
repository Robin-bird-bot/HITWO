# 65. Play Together across devices: the fix (Dec 11, re-sent Dec 23)

> **Re-sent Dec 23:** this was sent on Dec 11 and never built. Claude rechecked it against `main` at `b05bed68`, and it still holds:
> - `peerLink.ts` passes no `config` to `new Peer()`;
> - PeerJS is 1.5.5 and still lists the `turn.peerjs.com` relay;
> - there's no `src/net/iceServers.ts`;
> - `JoinFailReason` is still `noRoom | unreachable`, and `joinGiveUpSec` is still [10];
> - `ci.yml`'s build step has no `env`.
>
> Three things are newer than the spec:
> - the build already carries `__BUILD_SHA__` and `__BUILD_DATE__` (`vite.config.ts`), for the Details panel's `GAME` row (§5);
> - **Wyatt's setup (§7) is done (Dec 23):** the repo's Actions secret `ICE_SERVERS` is set. It's a JSON array: one STUN entry (`stun:stun.relay.metered.ca:80`), then one entry with four TURN URLs on `global.relay.metered.ca` (ports 80 and 443; UDP, TCP and TLS), a `username` and a `credential`. So the first deploy after this branch has the relay;
> - Metered's dashboard gives its array as a JavaScript snippet, not JSON, so the game also takes the snippet as copied (§2), for the next time the credential changes.
>
> **Never print, log or commit the secret's value,** and don't ask for it: the Details panel shows only how many servers it holds.
>
> It goes in after spec 86, on its own branch.

Wyatt, after trying the test:

> "The multiplayer test does not seem to be working. While it does work on the same computer, it does not going from my laptop to the computer, or phone to either"

- **Branch:** `together-relay`, one PR.
- **Numbers** in [brackets] go in `BALANCE.together` with `TODO(wyatt)`.
- **The words** are in `65-game-text.md`.
- **Mock-up:** none. The new parts are lines of text and a small panel in the screens' own style.

## 1. What's wrong

Claude found these in the code on Dec 11 (check they're still so). Claude couldn't test across devices, so the Details panel (§5) is there to show what really happens on Wyatt's devices.

**Two windows on one computer never use PeerJS.** They talk over `BroadcastChannel` (`localLink.ts`). That's why that case works and nothing else does: every other case is the first real use of PeerJS.

**There's no working relay.**
- Two devices often can't reach each other directly: a phone on cell data, campus or guest Wi-Fi that keeps devices apart, or a router that won't pass the traffic. WebRTC then needs a relay (a TURN server).
- `peerLink.ts` passes no `config` to `new Peer()`, so PeerJS uses its defaults. Those list `turn:eu-0.turn.peerjs.com` and `turn:us-0.turn.peerjs.com` (`node_modules/peerjs`, 1.5.5).
- PeerJS stopped running that free relay in January 2024 (peers/peerjs issue #1182, a maintainer's comment). So when a direct link fails, there's nothing to fall back on.

**The host can quietly drop out of the room server** (PeerJS's cloud server, which introduces the two devices).
- `hostPeer` ignores every error except `unavailable-id`, and never handles `disconnected`.
- So a host that loses the server (a phone that locked, a Wi-Fi blip, the server closing an idle socket) still shows its code, but nobody can find it.

**The joiner can't tell the cases apart.** Every failure is either "No room called…" or "Couldn't reach the room", and the give-up is [10] s, which can be short for a relay on a phone.

## 2. A relay that works

**Where its settings come from:** a build setting, so nothing secret goes in the repo.
- `VITE_ICE_SERVERS`: a JSON array of ICE servers (`[{ "urls": …, "username": …, "credential": … }, …]`), pasted from the relay service's dashboard. This is the one Wyatt sets up (§7).
- `VITE_TURN_URL`, the other way: a URL that returns that array, such as Metered's `https://<app>.metered.live/api/v1/turn/credentials?apiKey=<key>`. Only used if `VITE_ICE_SERVERS` isn't set.
- **For builds,** `ci.yml`'s `npm run build` step gets:
  ```
  env:
    VITE_ICE_SERVERS: ${{ secrets.ICE_SERVERS }}
    VITE_TURN_URL: ${{ secrets.TURN_URL }}
  ```
  A secret that isn't set is an empty string: treat it as not set.
- **For local dev,** `.env.local` (already ignored by `.gitignore`).
- Type both in `src/vite-env.d.ts` (`ImportMetaEnv`).

**`src/net/iceServers.ts`** (new), `getIceServers(): Promise<IceSetup>`:
- **STUN always:**
  - `stun:stun.l.google.com:19302`
  - `stun:stun1.l.google.com:19302`
  - `stun:stun.cloudflare.com:3478`

  These help two devices find a direct path. They're in `BALANCE.together.stun`.
- **The relay:**
  - From `VITE_ICE_SERVERS`, parsed and checked: every entry needs `urls` (a string or strings); `username` and `credential` are optional.
  - It also takes the dashboard's snippet exactly as copied (JavaScript, Dec 23): before `JSON.parse`, drop a leading `const iceServers =` (or `let`/`var`) and a trailing `;`, quote bare keys (`urls:` → `"urls":`), and drop trailing commas before `]` or `}`. Only when plain `JSON.parse` fails first.
  - Or else fetched from `VITE_TURN_URL`, giving up after [4] s.
  - Asked once per page load and kept. A fetch that failed is asked again next time.
- **Never** PeerJS's old `turn.peerjs.com` entries. Passing our own `iceServers` replaces PeerJS's list.
- **What it returns:** `{ iceServers, relay: 'set' | 'none' | 'failed', why?: string }`. `none` means neither setting; `failed` means bad JSON, a fetch error or a timeout. The details panel shows this (§5).
- Pure where it can be: the parsing and checking are a pure function, tested.

**`peerLink.ts`:** both `hostPeer` and `joinPeer` wait for `getIceServers()`, then make `new Peer(id?, { config: { iceServers } })`. The host shows `GETTING THE ROOM READY…` meanwhile (§3).

**Without a relay set up,** everything works as well as it can directly. The details panel says `RELAY: NOT SET UP`. The failure line, when the two couldn't link, says so too (§4).

## 3. The room server: the host stays findable

**In `hostPeer`:**
- **The host's state:** `starting` (no answer from the server yet), `ready` (`open` fired: the id is registered), or `retrying` (lost the server).
  - It goes up to the session as a new event, `roomState`.
  - The Hosting screen shows it under the code: `GETTING THE ROOM READY…`, `READY. TYPE THIS CODE ON THE OTHER DEVICE.`, or `CAN’T REACH THE ROOM SERVER. TRYING AGAIN…`.
- **On `disconnected`,** call `peer.reconnect()` after [2] s, and keep trying every [3] s until `open`. This keeps the same id, so the code on screen stays right.
- **Errors `network`, `server-error`, `socket-error` and `socket-closed`:** `retrying`, and the same reconnect loop. If the peer was destroyed, make a new one with the same id.
- **`unavailable-id`:**
  - At the very start, as today: quietly a new code.
  - After the room was `ready` (the server may still hold our old id for a moment), wait [3] s and try the same id again. Only after [30] s of that, a new code.
- **Waking:** when the page becomes visible again (`visibilitychange`), a host that's `disconnected` reconnects at once (phones drop the socket when they lock).

**The joiner's own server connection** gets the same reconnect handling while it's connecting. After the link opens, it doesn't need the server.

## 4. Joining in steps, with clear failures

**The connecting screen shows the step it's on:**

| Step | Line |
| --- | --- |
| Looking for a window on this device, then the room server | `FINDING THE ROOM…` |
| The room was found: the link's ICE state is `checking` | `FOUND IT. CONNECTING…` |
| Still `checking` after [6] s | `STILL CONNECTING…` |

**Watching the link:** after `peer.connect`, watch `conn.peerConnection`'s `iceconnectionstatechange`, adding a listener next to PeerJS's own. If the connection object isn't there yet, poll for it every 100 ms.

**The failures,** by the step they happen at:

| Failure | `why` | Words |
| --- | --- | --- |
| The joiner's peer can't reach the room server (`network`, `server-error`, `socket-*`), or no `open` in [6] s | `serverDown` (new) | "Couldn't reach the room server." |
| `peer-unavailable` | `noRoom` | As today |
| ICE `failed`, or giving up after the room was found | `noPath` (new) | "Found the room, but the two devices couldn't connect." The words change with whether a relay is set up (game text) |
| Anything else | `unreachable` | As today, with "this computer" made "this device" |

`JoinFailReason` (`transport.ts`) gains `serverDown` and `noPath`. `joinErrorLine` (`togetherWords.ts`) gets their words, and `noPath` also needs to know whether a relay is set up.

**Giving up:** `joinGiveUpSec` [10] → [20]. A relay can take a few more seconds, more so on a phone.

**After a failure,** TRY AGAIN starts over from finding the room, as RETRY does today.

## 5. The Details panel

Claude can't test between Wyatt's devices, so the screens show what happened.

- **Where:** a small `DETAILS` button at the bottom of every Play Together screen after HOST or JOIN. It toggles a panel in the screens' style (Edit Undo, small).
- **What it holds,** a row each:

  | Row | Values |
  | --- | --- |
  | `ROOM SERVER` | `CONNECTED`, `CONNECTING…`, or `CAN'T REACH IT ({error type})` |
  | `RELAY` | `SET UP ({n} SERVERS)`, `NOT SET UP`, or `COULDN'T GET IT ({why})` |
  | `RELAY CHECK` | A `TEST` button, then `WORKS` or `NO ANSWER` |
  | `WAYS FOUND` | This device's ICE candidates for the current link, by type: `WI-FI {n} · INTERNET {n} · RELAY {n}` (`host`, `srflx`/`prflx`, `relay`). `—` before a link starts |
  | `LINK` | The ICE state (`NEW`, `CHECKING`, `CONNECTED`, `FAILED`…) and, once linked, the chip's kind (`THROUGH A RELAY`…) |
  | `THIS DEVICE` | Phone or computer, and the browser's name from `navigator.userAgent` (a short form, e.g. `IPHONE SAFARI`, `MAC CHROME`) |
  | `GAME` | `__BUILD_SHA__` (or `__BUILD_DATE__` if it's empty) and `PROTOCOL 1` |

- **The relay check:**
  - It makes its own `RTCPeerConnection` with the relay's `iceServers` and `iceTransportPolicy: 'relay'`, opens a data channel, makes an offer, and sets it.
  - It waits up to [5] s for a candidate of type `relay`, then closes. `WORKS` means the relay answered this device.
  - It works on one device with nobody else, so Wyatt can check the setup before trying with two.
- **`COPY DETAILS`** copies the rows as plain text (`navigator.clipboard`), so Wyatt can paste them to Claude. It shows `COPIED` for [1.5] s.
- **Counting candidates:** in a pure helper next to `linkKind.ts`, from `getStats()`'s `local-candidate` entries. Tested with a `Map`, like `linkKind`.

## 6. Tests

- **`iceServers`:**
  - no settings → STUN only, `relay: 'none'`;
  - a good array → STUN plus it, `'set'`;
  - bad JSON or entries without `urls` → STUN only, `'failed'`;
  - the dashboard's JavaScript snippet as copied (made-up username and credential, the same shape as Metered's: `const iceServers = [`, bare keys, trailing commas, `];`) → the same servers as its JSON;
  - a URL that works, fails, or takes too long ([4] s) → `'set'` or `'failed'`;
  - never a `peerjs.com` URL.
- **The session:**
  - `roomState` moves the Hosting line;
  - `serverDown` and `noPath` show their words, with the relay and without;
  - the give-up is [20] s;
  - TRY AGAIN starts over.
- **The candidate counter and the details text builder** (pure).
- **`hostPeer`'s reconnect loop,** with a fake `Peer`, so the test never loads `peerjs`:
  - `disconnected` → `reconnect()` after [2] s, again every [3] s;
  - `unavailable-id` after being ready keeps the code for [30] s.
- **Real devices:** Wyatt's check (§8).

## 7. Wyatt's one-time setup: a free relay (done Dec 23)

Claude Code can't do this part: it needs Wyatt's own account.

1. Make a free account at Metered (metered.ca, "Open Relay: free TURN server"; the free plan needs no card).
2. In the dashboard: TURN Server → Credentials → Create Credential. Then on that credential, Show ICE Servers Array, and copy the whole array. (It's a JavaScript snippet: the game takes it as copied, §2, or as JSON, which is what Wyatt pasted on Dec 23.)
3. On GitHub, the repo's Settings → Secrets and variables → Actions → New repository secret:
   - name `ICE_SERVERS`;
   - value: the array.
4. The next deploy of `main` has the relay. After changing the secret later, run the latest deploy again (Actions → the newest run on `main` → Re-run all jobs): the build reads it. For `npm run dev` on the laptop, put the same line in `.env.local` as `VITE_ICE_SERVERS=<the array on one line>`.

**About the secret:** it's kept out of the repo, but the built game carries it, as every website without its own server must. Anyone who digs through the game's files could find it and use up the free monthly allowance; the relay would then stop until the next month, and the free plan can't charge anything. If that ever happens, delete the credential in the dashboard and make a new one.

## 8. Wyatt's check (after the PR; the setup is done)

1. **On one device:** Play Together → HOST → DETAILS. `ROOM SERVER: CONNECTED`, `RELAY: SET UP`, and TEST shows `WORKS`. Do the same on the phone.
2. **Laptop and desktop on the same Wi-Fi:** host on one, join on the other. The chip should say `DIRECT ON YOUR WI-FI` (or `THROUGH A RELAY` if the Wi-Fi keeps devices apart).
3. **The phone on cell data (Wi-Fi off) joins the laptop:** `THROUGH A RELAY` or `DIRECT OVER THE INTERNET`.
4. **Lock the hosting phone for 30 s, unlock it:** the Hosting line goes back to `READY`, with the same code.
5. **If anything fails:** DETAILS → COPY DETAILS on both devices, and paste both to Claude.

## 9. Claude's calls

- Metered as the relay (20 GB a month free, made for this). Any relay works: it's only an array of ICE servers.
- The pasted array as the main way, so the game doesn't fetch anything at the start. The URL is there as the other way.
- A Details panel on the real screens (Play Together is a test feature for now).
