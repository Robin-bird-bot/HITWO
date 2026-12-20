/**
 * Cocoa Counter in pass and play (72-pass-and-play.md, sections 7.3 and
 * 7.4): the shift split into the players' parts, standing still at a new
 * part until the handoff, only the part's player's patrons, each part's own
 * misses, and a player's hikers counting together for their prizes.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { resumeRun } from '../coop';
import {
  atOnceFor,
  END,
  missesFor,
  missesNow,
  newCocoaCounter,
  PATRON_W,
  press,
  result,
  shiftSecFor,
  stepOf,
  teamServed,
  tick,
  type CocoaCounterState,
  type Patron,
} from './logic';

const CC = BALANCE.minigames.cocoaCounter;
const DT = 1 / 120;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;
/** The first part's end: 100 s × 2/3, to the half second. */
const CUT = 66.5;

const game = (extraLives = 0) => newCocoaCounter({ tier: 1, extraLives, coop: OWNERS }, ORDER, 5);
/** Plays on (nobody serving) until it waits for the handoff, or for `sec`. */
const until = (s0: CocoaCounterState, sec: number, seen?: Set<string>) => {
  let s = s0;
  for (let i = 0; i < Math.round(sec / DT) && !s.over && !s.coop?.wait; i++) {
    s = tick(s, DT);
    for (const p of s.patrons) if (p.state === 'walk') seen?.add(p.owner);
  }
  return s;
};
const resume = (s: CocoaCounterState): CocoaCounterState => ({ ...s, coop: resumeRun(s.coop!) });

describe('Cocoa Counter in pass and play', () => {
  it('splits the shift by each player’s share of the hikers; the café is as for the part’s hikers', () => {
    const s = game();
    expect(s.shiftSec).toBe(shiftSecFor(3));
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: CUT },
      { side: 1, from: CUT, to: shiftSecFor(3) },
    ]);
    // Player 1's first hiker works it, with the most cold patrons and misses for two.
    expect(s.server).toBe('ann');
    expect(s.atOnce).toBe(atOnceFor(2));
    expect(s.missesMax).toBe(missesFor(2));
  });

  it('stands still at the next part until the handoff; only each part’s player’s patrons come in', () => {
    const first = new Set<string>();
    // No misses end a part here: it runs its whole time.
    let s = until(game(999), 200, first);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.shiftSec - s.clock).toBeCloseTo(CUT, 1);
    expect([...first].sort()).toEqual(['ann', 'bea']);
    // The patrons go (no misses), the mugs go, and player 2's hiker works it.
    expect(s.patrons).toEqual([]);
    expect(s.mugs).toEqual([]);
    expect(s.server).toBe('cal');
    expect(s.atOnce).toBe(atOnceFor(1));
    expect(s.missesMax).toBe(missesFor(1) + 999);
    expect(missesNow(s)).toBe(0);
    // Nothing moves (and E does nothing) while it waits.
    expect(until(s, 2)).toBe(s);
    expect(press(s)).toBe(s);
    const second = new Set<string>();
    s = until(resume(s), 20, second);
    expect(s.coop?.wait).toBe(false);
    expect(s.shiftSec - s.clock).toBeGreaterThan(CUT + 19.9);
    expect([...second]).toEqual(['cal']);
  });

  it('the last part’s patrons all go at the switch, sipping or leaving too; their serves still count', () => {
    let s = until(game(999), CUT - 0.5);
    expect(s.coop?.wait).toBe(false);
    const patron = (id: number, owner: string, state: Patron['state'], x: number): Patron => ({
      id,
      counter: 0,
      x,
      look: 0,
      owner,
      wish: { mode: 'any', kinds: [] },
      got: [0],
      state,
      t: 0,
    });
    // Ann's patron was just served and sips; Bea's walks out slowly from the rail.
    s = {
      ...s,
      patrons: [
        patron(90, 'ann', 'drink', END - PATRON_W - 5),
        patron(91, 'bea', 'leave', END - PATRON_W),
      ],
      served: { ...s.served, ann: 1 },
    };
    const misses = s.misses.length;
    s = until(s, 5);
    expect(s.coop?.wait).toBe(true);
    expect(s.patrons).toEqual([]);
    expect(s.served.ann).toBe(1);
    expect(s.misses).toHaveLength(misses);
    // After CONTINUE, everyone in the café wears Cal's color, whatever they're doing.
    const owners = new Set<string>();
    s = resume(s);
    for (let i = 0; i < Math.round(10 / DT); i++) {
      s = tick(s, DT);
      for (const p of s.patrons) owners.add(p.owner);
    }
    expect([...owners]).toEqual(['cal']);
  });

  it('each part has its own misses: running out skips the rest of the part', () => {
    // Nobody serves, so the cold patrons reach the rail.
    let s = until(game(), 200);
    expect(s.coop?.wait).toBe(true);
    expect(missesNow(s)).toBe(0);
    expect(s.misses).toHaveLength(missesFor(2));
    const gone = s.shiftSec - s.clock;
    expect(gone).toBeLessThan(CUT);
    // Cal plays their own part from here.
    expect(s.shiftSec).toBeCloseTo(gone + (shiftSecFor(3) - CUT), 5);
    // In the last part, running out ends the shift.
    s = resume(s);
    const cold: Patron = {
      id: 99,
      counter: 0,
      x: END - PATRON_W - 0.001,
      look: 0,
      owner: 'cal',
      wish: { mode: 'any', kinds: [] },
      got: [],
      state: 'walk',
      t: 0,
    };
    s = tick({ ...s, missesMax: 1, patrons: [cold] }, DT);
    expect(missesNow(s)).toBe(1);
    expect(s.shiftOver).toBe(true);
    expect(s.clock).toBeGreaterThan(1);
  });

  it('a player’s prize steps are the sum of their hikers’, and each of them wins the step', () => {
    const at = CC.prizes.at;
    const s0 = resume(until(game(999), 200));
    const end = (served: Record<string, number>) => {
      let s: CocoaCounterState = { ...s0, served, clock: DT / 2 };
      s = tick(s, DT);
      expect(s.shiftOver).toBe(true);
      for (let i = 0; i < (CC.endSec + 1) / DT && !s.over; i++) s = tick(s, DT);
      return s;
    };
    // Ann and Bea need twice a hiker's steps together; Cal, a hiker's.
    let s = end({ ann: at[0], bea: at[0] - 1, cal: at[0] });
    expect(teamServed(s, 'bea')).toBe(at[0] * 2 - 1);
    expect(stepOf(s, 'ann')).toBe(0);
    expect(stepOf(s, 'cal')).toBe(1);
    let wins = result(s).wins!;
    expect(wins.ann).toEqual({});
    expect(wins.bea).toEqual({});
    expect(wins.cal?.morale).toBeGreaterThan(0);
    // One more, and both of them reach the step.
    s = end({ ann: at[0], bea: at[0], cal: 0 });
    expect(stepOf(s, 'ann')).toBe(1);
    expect(stepOf(s, 'bea')).toBe(1);
    wins = result(s).wins!;
    expect(wins.ann?.morale).toBeGreaterThan(0);
    expect(wins.bea?.morale).toBeGreaterThan(0);
    expect(wins.cal).toEqual({});
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newCocoaCounter({ tier: 1, coop: { ann: 0, bea: 0 } }, ['ann', 'bea'], 5);
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: shiftSecFor(2) }]);
    expect(s.atOnce).toBe(atOnceFor(2));
    expect(until({ ...s, missesMax: 999 }, 5).coop?.wait).toBe(false);
  });
});
