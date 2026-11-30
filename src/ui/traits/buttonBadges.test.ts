/** Trait buttons at the top of the inventory panel (39-phase-12c.md, #9). */
import { describe, expect, it } from 'vitest';
import { hiker, run, trailGame } from '../../engine/test/fixtures';
import { buttonBadges, buttonNote } from './buttonBadges';

describe('trait buttons', () => {
  it('a toggle (Leash Puller) is a button that says ON or OFF', () => {
    let s = trailGame([['finn', 'finn-leader'], 'ellie']);
    const leash = () => buttonBadges(s, hiker(s, 'finn')).find((b) => b.name === 'Leash Puller');
    expect(leash()?.toggle).toBeDefined();
    const before = buttonNote(leash()!);
    expect(['ON', 'OFF']).toContain(before);
    s = run(s, { type: 'toggleTrait', hikerId: 'finn', traitId: leash()!.traitId! });
    expect(buttonNote(leash()!)).toBe(before === 'ON' ? 'OFF' : 'ON');
  });

  it('always-on traits are not buttons', () => {
    const s = trailGame([['ellie', 'ellie-chef']]);
    for (const b of buttonBadges(s, hiker(s, 'ellie'))) {
      expect(!!b.toggle || !!b.abilityId).toBe(true);
    }
  });
});
