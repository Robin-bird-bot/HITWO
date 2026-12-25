import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { effectContext } from '../../engine/effects';
import { makeItem } from '../../engine/items/make';
import { adjacentTileIds } from '../../engine/map';
import {
  END,
  fixtureGame,
  fixtureHiker,
  hiker,
  place,
  run,
  toNight,
} from '../../engine/test/fixtures';
import {
  actionForKey,
  extraActionFrom,
  ringFit,
  ringPlace,
  wheelActions,
  wheelHint,
} from './wheel';

const W = BALANCE.ui.overhaul.wheel;
const deg = (p: { dx: number; dy: number }) =>
  Math.round((Math.atan2(p.dy, p.dx) * 1800) / Math.PI) / 10;

describe('the round action wheel (42-phase-12e.md, section 9)', () => {
  it('by day: Move, Scavenge, Craft, Tend, Abilities, Sit by the fire, Move all, clockwise', () => {
    const s = fixtureGame();
    const acts = wheelActions(s, hiker(s, 'ash'));
    expect(acts.map((a) => a.id)).toEqual([
      'move',
      'scavenge',
      'craft',
      'tend',
      'abilities',
      'fire',
      'moveAll',
    ]);
    // Move and Scavenge are big, the rest normal.
    expect(acts.filter((a) => a.size === 'big').map((a) => a.id)).toEqual(['move', 'scavenge']);
    expect(acts.filter((a) => a.size !== 'big').every((a) => a.size === 'normal')).toBe(true);
  });

  it('at night: Sleep and Keep Watch big at the top, Sit by the fire normal, the rest small', () => {
    const s = toNight(fixtureGame());
    const acts = wheelActions(s, hiker(s, 'ash'));
    expect(acts.map((a) => a.id)).toEqual([
      'sleep',
      'watch',
      'fire',
      'scavenge',
      'craft',
      'tend',
      'move',
      'moveAll',
    ]);
    expect(acts.map((a) => a.size)).toEqual([
      'big',
      'big',
      'normal',
      'small',
      'small',
      'small',
      'small',
      'small',
    ]);
    expect(acts.map((a) => a.id)).not.toContain('useItem');
  });

  it('sits evenly on a full circle: Move at the top by day, Sleep and Keep Watch at −112.5° and −67.5° at night', () => {
    expect(ringPlace(0, 7, false)).toEqual({ dx: 0, dy: -W.radius });
    const night = Array.from({ length: 8 }, (_, i) => ringPlace(i, 8, true));
    expect(night[0]?.dy).toBeCloseTo(Math.sin((-112.5 * Math.PI) / 180) * W.radius, 1);
    expect(night[0]?.dx).toBeCloseTo(Math.cos((-112.5 * Math.PI) / 180) * W.radius, 1);
    expect(night[1]?.dx).toBeCloseTo(Math.cos((-67.5 * Math.PI) / 180) * W.radius, 1);
    // Clockwise, 45° apart, all on the ring.
    expect(night.map(deg)).toEqual([-112.5, -67.5, -22.5, 22.5, 67.5, 112.5, 157.5, -157.5]);
    for (const p of night) expect(Math.hypot(p.dx, p.dy)).toBeCloseTo(W.radius, 0);
  });

  it('keys 1 to 8 follow the clockwise order', () => {
    const day = fixtureGame();
    const acts = wheelActions(day, hiker(day, 'ash'));
    expect(['1', '2', '5', '6', '7'].map((k) => actionForKey(acts, k)?.id)).toEqual([
      'move',
      'scavenge',
      'abilities',
      'fire',
      'moveAll',
    ]);
    expect(actionForKey(acts, '8')).toBeNull();
    expect(actionForKey(acts, '0')).toBeNull();
    expect(actionForKey(acts, 'x')).toBeNull();
    const night = toNight(fixtureGame());
    const nightActs = wheelActions(night, hiker(night, 'ash'));
    expect(['1', '2', '3', '8'].map((k) => actionForKey(nightActs, k)?.id)).toEqual([
      'sleep',
      'watch',
      'fire',
      'moveAll',
    ]);
    expect(actionForKey(nightActs, '9')).toBeNull();
  });

  it('the map scrolls to fit the ring: nothing to do in the middle, a push near an edge', () => {
    const view = { x: 312, y: 0, w: 912, h: 1000 };
    expect(ringFit({ x: 768, y: 560 }, view)).toEqual({ dx: 0, dy: 0 });
    const top = ringFit({ x: 768, y: 120 }, view);
    expect(top.dx).toBe(0);
    expect(top.dy).toBeGreaterThan(0);
    const corner = ringFit({ x: 330, y: 990 }, view);
    expect(corner.dx).toBeGreaterThan(0);
    expect(corner.dy).toBeLessThan(0);
  });

  it('Move turns gold with FREE MOVE after Hiking Crocs, and its line says when it ends', () => {
    const s = fixtureGame();
    const ash = hiker(s, 'ash');
    ash.inventory.equipped.feet = makeItem(s, 'hikingCrocs');
    expect(wheelActions(s, ash).find((a) => a.id === 'move')?.bonus).toBeUndefined();
    ash.freeMove = { itemId: 'hikingCrocs', day: s.day };
    const move = wheelActions(s, ash).find((a) => a.id === 'move');
    expect(move).toMatchObject({ ready: true, bonus: 'FREE MOVE' });
    expect(move?.text).toBe(
      'Hiking Crocs: one free move that doesn’t use an action. Ends at the end of the day.',
    );
    // Only Move: nothing else is gold.
    expect(
      wheelActions(s, ash)
        .filter((a) => a.bonus)
        .map((a) => a.id),
    ).toEqual(['move']);
  });

  it('Jogging Shoes’ move each phase ends with the phase', () => {
    const s = fixtureGame();
    const ash = hiker(s, 'ash');
    ash.inventory.equipped.feet = makeItem(s, 'joggingShoes');
    expect(wheelActions(s, ash).find((a) => a.id === 'move')?.text).toMatch(
      /^Jogging Shoes: .* Ends at the end of the phase\.$/,
    );
  });

  it('a trait’s free move once a day (Stalker) is gold too, while a tile next to the hiker fits', () => {
    const s = fixtureGame({
      hikers: [fixtureHiker('ash', ['stalker']), fixtureHiker('birch'), fixtureHiker('cedar')],
    });
    const ash = hiker(s, 'ash');
    expect(wheelActions(s, ash).find((a) => a.id === 'move')?.bonus).toBeUndefined();
    const [next] = adjacentTileIds(s.section, ash.tileId);
    place(s, 'birch', next ?? '');
    const move = wheelActions(s, ash).find((a) => a.id === 'move');
    expect(move?.bonus).toBe('FREE MOVE');
    expect(move?.text).toMatch(
      /^Stalker: one move that doesn’t use an action.* Ends at the end of the day\.$/,
    );
  });

  it('an action that came back (an extra action) is named until it’s used', () => {
    let s = fixtureGame();
    const ash = () => hiker(s, 'ash');
    expect(extraActionFrom(s, ash())).toBeUndefined();
    ash().acted = true;
    effectContext(s, ash()).refundAction(ash(), 'Tank Butt III');
    expect(ash().acted).toBe(false);
    expect(extraActionFrom(s, ash())).toBe('Tank Butt III');
    // Used: gone. A new phase: gone too.
    ash().acted = true;
    expect(extraActionFrom(s, ash())).toBeUndefined();
    ash().acted = false;
    s = run(s, END);
    expect(extraActionFrom(s, ash())).toBeUndefined();
  });

  it('Sit by the Fire turns orange while someone on the tile sits there already', () => {
    let s = fixtureGame();
    const fire = () => wheelActions(s, hiker(s, 'ash')).find((a) => a.id === 'fire');
    expect(fire()).toMatchObject({ ready: true, text: 'Sit by the fire.' });
    expect(fire()?.lit).toBeUndefined();
    s = run(s, { type: 'sitByFire', hikerId: 'birch' });
    expect(fire()).toMatchObject({ ready: true, lit: true });
  });

  it('at night, a ready action that costs Energy is purple, but never Sleep or Keep Watch', () => {
    const s = toNight(fixtureGame());
    const acts = wheelActions(s, hiker(s, 'ash'));
    for (const a of acts) {
      if (a.id === 'sleep' || a.id === 'watch') expect(a.nightEnergy).toBeUndefined();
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
});

describe('the line over the wheel', () => {
  const all = (ready: boolean[]) => ready.map((r) => ({ ready: r }));

  it('says to pick while there is something to pick, with the keys on a computer', () => {
    expect(wheelHint(all([true, false, true]), false)).toBe('Pick an action, or press 1 to 3.');
    expect(wheelHint(all([false, true]), true)).toBe('Pick an action.');
  });

  it('with every action gray, points at the reasons instead', () => {
    expect(wheelHint(all([false, false]), false)).toMatch(/Nothing to do right now\. Point/);
    expect(wheelHint(all([false, false]), true)).toMatch(/Nothing to do right now\. Tap/);
  });
});

describe('a plush at Very low Stuffing (56-custom-black-diamond-and-shop.md, section 24)', () => {
  it('Abilities says its traits are off', () => {
    const s = fixtureGame({
      hikers: [{ ...fixtureHiker('ash', ['stoic']), family: 'plush' }, fixtureHiker('birch')],
    });
    const abilities = () => wheelActions(s, hiker(s, 'ash')).find((a) => a.id === 'abilities')!;
    expect(abilities().ready).toBe(true);
    hiker(s, 'ash').stats.energy = BALANCE.plush.veryLow;
    hiker(s, 'ash').stats.appetite = BALANCE.plush.veryLow;
    expect(abilities()).toMatchObject({
      ready: false,
      text: 'Ash’s Stuffing is too low to use their traits.',
    });
  });
});
