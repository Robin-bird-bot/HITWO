/** Spooky Ghost! with everyone looking at once (docs/design/88-minigames-online.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { spookyGhostSeatBot } from './bot';
import {
  isLost,
  lightsOf,
  newSpookyGhost,
  result,
  SPOOKY_GHOST_RULES as RULES,
  viewOf,
  type Ghost,
  type SpookyGhostState,
} from './logic';

const G = BALANCE.minigames.spookyGhost;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 2, di: 1 };
const game = (tier: Tier = 2, more: { ghosts?: number; sanitySec?: number } = {}, seed = 8) =>
  newSpookyGhost({ tier, seats: SEATS, ...more }, ORDER, seed);
const steps = (sec: number) => Math.ceil(sec / RULES.sec);
const mittenOf = (s: SpookyGhostState, id: string) => s.mittens.find((m) => m.owner === id)!;
const sanity = (s: SpookyGhostState) => Object.values(s.lookers!).map((l) => l.sanity);

describe('Spooky Ghost! together', () => {
  it('gives each player a smaller light of their own, apart, and a full bar', () => {
    const s = game();
    const share = BALANCE.online.minigames.spookyGhost.lightShare;
    expect(share).toBeLessThan(1);
    expect(s.lightR).toBeCloseTo(G.tiers[2].light * share);
    const lights = lightsOf(s);
    expect(new Set(lights.map((l) => l.x)).size).toBe(3);
    expect(sanity(s)).toEqual([s.sanitySec, s.sanitySec, s.sanitySec]);
    // One device keeps the one light, at its own size.
    const alone = newSpookyGhost({ tier: 2 }, ORDER, 8);
    expect(alone.lookers).toBeUndefined();
    expect(alone.lightR).toBe(G.tiers[2].light);
  });

  it('anyone finds anyone’s mitten, and a new one turns up away from every light', () => {
    const t = sharedTable(game(2, { ghosts: 0 }), RULES, [0, 3, 6]);
    const m = mittenOf(t.sims[0]!.now(), 'ana');
    t.act(2, { kind: 'tap', at: { x: m.x, y: m.y } });
    expect(t.sims[2]!.now().found.ana).toBe(1);
    t.run(12);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(s.found).toEqual({ ana: 1, bo: 0, cy: 0, di: 0 });
      // Only the light of whoever tapped moved.
      expect(viewOf(s, 2).light).toEqual({ x: m.x, y: m.y });
      expect(viewOf(s, 0).light).toEqual(viewOf(game(), 0).light);
      const next = mittenOf(s, 'ana');
      expect(Math.hypot(next.x - m.x, next.y - m.y)).toBeGreaterThan(s.lightR);
    }
    expect(t.sims[1]!.now()).toEqual(t.sims[0]!.now());
  });

  it('a ghost drains only the player whose light is near it', () => {
    const s0 = game(2, { ghosts: 0 });
    const ghost: Ghost = {
      id: 1,
      ...viewOf(s0, 1).light,
      vx: 0,
      vy: 0,
      chaser: false,
      bornAt: -5,
      leaveAt: 50,
      goneAt: 51,
      booAt: null,
    };
    let s: SpookyGhostState = { ...s0, ghosts: [ghost] };
    for (let k = 0; k < steps(1); k++) s = RULES.step(s, RULES.sec);
    const [a, b, c] = sanity(s).map((v) => s.sanitySec - v);
    expect(a).toBeCloseTo(1);
    expect(b).toBeCloseTo(G.ghostDrain);
    expect(c).toBeCloseTo(1);
    expect(s.ghosts[0]!.booAt).not.toBeNull();
  });

  it('a chaser drifts toward the nearest light', () => {
    const s0 = game(5, { ghosts: 0 });
    const near = viewOf(s0, 2).light;
    const at = { x: near.x + 30, y: near.y };
    const ghost: Ghost = {
      id: 1,
      ...at,
      vx: 1,
      vy: 0,
      chaser: true,
      bornAt: -5,
      leaveAt: 50,
      goneAt: 51,
      booAt: null,
    };
    let s: SpookyGhostState = { ...s0, ghosts: [ghost] };
    for (let k = 0; k < 60; k++) s = RULES.step(s, RULES.sec);
    expect(s.ghosts[0]!.x).toBeLessThan(at.x);
  });

  it('a player with no sanity left is done: their short hikers fail, and the others go on', () => {
    const s0 = game(2, { ghosts: 0 });
    let s: SpookyGhostState = {
      ...s0,
      found: { ...s0.found, bo: s0.need },
      mittens: s0.mittens.filter((m) => m.owner !== 'bo'),
      lookers: { ...s0.lookers, 1: { ...s0.lookers![1]!, sanity: 0.001 } },
    };
    s = RULES.step(s, RULES.sec);
    expect(s.over).toBe(false);
    // Bo has their finds, and passes; Di was short.
    expect(ORDER.filter((id) => isLost(s, id))).toEqual(['di']);
    expect(s.mittens.map((m) => m.owner).sort()).toEqual(['ana', 'cy']);
    expect(lightsOf(s)).toHaveLength(2);
    // Their light is out: they can't do anything more.
    const m = mittenOf(s, 'ana');
    expect(RULES.act(s, { kind: 'tap', at: m }, 1)).toBe(s);
    // The rest find theirs, and it's over.
    for (let k = 0; k < 40 && !s.over; k++) {
      s = RULES.act(s, { kind: 'tap', at: s.mittens[0]! }, k % 2 ? 0 : 2);
      s = RULES.step(s, RULES.sec);
    }
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['ana', 'bo', 'cy']);
  });

  it('someone looking on can’t do anything', () => {
    const s = game();
    expect(RULES.act(s, { kind: 'move', to: { x: 50, y: 50 } }, 3)).toBe(s);
  });

  it('bots play it out on three devices, the same everywhere, and it can be sent', () => {
    for (const tier of [2, 5] as const) {
      const start = game(tier);
      expect(unpackGame(packGame(start))).toEqual(start);
      const ends = playShared(start, RULES, spookyGhostSeatBot, { seed: tier });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
