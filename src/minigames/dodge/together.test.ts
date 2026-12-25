/** Dodge with a player on each device (88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { newDodge, result, step, type AnimalId, type DodgeOptions, type Tier } from './logic';
import { aimAt, parseDodgePlace, placeOf, playTogether, withOthers } from './together';
import type { DodgeState } from './types';
import type { Point } from './shapes';
import { SLOW_TESTS } from '../../test/slow';

const DT = 1 / 120;
const SEED = 4242;

const device = (
  me: number,
  hikers: string[],
  options: Partial<DodgeOptions> = {},
  seats: readonly number[] = [0, 1],
  seed = SEED,
): DodgeState =>
  playTogether(newDodge({ animal: 'bees', tier: 3, ...options }, hikers, seed), {
    seed,
    me,
    seats,
  });

/** Where each device's player steers: one stays put, the other runs around. */
const still = (): Point => ({ x: 0, y: 0 });
const circles = (t: number): Point => ({ x: Math.cos(t * 1.7), y: Math.sin(t * 2.3) });

/** Two devices, each told where the other's sprite is a few times a second. */
function play(
  a0: DodgeState,
  b0: DodgeState,
  steps: number,
  each?: (a: DodgeState, b: DodgeState) => void,
): [DodgeState, DodgeState] {
  let a = a0;
  let b = b0;
  for (let i = 0; i < steps && !(a.over && b.over); i++) {
    if (i % 8 === 0) {
      a = withOthers(a, [{ seat: 1, pos: b.pos, out: !!b.together?.out }]);
      b = withOthers(b, [{ seat: 0, pos: a.pos, out: !!a.together?.out }]);
    }
    a = step(a, DT, still());
    b = step(b, DT, circles(i * DT));
    each?.(a, b);
  }
  return [a, b];
}

const ANIMALS: readonly AnimalId[] = SLOW_TESTS
  ? [
      'bees',
      'bear',
      'swordBear',
      'gunBear',
      'bobcat',
      'squirrels',
      'ants',
      'eagle',
      'snowLeopard',
      'snowgirl',
      'stampede',
      'monster',
    ]
  : ['gunBear', 'swordBear', 'snowgirl', 'stampede', 'monster'];

describe('the same world on every device', () => {
  it.each(ANIMALS)(
    '%s: the same attacks at the same moments, whatever each player does',
    (animal) => {
      for (const tier of (SLOW_TESTS ? [1, 2, 3, 4, 5] : [3, 5]) as Tier[]) {
        const options = { animal, tier, lives: 99 };
        const [a, b] = play(
          device(0, ['ash', 'birch'], options),
          device(1, ['cedar'], options),
          120 * 60,
          (x, y) => {
            if (x.box.w !== y.box.w || x.box.cx !== y.box.cx) throw new Error('another box');
            if (x.showing.join() !== y.showing.join()) throw new Error('another attacker');
          },
        );
        expect(a.over && b.over).toBe(true);
        expect(a.starts.length).toBeGreaterThan(1);
        expect(a.starts).toEqual(b.starts);
        expect(a.time).toBe(b.time);
      }
    },
  );

  it('an attack’s parts are the same: only where it aims comes from the players', () => {
    // Claws and the like start from the seed alone.
    const options = {
      animal: 'bear' as const,
      tier: 3 as Tier,
      attack: 'claws' as const,
      lives: 99,
    };
    play(device(0, ['ash'], options), device(1, ['cedar'], options), 120 * 12, (a, b) => {
      expect(a.parts.map((p) => [p.kind, p.round, p.activeAt])).toEqual(
        b.parts.map((p) => [p.kind, p.round, p.activeAt]),
      );
    });
  });

  it('the sand, the wind and the sun spots are the same, and a spot taken is only gone here', () => {
    const options = {
      floor: 'sand' as const,
      weather: 'heatwave' as const,
      lives: 99,
      lengthSec: 40,
    };
    let taken = 0;
    const [a, b] = play(
      device(0, ['ash'], options),
      device(1, ['cedar'], options),
      9999,
      (x, y) => {
        const all = x.together!.world.sun!.spots.map((sp) => sp.id);
        expect(y.together!.world.sun!.spots.map((sp) => sp.id)).toEqual(all);
        for (const s of [x, y]) {
          const mine = new Set(s.together!.sunTaken);
          expect(s.sun!.spots.map((sp) => sp.id)).toEqual(all.filter((id) => !mine.has(id)));
        }
        taken = y.together!.sunTaken.length;
      },
    );
    expect(a.sand).toEqual(b.sand);
    expect(b.sun!.taken).toBe(taken);
    const windy = { weather: 'wind' as const, lives: 99, lengthSec: 20 };
    play(device(0, ['ash'], windy), device(1, ['cedar'], windy), 9999, (x, y) =>
      expect(x.wind).toEqual(y.wind),
    );
  });

  it('a device that came late catches up to the same world', () => {
    const options = { animal: 'gunBear' as const, tier: 4 as Tier, lives: 99 };
    const [a] = play(device(0, ['ash'], options), device(1, ['cedar'], options), 120 * 15);
    let late = device(1, ['cedar'], options);
    for (let i = 0; i < 120 * 15; i++) late = step(late, DT, { x: 0, y: 0 });
    expect(late.starts).toEqual(a.starts);
    expect(late.time).toBe(a.time);
  });
});

