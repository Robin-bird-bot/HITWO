# 40. Music placeholders: Undertale songs (November 30)

Wyatt picked 15 songs from the UNDERTALE soundtrack (Toby Fox) as placeholders until he has songs of his own. They fill the two empty biomes, give each weather its own song, and give minigames songs that get bigger as the tier goes up.

**Wyatt's decision (November 30):** these are committed and deployed like any other asset. If a takedown notice ever comes, delete the `ut-*` files and their manifest entries. Every spot then falls back to what plays today, and nothing breaks.

## 1. Where each song plays

| Spot | Song | Piece | File |
| --- | --- | --- | --- |
| Biome 2 · Boreal Forest (day and night) | ~~Ruins~~ **Replaced by Wyatt's Forest Loop (1) and (2):** see `45-biome-songs.md` | ~~`rainforest`~~ `borealForest` | ~~`ut-ruins`~~ (deleted) |
| Biome 3 · Alpine (day and night) | Quiet Water | `alpine` | `ut-quiet-water` |
| Rain | It's Raining Somewhere Else | `weatherRain` | `ut-its-raining-somewhere-else` |
| Rain in Biome 3 and later | Premonition | `weatherRainHigh` | `ut-premonition` |
| Snow | Snowy | `weatherSnow` | `ut-snowy` |
| Wind | Alphys (43-phase-12f.md, section 10) | `weatherWind` | `ut-alphys` |
| Heat Wave | Uwa!! So HEATS!! | `weatherHeat` | `ut-uwa-so-heats` |
| Dodge · Tiers I–II | Enemy Approaching | `dodgeI` | `ut-enemy-approaching` |
| Dodge · Tier III | Stronger Monsters | `dodgeIII` | `ut-stronger-monsters` |
| Dodge · Tiers IV–V | Undyne | `dodgeIV` | `ut-undyne` |
| Puzzles · Tiers I–II | Dating Start! | `puzzleI` | `ut-dating-start` |
| Puzzles · Tiers III–V | Dating Fight! | `puzzleIII` | `ut-dating-fight` |
| Action · Tier I | Ghost Fight | `actionI` | `ut-ghost-fight` |
| Action · Tier II | Dummy! | `actionII` | `ut-dummy` |
| Action · Tiers III–V | Death by Glamour | `actionIII` | `ut-death-by-glamour` |
| Opportunities (`47-opportunities-and-new-challenges.md`, section 4) | It's Showtime! | `opportunity` | `ut-its-showtime` |
| The spooky games: Abandoned Ranger Station, Creepy Ranger Station, Spooky Ghost! (47, section 4) | Spookwave | `spooky` | `ut-spookwave` |
| Summit Reached | Bird That Carries You Over A Disproportionately Small Gap (it played for wind until 43-phase-12f.md, section 10) | `summit` | `ut-bird-that-carries-you` |

