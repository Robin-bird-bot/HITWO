# 45. Biome songs and the menu song (December 2)

Wyatt made songs for five biomes in Suno, each with a Day and a Night version, plus a song for the title menu. They replace the UNDERTALE placeholder in the Boreal Forest ("Ruins") and give four of the newer biomes songs of their own. The briefs and prompts they came from are in Wyatt's design doc (Music → Biome songs).

## 1. Where each song plays

| Piece | Song (Wyatt's title) | Plays | Versions | Files |
| --- | --- | --- | --- | --- |
| `title` | Forest Loop | The title screen | `main` | `title` |
| `borealForest` | Forest Loop (1) and (2) | The Boreal Forest, and the slot's biomes without their own song (the Autumn Hardwoods) | `day`, `night` | `boreal-forest-day`, `boreal-forest-night` |
| `highDesert` | Sagebrush Serpent | The High Desert, and the Painted Hills (Dec 6 evening, `SHARES_SONG` in `audio/music.ts`; 51, section 8) | `day`, `night` | `high-desert-day`, `high-desert-night` |
| `lavaLands` | Gentle Simmer | The Lava Lands | `day`, `night` | `lava-lands-day`, `lava-lands-night` |
| `oregonCoast` | Pacific Harbor Shanty | The Oregon Coast | `day`, `night` | `oregon-coast-day`, `oregon-coast-night` |
| `marshland` | Mist Cattails | The Marshland | `day`, `night` | `marshland-day`, `marshland-night` |

- **Unchanged:** the Meadow (and the Lake Country) keep Wyatt's Meadow songs. The Alpine (and the Glacier Fields) keep "Quiet Water" until the Alpine song is made.
- **Weather songs still win** on the trail (`40`, section 4.1): rain, snow, wind and a heat wave play their own songs in every biome.
- **"Ruins" is retired.** Nothing plays it any more, so `ut-ruins.ogg`, `ut-ruins.mp3` and the `rainforest` piece come out.

## 2. The files

- **What's here:** `audio/music/` has the 11 new files as `.ogg` and `.mp3` (22 files, about 64 MB), plus `manifest.json`.
  - Copy them to `public/assets/audio/music/`.
  - The manifest is the whole file: every piece as on `main`, minus `rainforest`, plus the six new pieces.
- **Levels:** each file is levelled to −16 LUFS over its loop, like the Meadow, with peaks under −1 dBFS. Day and night are levelled separately, so they swap at the same loudness.
- **Encoding:** 44.1 kHz stereo, Vorbis at quality 5 and MP3 at 192 kbps.

## 3. The loops

Each file plays its intro once and then loops between `loopStart` and `loopEnd`, as before.

| Piece | Tempo | Loop | Loop length | Intro |
| --- | --- | --- | --- | --- |
| `title` | 97.5 BPM, 4/4 | 8.204 → 146.038 s | 56 bars (2:18) | 8.2 s |
| `borealForest` | 71.6 BPM, 4/4 | 37.378 → 144.580 s | 32 bars (1:47) | 37.4 s |
| `highDesert` | 100 BPM, 4/4 | 19.154 → 71.964 s | 22 bars (0:53) | 19.2 s |
| `lavaLands` | 63.2 BPM, 4/4 | 14.472 → 196.736 s | 48 bars (3:02) | 14.5 s |
| `oregonCoast` | 67.2 BPM, 6/8 (2 beats a bar) | 38.101 → 155.997 s | 66 bars (1:58) | 38.1 s |
| `marshland` | 58.4 BPM, 4/4 | 20.480 → 151.915 s | 32 bars (2:11) | 20.5 s |

- **How the loops were found:** for each song, the two points on its beat grid where the music leading into them sounds most alike. The join is baked into the file: the last beat or two before `loopEnd` crossfades into the music just before `loopStart`, so the jump is seamless. There are no clicks at any join, in either format.
- **Day and night line up.** A Suno Cover follows its original's chords but drifts in tempo, so each night was stretched (without changing its pitch) to sit on its day's beats.
  - The Night versions ran 1–1.5% slower (or faster, for the lava).
  - The Boreal Forest night had 8 extra bars, and the desert night 4: they were cut out.
  - After that, each night sits within about 20 ms of its day (60 ms for the lava, where the two arrangements differ most), so the 8 s crossfade at dusk and dawn doesn't smear.
- **Wyatt checks the joins by ear.** If a loop point should move, only `manifest.json` changes.

## 4. Code (`src/audio/music.ts`, `src/App.tsx`)

### 4.1 A biome's own song
- **Each biome plays its own piece if the manifest has one,** then its slot's.
  - The piece id is the biome id: `borealForest`, `highDesert`, `lavaLands`, `oregonCoast`, `marshland`.
  - In `piecesFor`, for `place: 'trail'`: weather pieces first (as now), then the biome's id, then its slot's piece. `chooseMusic` already plays the first piece that has files.
- **`BASE_PIECE`** becomes `{ meadow: 'meadow', borealForest: 'borealForest', alpine: 'alpine' }`.
- **The day/night swap is unchanged:** a piece with a `night` version plays it at night and crossfades at dusk and dawn.

### 4.2 The menu song
- **The title screen plays `{ place: 'title' }`** (`App.tsx`'s `useMusic`; today it plays none). Update the comment there and in `41-phase-12d.md`'s note that the title has no music.
- **The title's wildlife keeps playing** under it.
- **It has one version (`main`),** so the title's own day-to-night cycle doesn't change the song.
- **Browsers start audio only after a click or key.** If the game hasn't had one yet, the song starts on the first one, on its next bar line, as the other music does.

### 4.3 Clean-up
- Delete `ut-ruins.ogg`, `ut-ruins.mp3` and the `rainforest` piece.
- In `40-music-placeholders.md`, mark the Boreal Forest row as replaced by this file. `34-music.md`'s "Made so far" gets a row for each new song that points here.
- The ambience's `rainforest` key (`ambience.ts`) is a sound bed, not music: leave it.

## 5. Tests (`src/audio/music.test.ts`)

1. The manifest has 23 pieces: the list in the test, minus `rainforest`, plus `title`, `borealForest`, `highDesert`, `lavaLands`, `oregonCoast` and `marshland`.
2. Each new piece has its versions' files, and `loopEnd` > `loopStart`.
3. The Boreal Forest, High Desert, Lava Lands, Oregon Coast and Marshland each play their own piece: `day` by day and `night` at night.
4. The Autumn Hardwoods play `borealForest`; the Lake Country plays `meadow`; the Glacier Fields play `alpine`. The Painted Hills play `highDesert`, day and night (51, section 8).
5. A weather song still wins: rain in the Oregon Coast plays `weatherRain`, and wind in the Boreal Forest falls back to `borealForest` when the wind song has no files.
6. `{ place: 'title' }` plays `title` (the test that expected none changes).

## 6. The prompts (for later songs)

Wyatt's prompt for Forest Loop, the menu song, set the format the others follow:

> Ambient, retro-minimalist game soundtrack with warm orchestral strings, woodwind touches, and simple chiptune arpeggios; unhurried walking pulse, instrumental, earthy and slightly mysterious, with a seamless loop back to the opening phrase.

- **What worked best** (Wyatt, December 2):
  - a mood and a place up front ("Playful, retro-minimalist desert game soundtrack…");
  - instruments that clearly belong to the place;
  - a tempo and a mode;
  - each Night made as a Cover of the Day take.
- **Slow and ambient beats busy:** the lava, coast and marsh prompts were slowed to 60–66 BPM, with the chiptune dropped and only a soft heartbeat for percussion.
- **The rest of the biomes' briefs and prompts** are in the design doc (Music → Biome songs).
