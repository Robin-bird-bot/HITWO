/** The Woods Monster's fire is candle flames (84-woods-monster-entrance-gift-and-song.md, section 5.3). */
import { describe, expect, it } from 'vitest';
import '../../../minigames/dodge/logic';
import { BALANCE } from '../../../config/balance';
import { flameFrame } from './parts/MonsterParts';

describe('84 §5.3: candle flames', () => {
  const sec = BALANCE.minigames.dodge.fire.frameSec;

  it('draw flame-1 and flame-2 in turn; the first, still, under Reduced Motion', () => {
    const files = Array.from({ length: 4 }, (_, i) => flameFrame((i + 0.5) * sec, false));
    expect(files).toEqual(['flame-1.png', 'flame-2.png', 'flame-1.png', 'flame-2.png']);
    for (let i = 0; i < 6; i++) expect(flameFrame(i * sec, true)).toBe('flame-1.png');
  });
});
