/**
 * Pass and play's turns (72-pass-and-play.md, sections 3 and 9): who acts in
 * each phase in each order, the turn checks, endTurn, the turn passing by
 * itself, and saves.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from './applyAction';
import {
  actorsOf,
  awaitingOrder,
  defaultOrder,
  hikerUp,
  isLastTurn,
  playerUp,
  upHikers,
  type CoopOrder,
  type PlayerIndex,
} from './coop';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { fixtureGame, hiker, place, run } from './test/fixtures';
import type { Action, GameState } from './types';

const sit = (hikerId: string): Action => ({ type: 'sitByFire', hikerId });
const END_TURN: Action = { type: 'endTurn' };
const END: Action = { type: 'endPhase' };

/** ash, birch, cedar, dot: owners as given (3 + 1 by default). */
function coop(order: CoopOrder, owners: PlayerIndex[] = [0, 0, 0, 1]): GameState {
  return fixtureGame({ coop: { order, owners } });
}
const ids = (s: GameState) => upHikers(s).map((h) => h.id);

/** Every hiker who's up sits by the fire, turn by turn, then the phase ends; who was up each turn. */
function playPhase(s: GameState): { s: GameState; turns: string[][] } {
  const turns: string[][] = [];
  for (let guard = 0; guard < 8; guard++) {
    const up = upHikers(s);
    turns.push(up.map((h) => h.id));
    const last = isLastTurn(s);
    for (const h of up) if (!h.acted) s = run(s, sit(h.id));
    if (last) break;
  }
  return { s: run(s, END), turns };
}

