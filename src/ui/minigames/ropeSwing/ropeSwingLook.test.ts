/**
 * Rope Swing's new look (50-gallery-mode-fixes-and-new-looks.md, section 10):
 * the gorge as a background, the far cliff as its own piece at the landing
 * ledge, braided ropes with knots, and the chunky hikers on the logic's spots.
 * The longer course (52, section 5): the layers tile across it, the course
 * strip and the power bar.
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
import {
  braid,
  FAR_CLIFF,
  NEAR_CLIFF,
  POWER_BAR,
  powerFill,
  ROPE_ART,
  STRIP,
  stripX,
  SWINGER_SCALE,
  swingTrail,
} from './ropeArt';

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
      expect(html).toContain(`href="${ROPE_ART.far}"`);
      expect(html).toContain(`href="${ROPE_ART.gorge}"`);
      expect(html).toContain(
        `href="${ROPE_ART.nearCliff}" x="0" y="${NEAR_CLIFF.top}" width="${NEAR_CLIFF.w}"`,
      );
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

  it('a red top (57 §3.2): the top share in reds, the rest green; a frayed one’s dashes red there too', () => {
    const b = braid(100, 26, 100, 96, false, 0.35);
    const reds = [...b.red.dark, ...b.red.light];
    expect(reds.length).toBeGreaterThan(5);
    for (const p of reds) expect(p.y).toBeLessThanOrEqual(26 + 70 * 0.35 + 1);
    for (const p of [...b.dark, ...b.light]) expect(p.y).toBeGreaterThanOrEqual(26 + 70 * 0.35 - 1);
    expect(braid(100, 26, 100, 96).red.shade).toEqual([]);
    const frayed = braid(100, 26, 100, 96, true, 0.35);
    expect(frayed.red.shade.length).toBeGreaterThan(0);
    expect(frayed.red.shade.length).toBeLessThan(b.red.shade.length);
  });

  it('the swing’s trail follows the rope’s circle, behind the way it swings', () => {
    expect(swingTrail(100, 26, 60, 0.3, 0)).toEqual([]);
    const forward = swingTrail(100, 26, 60, 0.3, 50);
    expect(forward).toHaveLength(7);
    // Swinging right, the trail is to the left of the hands.
    for (const p of forward) expect(p.x).toBeLessThan(100 + Math.sin(0.3) * 60);
    for (const p of forward) expect(Math.abs(Math.hypot(p.x - 100, p.y - 26) - 60)).toBeLessThan(1);
  });

  it('the course strip: the ropes as dots, and the hiker’s spot, the whole course inside it', () => {
    const s = newRopeSwing({ tier: 2 }, ['finn'], 7);
    const html = still(2);
    // A dot for each rope, plus the strip's frame and inside.
    expect(html).toContain(`x="${STRIP.x}" y="${STRIP.y}" width="${STRIP.w}" height="${STRIP.h}"`);
    expect(stripX(0, s.course)).toBe(STRIP.x + STRIP.pad);
    expect(stripX(s.course, s.course)).toBe(STRIP.x + STRIP.w - STRIP.pad);
    expect(stripX(s.course * 2, s.course)).toBe(STRIP.x + STRIP.w - STRIP.pad);
    const xs = s.ropes.map((r) => stripX(r.x, s.course));
    for (let k = 1; k < xs.length; k++) expect(xs[k]!).toBeGreaterThan(xs[k - 1]!);
  });

  it('the power bar’s fill: empty at no power, full at the top, in whole units', () => {
    const inside = POWER_BAR.h - 2;
    expect(powerFill(0)).toEqual({ y: 1 + inside, h: 0 });
    expect(powerFill(1)).toEqual({ y: 1, h: inside });
    const half = powerFill(0.5);
    expect(half.h).toBe(Math.round(inside / 2));
    expect(half.y + half.h).toBe(1 + inside);
  });

  it('the still shows no power bar (nobody is holding yet)', () => {
    expect(still(1)).not.toContain(`width="${POWER_BAR.w}" height="${POWER_BAR.h}"`);
  });
});
