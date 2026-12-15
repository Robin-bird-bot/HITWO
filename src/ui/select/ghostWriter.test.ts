/**
 * The dragged card without re-renders (69-hiker-select-tap-and-drag.md,
 * sections 3 and 4). The tests run without a page, so the ghost's writer is
 * driven with a stand-in pointer, element and frames: 20 pointer moves are
 * written straight to the card (never through React), at most once a frame;
 * with Lighter effects on it has no filter, no shine that follows and no
 * sparkle. The frames a second were measured in Chrome (the PR has them).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { LIGHTER_SETTING } from '../app/device';
import { PointerStore } from '../drag/drag';
import dragLayerCss from '../drag/DragLayer.module.css?raw';
import dragLayerSource from '../drag/DragLayer.tsx?raw';
import {
  ghostFrame,
  newGhostMemory,
  popSpark,
  SETTLED,
  writeGhost,
  type GhostLook,
} from './ghostWriter';
import css from './HikerSelect.module.css?raw';
import selectSource from './HikerSelect.tsx?raw';
import { SelectGhost } from './SelectGhost';
import ghostSource from './SelectGhost.tsx?raw';

const TP = BALANCE.ui.trailPost;
const COMPUTER: GhostLook = { reduced: false, plain: false, scale: 1 };
const LIGHTER: GhostLook = { reduced: false, plain: true, scale: 1 };

/** A stand-in card: counts its writes. */
function fakeEl() {
  const writes = { transform: 0, vars: [] as string[] };
  let transform = '';
  return {
    writes,
    style: {
      get transform() {
        return transform;
      },
      set transform(v: string) {
        transform = v;
        writes.transform += 1;
      },
      setProperty: (name: string) => {
        writes.vars.push(name);
      },
    },
  };
}

/** A stand-in for the frames and the timers: run when asked. */
function fakeClock() {
  let frames: { id: number; cb: () => void }[] = [];
  let timers: { id: number; at: number; cb: () => void }[] = [];
  let now = 0;
  let ids = 0;
  return {
    frame: (cb: () => void) => {
      frames.push({ id: ++ids, cb });
      return ids;
    },
    cancelFrame: (id: number) => {
      frames = frames.filter((f) => f.id !== id);
    },
    later: (cb: () => void, ms: number) => {
      timers.push({ id: ++ids, at: now + ms, cb });
      return ids;
    },
    cancelLater: (id: number) => {
      timers = timers.filter((t) => t.id !== id);
    },
    now: () => now,
    /** The next frame: every write waiting for it, then the timers that are due. */
    tick(ms = 16) {
      now += ms;
      const run = frames;
      frames = [];
      for (const f of run) f.cb();
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      for (const t of due) t.cb();
    },
    waiting: () => frames.length,
  };
}

function ghost(look: GhostLook) {
  const el = fakeEl();
  const glint = fakeEl();
  const pointer = new PointerStore();
  pointer.set({ x: 400, y: 300 });
  const clock = fakeClock();
  const sparks: unknown[] = [];
  const swept = { ended: 0 };
  const stop = writeGhost({
    el,
    glints: [glint],
    pointer,
    look,
    ...clock,
    rand: () => 0.5,
    spark: (at) => sparks.push(at),
    endSweep: () => (swept.ended += 1),
  });
  return { el, glint, pointer, clock, sparks, swept, stop };
}

afterEach(() => {
  LIGHTER_SETTING.set('auto');
  vi.unstubAllGlobals();
});

