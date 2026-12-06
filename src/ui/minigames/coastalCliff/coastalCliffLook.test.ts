/**
 * Coastal Cliff's new look (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): the coast panning behind, the cliff the world's width, the
 * rock as a sprite, and the mock-up's segmented speed gauge. Wyatt's rules
 * and the world's numbers are as they were.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { COASTAL_CLIFF, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { CLIFF, COAST, coastX, GAUGE, GAUGE_SEGMENTS, litSegments, ROCK } from './art';
import { CoastalCliff } from './CoastalCliff';

const CC = BALANCE.minigames.coastalCliff;

/** Skip the opening pan when set: the still is the first hiker ready to run. */
const skip = vi.hoisted(() => ({ intro: false }));
vi.mock('../../../minigames/coastalCliff/logic', async (load) => {
  const m = await load<typeof import('../../../minigames/coastalCliff/logic')>();
  return {
    ...m,
    newCoastalCliff: (...args: Parameters<typeof m.newCoastalCliff>) => {
      let s = m.newCoastalCliff(...args);
      while (skip.intro && s.stage === 'intro') s = m.tick(s, 0.1);
      return s;
    },
  };
});

const render = () =>
  renderToStaticMarkup(
    createElement(CoastalCliff, {
      settings: { ...defaultSettings(COASTAL_CLIFF), tier: 1 },
      hikers: ['finn', 'mom'].map((id) => minigameHiker(id)),
      seed: 4,
      onDone: () => {},
      still: true,
    }),
  );

/** The folder's PNG sizes, by file name, from their headers. */
const SIZES = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('/public/assets/minigames/coastal-cliff/*.png', {
      eager: true,
      query: '?inline',
      import: 'default',
    }),
  ).map(([path, url]) => {
    const bytes = atob(url.split(',')[1]!);
    const u32 = (i: number) =>
      ((bytes.charCodeAt(i) << 24) |
        (bytes.charCodeAt(i + 1) << 16) |
        (bytes.charCodeAt(i + 2) << 8) |
        bytes.charCodeAt(i + 3)) >>>
      0;
    return [path.split('/').pop()!, [u32(16), u32(20)]];
  }),
);
const sizeOf = (href: string) => SIZES[href.split('/').pop()!];

describe('Coastal Cliff’s look (50, section 10)', () => {
  afterEach(() => {
    skip.intro = false;
  });

  it('a still: the coast, the cliff and the rock as pixel layers', () => {
    const html = render();
    for (const l of [COAST, CLIFF, ROCK]) expect(html).toContain(`href="${l.href}"`);
    expect(html).toContain('image-rendering:pixelated');
    // The opening shows the edge: the camera at the world's end, the coast at half its pan.
    expect(html).toContain(`x="${coastX(CC.worldWidth - 320)}"`);
    expect(html).toContain(`translate(${-(CC.worldWidth - 320)} 0)`);
  });

  it('ready to run: the mock-up’s segmented gauge, empty, in place of the plain bar', () => {
    skip.intro = true;
    const html = render();
    expect(html).toContain(`href="${GAUGE.href}"`);
    expect(html).toContain('data-gauge="0"');
    const gauge = html.slice(html.indexOf('data-gauge'));
    expect((gauge.match(/<rect x="301"/g) ?? []).length).toBe(GAUGE_SEGMENTS);
    expect(html).toContain('>SPEED</text>');
    expect(litSegments(0)).toBe(0);
    expect(litSegments(0.74)).toBe(7);
    expect(litSegments(1)).toBe(10);
  });

  it('the layers fit the world and the camera', () => {
    expect(sizeOf(CLIFF.href)).toEqual([CC.worldWidth, CLIFF.h]);
    expect(sizeOf(COAST.href)).toEqual([COAST.w, COAST.h]);
    // The coast covers the screen at the camera's farthest.
    expect(COAST.w + coastX(CC.worldWidth - 320)).toBeGreaterThanOrEqual(320);
    expect(sizeOf(ROCK.href)).toEqual([ROCK.w, ROCK.h]);
    expect(sizeOf(GAUGE.href)).toEqual([GAUGE.w, GAUGE.h]);
    // The rock sits on the ground; the cliff's grass is just above it.
    expect(ROCK.y + ROCK.h - 1).toBe(CC.groundY);
    expect(CLIFF.y).toBe(CC.groundY - 8);
  });
});
