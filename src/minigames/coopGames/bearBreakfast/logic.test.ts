/** Bear Breakfast's kitchen (98-new-games.md, sections 7 and 12). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { TIERS, type Tier } from '../../types';
import { STEP, type Way } from '../walk';
import {
  becomes,
  CHOPS,
  COOKS,
  cratesFor,
  DISH_IDS,
  DISHES,
  dishesFor,
  FROM,
  isDish,
  type DishId,
  type Food,
} from './food';
import { allOf, kitchenFor, serveSpots, stationAt, stepsTo } from './kitchen';
import {
  BREAKFAST_RULES,
  canWork,
  dishFor,
  grabbed,
  isGrumpy,
  kitchenOf,
  newBreakfast,
  ordersFor,
  panLook,
  passed,
  waitingFor,
  whoWants,
  type BreakfastState,
  type Thing,
} from './logic';
import { doing, nextFor } from './words';

const BB = BALANCE.coopGames.bearBreakfast;
const { act, step, sec } = BREAKFAST_RULES;

const wait = (s: BreakfastState, seconds: number): BreakfastState => {
  for (let i = 0; i < Math.round(seconds / sec); i++) s = step(s, sec);
  return s;
};
/** This cook standing by a station, facing it. */
function by(s: BreakfastState, station: number, place = 0): BreakfastState {
  const k = kitchenOf(s);
  for (const t of k.stations[station]!.tiles)
    for (const face of [0, 1, 2, 3] as Way[]) {
      const [x, y] = [t.x - STEP[face]![0], t.y - STEP[face]![1]];
      if (!k.open[y * k.w + x]) continue;
      const cook = { ...s.cooks[place]!, x, y, fx: x, fy: y, t: 1, want: [], face };
      return { ...s, cooks: s.cooks.map((c, i) => (i === place ? cook : c)) };
    }
  throw new Error(`nowhere to stand by ${station}`);
}
const grab = (s: BreakfastState, station: number, place = 0) =>
  act(by(s, station, place), { k: 'grab' }, place);
/** USE held at a station until it's done. */
const work = (s: BreakfastState, station: number, seconds: number) =>
  act(
    wait(act(by(s, station), { k: 'use', on: true }, 0), seconds + 0.05),
    { k: 'use', on: false },
    0,
  );
const hold = (s: BreakfastState, has: Thing | null, place = 0): BreakfastState => ({
  ...s,
  cooks: s.cooks.map((c, i) => (i === place ? { ...c, has } : c)),
});
const plate = (...foods: Food[]): Thing => ({ k: 'plate', foods: foods as never });
const food = (f: Food): Thing => ({ k: 'food', food: f });
/** Only this bear, with all the time it wants. */
const asks = (s: BreakfastState, ...dishes: (DishId | null)[]): BreakfastState => ({
  ...s,
  nextAt: 999,
  tables: s.tables.map((_, i) => ({
    bear: dishes[i] ? { dish: dishes[i], left: 500 + i, of: 500, since: 0 } : null,
    free: 0,
    gone: null,
  })),
});
const one = (s: BreakfastState, kind: Parameters<typeof allOf>[1]) => allOf(kitchenOf(s), kind)[0]!;
const crate = (s: BreakfastState, f: string) =>
  kitchenOf(s).stations.findIndex((o) => o.holds === f);

