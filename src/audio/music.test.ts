import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { MINIGAMES } from '../minigames/catalog';
import type { Tier } from '../minigames/types';
import type { BiomeId, WeatherId } from '../engine';
import {
  barSeconds,
  biomePieces,
  chooseMusic,
  loopRange,
  dbToGain,
  hurryRate,
  loopSeconds,
  minigamePieces,
  nextBarLine,
  parseMusicManifest,
  planMusic,
  piecesFor,
  positionOf,
  SHARES_SONG,
  weatherEffects,
  type MusicManifest,
} from './music';
import { topClaim } from './useMusic';

const M = BALANCE.audio.music;

/** The game's own manifest. */
const REAL = parseMusicManifest(
  Object.values(
    import.meta.glob('../../public/assets/audio/music/manifest.json', {
      eager: true,
      import: 'default',
    }),
  )[0],
);

/** A fake piece: 120 bpm in 4, 8 bars (2 s a bar, a 16 s loop). */
const FAKE: MusicManifest = parseMusicManifest({
  pieces: {
    meadow: {
      bpm: 120,
      beatsPerBar: 4,
      bars: 8,
      versions: { day: 'meadow-day', night: 'meadow-night', rain: 'meadow-rain' },
    },
    station: { bpm: 90, beatsPerBar: 3, bars: 16, versions: { main: 'station' } },
    quickDraw: { bpm: 140, beatsPerBar: 4, bars: 16, versions: { main: 'quick-draw' } },
    runForIt: { bpm: 160, beatsPerBar: 4, bars: 16, versions: { main: 'run-for-it' } },
    packing: {
      bpm: 100,
      beatsPerBar: 4,
      bars: 8,
      versions: { trailmate: 'rag-trailmate', cabinet: 'rag-cabinet' },
    },
    broken: { bpm: 0, beatsPerBar: 4, bars: 8, versions: { day: 'x' } },
    empty: { bpm: 100, beatsPerBar: 4, bars: 8, versions: {} },
  },
});

/** A piece with an intro: 120 bpm (2 s a bar), first beat at 0.5 s, the loop from 8.5 s for 8 bars. */
const INTRO = parseMusicManifest({
  pieces: {
    song: {
      bpm: 120,
      beatsPerBar: 4,
      bars: 8,
      firstBeat: 0.5,
      loopStart: 8.5,
      loopEnd: 24.5,
      versions: { day: 'song-day', night: 'song-night' },
    },
    andante: { bpm: 78.989, beatsPerBar: 4, bars: 26, versions: { main: 'andante' } },
  },
});

