# Update, November 30: Undertale placeholder music

Wyatt picked 15 songs from the UNDERTALE soundtrack as placeholders:
- the Rainforest and Alpine trails;
- a song for each weather (and a different rain song in the Alpine);
- minigame songs that change with the tier: Dodge, puzzles and action games.

Build it on one branch from `main`: `music-placeholders`.

## Files

| From this package | To | What |
| --- | --- | --- |
| `40-music-placeholders.md` | `docs/design/` | The spec: where each song plays, the loops, the code changes, the tests |
| `UPDATE-2026-11-30-music.md` | `docs/` | This file |
| `audio/music/*.ogg`, `*.mp3` | `public/assets/audio/music/` | 15 songs, 30 files, about 45 MB |
| `audio/music/manifest.json` | `public/assets/audio/music/manifest.json` | Replaces it: the Meadow and Andante entries unchanged, plus the 15 new pieces |

## Work
1. **Copy the files** (the table above).
2. **Weather songs** on the trail, with Premonition for rain in Biome 3 and later. The wind and heat effects are off while their own song plays. (`40`, section 4.1)
3. **Minigame songs by tier.** Pass the challenge's tier into the music scene. (`40`, section 4.2)
4. **Tests** (`40`, section 5), and update `34-music.md` to point to `40` for the placeholders.
5. **Optional:** the small credit line in Settings. (`40`, section 4.3)

## Decisions
- **Wyatt:** the songs are committed and deployed. If a takedown notice comes, delete `ut-*` and their manifest entries.
- **Wyatt:** the song for each spot (`40`, section 1).
- **Claude's calls:**
  - weather songs beat a biome's own rain or snow version;
  - the wind and heat effects are off while their song plays;
  - a game without a tier counts as Tier I;
  - the Woods Monster plays Dodge's tier song until Big Trouble has a song;
  - the credit line.

## When it's done
Send a short list of anything left undone. Wyatt will check the loops by ear and may send new loop points: those change only `manifest.json`.