describe('the kitchens', () => {
  it.each([2, 3, 4])('%i players can get to everything', (players) => {
    const k = kitchenFor(players);
    expect([k.w, k.h]).toEqual([20, 15]);
    for (const row of k.rows) expect(row).toHaveLength(20);
    expect(k.starts.length).toBeGreaterThanOrEqual(players);
    for (const p of k.starts)
      k.stations.forEach((s, i) => {
        // The counter's ends are over the brush walls: nobody stands there.
        if (s.kind === 'counter' && !serveSpots(k).includes(i)) return;
        expect(stepsTo(k, i)[p.y * k.w + p.x], `${s.kind} ${i}`).toBeGreaterThanOrEqual(0);
      });
    for (const kind of [
      'crate',
      'counter',
      'table',
      'stump',
      'pan',
      'wash',
      'rack',
      'bucket',
    ] as const)
      expect(allOf(k, kind).length, kind).toBeGreaterThan(0);
    expect(allOf(k, 'crate')).toHaveLength(6);
  });

  it('three or four players have another table, stump and fire', () => {
    const [two, more] = [kitchenFor(2), kitchenFor(4)];
    expect(kitchenFor(3)).toBe(more);
    for (const [k, seats, stumps, pans] of [
      [two, 3, 2, 1],
      [more, 4, 3, 2],
    ] as const) {
      expect(k.seats).toHaveLength(seats);
      expect(allOf(k, 'stump')).toHaveLength(stumps);
      expect(allOf(k, 'pan')).toHaveLength(pans);
    }
  });
});

describe('the food', () => {
  it('gets ready as the spec’s table says', () => {
    expect(CHOPS).toEqual({ fish: 'cutFish', berries: 'cutBerries' });
    expect(COOKS).toEqual({
      cutFish: 'cookedFish',
      egg: 'friedEgg',
      bread: 'toast',
      batter: 'pancakes',
    });
    for (const f of ['fish', 'berries', 'honey', 'bread', 'egg', 'batter'] as const)
      expect(FROM[becomes(f)!]).toBe(f);
    expect(becomes('burnt')).toBeNull();
  });

  it('dishes come in by tier, and only what they need is open', () => {
    expect(dishesFor(1)).toEqual(['berryBowl', 'grilledFish']);
    expect(dishesFor(2)).toHaveLength(5);
    expect(dishesFor(3)).toEqual(DISH_IDS);
    expect([...cratesFor(1)].sort()).toEqual(['berries', 'fish']);
    expect(cratesFor(2).has('batter')).toBe(false);
    expect(cratesFor(3).size).toBe(6);
    const s = newBreakfast(1, 2, 1);
    expect(grabbed(s, 0, crate(s, 'egg'))).toBeNull();
    expect(grabbed(s, 0, crate(s, 'fish'))).not.toBeNull();
  });

  it('every dish comes round before one is asked for twice', () => {
    for (const tier of TIERS) {
      const all = dishesFor(tier);
      for (const seed of [1, 2, 3]) {
        const asked = all.map((_, n) => dishFor(seed, tier, n));
        expect(new Set(asked).size).toBe(all.length);
      }
    }
  });
});