describe('the music player (32-audio-system.md, section 5)', () => {
  it('reads the manifest, leaving out incomplete pieces', () => {
    expect(Object.keys(FAKE.pieces).sort()).toEqual([
      'meadow',
      'packing',
      'quickDraw',
      'runForIt',
      'station',
    ]);
    // 45 test 6: the title plays the menu song.
    expect(chooseMusic({ place: 'title' }, REAL)).toEqual({ piece: 'title', version: 'main' });
  });

  it('starts every version of a piece together, the wanted one up and the rest silent', () => {
    const meadow = FAKE.pieces.meadow!;
    expect(barSeconds(meadow)).toBe(2);
    expect(loopSeconds(meadow)).toBe(16);
    const want = chooseMusic({ place: 'trail', biome: 'meadow' }, FAKE);
    expect(want).toEqual({ piece: 'meadow', version: 'day' });
    const plan = planMusic(null, want, FAKE, 5);
    expect(plan).toEqual({
      kind: 'start',
      piece: 'meadow',
      version: 'day',
      at: 5,
      volumes: { day: 1, night: 0, rain: 0 },
      fade: 0,
    });
  });

  it('changes version by volumes only: 8 s at dusk and dawn, 4 s for weather', () => {
    const playing = { piece: 'meadow', version: 'day', startedAt: 5 };
    const night = chooseMusic({ place: 'trail', biome: 'meadow', night: true }, FAKE);
    expect(planMusic(playing, night, FAKE, 31)).toEqual({
      kind: 'versions',
      volumes: { day: 0, night: 1, rain: 0 },
      fade: M.fade.dayNight,
    });
    const rain = chooseMusic(
      { place: 'trail', biome: 'meadow', night: true, weather: 'rain' },
      FAKE,
    );
    expect(rain?.version).toBe('rain');
    expect(planMusic({ ...playing, version: 'night' }, rain, FAKE, 31)).toMatchObject({
      kind: 'versions',
      fade: M.fade.weather,
    });
    // The same version: nothing to do.
    expect(planMusic(playing, { piece: 'meadow', version: 'day' }, FAKE, 31)).toEqual({
      kind: 'keep',
    });
  });

  it('starts a new piece on the next bar line, crossfading over 2 s', () => {
    const meadow = FAKE.pieces.meadow!;
    expect(nextBarLine(meadow, 5, 8.3)).toBe(9);
    expect(nextBarLine(meadow, 5, 9)).toBe(9);
    expect(nextBarLine(meadow, 5, 3)).toBe(5);
    const playing = { piece: 'meadow', version: 'day', startedAt: 5 };
    const station = chooseMusic({ place: 'station' }, FAKE);
    expect(planMusic(playing, station, FAKE, 8.3)).toMatchObject({
      kind: 'start',
      piece: 'station',
      at: 9,
      fade: M.fade.piece,
    });
    // Nothing for this place: it stops on the bar line too.
    expect(planMusic(playing, chooseMusic({ place: 'title' }, FAKE), FAKE, 8.3)).toEqual({
      kind: 'stop',
      at: 9,
      fade: M.fade.piece,
    });
    // The station's jukebox turned off: at once, over its fade (36-phase-12b.md, section 6).
    expect(planMusic(playing, null, FAKE, 8.3, 1)).toEqual({ kind: 'stop', at: 8.3, fade: 1 });
    expect(planMusic(null, null, FAKE, 8.3, 1)).toEqual({ kind: 'keep' });
  });

  it('picks versions and pieces with their fallbacks', () => {
    // No snow version: the time of day.
    expect(
      chooseMusic({ place: 'trail', biome: 'meadow', night: true, weather: 'snow' }, FAKE)?.version,
    ).toBe('night');
    expect(chooseMusic({ place: 'packing', look: 'cabinet' }, FAKE)?.version).toBe('cabinet');
    // Shell Game isn't made yet: Raccoon Shuffle plays its tier's song, then its group's Quick Draw.
    expect(minigamePieces('raccoonShuffle')).toEqual(['shellGame', 'actionI', 'quickDraw']);
    expect(chooseMusic({ place: 'minigame', game: 'raccoonShuffle' }, FAKE)?.piece).toBe(
      'quickDraw',
    );
    // The Woods Monster's own song comes first (84, section 6); Dodge's stand in without it.
    expect(minigamePieces('dodge', true)).toEqual(['woodsAwait', 'dodgeI', 'runForIt']);
    expect(chooseMusic({ place: 'minigame', game: 'dodge', boss: true }, FAKE)?.piece).toBe(
      'runForIt',
    );
    expect(minigamePieces('traildle')).toEqual(['puzzleI', 'thinkingCap']);
    // Birdsong is listening: no music.
    expect(chooseMusic({ place: 'minigame', game: 'birdsong' }, FAKE)).toBeNull();
    // A biome with no piece yet is quiet.
    expect(chooseMusic({ place: 'trail', biome: 'alpine' }, FAKE)).toBeNull();
  });

  it('gives every minigame but Birdsong and Campfire Sing-Along a piece', () => {
    const quiet = MINIGAMES.filter((m) => !minigamePieces(m.id).length).map((m) => m.id);
    expect(quiet).toEqual(['birdsong', 'campfireSingAlong']);
  });

  it('sweeps in wind, wobbles in heat, and hurries in a clock’s last 10 s', () => {
    expect(weatherEffects('wind')).toEqual({ sweep: true, wobble: false });
    expect(weatherEffects('heatwave')).toEqual({ sweep: false, wobble: true });
    expect(weatherEffects('rain')).toEqual({ sweep: false, wobble: false });
    expect(hurryRate(12)).toBe(1);
    expect(hurryRate(M.hurry.lastSec)).toBe(M.hurry.rate);
    expect(hurryRate(3)).toBe(M.hurry.rate);
    expect(hurryRate(0)).toBe(1);
    expect(hurryRate(null)).toBe(1);
    expect(dbToGain(-6)).toBeCloseTo(0.501, 3);
  });

  it('a window’s claim wins over the hike’s, and the newest within a layer', () => {
    expect(topClaim([])).toEqual({ place: 'none' });
    expect(
      topClaim([
        { layer: 1, scene: { place: 'trail', biome: 'meadow' }, at: 1 },
        { layer: 2, scene: { place: 'wonder' }, at: 0 },
        { layer: 0, scene: { place: 'title' }, at: 5 },
      ]),
    ).toEqual({ place: 'wonder' });
    expect(
      topClaim([
        { layer: 2, scene: { place: 'briefing' }, at: 1 },
        { layer: 2, scene: { place: 'minigame', game: 'dodge' }, at: 2 },
      ]),
    ).toEqual({ place: 'minigame', game: 'dodge' });
  });

  it('plays an intro once, then loops between the loop points (36-phase-12b.md, section 9)', () => {
    const song = INTRO.pieces.song!;
    expect(song).toMatchObject({ firstBeat: 0.5, loopStart: 8.5, loopEnd: 24.5 });
    expect(loopRange(song)).toEqual({ start: 8.5, end: 24.5 });
    // Without loop points: the whole piece, bars long.
    expect(loopRange(FAKE.pieces.meadow!)).toEqual({ start: 0, end: 16 });
    // Loop points the wrong way round are left out.
    const bad = parseMusicManifest({
      pieces: {
        x: { bpm: 100, beatsPerBar: 4, bars: 4, loopStart: 9, loopEnd: 3, versions: { a: 'x' } },
      },
    });
    expect(bad.pieces.x).not.toHaveProperty('loopStart');
    // Every piece in the game's manifest has its loop points, a whole number of bars long.
    for (const p of Object.values(REAL.pieces)) {
      expect(p.loopEnd! - p.loopStart!).toBeCloseTo(loopSeconds(p), 1);
    }
  });

  it('counts bar lines from the first beat in the intro, and from the loop’s start after', () => {
    const song = INTRO.pieces.song!;
    // Started at 0: in the intro, bars fall at 0.5, 2.5, 4.5…
    expect(nextBarLine(song, 0, 0.2)).toBe(0.5);
    expect(nextBarLine(song, 0, 3)).toBe(4.5);
    expect(nextBarLine(song, 0, 8.4)).toBe(8.5);
    // In the first pass of the loop.
    expect(nextBarLine(song, 0, 10)).toBe(10.5);
    // Looping: 25 s in is 0.5 s into the second pass (the file at 9 s), so 1.5 s to go.
    expect(nextBarLine(song, 0, 25)).toBeCloseTo(26.5, 6);
  });

  it('keeps every version of an intro piece starting together', () => {
    const plan = planMusic(null, { piece: 'song', version: 'night' }, INTRO, 3);
    expect(plan).toMatchObject({ kind: 'start', at: 3, volumes: { day: 0, night: 1 } });
  });

  it('plays the Andante in the four wacky places until they have their own (section 12)', () => {
    for (const scene of [
      { place: 'select' },
      { place: 'packing', look: 'trailmate' },
      { place: 'packing', look: 'cabinet' },
      { place: 'station' },
      { place: 'briefing' },
      // The Trading Post (55-medium-fixes-caps-and-the-shop.md, section 10.5).
      { place: 'shop' },
    ] as const) {
      expect(chooseMusic(scene, INTRO)).toEqual({ piece: 'andante', version: 'main' });
    }
    // A place's own song wins; with no Andante in the manifest, they're quiet.
    expect(chooseMusic({ place: 'packing', look: 'cabinet' }, FAKE)?.piece).toBe('packing');
    expect(chooseMusic({ place: 'select' }, FAKE)).toBeNull();
  });
});