- **Puzzles** are the minigame categories `puzzle`, `memory` and `search` (today's Thinking Cap group).
- **Action** is `move`, `reaction`, `rhythm` and `luck` (today's Quick Draw and Run For It groups), except Dodge, which has its own songs.
- **The Meadow** keeps Wyatt's own song, but its rain, snow, wind and heat-wave days now play the weather songs.

## 2. The files

- **What's here:** `audio/music/` has each song as `.ogg` and `.mp3` (30 files, about 45 MB), plus `manifest.json`.
  - Copy all of them to `public/assets/audio/music/`.
  - The manifest is the whole file: the `meadow` and `andante` entries are unchanged, with the 15 new pieces after them.
- **Levels:** each song is levelled to the Meadow's loudness (−16 LUFS over its loop), with peaks under −1 dBFS.
- **Encoding:** 44.1 kHz stereo, Vorbis at quality 5 and MP3 at 192 kbps, like the Meadow.
- **Trimmed:** each file stops 0.3 s after its loop end. The ring-out the soundtrack adds after its last note is cut, since it never plays.

## 3. The loops

The soundtrack files aren't the game's own loop files. Most play their loop once and then let the last notes ring out, so each loop had to be found. Each song's `loopStart`, `loopEnd`, `bpm`, `bars` and `firstBeat` are in the manifest; the loop's join always plays at `loopEnd` → `loopStart`.

| How sure | Songs | Why |
| --- | --- | --- |
| Exact | Premonition, Bird That Carries You, Uwa!! So HEATS!!, Undyne, Dating Start!, Ghost Fight, Dummy! | The file plays part of its second pass, or the file is exactly one loop. |
| Probably right | Quiet Water, Snowy | The file length is a whole number of bars, or it ends on a final hit right on the beat. |
| Best guesses | Ruins, It's Raining Somewhere Else, Enemy Approaching, Stronger Monsters, Dating Fight!, Death by Glamour | The loop ends on the first bar line after the last note, or just before a final hit. |

**Wyatt checks the joins by ear** with the loop-check page (on claude.ai). It can nudge a loop by a bar, a beat or 10 ms and gives the changed manifest entries. If he sends changes, only `manifest.json` changes.

Bar lines count from `loopStart`, so Ruins' bar lines sit a third of a beat off its real ones: its loop starts on a pickup. That only moves when a crossfade starts, and it's harmless.

## 4. Code (`src/audio/music.ts`)

### 4.1 Weather songs
- **On the trail, a weather plays its own song.** In `piecesFor`, for `place: 'trail'`:
  - rain → `weatherRain`, or in the Alpine and any later biome `weatherRainHigh` first, then `weatherRain`;
  - snow → `weatherSnow`;
  - wind → `weatherWind`;
  - heat wave → `weatherHeat`.
- **The fallback:** the biome's piece comes after the weather's, so a missing weather file falls back to it. Clear weather plays the biome's piece, as today.
- **Day and night:** weather songs have one version (`main`) and play both.
- **The change:** a weather song starts like any new piece, on the playing piece's next bar line with the [2 s] crossfade. When the weather clears, the biome's song comes back the same way.
- **Weather songs win over a biome's own rain or snow version** (none exist yet).
- **Effects** *(Claude's call)*: the wind's filter sweep and the heat's wobble (`weatherEffects`) are off while that weather's own song plays, so they don't fight it. They still apply if the weather song is missing.
- **Where they play:** only on the trail. The station, night events, minigames and the other places don't change.

### 4.2 Minigame songs by tier
- **The tier:** `MusicScene` gets `tier?: Tier`. `MinigameFlow` passes `challenge.tier` with `game`.
- **A tier table**, where each tier plays the piece of the highest tier listed at or below it:

  ```ts
  const TIER_PIECES = {
    dodge:  { 1: 'dodgeI', 3: 'dodgeIII', 4: 'dodgeIV' },
    puzzle: { 1: 'puzzleI', 3: 'puzzleIII' },            // puzzle, memory, search
    action: { 1: 'actionI', 2: 'actionII', 3: 'actionIII' }, // move, reaction, rhythm, luck
  };
  ```

- **The order** in `minigamePieces`, first that has files wins:
  1. the game's own piece (`lightsOut`, `shellGame`, `shanty`; none has files yet);
  2. Big Trouble for the Woods Monster in Dodge (no file yet);
  3. the tier's piece;
  4. the group piece, as today.
  - So the Woods Monster plays Dodge's tier song until Big Trouble has a song.
  - No tier counts as Tier I.
- **Dodge** uses its own row, not Action's.
- **Birdsong** stays silent.
- **The last-10-seconds speed-up** works on these songs like any other.

### 4.3 Courtesy credit *(Claude's suggestion)*
Add a small line at the bottom of the Settings window: "Placeholder music: UNDERTALE Soundtrack by Toby Fox". Remove it when the placeholders go.

## 5. Tests (`music.test.ts`)
- **Weather:** rain picks `weatherRain` in the Meadow and Boreal Forest, and `weatherRainHigh` in the Alpine. Each other weather picks its piece, and a missing weather piece falls back to the biome's. Clear plays the biome's piece.
- **Tiers:**
  - Dodge at Tiers I, II, III, IV and V gives I, I, III, IV, IV.
  - A puzzle, a memory and a search game at Tiers II and III give I and III.
  - An action game at Tiers I, II and V gives I, II and III.
  - The Woods Monster falls back to Dodge's tier song.
  - Birdsong plays nothing.
- **The manifest:** it parses all 17 pieces with their loop points.
- **Effects:** the wind and heat effects are off while their weather song plays.

## 6. Listen for (when it's done)
- **Trails:** the Boreal Forest and the Alpine, day and night.
- **Weather:** each one on the debug panel, in the Meadow and the Alpine (Premonition plays for rain there). Check the change in and out on a bar line.
- **Dodge:** Tiers I, III and IV, and the Woods Monster.
- **Puzzles:** one at Tier I and one at Tier III.
- **Action:** one at each of Tiers I, II and III.
- **Every loop's join:** most loops are 0:20 to 2:45 long, so let a few run.
