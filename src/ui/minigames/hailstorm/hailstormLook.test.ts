/**
 * Hailstorm's new look (50-gallery-mode-fixes-and-new-looks.md, section 10):
 * the storm as a background, ice hail in three sizes with streaks, the aim
 * line and the crosshair, and the chunky hiker in the middle.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { defaultSettings, HAILSTORM } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { HERO } from '../../../minigames/hailstorm/logic';
import { Hailstorm } from './Hailstorm';
import {
  AIM,
  aimDashes,
  CROSSHAIR_COLORS,
  crosshairAt,
  HAIL_ART,
  hailBox,
  streaks,
} from './hailArt';

const HS = BALANCE.minigames.hailstorm;
const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

describe('Hailstorm’s new look (50, section 10)', () => {
  it('the still draws the storm, big hail, the aim line and crosshair, and the hiker', () => {
    const html = renderToStaticMarkup(
      createElement(Hailstorm, {
        settings: { ...defaultSettings(HAILSTORM), tier: 2 },
        hikers: HIKERS,
        seed: 4,
        onDone: () => {},
        still: true,
      }),
    );
    expect(html).toContain(`href="${HAIL_ART.background}"`);
    // The storm starts with big stones only.
    expect(html.split(`href="${HAIL_ART.big}"`)).toHaveLength(HS.tiers[2].stones + 1);
    expect(html).not.toContain(HAIL_ART.small);
    expect(html).toContain(`fill="${CROSSHAIR_COLORS.a}"`);
    expect(html).toContain(`fill="${HIKERS[0]!.color}"`);
  });

  it('a stone is drawn round its middle at the logic’s radius', () => {
    for (const r of Object.values(HS.radius)) {
      const b = hailBox(100, 80, r);
      expect(Math.abs(b.x + (b.width - 1) / 2 + 0.5 - 100)).toBeLessThanOrEqual(0.5);
      expect(b.y + b.height / 2).toBe(80);
    }
  });

  it('the aim line runs out along the aim to the crosshair', () => {
    const right = aimDashes(HERO.x, HERO.y, 0);
    expect(right).toHaveLength(AIM.dashes);
    for (const d of right) expect([d.y, d.w, d.h]).toEqual([HERO.y, 2, 1]);
    expect(right[0]!.x).toBe(HERO.x + AIM.from);
    const up = aimDashes(HERO.x, HERO.y, -90);
    for (const d of up) expect([d.x, d.w, d.h]).toEqual([HERO.x, 1, 2]);
    expect(crosshairAt(HERO.x, HERO.y, 0)).toEqual({ x: HERO.x + AIM.cross - 7, y: HERO.y - 7 });
  });

  it('streaks trail behind a stone, just past its edge', () => {
    const s = streaks(100, 100, 30, 40, 7);
    expect(s).toHaveLength(3);
    for (const p of s) {
      expect(p.x).toBeLessThan(100);
      expect(p.y).toBeLessThan(100);
      expect(Math.hypot(p.x - 100, p.y - 100)).toBeGreaterThan(7);
    }
    expect(streaks(100, 100, 0, 0, 7)).toEqual([]);
  });
});