describe('the UNDERTALE placeholders (40-music-placeholders.md)', () => {
  /** The real manifest without some pieces, as if their files were deleted. */
  const without = (...ids: string[]): MusicManifest => ({
    pieces: Object.fromEntries(Object.entries(REAL.pieces).filter(([id]) => !ids.includes(id))),
  });
  const trail = (biome: BiomeId, weather?: WeatherId, night = false, m = REAL) =>
    chooseMusic({ place: 'trail', biome, night, ...(weather ? { weather } : {}) }, m);
  const game = (id: string, tier?: Tier, boss = false) =>
    chooseMusic(
      { place: 'minigame', game: id, ...(tier ? { tier } : {}), ...(boss ? { boss } : {}) },
      REAL,
    )?.piece;

  it('45 test 1 (47 and 84): reads all 30 pieces with their loop points (Ruins out, the biome songs, 47’s two, The Woods Await and 91’s four in)', () => {
    expect(Object.keys(REAL.pieces).sort()).toEqual(
      [
        'meadow',
        'andante',
        'alpine',
        'title',
        'borealForest',
        'highDesert',
        'lavaLands',
        'oregonCoast',
        'marshland',
        'opportunity',
        'spooky',
        'woodsAwait',
        'woodsWelcome',
        'nightmareAshes',
        'nightmareEmbers',
        'nightmareBlaze',
        'weatherRain',
        'weatherRainHigh',
        'weatherSnow',
        'weatherWind',
        'weatherHeat',
        'dodgeI',
        'dodgeIII',
        'dodgeIV',
        'puzzleI',
        'puzzleIII',
        'actionI',
        'actionII',
        'actionIII',
        'summit',
      ].sort(),
    );
    for (const p of Object.values(REAL.pieces)) {
      expect(p.loopStart).toBeGreaterThanOrEqual(0);
      expect(p.loopEnd).toBeGreaterThan(p.loopStart!);
    }
  });

  it('plays the Alpine, which has one version, day and night', () => {
    expect(trail('alpine', 'clear', true)).toEqual({ piece: 'alpine', version: 'day' });
    // Clear weather plays the biome's piece, as before.
    expect(trail('meadow', 'clear', true)).toEqual({ piece: 'meadow', version: 'night' });
  });

  it('plays each weather’s song on the trail, and Premonition for rain from the Alpine on', () => {
    expect(trail('meadow', 'rain')?.piece).toBe('weatherRain');
    expect(trail('borealForest', 'rain')?.piece).toBe('weatherRain');
    expect(trail('alpine', 'rain')?.piece).toBe('weatherRainHigh');
    for (const biome of ['meadow', 'borealForest', 'alpine'] as const) {
      expect(trail(biome, 'snow')?.piece).toBe('weatherSnow');
      expect(trail(biome, 'wind')?.piece).toBe('weatherWind');
      expect(trail(biome, 'heatwave')?.piece).toBe('weatherHeat');
    }
    // One version, day and night.
    expect(trail('meadow', 'snow', true)).toEqual({ piece: 'weatherSnow', version: 'main' });
    // Only on the trail.
    expect(chooseMusic({ place: 'station', weather: 'rain' }, REAL)?.piece).toBe('andante');
  });

  it('43 test 10: wind plays Alphys, and the summit plays Bird That Carries You', () => {
    const wind = trail('alpine', 'wind');
    expect(wind?.piece).toBe('weatherWind');
    expect(REAL.pieces.weatherWind?.versions.main).toBe('ut-alphys');
    expect(REAL.pieces.weatherWind?.bpm).toBe(99.502);
    expect(REAL.pieces.weatherWind?.loopEnd).toBe(84.4204);
    expect(chooseMusic({ place: 'summit' }, REAL)?.piece).toBe('summit');
    expect(REAL.pieces.summit?.versions.main).toBe('ut-bird-that-carries-you');
  });

  it('falls back to the biome’s piece when a weather song is missing', () => {
    expect(trail('alpine', 'rain', false, without('weatherRainHigh'))?.piece).toBe('weatherRain');
    expect(trail('alpine', 'rain', false, without('weatherRainHigh', 'weatherRain'))?.piece).toBe(
      'alpine',
    );
    expect(trail('meadow', 'snow', true, without('weatherSnow'))).toEqual({
      piece: 'meadow',
      version: 'night',
    });
    expect(trail('borealForest', 'wind', false, without('weatherWind'))?.piece).toBe(
      'borealForest',
    );
    expect(trail('alpine', 'heatwave', false, without('weatherHeat'))?.piece).toBe('alpine');
    // With every ut-* piece gone, the game plays what it did before.
    const ut = Object.keys(REAL.pieces).filter((id) =>
      Object.values(REAL.pieces[id]!.versions).every((f) => f.startsWith('ut-')),
    );
    const before = without(...ut);
    expect(trail('meadow', 'rain', false, before)?.piece).toBe('meadow');
    expect(trail('alpine', 'rain', false, before)).toBeNull();
    expect(chooseMusic({ place: 'minigame', game: 'dodge', tier: 4 }, before)).toBeNull();
  });

  it('changes to a weather song and back on a bar line, with the crossfade', () => {
    const meadow = REAL.pieces.meadow!;
    const inRain = planMusic(
      { piece: 'meadow', version: 'day', startedAt: 0 },
      trail('meadow', 'rain'),
      REAL,
      50,
    );
    expect(inRain).toMatchObject({
      kind: 'start',
      piece: 'weatherRain',
      at: nextBarLine(meadow, 0, 50),
      fade: M.fade.piece,
    });
    const rain = REAL.pieces.weatherRain!;
    const cleared = planMusic(
      { piece: 'weatherRain', version: 'main', startedAt: 60 },
      trail('meadow', 'clear'),
      REAL,
      75,
    );
    expect(cleared).toMatchObject({
      kind: 'start',
      piece: 'meadow',
      at: nextBarLine(rain, 60, 75),
      fade: M.fade.piece,
    });
    // Day turning to night under a weather song changes nothing.
    expect(
      planMusic(
        { piece: 'weatherRain', version: 'main', startedAt: 60 },
        trail('meadow', 'rain', true),
        REAL,
        75,
      ),
    ).toEqual({ kind: 'keep' });
  });

  it('plays Dodge’s songs by tier: I, I, III, IV, IV', () => {
    expect([1, 2, 3, 4, 5].map((t) => game('dodge', t as Tier))).toEqual([
      'dodgeI',
      'dodgeI',
      'dodgeIII',
      'dodgeIV',
      'dodgeIV',
    ]);
    // The Woods Monster plays his own song at every tier (84, section 6)…
    for (const t of [1, 2, 3, 4, 5] as const) expect(game('dodge', t, true)).toBe('woodsAwait');
    // …and Dodge's tier song if its files are gone.
    expect(
      chooseMusic({ place: 'minigame', game: 'dodge', tier: 5, boss: true }, without('woodsAwait'))
        ?.piece,
    ).toBe('dodgeIV');
    // No tier counts as Tier I.
    expect(game('dodge')).toBe('dodgeI');
  });

  it('plays every puzzle, memory and search game’s songs by tier', () => {
    const calm = MINIGAMES.filter(
      // Birdsong is silent; the spooky games play Spookwave (47, section 4.2).
      (m) =>
        ['puzzle', 'memory', 'search'].includes(m.category) &&
        !['birdsong', 'abandonedStation', 'creepyStation', 'spookyGhost'].includes(m.id),
    );
    expect(calm.length).toBeGreaterThan(5);
    for (const m of calm) {
      expect([game(m.id, 1), game(m.id, 2), game(m.id, 3), game(m.id, 5)]).toEqual([
        'puzzleI',
        'puzzleI',
        'puzzleIII',
        'puzzleIII',
      ]);
    }
  });

  it('plays every action game’s songs by tier (all but Dodge)', () => {
    const action = MINIGAMES.filter(
      (m) => ['move', 'reaction', 'rhythm', 'luck'].includes(m.category) && m.id !== 'dodge',
    );
    expect(action.length).toBeGreaterThan(5);
    for (const m of action) {
      expect([game(m.id, 1), game(m.id, 2), game(m.id, 3), game(m.id, 5)]).toEqual([
        'actionI',
        'actionII',
        'actionIII',
        'actionIII',
      ]);
    }
  });

  it('keeps Birdsong silent', () => {
    expect(game('birdsong', 3)).toBeUndefined();
  });

  it('turns off the wind and heat effects while their own song plays', () => {
    expect(weatherEffects('wind', 'weatherWind')).toEqual({ sweep: false, wobble: false });
    expect(weatherEffects('heatwave', 'weatherHeat')).toEqual({ sweep: false, wobble: false });
    // Still on over the biome's piece (the weather song missing).
    expect(weatherEffects('wind', 'alpine')).toEqual({ sweep: true, wobble: false });
    expect(weatherEffects('heatwave', 'meadow')).toEqual({ sweep: false, wobble: true });
  });
});

