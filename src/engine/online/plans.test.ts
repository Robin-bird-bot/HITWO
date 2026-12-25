/**
 * Planned moves, Move All requests, and rounds online (87-online-co-op.md,
 * sections 4.3 to 4.6): nothing moves until everyone is DONE, then everyone
 * does, in party order.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { moveAllCost, moveCost } from '../costs';
import { makeItem } from '../items/make';
import { deserialize, serialize } from '../save';
import { fixtureHiker, hiker, place } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { validateAs } from './apply';
import { roundKey } from './rounds';
import { done, end, finishScavenge, game, plan, play, sit } from './testing';

const tiles = (s: GameState) => s.hikers.map((h) => h.tileId).join('');
const ask = (hikerId: string, by: string, to: string): Action => ({
  type: 'requestMove',
  hikerId,
  by,
  path: [to],
});
const answer = (hikerId: string, yes: boolean): Action => ({ type: 'answerRequest', hikerId, yes });
const moves = (s: GameState) =>
  s.log.flatMap((e) => (e.kind === 'move' ? [`${e.hikerId}:${e.to}`] : []));
const offs = (s: GameState) => s.log.flatMap((e) => (e.kind === 'calledOff' ? [e] : []));

describe('87 section 4.3: planned moves', () => {
  it('a plan moves nobody and costs nothing, and shows what it will cost', () => {
    const s = game();
    const after = play(s, [0, plan('ash', 'L')]);
    expect(tiles(after)).toBe('TTTT');
    expect(hiker(after, 'ash').stats).toEqual(hiker(s, 'ash').stats);
    expect(after.coop!.plans!.ash).toEqual({ path: ['L'], cost: moveCost(s, 'ash', 'L') });
  });

  it('everyone moves at the last DONE, in party order, whoever planned first', () => {
    const s = play(game(), [1, plan('cedar', 'M')], [0, plan('ash', 'L')], done(1));
    expect(tiles(s)).toBe('TTTT');
    const after = play(s, done(0));
    expect(tiles(after)).toBe('LTMT');
    expect(moves(after)).toEqual(['ash:L', 'cedar:M']);
    expect(after.coop!.plans).toBeUndefined();
  });

  it('planning again replaces the plan and takes DONE back; so does cancelling', () => {
    let s = play(game(), [0, plan('ash', 'L')], done(0));
    expect(s.coop!.done).toEqual([0]);
    s = play(s, [0, plan('ash', 'R')]);
    expect(s.coop!.plans!.ash!.path).toEqual(['R']);
    expect(s.coop!.done).toEqual([]);
    s = play(s, done(0), [0, { type: 'cancelPlan', hikerId: 'ash' }]);
    expect(s.coop!.plans).toBeUndefined();
    expect(s.coop!.done).toEqual([]);
    s = play(s, done(0), [0, { type: 'undone', player: 0 }]);
    expect(s.coop!.done).toEqual([]);
  });

  it('only your own hikers, only with a DONE of your own, and never a move at once', () => {
    const s = game();
    expect(validateAs(s, plan('ash', 'L'), 1)).toBe('That’s Ana’s hiker.');
    expect(validateAs(s, sit('ash'), 1)).toBe('That’s Ana’s hiker.');
    expect(validateAs(s, { type: 'done', player: 0 }, 1)).toBe('That’s for Ana to press.');
    expect(validateAs(s, { type: 'move', hikerId: 'ash', toTileId: 'L' }, 0)).toBe(
      'Moves are planned online.',
    );
    expect(validateAs(s, plan('ash', 'C'), 0)).toBe('That tile isn’t connected to this one.');
  });

  it('doing something else instead takes the plan away', () => {
    const s = play(game(), [0, plan('ash', 'L')], [0, sit('ash')]);
    expect(s.coop!.plans).toBeUndefined();
    expect(hiker(s, 'ash').acted).toBe(true);
  });

  it('hikers are where they stand until the moves: giving needs one tile', () => {
    const s = game();
    hiker(s, 'ash').inventory.resources = { wood: 1 };
    const give: Action = { type: 'give', fromId: 'ash', toId: 'cedar', resource: 'wood' };
    const planned = play(s, [1, plan('cedar', 'L')]);
    // To another player's hiker, on the same tile.
    expect(hiker(play(planned, [0, give]), 'cedar').inventory.resources.wood).toBe(1);
    expect(validateAs(play(planned, done(0), done(1)), give, 0)).not.toBeNull();
    // Taking from another player's hiker needs them passed out.
    expect(validateAs(s, give, 1)).toBe('That’s Ana’s hiker.');
  });

  it('a plan an earlier move makes impossible is called off, its action kept, and the log says why', () => {
    // Birch leads Cedar… and Ash, who moves first, is gone from the tile by then.
    const s = game([0, 0, 1, 1]);
    place(s, 'dot', 'T', { morale: 0 });
    place(s, 'cedar', 'M');
    // Dot can't pay for the rough line when the time comes.
    place(s, 'dot', 'M', { morale: 3 });
    const planned = play(s, [0, plan('ash', 'L')], [1, plan('dot', 'R')], done(0));
    hiker(planned, 'dot').stats.morale = 0;
    const after = play(planned, done(1));
    expect(tiles(after)).toBe('LTMM');
    expect(hiker(after, 'dot').acted).toBe(false);
    expect(offs(after)).toMatchObject([{ hikerId: 'dot' }]);
    expect(offs(after)[0]!.why).toMatch(/Morale/);
    // They can still act: another round.
    expect(after.coop!.round).toBe(1);
  });

  it('Stalker goes to where the hiker they follow is by then', () => {
    const s = game([0, 0, 1, 1], {
      hikers: [
        fixtureHiker('ash'),
        fixtureHiker('birch', ['stalker']),
        fixtureHiker('cedar'),
        fixtureHiker('dot'),
      ],
    });
    place(s, 'ash', 'L');
    // Ash is on L and goes on to M; Birch planned to follow to L.
    const planned = play(s, [0, plan('birch', 'L')], [0, plan('ash', 'M')]);
    expect(planned.coop!.plans!.birch!.follow).toBe('ash');
    const after = play(planned, done(0), done(1));
    expect(hiker(after, 'birch').tileId).toBe('M');
    expect(hiker(after, 'birch').acted).toBe(false);
  });
});

describe('87 section 4.6: Move All with another player’s hiker', () => {
  /** Ash leads Birch to L, and asks for Bo's Cedar. */
  const asked = () => play(game(), [0, plan('ash', 'L', ['birch'])], [0, ask('cedar', 'ash', 'L')]);

  it('plans your own at once, and asks for the others', () => {
    const s = asked();
    expect(s.coop!.plans!.ash!.bring).toEqual(['birch']);
    expect(s.coop!.plans!.birch!.with).toBe('ash');
    expect(s.coop!.requests).toEqual({ cedar: { by: 'ash', path: ['L'] } });
    expect(validateAs(game(), plan('ash', 'L', ['cedar']), 0)).toBe('That’s Bo’s hiker.');
  });

  it('DONE waits for the answer, and being asked takes a DONE back', () => {
    const s = asked();
    expect(validateAs(s, { type: 'done', player: 1 }, 1)).toBe('Answer Ana first.');
    const early = play(game(), done(1), [0, plan('ash', 'L')], [0, ask('cedar', 'ash', 'L')]);
    expect(early.coop!.done).toEqual([]);
    // Ana may be done: her moves still wait.
    expect(tiles(play(s, done(0)))).toBe('TTTT');
  });

  it('YES brings them, in place of what they’d planned, and each pays their part', () => {
    const planned = play(asked(), [1, plan('cedar', 'M')]);
    const yes = play(planned, [1, answer('cedar', true)]);
    expect(yes.coop!.plans!.cedar).toMatchObject({ path: ['L'], with: 'ash' });
    expect(yes.coop!.requests).toBeUndefined();
    const costs = moveAllCost(yes, 'ash', 'L', ['birch', 'cedar'])!;
    for (const c of costs) expect(yes.coop!.plans![c.hikerId]!.cost).toEqual(c.cost);
    const after = play(yes, done(1), done(0));
    expect(tiles(after)).toBe('LLLT');
    expect(moves(after)).toEqual(['ash:L']);
  });

  it('NO, and the mover’s own still go', () => {
    const s = play(asked(), [1, answer('cedar', false)], done(1), done(0));
    expect(tiles(s)).toBe('LLTT');
  });

  it('the mover can take it back, and so does cancelling the Move All', () => {
    const back = play(asked(), [0, { type: 'cancelRequest', hikerId: 'cedar' }]);
    expect(back.coop!.requests).toBeUndefined();
    expect(validateAs(asked(), { type: 'cancelRequest', hikerId: 'cedar' }, 1)).toBe(
      'That’s Ana’s hiker.',
    );
    const off = play(asked(), [0, { type: 'cancelPlan', hikerId: 'ash' }]);
    expect(off.coop!.requests).toBeUndefined();
    expect(off.coop!.plans).toBeUndefined();
  });

  it('nobody asks for a hiker who already acted', () => {
    const s = play(game(), [1, sit('cedar')], [0, plan('ash', 'L')]);
    expect(validateAs(s, ask('cedar', 'ash', 'L'), 0)).toMatch(/already acted/);
  });

  it('alone with only a request, a YES makes it a Move All and a NO a move', () => {
    const s = play(game(), [0, plan('ash', 'L')], [0, ask('cedar', 'ash', 'L')]);
    expect(tiles(play(s, [1, answer('cedar', true)], done(0), done(1)))).toBe('LTLT');
    expect(tiles(play(s, [1, answer('cedar', false)], done(0), done(1)))).toBe('LTTT');
  });

  it('whoever can’t come by then stays, with their action, and the rest go', () => {
    const at = game();
    place(at, 'ash', 'M');
    place(at, 'birch', 'M');
    const s = play(at, [0, plan('ash', 'R', ['birch'])], done(0));
    // The line is rough, and Birch has no Morale left to pay for it.
    hiker(s, 'birch').stats.morale = 0;
    const after = play(s, done(1));
    expect(tiles(after)).toBe('RMTT');
    expect(offs(after)).toMatchObject([{ hikerId: 'birch' }]);
    expect(hiker(after, 'birch').acted).toBe(false);
  });
});

