# 75: The phone crashes, found in WebKit (Dec 21)

## What Wyatt saw after spec 74

On the iPhone:
- **Continue into a saved hike at a Ranger Station** crashes at once, every time.
- **Lava Lands:** flicking up on the map crashes it, even zoomed out.
- **The same Lava Lands run** crashed in Crossing, and now crashes every time it reopens.

He also asked whether the station's talk bubble and its letter sounds add lag.

**Why spec 74's fix missed:**
- Spec 74 measured in Chrome. Chrome said memory was flat, so the station's forest band looked like the cause.
- An iPhone runs WebKit, which spends memory where Chrome doesn't.
- This time Claude measured in **WebKitGTK**, the same engine as Safari:
  - the real build (`npm run build`), in an iPhone-sized window (852 × 393 at 3×);
  - the web process's memory followed as the game played;
  - parts switched off one at a time to see what each costs.
- The tool is in `tools/webkit-memory/` (section 7).

## What uses the memory

WebKitGTK figures. They run higher than an iPhone's (about 400 MB at the menu), so read the differences, not the totals.

| Where | What it costs | How it was found |
| --- | --- | --- |
| **Music, everywhere** | Every song version is decoded to raw sound, about 25× the file, and **never let go**. Two biomes in: 363 MB. Lava Lands' day and night versions are 70 MB each (197 s); other songs 37–52 MB; ambience loops 14 MB; 256 small sounds 53 MB. It grows with every biome, station, minigame and weather song. | A counter on `decodeAudioData`. Five biomes: memory climbs to 1,417 MB (peak 1,692). With music kept to the playing piece and half the sample rate: 973 MB (peak 1,184). |
| **CSS `filter` at the station** | About 450 MB: `drop-shadow` on the radio and the record player alone is about 300 MB. WebKit keeps big off-screen images for each filtered element, and the station is drawn in a box scaled to 0.39. | Removing only the two devices' `filter`: 1,140 → 818 MB, twice. All station filters off: 658 MB. On the trail, filters cost nothing measurable. |
| **The trail map running under the station and the minigames** | Its loops never stop: the land's WebGL redraws at 30 fps when there's heat shimmer (Lava Lands) or rain, plus water and weather. `mapCovered` is only the injury flash today. | Chrome at 4× CPU, the idle station: 10 fps. With its animations paused it reached 22 fps; the rest is the map's loops. |
| **The station's endless animations** | The flames, record and notes are SVG animations, which repaint every frame. The firelight, embers and coals glow, the waves and the forest drift. Lighter doesn't stop them. | Chrome at 4× CPU: 10 fps idle as it is. With every animation paused (and the map hidden): 64 fps. |
| Pictures | 13 MB at the station | Not a cause |
| Canvases | 23 MB | Not a cause |
| **The talk bubble's typing and its letter sounds** | About 2 ms a second of script | Typing with the rest switched off holds 64 fps. **Not a cause; nothing to change.** |

**Why each crash happens where it does:**
- **Continue into a station** decodes the trail's songs, the station's song, the radio loop and the title's small sounds all at once. Then the station's filters allocate their images on the first frame.
- **Lava Lands** brings the biggest song pair (140 MB) on top of everything decoded before it.
- **Crossing** adds its minigame song (and the map keeps running under it).
- **Reopening that run** does all of it at once again.

None of this is in the hike's save. **Wyatt's crashed run should open once this lands: don't delete it.**

## 1. Music keeps only what's playing

In `src/audio/musicPlayer.ts`:

