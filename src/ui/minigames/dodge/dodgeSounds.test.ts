import { describe, expect, it } from 'vitest';
import { known } from '../../../audio/testManifest';
import { BALANCE } from '../../../config/balance';
import { dodgeFrameSounds, PART_SOUND } from './dodgeSounds';

const piece = (kind: string, activeAt: number, warnAt = activeAt, child?: true) => ({
  kind,
  warnAt,
  activeAt,
  ...(child ? { child } : {}),
});
const frame = (
  time: number,
  parts: ReturnType<typeof piece>[],
  rounds = [{ no: 1 }],
  over = false,
) => ({
  time,
  parts,
  rounds,
  over,
});

describe('Dodge’s sounds (36-phase-12b.md, section 11)', () => {
  it('plays each piece’s sound once when it goes live, even with two at once', () => {
    for (const [kind, id] of Object.entries(PART_SOUND)) {
      const parts = [piece(kind, 1), piece(kind, 1, 1, true)];
      const { sounds } = dodgeFrameSounds(frame(0.9, parts), frame(1.05, parts), -Infinity);
      expect(sounds.filter((s) => s === id)).toHaveLength(1);
      // Not again on the next frame.
      expect(
        dodgeFrameSounds(frame(1.05, parts), frame(1.2, parts), -Infinity).sounds,
      ).not.toContain(id);
    }
  });

  it('every sound in the table is in the manifest', () => {
    const ids = new Set([
      ...Object.values(PART_SOUND),
      'dodge.warn',
      'dodge.roundClear',
      'dodge.herd',
    ]);
    expect([...ids].filter((id) => !known(id))).toEqual([]);
  });

  it('keeps missiles silent', () => {
    const parts = [piece('missile', 1, 0.5), piece('missile', 1, 0.5)];
    expect(dodgeFrameSounds(frame(0.4, parts), frame(0.6, parts), -Infinity).sounds).toEqual([]);
    expect(dodgeFrameSounds(frame(0.9, parts), frame(1.1, parts), -Infinity).sounds).toEqual([]);
  });

  it('warns when a danger zone shows, at most every 0.4 s', () => {
    const gap = BALANCE.audio.dodge.warnGapSec;
    const parts = [piece('claws', 2, 1), piece('flame', 3, 1.1)];
    const first = dodgeFrameSounds(frame(0.95, parts), frame(1.05, parts), -Infinity);
    expect(first.sounds).toContain('dodge.warn');
    const soon = dodgeFrameSounds(frame(1.05, parts), frame(1.15, parts), first.warnedAt);
    expect(soon.sounds).not.toContain('dodge.warn');
    expect(1.15 - first.warnedAt).toBeLessThan(gap);
  });

  it('cheers an attack the party got through, not the end of the game', () => {
    const ended = dodgeFrameSounds(
      frame(5, [], [{ no: 1 }, { no: 2 }]),
      frame(5.1, [], [{ no: 2 }]),
      0,
    );
    expect(ended.sounds).toEqual(['dodge.roundClear']);
    const over = dodgeFrameSounds(frame(5, [], [{ no: 1 }]), frame(5.1, [], [], true), 0);
    expect(over.sounds).toEqual([]);
  });
});
