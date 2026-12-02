import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { seedRng, nextFloat } from '../../../engine/rng';
import { LOOK_SETTINGS, WEATHER_EFFECTS_SETTING } from '../../app/lookSettings';
import { landGrade } from '../illustrated/grade';
import { fixtureGame } from '../../../engine/test/fixtures';
import { LEAVES, particleDim, shimmerFor, wanted, WeatherSim, type WeatherInput } from './sim';

const N = BALANCE.ui.mapWeather;

/** A seeded random stream, so a test's particles are the same every run. */
const random = (seed = 1) => {
  const rng = seedRng(seed);
  return () => nextFloat(rng);
};

const input = (over: Partial<WeatherInput> = {}): WeatherInput => ({
  kind: 'rain',
  level: 'full',
  palette: 'meadow',
  night: false,
  reduced: false,
  ...over,
});

const run = (sim: WeatherSim, seconds: number, dt = 1 / 30) => {
  for (let t = 0; t < seconds; t += dt) sim.step(dt);
};

describe('weather on the map (41-phase-12d.md, section 6)', () => {
  it('the numbers are the spec’s first guesses', () => {
    expect(N.fadeSec).toBe(2.5);
    expect(N.rain.drops).toBeGreaterThan(0);
    // Phase 12e (42-phase-12e.md, section 8): an overcast grey at 0.3.
    expect(N.rain.tint).toBe(0.3);
    expect(N.snow.flakes).toBe(320);
    expect(N.snow.dustSec).toBe(40);
    expect([N.wind.swirls, N.wind.leaves]).toEqual([12, 64]);
    expect(N.heat.shimmerPx).toBe(2.4);
    expect(N.night).toBe(0.7);
  });

  it('wants each weather’s particles at Full, half at Light, and none Off or under reduced motion', () => {
    expect(wanted('rain', 'full', false)).toMatchObject({ rain: N.rain.drops, ring: 14 });
    expect(wanted('snow', 'full', false).snow).toBe(320);
    expect(wanted('wind', 'full', false)).toMatchObject({ swirl: 12, leaf: 64 });
    expect(wanted('heatwave', 'full', false).heatline).toBe(N.heat.lines);
    expect(wanted('rain', 'light', false)).toMatchObject({ rain: N.rain.drops / 2, ring: 7 });
    expect(wanted('snow', 'light', false).snow).toBe(160);
    const none = { rain: 0, ring: 0, snow: 0, swirl: 0, leaf: 0, heatline: 0 };
    expect(wanted('rain', 'off', false)).toEqual(none);
    expect(wanted('snow', 'full', true)).toEqual(none);
    expect(wanted('clear', 'full', false)).toEqual(none);
  });

  it('the heat shimmer is Full only, never under reduced motion', () => {
    expect(shimmerFor('heatwave', 'full', false)).toBe(2.4);
    expect(shimmerFor('heatwave', 'light', false)).toBe(0);
    expect(shimmerFor('heatwave', 'full', true)).toBe(0);
    expect(shimmerFor('rain', 'full', false)).toBe(0);
  });

  it('at night the particles are dimmed to 70%', () => {
    expect(particleDim(true)).toBe(0.7);
    expect(particleDim(false)).toBe(1);
  });

  it('fades in over 2.5 s, and out the same way', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input());
    expect(sim.parts.filter((p) => p.k === 'rain')).toHaveLength(N.rain.drops);
    run(sim, 1.25);
    expect(sim.amt).toBeCloseTo(0.5, 1);
    run(sim, 1.4);
    expect(sim.amt).toBe(1);
    sim.set(input({ kind: 'clear' }));
    run(sim, 1.25);
    expect(sim.amt).toBeCloseTo(0.5, 1);
    run(sim, 1.5);
    expect(sim.amt).toBe(0);
    expect(sim.parts).toHaveLength(0);
    expect(sim.idle).toBe(true);
  });

  it('a new weather waits for the old one to fade out', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input());
    sim.settle();
    sim.set(input({ kind: 'snow' }));
    expect(sim.shown).toBe('rain');
    run(sim, 1);
    expect(sim.shown).toBe('rain');
    run(sim, 2);
    expect(sim.shown).toBe('snow');
    expect(sim.parts.every((p) => p.k === 'snow')).toBe(true);
    run(sim, 3);
    expect(sim.amt).toBe(1);
  });

  it('the snow’s dusting builds up over 40 s and melts when the snow ends', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input({ kind: 'snow' }));
    run(sim, 20);
    expect(sim.dust).toBeCloseTo(0.5, 1);
    run(sim, 21);
    expect(sim.dust).toBe(1);
    sim.set(input({ kind: 'clear' }));
    run(sim, N.snow.meltSec + 1);
    expect(sim.dust).toBe(0);
  });

  it('under reduced motion: the tints and the dusting at once, with nothing moving', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input({ kind: 'snow', reduced: true }));
    expect(sim.amt).toBe(1);
    expect(sim.dust).toBe(1);
    expect(sim.parts).toHaveLength(0);
  });

  it('Off draws nothing', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input({ level: 'off' }));
    run(sim, 3);
    expect(sim.amt).toBe(0);
    expect(sim.parts).toHaveLength(0);
  });

  it('the wind blows the biome’s leaves', () => {
    for (const palette of ['meadow', 'boreal', 'alpine'] as const) {
      const sim = new WeatherSim(1600, 1000, random(3));
      sim.set(input({ kind: 'wind', palette }));
      const colors = new Set(sim.parts.filter((p) => p.k === 'leaf').map((p) => p.c));
      expect(colors.size).toBeGreaterThan(1);
      for (const c of colors) expect(LEAVES[palette]).toContain(c);
    }
    expect(LEAVES.alpine).toContain('#F4F6FA');
  });

  it('particles move in screen space and come back in from the edge', () => {
    const sim = new WeatherSim(1600, 1000, random());
    sim.set(input());
    sim.settle();
    run(sim, 5);
    const drops = sim.parts.filter((p) => p.k === 'rain');
    expect(drops).toHaveLength(N.rain.drops);
    expect(drops.every((p) => p.y < 1000 + 40)).toBe(true);
  });

  it('the land has no weather grade of its own under the painted weather, only the shimmer', () => {
    const s = fixtureGame();
    s.weather.today = 'rain';
    const land = { x0: 0, y0: 0 };
    const geo = { centers: {} } as never;
    expect(landGrade(s, false, land, geo, {}, { shimmer: 0 })).toMatchObject({
      rain: 0,
      streaks: 0,
      shimmer: 0,
    });
    s.weather.today = 'heatwave';
    expect(landGrade(s, false, land, geo, {}, { shimmer: 2.4 })).toMatchObject({
      heat: 0,
      shimmer: 2.4,
    });
    // Without it (the debug map), the old grades still apply.
    expect(landGrade(s, false, land, geo)).toMatchObject({ heat: 1, shimmer: 0 });
  });

  it('Settings → Weather effects: Full, Light or Off, Full by default', () => {
    expect(WEATHER_EFFECTS_SETTING.read(undefined)).toBe('full');
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    WEATHER_EFFECTS_SETTING.write(storage, 'light');
    expect(WEATHER_EFFECTS_SETTING.read(storage)).toBe('light');
    const entry = LOOK_SETTINGS.find((l) => l.name === 'Weather effects');
    expect(entry?.choices.map((c) => c.id)).toEqual(['full', 'light', 'off']);
  });
});
