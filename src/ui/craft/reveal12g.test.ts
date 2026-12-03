/**
 * Crafting's reveal (44-phase-12g.md, test 5): every card shows its face, the
 * grey sits on the faces (never the 3D flipper), the turning has no hold
 * (it waits for CONTINUE), and the setting to skip it is off at first. The
 * clicks themselves were checked in the browser.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame, hiker, run } from '../../engine/test/fixtures';
import { RESOURCES } from '../../content/resources';
import type { Action, ResourceId } from '../../engine/types';
import { SKIP_CRAFT_REVEAL_SETTING } from './craftSettings';
import craftCss from './CraftWindow.module.css?raw';
import { revealedDeal } from './reveal';

function stocked() {
  const s = fixtureGame({ seed: 3 });
  hiker(s, 'ash').inventory.resources = Object.fromEntries(
    RESOURCES.map((r) => [r.id, 6]),
  ) as Partial<Record<ResourceId, number>>;
  return s;
}
const craft = (itemType: 'tool'): Action => ({ type: 'craft', hikerId: 'ash', itemType });

describe('44 test 5: the reveal', () => {
  it('after KEEP every card shows its face; the grey is on the faces, not the flipper', () => {
    const open = {
      hikerId: 'ash',
      type: 'tool' as const,
      options: Array.from({ length: 9 }, () => ({ itemId: 'trowel' })),
      flips: 3,
      flipped: [0, 4],
      paid: [],
    };
    expect(revealedDeal(open, 4).every((c) => c.up)).toBe(true);
    expect(craftCss).toMatch(/\.card\[data-gone\] \.back,\n\.card\[data-gone\] \.front \{/);
    expect(craftCss).not.toMatch(/\.card\[data-gone\] \.flip/);
  });

  it('turns them over 180 ms apart at 35%, with no hold: it waits for CONTINUE', () => {
    expect(BALANCE.ui.craftReveal).toEqual({ gapMs: 180, flipVolume: 0.35 });
    expect('holdMs' in BALANCE.ui.craftReveal).toBe(false);
  });

  it('nothing is taken until CONTINUE: the deal stays open until craftTake', () => {
    let s = stocked();
    s = run(s, craft('tool'), { type: 'craftFlip', index: 0 });
    expect(s.crafting).toBeDefined();
    const bag = hiker(s, 'ash').inventory.bag.length;
    s = run(s, { type: 'craftTake', index: 0 });
    expect(s.crafting).toBeUndefined();
    expect(hiker(s, 'ash').inventory.bag.length).toBe(bag + 1);
  });

  it('Skip crafting’s reveal is off at first', () => {
    expect(SKIP_CRAFT_REVEAL_SETTING.read(undefined)).toBe('off');
  });
});
