import { describe, expect, it } from 'vitest';
import { fixtureGame, hiker, run, toNight } from '../../engine/test/fixtures';
import { actionForKey, wheelActions } from './wheel';

describe('the action wheel (35-ui-overhaul.md, section 4)', () => {
  it('shows seven actions by day: Sit by the Fire works any phase (Phase 12c)', () => {
    const s = fixtureGame();
    const acts = wheelActions(s, hiker(s, 'ash'));
    expect(acts.map((a) => a.id)).toEqual([
      'move',
      'moveAll',
      'scavenge',
      'craft',
      'tend',
      'fire',
      'abilities',
    ]);
  });

  it('Sit by the Fire turns orange while someone on the tile sits there already', () => {
    let s = fixtureGame();
    const fire = () => wheelActions(s, hiker(s, 'ash')).find((a) => a.id === 'fire');
    expect(fire()).toMatchObject({ ready: true, text: 'Sit by the fire.' });
    expect(fire()?.lit).toBeUndefined();
    s = run(s, { type: 'sitByFire', hikerId: 'birch' });
    expect(fire()).toMatchObject({ ready: true, lit: true });
  });

  it('at night: Sleep, Watch and Sit by the fire on top; the rest below (39-phase-12c.md, #16)', () => {
    const s = toNight(fixtureGame());
    const acts = wheelActions(s, hiker(s, 'ash'));
    expect(acts.filter((a) => a.half === 'top').map((a) => a.id)).toEqual([
      'sleep',
      'watch',
      'fire',
    ]);
    expect(acts.filter((a) => a.half === 'bottom').map((a) => a.id)).toEqual([
      'scavenge',
      'craft',
      'tend',
      'move',
      'moveAll',
      'useItem',
    ]);
  });

  it('at night, a ready action that costs Energy is purple, but never Sleep or Keep Watch', () => {
    const s = toNight(fixtureGame());
    const acts = wheelActions(s, hiker(s, 'ash'));
    for (const a of acts) {
      if (a.id === 'sleep' || a.id === 'watch' || a.id === 'useItem')
        expect(a.nightEnergy).toBeUndefined();
      else if (a.ready) expect(a.nightEnergy).toBe(true);
    }
    expect(acts.some((a) => a.nightEnergy)).toBe(true);
  });

  it('says why a blocked action can’t be done, and puts the cost on a ready one', () => {
    const s = fixtureGame();
    const acts = wheelActions(s, hiker(s, 'ash'));
    for (const a of acts) {
      expect(a.text.length).toBeGreaterThan(0);
      if (!a.ready) expect(a.cost).toBeNull();
    }
    expect(acts.find((a) => a.id === 'craft')?.cost).toEqual({ text: '−1', icon: 'zap' });
    expect(acts.find((a) => a.id === 'moveAll')?.cost).toEqual({
      text: '−1 each',
      icon: 'utensils',
    });
    expect(acts.find((a) => a.id === 'move')?.cost).toEqual({ text: 'Free' });
    expect(acts.find((a) => a.id === 'tend')?.ready).toBe(false);
    // Once the hiker has acted, everything says so.
    const after = structuredClone(s);
    hiker(after, 'ash').acted = true;
    const blocked = wheelActions(after, hiker(after, 'ash')).filter((a) => a.id !== 'abilities');
    expect(blocked.every((a) => !a.ready && a.text.length > 0)).toBe(true);
  });

  it('presses the right button with keys 1 to 6', () => {
    const s = fixtureGame();
    const acts = wheelActions(s, hiker(s, 'ash'));
    expect(actionForKey(acts, '1')?.id).toBe('move');
    expect(actionForKey(acts, '3')?.id).toBe('scavenge');
    expect(actionForKey(acts, '6')?.id).toBe('fire');
    expect(actionForKey(acts, '7')?.id).toBe('abilities');
    expect(actionForKey(acts, '8')).toBeNull();
    expect(actionForKey(acts, '0')).toBeNull();
    expect(actionForKey(acts, 'x')).toBeNull();
  });
});
