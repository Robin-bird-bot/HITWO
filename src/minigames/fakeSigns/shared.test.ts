/** Fake Trail Signs with a rule for each player (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playShared, sharedTable } from '../../test/sharedTable';
import { samples } from '../../test/slow';
import { packGame, unpackGame } from '../shared';
import { TIERS, type Tier } from '../types';
import { fakeSignsBot } from './bot';
import {
  FAKE_SIGNS_RULES as RULES,
  newFakeSigns,
  planTeamSigns,
  result,
  ruleNumbers,
  rulesOf,
  shownRules,
  upSeat,
  waitsFor,
  withTeamRule,
  wrongText,
  type FakeSignsState,
  type Said,
} from './logic';
import { broken, follows } from './rules';

const F = BALANCE.minigames.fakeSigns;
const SEEDS = Array.from({ length: 60 }, (_, k) => k + 1);
const NAMES = ['ana', 'bo', 'cy', 'di'];
/** A hiker each for this many players. */
const seatsOf = (players: number) =>
  Object.fromEntries(NAMES.slice(0, players).map((id, seat) => [id, seat]));
const game = (players = 3, tier: Tier = 2, seed = 3, more = {}) =>
  newFakeSigns({ tier, seats: seatsOf(players), ...more }, NAMES.slice(0, players), seed);
/** What a player's own rules say about the sign that's up. */
const byOwn = (s: FakeSignsState, seat: number): Said =>
  broken(rulesOf(s), s.signs[s.index]!.sign).some((i) => s.team!.rules[i]!.by === seat)
    ? 'fake'
    : 'real';
const ok = (s: FakeSignsState) =>
  s.team!.players.reduce((t, seat) => RULES.act(t, { k: 'ok', round: t.round }, seat), s);
const say = (s: FakeSignsState, seat: number, said: Said) =>
  RULES.act(s, { k: 'say', round: s.round, index: s.index, said }, seat);
/** Everyone but the one who's up says it as their rules have it. */
const others = (s: FakeSignsState) =>
  s
    .team!.players.filter((p) => p !== upSeat(s))
    .reduce((t, seat) => say(t, seat, byOwn(t, seat)), s);
/** The whole sign: the one who's up answers FAKE if anyone's rules say so. */
const team = (s0: FakeSignsState) => {
  const s = others(s0);
  const any = s.team!.players.some((p) => byOwn(s, p) === 'fake');
  return say(s, upSeat(s)!, any ? 'fake' : 'real');
};

describe('the rules and signs for 2, 3 and 4 players', () => {
  it.each(TIERS)(
    'Tier %i: together the players can always tell, and never without any one of them',
    (tier) => {
      for (const players of [2, 3, 4]) {
        for (const seed of samples(SEEDS, 6)) {
          const s = game(players, tier, seed * 13 + players);
          expect(s.over).toBe(false);
          expect(s.team!.rules.map((r) => r.by)).toEqual(s.team!.players);
          // A rule at a time, up to the most there can be.
          const rng = seedRng(seed * 101 + players);
          for (let team = s.team!; ; team = withTeamRule(rng, tier, team)) {
            const rules = rulesOf({ tier, rules: [], team });
            const by = team.rules.map((r) => r.by);
            expect(new Set(rules.map((r) => r.text)).size).toBe(rules.length);
            const signs = planTeamSigns(rng, tier, rules, by, s.signsPer);
            expect(signs).toHaveLength(s.signsPer);
            expect(new Set(signs.map((p) => JSON.stringify(p.sign))).size).toBe(signs.length);
            expect(signs.some((p) => !p.fake)).toBe(true);
            for (const p of signs) {
              // A real one follows every rule; a fake breaks one, and somebody knows it.
              expect(broken(rules, p.sign)).toEqual(p.fake ? [p.breaks] : []);
              if (!p.fake) expect(rules.some((r) => r.cond.test(p.sign))).toBe(true);
            }
            // Without a player's rules, some fake would pass for real.
            for (let seat = 0; seat < players; seat++) {
              const rest = rules.filter((_, i) => by[i] !== seat);
              expect(signs.some((p) => p.fake && rest.every((r) => follows(r, p.sign)))).toBe(true);
            }
            if (by.length >= s.cap) break;
            // There's always one more that goes with the rest.
            expect(withTeamRule([...rng] as RngState, tier, team)).not.toBe(team);
          }
        }
      }
    },
    60_000,
  );

  it('a rule is the same from its dice, and one device’s rules are as they were', () => {
    const s = game();
    const sent = unpackGame(packGame(s)) as FakeSignsState;
    expect(rulesOf(sent).map((r) => r.text)).toEqual(rulesOf(s).map((r) => r.text));
    const one = newFakeSigns({ tier: 2 }, ['ana', 'bo'], 3);
    expect('team' in one).toBe(false);
    expect(one.rules).toHaveLength(1);
    expect(one.signsPer).toBe(F.tiers[2].signs);
  });
});

