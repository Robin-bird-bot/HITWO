/**
 * Wyatt's pixel magma (50-gallery-mode-fixes-and-new-looks.md, section 9): a
 * seamless 32 × 32 tile in his four colors, which Floor Is Lava's lava fills
 * with. Dodge's hot floor is calmer now (51, section 7; 52, section 3): a
 * still 64 × 64 tile of gray stones with thin orange cracks, and no other
 * floor has it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DODGE, FLOOR_IS_LAVA, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { MAGMA } from '../../../minigames/palette';
import { HOT_FLOOR_PX, HOT_FLOOR_TILE, MAGMA_TILE } from '../shell/magma';
import dodgeCss from './Dodge.module.css?raw';
import { FloorIsLava } from '../floorIsLava/FloorIsLava';
import { Dodge } from './Dodge';

const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

const dodge = (floor: string) =>
  renderToStaticMarkup(
    createElement(Dodge, {
      settings: { ...defaultSettings(DODGE), animal: 'bees', floor, tier: 1 },
      hikers: HIKERS,
      seed: 5,
      onDone: () => {},
      still: true,
    }),
  );

/** The tile's bytes, through Vite as a data URL. */
const TILE_URL = Object.values(
  import.meta.glob<string>('/public/assets/minigames/lava/magma.png', {
    eager: true,
    query: '?inline',
    import: 'default',
  }),
)[0]!;

/** The PNG's size and its pixels as '#RRGGBB' (8-bit RGBA, unfiltered, as layers.py writes it). */
async function readPng(dataUrl: string) {
  const data = Uint8Array.from(atob(dataUrl.split(',')[1]!), (c) => c.charCodeAt(0));
  const view = new DataView(data.buffer);
  const w = view.getUint32(16);
  const h = view.getUint32(20);
  const idat: Uint8Array<ArrayBuffer>[] = [];
  for (let pos = 8; pos < data.length;) {
    const n = view.getUint32(pos);
    const kind = String.fromCharCode(...data.subarray(pos + 4, pos + 8));
    if (kind === 'IDAT') idat.push(data.slice(pos + 8, pos + 8 + n));
    pos += 12 + n;
  }
  const stream = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const colors = new Set<string>();
  const hex = (b: number) => b.toString(16).padStart(2, '0').toUpperCase();
  for (let y = 0; y < h; y++) {
    expect(raw[y * (w * 4 + 1)]).toBe(0);
    for (let x = 0; x < w; x++) {
      const i = y * (w * 4 + 1) + 1 + x * 4;
      colors.add(`#${hex(raw[i]!)}${hex(raw[i + 1]!)}${hex(raw[i + 2]!)}`);
    }
  }
  return { w, h, colors };
}

/** The hot floor tile, as a data URL. */
const HOT_URL = Object.values(
  import.meta.glob<string>('/public/assets/minigames/lava/hot-floor.png', {
    eager: true,
    query: '?inline',
    import: 'default',
  }),
)[0]!;

/** A PNG's width and height, from its header. */
function pngSize(dataUrl: string): [number, number] {
  const data = Uint8Array.from(atob(dataUrl.split(',')[1]!), (c) => c.charCodeAt(0));
  const view = new DataView(data.buffer);
  return [view.getUint32(16), view.getUint32(20)];
}

describe('Dodge’s hot floor (51, section 7; 52, section 3)', () => {
  it('the hot floor tiles the stones at 64 px; normal and ice floors don’t', () => {
    const hot = dodge('hot');
    expect(hot).toContain('data-hot="true"');
    expect(hot).toContain(`background-image:url(${HOT_FLOOR_TILE})`);
    expect(hot).toContain(`background-size:${HOT_FLOOR_PX}px ${HOT_FLOOR_PX}px`);
    expect(hot).not.toContain('magma.png');
    expect(HOT_FLOOR_TILE).toMatch(/assets\/minigames\/lava\/hot-floor\.png$/);
    for (const floor of ['normal', 'ice']) {
      const html = dodge(floor);
      expect(html).not.toContain('hot-floor.png');
      expect(html).not.toContain('data-hot');
    }
  });

  it('the tile is 64 × 64', () => {
    expect(HOT_FLOOR_PX).toBe(64);
    expect(pngSize(HOT_URL)).toEqual([64, 64]);
  });

  it('the floor is still: no drift and no glow', () => {
    const rules = [...dodgeCss.matchAll(/\.box\[data-hot\][^{]*\{[^}]*\}/g)].map((m) => m[0]);
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) expect(rule).not.toMatch(/animation|::before/);
    expect(dodgeCss).not.toMatch(/magmaDrift|magmaGlow/);
  });
});

describe('Wyatt’s magma (50, section 9)', () => {
  it('the tile is 32 × 32 and drawn only in Wyatt’s four magma colors', async () => {
    const png = await readPng(TILE_URL);
    expect([png.w, png.h]).toEqual([32, 32]);
    expect([...png.colors].sort()).toEqual(Object.values(MAGMA).sort());
  });

  it('Floor Is Lava’s rising lava fills with the same tile', () => {
    const html = renderToStaticMarkup(
      createElement(FloorIsLava, {
        settings: { ...defaultSettings(FLOOR_IS_LAVA), tier: 1 },
        hikers: HIKERS,
        seed: 3,
        onDone: () => {},
        still: true,
      }),
    );
    const id = /<pattern id="(lava-magma-[^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`href="${MAGMA_TILE}"`);
    expect(html).toContain(`fill="url(#${id})"`);
  });
});