describe('who an attack is after', () => {
  it('is one player from the seed, the same on every device, and everyone gets some', () => {
    const at = { 0: { x: 1, y: 1 }, 1: { x: 2, y: 2 }, 2: { x: 3, y: 3 } };
    const seats = [0, 1, 2];
    const views = seats.map((me) => {
      const s = device(me, ['ash'], {}, seats);
      return withOthers(
        { ...s, pos: at[me as 0] },
        seats.filter((x) => x !== me).map((seat) => ({ seat, pos: at[seat as 0], out: false })),
      );
    });
    const after = Array.from({ length: 60 }, (_, no) => views.map((s) => aimAt(s, no).x));
    for (const xs of after) expect(new Set(xs).size).toBe(1);
    expect(new Set(after.map((xs) => xs[0])).size).toBe(3);
  });

  it('skips a player who’s out', () => {
    const s = device(0, ['ash'], {}, [0, 1]);
    const alone = withOthers(s, [{ seat: 1, pos: { x: 9, y: 9 }, out: true }]);
    for (let no = 0; no < 20; no++) expect(aimAt(alone, no)).toEqual(alone.pos);
    const out = withOthers({ ...s, together: { ...s.together!, out: true } }, [
      { seat: 1, pos: { x: 9, y: 9 }, out: false },
    ]);
    for (let no = 0; no < 20; no++) expect(aimAt(out, no)).toEqual({ x: 9, y: 9 });
  });
});

describe('hearts are each player’s own', () => {
  const hard = { animal: 'gunBear' as const, tier: 5 as Tier, lives: 1 };

  it('a player who’s out watches until the clock runs out', () => {
    let s = device(0, ['ash'], hard);
    while (!s.together!.out && !s.over) s = step(s, DT, { x: 0, y: 0 });
    expect(s.together!.out).toBe(true);
    expect(s.over).toBe(false);
    const downAt = s.time;
    while (!s.over) s = step(s, DT, { x: 1, y: 0 });
    expect(s.time).toBeGreaterThan(downAt + 1);
    expect(s.time).toBeGreaterThanOrEqual(s.lengthSec);
    expect(result(s).hit.map((h) => h.hikerId)).toEqual(['ash']);
    expect(result(s).safe).toEqual([]);
  });

  it('it ends at once when everyone’s out', () => {
    let s = withOthers(device(0, ['ash'], hard), [{ seat: 1, pos: { x: 0, y: 0 }, out: true }]);
    while (!s.over) s = step(s, DT, { x: 0, y: 0 });
    expect(s.time).toBeLessThan(s.lengthSec);
  });

  it('only this device’s hikers are in its result', () => {
    const [a, b] = play(
      device(0, ['ash', 'birch'], { lives: 99 }),
      device(1, ['cedar'], { lives: 99 }),
      9999,
    );
    expect(result(a).safe).toEqual(['ash', 'birch']);
    expect(result(b).safe).toEqual(['cedar']);
  });
});

describe('a place, as it’s sent', () => {
  it('comes back the same, and anything else is dropped', () => {
    const s = step(device(0, ['ash']), DT, { x: 1, y: 0 });
    const place = placeOf(s, 7);
    expect(place).toMatchObject({ h: 'ash', moving: true, seq: 7 });
    expect(parseDodgePlace(JSON.parse(JSON.stringify(place)))).toEqual(place);
    for (const bad of [
      null,
      3,
      {},
      { ...place, x: 'no' },
      { ...place, y: NaN },
      { ...place, h: 1 },
    ]) {
      expect(parseDodgePlace(bad)).toBeNull();
    }
  });
});
