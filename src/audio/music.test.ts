import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { MINIGAMES } from '../minigames/catalog';
import {
  barSeconds,
  chooseMusic,
  loopRange,
  dbToGain,
  hurryRate,
  loopSeconds,
  minigamePieces,
  nextBarLine,
  parseMusicManifest,
  planMusic,
  weatherEffects,
  type MusicManifest,
} from './music';
import { topClaim } from './useMusic';

const M = BALANCE.audio.music;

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
  it('reads the manifest, leaving out incomplete pieces; the game’s has the Meadow and the Andante', () => {
    expect(Object.keys(FAKE.pieces).sort()).toEqual([
      'meadow',
      'packing',
      'quickDraw',
      'runForIt',
      'station',
    ]);
    const real = Object.values(
      import.meta.glob('../../public/assets/audio/music/manifest.json', {
        eager: true,
        import: 'default',
      }),
    )[0];
    expect(Object.keys(parseMusicManifest(real).pieces).sort()).toEqual(['andante', 'meadow']);
    expect(chooseMusic({ place: 'title' }, parseMusicManifest(real))).toBeNull();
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
    // Shell Game isn't made yet: Raccoon Shuffle plays its group's Quick Draw.
    expect(minigamePieces('raccoonShuffle')).toEqual(['shellGame', 'quickDraw']);
    expect(chooseMusic({ place: 'minigame', game: 'raccoonShuffle' }, FAKE)?.piece).toBe(
      'quickDraw',
    );
    expect(minigamePieces('dodge', true)).toEqual(['bigTrouble', 'runForIt']);
    expect(chooseMusic({ place: 'minigame', game: 'dodge', boss: true }, FAKE)?.piece).toBe(
      'runForIt',
    );
    expect(minigamePieces('traildle')).toEqual(['thinkingCap']);
    // Birdsong is listening: no music.
    expect(chooseMusic({ place: 'minigame', game: 'birdsong' }, FAKE)).toBeNull();
    // A biome with no piece yet is quiet.
    expect(chooseMusic({ place: 'trail', biome: 'alpine' }, FAKE)).toBeNull();
  });

  it('gives every minigame but Birdsong a piece', () => {
    const quiet = MINIGAMES.filter((m) => !minigamePieces(m.id).length).map((m) => m.id);
    expect(quiet).toEqual(['birdsong']);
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
    // The game's Meadow and Andante have theirs.
    const real = parseMusicManifest(
      Object.values(
        import.meta.glob('../../public/assets/audio/music/manifest.json', {
          eager: true,
          import: 'default',
        }),
      )[0],
    );
    for (const id of ['meadow', 'andante']) {
      const p = real.pieces[id]!;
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
    ] as const) {
      expect(chooseMusic(scene, INTRO)).toEqual({ piece: 'andante', version: 'main' });
    }
    // A place's own song wins; with no Andante in the manifest, they're quiet.
    expect(chooseMusic({ place: 'packing', look: 'cabinet' }, FAKE)?.piece).toBe('packing');
    expect(chooseMusic({ place: 'select' }, FAKE)).toBeNull();
  });
});
