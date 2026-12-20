/**
 * The card backgrounds keep their see-through parts (74-stamps-daily-and-pass-and-play.md,
 * section 6): three of the lifted card's smaller copies (239, 241, 266) were saved without alpha,
 * so what should show the card's colour behind them was black. Every copy in `cards/lift` and
 * `cards/list` whose original has alpha must have it too.
 */
import { describe, expect, it } from 'vitest';

/** The copies, and the originals they're made from, as data URLs (read only when needed). */
const COPIES = import.meta.glob<string>(
  ['/public/assets/cards/lift/*.webp', '/public/assets/cards/list/*.webp'],
  { query: '?inline', import: 'default' },
);
const ORIGINALS = import.meta.glob<string>(
  ['/public/assets/backgrounds/*.webp', '/public/assets/cards/backgrounds/*.webp'],
  { query: '?inline', import: 'default' },
);
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** The first bytes of a data URL. */
function head(dataUrl: string, n = 48): Uint8Array {
  const at = dataUrl.indexOf(',') + 1;
  // 4 base64 characters for every 3 bytes.
  const bin = atob(dataUrl.slice(at, at + Math.ceil(n / 3) * 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Does a WebP keep alpha? From its header: the extended kind's alpha flag, or the lossless
 * kind's alpha bit. The plain lossy kind (`VP8 `) has none.
 */
export function webpHasAlpha(b: Uint8Array): boolean {
  const text = (at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
  if (text(0, 4) !== 'RIFF' || text(8, 4) !== 'WEBP') throw new Error('not a WebP');
  const kind = text(12, 4);
  if (kind === 'VP8X') return ((b[20] ?? 0) & 0x10) !== 0;
  if (kind === 'VP8L') return (((b[24] ?? 0) >> 4) & 1) === 1;
  return false;
}

/** A WebP's first bytes: the RIFF header, then a chunk of `kind` with `body`. */
function fakeWebp(kind: string, body: number[]): Uint8Array {
  const bytes = [...'RIFF'].map((c) => c.charCodeAt(0));
  bytes.push(0, 0, 0, 0, ...[...'WEBP', ...kind].map((c) => c.charCodeAt(0)), 0, 0, 0, 0);
  return Uint8Array.from([...bytes, ...body]);
}

describe('card backgrounds keep their alpha', () => {
  it('reads alpha from each kind of WebP header', () => {
    expect(webpHasAlpha(fakeWebp('VP8X', [0x10, 0, 0, 0]))).toBe(true);
    expect(webpHasAlpha(fakeWebp('VP8X', [0x20, 0, 0, 0]))).toBe(false);
    // Lossless: the signature, then 14 + 14 bits of size, then the alpha bit.
    expect(webpHasAlpha(fakeWebp('VP8L', [0x2f, 0, 0, 0, 0x10]))).toBe(true);
    expect(webpHasAlpha(fakeWebp('VP8L', [0x2f, 0, 0, 0, 0x00]))).toBe(false);
    // The plain lossy kind, as the broken 239, 241 and 266 were.
    expect(webpHasAlpha(fakeWebp('VP8 ', [0, 0, 0, 0]))).toBe(false);
  });

  it('every lift and list copy of a see-through original is see-through', async () => {
    const originals = new Map(Object.keys(ORIGINALS).map((p) => [nameOf(p), p]));
    const paths = Object.keys(COPIES);
    expect(paths.length).toBeGreaterThan(0);
    let checked = 0;
    for (const path of paths) {
      const from = originals.get(nameOf(path));
      if (!from) continue;
      const original = await ORIGINALS[from]!();
      if (!webpHasAlpha(head(original))) continue;
      const copy = await COPIES[path]!();
      expect(webpHasAlpha(head(copy)), path).toBe(true);
      checked++;
    }
    // 239, 241, 265, 266 and 271 in lift; 239, 241, 266 and the four card backs in list.
    expect(checked).toBeGreaterThanOrEqual(12);
  });
});
