/** The way back into an online hike (87-online-co-op.md, section 7): the code, for a day, by pass. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { forgetRoom, keepRoom, keptRoom, REJOIN_KEY } from './rejoin';
import { memoryStorage } from './test/memoryStorage';

const HOUR = 3_600_000;
const T0 = 1_000 * HOUR;

describe('the way back into an online hike', () => {
  it('keeps the code for a day, by pass', () => {
    const storage = memoryStorage();
    keepRoom(storage, 'mom', 'MAPLE 24', T0);
    keepRoom(storage, 'finn', 'OTTER 17', T0 + HOUR);
    expect(keptRoom(storage, 'mom', T0 + 2 * HOUR)).toEqual({ word: 'MAPLE', n: 24 });
    expect(keptRoom(storage, 'finn', T0 + 2 * HOUR)).toEqual({ word: 'OTTER', n: 17 });
    expect(keptRoom(storage, 'wyatt', T0)).toBeNull();
    const late = T0 + BALANCE.online.rejoinHours * HOUR;
    expect(keptRoom(storage, 'mom', late)).toBeNull();
    expect(keptRoom(storage, 'finn', late)).not.toBeNull();
  });

  it('is gone once the hike is over, and reads anything broken as nothing', () => {
    const storage = memoryStorage();
    keepRoom(storage, 'mom', 'MAPLE 24', T0);
    forgetRoom(storage, 'mom', T0);
    expect(keptRoom(storage, 'mom', T0)).toBeNull();
    expect(storage.data.has(REJOIN_KEY)).toBe(false);
    for (const bad of ['{', '[]', '{"mom":3}', '{"mom":{"code":"??","at":1}}']) {
      storage.data.set(REJOIN_KEY, bad);
      expect(keptRoom(storage, 'mom', 2)).toBeNull();
    }
    expect(keptRoom(undefined, 'mom', T0)).toBeNull();
  });
});
