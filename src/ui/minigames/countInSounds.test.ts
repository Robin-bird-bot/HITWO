/**
 * The count-in's sounds are in step with its numbers
 * (59-injuries-slots-and-black-diamond.md, section 4): each number plays
 * `mg.count` as it shows, GO! plays `mg.go`, and the game runs once GO! is
 * gone.
 *
 * React's hooks are stood in for by a small runner (as in `mgLoop.test.ts`):
 * state, refs, and effects that run after each render when their deps
 * change; the count-in's timers on fake time.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactNode } from 'react';

const r = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  effects: [] as ({ deps?: readonly unknown[]; cleanup?: () => void } | undefined)[],
  s: 0,
  ref: 0,
  effect: 0,
  queue: [] as { k: number; run: () => void | (() => void); deps?: readonly unknown[] }[],
  dirty: false,
  sounds: [] as { id: string; at: number }[],
}));

vi.mock('react', async () => {
  const real = await vi.importActual<typeof import('react')>('react');
  const same = (a?: readonly unknown[], b?: readonly unknown[]) =>
    !!a && !!b && a.length === b.length && a.every((d, j) => Object.is(d, b[j]));
  const effect = (run: () => void | (() => void), deps?: readonly unknown[]) => {
    const k = r.effect++;
    if (same(r.effects[k]?.deps, deps)) return;
    r.queue.push({ k, run, ...(deps ? { deps } : {}) });
  };
  return {
    ...real,
    useState: (init: unknown) => {
      const k = r.s++;
      if (!(k in r.states))
        r.states[k] = typeof init === 'function' ? (init as () => unknown)() : init;
      const set = (v: unknown) => {
        r.states[k] = typeof v === 'function' ? (v as (x: unknown) => unknown)(r.states[k]) : v;
        r.dirty = true;
      };
      return [r.states[k], set];
    },
    useRef: (v: unknown) => (r.refs[r.ref++] ??= { current: v }),
    useEffect: effect,
    useLayoutEffect: effect,
  };
});
vi.mock('./sound', () => ({
  mgSfx: (id: string) => {
    r.sounds.push({ id, at: Date.now() });
    return { stop() {} };
  },
}));
vi.stubGlobal('window', globalThis);

const { CountIn } = await import('./CountIn');
const { BALANCE } = await import('../../config/balance');
const C = BALANCE.minigames.countIn;

/** Every string in an element tree (what the count-in shows). */
function words(node: ReactNode): string[] {
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(words);
  if (isValidElement<{ children?: ReactNode }>(node)) return words(node.props.children);
  return [];
}

let shown: string[] = [];
let done = 0;
/** One render, then its effects (the changed ones' cleanups first); again while state changed. */
function render() {
  do {
    r.dirty = false;
    r.s = 0;
    r.ref = 0;
    r.effect = 0;
    r.queue = [];
    shown = words(
      CountIn({
        info: {},
        players: [{ name: 'Finn' }, { name: 'Mom' }],
        onDone: () => (done += 1),
      }),
    );
    for (const q of r.queue) r.effects[q.k]?.cleanup?.();
    for (const q of r.queue) {
      const cleanup = q.run();
      r.effects[q.k] = { ...(q.deps ? { deps: q.deps } : {}), ...(cleanup ? { cleanup } : {}) };
    }
  } while (r.dirty);
}
/** Moves fake time on, rendering again after each timer that changed something. */
function wait(sec: number) {
  const end = Date.now() + sec * 1000;
  while (vi.getTimerCount() > 0 && Date.now() < end) {
    const next = Math.min(end - Date.now(), 10);
    vi.advanceTimersByTime(next);
    if (r.dirty) render();
  }
  vi.setSystemTime(end);
}

describe('the count-in’s sounds (59, section 4)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    Object.assign(r, { states: [], refs: [], effects: [], sounds: [] });
    shown = [];
    done = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('each number plays mg.count as it shows, GO! plays mg.go, then the game runs', () => {
    render();
    expect(shown).toEqual(['3', 'FINN GOES FIRST']);
    expect(r.sounds).toEqual([{ id: 'mg.count', at: 0 }]);
    const ms = (s: number) => Math.round(s * 1000);
    wait(C.numberSec);
    expect(shown[0]).toBe('2');
    wait(C.numberSec);
    expect(shown[0]).toBe('1');
    wait(C.numberSec);
    expect(shown[0]).toBe('GO!');
    expect(done).toBe(0);
    expect(r.sounds.map((x) => x.id)).toEqual(['mg.count', 'mg.count', 'mg.count', 'mg.go']);
    // Each sound when its number showed.
    expect(r.sounds.map((x) => x.at)).toEqual([
      0,
      ms(C.numberSec),
      ms(2 * C.numberSec),
      ms(3 * C.numberSec),
    ]);
    wait(C.goSec);
    expect(done).toBe(1);
    // No more sounds after GO!.
    expect(r.sounds).toHaveLength(4);
  });
});
