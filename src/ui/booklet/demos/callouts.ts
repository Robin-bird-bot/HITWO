/**
 * Where a demo's callout lines go (81-booklet-second-edition.md, section 7:
 * `card` and `trails`): each part's place, measured from the real thing on
 * the page, in the layer's own px, and the line's path between two places.
 * The lines themselves are drawn by `CalloutLines.tsx`.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { fromScreenBox } from '../../app/fromScreen';

export interface Spot {
  x: number;
  y: number;
}

export type Side = 'left' | 'right' | 'top' | 'bottom';

export interface Callout {
  id: string;
  from: Spot;
  to: Spot;
  /** Which way it leaves `from` (right), and which side of the part it comes in by (left). */
  out?: Side;
  into?: Side;
  /** Where the line is level with its end already (the card's edge), short of `to`. */
  level?: number;
}

/** An element's box inside `layer`, in the layer's own px (both may be drawn scaled or turned). */
export function boxIn(layer: HTMLElement, el: Element | null | undefined) {
  if (!el || !layer.offsetWidth) return null;
  const outer = fromScreenBox(layer.getBoundingClientRect());
  const box = fromScreenBox(el.getBoundingClientRect());
  const k = outer.width / layer.offsetWidth;
  if (!k || !box.width) return null;
  const left = (box.left - outer.left) / k;
  const top = (box.top - outer.top) / k;
  const width = box.width / k;
  const height = box.height / k;
  return { left, top, width, height, midX: left + width / 2, midY: top + height / 2 };
}

/** The middle of a box's side, `gap` px off it. */
export function sideSpot(b: NonNullable<ReturnType<typeof boxIn>>, side: Side, gap = 0): Spot {
  if (side === 'left') return { x: b.left - gap, y: b.midY };
  if (side === 'right') return { x: b.left + b.width + gap, y: b.midY };
  if (side === 'top') return { x: b.midX, y: b.top - gap };
  return { x: b.midX, y: b.top + b.height + gap };
}

const f = (n: number) => n.toFixed(1);
const at = (p: Spot) => `${f(p.x)} ${f(p.y)}`;

/** `reach` px off a spot, out from this side. */
const off = (p: Spot, side: Side, reach: number): Spot => {
  if (side === 'left') return { x: p.x - reach, y: p.y };
  if (side === 'right') return { x: p.x + reach, y: p.y };
  if (side === 'top') return { x: p.x, y: p.y - reach };
  return { x: p.x, y: p.y + reach };
};

/** A gentle curve from one spot to the other, straight out of one side and into the other's. */
export function calloutPath({ from, to, out = 'right', into = 'left', level }: Callout): string {
  const end = level === undefined ? to : { x: level, y: to.y };
  const reach = (side: Side) =>
    (side === 'left' || side === 'right' ? Math.abs(end.x - from.x) : Math.abs(end.y - from.y)) / 2;
  const curve = `M${at(from)} C${at(off(from, out, reach(out)))} ${at(off(end, into, reach(into)))} ${at(end)}`;
  return level === undefined ? curve : `${curve} L${at(to)}`;
}

/**
 * Something measured from the page, kept right as it lays out: measured once
 * it's drawn, when the layer changes size, when the fonts come in, when the
 * words scroll, and `settle` ms after `again` changes (a card coming to rest).
 */
export function useMeasured<T>(
  layer: HTMLElement | null,
  measure: (layer: HTMLElement) => T,
  again: unknown,
  settle: number,
): T | null {
  const [value, setValue] = useState<T | null>(null);
  const latest = useRef(measure);
  useLayoutEffect(() => {
    latest.current = measure;
  });
  useLayoutEffect(() => {
    if (!layer) return;
    let frame = 0;
    let live = true;
    const run = () => {
      if (!live) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setValue(latest.current(layer)));
    };
    run();
    const later = window.setTimeout(run, settle);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(run);
    ro?.observe(layer);
    void document.fonts?.ready.then(run);
    const page = layer.parentElement;
    page?.addEventListener('scroll', run, true);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
      ro?.disconnect();
      page?.removeEventListener('scroll', run, true);
    };
  }, [layer, again, settle]);
  return value;
}
