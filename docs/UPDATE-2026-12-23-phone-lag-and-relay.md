# Update: Dec 23, phone lag fixes, and Play Together's relay (re-sent)

Two specs, two branches, in this order:
1. **Spec 86, `dec23-phone-lag`:** no version changes.
2. **Spec 65, `together-relay`,** from `main` after the first is merged. It was sent Dec 11 and never built; it's re-sent unchanged except for a note at the top. No version changes.

| In the zip | Goes to |
| --- | --- |
| `86-phone-lag-fixes.md` | `docs/design/` |
| `65-play-together-fix.md`, `65-game-text.md` | `docs/design/` (second branch) |
| `mockups/86-*.png` (3) | `docs/mockups/dec23/` |
| `notes/86-prototype.diff`, `notes/86-measurements.csv`, `notes/phone-lag-minigames.csv` | `docs/mockups/dec23/` |
| `tools/webkit-memory/run.py`, `README.md` (replace today's), `lag.py` (new) | `tools/webkit-memory/` |
| `UPDATE-2026-12-23-phone-lag-and-relay.md` | `docs/` |

## What's in it

**Spec 86, phone lag** (measured in WebKitGTK, Safari's engine, at iPhone size):
- **Knocked-out hikers:**
  - **The problem:** their grey was a CSS filter, redone on every frame while a game moved. In the Woods Monster's fight at Tier V it made frames cost 16–114 ms (60 fps needs under 16), more with each hiker out. Rafting's tokens did the same.
  - **The fix:** the same greys, worked out once as colors and a grey copy of the sprite. The fight drops to 3–6 ms, and it looks the same.
  - **Where:** Dodge, Crossing, Train! and every hiker token.
- **The Ranger Stations' dark:**
  - **The problem:** it was an SVG mask redrawn as a full-screen picture every frame.
  - **The fix:** a plain dark layer, with what the light falls on drawn again on top, cut to the light. The look is the same.
  - **The numbers:** Bountiful 43–50 → 15–17 ms; Abandoned 23–29 → 11–13 ms.
- **The tools:** `tools/webkit-memory` now measures what each frame costs (`lag.py`).
- **Left as is,** with the reasons in spec 86, section 6:
  - the trail's water: Wyatt checks on his phone first;
  - Who's Hiking? and the main menu;
  - Spooky Ghost! and Find the Object.

**Spec 65, Play Together between two devices:**
- **A working relay:**
  - **Why:** PeerJS's free relay closed in 2024, so devices that can't link directly had nothing to fall back on.
  - **The setup:** the relay comes from a build secret, so nothing secret goes in the repo. **Wyatt set it up on Dec 23:** the `ICE_SERVERS` secret holds Metered's servers as a JSON array.
- **A host that stays findable:** it reconnects to the room server when it drops, for example when a phone locks.
- **Clear steps and failures** while joining.
- **A Details panel:** a relay check, and COPY DETAILS for pasting to Claude.

## CLAUDE.md

Add two rows to the design-doc table, in number order (65 between 64 and 66, 86 after 85):

| `docs/design/65-play-together-fix.md` | Dec 11 (built Dec 23): Play Together across devices. PeerJS's free TURN relay is gone (Jan 2024), so ICE servers come from build settings (VITE_ICE_SERVERS, a pasted array; or VITE_TURN_URL), via src/net/iceServers.ts, with STUN always and never turn.peerjs.com; ci.yml passes the ICE_SERVERS and TURN_URL secrets (ICE_SERVERS set by Wyatt Dec 23); the dashboard's JavaScript snippet is accepted as copied. The host stays findable: room states starting/ready/retrying, reconnect on disconnected and socket errors, the same id after being ready, reconnect on waking. Joining in steps (finding, found, still connecting) with new failures serverDown and noPath, give-up 20 s. A Details panel on every Play Together screen: room server, relay, a relay check (iceTransportPolicy relay), ways found (candidate types), link state, device, game; COPY DETAILS. |
| `docs/design/86-phone-lag-fixes.md` | Dec 23: phone lag, measured in WebKitGTK at 852 × 393 × 3 (tools/webkit-memory: run.py's cpu-start/cpu-end marks, lag.py; CPU ms per frame). A knocked-out hiker's grey worked out once instead of a CSS filter redone every frame (grey.ts greyLevel/greyOf; tint.ts outKey grey sprites; the colors in Dodge's, the lanes' and gpsUi's CSS; HikerToken's fill), guarded by outGrey.test.ts: the Woods Monster at Tier V 16–114 → 3–6 ms. The stations' dark without an SVG mask: a plain dark rect, then the floor drawn again inside one-path clip paths (holes.ts) for the lamp and ring, and for other lights inside the sight: Bountiful 43–50 → 15–17 ms. Left: the trail's water (Wyatt checks with map weather Off), Who's Hiking? and the menu, Spooky Ghost! and Find the Object, Resource Memory's flashlight (4 ms). No version changes. Mock-ups and the prototype diff in docs/mockups/dec23/. |

## Branch 1: `dec23-phone-lag`

- Start from `docs/mockups/dec23/86-prototype.diff` (`git apply`). It's Claude's tried and measured prototype; check it against the spec as you go.
- **Re-measure** with spec 86, section 5. Put the numbers in the PR.
- **Screenshots for Wyatt** (spec 86, section 5):
  - Dodge with a hiker out;
  - both stations mid-walk;
  - Bountiful with a ranger's beam in sight;
  - Rafting with a token out.

## Branch 2: `together-relay`

- **Scope:** spec 65 as written. It only touches `src/net/`, `src/ui/together/`, `balance.ts`, `vite-env.d.ts` and `ci.yml`.
- **The relay is set up:** Wyatt added the `ICE_SERVERS` secret on Dec 23, so the deploy after the merge has the relay.
  - Nobody needs its value: never ask for it, print it, log it or write it in the repo.
  - For `npm run dev`, Wyatt can put it in `.env.local`. Without it there, DETAILS says `RELAY: NOT SET UP`, and the game works as well as it can directly.
- **Screenshots for Wyatt,** at 1600 × 1000:
  - Hosting with each of the three lines;
  - Connecting at each step;
  - each new failure (`serverDown`, and `noPath` with and without the relay);
  - the Details panel closed and open, after a relay check, with every row filled.

  Also one at 852 × 393 (phone) with Details open.

## Wyatt's checks

**After branch 1:**
- On the phone, play a Woods Monster or bear fight until someone is knocked out, and a Ranger Station.
- Then play the trail once with the map weather Off in Settings. If the trail is clearly smoother that way, tell Claude, and the water gets its own fix.

**The relay setup** (spec 65, section 7) **is done:** Wyatt added the `ICE_SERVERS` secret on Dec 23. If the credential is ever changed:
1. Paste the new array into the same secret (JSON, or Metered's snippet as copied).
2. Run the latest deploy again (Actions → the newest run on `main` → Re-run all jobs), since the build reads the secret.

**After branch 2** (spec 65, section 8), on `https://robin-bird-bot.github.io/HITWO/?debug`:
1. **One device first:** Settings → TESTING → Play Together → HOST → DETAILS. It should say `ROOM SERVER: CONNECTED` and `RELAY: SET UP`, and TEST should show `WORKS`. Do the same on the phone.
2. **Laptop and desktop on the same Wi-Fi:** host on one, join on the other.
3. **The phone on cell data (Wi-Fi off) joins the laptop.**
4. **Lock the hosting phone for 30 s, then unlock it:** the code stays, and the line goes back to READY.

If anything fails, use COPY DETAILS on both devices and paste both to Claude.