1. **`buffers` holds only:**
   - the playing piece's version files;
   - the piece fading out, until its fade ends (+[1] s);
   - at most one preloaded piece (`preload`, the menu's song on the pick), dropped if it hasn't started within [30] s.
2. **Starting a piece** (`plan.kind === 'start'`): once the old piece's fade has ended, every other entry is deleted from `buffers`. With no reference left, the `AudioBuffer` is freed.
3. **A `stop` plan** deletes the stopped piece's entries after its fade.
4. **Day and night stay seamless.** A piece's versions are decoded together, as today, and kept while it plays.
5. **Going back to a piece** decodes it again: a short wait at a biome change, a station, or a minigame's start. The plan's bar-line timing already waits for loading (`Math.max(plan.at, c.currentTime + LEAD)`).
6. **The debug Sound tab's music line** adds `kept {n} files · {MB} MB` (sum of `length × channels × 4`).

The prototype Claude measured did 1, 2 and the sample rate in section 2:
- five biomes ended at 973 MB, not 1,417;
- Continue into the station settled at 916–926 MB, not 1,257–1,356 (with the station's filters off too).

## 2. Half the sample rate on a phone

- **In Phone mode** (`isPhone()`), `audio.unlock()` makes the context with `new AudioContext({ sampleRate: [24000] })`. On the computer it stays as today.
- `decodeAudioData` decodes at the context's rate, so every decoded song and sound is half the size (48 kHz → 24 kHz on iOS). Sound up to 12 kHz is plenty on a phone's speakers.
- **If the constructor refuses the option** (old Safari), fall back to `new AudioContext()`.
- `BALANCE.audio.phoneSampleRate` `// TODO(wyatt): listen on the phone; 32000 if it sounds dull`.

## 3. Sounds kept within a budget

In `src/audio/engine.ts`:

1. **`decoded` and `buffers` keep at most [24] MB of decoded sound on a phone** and [96] MB on a computer, by `length × channels × 4`.
2. **When a new sound would go over,** the least recently played go first, except:
   - sounds playing now;
   - **pinned** sounds: shorter than [1.5] s and starting with one of the title's `COMMON` prefixes (`ui.`, `select.`, `card.` …).
3. **A loop that stops** (the radio, a biome's ambience, a minigame's loop) is released when its fade ends. It isn't kept for later.
4. **A sound played after it was let go** is fetched and decoded again (the browser's cache keeps the file).
5. **The Sound tab** shows `sounds {MB} / {budget} MB · {n} kept`.

## 4. The station on a phone

These apply on the phone stage, or whenever `html[data-lighter]` is on (Lighter is AUTO-on in Phone mode).

1. **No CSS `filter` in the station.**
   - **`.device`** (radio and record player): `filter: drop-shadow(0 6px 6px rgba(0,0,0,.45))` becomes a drawn shadow, an ellipse in each device's SVG under its feet (`rgba(0,0,0,.35)`, the device's width, 10 px tall, 6 px below).
   - **Its hover and focus glow** (`drop-shadow(0 0 8px …)`) becomes `outline: 2px solid var(--gold)` on the button, as `:focus-visible` already does.
   - **The shopkeeper's `filter`**, the `.device` art and the station's icons: the same, a drawn shadow or nothing.
   - **A test:** under `[data-lighter]`, no element inside `StationScreen` has a computed `filter` other than `none` (the test walks the rendered tree).
2. **Its endless animations stop:**
   - the flames (`flameA`, `flameB`), the firelight and embers glow (`glow` on `.firelight`, `.embers`, `.coals`);
   - the record's spin, the notes, the radio's waves;
   - the forest band's drift.
   - The station shows them at their middle frame (the band at 0). This joins the repaint-loops checklist (`docs/design/tools/dec14-repaint-loops.txt`) under "Station".
   - The talk bubble's typing and the dial's on and off are not loops and stay.
   - **Measured** (Chrome, 4× CPU, the idle station): 10 fps as it is. With the animations paused and the map stopped (section 5): 64 fps.
3. **Spec 74's two forest pictures stay** (the band and the cropped layers).

## 5. The map stops under full-screen screens

In GameScreen:

1. **`mapCovered` is true** whenever something covers the whole map:
   - the injury hold (as today);
   - **the station** (`view === 'station'`);
   - **a minigame** (`MinigameFlow` mounted, from the pop-up's PLAY to the end screen);
   - the night camp recap;
   - the level reel;
   - **any other full-stage screen** that hides the map.
2. **While it's true:**
   - **The water and weather canvases are paused**, as they already take `paused`.
   - **`LandCanvas` gets `paused`:** its `requestAnimationFrame` loop (the shimmer and rain at 30 fps) stops, and starts again when it's false.
   - **The map's viewport gets `visibility: hidden`** (not `display: none`, so sizes and the camera stay). Its will-change layers go with it.
   - **The follow camera and the walk animations hold.**
3. **When it ends,** the map redraws once and the loops start again.
4. **A test:** with the station open, the land's loop, the water and the weather run no frames (spy on their draw calls over 1 s).

## 6. After a sudden ending

Spec 68's busy marker and spec 74's breadcrumbs already know when the last session ended suddenly.

- **The next time that hike opens, the music waits:** none plays until the first phase ends or the player taps the music toggle.
- A toast: `Music is paused after the game closed suddenly. It comes back next phase.`
- **Sounds are kept to the pinned ones** until then.
- This is a safety net; sections 1–5 are the fix.

## 7. Testing on WebKit

### 7.1 The debug handle

- **With `?debug` (or the dev server), `src/main.tsx` sets `window.__hitwo = { gameStore, passStore }`.**
- It's typed as `unknown` on `window`.
- It's not set without debug.

### 7.2 The check before a phone PR

- **The setup** is in `tools/webkit-memory/README.md`. It's optional where `apt` isn't available, but run it if it can be installed.
- **Before a PR that touches** audio, the station, the map, minigames' look, or anything with `filter`, `will-change` or endless animations, run:
  - `biomes.json`;
  - `station-make.json` then `station-continue.json`.
- **Write the numbers in the PR**, against the budget:

| Scenario | Before (Dec 21) | Budget |
| --- | --- | --- |
| `biomes.json`, at the end | 1,417 MB (peak 1,692) | under [1,050] MB, peak under [1,250] |
| `station-continue.json`, settled | 1,257–1,356 MB (peak 1,446) | under [900] MB, peak under [1,000] |

**Add to spec 71's audit checklist:**
- **No CSS `filter` inside a scaled-down box on the phone stage** (ComputerBox screens: the station, the Trading Post, windows). Use drawn shadows or `box-shadow`.
- **Nothing keeps decoded audio it isn't playing.**
- **A screen that covers the map stops the map.**

## 8. The talk bubble

Measured, so nothing changes.
- The typing re-renders only the bubble (`useTypewriter` is inside `TalkBubble`).
- The blips are one short sound every second letter, already decoded.
- Together, about 2 ms a second of script.

## 9. Tests

- **musicPlayer:**
  - after a piece change and its fade, `buffers` holds only the new piece;
  - `preload` drops after [30] s unplayed;
  - a stop releases.
- **engine:**
  - the budget evicts the least recently played;
  - pinned and playing sounds stay;
  - a stopped loop is released;
  - phone mode asks for 24 kHz and falls back without it.
- **GameScreen:** `mapCovered` for the station, a minigame, the recap and the reel; the land's loop stops.
- **The station under Lighter:** no `filter`, and no running animations (`document.getAnimations()` inside it is empty).
- **The sudden-ending reopen:** no music until the phase ends, then music.

## 10. TODO(wyatt)

- The phone's sample rate ([24000]).
- The sound budgets ([24] MB phone, [96] MB computer).
- The pin length ([1.5] s).
- The preload wait ([30] s).
- The budgets in section 7.2.
- Which station animations come back on the computer: all of them, as today.