describe('45: the biome songs and the menu song', () => {
  const OWN = ['borealForest', 'highDesert', 'lavaLands', 'oregonCoast', 'marshland'] as const;
  const FILES = new Set(
    Object.keys(import.meta.glob('../../public/assets/audio/music/*.{ogg,mp3}')).map((p) =>
      p.replace('../../public/assets/audio/music/', ''),
    ),
  );
  const trail = (biome: BiomeId, night = false, weather?: WeatherId, m = REAL) =>
    chooseMusic({ place: 'trail', biome, night, ...(weather ? { weather } : {}) }, m);

  it('test 2: each new piece has its versions’ files, and its loop ends after it starts', () => {
    for (const id of ['title', ...OWN]) {
      const p = REAL.pieces[id];
      expect(p, id).toBeDefined();
      expect(p!.loopEnd).toBeGreaterThan(p!.loopStart!);
      for (const file of Object.values(p!.versions)) {
        expect(FILES.has(`${file}.ogg`), `${file}.ogg`).toBe(true);
        expect(FILES.has(`${file}.mp3`), `${file}.mp3`).toBe(true);
      }
    }
    expect(REAL.pieces.title?.versions).toEqual({ main: 'title' });
    // Ruins is gone, files and all.
    expect(REAL.pieces.rainforest).toBeUndefined();
    expect([...FILES].filter((f) => f.startsWith('ut-ruins'))).toEqual([]);
  });

  it('test 3: the five biomes play their own piece, day by day and night at night', () => {
    for (const id of OWN) {
      expect(trail(id)).toEqual({ piece: id, version: 'day' });
      expect(trail(id, true)).toEqual({ piece: id, version: 'night' });
    }
  });

  it('test 4: a biome without its own song plays its slot’s', () => {
    expect(trail('autumnHardwoods', true)).toEqual({ piece: 'borealForest', version: 'night' });
    expect(trail('lakeCountry')?.piece).toBe('meadow');
    expect(trail('glacierFields')?.piece).toBe('alpine');
  });

  it('51 §8: the Painted Hills play the High Desert’s songs, day and night', () => {
    expect(SHARES_SONG).toEqual({ paintedHills: 'highDesert' });
    expect(biomePieces('paintedHills')).toEqual(['highDesert', 'borealForest']);
    expect(trail('paintedHills')).toEqual({ piece: 'highDesert', version: 'day' });
    expect(trail('paintedHills', true)).toEqual({ piece: 'highDesert', version: 'night' });
    // A weather song still wins; without the desert's files, the slot's plays.
    expect(trail('paintedHills', false, 'rain')?.piece).toBe('weatherRain');
    expect(trail('paintedHills', false, undefined, minus('highDesert'))?.piece).toBe(
      'borealForest',
    );
  });

  it('test 5: a weather song still wins, and its biome’s own piece is next', () => {
    expect(trail('oregonCoast', false, 'rain')?.piece).toBe('weatherRain');
    expect(trail('borealForest', false, 'wind', minus('weatherWind'))?.piece).toBe('borealForest');
    // Without its own piece, a biome falls back to its slot's.
    expect(trail('highDesert', false, undefined, minus('highDesert'))?.piece).toBe('meadow');
  });

  it('test 6: the title plays the menu song, one version day and night', () => {
    expect(chooseMusic({ place: 'title' }, REAL)).toEqual({ piece: 'title', version: 'main' });
    expect(chooseMusic({ place: 'title', night: true }, REAL)).toEqual({
      piece: 'title',
      version: 'main',
    });
  });
});

