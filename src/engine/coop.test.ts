/**
 * Pass and play's turns (72-pass-and-play.md, sections 3 and 9; Chosen gone
 * and Move all across players in 74, sections 1.1 and 1.2): who acts in each
 * phase in each order, the turn checks, endTurn, the turn passing by itself,
 * and saves.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { applyAction, validateAction } from './applyAction';
import { actorsOf, isLastTurn, playerUp, upHikers, type CoopOrder, type PlayerIndex } from './coop';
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

/** Every hiker who's up sits by the fire, DONE after each turn, then the phase ends; who was up each turn. */
function playPhase(s: GameState): { s: GameState; turns: string[][] } {
  const turns: string[][] = [];
  for (let guard = 0; guard < 8; guard++) {
    const up = upHikers(s);
    turns.push(up.map((h) => h.id));
    const last = isLastTurn(s);
    for (const h of up) if (!h.acted) s = run(s, sit(h.id));
    if (last) break;
    s = run(s, END_TURN);
  }
  return { s: run(s, END), turns };
}

describe('72 section 3.2: the two orders', () => {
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

  it('74 section 1.2: Move all can bring the other player’s hikers; they use their action', () => {
    let s = coop('normal', [0, 0, 1, 1]);
    const all: Action = {
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'L',
      bring: ['birch', 'cedar'],
    };
    // Only the mover is checked against the turn: Bo said yes at the question.
    expect(actorsOf(s, all)).toEqual(['ash']);
    expect(validateAction(s, all)).toBeNull();
    s = run(s, all);
    expect(['ash', 'birch', 'cedar'].map((id) => hiker(s, id).tileId)).toEqual(['L', 'L', 'L']);
    expect(['ash', 'birch', 'cedar', 'dot'].map((id) => hiker(s, id).acted)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    // Bo's turn after Ana's DONE, with only Dot left to act.
    s = run(s, END_TURN);
    expect([playerUp(s), ids(s)]).toEqual([1, ['cedar', 'dot']]);
  });

  it('a plain move of the other player’s hiker is still refused, and so is their Move all', () => {
    const s = coop('normal', [0, 0, 1, 1]);
    expect(validateAction(s, { type: 'move', hikerId: 'cedar', toTileId: 'L' })).toBe(
      'That’s Bo’s hiker.',
    );
    expect(
      validateAction(s, { type: 'moveAll', hikerId: 'cedar', toTileId: 'L', bring: ['ash'] }),
    ).toBe('That’s Bo’s hiker.');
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
    // A step is learned with its hiker's player's own points (97, section 7).
    expect(actorsOf(s, { type: 'learnStep', hikerId: 'dot', stepId: 'x' })).toEqual(['dot']);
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

describe('72 section 3.1: endTurn, and when a turn passes on', () => {
  const waits = BALANCE.coop.turnWaits;
  afterEach(() => void (BALANCE.coop.turnWaits = waits));

  it('endTurn: the first player’s turn ends; the last player’s ends the phase', () => {
    let s = coop('normal');
    s = run(s, END_TURN);
    expect(ids(s)).toEqual(['dot']);
    expect(validateAction(s, END_TURN)).toBeNull();
    s = run(s, END_TURN);
    expect([s.phase, ids(s)]).toEqual(['afternoon', ['ash', 'birch', 'cedar']]);
  });

  it('97 section 3.1: a turn whose hikers have all acted waits for its DONE', () => {
    let s = coop('normal', [0, 0, 1, 1]);
    s = run(s, sit('ash'), sit('birch'));
    expect([playerUp(s), isLastTurn(s)]).toEqual([0, false]);
    // Its hikers can still do what's free, and the other player's can't act yet.
    expect(validateAction(s, sit('cedar'))).not.toBeNull();
    s = run(s, END_TURN);
    expect(playerUp(s)).toBe(1);
    // The last turn ends the phase, as before.
    s = run(s, sit('cedar'), sit('dot'));
    expect([playerUp(s), s.phase, isLastTurn(s)]).toEqual([1, 'morning', true]);
  });

  it('a DONE passes over a player with nobody left to act', () => {
    const s = coop('serpentine', [0, 0, 1, 1]);
    for (const h of s.hikers) if (s.coop!.owner[h.id] === 1) h.status = 'passedOut';
    expect(isLastTurn(s)).toBe(true);
    expect(run(s, sit('ash'), sit('birch'), END_TURN).phase).toBe('afternoon');
  });

  it('with the old rule on, a turn passes on by itself, but waits for an open window', () => {
    BALANCE.coop.turnWaits = false;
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
    // Night, Ana's turn: Sleep All sleeps Ash and Birch, and DONE sends the turn to Bo.
    s = run(s, { type: 'sleepAll' });
    expect(s.hikers.map((h) => h.acted)).toEqual([true, true, false, false]);
    expect(playerUp(run(s, END_TURN))).toBe(1);
  });
});

describe('72 section 3.4: saves', () => {
  it('a pass and play hike round-trips', () => {
    let s = coop('serpentine', [0, 1, 0, 1]);
    s = run(s, sit('ash'), sit('cedar'), END_TURN);
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.coop).toEqual(s.coop);
    expect(back.ok && ids(back.state)).toEqual(['birch', 'dot']);
  });

  /** A save from before 74 (version 68) in Chosen: the day's order and the place in it. */
  function chosenSave(
    order: string[],
    place: number,
    acted: string[],
    orderDay: number | undefined,
  ): string {
    const raw = JSON.parse(serialize(coop('normal', [0, 0, 1, 1]))) as {
      saveVersion: number;
      coop: Record<string, unknown>;
      hikers: { id: string; acted: boolean }[];
    };
    raw.saveVersion = 68;
    raw.coop = { ...raw.coop, order: 'chosen', dayOrder: order, place, orderDay };
    for (const h of raw.hikers) h.acted = acted.includes(h.id);
    return JSON.stringify(raw);
  }

  it('74 section 1.1: a Chosen hike loads as Normal, on the turn of the hiker who was up', () => {
    // Ash acted, then Cedar (Bo's) was up: Bo's turn, and Ana's Birch still gets hers.
    const back = deserialize(chosenSave(['ash', 'cedar', 'birch', 'dot'], 1, ['ash'], 1));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.state.saveVersion).toBe(SAVE_VERSION);
    const c = back.state.coop!;
    expect([c.order, c.turn.player, c.turn.first]).toEqual(['normal', 1, 1]);
    expect(c).not.toHaveProperty('dayOrder');
    expect(c).not.toHaveProperty('orderDay');
    expect(c).not.toHaveProperty('place');
    const r = playPhase(back.state);
    expect(r.turns).toEqual([
      ['cedar', 'dot'],
      ['ash', 'birch'],
    ]);
    expect(r.s.phase).toBe('afternoon');
    // From the next phase on, plain Normal: Ana first.
    expect(playerUp(r.s)).toBe(0);
  });

  it('a Chosen morning still waiting for its order loads on player 1’s turn', () => {
    const back = deserialize(chosenSave([], 0, [], undefined));
    expect(back.ok && back.state.coop?.turn).toMatchObject({ player: 0, first: 0 });
    expect(back.ok && ids(back.state)).toEqual(['ash', 'birch']);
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
