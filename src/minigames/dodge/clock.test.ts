/** Dodge's clock (88-minigames-online.md, section 2): the same steps whatever the screen draws. */
import { describe, expect, it } from 'vitest';
import { FIXED, MOST_STEPS, run } from './clock';
import { newDodge } from './logic';
import { playTogether } from './together';

const still = { x: 0, y: 0 };
const alone = () => newDodge({ animal: 'bees', tier: 4 }, ['ash'], 9);
const together = () => playTogether(alone(), { seed: 9, me: 0, seats: [0, 1] });

describe('Dodge’s clock', () => {
  it('two screens at different speeds are at the same place after the same time', () => {
    let slow = together();
    let fast = together();
    for (let i = 0; i < 40; i++) slow = run(slow, 12, still);
    for (let i = 0; i < 240; i++) fast = run(fast, 2, still);
    expect(slow).toEqual(fast);
  });

  it('catching up, nothing it didn’t show hurts the hiker', () => {
    const hearts = (g: ReturnType<typeof alone>) => g.lives.ash!;
    // Long enough at Tier IV that someone standing still is hit.
    const seen = Array.from({ length: 40 }).reduce<ReturnType<typeof alone>>(
      (g) => run(g, 24, still),
      together(),
    );
    expect(hearts(seen)).toBeLessThan(hearts(together()));
    // 8 seconds behind, 2 at a time.
    let behind = together();
    for (let k = 4; k > 0; k--) behind = run(behind, MOST_STEPS, still, MOST_STEPS * k);
    expect(hearts(behind)).toBe(hearts(together()));
    // The game itself moved on, as far as it was behind.
    expect(behind.time).toBeCloseTo(8);
  });

  it('on one device a slow screen still counts', () => {
    const a = run(alone(), MOST_STEPS, still);
    let b = alone();
    for (let i = 0; i < MOST_STEPS; i++) b = run(b, 1, still);
    expect(a).toEqual(b);
    expect(MOST_STEPS * FIXED).toBeCloseTo(2);
  });
});