describe('Fake Trail Signs together', () => {
  it('a player sees their own rules, and only the numbers of the others’', () => {
    const s = game(3, 3);
    const texts = rulesOf(s).map((r) => r.text);
    for (const seat of [0, 1, 2]) {
      expect(shownRules(s, seat).rules).toEqual([{ n: seat + 1, text: texts[seat], newest: true }]);
      expect(ruleNumbers(s, seat)).toEqual([seat + 1]);
    }
    // Someone looking on has none.
    expect(shownRules(s, 7)).toEqual({ rules: [], hidden: 0 });
  });

  it('the signs start once everyone understands, and the one who’s up answers last', () => {
    const t = sharedTable(game(), RULES, [0, 1, 2]);
    t.run(1);
    t.act(0, { k: 'ok', round: 1 });
    t.act(2, { k: 'ok', round: 1 });
    t.run(5);
    for (const sim of t.sims) {
      expect(sim.now().phase).toBe('rules');
      expect(waitsFor(sim.now())).toEqual([1]);
    }
    t.act(1, { k: 'ok', round: 1 });
    t.run(5);
    let s = t.sims[0]!.now();
    expect(s.phase).toBe('signs');
    expect([s.current, upSeat(s), waitsFor(s)]).toEqual(['ana', 0, [1, 2]]);
    // Too early: the others haven't said.
    expect(say(s, 0, 'real')).toBe(s);
    t.act(1, { k: 'say', round: 1, index: 0, said: byOwn(s, 1) });
    t.act(2, { k: 'say', round: 1, index: 0, said: 'real' });
    t.run(5);
    // Anyone can change their mind until the answer.
    t.act(2, { k: 'say', round: 1, index: 0, said: byOwn(s, 2) });
    t.run(5);
    s = t.sims[1]!.now();
    expect(s.team!.said).toEqual({ 1: byOwn(s, 1), 2: byOwn(s, 2) });
    expect(waitsFor(s)).toEqual([0]);
    t.act(0, { k: 'say', round: 1, index: 0, said: s.signs[0]!.fake ? 'fake' : 'real' });
    t.run(5);
    for (const sim of t.sims) {
      expect(sim.now()).toMatchObject({ phase: 'signs', index: 1 });
      expect(sim.now().team!.said).toEqual({});
      expect(sim.now()).toEqual(t.sims[0]!.now());
    }
    // One meant for the sign before doesn't count for this one.
    s = t.sims[0]!.now();
    expect(RULES.act(s, { k: 'say', round: 1, index: 0, said: 'fake' }, 1)).toBe(s);
    expect(RULES.act(s, { k: 'say', round: 1, index: 1, said: 'fake' }, 7)).toBe(s);
  });

  it('going by everyone’s rules is always right, and each pass gives the next player a rule', () => {
    for (const players of [2, 3, 4]) {
      for (const tier of TIERS) {
        let s = game(players, tier, players * 10 + tier);
        for (let guard = 0; guard < 200 && s.phase !== 'done'; guard++) {
          const before = s;
          s = s.phase === 'rules' ? ok(s) : team(s);
          expect(s.phase).not.toBe('wrong');
          const rules = s.team!.rules;
          if (rules.length > before.team!.rules.length)
            expect(rules.at(-1)!.by).toBe((rules.length - 1) % players);
        }
        s = RULES.step(s, 0.1);
        expect(s.over).toBe(true);
        expect(result(s).safe).toEqual(NAMES.slice(0, players));
        expect(s.team!.rules.length).toBeGreaterThanOrEqual(Math.min(F.tiers[tier].min, s.cap));
      }
    }
  });

  it('a wrong answer fails the hiker who’s up, and only the rule’s player reads why', () => {
    let s = ok(game(3, 2, 5));
    while (!s.signs[s.index]!.fake) s = team(s);
    s = say(others(s), upSeat(s)!, 'real');
    expect(s.phase).toBe('wrong');
    expect(s.status).toEqual({ ana: 'failed' });
    const n = s.wrong!.sign.breaks! + 1;
    const owner = s.team!.rules[n - 1]!.by;
    for (const seat of [0, 1, 2]) {
      const text = wrongText(s, seat);
      if (seat === owner) expect(text).toMatch(new RegExp(`^FAKE! IT BREAKS RULE ${n}: .+\\.$`));
      else expect(text).toBe(`FAKE! IT BREAKS RULE ${n}.`);
    }
    // The same rules for the next hiker, and everyone reads them again.
    const next = RULES.step(s, F.wrongSec + 0.1);
    expect(next).toMatchObject({ phase: 'rules', current: 'bo', round: 2 });
    expect(next.team!.rules).toEqual(s.team!.rules);
    expect(next.team!.ready).toEqual([]);
  });

  it('Prepare’s fewer signs still leave a fake for each player and a real one', () => {
    const N = BALANCE.online.minigames.fakeSigns;
    expect(game(4, 1).signsPer).toBe(4 + N.reals);
    expect(game(4, 1, 3, { fewer: 1 }).signsPer).toBe(4 + N.reals - 1);
    expect(game(4, 1, 3, { fewer: 9 }).signsPer).toBe(5);
    expect(game(2, 5).signsPer).toBe(Math.max(F.tiers[5].signs, 2 + N.reals));
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const tier of [1, 3, 5] as const) {
      const ends = playShared(game(3, tier, tier), RULES, fakeSignsBot, {
        trips: [0, 1, 2],
        every: 1,
        sec: 600,
        seed: tier,
      });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
