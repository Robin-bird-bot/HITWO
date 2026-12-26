/** The pop-up's words with several players (docs/design/88-minigames-online.md). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { MINIGAMES, defaultSettings } from '../catalog';
import { wayOf } from '../online';
import { newSleepingBear } from '../sleepingBear/logic';
import { TIERS, type MinigameSettings, type Tier } from '../types';
import { POPUPS } from './index';
import { TOGETHER_TAG, TOGETHER_WORDS, withPlayers } from './together';
import type { Phrase } from './types';

const text = (p: readonly Phrase[]) => p.map((x) => x.text).join('');
const HIKERS = ['a', 'b', 'c', 'd'];
const deal = (n: number) =>
  Array.from({ length: n }, (_, seat) => ({
    seat,
    hikers: HIKERS.filter((_, k) => k % n === seat),
  }));
const READY = MINIGAMES.filter((m) => POPUPS[m.id]);
const said = (id: string, n: number, tier: Tier = 1) => {
  const info = MINIGAMES.find((m) => m.id === id)!;
  const s = { ...defaultSettings(info), tier, hikers: HIKERS } as MinigameSettings;
  const p = withPlayers(POPUPS[id]!, info, deal(n));
  return { how: text(p.howToPlay(s)), rules: p.rules(s), chips: p.chips(s) };
};

describe('several players', () => {
  it('one player: the pop-up is as on one device', () => {
    for (const info of READY)
      expect(withPlayers(POPUPS[info.id]!, info, deal(1))).toBe(POPUPS[info.id]);
  });

  it('every game everyone’s in at once has a line of its own, and they all lead the rules', () => {
    // TLC Needed says it in How to play, as the co-op games do (below).
    for (const info of READY.filter((m) => !m.pairs)) {
      if (!['side', 'ghost', 'watch'].includes(wayOf(info)))
        expect(TOGETHER_WORDS[info.id], info.id).toBeDefined();
      for (const n of [2, 3, 4])
        for (const tier of TIERS) {
          const { rules, how } = said(info.id, n, tier);
          expect(rules[0]!.when).toBe(TOGETHER_TAG);
          expect(rules.filter((r) => r.when === TOGETHER_TAG)).toHaveLength(1);
          expect(rules.length).toBeLessThanOrEqual(BALANCE.minigames.prepare.ruleLines);
          expect(how).not.toMatch(
            /one hiker at a time|one wave each|one long line|the party’s line/i,
          );
        }
    }
    for (const id of Object.keys(TOGETHER_WORDS)) expect(READY.map((m) => m.id)).toContain(id);
  });

  it('nobody waits for a turn where everyone’s in it at once', () => {
    for (const info of READY) {
      const { chips } = said(info.id, 2);
      if (['live', 'hostWorld', 'side', 'ghost'].includes(wayOf(info))) {
        expect(chips, info.id).not.toContain('ONE AT A TIME');
        expect(chips, info.id).not.toContain('TAKE TURNS');
      }
      expect(new Set(chips).size).toBe(chips.length);
    }
    expect(said('emberWatch', 2).chips).toContain('EVERYONE AT ONCE');
    expect(said('minefield', 2).chips).toContain('TAKE TURNS');
    expect(said('thinIce', 2).chips).toContain('ONE AT A TIME');
  });

  it('TLC Needed: on two devices one has it and the other the manual (98, section 6)', () => {
    const [alone, two] = [said('tlcNeeded', 1, 3), said('tlcNeeded', 2, 3)];
    expect(alone.how).toContain('Open it up and fix every part');
    expect(alone.rules.map((r) => text(r.text)).join()).toContain('OPEN THE MANUAL takes');
    expect(two.how).toContain('One of you has it open; the other has the Repair Manual.');
    expect(two.rules.map((r) => text(r.text)).join()).not.toContain('OPEN THE MANUAL');
    expect(two.chips).toContain('TWO DEVICES');
    // TAB switches on one device only.
    const info = MINIGAMES.find((m) => m.id === 'tlcNeeded')!;
    const keys = (n: number) => {
      const s = { ...defaultSettings(info), tier: 3 } as MinigameSettings;
      return withPlayers(POPUPS.tlcNeeded!, info, deal(n))
        .controls.filter((c) => c.onlyIf?.(s) ?? true)
        .map((c) => c.action);
    };
    expect(keys(1)).toEqual(['FIX', 'SWITCH', 'TURN PAGES']);
    expect(keys(2)).toEqual(['FIX', 'TURN PAGES']);
  });

  it('what’s swapped is what the game says', () => {
    for (const [id, w] of Object.entries(TOGETHER_WORDS)) {
      if (!w.swap) continue;
      const info = MINIGAMES.find((m) => m.id === id)!;
      for (const tier of TIERS)
        expect(text(POPUPS[id]!.howToPlay({ ...defaultSettings(info), tier })), id).toContain(
          w.swap[0],
        );
    }
  });

  it('the clock is for whoever has the most to do', () => {
    const { fallenBranch: F, sleepingBear: S } = BALANCE.minigames;
    const sec = (logs: number) => `${F.startSec + F.tiers[1].logSec * logs} SECONDS`;
    // Two share one saw; four, two saws; three: the one alone has the most.
    expect(said('fallenBranch', 2).chips).toContain(sec(4));
    expect(said('fallenBranch', 4).chips).toContain(sec(2));
    // Two lines of two sneak at once.
    const chip = said('sleepingBear', 2).chips[0];
    expect(chip).toBe(`${S.tiers[1].secPerHiker * 2} SECONDS`);
    const game = newSleepingBear(
      { tier: 1, seats: { a: 0, b: 1, c: 0, d: 1 } } as never,
      HIKERS,
      3,
    );
    expect(chip).toBe(`${game.clock} SECONDS`);
  });
});