describe('making breakfast', () => {
  it.each(DISH_IDS)('%s can be made and served', (dish) => {
    let s = asks(newBreakfast(3, 2, 1), dish);
    const table = one(s, 'table');
    s = grab(grab(s, one(s, 'rack')), table);
    expect(s.on[table]).toEqual(plate());
    for (const f of DISHES[dish].foods) {
      const raw = FROM[f];
      s = grab(s, crate(s, raw));
      expect(s.cooks[0]!.has).toEqual(food(raw));
      if (CHOPS[raw]) {
        const stump = one(s, 'stump');
        s = work(grab(s, stump), stump, BB.chopSec);
        s = grab(s, stump);
        expect(s.cooks[0]!.has).toEqual(food(CHOPS[raw]));
      }
      const now = (s.cooks[0]!.has as { food: Food }).food;
      if (COOKS[now]) {
        const pan = one(s, 'pan');
        s = grab(s, pan);
        expect(panLook(s, pan)).toBe('cooking');
        // Not till it's done.
        expect(grabbed(by(s, pan), 0, pan)).toBeNull();
        s = wait(s, BB.cookSec + 0.05);
        expect(panLook(s, pan)).toBe('cooked');
        s = grab(s, pan);
      }
      s = grab(s, table);
      expect(s.cooks[0]!.has).toBeNull();
    }
    s = grab(s, table);
    expect(nextFor(s, 0)).toBe('serve');
    expect(doing(s, 0)).toBe('SERVING');
    s = grab(s, s.serve);
    expect(s.served).toBe(1);
    expect(s.tables[0]).toMatchObject({ bear: null, gone: { fed: true, dish } });
    expect(s.on[s.serve]).toBeNull();
  });

  it('a plate takes food from a station too, but nothing raw, twice or on a dirty one', () => {
    let s = asks(newBreakfast(3, 2, 1));
    const [pan, stump, table] = [one(s, 'pan'), one(s, 'stump'), one(s, 'table')];
    s = {
      ...s,
      on: s.on.map((o, i) => (i === pan ? food('toast') : i === stump ? food('fish') : o)),
    };
    s = hold(s, plate('friedEgg'));
    s = grab(s, pan);
    expect(s.cooks[0]!.has).toEqual(plate('friedEgg', 'toast'));
    expect(grabbed(s, 0, stump)).toBeNull();
    expect(grabbed(hold(s, plate('honey')), 0, crate(s, 'honey'))).toBeNull();
    expect(grabbed(hold(s, plate()), 0, crate(s, 'honey'))!.cooks[0]!.has).toEqual(plate('honey'));
    s = grab(hold(s, { k: 'plate', foods: [], dirty: true }), table);
    expect(grabbed(hold(s, food('toast')), 0, table)).toBeNull();
  });

  it('only a plate goes on the serving spot, and one nobody asked for waits there', () => {
    let s = asks(newBreakfast(2, 2, 1), 'friedEgg');
    expect(grabbed(hold(s, food('friedEgg')), 0, s.serve)).toBeNull();
    s = grab(hold(s, plate('cutBerries')), s.serve);
    expect(s.on[s.serve]).toEqual(plate('cutBerries'));
    expect(s.served).toBe(0);
    // Someone picks it up again; or a bear comes who wants just that.
    expect(grab(s, s.serve).cooks[0]!.has).toEqual(plate('cutBerries'));
    expect(step({ ...asks(s, 'friedEgg', 'berryBowl') }, sec).served).toBe(1);
  });

  it('of two that asked for it, the least patient eats', () => {
    const s = asks(newBreakfast(1, 2, 1), 'berryBowl', 'berryBowl', 'grilledFish');
    expect(whoWants(s, ['cutBerries'])).toBe(0);
    expect(whoWants(s, ['cutBerries', 'cookedFish'])).toBe(-1);
    expect(isDish(['cutBerries', 'cookedFish'], 'fishBerries')).toBe(true);
    expect(isDish(['cookedFish'], 'fishBerries')).toBe(false);
  });

  it('chopping stops when they let go, and picks up where it was', () => {
    let s = asks(newBreakfast(1, 2, 1));
    const stump = one(s, 'stump');
    s = grab(hold(s, food('berries')), stump);
    s = work(s, stump, BB.chopSec / 2);
    const half = s.work[stump]!;
    expect(half).toBeGreaterThan(0);
    s = wait(s, 1);
    expect(s.work[stump]).toBe(half);
    expect(canWork(s, stump)).toBe(true);
    s = work(s, stump, BB.chopSec / 2);
    expect(s.on[stump]).toEqual(food('cutBerries'));
    expect(canWork(s, stump)).toBe(false);
  });

  it('what they don’t want goes back in its crate, or in the bucket', () => {
    const s = newBreakfast(4, 2, 1);
    expect(grabbed(hold(s, food('fish')), 0, crate(s, 'fish'))!.cooks[0]!.has).toBeNull();
    expect(grabbed(hold(s, food('fish')), 0, crate(s, 'berries'))).toBeNull();
    const bucket = one(s, 'bucket');
    expect(grabbed(hold(s, food('burnt')), 0, bucket)!.cooks[0]!.has).toBeNull();
    expect(grabbed(hold(s, plate('toast')), 0, bucket)!.cooks[0]!.has).toEqual(plate());
    expect(grabbed(hold(s, plate()), 0, bucket)).toBeNull();
  });
});

