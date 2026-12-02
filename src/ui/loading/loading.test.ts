import { describe, expect, it } from 'vitest';
import { known } from '../../audio/testManifest';
import { LOADING_TIPS } from '../../content/loadingTips';
import { BALANCE } from '../../config/balance';
import { loadingView, preloadPlan } from './preload';
import {
  FLOOR,
  hopHeight,
  RUNNER_COLORS,
  startRunner,
  stepRunner,
  type RunnerState,
} from './runner';

const ON_DISK = new Set(
  Object.keys(import.meta.glob('/public/assets/**/*.{png,jpg,webp,svg}')).map((p) =>
    p.replace('/public/', '/'),
  ),
);
const onDisk = (url: string) => ON_DISK.has(url.replace(import.meta.env.BASE_URL, '/'));

describe('the loading screens (35-ui-overhaul.md, section 9)', () => {
  it('load each biome’s backdrops and its day and night ambience', () => {
    const meadow = preloadPlan('meadow');
    expect(meadow.images.length).toBeGreaterThan(3);
    expect(meadow.images.every(onDisk)).toBe(true);
    for (const biome of ['meadow', 'borealForest', 'alpine'] as const) {
      const plan = preloadPlan(biome);
      expect(plan.sounds.some((id) => id.endsWith('.day'))).toBe(true);
      expect(plan.sounds.some((id) => id.endsWith('.night'))).toBe(true);
      expect(plan.sounds.filter((id) => !known(id))).toEqual([]);
    }
  });

  it('have short tips with no brackets', () => {
    expect(LOADING_TIPS.length).toBeGreaterThanOrEqual(6);
    for (const tip of LOADING_TIPS) {
      expect(tip).not.toMatch(/[[\]]/);
      expect(tip.length).toBeLessThan(80);
    }
  });

  it('the Runner hops over every obstacle, then turns back at the edge with new ones', () => {
    let s: RunnerState = startRunner();
    let jumps = 0;
    let swaps = 0;
    const dirs = new Set<number>();
    for (let t = 0; t < 30; t += 1 / 60) {
      const before = s;
      const step = stepRunner(s, 1 / 60);
      if (step.jumped) jumps += 1;
      if (step.swapped) {
        swaps += 1;
        // Every obstacle on that run was hopped over.
        expect(before.obstacles.every((o) => o.cleared)).toBe(true);
      }
      s = step.state;
      dirs.add(s.dir);
      expect(hopHeight(s)).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(1600);
    }
    expect(swaps).toBeGreaterThanOrEqual(4);
    expect(jumps).toBeGreaterThanOrEqual(swaps * 4);
    expect([...dirs].sort()).toEqual([-1, 1]);
    expect(FLOOR).toBeLessThan(1000);
  });

  it('waits for the painted trail before READY, and the bar is full only then (36, section 2)', () => {
    const n = BALANCE.ui.overhaul.loading.segments;
    expect(loadingView({ progress: 1, loaded: true, painted: false }, n)).toEqual({
      ready: false,
      filled: n - 1,
    });
    expect(loadingView({ progress: 0.5, loaded: false, painted: true }, n)).toEqual({
      ready: false,
      filled: Math.floor(n / 2),
    });
    expect(loadingView({ progress: 1, loaded: true, painted: true }, n)).toEqual({
      ready: true,
      filled: n,
    });
    // READY stays a while for the tip, and nothing else plays meanwhile.
    expect(BALANCE.ui.overhaul.loading.readyMs).toBeGreaterThan(0);
    expect(BALANCE.ui.overhaul.loading.ambience).toBe(0);
  });
});

describe('the Runner in the biome’s colors (42-phase-12e.md, section 17)', () => {
  it('green for the Meadow, blue for the Boreal Forest, white for the Alpine', () => {
    expect(RUNNER_COLORS.meadow.screen).toBe('#C3D49A');
    expect(RUNNER_COLORS.borealForest).toMatchObject({ screen: '#B9D0E0', mid: '#2F4C63' });
    expect(RUNNER_COLORS.alpine).toMatchObject({ screen: '#F3F6FA', ink: '#1C2735' });
  });
});
