/**
 * Text that fits a width measures its words, not the page
 * (71-phone-select-and-audit.md, section 4.4): the room comes from the
 * ResizeObserver, the text from a canvas's `measureText`, each answer is kept
 * by font, text and room, and nothing reads `scrollWidth` or `clientWidth`.
 * Fits wait while a card is dragged (section 4.6). Stand-in canvas, observer
 * and elements; this file's modules are its own (the ui project).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdFit, watchFit, type FitJob } from './fitText';

/** Each `measureText`, and a font whose letters are 0.6 of its size wide. */
const measured: string[] = [];
const pen = {
  font: '',
  measureText(text: string) {
    measured.push(`${this.font}|${text}`);
    const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? '0');
    return { width: text.length * size * 0.6 };
  },
};
let sizes: ResizeObserverCallback | null = null;
const observed: Element[] = [];
vi.stubGlobal(
  'ResizeObserver',
  class {
    constructor(cb: ResizeObserverCallback) {
      sizes = cb;
    }
    observe(el: Element) {
      observed.push(el);
    }
    unobserve() {}
    disconnect() {}
  },
);
vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
vi.stubGlobal('getComputedStyle', (el: { look: Record<string, string> }) => el.look);

/** Layout reads, which shouldn't happen. */
const reads = { n: 0 };

/** A band `padding` 4 px each side, and a name in it at 20 px, uppercase, 1 px letter-spacing. */
function name(text: string) {
  const band = {
    look: { paddingLeft: '4px', paddingRight: '4px' },
    get clientWidth() {
      reads.n += 1;
      return 0;
    },
  };
  const el = {
    isConnected: true,
    textContent: text,
    style: { fontSize: '' },
    parentElement: band,
    look: {
      fontSize: '20px',
      fontFamily: '"Edit Undo"',
      fontStyle: 'normal',
      fontWeight: '400',
      letterSpacing: '1px',
      textTransform: 'uppercase',
      paddingLeft: '0px',
      paddingRight: '0px',
    },
    get scrollWidth() {
      reads.n += 1;
      return 0;
    },
  };
  const job: FitJob = { el: el as unknown as HTMLElement, mode: 'width', min: 10 };
  return { job, el, band: band as unknown as Element };
}

/** The observer says the band's content box is `width` wide. */
const bandIs = (band: Element, width: number) =>
  sizes?.(
    [{ target: band, contentRect: { width, height: 30 } } as unknown as ResizeObserverEntry],
    {} as ResizeObserver,
  );

const settle = () => new Promise<void>((done) => queueMicrotask(done));

afterEach(() => {
  measured.length = 0;
});

describe('71 section 4.4: fitting by measuring', () => {
  it('waits for its room, then measures the text once and shrinks it to fit', async () => {
    const { job, el, band } = name('Grandpa Sherman');
    watchFit(job);
    await settle();
    // No room yet: nothing measured, nothing read.
    expect(measured).toEqual([]);
    // (By identity: printing the stand-in would read its getters.)
    expect(observed.includes(band)).toBe(true);
    // 100 px of content + 8 of padding = 108 px of room; 'GRANDPA SHERMAN' is 15 × 12 + 15 = 195 px.
    bandIs(band, 100);
    await settle();
    expect(measured).toEqual(['normal 400 20px "Edit Undo"|GRANDPA SHERMAN']);
    expect(parseFloat(el.style.fontSize)).toBeCloseTo(20 / (195 / 108), 5);
    expect(reads.n).toBe(0);
  });

  it('the same name in the same room isn’t measured again; a wider room fits it at its size', async () => {
    const a = name('Grandpa Sherman');
    const b = name('Grandpa Sherman');
    watchFit(a.job);
    watchFit(b.job);
    bandIs(a.band, 100);
    bandIs(b.band, 100);
    await settle();
    expect(measured).toHaveLength(0);
    expect(b.el.style.fontSize).toBe(a.el.style.fontSize);
    // Wide enough: back to its own size.
    bandIs(a.band, 300);
    await settle();
    expect(a.el.style.fontSize).toBe('');
    expect(reads.n).toBe(0);
  });

  it('never smaller than its least size', async () => {
    const { job, el, band } = name('A very long hiker name indeed');
    watchFit(job);
    bandIs(band, 20);
    await settle();
    expect(el.style.fontSize).toBe('10px');
  });

  it('waits while a card is dragged, and fits at the drop', async () => {
    const { job, el, band } = name('Pearl');
    holdFit(true);
    watchFit(job);
    bandIs(band, 30);
    await settle();
    expect(el.style.fontSize).toBe('');
    holdFit(false);
    await settle();
    expect(parseFloat(el.style.fontSize)).toBeLessThan(20);
    expect(reads.n).toBe(0);
  });
});
