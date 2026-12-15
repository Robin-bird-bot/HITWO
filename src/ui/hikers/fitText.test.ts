/**
 * Text that shrinks to fit measures only when its text or its box's size
 * changes (69-hiker-select-tap-and-drag.md, sections 3 and 4): re-renders
 * with the same text and size, and a card moved by `transform`, don't measure
 * again. Stand-in elements count the reads.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import source from './fitText.ts?raw';
import { resized, retext, watchFit, type FitJob } from './fitText';

/** A name in a band 200 px wide: counts each time its width is read. */
function fakeText() {
  const reads = { n: 0 };
  const el = {
    isConnected: true,
    style: { fontSize: '' },
    parentElement: { clientWidth: 200 },
    get scrollWidth() {
      reads.n += 1;
      return 150;
    },
    clientHeight: 20,
    scrollHeight: 20,
  };
  return { el: el as unknown as HTMLElement, reads };
}

/** Lets the queued fit run (it waits for a microtask). */
const settle = () => new Promise<void>((done) => queueMicrotask(done));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fitText (69, section 3)', () => {
  it('measures once as it mounts; the same text and size don’t measure again', async () => {
    vi.stubGlobal('getComputedStyle', () => ({ fontSize: '24px' }));
    const { el, reads } = fakeText();
    const job: FitJob = { el, mode: 'width', base: 24, min: 10, pad: 24 };
    const stop = watchFit(job);
    retext(job, 'Finn');
    await settle();
    expect(reads.n).toBe(1);
    // Re-renders with the same text, and the box seen at the same size: nothing.
    for (let i = 0; i < 20; i++) {
      retext(job, 'Finn');
      resized(job, { width: 200, height: 30 });
    }
    await settle();
    expect(reads.n).toBe(1);
    // A new text fits again; so does a new size.
    retext(job, 'Grandpa Sherman');
    await settle();
    expect(reads.n).toBe(2);
    resized(job, { width: 160, height: 30 });
    await settle();
    expect(reads.n).toBe(3);
    stop();
  });

  it('watches the box with one ResizeObserver, not the render', () => {
    expect(source).toContain('new ResizeObserver(');
    // The hook: one job per element, fitted again only by `retext` and `resized`.
    const hook = source.slice(source.indexOf('export function useFit('));
    expect(hook).toContain('watchFit(job)');
    expect(hook).toContain('retext(live.current, key)');
    expect(hook).toMatch(/\}, \[key\]\);/);
  });
});