describe('the ghost follows the pointer without re-rendering (69, section 3)', () => {
  it('20 pointer moves: written straight to the card, never through React', () => {
    const g = ghost(COMPUTER);
    for (let i = 1; i <= 20; i++) {
      g.pointer.set({ x: 400 + i * 4, y: 300 });
      g.clock.tick();
    }
    // One transform a frame, the lean and the settle on it.
    expect(g.el.writes.transform).toBe(20);
    expect(g.el.style.transform).toMatch(
      /^perspective\(900px\) scale\(1\.05\) rotateX\(.+\) rotateY\(.+deg\)$/,
    );
    // Ghost itself has no state and no hook that re-renders on a move.
    const body = ghostSource.slice(ghostSource.indexOf('export function SelectGhost'));
    expect(body).not.toMatch(/useState|useDragPointer\(|useSyncExternalStore|useDragState/);
    expect(body).toContain('useDragPointerStore()');
    // Nor does the DragLayer's copy, which moves by transform now.
    expect(dragLayerSource).not.toMatch(/useDragPointer\(\)/);
    expect(dragLayerSource).toContain('trackPointer(');
    // HikerSelect's list draws its ghost from here.
    expect(selectSource).toContain('<SelectGhost hikerId={hikerId} start={start} />');
    expect(selectSource).not.toMatch(/function Ghost\(/);
  });

  it('many moves in one frame: one write', () => {
    const g = ghost(COMPUTER);
    for (let i = 1; i <= 20; i++) g.pointer.set({ x: 400 + i * 4, y: 300 + i });
    expect(g.clock.waiting()).toBe(1);
    g.clock.tick();
    expect(g.el.writes.transform).toBe(1);
  });

  it('straightens up when the pointer stops', () => {
    const g = ghost(COMPUTER);
    g.pointer.set({ x: 420, y: 310 });
    g.clock.tick();
    expect(g.el.style.transform).not.toBe(SETTLED);
    g.clock.tick(TP.settleMs + 1);
    expect(g.el.style.transform).toBe(SETTLED);
  });

  it('on a computer: the shine follows (on the glints only), the sweep ends, and sparkles pop', () => {
    const g = ghost(COMPUTER);
    for (let i = 1; i <= 20; i++) {
      g.pointer.set({ x: 400 + i * 30, y: 300 });
      g.clock.tick(40);
    }
    g.clock.tick(TP.sweepSec * 1000);
    expect(g.glint.writes.vars).toContain('--gx');
    expect(g.glint.writes.vars).toContain('--go');
    // The card's own style takes only its transform: nothing restyles the whole card.
    expect(g.el.writes.vars).toEqual([]);
    expect(g.swept.ended).toBe(1);
    expect(g.sparks.length).toBeGreaterThan(1);
  });

  it('with Lighter effects on: no shine that follows, no sweep, no sparkle; it still leans', () => {
    const g = ghost(LIGHTER);
    for (let i = 1; i <= 20; i++) {
      g.pointer.set({ x: 400 + i * 30, y: 300 });
      g.clock.tick(40);
    }
    g.clock.tick(TP.sweepSec * 1000);
    expect(g.el.writes.transform).toBeGreaterThan(0);
    expect(g.glint.writes.vars).toEqual([]);
    expect(g.sparks).toEqual([]);
    expect(g.swept.ended).toBe(0);
  });

  it('with reduced motion it holds still', () => {
    const g = ghost({ ...COMPUTER, reduced: true });
    g.pointer.set({ x: 480, y: 300 });
    g.clock.tick();
    expect(g.el.writes.transform).toBe(0);
    expect(g.clock.waiting()).toBe(0);
  });

  it('stops following when the drag ends', () => {
    const g = ghost(COMPUTER);
    g.stop();
    g.pointer.set({ x: 480, y: 300 });
    expect(g.clock.waiting()).toBe(0);
  });

  it('the lean is in stage pixels, the same in any window', () => {
    const big = newGhostMemory({ x: 0, y: 0 });
    const small = newGhostMemory({ x: 0, y: 0 });
    const a = ghostFrame(big, { x: 10, y: 0 }, 0, { ...LIGHTER, scale: 1 });
    const b = ghostFrame(small, { x: 5, y: 0 }, 0, { ...LIGHTER, scale: 0.5 });
    expect(a?.transform).toBe(b?.transform);
  });
});

describe('with Lighter effects on, a plain lifted card (69, section 3)', () => {
  const draw = () =>
    renderToStaticMarkup(createElement(SelectGhost, { hikerId: 'finn', start: undefined }));

  it('no filter, no sparkle, no sweep: a soft box-shadow', () => {
    LIGHTER_SETTING.set('on');
    const html = draw();
    const root = html.slice(0, html.indexOf('>'));
    expect(root).toContain('data-plain="true"');
    expect(root).not.toContain('data-sweep');
    expect(root).toContain('--go:0');
    expect(html).not.toContain('<svg class="_spark_');
    // The card holds still (its loops stop) and is drawn at list size.
    expect(html).toContain('data-lite="true"');
    expect(html).toContain('/portraits/list/');
    // No filter on it, or on the DragLayer's copy around it; a soft shadow instead.
    const plain = css.slice(css.indexOf('.ghost[data-plain] {'));
    expect(plain.slice(0, plain.indexOf('}'))).toMatch(/box-shadow:/);
    expect(plain.slice(0, plain.indexOf('}'))).not.toMatch(/filter/);
    expect(dragLayerCss).toMatch(/\.ghostBody\[data-plain\] \{\s*filter: none;/);
  });

  it('on a computer it keeps the sweep and the shine', () => {
    LIGHTER_SETTING.set('off');
    const html = draw();
    const root = html.slice(0, html.indexOf('>'));
    expect(root).toContain('data-sweep="true"');
    expect(root).not.toContain('data-plain');
    expect(root).toContain(`--go:${TP.shine.pickedUp}`);
  });

  it('moves by transform: the DragLayer’s copy has no left or top per move', () => {
    expect(dragLayerCss).toMatch(/\.ghost \{[^}]*will-change: transform;/);
    expect(dragLayerSource).not.toMatch(/left: at\.x/);
  });
});

describe('the sparkles are made in the page, not in React', () => {
  it('a sparkle is a star appended to its layer and dropped after its pop', () => {
    const made: { tag: string; attrs: Record<string, string>; kids: unknown[] }[] = [];
    const el = (tag: string) => {
      const node = {
        tag,
        attrs: {} as Record<string, string>,
        kids: [] as unknown[],
        style: { setProperty: vi.fn() } as Record<string, unknown>,
        setAttribute(k: string, v: string) {
          node.attrs[k] = v;
        },
        appendChild(k: unknown) {
          node.kids.push(k);
        },
        remove: vi.fn(),
      };
      made.push(node);
      return node;
    };
    vi.stubGlobal('document', { createElementNS: (_: string, tag: string) => el(tag) });
    vi.stubGlobal('window', { setTimeout: (cb: () => void) => cb() });
    const layer = { appendChild: vi.fn() };
    popSpark(layer as unknown as Element, { x: 40, y: 20 }, 15.6, '_spark_x');
    const svg = made.find((m) => m.tag === 'svg')!;
    expect(svg.attrs.class).toBe('_spark_x');
    expect(layer.appendChild).toHaveBeenCalledWith(svg);
    expect((svg as unknown as { remove: () => void }).remove).toHaveBeenCalled();
  });
});
