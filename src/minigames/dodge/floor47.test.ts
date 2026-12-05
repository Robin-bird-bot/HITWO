/**
 * Dodge's floors (47-opportunities-and-new-challenges.md, section 9.2): ice
 * for every animal where the biome is icy, and the hot floor in the Lava
 * Lands (48-hikers-games-and-gallery.md, section 6.2): it never stops,
 * bounces off the walls, and bursts on a turn.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ANIMAL_IDS } from './animals';
import { newDodge, step } from './logic';
import type { DodgeState } from './types';

const D = BALANCE.minigames.dodge;
const ONE = ['finn'];
const DT = 1 / 60;
const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const run = (s: DodgeState, seconds: number, input = { x: 0, y: 0 }) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = step(out, DT, input);
  return out;
};
const speed = (s: DodgeState) => Math.hypot(s.vel.x, s.vel.y);

describe('47 section 9.2: ice and hot floors', () => {
  it('every animal plays on ice on an icy floor', () => {
    for (const animal of ANIMAL_IDS) {
      expect(newDodge({ animal, tier: 1, floor: 'ice' }, ONE, 1).ice, animal).toBe(true);
    }
    expect(newDodge({ animal: 'bees', tier: 1 }, ONE, 1).ice).toBe(false);
    expect(newDodge({ animal: 'bees', tier: 1, floor: 'normal' }, ONE, 1).ice).toBe(false);
  });

  it('the hot floor (48, section 6.2): still until the first press, then it never stops', () => {
    const hot = calm(newDodge({ animal: 'bees', tier: 1, floor: 'hot' }, ONE, 1));
    expect(hot.hot).toBe(true);
    // Nothing pressed yet: it waits.
    expect(speed(run(hot, 0.2))).toBe(0);
    const right = { x: 1, y: 0 };
    // A press: at the steady pace at once (no build-up like ice)...
    const going = step(hot, DT, right);
    expect(speed(going)).toBeCloseTo(D.moveSpeed * D.hot.speed);
    // ...and letting go doesn't stop it.
    const later = run(going, 0.1);
    expect(speed(later)).toBeCloseTo(D.moveSpeed * D.hot.speed);
    expect(later.pos.x).toBeGreaterThan(going.pos.x);
  });

  it('it bounces off the walls, and holding the key into the wall doesn’t undo the bounce', () => {
    const hot = calm(newDodge({ animal: 'bees', tier: 1, floor: 'hot' }, ONE, 1));
    const right = { x: 1, y: 0 };
    let s = step(hot, DT, right);
    // Hold right long enough to reach the right wall and come back off it.
    let bounced = false;
    for (let i = 0; i < 60 * 4; i++) {
      s = step(s, DT, right);
      if (s.vel.x < 0) bounced = true;
    }
    expect(bounced).toBe(true);
    expect(s.vel.x).toBeLessThan(0);
    // A bounce isn't a turn: no burst.
    expect(speed(s)).toBeCloseTo(D.moveSpeed * D.hot.speed);
  });

  it('turning gives a burst of ×1.5 for a quarter second; a small change of aim doesn’t', () => {
    const hot = calm(newDodge({ animal: 'bees', tier: 1, floor: 'hot' }, ONE, 1));
    const pace = D.moveSpeed * D.hot.speed;
    let s = run(step(hot, DT, { x: 1, y: 0 }), 0.1);
    // Up: a turn.
    s = step(s, DT, { x: 0, y: -1 });
    expect(speed(s)).toBeCloseTo(pace * D.hot.burst);
    expect(s.vel.y).toBeLessThan(0);
    s = run(s, D.hot.burstSec + 0.05, { x: 0, y: -1 });
    expect(speed(s)).toBeCloseTo(pace);
    // A nudge of a few degrees (a joystick) steers without a burst.
    const nudge = { x: Math.sin(0.15), y: -Math.cos(0.15) };
    const n = step(run(s, 0.05), DT, nudge);
    expect(speed(n)).toBeCloseTo(pace);
  });

  it('ice is unchanged: it slides and slows when let go', () => {
    const ice = calm(newDodge({ animal: 'bees', tier: 1, floor: 'ice' }, ONE, 1));
    const right = { x: 1, y: 0 };
    expect(speed(step(ice, DT, right))).toBeLessThan(D.moveSpeed);
    const going = run(ice, 0.4, right);
    const coasting = run(going, 0.3);
    expect(speed(coasting)).toBeGreaterThan(0);
    expect(speed(coasting)).toBeLessThan(speed(going));
  });
});
