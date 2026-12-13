/**
 * Cards out of view hold still (awayCards.ts): one observer marks a card
 * `data-away` while it's out of view, and the card's CSS stops its moving
 * colors, shine and foil there.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import cardCss from './HikerCard.module.css?raw';
import { awayWatcher, resetAwayCards } from './awayCards';

/** A stand-in element: just its attributes. */
const element = () => {
  const attrs = new Map<string, string>();
  return {
    attrs,
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    removeAttribute: (k: string) => attrs.delete(k),
  } as unknown as Element & { attrs: Map<string, string> };
};

/** A stand-in IntersectionObserver that records what it watches. */
function fakeObserver() {
  const made: {
    callback: IntersectionObserverCallback;
    options: unknown;
    watched: Set<Element>;
  }[] = [];
  class FakeIO {
    watched = new Set<Element>();
    constructor(callback: IntersectionObserverCallback, options: unknown) {
      made.push({ callback, options, watched: this.watched });
    }
    observe(el: Element) {
      this.watched.add(el);
    }
    unobserve(el: Element) {
      this.watched.delete(el);
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO);
  const fire = (el: Element, isIntersecting: boolean) =>
    made[0]!.callback(
      [{ target: el, isIntersecting } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
  return { made, fire };
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetAwayCards();
});

describe('cards out of view hold still', () => {
  it('marks a card away while it is out of view, and clears it back in view', () => {
    const { made, fire } = fakeObserver();
    const card = element();
    awayWatcher()(card);
    expect(made).toHaveLength(1);
    expect(made[0]!.options).toEqual({ rootMargin: `${BALANCE.ui.cardAwayMarginPx}px` });
    expect(made[0]!.watched.has(card)).toBe(true);
    fire(card, false);
    expect(card.attrs.has('data-away')).toBe(true);
    fire(card, true);
    expect(card.attrs.has('data-away')).toBe(false);
  });

  it('shares one observer between cards and stops watching a card that leaves', () => {
    const { made } = fakeObserver();
    const a = element();
    const b = element();
    const refA = awayWatcher();
    refA(a);
    awayWatcher()(b);
    expect(made).toHaveLength(1);
    expect([...made[0]!.watched]).toEqual([a, b]);
    refA(null);
    expect([...made[0]!.watched]).toEqual([b]);
  });

  it('does nothing without IntersectionObserver (tests, old browsers)', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const card = element();
    expect(() => awayWatcher()(card)).not.toThrow();
    expect(card.attrs.size).toBe(0);
  });

  it("stops every animation in an away card, last in the card's CSS", () => {
    const rule = cardCss.lastIndexOf('.card[data-away] *::before');
    expect(rule).toBeGreaterThan(0);
    const body = cardCss.slice(rule);
    // Stopped, not paused: a paused transform animation keeps its layer (66, section 2).
    expect(body).toMatch(/animation: none !important;/);
    expect(body.match(/animation/g)).toHaveLength(1);
  });
});
