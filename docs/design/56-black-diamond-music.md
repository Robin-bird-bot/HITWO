# 56. Black Diamond's music: three tracks for the Nightmare Lands

Wyatt (Dec 8, 13:01): "I want three different tracks, 1 for each biome. It starts slow and ominous, and gradually grows more epic by each section." His inspirations: the Volcano Mines (Stardew Valley), the Volcano Overworld (New Super Mario Bros. Wii), Brinstar and Lower Norfair (Super Metroid).

These are sketches for Wyatt to make the tracks from. The Suno prompts carry no artist or game names. The game's side (ids, crossfades, stand-ins) is in spec 56 §16.

## The plan

- **One track per area:** The Ashes (rows 1–7), The Embers (8–14), The Blaze (15–21, and every endless loop).
- **All three in D,** so the crossfade from one to the next sits well, and each loop ends back on D.
- **The tempo climbs:** about 72, then 96, then 132 BPM.
- **One motif runs through all three:** a falling four-note figure, D – C – B♭ – A (with an E♭ for menace in the first). It's far off and slow in The Ashes, carried by low brass in The Embers, and sung by a choir and doubled by a lead in The Blaze.
- **Loops of 2 to 3 minutes,** seamless.

## 1. The Ashes (Area 1, Tier III): slow and ominous

- **About 72 BPM, D Phrygian** (D E♭ F G A B♭ C), 4/4.
- **The sound:**
  - a low synth drone on D, its filter slowly opening and closing, and wind;
  - the motif on far-off, reverb-soaked bells, one note at a time with long gaps;
  - from about bar 9, a deep pulsing sub-bass, two beats a bar, like a heartbeat;
  - distant metallic clanks, and a low choir pad on the chord changes (Dm – E♭ – Dm – C);
  - almost no drums: a soft low tom every two bars.
- **The feeling:** walking into dead, cold woods. Nothing is moving, and something is wrong.
- **From the inspirations:** Brinstar's slow, lonely, echoing exploration; the Volcano Mines' dark, minimal bass.
- **Suno style:**
  > dark ambient game soundtrack, slow 72 bpm, D phrygian, ominous low synth drone, deep pulsing sub bass, sparse echoing bell melody, distant metallic clanks, wind, eerie choir pad, soft low toms, cold burnt forest, exploratory, instrumental, seamless loop
- **Suno structure** (Instrumental on, in the lyrics box): `[Intro: drone and wind] [Bells: slow motif] [Heartbeat bass enters] [Choir pad] [Sparse toms] [Fade to drone, loop]`

## 2. The Embers (Area 2, Tier IV): the heat rises

- **About 96 BPM, D minor,** with an A major chord for tension (a C♯ creeps in), 4/4.
- **The sound:**
  - a driving, syncopated bass groove on a gritty synth bass (D – D – F – D – E♭ – D);
  - ticking hi-hats and a shaker;
  - a plucked, marimba-like arpeggio in the middle;
  - the motif now on low brass, answered by The Ashes' bells;
  - taiko hits on the first beat of every other bar;
  - a rising string tremolo in the second half;
  - chords Dm – B♭ – C – A.
- **The feeling:** smoke and heat, the pace quickening, the danger getting closer.
- **From the inspirations:** the Volcano Mines' rolling bass groove and bright plucks; Lower Norfair's dark low brass.
- **Suno style:**
  > tense video game soundtrack, 96 bpm, D minor, driving syncopated synth bass groove, ticking hi-hats, plucked marimba arpeggios, low brass melody, echoing bells, taiko hits, rising string tremolo, smoldering heat, building tension, instrumental, seamless loop
- **Suno structure:** `[Intro: bass groove and hi-hats] [Marimba arpeggios] [Low brass motif] [Taiko and string tremolo build] [Brass and bells together] [Loop]`

## 3. The Blaze (Area 3, Tier V, and Endless): epic

- **About 132 BPM, D minor,** with a bold lift to B♭ major, 4/4 with half-time breakdowns.
- **The sound:**
  - pounding taiko and toms;
  - galloping low strings in sixteenths;
  - bold brass stabs on the off-beats;
  - a dark choir chanting the motif in long notes, with a pipe organ under it;
  - a distorted guitar (or saw) lead doubling the motif at the climax;
  - cymbal swells into each section.
- **The shape:** 8 bars of drums and low strings; the motif in the brass; the choir and the B♭ lift; a half-time breakdown (only drums and choir); the climax (everything, the motif in octaves); then the loop.
- **The feeling:** everything is burning. The last push to the summit, heroic and desperate. In Endless it should hold up being heard many times over.
- **From the inspirations:** the Volcano Overworld's bombast and syncopated brass hits; Lower Norfair's menace, its heavy low ostinato and dark choir.
- **Suno style:**
  > epic orchestral rock boss theme, 132 bpm, D minor, pounding taiko and toms, galloping low strings, bold syncopated brass stabs, dark choir chanting, pipe organ, distorted guitar lead, cymbal swells, heroic and desperate, volcanic fire, instrumental, seamless loop
- **Suno structure:** `[Intro: drums and galloping strings] [Brass motif] [Choir and major lift] [Half-time breakdown] [Climax: full band, motif in octaves] [Loop]`

## Night

In the game each area is a piece (`nightmareAshes`, `nightmareEmbers`, `nightmareBlaze`) with a `day` version. A piece with no `night` version plays its `day` one at night (the player's usual fallback), so three tracks are enough. Night versions (quieter, fewer drums, on the same loop length) can come later, if Wyatt wants them.