describe('72 section 3.2: the three orders', () => {
  it('Normal: player 1 then player 2, every phase, two days, 3 + 1 and 2 + 2', () => {
    for (const owners of [
      [0, 0, 0, 1],
      [0, 0, 1, 1],
    ] as PlayerIndex[][]) {
      let s = coop('normal', owners);
      const p1 = s.hikers.filter((_, i) => owners[i] === 0).map((h) => h.id);
      const p2 = s.hikers.filter((_, i) => owners[i] === 1).map((h) => h.id);
      for (let phase = 0; phase < 6; phase++) {
        const r = playPhase(s);
        expect(r.turns, `phase ${phase}`).toEqual([p1, p2]);
        s = r.s;
      }
      expect(s.day).toBe(3);
    }
  });

  it('Serpentine: whoever went second goes first next phase, across the night too', () => {
    let s = coop('serpentine', [0, 0, 1, 1]);
    const firsts: PlayerIndex[] = [];
    for (let phase = 0; phase < 6; phase++) {
      firsts.push(playerUp(s));
      s = playPhase(s).s;
    }
    // Morning 1→2, Afternoon 2→1, Night 1→2, next Morning 2→1…
    expect(firsts).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it('Chosen: the morning waits for the order, then hikers act one at a time in it, all day', () => {
    let s = coop('chosen', [0, 0, 1, 1]);
    expect(awaitingOrder(s)).toBe(true);
    expect(validateAction(s, sit('ash'))).toBe('Put the hikers in order first.');
    expect(defaultOrder(s)).toEqual(['ash', 'birch', 'cedar', 'dot']);
    s = run(s, { type: 'setDayOrder', order: ['cedar', 'ash', 'dot', 'birch'] });
    for (let phase = 0; phase < 3; phase++) {
      const r = playPhase(s);
      expect(r.turns).toEqual([['cedar'], ['ash'], ['dot'], ['birch']]);
      s = r.s;
    }
    // A new day: the order is asked again.
    expect(s.day).toBe(2);
    expect(awaitingOrder(s)).toBe(true);
  });

  it('Chosen skips a hiker who can’t act', () => {
    let s = coop('chosen', [0, 0, 1, 1]);
    hiker(s, 'ash').status = 'passedOut';
    s = run(s, { type: 'setDayOrder', order: ['cedar', 'birch', 'dot'] });
    expect(playPhase(s).turns).toEqual([['cedar'], ['birch'], ['dot']]);
    // A hiker left off the order still gets a turn at its end.
    const t = coop('chosen', [0, 0, 1, 1]);
    hiker(t, 'ash').status = 'checkedIn';
    hiker(t, 'ash').status = 'active';
    expect(validateAction(t, { type: 'setDayOrder', order: ['cedar', 'birch', 'dot'] })).toBe(
      'Put every hiker in the order.',
    );
  });

  it('a player with no hiker who can act has no turn', () => {
    let s = coop('normal', [0, 0, 0, 1]);
    hiker(s, 'dot').status = 'passedOut';
    s = run(s, END, END, END);
    expect(playPhase(s).turns).toEqual([['ash', 'birch', 'cedar']]);
    // Serpentine: player 2 would go first, but has nobody, so player 1 does.
    let t = coop('serpentine', [0, 0, 0, 1]);
    t = playPhase(t).s;
    hiker(t, 'dot').status = 'passedOut';
    t = run(t, { type: 'debug', op: { kind: 'skipToPhase', phase: 'night' } });
    expect(ids(t)).toEqual(['ash', 'birch', 'cedar']);
    expect(isLastTurn(t)).toBe(true);
  });
});

describe('72 section 3.4: validateAction', () => {
  it('the other player’s hiker is refused with the toast’s words; giving to them is allowed', () => {
    let s = coop('normal');
    expect(validateAction(s, sit('dot'))).toBe('That’s Bo’s hiker.');
    expect(validateAction(s, sit('ash'))).toBeNull();
    s = run(s, {
      type: 'debug',
      op: { kind: 'giveResources', hikerId: 'ash', resources: { wood: 2 } },
    });
    const give: Action = { type: 'give', fromId: 'ash', toId: 'dot', resource: 'wood' };
    expect(validateAction(s, give)).toBeNull();
    s = run(s, give);
    expect(hiker(s, 'dot').inventory.resources.wood).toBe(1);
    // Bo can't give from his own hiker in Ana's turn.
    expect(validateAction(s, { type: 'give', fromId: 'dot', toId: 'ash', resource: 'wood' })).toBe(
      'That’s Bo’s hiker.',
    );
  });

  it('Move All brings only the hikers who are up', () => {
    const s = coop('normal', [0, 0, 1, 1]);
    const all: Action = {
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'L',
      bring: ['birch', 'cedar'],
    };
    expect(validateAction(s, all)).toBe('That’s Bo’s hiker.');
    expect(validateAction(s, { ...all, bring: ['birch'] })).toBeNull();
  });

  it('in Chosen, any hiker but the one who’s up is refused, either player’s', () => {
    const s = run(coop('chosen', [0, 0, 1, 1]), {
      type: 'setDayOrder',
      order: ['cedar', 'ash', 'dot', 'birch'],
    });
    expect(hikerUp(s)?.id).toBe('cedar');
    expect(validateAction(s, sit('ash'))).toBe('It’s Cedar’s turn.');
    expect(validateAction(s, sit('dot'))).toBe('It’s Cedar’s turn.');
    expect(validateAction(s, sit('cedar'))).toBeNull();
  });

  it('a debug action is never refused, and the phase ends only on the last turn', () => {
    const s = coop('normal');
    expect(
      validateAction(s, {
        type: 'debug',
        op: { kind: 'setStats', hikerId: 'dot', stats: { energy: 3 } },
      }),
    ).toBeNull();
    expect(validateAction(s, END)).toBe('Every player takes their turn first.');
    expect(validateAction(run(s, END_TURN), END)).toBeNull();
  });

  it('every action type is sorted: a hiker’s own actions name their hiker', () => {
    const s = coop('normal');
    expect(actorsOf(s, sit('ash'))).toEqual(['ash']);
    expect(actorsOf(s, { type: 'pickUp', carrierId: 'birch', hikerId: 'ash' })).toEqual(['birch']);
    expect(actorsOf(s, { type: 'learnStep', hikerId: 'dot', stepId: 'x' })).toBeNull();
    expect(actorsOf(s, { type: 'buy', hikerId: 'dot', offerId: 'x' })).toBeNull();
    expect(actorsOf(s, { type: 'debug', op: { kind: 'revealMap' } })).toBeNull();
  });

  it('single player has no turns: nothing is refused for them', () => {
    const s = fixtureGame();
    expect(s.coop).toBeUndefined();
    expect(validateAction(s, sit('dot'))).toBeNull();
    expect(validateAction(s, END_TURN)).toBe('Only in pass and play.');
    expect(validateAction(s, { type: 'passDevice', player: 1 })).toBe('Only in pass and play.');
  });
});

describe('72 section 3.1: endTurn and the turn passing by itself', () => {
  it('endTurn: the first player’s turn ends; the last player’s ends the phase', () => {
    let s = coop('normal');
    s = run(s, END_TURN);
    expect(ids(s)).toEqual(['dot']);
    expect(validateAction(s, END_TURN)).toBeNull();
    s = run(s, END_TURN);
    expect([s.phase, ids(s)]).toEqual(['afternoon', ['ash', 'birch', 'cedar']]);
    // Chosen: the last hiker's ends it too.
    let c = run(coop('chosen', [0, 0, 1, 1]), {
      type: 'setDayOrder',
      order: ['dot', 'ash', 'birch', 'cedar'],
    });
    c = run(c, END_TURN, END_TURN, END_TURN);
    expect(hikerUp(c)?.id).toBe('cedar');
    c = run(c, END_TURN);
    expect([c.phase, hikerUp(c)?.id]).toEqual(['afternoon', 'dot']);
  });

  it('a turn passes on by itself when every hiker who’s up has acted, but waits for an open window', () => {
    let s = coop('normal', [0, 0, 1, 1]);
    s = run(s, sit('ash'));
    expect(playerUp(s)).toBe(0);
    s = run(s, sit('birch'));
    expect(playerUp(s)).toBe(1);
    // A move ends Ash's turn at once; a scavenge left open keeps it until it's done.
    let t = coop('normal', [0, 1, 1, 1]);
    t = run(t, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(playerUp(t)).toBe(1);
    let u = coop('normal', [0, 1, 1, 1]);
    place(u, 'ash', 'L', { energy: 10 });
    u = run(u, { type: 'scavenge', hikerId: 'ash' });
    expect([!!u.scavenge, playerUp(u)]).toEqual([true, 0]);
    // While it's open, Bo still can't act.
    expect(validateAction(u, sit('dot'))).toBe('Finish scavenging first.');
  });

  it('the handoff is only a look: passDevice records who holds the device', () => {
    let s = coop('normal');
    expect(s.coop?.holder).toBe(0);
    s = run(s, END_TURN);
    expect([playerUp(s), s.coop?.holder]).toEqual([1, 0]);
    s = run(s, { type: 'passDevice', player: 1 });
    expect(s.coop?.holder).toBe(1);
  });

  it('Sleep All sleeps only the hikers who are up', () => {
    let s = coop('normal', [0, 0, 1, 1]);
    s = run(s, { type: 'debug', op: { kind: 'skipToPhase', phase: 'night' } });
    // Night, Ana's turn: Sleep All sleeps Ash and Birch, and the turn goes to Bo.
    s = run(s, { type: 'sleepAll' });
    expect(s.hikers.map((h) => h.acted)).toEqual([true, true, false, false]);
    expect(playerUp(s)).toBe(1);
  });
});

describe('72 section 3.4: saves', () => {
  it('a pass and play hike round-trips', () => {
    let s = run(coop('chosen', [0, 1, 0, 1]), {
      type: 'setDayOrder',
      order: ['dot', 'ash', 'birch', 'cedar'],
    });
    s = run(s, sit('dot'));
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.coop).toEqual(s.coop);
    expect(back.ok && hikerUp(back.state)?.id).toBe('ash');
  });

  it('an old save loads as single player', () => {
    const s = fixtureGame();
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    old.saveVersion = SAVE_VERSION - 1;
    const back = deserialize(JSON.stringify(old));
    expect(back.ok).toBe(true);
    expect(back.ok && back.state.coop).toBeUndefined();
    expect(back.ok && validateAction(back.state, sit('dot'))).toBeNull();
  });

  it('applyAction keeps the state it was given', () => {
    const s = coop('normal');
    const before = structuredClone(s);
    applyAction(s, END_TURN);
    expect(s).toEqual(before);
  });
});
