/**
 * Dodge's fire walls (56-custom-black-diamond-and-shop.md, section 10.3,
 * and its tests in section 27): a sprite held against a wall loses a heart,
 * then none while it's safe, then another; on normal walls, none. The bot
 * keeps clear of them.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { wallsFor } from '../../ui/challenge/minigameOnTile';
import { MINIGAME_BY_ID } from '../catalog';
import { dodgeBot } from './bot';
import { edges, SPRITE_HALF } from './geometry';
import { effectiveBox, newDodge, step, wallsTouched } from './logic';
import type { DodgeState } from './types';
import { seedRng } from '../../engine/rng';

const D = BALANCE.minigames.dodge;
const F = D.fireWalls;
const ONE = ['finn'];
const DT = 1 / 60;
const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const run = (s: DodgeState, seconds: number, input = { x: 0, y: 0 }) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = step(out, DT, input);
  return out;
};

describe('Dodge’s fire walls (56, section 10.3)', () => {
  it('are on in the Nightmare Lands only, and in MORE SETTINGS', () => {
    expect(wallsFor('nightmareLands')).toBe('fire');
    expect(wallsFor('borealForest')).toBe('normal');
    expect(wallsFor('lavaLands')).toBe('normal');
    const walls = MINIGAME_BY_ID.get('dodge')?.settings.find((x) => x.id === 'walls');
    expect(
      walls && 'options' in walls
        ? walls.options.map((o) => (typeof o === 'number' ? o : o.id))
        : [],
    ).toEqual(['normal', 'fire']);
    expect(newDodge({ animal: 'bees', tier: 3, walls: 'fire' }, ONE, 1).fireWalls).toBe(true);
    expect(newDodge({ animal: 'bees', tier: 3 }, ONE, 1).fireWalls).toBeUndefined();
  });

  it('a sprite held against a wall loses a heart, then none while safe, then another; normal walls none', () => {
    const left = { x: -1, y: 0 };
    const fire = calm(newDodge({ animal: 'bees', tier: 3, walls: 'fire' }, ONE, 1));
    const normal = calm(newDodge({ animal: 'bees', tier: 3 }, ONE, 1));
    const lives = fire.lives.finn!;
    // Long enough to reach the wall, not long enough for the safe time to end twice.
    let s = fire;
    let first = -1;
    for (let t = 0; t < 4 && first < 0; t += DT) {
      s = step(s, DT, left);
      if (s.lives.finn! < lives) first = s.time;
    }
    expect(first).toBeGreaterThan(0);
    expect(s.lives.finn).toBe(lives - F.hearts);
    expect(s.lastHit?.burn).toBe(true);
    // Pushed back in from the wall.
    expect(s.pos.x - SPRITE_HALF.w - edges(effectiveBox(s)).left).toBeGreaterThanOrEqual(
      F.pushPx - 1,
    );
    // While it's safe, pressing on into the wall costs nothing more.
    const safe = run(s, D.safeSec - 0.05, left);
    expect(safe.lives.finn).toBe(lives - F.hearts);
    // Then another.
    const again = run(safe, 1, left);
    expect(again.lives.finn).toBe(lives - 2 * F.hearts);
    // Normal walls: none.
    expect(run(normal, 5, left).lives.finn).toBe(lives);
  });

  it('knows which walls the sprite touches (a corner is two)', () => {
    const s = calm(newDodge({ animal: 'bees', tier: 3, walls: 'fire' }, ONE, 1));
    const e = edges(effectiveBox(s));
    const at = (x: number, y: number) => wallsTouched({ pos: { x, y } }, effectiveBox(s));
    expect(at(e.left + SPRITE_HALF.w, (e.top + e.bottom) / 2)).toEqual({ x: 1, y: 0 });
    expect(at(e.right - SPRITE_HALF.w, e.bottom - SPRITE_HALF.h)).toEqual({ x: -1, y: -1 });
    expect(at((e.left + e.right) / 2, (e.top + e.bottom) / 2)).toEqual({ x: 0, y: 0 });
  });

  it('the bot keeps clear of fire walls', () => {
    let s = newDodge({ animal: 'bees', tier: 3, walls: 'fire' }, ONE, 3);
    const memo: Record<string, unknown> = {};
    const rng = seedRng(5);
    let burns = 0;
    for (let t = 0; t < 12 && !s.over; t += DT) {
      const before = s.lastHit;
      s = step(s, DT, dodgeBot(s, memo, rng, s.time) ?? { x: 0, y: 0 });
      if (s.lastHit !== before && s.lastHit?.burn) burns++;
    }
    expect(burns).toBe(0);
  });
});
