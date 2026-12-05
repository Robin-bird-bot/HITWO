import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  aimAt,
  CHUTE,
  drop,
  fallSec,
  newPlinko,
  result,
  slotKind,
  tick,
  type PlinkoState,
} from './logic';

const PP = BALANCE.minigames.pineconePlinko;
const POOL = ['wood', 'stone'];
const land = (s: PlinkoState) => tick(s, fallSec() + 0.01);

describe('Pinecone Plinko', () => {
  it('drops the tier’s cones per hiker, each into a slot with its prize', () => {
    let s = newPlinko({ tier: 1, pool: POOL }, ['a', 'b'], 1);
    for (let k = 0; k < PP.drops[1]; k++) s = land(drop(s));
    expect(s.turns.at).toBe(1);
    expect(s.dropsLeft).toBe(PP.drops[1]);
  });

  it('aims only inside the chute', () => {
    const s = newPlinko({ tier: 1, pool: POOL }, ['a'], 2);
    expect(aimAt(s, -5).aim).toBe(CHUTE.min);
    expect(aimAt(s, 99).aim).toBe(CHUTE.max);
  });

  it('the middle slots are common and the edges rare', () => {
    const hits = { small: 0, medium: 0, big: 0 };
    for (let seed = 1; seed <= 600; seed++) {
      const s = drop(aimAt(newPlinko({ tier: 1, pool: POOL }, ['a'], seed), 2 + (seed % 5)));
      hits[slotKind(s.falling!.slot)]++;
    }
    expect(hits.small).toBeGreaterThan(hits.big * 3);
    expect(hits.big).toBeGreaterThan(0);
  });

  it('everyone gets what their cones won', () => {
    let s = newPlinko({ tier: 3, pool: POOL, drops: 2 }, ['a'], 3);
    s = land(drop(s));
    s = land(drop(s));
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['a']);
  });
});