function minus(...ids: string[]) {
  return {
    pieces: Object.fromEntries(Object.entries(REAL.pieces).filter(([id]) => !ids.includes(id))),
  };
}

describe('46 test 21: the music’s position', () => {
  it('is null with nothing playing, and counts from the start of the current piece', () => {
    expect(positionOf(null, 12)).toBeNull();
    const playing = { piece: 'title', startedAt: 10 };
    expect(positionOf(playing, 12.5)).toBe(2.5);
    expect(positionOf(playing, 12.5, 'title')).toBe(2.5);
    // Scheduled but not started yet, or another piece.
    expect(positionOf(playing, 9.9)).toBeNull();
    expect(positionOf(playing, 12.5, 'meadow')).toBeNull();
  });
});

describe('47 section 4: It’s Showtime! and Spookwave', () => {
  it('the two placeholder songs are in the manifest, looped', () => {
    expect(REAL.pieces.opportunity).toMatchObject({
      bpm: 127.5,
      bars: 8,
      loopStart: 9.69,
      loopEnd: 24.7488,
      versions: { main: 'ut-its-showtime' },
    });
    expect(REAL.pieces.spooky).toMatchObject({
      bpm: 121.906,
      bars: 12,
      loopStart: 23.7248,
      loopEnd: 47.3495,
      versions: { main: 'ut-spookwave' },
    });
  });

  it('the spooky games play Spookwave, the opportunity games It’s Showtime!', () => {
    expect(minigamePieces('spookyGhost')[0]).toBe('spooky');
    expect(minigamePieces('spookyGhost')).toContain('lightsOut');
    expect(minigamePieces('abandonedStation')[0]).toBe('spooky');
    expect(minigamePieces('creepyStation')[0]).toBe('spooky');
    for (const id of [
      'resourceMemory',
      'snakeSlots',
      'pineconePlinko',
      'goneFishin',
      'fireflyCatch',
    ]) {
      expect(minigamePieces(id)[0]).toBe('opportunity');
    }
    expect(minigamePieces('roccoShellGame').slice(0, 2)).toEqual(['opportunity', 'shellGame']);
    expect(chooseMusic({ place: 'minigame', game: 'abandonedStation' }, REAL)?.piece).toBe(
      'spooky',
    );
    expect(chooseMusic({ place: 'minigame', game: 'goneFishin' }, REAL)?.piece).toBe('opportunity');
  });

  it('the one-button window plays It’s Showtime! (the Andante without it)', () => {
    expect(chooseMusic({ place: 'opportunity' }, REAL)).toEqual({
      piece: 'opportunity',
      version: 'main',
    });
    const without = { pieces: { ...REAL.pieces } };
    delete (without.pieces as Record<string, unknown>).opportunity;
    expect(chooseMusic({ place: 'opportunity' }, without)?.piece).toBe('andante');
  });

  it('an immediate start begins now, with no crossfade (the reveal stopped the old piece)', () => {
    const playing = { piece: 'meadow', version: 'day', startedAt: 0 };
    const want = { piece: 'opportunity', version: 'main' };
    const later = planMusic(playing, want, REAL, 50.3);
    expect(later).toMatchObject({ kind: 'start' });
    if (later.kind === 'start') expect(later.at).toBeGreaterThan(50.3);
    expect(planMusic(playing, want, REAL, 50.3, undefined, true)).toMatchObject({
      kind: 'start',
      at: 50.3,
      fade: 0,
    });
  });
});

