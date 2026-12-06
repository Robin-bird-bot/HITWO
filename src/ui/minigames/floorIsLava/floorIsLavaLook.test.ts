/**
 * Floor Is Lava's new look (50-gallery-mode-fixes-and-new-looks.md, section
 * 10): the rock shaft, rock ledges with their marks, the rim and the sky,
 * the heat and sparks over Wyatt's magma, and the chunky climber.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { defaultSettings, FLOOR_IS_LAVA } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { MAGMA } from '../../../minigames/palette';
import { MAGMA_TILE } from '../shell/magma';
import { FloorIsLava } from './FloorIsLava';
import {
  crackMarks,
  jumpTrail,
  LAVA_ART,
  LEDGE_COLORS,
  rockLedge,
  slideMarks,
  sparks,
  spikeTeeth,
} from './lavaArt';

const FL = BALANCE.minigames.floorIsLava;
const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

const still = (settings: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(FloorIsLava, {
      settings: { ...defaultSettings(FLOOR_IS_LAVA), tier: 1, ...settings },
      hikers: HIKERS,
      seed: 3,
      onDone: () => {},
      still: true,
    }),
  );

describe('Floor Is Lava’s new look (50, section 10)', () => {
  it('the still draws the rock shaft, the heat, the magma, rock ledges and the climber', () => {
    const html = still();
    expect(html).toContain(`href="${LAVA_ART.shaft}"`);
    expect(html).toContain(`href="${LAVA_ART.heat}"`);
    expect(html).toContain('image-rendering:pixelated');
    expect(html).toContain(`href="${MAGMA_TILE}"`);
    for (const c of LEDGE_COLORS) expect(html).toContain(`fill="${c}"`);
    expect(html).toContain(`fill="${HIKERS[0]!.color}"`);
    // The lava stays between the shaft's walls.
    expect(html).toMatch(
      new RegExp(`<clipPath id="lava-shaft-[^"]+"><rect x="${FL.left}" y="0" width="${FL.width}"`),
    );
    // Sparks off the lava, in its own colors.
    expect(html).toContain(`fill="${MAGMA.yellow}"`);
    // The rim is far above at the start.
    expect(html).not.toContain(LAVA_ART.rim);
  });

  it('a short climb shows the rim: the sky and its name', () => {
    const html = still({ height: 60 });
    expect(html).toContain(`href="${LAVA_ART.rim}"`);
    expect(html).toContain('THE RIM');
  });

  it('a rock ledge: a lit top, the rock, a dark underside and teeth hanging below', () => {
    const [top, body, light, dark] = rockLedge(10, 20, 40, FL.ledge.h);
    expect(top).toEqual([{ x: 11, y: 20, w: 38 }]);
    expect(body).toEqual([{ x: 10, y: 21, w: 40, h: FL.ledge.h - 2 }]);
    expect(light).toEqual([{ x: 10, y: 21, w: 40 }]);
    const teeth = dark!.filter((p) => p.y === 20 + FL.ledge.h);
    expect(teeth.length).toBe(9);
    expect(new Set(teeth.map((p) => p.h))).toEqual(new Set([1, 2, 3]));
  });

  it('the marks: cracks through a crumbling ledge, arrows at a sliding one’s ends', () => {
    const cracks = crackMarks(0, 0, 50);
    expect(cracks.map((p) => p.x)).toEqual([15, 16, 15, 33, 34, 33]);
    const arrows = slideMarks(0, 0, 50);
    expect(Math.min(...arrows.map((p) => p.x))).toBe(3);
    expect(Math.max(...arrows.map((p) => p.x))).toBe(46);
  });

  it('spikes: teeth all the way out, holes when in, tips just before they pop', () => {
    const out = spikeTeeth(0, 50, 40, 1, FL.spike.h);
    expect(out.holes).toEqual([]);
    expect(Math.min(...out.teeth.map((p) => p.y))).toBe(50 - FL.spike.h);
    expect(Math.max(...out.teeth.map((p) => p.w ?? 1))).toBe(5);
    const inside = spikeTeeth(0, 50, 40, 0, FL.spike.h);
    expect(inside.teeth).toEqual([]);
    expect(inside.holes.length).toBe(6);
    const tips = spikeTeeth(0, 50, 40, 1 / 3, FL.spike.h);
    expect(Math.min(...tips.teeth.map((p) => p.y))).toBe(48);
  });

  it('sparks rise off the lava inside the shaft, the same at the same time', () => {
    const a = sparks(1.7, 150, FL.left, FL.width);
    expect(a).toEqual(sparks(1.7, 150, FL.left, FL.width));
    expect(a.yellow.length).toBeGreaterThan(0);
    for (const p of a.yellow) {
      expect(p.y).toBeLessThan(150);
      expect(p.x).toBeGreaterThanOrEqual(FL.left);
      expect(p.x).toBeLessThan(FL.left + FL.width);
    }
  });

  it('a jump leaves a trail behind the climber; standing still, none', () => {
    expect(jumpTrail(100, 100, 0, 0)).toEqual([]);
    const up = jumpTrail(100, 100, 60, -240);
    expect(up).toHaveLength(4);
    for (const p of up) {
      expect(p.x).toBeLessThan(100);
      expect(p.y).toBeGreaterThan(100);
    }
  });
});
