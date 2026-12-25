/** Campfire Sing-Along with everyone at once (docs/design/88-minigames-online.md, section 2): a part each, on one clock. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { TIERS, type Tier } from '../types';
import { packGame, partsOf, unpackGame, type Parts } from '../shared';
import { singAlongBot } from './bot';
import {
  newSingAlong,
  SING_ALONG_RULES,
  songResult,
  tick,
  type SingAlongAct,
  type SingAlongState,
} from './logic';

const CF = BALANCE.minigames.campfireSingAlong;
const RULES = partsOf(SING_ALONG_RULES);
const ORDER = ['ana', 'bo', 'cy', 'di'];
const LINES: Record<number, string[]> = { 0: ['ana', 'bo'], 1: ['cy'], 2: ['di'] };
const game = (tier: Tier = 1, seed = 4): Parts<SingAlongState> => ({
  parts: Object.fromEntries(
    Object.entries(LINES).map(([seat, ids]) => [
      seat,
      newSingAlong({ tier, party: { order: ORDER, part: Number(seat) } }, ids, seed),
    ]),
  ),
});
const press = (s: Parts<SingAlongState>, seat: number, lane: number): SingAlongAct => ({
  lane,
  verse: s.parts[seat]!.turns.at,
  t: s.parts[seat]!.verse,
});

describe('Campfire Sing-Along together', () => {
  it('everyone has their own notes and their own instrument', () => {
    const { parts } = game();
    const charts = Object.values(parts).map((p) => JSON.stringify(p.notes));
    expect(new Set(charts).size).toBe(3);
    const played = Object.values(parts).flatMap((p) =>
      p.turns.order.map((id) => p.instruments[id]),
    );
    expect(new Set(played).size).toBe(4);
  });

  it('the players stay on the beat: every verse of a tier is as long as the next', () => {
    for (const tier of TIERS) {
      const beat = 60 / CF.tiers[tier].bpm;
      const ends = Object.values(game(tier).parts).map((p) => {
        let s = p;
        while (!s.done) s = tick(s, 1 / 120);
        // Every note had its time.
        expect(s.notes.every((n) => n.judged)).toBe(true);
        expect(s.verse - Math.max(...s.notes.map((n) => n.t))).toBeGreaterThan(CF.goodSec + 0.5);
        for (const n of s.notes) {
          const beats = (n.t - (CF.fallSec + 0.6)) / (beat / 2);
          expect(Math.abs(beats - Math.round(beats))).toBeLessThan(0.001);
        }
        return s.verse;
      });
      expect(new Set(ends).size).toBe(1);
    }
  });

  it('a press is judged by when its player pressed, however late the word comes', () => {
    // 60 steps are half a second: longer ago than the host puts anything back.
    for (const trip of [0, 10, 60]) {
      const t = sharedTable(game(), RULES, [0, trip, 5]);
      const note = game().parts[1]!.notes[0]!;
      t.run(Math.round(note.t * 120));
      t.act(1, press(t.sims[1]!.now(), 1, note.lane));
      expect(t.sims[1]!.now().parts[1]!.notes[0]!.judged).toBe('perfect');
      t.run(140);
      for (const s of t.sims) {
        expect(s.now().parts[1]!.notes[0]!.judged).toBe('perfect');
        expect(s.now().parts[1]!.hits).toBe(1);
      }
    }
  });

  it('a press far from now is judged by now, and one for another verse isn’t played', () => {
    let s = game();
    while (s.parts[0]!.verse < 3) s = RULES.step(s, RULES.sec);
    const note = s.parts[0]!.notes.at(-1)!;
    expect(RULES.act(s, { lane: note.lane, verse: 0, t: note.t }, 0)).toBe(s);
    const first = s.parts[0]!.notes[0]!;
    expect(RULES.act(s, { lane: first.lane, verse: 1, t: first.t }, 0)).toBe(s);
    expect(RULES.act(s, { lane: first.lane, verse: 0, t: first.t }, 3)).toBe(s);
  });

  it('Happy goes by the whole party’s average', () => {
    const { parts } = game();
    const sung = (p: SingAlongState, acc: number) => ({
      ...p,
      accuracy: Object.fromEntries(p.turns.order.map((id) => [id, acc])),
      wins: Object.fromEntries(p.turns.order.map((id) => [id, { morale: 2 }])),
    });
    const happy = (accs: number[]) => {
      const wins = songResult(Object.values(parts).map((p, k) => sung(p, accs[k]!))).wins!;
      expect(Object.keys(wins).sort()).toEqual(ORDER);
      return ORDER.filter((id) => wins[id]!.conditions?.length);
    };
    // Ana and Bo count one each: (0.7 + 0.7 + 1 + 1) / 4 is right on [85%].
    expect(happy([0.7, 1, 1])).toEqual(ORDER);
    expect(happy([0.69, 1, 1])).toEqual([]);
  });

  it('plays to the end the same on every device', () => {
    const ends = playShared(
      game(4, 9),
      RULES,
      (s, seat, mem, rng) => {
        const lane = singAlongBot(s.parts[seat]!, mem, rng);
        return lane === null ? null : press(s, seat, lane);
      },
      { sec: 90, every: 2 },
    );
    expect(RULES.over(ends[0]!)).toBe(true);
    for (const e of ends) expect(packGame(e)).toBe(packGame(ends[0]));
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    const wins = songResult(Object.values(ends[0]!.parts)).wins!;
    expect(ORDER.every((id) => (wins[id]!.morale ?? 0) >= 1)).toBe(true);
  });
});
