/**
 * Dodge's weather (53-dec-7-fixes-games-and-dodge-weather.md, section 9):
 * rain's slippery floor, the wind's gusts, snow's ice and snow patches in
 * clumps, the heat wave's tiredness and its sun spots, and how weather sits
 * on the biome's floors (9.6). Pure and seeded from the weather's own
 * stream.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng, shuffle } from '../../engine/rng';
import { dodgeBot } from './bot';
import type { Box } from './geometry';
import {
  effectiveBox,
  groundFor,
  newDodge,
  onIce,
  onSand,
  onSnow,
  step,
  type DodgeOptions,
  type DodgeState,
} from './logic';
import { besideCells, fillsLine, SAND_GRID, sandCellRect, startCells } from './sand';
import type { SunState, Tier } from './types';
import {
  boosted,
  DODGE_WEATHERS,
  isDodgeWeather,
  spotAt,
  spotShow,
  sunAt,
  takeSun,
  windAt,
  windPush,
  windVector,
} from './weather';

const D = BALANCE.minigames.dodge;
const W = D.weather;
const ONE = ['finn'];
const DT = 1 / 60;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 30 }, (_, i) => i * 7919 + 11);
const RIGHT = { x: 1, y: 0 };
const STILL = { x: 0, y: 0 };
/** No attacks: only the floor and the weather. */
const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const game = (extra: Partial<DodgeOptions>, seed = 5, tier: Tier = 2): DodgeState =>
  calm(newDodge({ animal: 'bees', tier, lengthSec: 99, ...extra }, ONE, seed));
const speed = (s: DodgeState) => Math.hypot(s.vel.x, s.vel.y);
function run(s0: DodgeState, sec: number, input = STILL): DodgeState {
  let s = s0;
  const end = s.time + sec - 1e-9;
  while (s.time < end && !s.over) s = step(s, DT, input);
  return s;
}
/** A box big enough to slide in without reaching a wall. */
const BIG: Box = { cx: 160, cy: 120, w: 300, h: 220 };
const roomy = (s: DodgeState, pos = { x: 30, y: 120 }): DodgeState => ({
  ...s,
  box: BIG,
  boxMove: { from: BIG, to: BIG, at: 0, sec: 0 },
  pos,
});
const middleOf = (s: DodgeState, cell: number) => {
  const r = sandCellRect(effectiveBox(s), cell);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
};
const LINE = Array.from({ length: SAND_GRID }, (_, i) => i);
const fullLines = (set: ReadonlySet<number>): number[] =>
  LINE.filter(
    (k) =>
      LINE.every((c) => set.has(k * SAND_GRID + c)) ||
      LINE.every((r) => set.has(r * SAND_GRID + k)),
  );
const sharedSides = (set: ReadonlySet<number>): number =>
  [...set].reduce((n, c) => n + besideCells(c).filter((b) => b > c && set.has(b)).length, 0);

/** How far the sprite coasts after reaching full speed rightward and letting go. */
function coast(s0: DodgeState): number {
  const going = run(roomy(s0), 0.5, RIGHT);
  expect(speed(going)).toBeCloseTo(D.moveSpeed);
  const x0 = going.pos.x;
  return run(going, 4).pos.x - x0;
}

describe('53 section 9: the weathers', () => {
  it('clear, rain, wind, snow and heat wave, as the game’s weather ids', () => {
    expect(DODGE_WEATHERS).toEqual(['clear', 'rain', 'wind', 'snow', 'heatwave']);
    expect(isDodgeWeather('heatwave')).toBe(true);
    expect(isDodgeWeather('fog')).toBe(false);
  });

  it('clear changes nothing: the same game as no weather at all', () => {
    for (const floor of ['normal', 'sand', 'hot', 'ice'] as const) {
      expect(game({ floor, weather: 'clear' })).toEqual(game({ floor }));
    }
    expect(game({ weather: 'clear' }).weather).toBeUndefined();
  });

  it('its own randomness: with the sprite still, the attacks are the same in any weather', () => {
    const attacks = (weather?: DodgeOptions['weather']) =>
      run(newDodge({ animal: 'bees', tier: 3, weather }, ONE, 21), 12).starts.map((s) => s.attack);
    const clear = attacks();
    expect(clear.length).toBeGreaterThan(3);
    for (const w of ['rain', 'snow', 'heatwave'] as const) expect(attacks(w), w).toEqual(clear);
  });

  it('seeded: the same seed and the same moves give the same weather', () => {
    for (const weather of ['rain', 'wind', 'snow', 'heatwave'] as const) {
      const a = run(game({ weather }, 9), 9, { x: 0.6, y: -0.8 });
      const b = run(game({ weather }, 9), 9, { x: 0.6, y: -0.8 });
      expect(a, weather).toEqual(b);
    }
  });
});