describe('plates', () => {
  const eaten = (tier: Tier) => {
    const s = asks(newBreakfast(tier, 2, 1), 'berryBowl');
    const rack = s.rack - 1;
    return grab({ ...hold(s, plate('cutBerries')), rack }, s.serve);
  };
  it.each([1, 2] as const)('come back clean at Tier %i', (tier) => {
    let s = eaten(tier);
    expect(s.back).toHaveLength(1);
    s = wait(s, BB.plateSec - 0.5);
    expect(s.rack).toBe(BB.plates[2]! - 1);
    s = wait(s, 1);
    expect([s.rack, s.dirty]).toEqual([BB.plates[2], 0]);
  });
  it.each([3, 4, 5] as const)('come back dirty at Tier %i, to be washed', (tier) => {
    let s = wait(eaten(tier), BB.plateSec + 0.5);
    expect([s.rack, s.dirty, s.clean]).toEqual([BB.plates[2]! - 1, 1, 0]);
    const wash = one(s, 'wash');
    s = work(s, wash, BB.washSec);
    expect([s.dirty, s.clean]).toEqual([0, 1]);
    s = grab(s, wash);
    expect(s.cooks[0]!.has).toEqual(plate());
  });
  it('there are always as many', () => {
    let s = newBreakfast(3, 2, 4);
    const count = () =>
      s.rack +
      s.clean +
      s.dirty +
      s.back.length +
      [...s.on, ...s.cooks.map((c) => c.has)].filter((t) => t?.k === 'plate').length;
    s = grab(s, one(s, 'rack'));
    s = grab(s, one(s, 'table'));
    s = grab(s, one(s, 'rack'), 1);
    expect(count()).toBe(BB.plates[2]);
  });
});

describe('the pan', () => {
  it.each(TIERS)('Tier %i: left too long, food burns from Tier IV', (tier) => {
    let s = asks(newBreakfast(tier, 2, 1));
    const pan = one(s, 'pan');
    s = wait(grab(hold(s, food('cutFish')), pan), BB.cookSec + 0.1);
    expect(panLook(s, pan)).toBe('cooked');
    s = wait(s, BB.smokeSec);
    expect(panLook(s, pan)).toBe(tier >= 4 ? 'smoking' : 'cooked');
    s = wait(s, BB.burnSec - BB.smokeSec);
    expect(panLook(s, pan)).toBe(tier >= 4 ? 'burnt' : 'cooked');
    s = grab(s, pan);
    expect(s.cooks[0]!.has).toEqual(food(tier >= 4 ? 'burnt' : 'cookedFish'));
    expect(nextFor(s, 0)).toBe(tier >= 4 ? 'bucket' : 'table');
  });
});

describe('the bears', () => {
  it('one at a time at Tier I, and every few seconds after', () => {
    const waiting = (s: BreakfastState) => s.tables.filter((t) => t.bear).length;
    expect(waiting(wait(newBreakfast(1, 2, 1), 30))).toBe(1);
    let s = wait(newBreakfast(2, 2, 1), 0.1);
    expect(waiting(s)).toBe(1);
    s = wait(s, BB.bearSec);
    expect(waiting(s)).toBe(2);
    s = wait(s, BB.bearSec);
    expect(waiting(s)).toBe(3);
    expect(waitingFor(1, 2)).toBe(1);
    expect(waitingFor(1, 4)).toBe(1 + 2 * BB.moreWaiting);
  });

  it.each(TIERS)('Tier %i: they get grumpy, then leave, and that’s not a fail', (tier) => {
    const { patienceSec } = BB.tiers[tier];
    let s = wait(newBreakfast(tier, 2, 1), patienceSec * (1 - BB.grumpyAt) - 0.5);
    const at = s.tables.findIndex(
      (t) =>
        t.bear?.since ===
        s.tables.reduce((least, o) => (o.bear ? Math.min(least, o.bear.since) : least), 99),
    );
    expect(isGrumpy(s.tables[at]!.bear!)).toBe(false);
    s = wait(s, 1);
    expect(isGrumpy(s.tables[at]!.bear!)).toBe(true);
    s = wait(s, patienceSec * BB.grumpyAt);
    expect(s.tables[at]).toMatchObject({ bear: null, gone: { fed: false } });
    expect([s.huffed, s.end]).toEqual([1, null]);
    // The table's empty for a while.
    s = wait(s, BB.huffSec - 1);
    expect(s.tables[at]!.bear).toBeNull();
  });
});

