# Update, December 2: biome songs and the menu song

Wyatt made songs for five biomes, each with a Day and a Night version, and a song for the title menu. They replace "Ruins" in the Boreal Forest and give the High Desert, the Lava Lands, the Oregon Coast and the Marshland songs of their own.

Build it on one branch, `biome-songs`, from `main` **after Phase 12g is merged**.

## Files

| From this package | To | What |
| --- | --- | --- |
| `45-biome-songs.md` | `docs/design/` | The spec: where each song plays, the loops, the code changes, the tests |
| `UPDATE-2026-12-02-biome-songs.md` | `docs/` | This file |
| `audio/music/*.ogg`, `*.mp3` | `public/assets/audio/music/` | 11 songs, 22 files, about 64 MB |
| `audio/music/manifest.json` | `public/assets/audio/music/manifest.json` | Replaces it: every piece as on `main`, minus `rainforest`, plus six new pieces |

If Phase 12g changed `manifest.json`, merge instead of replacing: remove `rainforest` and add the six new pieces as they are here.

## Work
1. **Copy the files** (the table above), and delete `ut-ruins.ogg` and `ut-ruins.mp3`.
2. **Each biome plays its own piece** when the manifest has one, then its slot's (`45`, section 4.1).
3. **The title plays the menu song** (`45`, section 4.2).
4. **Tests** (`45`, section 5).
5. **Docs:** point `34-music.md` and `40-music-placeholders.md` to `45` (`45`, section 4.3).

## Decisions
- **Wyatt:**
  - which song plays where;
  - Forest Loop is the menu song;
  - Forest Loop (1) is the Boreal Forest's day, and (2) its night.
- **Claude's calls:**
  - the loop points;
  - lining each night up with its day (`45`, section 3);
  - a biome without its own song plays its slot's song, so the Painted Hills and the Autumn Hardwoods get the Boreal Forest's;
  - "Ruins" comes out, since nothing plays it any more.

## When it's done
Send a short list of anything left undone. Wyatt will listen to the loops in the game. If a loop point should move, only `manifest.json` changes.