describe('53 section 9.1: rain', () => {
  it('ice physics, keeping [40] % of ice’s slide', () => {
    expect(W.rain.slide).toBe(0.4);
    const ice = coast(game({ floor: 'ice' }));
    const rain = coast(game({ weather: 'rain' }));
    expect(ice).toBeGreaterThan(20);
    expect(rain / ice).toBeCloseTo(W.rain.slide, 1);
    // It slows 1 ÷ 0.4 as fast once let go…
    const going = run(roomy(game({ weather: 'rain' })), 0.5, RIGHT);
    const next = step(going, DT, STILL);
    expect(Math.log(speed(next) / speed(going)) / -DT).toBeCloseTo(D.ice.friction / W.rain.slide);
    // …and speeds up that much faster: not at once, but sooner than on ice.
    const first = step(roomy(game({ weather: 'rain' })), DT, RIGHT);
    expect(speed(first)).toBeCloseTo((D.ice.accel / W.rain.slide) * DT);
    expect(speed(first)).toBeLessThan(D.moveSpeed);
    // The top speed is the same.
    expect(speed(run(roomy(game({ weather: 'rain' })), 0.5, RIGHT))).toBeCloseTo(D.moveSpeed);
  });

  it('GRIP still helps in the rain', () => {
    const rain = coast(game({ weather: 'rain' }));
    const grip = coast(
      calm(newDodge({ animal: 'bees', tier: 2, weather: 'rain', grip: true }, ONE, 5)),
    );
    expect(grip / rain).toBeCloseTo(1 / D.ice.grip, 1);
  });

  it('slide marks: it counts as sliding (for the look), but not as ice', () => {
    const s = run(roomy(game({ weather: 'rain' })), 0.3, RIGHT);
    expect(onIce(s)).toBe(false);
    expect(s.weather).toBe('rain');
  });
});

