# Update, November 28 (later): Phase 12b

Wyatt played the Phase 12 build and asked for fixes and polish, plus the first song, then a few more (a bug, bigger rangers that talk, Energy, the crafter perks, and his bought song). Build on `phase-12-music` (the last Phase 12 branch), or on `main` once Phase 12 is merged. **`36-phase-12b.md` is the spec**; where it disagrees with `32` or `35`, it wins.

## What's in this update
| File | What it is |
| --- | --- |
| `36-phase-12b.md` | **The spec:** every change, with where it goes in the code. |
| `33-sound-list.md` | The sound list, updated: 370 sounds, 454 files. |
| `34-music.md` | The music plan, with a new "Made so far" section (the Meadow and the Andante). |
| `audio/sfx/`, `audio/manifest.json` | **All** the sound files and their manifest. Replace `public/assets/audio/sfx/` and `manifest.json` completely: some files kept their names but changed (the river, eating), two sounds are gone (`trans.door`, `amb.station`), and 30 are new. |
| `audio/music/` | The first song, the Meadow (Day and Night, `.ogg` and `.mp3`), and the music manifest with the loop points (the Meadow and the Andante). Copy it to `public/assets/audio/music/`. |
| `audio/music-local/` | **Wyatt's bought song, the Andante. Keep it out of git** (its README and `36`, section 12). |
| `mockups/phase-12b/` | 13 pictures, 2 pictures of today's game for comparison, and the prototype. |
| `art/phase-12b/` | The lantern, the station radio and jukebox, and an example station sign (SVG). |
| `tools/audio/` | The updated sound tools and credits (optional; not part of the build). |

**Play first:** the prototype, https://claude.ai/artifact/7Qd1vr2PzS7YCtZaNLusvD, and the sound board, https://claude.ai/artifact/RyKcF15ft8Yyi49ZudQVLH.

## Wyatt's changes
1. The party frames cover the challenge pop-up: **new windows always go on top.**
2. **The loading screens wait:** the first one until the trail is fully painted, and all of them a few seconds more so the tip can be read. **No ambience starts until loading is done.**
3. **Night is darker away from the campers,** with lanterns (or headlamps, whichever looks best; I picked lanterns).
4. **The night XP recap** covers the screen in a dark blur, shows the nights changing in Edit Undo, and fills a smooth bar with no ticks.
5. **When everyone has acted,** a big button at the lower middle moves on to the next part of the day, and a setting can do it automatically.
6. **No door animation at the Ranger Station.** The station's name gets an animation instead, then a clock wipe (or a fade).
7. **The station has a radio and a jukebox** instead of its ambience. Click the radio to turn the chatter on and off; click the jukebox to turn the music on and off.
8. **Scavenging:** a random item find's button says only "Take Clothes" (or Tool, Food…), not the item.
9. **Pack resources show how many** with a number in the corner, instead of the black dot.
10. **The river** is Wyatt's gentle stream recording, quiet.
11. **No ambience during minigames,** and more sounds in the games, especially Dodge.
12. **A TrailMate computer hum** plays quietly under the TrailMate screens (loading, minigame previews).
13. **Wyatt's recordings** for eating, and the men's and women's hurt sounds and yawns.
14. **The first song,** the Meadow.
15. **Wyatt's bought song,** "Piano Concerto 21 – Andante", for hiker select, packing, the station's jukebox and the challenge pop-up. It stays out of git (section 12).
16. **Bug:** a level-up's skill trails opened on top of the Ranger Station. Level-ups now play before going in or after coming out.
17. **The rangers are bigger:** everyone as tall as Finn, Sleepy Wink much bigger.
18. **Rangers talk like Undertale:** a typewriter with a voice blip for each ranger.
19. **Energy:** sleeping without a shelter gives no Energy (it just doesn't lose any).
20. **The crafters' chance to craft for no Energy is gone:** back to Wyatt's original trees (revert `5694ec6`). An item and perk audit comes next.

## Suggested order (one PR each is fine)
1. **The fixes:** the layers, the smaller fixes and the station bug (`36`, sections 1, 8 and 13).
2. **Energy and the perks revert** (sections 16 and 17).
3. **The sounds:** the new files, the hum, no ambience in minigames, hiker voices, the Dodge pass (sections 3, 10 and 11).
4. **Loading screens and the music:** the Meadow, intros, the Andante (sections 2, 9 and 12).
5. **Night lighting** (section 4).
6. **The night recap** (section 5).
7. **The next-step button and its setting** (section 7).
8. **The Ranger Station:** the sign, the clock wipe, the radio and jukebox, bigger rangers, the typewriter (sections 6, 14 and 15).

## Rules for this update
- **Numbers in [brackets]** go in `balance.ts` with `TODO(wyatt)`.
- **Ideas marked *(Claude's idea)*** are the design assistant's. List them in the PRs ("Things to flag to Wyatt", end of `36`).
- **The prototype is for the look and the feel.** Rebuild it in the game's React; don't copy its code.
- **Copy the docs** into `docs/design/`, the mockups into `docs/mockups/phase-12b/`, the sounds and music into `public/assets/audio/`, and the art into `public/assets/ui/`.
- **The Andante:** add `public/assets/audio/music/andante.*` to `.gitignore` before copying it in, so it's never committed or deployed (unless Wyatt says otherwise).
