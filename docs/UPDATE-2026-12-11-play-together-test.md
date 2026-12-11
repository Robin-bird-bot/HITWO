# Update notes: Dec 11, the Play Together test, posters, covers and colors

Two specs this time:
- **`61-play-together-test.md`:** the first multiplayer step.
  - Two computers (or two windows) linked by a room code: PeerJS between computers, `BroadcastChannel` between windows.
  - The screens: HOST or JOIN (the split look), the room code, joining, the lobby, lost connection.
  - The test: Dodge's box with nothing to dodge; each player moves their own hiker and sees the other's, a little see-through.
  - A pretend player for testing without a second computer.
- **`62-posters-covers-and-colors.md`:** Wyatt's other changes.
  - Ten new posters, and Pile Jump renamed Pile Dive.
  - How are you playing? in the split look.
  - Nine new pass covers that move: six to buy, and Golden, Prismatic and Nightmare to earn.
  - Rain becomes Downpour, Thunderstorm is a new color, and Heat Wave becomes Mirage.

The words are in `61-62-game-text.md`. Start from an up-to-date `main` (Dec 10's nine branches are merged).

**One new package:** `npm install peerjs` (MIT; 1.5 or later). Commit `package.json` and `package-lock.json` with it. It's the only new dependency, and it runs in the browser; nothing new to install on Wyatt's Mac beyond `npm install`.

## Files

| In this package | Goes to |
| --- | --- |
| `61-play-together-test.md`, `62-posters-covers-and-colors.md` | `docs/design/` |
| `61-62-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-11-play-together-test.md` | `docs/` |
| `art/posters/*.webp` (10) | `public/assets/posters/` |
| `mockups/*.png` (19) | `docs/mockups/dec11/` |
| `tools/*` (5) | `docs/mockups/dec11/tools/` |

The tools:
- `zzConnect.tsx`: the Play Together prototype (every screen and the test), with the pixel tent and hiker. Throwaway, for looks and sizes. To see it, put it in `src/`, route `#zz-connect` to it in `App.tsx`, and open `#zz-connect?s=pick` (or `host`, `join`, `joinerr`, `joining`, `lobby`, `lobby2`, `play`, `lost`). Then take it out again.
- `zzPick.tsx`: How are you playing?'s prototype (`#zz-pick2?look=split&icons=pixel&last=phone`), with `paintLaptop()`, `paintPhone()` and `PixelIcon`.
- `dec11-covers.css.txt` and `dec11-cover-layers.json`: the nine covers' CSS and their layers, ready to paste (62 §4).
- `dec11-colors.css.txt`: Downpour, Thunderstorm and Mirage, ready to paste (62 §5).

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/61-play-together-test.md` | Dec 11: multiplayer, part 1, the test. Play Together in the main menu's Settings → TESTING (and `#debug-together`): HOST or JOIN in the split look, a room code (a word and a number), joining, the lobby with each player's card and the link chip (same computer, Wi-Fi, internet or relay, and the ping), lost connection; `src/net/` (roomCode, protocol, transport with memoryPair, localLink over BroadcastChannel, peerLink over PeerJS, session reducer, ping, smooth, linkKind); the test, Dodge's box with nothing to dodge, each computer running its own hiker and drawing the other's see-through, smoothed 100 ms behind; the pretend player. Nothing saved. Mock-ups in docs/mockups/dec11/. |
| `docs/design/62-posters-covers-and-colors.md` | Dec 11: ten posters (Rattlesnake, Berry Patch, Hailstorm, Corral, Pile Dive, Cliff Dive, Leaf Raker, Snagged Pack, Logjam, Fossil Dig); Pile Jump renamed Pile Dive (id kept); How are you playing? in the split look with pixel icons (PixelIcon); nine animated pass covers drawn as layers (CoverArt, cvArt): Aurora, Galaxy, Ocean, Campfire, Snowfall, Lava Lamp to buy, and Golden (10 summits), Prismatic (every biome) and Nightmare (3 Black Diamond summits) to earn; Rain as Downpour, the new Thunderstorm, Heat Wave as Mirage. Mock-ups in docs/mockups/dec11/. |

## Branches, in order (one PR each)

**Spec 61:**
1. `together-link`: §1–5 and §9–11. `src/net/`, the protocol, both links, the session reducer, the pretend player, and the tests.
2. `together-screens`: §6–8 and §12. The screens and the test. It uses `PixelIcon`: if branch 3 isn't in yet, add `PixelIcon` here (62 §3 says where).

**Spec 62:**

3. `posters-and-pick`: §1–3. The posters, Pile Dive, the split pick.
4. `covers-and-colors`: §4–6. The covers, their unlocks, the three colors.

Every number goes in `balance.ts` with `TODO(wyatt)`. Saves: spec 61 saves nothing; spec 62's are in its §6.

## Wyatt's two-computer check (after branch 2 merges)

1. Both computers on the same Wi-Fi, in Chrome or Safari, with no VPN, and no ad blocker on the game's page.
2. Open `https://robin-bird-bot.github.io/HITWO/?debug` on both. (The `?debug` turns on Settings → TESTING.)
3. Menu → Settings → TESTING → **Play Together**. HOST on one computer, JOIN on the other, and type the code.
4. In the lobby, the chip should say `DIRECT ON YOUR WI-FI`. Note the number after it (the ping).
5. **START TEST.** Move on each computer and watch the other one's hiker. Press `D` for the numbers.
6. Try LEAVE, TRY AGAIN, and closing a window.

Before it merges, on a branch: `npm run dev -- --host` on the Mac, then on the other computer open the **Network** address it prints, plus `/HITWO/#debug-together`. If macOS asks whether to accept incoming connections, click Allow. Two windows on one computer work too: `http://localhost:5173/HITWO/#debug-together` twice, side by side (click a window to move its hiker).

## Screenshots for Wyatt

Put each next to its mock-up in the PR.

**Spec 61:**
- HOST or JOIN, and with a half hovered (`together-pick.png`, `together-pick-hover.png`).
- Hosting with a code (`together-host.png`).
- Joining: typing, a wrong code, and connecting (`together-join.png`, `together-join-error.png`, `together-joining.png`).
- The lobby on each side (`together-lobby-host.png`, `together-lobby-joiner.png`), here with the pretend player.
- The test with the pretend player moving, and the `D` numbers open (`together-test.png`).
- Lost the connection (`together-lost.png`).

**Spec 62:**
- Two new posters on the Art wall, and Pile Dive's card.
- How are you playing? on the computer, hovered, and on a phone (`pick-split.png`, `pick-split-hover.png`, `pick-split-phone.png`).
- The PASS COVERS shelf with the nine, the three earned ones locked with their progress (`covers-animated.png`, `covers-earned.png`).
- A trail pass in Aurora on Who's Hiking?, and the menu's pass chip in Nightmare.
- Rain, Thunderstorm and Heat Wave on a party frame and a Hiker Select tag (`colors-rain-downpour.png`, `colors-thunderstorm.png`, `colors-heatwave-mirage.png`).