describe('53 section 9.2: wind', () => {
  /** The wind's phases as they change: [phase, when, direction]. */
  function phases(s0: DodgeState, sec: number): [string, number, number][] {
    let s = s0;
    const out: [string, number, number][] = [[s.wind!.phase, 0, s.wind!.dir]];
    while (s.time < sec && !s.over) {
      s = step(s, DT, STILL);
      const w = s.wind!;
      if (w.phase !== out.at(-1)![0]) out.push([w.phase, s.time, w.dir]);
    }
    return out;
  }

  it('the cycle: [1.5] s of calm (the new arrow blinks its last [0.5] s), a gust [3–5] s; and around again', () => {
    expect(W.wind.calmSec).toBe(1.5);
    expect(W.wind.warnSec).toBe(0.5);
    expect(W.wind.gustSec).toEqual([3, 5]);
    for (const seed of SEEDS.slice(0, 8)) {
      const list = phases(game({ weather: 'wind' }, seed), 40);
      // A game starts calm.
      expect(list[0]![0]).toBe('calm');
      expect(list.map((p) => p[0]).slice(0, 7)).toEqual([
        'calm',
        'warn',
        'gust',
        'calm',
        'warn',
        'gust',
        'calm',
      ]);
      for (let i = 1; i < list.length; i++) {
        const [phase, at] = list[i]!;
        const lasted = at - list[i - 1]![1];
        const was = list[i - 1]![0];
        const lull = W.wind.calmSec - W.wind.warnSec;
        if (i === 1) expect(at).toBeCloseTo(lull, 1);
        else if (was === 'calm') expect(lasted).toBeCloseTo(lull, 1);
        else if (was === 'warn') expect(lasted).toBeCloseTo(W.wind.warnSec, 1);
        else {
          expect(lasted).toBeGreaterThanOrEqual(W.wind.gustSec[0] - DT);
          expect(lasted).toBeLessThanOrEqual(W.wind.gustSec[1] + DT);
        }
        // From one gust's end to the next gust: [1.5] s in all.
        if (phase === 'gust' && i > 3) expect(at - list[i - 2]![1]).toBeCloseTo(W.wind.calmSec, 1);
        // The arrow shows the new way when it starts blinking, and a gust never repeats the last way.
        if (phase === 'warn' && i > 2) expect(list[i]![2]).not.toBe(list[i - 1]![2]);
        if (phase !== 'warn') expect(list[i]![2]).toBe(list[i - 1]![2]);
      }
    }
  });

  it('from any of 8 directions', () => {
    const dirs = new Set<number>();
    for (const seed of SEEDS) {
      for (const p of phases(game({ weather: 'wind' }, seed), 30))
        if (p[0] === 'gust') dirs.add(p[2]);
    }
    expect([...dirs].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(windVector(0)).toEqual({ x: 1, y: 0 });
    expect(windVector(2)).toEqual({ x: 0, y: 1 });
    expect(windVector(6)).toEqual({ x: 0, y: -1 });
    expect(Math.hypot(windVector(3).x, windVector(3).y)).toBeCloseTo(1);
  });

  it('a gust pushes the sprite [24] units/s at Tier I, rising to [36] at Tier V; calm doesn’t', () => {
    expect(TIERS.map((t) => W.wind.push[t])).toEqual([24, 27, 30, 33, 36]);
    for (const tier of TIERS) {
      const s0 = game({ weather: 'wind' }, 3, tier);
      // Calm: nothing moves it.
      expect(windPush(s0)).toEqual({ x: 0, y: 0 });
      expect(step(s0, DT, STILL).pos).toEqual(s0.pos);
      // In a gust, standing still, it drifts at the push.
      const gust = { ...s0, wind: { phase: 'gust' as const, dir: 4, until: 99 } };
      const moved = step(gust, DT, STILL);
      expect((gust.pos.x - moved.pos.x) / DT).toBeCloseTo(W.wind.push[tier]);
      expect(moved.pos.y).toBeCloseTo(gust.pos.y);
      // The arrow blinking isn't a push yet.
      expect(windPush({ ...gust, wind: { ...gust.wind, phase: 'warn' } })).toEqual({ x: 0, y: 0 });
    }
  });

  it('it adds to the sprite’s own moving, on any floor', () => {
    const gust = (s: DodgeState): DodgeState => ({
      ...s,
      wind: { phase: 'gust', dir: 0, until: 99 },
    });
    const plain = step(gust(game({ weather: 'wind' })), DT, RIGHT);
    expect(plain.pos.x - 160).toBeCloseTo((D.moveSpeed + W.wind.push[2]) * DT);
    const sandy = game({ weather: 'wind', floor: 'sand' });
    expect(sandy.sand?.length).toBeGreaterThan(0);
    expect(sandy.wind).toBeDefined();
  });

  it('a gust is at most [0.6] of the sprite’s top speed: on sand at Tier V it still walks upwind', () => {
    expect(W.wind.pushMost).toBe(0.6);
    // Tier V's 36 against sand's 80 × 0.45 = 36 would stand it still.
    const s0 = game({ weather: 'wind', floor: 'sand' }, 3, 5);
    const sandCell = s0.sand![0]!;
    const at = middleOf(s0, sandCell);
    const s = { ...s0, pos: at, wind: { phase: 'gust' as const, dir: 0, until: 99 } };
    expect(onSand(s)).toBe(true);
    const moved = step(s, DT, { x: -1, y: 0 });
    const top = D.moveSpeed * D.sand.speed;
    expect((s.pos.x - moved.pos.x) / DT).toBeCloseTo(top * (1 - W.wind.pushMost));
    expect(windPush(s, top).x).toBeCloseTo(top * W.wind.pushMost);
    // Off the sand the push is the tier's own.
    expect(windPush(s).x).toBe(W.wind.push[5]);
  });

  it('windAt: exact times however big the steps', () => {
    const rng = seedRng(1);
    const w = windAt({ phase: 'calm', dir: 2, until: 1.5 }, 2.2, rng);
    expect(w.phase).toBe('gust');
    expect(w.dir).not.toBe(2);
    expect(w.until).toBeGreaterThanOrEqual(2 + W.wind.gustSec[0]);
    expect(w.until).toBeLessThanOrEqual(2 + W.wind.gustSec[1]);
  });

  it('the demo bot leans into it', () => {
    const s0 = game({ weather: 'wind' });
    const s = { ...s0, wind: { phase: 'gust' as const, dir: 1, until: 99 } };
    const push = windPush(s);
    const mem: Record<string, unknown> = { at: Infinity, target: { ...s.pos } };
    const input = dodgeBot(s, mem, seedRng(2), s.time)!;
    expect(input.x * push.x + input.y * push.y).toBeLessThan(0);
    expect(Math.hypot(input.x, input.y)).toBeCloseTo(
      (W.wind.push[2] * W.wind.botLean) / D.moveSpeed,
    );
    // Standing against it, the sprite stays put.
    expect(step(s, DT, input).pos.x).toBeCloseTo(s.pos.x);
    // With no wind, standing still is standing still.
    expect(dodgeBot(s0, { at: Infinity, target: { ...s0.pos } }, seedRng(2), 0)).toEqual(STILL);
  });
});

describe('53 section 9.3: snow', () => {
  it('ice [3, 3, 4, 5, 6] and snow [4, 5, 6, 7, 8] cells by tier, apart, never the start', () => {
    expect(TIERS.map((t) => W.snow.ice[t])).toEqual([3, 3, 4, 5, 6]);
    expect(TIERS.map((t) => W.snow.snow[t])).toEqual([4, 5, 6, 7, 8]);
    const start = startCells();
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const s = game({ weather: 'snow' }, seed, tier);
        const ice = new Set(s.iceCells);
        const snow = new Set(s.snowCells);
        expect(ice.size, `${tier}/${seed}`).toBe(W.snow.ice[tier]);
        expect(snow.size).toBe(W.snow.snow[tier]);
        for (const c of ice) expect(snow.has(c)).toBe(false);
        for (const c of start) expect(ice.has(c) || snow.has(c)).toBe(false);
        // No whole row or column: of ice, of snow, or of both together.
        expect(fullLines(ice)).toEqual([]);
        expect(fullLines(snow)).toEqual([]);
        expect(fullLines(new Set([...ice, ...snow]))).toEqual([]);
        expect(onSnow(s) || onIce(s)).toBe(false);
      }
    }
    expect(fillsLine(new Set([0, 1, 2, 3, 4]), 5)).toBe(true);
  });

  it('in clumps, like the sand', () => {
    const scattered = (seed: number, want: number) => {
      const set = new Set<number>();
      const all = Array.from({ length: SAND_GRID * SAND_GRID }, (_, i) => i);
      for (const c of shuffle(seedRng(seed), all)) {
        if (set.size >= want) break;
        if (!startCells().has(c) && !fillsLine(set, c)) set.add(c);
      }
      return set;
    };
    for (const tier of TIERS) {
      let clumped = 0;
      let random = 0;
      for (const seed of SEEDS) {
        const s = game({ weather: 'snow' }, seed, tier);
        clumped += sharedSides(new Set(s.snowCells)) + sharedSides(new Set(s.iceCells));
        random +=
          sharedSides(scattered(seed, W.snow.snow[tier])) +
          sharedSides(scattered(seed + 1, W.snow.ice[tier]));
      }
      expect(clumped, `tier ${tier}`).toBeGreaterThan(random * 1.4);
    }
  });

  it('snow slows the sprite ×[0.55]; ice patches slide like ice', () => {
    expect(W.snow.speed).toBe(0.55);
    const s0 = game({ weather: 'snow' }, 4);
    const onSnowCell = { ...s0, pos: middleOf(s0, s0.snowCells![0]!) };
    expect(onSnow(onSnowCell)).toBe(true);
    expect(speed(step(onSnowCell, DT, RIGHT))).toBeCloseTo(D.moveSpeed * W.snow.speed);
    const onIceCell = { ...s0, pos: middleOf(s0, s0.iceCells![0]!) };
    expect(onIce(onIceCell)).toBe(true);
    expect(speed(step(onIceCell, DT, RIGHT))).toBeCloseTo(D.ice.accel * DT);
    // Plain floor between them: as normal.
    const plain = { ...s0, pos: middleOf(s0, [...startCells()][0]!) };
    expect(speed(step(plain, DT, RIGHT))).toBeCloseTo(D.moveSpeed);
  });
});

