# Update: December 25, 2026 (the overnight package: the Trailhead camp, Hiker Select and packing online, Sort Resource's racks, co-op's shared grade, and the final clean-up)

**One package for the night.** It joins three that were written separately: the co-op changes (spec 87's and 89's second pass, Dec 24), the final clean-up (spec 91, Dec 24) and Wyatt's Dec 25 changes (the camp, Sort Resource, the shared grade). It's written to run start to finish with nobody there:

- **It waits for the work in progress.** Finish the PR you're on first. Nothing here changes it.
- **No plan mode, no stopping to ask.** Where a spec leaves something open, make the call, write it in the PR under **Claude's calls**, and keep going.
- **Merge each PR when its checks pass** (as you've been doing), then start the next branch from the new `main`. If a PR can't be merged, stack the next branch on it and say so.
- **Questions come last:** after everything is merged, one final summary with any questions for Wyatt (step 10 below).

## The order

1. **Finish the PR in progress** (package 46), and merge it.
2. **`docs-dec25`:** copy this package's files in (the table below), and nothing else. Merge.
3. **The rest of spec 89's games**, one PR each, in its order: Build-a-Tent, Trail Crew, Supply Line, Lost in the Maze, Map & Compass, Shadow Puppets, Canoe Carry, Cover Me!. They're as package 46 sent them, but **Shadow Puppets has one color** (the new §9). Skip any that are already merged.
4. **`online-trailhead`** (spec 87, §2.1 to §2.3): the way in (Play Together on the Multiplayer window), the Trailhead with its tents, the settings board (How Hard? with Custom, and the Playing Together panel), followers, and **the camp** (Dec 25): the fire in the middle with stumps to sit on, the pitch on the left with short kicks, no bell, the gathering spots and fishing, the pouch, the camp kitchen and the workbench, and the quieter top line. It replaces the lobby panel from `online-lobby` (PR #262). If putting the Trading Post over the Trailhead turns out costly, ship the tent with YOUR COLOR and bring the Trading Post in a follow-up branch, and say so.
5. **`online-start`** (spec 87, §3): START HIKE goes straight to Hiker Select (How Hard? is on the board now); Hiker Select's own spots; packing online. Packing is pure (`src/packing/logic.ts`), so its online rules come with tests first, and the old tests must still pass untouched.
6. **`sort-resource-2`** (spec 89, §3.9): the racks, the tool in hand, each tool's result drawn on the item, and moving items around the table.
7. **`coop-grade`** (spec 92): one grade for the party, made sure of with tests, and BY PLAYER / BY HIKER with each column's share on the summit board.
8. **`final-clean-up`** (spec 91, §2 to §6): Black Diamond's songs and The Woods Welcome, Allen the Traveling Trader (portrait, voice, name), the six items' art and the packing sheets, the Woods Monster's stand-in posters, the "later" leftovers, and the little details.
9. **`final-check`** (spec 91, §7 and §8), **last**, after everything above is merged: the bot playthrough and the screen-by-screen check, with their fixes. The camp, Sort Resource's racks and the BY HIKER board are on the screen list too.
10. **The final summary** (a comment on the last PR, and your last message): what's playable now, every `TODO(wyatt)` added tonight, every Claude's call from tonight's PRs in one list, and **any questions for Wyatt**, each with the option you went with.

## What changed

**The Trailhead (spec 87, §2.3)**, the lobby: a small clearing to walk around in while the others join.
- **A tent for each player,** in their color, around the middle. E at your tent opens a window with YOUR COLOR and the Trading Post (the game's own, over the Trailhead, while the room stays connected).
- **The settings board:** E opens the game's own How Hard? window, with Custom as a fifth level under Black Diamond (the host's presets, the hardness meter, and `Edit the rules` for the Custom Hike window), and a Playing Together panel under it (MODE: co-op, versus later; HIKERS: four boxes, each with a hiker icon in a player's color and their name, that the host clicks to hand out, or leaves empty). The host changes them; everyone else sees them closed.
- **Followers:** a player with more than one hiker has the others following behind them in a line.
- **The camp (Dec 25):**
  - **The campfire in the middle,** bigger, with flickering flames, embers and a glow, and **six stumps** around it: E to sit, hold E to roast a marshmallow. Roasting is slower: `GOOEY`, `GOLDEN`, `TOASTY`, `BURNT!` (no more "perfect": Mom likes them burnt).
  - **The pinecone pitch on the left,** where the fire was, with short kicks so you can dribble.
  - **No bell.**
  - **Gathering:** the bush, the woodpile (hold), the rock, the ore vein (hold), the game trail and the cooler each give a resource of their node; the room shares [3] finds a spot, one back every [6] s.
  - **Fishing** at the top of the pond: cast, wait for the bite, E in time for a river resource.
  - **Your pouch** (P or the chip): your finds, and what you made, to eat, show or give to someone next to you.
  - **The camp kitchen and the workbench:** a grid of every item your pass has seen in the Gallery, and the picked one big on the right with its tier, what it does at the Quality you pick, its recipe from your pouch, and COOK or MAKE. Lobby only: nothing goes into the hike.
  - **The top line** only says who's waiting at the trailhead (`2 OF 3 AT THE TRAILHEAD`), who joined or left, and the host's settings. Everything else is a bubble over the player, or `GOAL!` at the goal.
- **Starting:** the host's START HIKE, or everyone under the trailhead arch for 3 seconds.
- **Try it:** the co-op games page's first card, with bots as the other players (they gather, fish, sit by the fire and cook too), and a switch to play as the host or as a joiner.

**The way in (spec 87, §2.1).** The Multiplayer window's Two Screens button (now `COMING LATER`) becomes **Play Together** and leads to the room screens, then the Trailhead.

**Starting a hike (spec 87, §3).** How Hard? moves to the board, so START HIKE goes straight to Hiker Select.
- **Hiker Select online:** your own spots look as today; other players' spots are dim and closed to you.
- **Packing online:** one shared item machine with the party's picks split between players (3 and 3 with 2 players, 2 each with 3, and 2, 2, 1, 1 with 4), reels that spin when everyone with picks has pressed SCAN, and resources scanned on everyone's own machine at once.

**Sort Resource (spec 89, §3.9, Dec 25):** the tools on racks beside the table, a tool you pick up drawn full size in your hand, each result drawn on the item (bugs crawl round it, the drop turns it purple or runs off, it shines under the lamp, it thuds or floats on the scale), and items you can move anywhere on the table, on every screen.

**Shadow Puppets (spec 89, §9):** one dark green shadow, no gels, no depths.

**Co-op's grade (spec 92, Dec 25):** the board is the party's, one letter per row and one overall grade, as now, made sure of with tests. New: BY PLAYER / BY HIKER, and each column's share of the challenges, caps, crafting and XP, as a bar in their color.

**The final clean-up (spec 91):**
- **Music:** Black Diamond's map plays only its area's song (Molten Jelly, a Stardew Valley placeholder; The Burnt Forest; Lava Rumble), day and night, in any weather. The Woods Monster's gift plays The Woods Welcome. All four loop.
- **Allen, the Traveling Trader:** Wyatt's crow in his stall and the Gallery, a raspy "kaw" voice, his name where he speaks.
- **Art:** the Cook Book, the three catalogues, Magic Dust and the Magic Hammer; stand-in posters for the Woods Monster and his gift.
- **Clean-up:** the "later" leftovers, `CENTER` and "gray", the Stardew credit.
- **Then the bot playthrough and the screen-by-screen check** (step 9).

**Versus mode (spec 87, §11):** recorded for later. Not built until online co-op is proven.

## What's in it

| File | Goes to | What it is |
| --- | --- | --- |
| `87-online-co-op.md` | `docs/design/` (replaces) | Spec 87 with the second pass (the way in, the Trailhead's tents and settings board, Hiker Select and packing online) and Dec 25's camp (§2.3). §4 to §7 are unchanged. |
| `89-co-op-games.md` | `docs/design/` (replaces) | Spec 89 with Shadow Puppets in one color (§9) and Sort Resource's changes (§3.9). The other games are unchanged. |
| `87-89-game-text.md` | `docs/design/` (replaces) | The words for specs 87 to 89, with the camp's and the racks'. |
| `91-final-clean-up.md`, `92-co-op-shared-grade.md` | `docs/design/` (new) | Specs 91 and 92. |
| `91-92-game-text.md` | `docs/design/` (new) | Their words. |
| `UPDATE-2026-12-25-co-op-camp-and-final-clean-up.md` | `docs/` (new) | This file. |
| `mockups/87-*.png` (11), `mockups/89-*.png` (4) | `docs/mockups/dec24/` (new or replacing) | The Trailhead (redrawn with the camp), its tent, settings board, kitchen, workbench and pouch windows, Hiker Select and packing online; Shadow Puppets, the page's menu, Sort Resource's racks and effects. |
| `notes/coop-prototype/` | `docs/mockups/dec24/coop-prototype/` (replaces) | The co-op games page's source: `src/lobby.js` (the Trailhead and the camp), `src/lobbyItems.js` (every recipe and each item's words at Qualities 1 to 5), `src/sort.js` (the racks), `img/res/`, `img/items/`. |
| `mockups/91-*.png` (5), `mockups/92-*.png` (2), `notes/91-prototype.diff`, `loop-seams-listen.mp3`, `allen-voice-preview.mp3` | `docs/mockups/dec25/` (new) | Spec 91's and 92's mock-ups, spec 91's prototype diff, and the two files for Wyatt to listen to. |
| `files/public/...`, `files/tools/...` | the same paths | Spec 91's songs, music manifest, Allen's portrait and voice, item art and packing sheets, posters, and two tools (its §Files table has each). |

Package 46's `docs/UPDATE-2026-12-24-online-co-op.md` stays as it is; where it differs (the lobby, Shadow Puppets' colors, How Hard? after Hiker Select), this file wins.

## Checks

`npm run lint`, `npx tsc -b` and `npm test` before every PR. The bot playthrough's long form once, in step 9.

## Wyatt's checks (in the morning)

1. **Listen:** `loop-seams-listen.mp3` (each song's jump back) and `allen-voice-preview.mp3`.
2. **The Trailhead:** host on the laptop and join from the phone.
   - Sit by the fire and roast one to BURNT!; dribble the pinecone into a goal; skip a stone.
   - Gather at a few spots, fish one up, cook something at the kitchen (try the Quality buttons), and give it to the other player.
   - Open your tent, change your color, open the Trading Post and come back.
   - On the phone, look at the settings board while the laptop changes the level.
   - Then all stand under the arch, and watch `2 OF 2 AT THE TRAILHEAD`.
3. **Hiker Select and packing:** the other player's spots are dim; take your picks, press SCAN, watch it wait; scan resources together.
4. **Sort Resource** (Tier II or up): pick up a tool from the rack, use it, and move an item around the table.
5. **The summit board** after a co-op hike: one grade, and BY HIKER.
6. **Black Diamond:** the three songs, and the Woods Monster's gift with The Woods Welcome. **Allen** in his stall.
7. **The final check's PR:** its contact sheets and findings table.

## Standing rules

- **The repo is public:** nothing from the relay goes in it. The `ICE_SERVERS` secret stays a GitHub secret (or Wyatt's `.env.local`), and its value is never printed, logged or committed.
- No emojis in game text.
- Commits end with the two trailer lines (`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line); PRs end with the Claude Code line and the session link.
