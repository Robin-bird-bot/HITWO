/**
 * Big pictures decoded before they're shown (71-phone-select-and-audit.md,
 * section 2): the wait ends when the file is decoded, or after [150] ms with
 * the decode going on; each file is decoded once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { decode, decodeFirst, isDecoded, resetDecodes } from './decodeFirst';

/** A stand-in Image whose decode finishes when the test says. */
function fakeImages() {
  const pending = new Map<string, () => void>();
  let made = 0;
  class FakeImage {
    decoding = '';
    src = '';
    decode() {
      made += 1;
      return new Promise<void>((done) => pending.set(this.src, done));
    }
  }
  vi.stubGlobal('Image', FakeImage);
  return {
    finish: (src: string) => pending.get(src)?.(),
    made: () => made,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  resetDecodes();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetDecodes();
});

describe('71 section 2: decode first', () => {
  it('waits for the decode when it comes in time', async () => {
    const img = fakeImages();
    const wait = decodeFirst('/a.webp');
    img.finish('/a.webp');
    await expect(wait).resolves.toBe(true);
    expect(isDecoded('/a.webp')).toBe(true);
    // Decoded already: no wait, no second decode.
    await expect(decodeFirst('/a.webp')).resolves.toBe(true);
    expect(img.made()).toBe(1);
  });

  it('gives up after [150] ms, and the decode goes on', async () => {
    const img = fakeImages();
    const wait = decodeFirst('/big.webp');
    vi.advanceTimersByTime(BALANCE.ui.phoneMemory.decodeWaitMs - 1);
    let settled = false;
    void wait.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    vi.advanceTimersByTime(1);
    await expect(wait).resolves.toBe(false);
    expect(isDecoded('/big.webp')).toBe(false);
    img.finish('/big.webp');
    await decode('/big.webp');
    expect(isDecoded('/big.webp')).toBe(true);
    expect(img.made()).toBe(1);
  });

  it('a file that can’t be decoded still counts as done (shown as it comes)', async () => {
    vi.stubGlobal(
      'Image',
      class {
        decoding = '';
        src = '';
        decode = () => Promise.reject(new Error('bad'));
      },
    );
    await expect(decode('/broken.webp')).resolves.toBe(false);
    expect(isDecoded('/broken.webp')).toBe(true);
  });
});