describe('87 section 4.5: rounds and the phase’s end', () => {
  it('the phase ends by itself once everyone has used their action', () => {
    const s = play(
      game(),
      [0, plan('ash', 'L', ['birch'])],
      [1, sit('cedar')],
      [1, sit('dot')],
      done(0),
      done(1),
    );
    expect(s.phase).toBe('afternoon');
    expect(s.coop).toMatchObject({ flow: 'plan' });
    expect(s.coop!.done).toBeUndefined();
  });

  it('END means no more rounds: the moves still happen, then the phase ends', () => {
    const s = play(game(), [0, plan('ash', 'L')], end(0), end(1));
    expect(tiles(s)).toBe('LTTT');
    expect(s.phase).toBe('afternoon');
  });

  it('a free move leaves the action, so there’s another round, for its player alone', () => {
    const s = game();
    hiker(s, 'ash').inventory.equipped.feet = makeItem(s, 'joggingShoes', { prefix: 'test' });
    let after = play(
      s,
      [0, plan('ash', 'L')],
      [0, sit('birch')],
      [1, sit('cedar')],
      [1, sit('dot')],
      done(0),
      done(1),
    );
    expect(after.phase).toBe('morning');
    expect(after.coop).toMatchObject({ round: 1, flow: 'plan' });
    // Bo has nothing left to do, and isn't waited for.
    after = play(after, [0, plan('ash', 'M')], done(0));
    expect(tiles(after)).toBe('MTTT');
    expect(after.phase).toBe('afternoon');
  });

  it('at most three extra rounds, and one where nobody does anything is the last', () => {
    expect(BALANCE.online.extraRounds).toBe(3);
    // Dot and Cedar have used theirs; Ash walks for free again and again.
    const s = game([0, 0, 1, 1], {
      hikers: [
        fixtureHiker('ash', ['neverAlone']),
        fixtureHiker('birch'),
        fixtureHiker('cedar'),
        fixtureHiker('dot'),
      ],
    });
    for (const id of ['birch', 'cedar', 'dot']) hiker(s, id).acted = true;
    let after = play(s, done(0), done(1));
    // Nobody did anything in round 0: one more, then the phase ends.
    expect(after.coop!.round).toBe(1);
    expect(play(after, done(0)).phase).toBe('afternoon');
    // Doing something each time (here, given back their action) runs into the cap.
    after = play(s, done(0), done(1));
    for (let round = 1; round <= 3; round++) {
      expect(after.phase).toBe('morning');
      expect(after.coop!.round).toBe(round);
      after = structuredClone(after);
      after.coop!.busy = true;
      after = play(after, done(0));
    }
    expect(after.phase).toBe('afternoon');
  });

  it('a DONE or an END on its way as a new round starts isn’t for that one', () => {
    const s = game();
    const now = roundKey(s);
    const press = (type: 'done' | 'undone', player: 0 | 1): Action => ({
      type,
      player,
      round: now,
    });
    const next = play(s, [0, press('done', 0)], [1, press('done', 1)]);
    expect(next.coop).toMatchObject({ round: 1 });
    // The turn timer's second press, sent before the first one was heard of.
    expect(validateAs(next, press('done', 1), 1)).toBe('That round is over.');
    expect(validateAs(next, press('undone', 1), 1)).toBe('That round is over.');
    expect(validateAs(next, { type: 'endPhase', round: now }, 1)).toBe('That round is over.');
    const again = { type: 'done', player: 1, round: roundKey(next) } as const;
    expect(validateAs(next, again, 1)).toBeNull();
  });

  it('never ends with a window open', () => {
    const at = game();
    place(at, 'ash', 'L');
    const open = play(at, end(1), [0, { type: 'scavenge', hikerId: 'ash' }]);
    expect(validateAs(open, { type: 'endPhase' }, 0)).toBe('Finish what you have open first.');
    expect(open.phase).toBe('morning');
    const shut = play(finishScavenge(open, 0), end(0));
    expect(shut.phase).toBe('afternoon');
  });

  it('survives a save in the middle of planning', () => {
    const s = play(game(), [0, plan('ash', 'L', ['birch'])], [0, ask('cedar', 'ash', 'L')]);
    const back = deserialize(serialize(s));
    expect(back.ok && back.state).toEqual(s);
  });
});