describe('the serving spot', () => {
  it.each([1, 2, 3, 4] as const)('stays put at Tier %i', (tier) => {
    const s = newBreakfast(tier, 2, 1);
    expect(wait(s, 45).serve).toBe(s.serve);
  });
  it('moves at Tier V, to somewhere free that can be reached, a way off', () => {
    let s = asks(newBreakfast(5, 2, 1));
    const k = kitchenOf(s);
    for (let i = 0; i < 6; i++) {
      const was = s.serve;
      s = wait(s, BB.tiers[5].moveSec - 0.5);
      if (i === 0) expect(s.serve).toBe(was);
      s = wait(s, 0.6);
      expect(s.serve).not.toBe(was);
      expect(serveSpots(k)).toContain(s.serve);
      expect(s.on[s.serve]).toBeNull();
      const x = (n: number) => k.stations[n]!.tiles[0]!.x;
      expect(Math.abs(x(s.serve) - x(was))).toBeGreaterThanOrEqual(BB.moveLeast);
      s = { ...s, movedAt: s.time };
    }
  });
  it('a plate left behind stays on the counter', () => {
    let s = asks(newBreakfast(5, 2, 1));
    const was = s.serve;
    s = wait(grab(hold(s, plate('toast')), was), BB.tiers[5].moveSec + 0.5);
    expect(s.serve).not.toBe(was);
    expect(s.on[was]).toEqual(plate('toast'));
  });
});

describe('how it ends', () => {
  it('passes with the last order, and fails with the time', () => {
    let s = asks(newBreakfast(1, 2, 1), 'berryBowl');
    s = grab(hold({ ...s, served: s.goal - 1 }, plate('cutBerries')), s.serve);
    expect(passed(s)).toBe(true);
    s = wait(s, BB.doneSec + 0.1);
    expect(s.over).toBe(true);
    let lost = wait(newBreakfast(1, 2, 1, { sec: 3 }), 3.1);
    expect([passed(lost), lost.end?.won, lost.over]).toEqual([false, false, false]);
    lost = wait(lost, BB.answerSec);
    expect(lost.over).toBe(true);
  });
  it('Prepare’s cards give time and patience, and more players more orders', () => {
    const s = newBreakfast(3, 4, 1, { 'prep.extraSec': 40, 'prep.patience': 10 });
    expect([s.total, s.patienceSec]).toEqual([BB.tiers[3].sec + 40, BB.tiers[3].patienceSec + 10]);
    expect(s.goal).toBe(BB.tiers[3].orders + 2 * BB.moreOrders);
    expect(ordersFor(3, 2)).toBe(BB.tiers[3].orders);
  });
  it('is plain data', () => {
    const s = wait(newBreakfast(5, 4, 9), 12);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('the station they mean', () => {
  it('is what they face; beside open ground, one next to them that does something', () => {
    const s = asks(newBreakfast(1, 2, 1));
    const k = kitchenOf(s);
    const stump = one(s, 'stump');
    const at = by(hold(s, food('fish')), stump);
    const c = at.cooks[0]!;
    // Turned away from it, onto open ground: it still goes on the stump.
    const away = ([0, 1, 2, 3] as Way[]).find((w) => {
      const p = { x: c.x + STEP[w]![0], y: c.y + STEP[w]![1] };
      return stationAt(k, p) < 0 && k.open[p.y * k.w + p.x];
    })!;
    const turned = { ...at, cooks: at.cooks.map((o, i) => (i ? o : { ...o, face: away })) };
    expect(act(turned, { k: 'grab' }, 0).on[stump]).toEqual(food('fish'));
  });
  it('a press with nothing to be done says so', () => {
    const s = newBreakfast(1, 2, 1);
    expect(act(s, { k: 'grab' }, 1).cant?.place).toBe(1);
  });
});
