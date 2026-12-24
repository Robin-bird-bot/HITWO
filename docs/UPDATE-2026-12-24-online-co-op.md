# Update: December 24, 2026 (online co-op on separate devices, minigames online, pair tiles, nine co-op games, and the Tutorial on the menu)

**Everything needed to build online co-op**, the split-screen mode, with each player on their own device. Two windows on one computer work for testing. Plus one small menu change (spec 90).

The builds come after specs 86 and 65, which are merged (`main` at `a17b323d`). The relay is working (Wyatt, Dec 23), and Play Together already links two devices or two windows. This update grows that into a whole hike.

## What's in it

| File | What it is |
| --- | --- |
| `87-online-co-op.md` | The online hike: the lobby for 4, Hiker Select, players acting at once (windows per player, planned moves and DONE, extra rounds, Move All requests, the party's windows and votes), the host and its list of actions, dropping out and rejoining. |
| `88-minigames-online.md` | Every minigame online, in one of five ways (live, host-run world, side by side, watching, shared puzzle), and the Gallery with friends. |
| `89-co-op-games.md` | Pair tiles (Wyatt's scouting question) and the nine co-op games: Sort Resource, Build-a-Tent, Trail Crew, Supply Line, Lost in the Maze, Map & Compass, Shadow Puppets, Canoe Carry, Cover Me!. |
| `87-89-game-text.md` | Every new word for all three. |
| `90-tutorial-on-the-main-menu.md` | The Tutorial moves from How Do You Hike? to the main menu, right under Singleplayer and Multiplayer. Small, and can go first. |
| `mockups/90-menu-before.png`, `90-menu-after.png` | The menu now and with the change (computer and phone). |
| `notes/90-prototype.diff` | Spec 90's whole change with its tests, checked against `a17b323d`. |
| `mockups/89-*.png` | The co-op games, from Wyatt's co-op games page; `89-all-nine.png` is its menu. |
| `notes/coop-prototype/` | That page's source. Sort Resource and Build-a-Tent are playable in `index.html`; `src/sort.js` and `src/tent.js` hold the puzzle and maze makers to port. |
| `notes/tests/sort-tables.js` | 4,500 Sort Resource tables checked (node). |
| `notes/tests/tent-bot.py` | A bot builds the tent in 125 mazes (playwright and Chrome). |

## The order

Each step ends with something playable, and each can be tried in two windows on one computer, then across devices through the relay.

0. **Spec 90, `tutorial-on-menu`:** one small PR. Apply `notes/90-prototype.diff`, or rebuild it from the spec.
1. **Spec 87, `online-lobby`:** the lobby for 2 to 4, Hiker Select online, How Hard?, the ONLINE slot.
2. **Spec 87, `online-engine`:** all pure engine with tests. Pass and play stays as it is.
3. **Spec 87, `online-host`:** numbered actions, fingerprints, dropping out, rejoining, the nudge. Minigames play one at a time with everyone watching until step 4.
4. **Spec 88, `online-minigames-1`:** the frame, Dodge live, side by side, watching.
5. **Spec 88, `online-minigames-2`:** the other live games, host-run worlds, shared puzzles, the Gallery with friends.
6. **Spec 89, `coop-frame`:** pair tiles and the co-op frame.
7. **Spec 89, the nine games:** one branch each, in this order: Sort Resource, Build-a-Tent, Trail Crew, Supply Line, Lost in the Maze, Map & Compass, Shadow Puppets, Canoe Carry, Cover Me!.

## Wyatt's question: how co-op games are found

> "Since co-op modes need 2 players on the same tile at the same time to play, how will they be revealed or scouted?"

As Wyatt suggested: some challenge tiles hold both a solo game and a co-op game (spec 89, §1).

- **On the map:** about one challenge tile in 3, in online hikes only, carries a small two-hiker badge, so the party knows to go together.
- **Scouting** shows both games: `ALONE: ROCK CLIMB · TOGETHER: SORT RESOURCE`.
- **Which plays:**
  - hikers of two or more players landing in the same round get the co-op game;
  - a hiker landing alone (or two of one player's) gets the solo game;
  - either way the tile is then done.
- Moves wait for everyone's DONE and land in one round, so going together is easy to plan, and a Move All request can bring a friend along.

## Changes to the co-op games page (Dec 24, second pass)

These are in `notes/coop-prototype/` and in the specs.

- **The greens:** every game is drawn in the game's ten greens, as pixel art at 320 × 240. Sort Resource's items keep their bright colors, and Shadow Puppets' gels are colored.
- **Sort Resource:**
  - tools from Tier II: a pipette, a magnifying glass, a UV lamp and a scale, each with a 3-second cooldown, results shown on every screen;
  - everyone shares one tool at Tier II, each has a different one at III, and at IV–V all four are spread out (two each with 2 players);
  - Tier I is the old Tier II with no tools.
- **Build-a-Tent:**
  - the flashlight points at the mouse and shines over hedges, but only shows faint outlines, and paths are only really seen once a lantern has been down them;
  - at Tier V, seen paths fade back to dark;
  - gates and their buttons share a color (red, blue, gold).
- **Trail Crew:** rooms of different sizes and corridors; puddles (bucket) and critters (whistle); tools on stumps, swapped with E; gates only one hiker opens; blocks that need two tools in turn.
- **Supply Line:** clocks near the walls add 5 seconds.
- **Map & Compass:** nine landmarks drawn their own way, with no names, and trees spread evenly so nothing shows the trail.
- **Shadow Puppets:** abstract shapes instead of animals; both hands from Tier III. From Tier IV the shape has two colors that overlap: each player takes one gel, and the part on top shows who's in front, so the players work out who makes which color.

## Checks

`npm run lint`, `npx tsc -b`, `npm test` after every branch. Every spec's Tests section lists what to add.

## Wyatt's checks

The specs' sections list each in full (87 §9, 88 §10, 89 §14). In short:

1. Host on the laptop, and join from the desktop and the phone.
2. Play a day with 2 hikers each, and scavenge at the same time.
3. Move All with the other player's hiker.
4. Close a tab and rejoin.
5. Play Dodge together, Rock Climb side by side, and Traildle as a shared puzzle.
6. In the Gallery with friends, play Sort Resource and Build-a-Tent.
7. Find a pair tile and land on it together.
8. On the menu, Tutorial sits under Multiplayer, says START HERE on a new pass, and opens the booklet.

## Standing rules

- **The repo is public:** nothing from the relay goes in it. The `ICE_SERVERS` secret stays a GitHub secret (or Wyatt's `.env.local`), and its value is never printed, logged or committed.
- No emojis in game text.
