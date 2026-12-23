/** The burst into nature after the Woods Monster's Dodge (84, section 3.3). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame } from '../../engine/test/fixtures';
import { AbundanceCard } from '../panels/TopBar';
import { holdAbundance } from '../panels/shownAbundance';
import { CapsPill } from '../simple/SimpleTop';
import { bitKinds, burstEnds, burstLevel, burstPlan } from './burstPlan';

const B = BALANCE.woodsMonster.burst;
const failed = [
  { hikerId: 'mom', abundance: 4 },
  { hikerId: 'ellie', abundance: 4 },
  { hikerId: 'finn', abundance: 2 },
];
afterEach(() => holdAbundance(null));

describe('84 §3.3: the burst into nature', () => {
  it('one hiker after another, [0.6] s apart; the bar steps up as each one’s leaves land', () => {
    expect(B.everySec).toBe(0.6);
    const plan = burstPlan({ failed, from: 10 });
    expect(plan.map((p) => p.hikerId)).toEqual(['mom', 'ellie', 'finn']);
    expect(plan[1]!.at - plan[0]!.at).toBeCloseTo(0.6);
    expect(plan[2]!.at - plan[1]!.at).toBeCloseTo(0.6);
    expect(plan.map((p) => p.level)).toEqual([14, 18, 20]);
    expect(burstLevel(plan, 10, 0)).toBe(10);
    expect(burstLevel(plan, 10, plan[0]!.lands)).toBe(14);
    expect(burstLevel(plan, 10, plan[1]!.lands - 0.01)).toBe(14);
    expect(burstLevel(plan, 10, burstEnds(plan))).toBe(20);
    // Everyone is back before it's over.
    for (const p of plan) expect(burstEnds(plan)).toBeGreaterThanOrEqual(p.done);
  });

  it('leaves, with a few petals and sprouts', () => {
    const kinds = bitKinds(B.bits);
    const count = (k: string) => kinds.filter((x) => x === k).length;
    expect(count('leaf')).toBeGreaterThan(count('petal') + count('sprout'));
    expect(count('petal')).toBeGreaterThan(0);
    expect(count('sprout')).toBeGreaterThan(0);
    expect(B.bitsLighter).toBeLessThan(B.bits);
  });

  it('both Abundance bars wait for the leaves', () => {
    const s = fixtureGame();
    s.abundance = 14;
    const bars = () =>
      [AbundanceCard, CapsPill].map((C) => renderToStaticMarkup(createElement(C, { state: s })));
    for (const html of bars()) expect(html).toContain('aria-valuenow="14"');
    holdAbundance(6);
    for (const html of bars()) expect(html).toContain('aria-valuenow="6"');
    holdAbundance(null);
    for (const html of bars()) expect(html).toContain('aria-valuenow="14"');
  });
});
