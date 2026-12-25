/**
 * Every ranger stands on the counter (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 1.3): each shopkeeper picture (and the Businessman's arm) reaches
 * the bottom row of its frame. The Serious Businessman's stopped 55 px short,
 * so he floated above the counter.
 */
import { describe, expect, it } from 'vitest';

const FILES = import.meta.glob<string>('/public/assets/shopkeepers/*.png', {
  eager: true,
  query: '?inline',
  import: 'default',
});

/** A PNG's size and its alpha channel (8-bit RGBA, any row filter, not interlaced). */
async function readAlpha(dataUrl: string) {
  const data = Uint8Array.from(atob(dataUrl.split(',')[1]!), (c) => c.charCodeAt(0));
  const view = new DataView(data.buffer);
  const w = view.getUint32(16);
  const h = view.getUint32(20);
  expect([data[24], data[25], data[28]]).toEqual([8, 6, 0]);
  const idat: Uint8Array<ArrayBuffer>[] = [];
  for (let pos = 8; pos < data.length;) {
    const n = view.getUint32(pos);
    const kind = String.fromCharCode(...data.subarray(pos + 4, pos + 8));
    if (kind === 'IDAT') idat.push(data.slice(pos + 8, pos + 8 + n));
    pos += 12 + n;
  }
  const stream = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  // Undo each row's filter (None, Sub, Up, Average, Paeth), 4 bytes a pixel.
  const stride = w * 4;
  const out = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]!;
      const a = x >= 4 ? out[y * stride + x - 4]! : 0;
      const b = y > 0 ? out[(y - 1) * stride + x]! : 0;
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4]! : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? paeth : 0;
      out[y * stride + x] = (v + pred) & 0xff;
    }
  }
  const alpha = (x: number, y: number) => out[y * stride + x * 4 + 3]!;
  return { w, h, alpha };
}

describe('the rangers stand on the counter (53, section 1.3)', () => {
  it('every picture has its figure in the frame’s bottom row', async () => {
    // Not Allen's: he stands on the grass by his stall (91, section 3.1).
    const files = Object.keys(FILES).filter((f) => !f.endsWith('/trader-allen.png'));
    expect(files.length).toBeGreaterThanOrEqual(9);
    expect(files).toContain('/public/assets/shopkeepers/serious-businessman.png');
    expect(files).toContain('/public/assets/shopkeepers/serious-businessman-arm.png');
    for (const file of files) {
      const { w, h, alpha } = await readAlpha(FILES[file]!);
      expect([w, h], file).toEqual([465, 800]);
      let solid = 0;
      for (let x = 0; x < w; x++) if (alpha(x, h - 1) > 0) solid++;
      expect(solid, `${file}: opaque pixels in the bottom row`).toBeGreaterThan(0);
    }
  });
});
