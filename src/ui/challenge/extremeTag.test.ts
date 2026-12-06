import { describe, expect, it } from 'vitest';
import { extremeTag } from './extremeTag';

describe('the extreme tag', () => {
  it('reads EXTREME · +n TIERS on an extreme space only', () => {
    expect(extremeTag({ special: 'extreme', extraTiers: 2 })).toBe('EXTREME · +2 TIERS');
    expect(extremeTag({ special: 'extreme', extraTiers: 4 })).toBe('EXTREME · +4 TIERS');
    expect(extremeTag({ special: 'extreme', extraTiers: 1 })).toBe('EXTREME · +1 TIER');
    expect(extremeTag({ special: 'extreme', extraTiers: 0 })).toBe('EXTREME');
    expect(extremeTag({ special: 'challenge' })).toBeUndefined();
    expect(extremeTag(undefined)).toBeUndefined();
  });
});
