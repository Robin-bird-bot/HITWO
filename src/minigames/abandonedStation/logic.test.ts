import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { abandonedBot } from './bot';
import { newAbandoned, result, search, tick, walkTo, type AbandonedState } from './logic';

const AS = BALANCE.minigames.abandonedStation;
const POOL = ['wood', 'metal'];

function playBot(s0: AbandonedState): AbandonedState {
  let s = s0;
  for (let k = 0; k < 60 * 400 && !s.over; k++) {
    const a = abandonedBot(s);
    if (a && 'walk' in a) s = walkTo(s, a.walk);
    else if (a) s = search(s, a.search);
    s = tick(s, 1 / 60);
  }
  return s;
}

describe('Abandoned Ranger Station', () => {
  it('the tier’s rooms, finds and footlockers', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newAbandoned({ tier, pool: POOL }, ['a'], tier);
      const t = AS.tiers[tier];
      expect(s.plan.rooms).toHaveLength(t.rooms);
      expect(s.plan.furniture.filter((f) => f.kind === 'footlocker')).toHaveLength(t.footlockers);
      const finds = Object.values(s.holds).filter((p) => p.kind === 'resources');
      expect(finds.length).toBe(Math.min(t.finds, s.plan.furniture.length - t.footlockers));
    }
  });

  it('searching takes a moment and gives what the piece holds; each piece once', () => {
    let s = newAbandoned({ tier: 1, pool: POOL }, ['a'], 2);
    const id = Number(Object.keys(s.holds)[0]);
    const f = s.plan.furniture.find((x) => x.id === id)!;
    s = { ...s, pos: { x: f.x - 0.5, y: f.y + 0.5 } };
    s = search(s, id);
    expect(s.searching?.id).toBe(id);
    s = tick(s, BALANCE.minigames.station.searchSec + 0.01);
    expect(s.wins.a?.resources?.length).toBeGreaterThan(0);
    expect(search(s, id)).toBe(s);
  });

  it('walking goes around walls to the spot clicked', () => {
    let s = newAbandoned({ tier: 1, pool: POOL }, ['a'], 3);
    const r = s.plan.rooms.at(-1)!;
    s = walkTo(s, { x: r.x0, y: r.y0 });
    expect(s.path.length).toBeGreaterThan(5);
    for (let k = 0; k < 60 * 30 && s.path.length; k++) s = tick(s, 1 / 60);
    expect(Math.floor(s.pos.x)).toBe(r.x0);
    expect(Math.floor(s.pos.y)).toBe(r.y0);
  });

  it('time up ends the turn; everyone keeps what they found; the bot finds things', () => {
    const s = playBot(newAbandoned({ tier: 2, pool: POOL }, ['a', 'b'], 4));
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b']);
    expect((r.wins?.a?.resources?.length ?? 0) + (r.wins?.a?.items?.length ?? 0)).toBeGreaterThan(
      0,
    );
  });
});