describe('53 section 9.4: heat wave', () => {
  it('tired: the sprite moves at ×[0.85]', () => {
    expect(W.heat.speed).toBe(0.85);
    expect(speed(step(game({ weather: 'heatwave' }), DT, RIGHT))).toBeCloseTo(
      D.moveSpeed * W.heat.speed,
    );
  });

  it('a sun spot every [4] s, each lasting [5] s, at most [2] at a time', () => {
    expect([W.heat.spotEverySec, W.heat.spotSec, W.heat.spotMost]).toEqual([4, 5, 2]);
    // The sprite stands still, in a corner, out of their way.
    let s = { ...game({ weather: 'heatwave' }), pos: { x: 103, y: 80 } };
    const born = new Map<number, number>();
    const gone = new Map<number, number>();
    let most = 0;
    while (s.time < 20) {
      const before = new Set(s.sun!.spots.map((sp) => sp.id));
      s = step(s, DT, STILL);
      const now = new Set(s.sun!.spots.map((sp) => sp.id));
      for (const id of now) if (!before.has(id)) born.set(id, s.time);
      for (const id of before) if (!now.has(id)) gone.set(id, s.time);
      most = Math.max(most, now.size);
    }
    expect(s.sun!.taken).toBe(0);
    expect([...born.values()].map((t) => Math.round(t * 10) / 10)).toEqual([4, 8, 12, 16, 20]);
    for (const [id, at] of gone) expect(at - born.get(id)!).toBeCloseTo(W.heat.spotSec, 1);
    expect(most).toBe(2);
    // With two out already, the next waits for its turn after.
    const box = effectiveBox(s);
    const full: SunState = {
      spots: [
        { id: 1, x: box.cx - 30, y: box.cy - 20, at: 0, until: 9 },
        { id: 2, x: box.cx + 30, y: box.cy + 20, at: 0, until: 9 },
      ],
      nextAt: 4,
      boostUntil: 0,
      taken: 0,
      nextId: 3,
    };
    const later = sunAt(full, 4.01, box, { x: 160, y: 137 }, seedRng(1));
    expect(later.spots).toHaveLength(2);
    expect(later.nextAt).toBe(8);
  });

  it('inside the box, clear of the sprite and of each other; they never move', () => {
    for (const seed of SEEDS) {
      let s = game({ weather: 'heatwave' }, seed, 3);
      s = run(s, 8.05);
      const box = effectiveBox(s);
      const spots = s.sun!.spots;
      expect(spots.length).toBeGreaterThan(0);
      for (const sp of spots) {
        const c = spotAt(sp);
        expect(c.x - W.heat.spotR).toBeGreaterThanOrEqual(box.cx - box.w / 2 - 1e-9);
        expect(c.x + W.heat.spotR).toBeLessThanOrEqual(box.cx + box.w / 2 + 1e-9);
        expect(c.y - W.heat.spotR).toBeGreaterThanOrEqual(box.cy - box.h / 2 - 1e-9);
        expect(c.y + W.heat.spotR).toBeLessThanOrEqual(box.cy + box.h / 2 + 1e-9);
      }
      if (spots.length === 2) {
        const [a, b] = spots.map(spotAt);
        expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThanOrEqual(2 * W.heat.spotR);
      }
      const after = step(s, DT, STILL);
      expect(after.sun!.spots.map((sp) => [sp.x, sp.y])).toEqual(spots.map((sp) => [sp.x, sp.y]));
    }
  });

  it('never in a hole or the Ant Hill', () => {
    const box = effectiveBox(game({ weather: 'heatwave' }));
    // A hole over most of the box's left half, the Ant Hill on the right.
    const blocks = [
      { x: box.cx - box.w / 4, y: box.cy, r: 40 },
      { x: box.cx + box.w / 4, y: box.cy, r: 30 },
    ];
    for (const seed of SEEDS) {
      const sun: SunState = { spots: [], nextAt: 4, boostUntil: 0, taken: 0, nextId: 1 };
      const out = sunAt(sun, 4, box, { x: box.cx, y: box.cy - 60 }, seedRng(seed), blocks);
      for (const sp of out.spots)
        for (const b of blocks)
          expect(Math.hypot(sp.x - b.x, sp.y - b.y)).toBeGreaterThanOrEqual(b.r + W.heat.spotR);
    }
  });

  it('when the box squeezes past a spot, it stays put and fades out', () => {
    const box = effectiveBox(game({ weather: 'heatwave' }));
    const e = { left: box.cx - box.w / 2, top: box.cy - box.h / 2 };
    const spot = { id: 1, x: e.left + 20, y: e.top + 20, at: 0, until: 5 };
    const sun: SunState = { spots: [spot], nextAt: 99, boostUntil: 0, taken: 0, nextId: 2 };
    const small: Box = { ...box, w: box.w / 2, h: box.h / 2 };
    const later = sunAt(sun, 2, small, { x: box.cx, y: box.cy }, seedRng(1));
    const kept = later.spots[0]!;
    expect([kept.x, kept.y]).toEqual([spot.x, spot.y]);
    expect(kept.until).toBeCloseTo(2 + W.heat.spotFadeSec);
    expect(spotShow(kept, 2)).toBe(1);
    expect(spotShow(kept, 2 + W.heat.spotFadeSec)).toBe(0);
    // In the box as it was, it's untouched.
    expect(sunAt(sun, 2, box, { x: box.cx, y: box.cy }, seedRng(1))).toBe(sun);
  });

  it('they fade in and out rather than popping', () => {
    const spot = { at: 4, until: 9 };
    expect(spotShow(spot, 4)).toBe(0);
    expect(spotShow(spot, 4 + W.heat.spotFadeSec / 2)).toBeCloseTo(0.5);
    expect(spotShow(spot, 6)).toBe(1);
    expect(spotShow(spot, 9 - W.heat.spotFadeSec / 2)).toBeCloseTo(0.5);
    expect(spotShow(spot, 9)).toBe(0);
  });

  it('touching one: ×[1.4] for [3] s, and it goes', () => {
    expect([W.heat.boost, W.heat.boostSec]).toEqual([1.4, 3]);
    let s = run(game({ weather: 'heatwave' }), 4.05);
    const spot = s.sun!.spots[0]!;
    const c = spotAt(spot);
    // Step onto it.
    s = step({ ...s, pos: { x: c.x - W.heat.spotR - 0.5, y: c.y } }, DT, RIGHT);
    expect(s.sun!.taken).toBe(1);
    expect(s.sun!.spots.map((sp) => sp.id)).not.toContain(spot.id);
    expect(s.sun!.last).toMatchObject({ x: c.x, y: c.y });
    expect(boosted(s)).toBe(true);
    const fast = step(s, DT, { x: 0, y: 1 });
    expect(speed(fast)).toBeCloseTo(D.moveSpeed * W.heat.speed * W.heat.boost);
    // After 3 s, tired again.
    const later = run(s, W.heat.boostSec + 0.05, { x: 0, y: 0 });
    expect(boosted(later)).toBe(false);
    expect(speed(step(later, DT, { x: 0, y: 1 }))).toBeCloseTo(D.moveSpeed * W.heat.speed);
  });
});

