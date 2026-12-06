/**
 * Rope Swing's new look (50-gallery-mode-fixes-and-new-looks.md, section 10):
 * the gorge as a background, the far cliff as its own piece at the landing
 * ledge, braided ropes with knots, and the chunky hikers on the logic's spots.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultSettings, ROPE_SWING } from '../../../minigames/catalog';
import { g } from '../../../minigames/greens';
import { minigameHiker } from '../../../minigames/hikers';
import { FEET, landX, newRopeSwing } from '../../../minigames/ropeSwing/logic';
import { CHUNKY } from '../shell/pixelPlacement';
import { RopeSwing } from './RopeSwing';
import { braid, FAR_CLIFF, ROPE_ART, SWINGER_SCALE, swingTrail } from './ropeArt';

const HIKERS = ['finn', 'ellie', 'mom'].map((id) => minigameHiker(id));

const still = (tier: number) =>
  renderToStaticMarkup(
    createElement(RopeSwing, {
      settings: { ...defaultSettings(ROPE_SWING), tier },
      hikers: HIKERS,
      seed: 7,
      onDone: () => {},
      still: true,
    }),
  );

describe('Rope Swing’s new look (50, section 10)', () => {
  it('the still draws the gorge, the far cliff where the landing ledge starts, and every hiker', () => {
    for (const tier of [1, 2, 4] as const) {
      const html = still(tier);
      expect(html).toContain(`href="${ROPE_ART.background}"`);
      const land = Math.round(
        landX(
          newRopeSwing(
            { tier },
            HIKERS.map((h) => h.id),
            7,
          ),
        ),
      );
      expect(html).toContain(
        `href="${ROPE_ART.farCliff}" x="${land}" y="${FAR_CLIFF.top}" width="${FAR_CLIFF.w}"`,
      );
      for (const h of HIKERS) expect(html).toContain(`fill="${h.color}"`);
      // Knots on the ropes' ends.
      expect(html).toContain(`fill="${g(1)}"`);
    }
  });

  it('the swinger’s raised hand is the logic’s point and their feet are FEET below', () => {
    expect((CHUNKY.h - CHUNKY.hand.y) * SWINGER_SCALE).toBeCloseTo(FEET);
  });

  it('a braided rope: a pixel every couple of units, dark and light by turns, each with a shadow', () => {
    const b = braid(100, 26, 100, 96);
    const n = b.dark.length + b.light.length;
    expect(n).toBe(b.shade.length);
    expect(Math.abs(b.dark.length - b.light.length)).toBeLessThanOrEqual(1);
    expect(n).toBeGreaterThan(30);
    for (const p of b.shade) expect(p.x).toBe(101);
  });

  it('a frayed rope is dashed: it has gaps', () => {
    const whole = braid(100, 26, 100, 96);
    const frayed = braid(100, 26, 100, 96, true);
    expect(frayed.shade.length).toBeLessThan(whole.shade.length * 0.75);
  });

  it('the swing’s trail follows the rope’s circle, behind the way it swings', () => {
    expect(swingTrail(100, 26, 60, 0.3, 0)).toEqual([]);
    const forward = swingTrail(100, 26, 60, 0.3, 50);
    expect(forward).toHaveLength(7);
    // Swinging right, the trail is to the left of the hands.
    for (const p of forward) expect(p.x).toBeLessThan(100 + Math.sin(0.3) * 60);
    for (const p of forward) expect(Math.abs(Math.hypot(p.x - 100, p.y - 26) - 60)).toBeLessThan(1);
  });
});