describe('91 section 2: the last four songs', () => {
  const NEW = ['woodsWelcome', 'nightmareAshes', 'nightmareEmbers', 'nightmareBlaze'] as const;
  /** Each file's length (s), from its .ogg's last page. */
  const LENGTH: Record<(typeof NEW)[number], number> = {
    woodsWelcome: 129.43,
    nightmareAshes: 143.181,
    nightmareEmbers: 119.538,
    nightmareBlaze: 174.244,
  };

  it('each loops inside its file, with at least half a second after the loop', () => {
    for (const id of NEW) {
      const p = REAL.pieces[id]!;
      expect(p.loopStart!, id).toBeGreaterThan(0);
      expect(p.loopEnd!, id).toBeGreaterThan(p.loopStart!);
      expect(LENGTH[id] - p.loopEnd!, id).toBeGreaterThanOrEqual(0.5);
      // Whole bars: the jump back lands on a bar line.
      const bars = ((p.loopEnd! - p.loopStart!) * p.bpm) / 60 / p.beatsPerBar;
      expect(bars, id).toBeCloseTo(p.bars, 1);
    }
  });

  it('Black Diamond’s map plays only its area’s song, day and night, in every weather', () => {
    const weathers = ['clear', 'rain', 'snow', 'wind', 'heatwave'] as const;
    for (const [area, piece] of [
      [0, 'nightmareAshes'],
      [1, 'nightmareEmbers'],
      [2, 'nightmareBlaze'],
      // Past the Blaze: the last area's.
      [3, 'nightmareBlaze'],
      // Custom's Nightmare Lands has no areas.
      [undefined, 'nightmareEmbers'],
    ] as const)
      for (const weather of weathers)
        for (const night of [false, true]) {
          const scene = {
            place: 'trail',
            biome: 'nightmareLands',
            night,
            weather,
            ...(area !== undefined ? { area } : {}),
          } as const;
          expect(chooseMusic(scene, REAL), `${area} ${weather}`).toEqual({ piece, version: 'day' });
          // Nor does the weather sweep or wobble it.
          expect(weatherEffects(weather, piece)).toEqual({
            sweep: false,
            wobble: false,
          });
        }
  });

  it('the Woods Monster’s gift plays The Woods Welcome, and The Woods Await without its file', () => {
    const his = { place: 'minigame', game: 'dodge', boss: true } as const;
    expect(chooseMusic({ ...his, gift: true }, REAL)).toEqual({
      piece: 'woodsWelcome',
      version: 'main',
    });
    const without = { pieces: { ...REAL.pieces } };
    delete (without.pieces as Record<string, unknown>).woodsWelcome;
    expect(chooseMusic({ ...his, gift: true }, without)?.piece).toBe('woodsAwait');
    // His challenge keeps his own.
    expect(chooseMusic(his, REAL)?.piece).toBe('woodsAwait');
  });
});

