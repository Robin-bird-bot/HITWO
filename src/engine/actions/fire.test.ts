/** Sit by the Fire (39-phase-12c.md, section 22). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../applyAction';
import { makeItem } from '../items/make';
import { fixtureGame, hiker, place, run, toNight } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { fireLitOn } from './fire';

const sit = (hikerId: string): Action => ({ type: 'sitByFire', hikerId });
const morale = (s: GameState, id: string) => hiker(s, id).stats.morale;

/** Everyone on T at Morale 5. */
function game(): GameState {
  const s = fixtureGame();
  for (const id of ['ash', 'birch', 'cedar', 'dot']) place(s, id, 'T', { morale: 5 });
  return s;
}

describe('Sit by the Fire', () => {
  it('works any phase, costs nothing, and uses the hiker’s action', () => {
    let s = game();
    s = run(s, sit('ash'));
    expect(hiker(s, 'ash')).toMatchObject({ acted: true, byFire: true });
    expect(hiker(s, 'ash').stats).toMatchObject({ energy: 10, appetite: 10 });
    expect(validateAction(s, sit('ash'))).toMatch(/already/);
    expect(validateAction(toNight(game()), sit('ash'))).toBeNull();
  });

  it('1 hiker alone gains nothing', () => {
    const s = run(game(), sit('ash'));
    expect(morale(s, 'ash')).toBe(5);
    expect(fireLitOn(s, 'T')).toBe(true);
  });

  it('2 gain 1 each, the moment the second sits; a third who joins gains 1', () => {
    let s = run(game(), sit('ash'), sit('birch'));
    expect(morale(s, 'ash')).toBe(5 + BALANCE.sitByFire.morale);
    expect(morale(s, 'birch')).toBe(5 + BALANCE.sitByFire.morale);
    s = run(s, sit('cedar'));
    expect(morale(s, 'cedar')).toBe(5 + BALANCE.sitByFire.morale);
    // The first two don't gain again.
    expect(morale(s, 'ash')).toBe(5 + BALANCE.sitByFire.morale);
    expect(s.log.findLast((e) => e.kind === 'satByFire')).toMatchObject({ cheered: ['cedar'] });
  });

  it('only on the same tile, and the fire goes out at the end of the phase', () => {
    let s = game();
    place(s, 'birch', 'L', { morale: 5 });
    s = run(s, sit('ash'), sit('birch'));
    expect(morale(s, 'ash')).toBe(5);
    s = run(s, { type: 'endPhase' });
    expect(hiker(s, 'ash').byFire).toBeUndefined();
    expect(fireLitOn(s, 'T')).toBe(false);
  });

  it('a Substitute Friend works alone', () => {
    let s = game();
    hiker(s, 'ash').inventory.equipped.gear = makeItem(s, 'substituteFriend', { quality: 3 });
    s = run(s, sit('ash'));
    expect(morale(s, 'ash')).toBe(5 + BALANCE.sitByFire.morale);
  });

  it('Fire Kindling adds its amount for everyone gaining by the fire on its tile this phase', () => {
    let s = game();
    const kindling = makeItem(s, 'fireKindling', { quality: 3 });
    hiker(s, 'dot').inventory.bag.push(kindling);
    s = run(s, { type: 'useItem', hikerId: 'dot', itemUid: kindling.uid, targetId: 'dot' });
    s = run(s, sit('ash'), sit('birch'));
    // [1–3] at Quality 3: 2 more.
    expect(morale(s, 'ash')).toBe(5 + BALANCE.sitByFire.morale + 2);
    expect(morale(s, 'birch')).toBe(5 + BALANCE.sitByFire.morale + 2);
  });

  it('keeps its +1 XP', () => {
    const s = run(game(), sit('ash'));
    expect(s.log.some((e) => e.kind === 'xp' && e.source === 'fire')).toBe(true);
  });
});
