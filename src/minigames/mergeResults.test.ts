/** One result from each player's own (88-minigames-online.md, section 1). */
import { describe, expect, it } from 'vitest';
import { passFailResult } from './lineup';
import { mergeResults } from './mergeResults';

describe('mergeResults', () => {
  it('keeps who passed and failed, in the order they played', () => {
    const ana = passFailResult(['ash', 'birch'], (id) => id === 'ash');
    const bo = passFailResult(['cedar'], () => true);
    const all = mergeResults([ana, bo]);
    expect(all.safe).toEqual(['ash', 'cedar']);
    expect(all.hit.map((h) => h.hikerId)).toEqual(['birch']);
    expect(all.order).toEqual(['ash', 'birch', 'cedar']);
    expect(all.wording).toBe('passed-failed');
  });

  it('adds up what each player won, paid and found', () => {
    const all = mergeResults([
      { safe: ['ash'], hit: [], wins: { ash: { caps: 2 } }, found: { ash: ['fur'] } },
      { safe: ['cedar'], hit: [], wins: { cedar: { morale: 1 } }, pays: { cedar: { energy: 1 } } },
    ]);
    expect(all.wins).toEqual({ ash: { caps: 2 }, cedar: { morale: 1 } });
    expect(all.pays).toEqual({ cedar: { energy: 1 } });
    expect(all.found).toEqual({ ash: ['fur'] });
  });

  it('is clean only when everyone was, and a block stays only when nobody got past', () => {
    const clean = { safe: ['ash'], hit: [], clean: true as const };
    expect(mergeResults([clean, clean]).clean).toBe(true);
    expect(mergeResults([clean, { safe: ['cedar'], hit: [] }]).clean).toBeUndefined();
    const stuck = { moveOn: [], goBack: ['ash'], stays: true };
    const past = { moveOn: ['cedar'], goBack: [], stays: false };
    const both = mergeResults([
      { safe: [], hit: [{ hikerId: 'ash', round: 0 }], passing: stuck },
      { safe: ['cedar'], hit: [], passing: past },
    ]);
    expect(both.passing).toEqual({ moveOn: ['cedar'], goBack: ['ash'], stays: false });
  });
});