describe('the Nightmare Lands’ music (56-custom-black-diamond-and-shop.md, section 16)', () => {
  it('plays the area reached’s piece, the Embers’ on a Custom hike, and falls back to the Boreal Forest’s', () => {
    const trail = (area?: number) =>
      piecesFor({
        place: 'trail',
        biome: 'nightmareLands',
        ...(area !== undefined ? { area } : {}),
      });
    expect(trail(0)[0]).toBe('nightmareAshes');
    expect(trail(1)[0]).toBe('nightmareEmbers');
    expect(trail(2)[0]).toBe('nightmareBlaze');
    // Custom's Nightmare Lands has no areas: the Embers' piece.
    expect(trail()[0]).toBe('nightmareEmbers');
    expect(trail(2)).toContain('borealForest');
    // Each area's own song is in (91-final-clean-up.md, section 2.1). Without
    // its file, the Boreal Forest's songs play.
    const place = { place: 'trail', biome: 'nightmareLands', area: 2 } as const;
    expect(chooseMusic(place, REAL)?.piece).toBe('nightmareBlaze');
    const noFile = { pieces: { ...REAL.pieces } };
    delete (noFile.pieces as Record<string, unknown>).nightmareBlaze;
    expect(chooseMusic(place, noFile)?.piece).toBe(
      chooseMusic({ place: 'trail', biome: 'borealForest' }, REAL)?.piece,
    );
    // Other biomes are as they were.
    expect(piecesFor({ place: 'trail', biome: 'meadow', area: 2 })).toEqual(biomePieces('meadow'));
  });
});
