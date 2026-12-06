/**
 * The art layers for Floor Is Lava, Rope Swing, Corral and Hailstorm
 * (50-gallery-mode-fixes-and-new-looks.md, section 10), drawn by
 * `tools/art/dec6/layers_games2.py`: each is the size the game draws it at,
 * fitted to the logic's boxes, and in the GPS greens (the heat over the
 * lava in the lava's own red).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { LCD_GREENS, MAGMA } from '../../minigames/palette';
import { HEAT, RIM, SHAFT } from './floorIsLava/lavaArt';
import { FAR_CLIFF, LAYER_W, NEAR_CLIFF } from './ropeSwing/ropeArt';

const FILES = import.meta.glob<string>(
  '/public/assets/minigames/{floor-is-lava,rope-swing,corral,hailstorm}/*.png',
  { eager: true, query: '?inline', import: 'default' },
);
const R = BALANCE.minigames.hailstorm.radius;

/** Every layer and its size (scene units, one pixel each). */
const SIZES: Readonly<Record<string, readonly [number, number]>> = {
  'floor-is-lava/shaft.png': [SHAFT.w, SHAFT.h],
  'floor-is-lava/rim.png': [RIM.w, RIM.h],
  'floor-is-lava/heat.png': [HEAT.w, HEAT.h],
  'rope-swing/far.png': [LAYER_W, 240],
  'rope-swing/gorge.png': [LAYER_W, 240],
  'rope-swing/near-cliff.png': [NEAR_CLIFF.w, NEAR_CLIFF.h],
  'rope-swing/far-cliff.png': [FAR_CLIFF.w, FAR_CLIFF.h],
  'corral/background.png': [320, 240],
  'corral/fence.png': [320, 240],
  'hailstorm/background.png': [320, 240],
  'hailstorm/hail-big.png': [2 * R.big + 1, 2 * R.big],
  'hailstorm/hail-medium.png': [2 * R.medium + 1, 2 * R.medium],
  'hailstorm/hail-small.png': [2 * R.small + 1, 2 * R.small],
};

/** A PNG's size and its opaque pixels' colors (8-bit RGBA, unfiltered, as the layer scripts write it). */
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
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * (w * 4 + 1) + 1 + x * 4;
      if (raw[i + 3] === 0) continue;
      colors.add(`#${hex(raw[i]!)}${hex(raw[i + 1]!)}${hex(raw[i + 2]!)}`);
    }
  return { w, h, colors };
}

describe('the new looks’ layers (50, section 10)', () => {
  it('every layer is there, at the size the game draws it', async () => {
    const found = Object.keys(FILES)
      .map((k) => k.replace('/public/assets/minigames/', ''))
      .sort();
    expect(found).toEqual(Object.keys(SIZES).sort());
    for (const [file, size] of Object.entries(SIZES)) {
      const png = await readPng(FILES[`/public/assets/minigames/${file}`]!);
      expect([png.w, png.h], file).toEqual(size);
    }
  });

  it('they fit the logic’s boxes: the shaft between its walls', () => {
    const FL = BALANCE.minigames.floorIsLava;
    expect([RIM.x, RIM.w]).toEqual([FL.left, FL.width]);
    expect([HEAT.x, HEAT.w]).toEqual([FL.left, FL.width]);
    expect(SHAFT.w).toBe(320);
    // The cliffs' caps are the ledges the hikers stand and land on.
    const RW = BALANCE.minigames.ropeSwing;
    for (const cliff of [FAR_CLIFF, NEAR_CLIFF]) {
      expect(cliff.top + 4).toBe(RW.ledgeY);
      expect(cliff.top + cliff.h).toBe(240);
    }
    // The start ledge's cliff ends where the start ledge does; the tiling layers are a screen wide.
    expect(NEAR_CLIFF.w).toBe(RW.startEdge);
    expect(LAYER_W).toBe(RW.screen);
  });

  it('they’re drawn in the GPS greens; only the lava’s heat is red, in the lava’s own red', async () => {
    const greens = new Set(LCD_GREENS);
    for (const file of Object.keys(SIZES)) {
      const { colors } = await readPng(FILES[`/public/assets/minigames/${file}`]!);
      const allowed = file === 'floor-is-lava/heat.png' ? new Set([MAGMA.red]) : greens;
      for (const c of colors) expect(allowed.has(c), `${file}: ${c}`).toBe(true);
    }
  });
});