describe('54 section 8: smaller, fainter sun spots', () => {
  it('[16] across, at [45] % with the glow at [30] %', () => {
    expect(2 * W.heat.spotR).toBe(16);
    expect([W.heat.spotOpacity, W.heat.glowOpacity]).toEqual([0.45, 0.3]);
  });

  it('the touch area is the new size', () => {
    const sun: SunState = {
      spots: [{ id: 1, x: 100, y: 80, at: 0, until: 5 }],
      nextAt: 4,
      boostUntil: 0,
      taken: 0,
      nextId: 2,
    };
    const at = (d: number) => takeSun(sun, 1, { x: 100 + d, y: 80 });
    expect(at(W.heat.spotR - 0.1).taken).toBe(1);
    expect(at(W.heat.spotR + 0.5)).toBe(sun);
    // Inside the old spot (about 29 across), but outside the new one.
    expect(at(12)).toBe(sun);
  });
});

describe('53 section 9.6: weather on the biome’s floors', () => {
  it('snow’s patches replace the sand', () => {
    const g = groundFor('bees', 'sand', 'snow');
    expect(g).toEqual({ ice: false, hot: false, sand: false, weather: 'snow' });
    const s = game({ floor: 'sand', weather: 'snow' });
    expect(s.sand).toBeUndefined();
    expect(s.snowCells?.length).toBe(W.snow.snow[2]);
    expect(s.iceCells?.length).toBe(W.snow.ice[2]);
  });

  it('rain on sand: the sand stays slow and isn’t slick; the rest of the floor is', () => {
    expect(groundFor('bees', 'sand', 'rain')).toEqual({
      ice: false,
      hot: false,
      sand: true,
      weather: 'rain',
    });
    const s0 = game({ floor: 'sand', weather: 'rain' });
    const onIt = { ...s0, pos: middleOf(s0, s0.sand![0]!) };
    expect(onSand(onIt)).toBe(true);
    // At sand's speed at once, and it stops at once.
    const going = step(onIt, DT, RIGHT);
    expect(speed(going)).toBeCloseTo(D.moveSpeed * D.sand.speed);
    expect(speed(step(going, DT, STILL))).toBe(0);
    // Off the sand: it builds up and slides.
    const off = { ...s0, pos: middleOf(s0, [...startCells()][0]!) };
    expect(speed(step(off, DT, RIGHT))).toBeLessThan(D.moveSpeed * D.sand.speed);
  });

  it('a heat wave on the hot floor: both apply', () => {
    expect(groundFor('bees', 'hot', 'heatwave')).toEqual({
      ice: false,
      hot: true,
      sand: false,
      weather: 'heatwave',
    });
    const s = step(game({ floor: 'hot', weather: 'heatwave' }), DT, RIGHT);
    expect(s.hot).toBe(true);
    expect(speed(s)).toBeCloseTo(D.moveSpeed * D.hot.speed * W.heat.speed);
    // It still never stops.
    expect(speed(run(s, 0.5))).toBeCloseTo(D.moveSpeed * D.hot.speed * W.heat.speed);
  });

  it('rain doesn’t make ice any slicker (the icy biomes and the snow animals)', () => {
    expect(groundFor('bees', 'ice', 'rain')).toEqual({ ice: true, hot: false, sand: false });
    expect(groundFor('snowgirl', undefined, 'rain').weather).toBeUndefined();
    const ice = game({ floor: 'ice' });
    const wet = game({ floor: 'ice', weather: 'rain' });
    expect(wet).toEqual(ice);
    expect(coast(wet)).toBeCloseTo(coast(ice));
  });

  it('Claude’s calls: rain on the hot floor changes nothing; snow on ice lays only snow, which grips', () => {
    expect(groundFor('bees', 'hot', 'rain').weather).toBeUndefined();
    expect(game({ floor: 'hot', weather: 'rain' })).toEqual(game({ floor: 'hot' }));
    const s0 = game({ floor: 'ice', weather: 'snow' }, 6);
    expect(s0.ice).toBe(true);
    expect(s0.iceCells).toBeUndefined();
    expect(s0.snowCells?.length).toBe(W.snow.snow[2]);
    // On a snow patch it doesn't slide: snow's speed at once.
    const onIt = { ...s0, pos: middleOf(s0, s0.snowCells![0]!) };
    expect(onIce(onIt)).toBe(false);
    expect(speed(step(onIt, DT, RIGHT))).toBeCloseTo(D.moveSpeed * W.snow.speed);
    // Off it, the ice slides as before.
    expect(onIce(s0)).toBe(true);
    // Wind and heat sit on any floor.
    for (const floor of ['normal', 'ice', 'hot', 'sand'] as const) {
      expect(groundFor('bees', floor, 'wind').weather).toBe('wind');
      expect(groundFor('bees', floor, 'heatwave').weather).toBe('heatwave');
    }
  });
});
