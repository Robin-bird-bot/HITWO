/**
 * Rock Climb in pass and play (72-pass-and-play.md, sections 7.2 and 7.4):
 * holds in the players' colors, each move still a hiker's (their tries and
 * falls), each sequence one player's moves then the other's, and a hiker out
 * of tries handing their moves to a teammate.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  activeColor,
  activeHiker,
  fallSec,
  newRockClimb,
  tick,
  type RockClimbState,
} from './logic';

const R = BALANCE.minigames.rockClimb;
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;
const climb = (seed: number) => newRockClimb({ tier: 2, coop: OWNERS }, ORDER, seed);

const fallOnce = (x: RockClimbState) =>
  tick(
    tick(
      {
        ...x,
        phase: 'jump',
        phaseAt: x.time,
        jump: { from: x.at, deg: 10, dist: 30, tried: false },
      },
      R.jumpSec + R.hangSec + 0.01,
    ),
    fallSec + 0.01,
  );

/** Every move in order: its color and whose it is (the path's holds, then the top). */
const moves = (s: RockClimbState) => [
  ...s.path.map((id) => ({ color: s.holds[id]!.color, by: s.holds[id]!.by })),
  { color: s.topColor, by: s.topBy },
];

describe('Rock Climb in pass and play', () => {
  it('holds are in the players’ colors; each sequence is player 1’s moves, then player 2’s', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = climb(seed);
      const all = moves(s);
      for (const m of all) expect(m.color).toBe(m.by === 'cal' ? 'cal' : 'ann');
      for (const h of s.holds) expect([null, 'ann', 'cal']).toContain(h.color);
      // Odd party: sequences of 9, three moves each, player 1's six first.
      for (let at = 0; at + R.seqOdd <= all.length; at += R.seqOdd) {
        const seq = all.slice(at, at + R.seqOdd);
        expect(seq.map((m) => m.color)).toEqual([...Array(6).fill('ann'), ...Array(3).fill('cal')]);
        for (const id of ORDER) expect(seq.filter((m) => m.by === id)).toHaveLength(3);
      }
    }
  });

  it('a fall costs the hiker whose move it is, not their player’s first hiker', () => {
    let tested = 0;
    for (let seed = 1; seed <= 30 && tested < 3; seed++) {
      let s = climb(seed);
      const who = activeHiker(s)!;
      if (who !== 'bea') continue;
      tested++;
      expect(activeColor(s)).toBe('ann');
      s = fallOnce(s);
      expect(s.triesLeft.bea).toBe(R.tries - 1);
      expect(s.triesLeft.ann).toBe(R.tries);
      expect(s.lastFall?.by).toBe('bea');
    }
    expect(tested).toBeGreaterThan(0);
  });

  it('a hiker out hands their moves to a teammate; the player’s last one out, their color goes', () => {
    for (let seed = 1; seed <= 10; seed++) {
      let s = climb(seed);
      // Put out whoever is up, one by one, until a player has nobody left.
      const first = activeHiker(s)!;
      for (let k = 0; k < R.tries; k++) s = fallOnce(s);
      expect(s.out).toEqual([first]);
      const ahead = moves(s).slice(s.pathAt + 1);
      expect(ahead.some((m) => m.by === first)).toBe(false);
      if (first === 'cal') {
        // Cal was player 2's only hiker: every hold now player 1's.
        expect(s.holds.some((h) => h.color === 'cal')).toBe(false);
        expect(s.recolor?.from).toBe('cal');
      } else {
        // A teammate is still in: the color stays, the moves go to them.
        const mate = first === 'ann' ? 'bea' : 'ann';
        for (const m of ahead) if (m.color === 'ann') expect(m.by).toBe(mate);
        expect(s.recolor).toBeUndefined();
      }
    }
  });

  it('without pass and play nothing changes', () => {
    const s = newRockClimb({ tier: 2 }, ORDER, 4);
    expect(s.team).toBeUndefined();
    expect(s.holds.every((h) => h.by === undefined)).toBe(true);
    expect(activeHiker(s)).toBe(activeColor(s));
  });
});
