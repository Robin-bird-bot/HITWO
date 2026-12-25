/** Find the Object (and Fossil Dig) with everyone searching at once (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import { playShared, sharedTable, type SharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import {
  cardUp,
  FIND_OBJECT_RULES as RULES,
  itemAt,
  isDark,
  newFindObject,
  positionAt,
  result,
  ROUND_PAUSE_SEC,
  SNACK_SIZE,
  type FindObjectAct,
  type FindObjectState,
} from './logic';

const F = BALANCE.minigames.findObject;
const ORDER = ['ana', 'bo', 'cy'];
const SEATS = { ana: 0, bo: 1, cy: 2 };
const game = (tier: Tier = 1, seed = 8, skin?: 'fossils') =>
  newFindObject({ tier, mode: 'auto', seats: SEATS, ...(skin ? { skin } : {}) }, ORDER, seed);
const steps = (sec: number) => Math.ceil(sec / RULES.sec);
/** Where a player presses to pick this item: a spot of it nothing covers. */
function spotOf(s: FindObjectState, i: number): FindObjectAct | null {
  const at = positionAt(s, s.items[i]!, s.live!.t);
  for (let y = 0.5; y < SNACK_SIZE; y += 3)
    for (let x = 0.5; x < SNACK_SIZE; x += 3) {
      const p = { x: at.x + x, y: at.y + y };
      if (itemAt(s, p, s.live!.t, isDark(s.mode) ? p : undefined) === i) return p;
    }
  return null;
}
const some = (s: FindObjectState, target: boolean) =>
  s.items.findIndex((it, i) => it.target === target && !it.found && spotOf(s, i));
const start = (t: SharedTable<FindObjectState, FindObjectAct>) =>
  t.run(steps(F.introMs / 1000) + 1);

describe('Find the Object together', () => {
  it('shows the round’s card to everyone, and nothing can be found under it', () => {
    const t = sharedTable(game(), RULES, [0, 3]);
    expect(cardUp(t.sims[0]!.now())).toBe(true);
    const p = spotOf(t.sims[0]!.now(), some(t.sims[0]!.now(), true))!;
    t.act(1, p);
    start(t);
    for (const s of t.sims) {
      expect(cardUp(s.now())).toBe(false);
      expect(s.now().found.some(Boolean)).toBe(false);
      expect(s.now().timeLeft).toBeLessThanOrEqual(s.now().timeTotal);
    }
  });

  it('anyone can find, and it’s known who did', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    start(t);
    const i = some(t.sims[2]!.now(), true);
    t.act(2, spotOf(t.sims[2]!.now(), i)!);
    // On their own screen at once.
    expect(t.sims[2]!.now().items[i]!.found).toBe(true);
    t.run(16);
    for (const s of t.sims) {
      expect(s.now().live!.finds).toEqual([expect.objectContaining({ item: i, by: 2 })]);
      expect(s.now().found.filter(Boolean)).toHaveLength(1);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
  });

  it('someone looking on can’t press', () => {
    const t = sharedTable(game(), RULES, [0]);
    start(t);
    const s = t.sims[0]!.now();
    expect(RULES.act(s, spotOf(s, some(s, true))!, 3)).toBe(s);
  });

  it('two go for the same one: the first press gets it, and the other’s costs nothing', () => {
    // Put a wrong snack right under a target: that's what the second press would land on.
    const s0 = game();
    const i = s0.items.findIndex((x) => x.target);
    const w = s0.items.findIndex((x, k) => !x.target && k < i);
    const at = i > 0 && w >= 0 ? { i, w } : null;
    expect(at).not.toBeNull();
    const items = s0.items.map((x, k) =>
      k === w ? { ...x, x: s0.items[i]!.x, y: s0.items[i]!.y } : x,
    );
    const t = sharedTable({ ...s0, items }, RULES, [0, 9]);
    start(t);
    const p = spotOf(t.sims[0]!.now(), i)!;
    t.act(1, p);
    t.run(3);
    t.act(0, p);
    expect(t.sims[0]!.now().live!.finds[0]!.by).toBe(0);
    t.run(25);
    for (const s of t.sims) {
      expect(s.now().live!.finds.map((f) => f.by)).toEqual([1]);
      expect(s.now().live!.wrong).toBe(0);
    }
    // A press there a good while later is a wrong one.
    t.run(steps(BALANCE.online.minigames.findObject.justFoundSec));
    const before = t.sims[0]!.now().timeLeft;
    t.act(0, p);
    expect(t.sims[0]!.now().live!.wrong).toBe(1);
    expect(t.sims[0]!.now().timeLeft).toBeCloseTo(before - F.wrongClickSec);
  });

  it('a round’s end shows, then the next round’s card, on every device', () => {
    const t = sharedTable(game(), RULES, [0, 4]);
    start(t);
    for (let k = 0; k < 20 && t.sims[0]!.now().phase === 'playing'; k++) {
      const s = t.sims[k % 2]!.now();
      const i = some(s, true);
      if (i >= 0) t.act(k % 2, spotOf(s, i)!);
      t.run(10);
    }
    for (const s of t.sims) expect(s.now().phase).toBe('roundOver');
    t.run(steps(ROUND_PAUSE_SEC));
    for (const s of t.sims) {
      expect(s.now().round).toBe(2);
      expect(cardUp(s.now())).toBe(true);
      expect(s.now().live!.finds).toEqual([]);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
  });

  it('a target left still puts one hiker out, from the back of the line', () => {
    const t = sharedTable(game(), RULES, [0, 4]);
    t.run(steps(F.introMs / 1000 + t.sims[0]!.now().timeTotal) + 3);
    expect(t.sims[1]!.now().lost).toEqual(ORDER);
    expect(result(t.sims[0]!.now()).safe).toEqual([]);
  });

  it('ends the same on three devices (windy, dark, and Fossil Dig), and can be sent', () => {
    for (const [tier, skin] of [
      [2, undefined],
      [3, 'fossils'],
    ] as const) {
      const ends = playShared(
        game(tier, 3, skin),
        RULES,
        (s, _, mem, rng, time) => {
          if (s.phase !== 'playing' || cardUp(s)) return null;
          if (time < ((mem.next as number | undefined) ?? 0)) return null;
          mem.next = time + 0.8 + nextFloat(rng);
          const good = s.items.flatMap((it, i) =>
            !it.found && it.target === nextFloat(rng) < 0.8 ? [i] : [],
          );
          return good.length ? spotOf(s, pick(rng, good)) : null;
        },
        { sec: 120, seed: tier },
      );
      expect(ends[0]!.phase).toBe('over');
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });

  it('one device: no shared clock of its own', () => {
    expect(newFindObject({ tier: 1, mode: 'auto' }, ORDER, 8).live).toBeUndefined();
  });
});
