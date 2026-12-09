/**
 * Learning the next tier by crafting, on screen (58-game-text.md, "Learning to
 * craft a tier"; 58-hikers-unlocks-and-crafters.md, section 12.2): the craft
 * tab's count, the banner and the trail log line.
 */
import { describe, expect, it } from 'vitest';
import { countCraftedTier } from '../../engine/items/learnTier';
import { fixtureGame, hiker, run } from '../../engine/test/fixtures';
import { describeLog } from '../log/describeLog';
import { learnedSince, tierLearnedBanner, tierLearnedLog, tierProgressWords } from './craftWords';

describe('the craft tab’s count toward the next tier', () => {
  it('TOOLS · 3 OF 5 TO TIER II, then the next tier, and TOOLS · TIER IV at the top', () => {
    const s = fixtureGame({ seed: 3 });
    const ash = hiker(s, 'ash');
    expect(tierProgressWords(s, ash, 'tool')).toBe('TOOLS · 0 OF 5 TO TIER II');
    ash.crafted = { tool: { 1: 3 } };
    expect(tierProgressWords(s, ash, 'tool')).toBe('TOOLS · 3 OF 5 TO TIER II');
    expect(tierProgressWords(s, ash, 'shelter')).toBe('SHELTERS · 0 OF 5 TO TIER II');
    ash.crafted = { tool: { 1: 7, 2: 1 } };
    expect(tierProgressWords(s, ash, 'tool')).toBe('TOOLS · 1 OF 5 TO TIER III');
    ash.crafted = { tool: { 1: 5, 2: 5, 3: 5 } };
    expect(tierProgressWords(s, ash, 'tool')).toBe('TOOLS · TIER IV');
    // Trinkets roll their tier: no count.
    expect(tierProgressWords(s, ash, 'trinket')).toBeUndefined();
  });

  it('counts at the hiker’s own tier, not the Workbench’s', () => {
    const s = run(fixtureGame({ seed: 5 }), {
      type: 'debug',
      op: { kind: 'openStation', themeId: 'businessman' },
    });
    expect(tierProgressWords(s, hiker(s, 'ash'), 'food')).toBe('FOOD · 0 OF 5 TO TIER II');
  });
});

describe('the banner and the trail log', () => {
  it('words from 58-game-text.md', () => {
    expect(tierLearnedBanner('Ash', 'tool', 2)).toBe('Ash learned to craft Tier II tools!');
    expect(tierLearnedBanner('Ash', 'clothes', 3)).toBe('Ash learned to craft Tier III clothes!');
    expect(tierLearnedLog('Ash', 'tool', 2, 5)).toBe(
      'Ash has crafted 5 Tier I tools, and can now craft them at Tier II.',
    );
    expect(tierLearnedLog('Ash', 'shelter', 4, 5)).toBe(
      'Ash has crafted 5 Tier III shelters, and can now craft them at Tier IV.',
    );
  });

  it('the fifth Tier I tool shows the banner after the craft and logs the line', () => {
    const s = fixtureGame({ seed: 3 });
    const ash = hiker(s, 'ash');
    for (let i = 0; i < 4; i++) countCraftedTier(s, ash, 'tool', 1);
    const from = s.nextEventId;
    expect(learnedSince(s, from, 'ash')).toBeUndefined();
    countCraftedTier(s, ash, 'tool', 1);
    expect(learnedSince(s, from, 'ash')).toBe(`${ash.name} learned to craft Tier II tools!`);
    expect(learnedSince(s, from, 'bea')).toBeUndefined();
    expect(describeLog(s, 50).map((l) => l.text)).toContain(
      `${ash.name} has crafted 5 Tier I tools, and can now craft them at Tier II.`,
    );
  });
});
