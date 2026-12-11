/**
 * `memoryPair()` (61-play-together-test.md, sections 2 and 9): two ends in
 * memory, with lag, wobble and drops from a seeded random; and the folder's
 * rules: only `peerLink.ts` imports `peerjs` (and only through `import()`),
 * and the engine imports nothing from `src/net/`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Msg } from './protocol';
import { memoryPair } from './transport';

/** A seeded stream of numbers in [0, 1). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('memoryPair', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('delivers each way, on a timer, never inside send', () => {
    const [a, b] = memoryPair();
    const atB: Msg[] = [];
    const atA: Msg[] = [];
    b.onMessage((m) => atB.push(m));
    a.onMessage((m) => atA.push(m));
    a.send({ t: 'ping', id: 1 });
    b.send({ t: 'pong', id: 1 });
    expect(atB).toEqual([]);
    vi.advanceTimersByTime(0);
    expect(atB).toEqual([{ t: 'ping', id: 1 }]);
    expect(atA).toEqual([{ t: 'pong', id: 1 }]);
  });

  it('arrives late by the lag, give or take the wobble', () => {
    const [a, b] = memoryPair({ a: { lagMs: 60, wobbleMs: 20 }, random: seeded(1) });
    const got: number[] = [];
    b.onMessage(() => got.push(Date.now()));
    const start = Date.now();
    for (let i = 0; i < 50; i++) a.send({ t: 'pos', seq: i, x: 0, y: 0, moving: true });
    vi.advanceTimersByTime(39);
    expect(got).toHaveLength(0);
    vi.advanceTimersByTime(42);
    expect(got).toHaveLength(50);
    const late = got.map((t) => t - start);
    expect(Math.min(...late)).toBeGreaterThanOrEqual(40);
    expect(Math.max(...late)).toBeLessThanOrEqual(80);
    expect(new Set(late).size).toBeGreaterThan(5);
  });

  it('drops a share of the messages it picks, and only those', () => {
    const [a, b] = memoryPair({
      a: { drop: 0.05, dropOnly: (m) => m.t === 'pos' },
      random: seeded(5),
    });
    const got: Msg[] = [];
    b.onMessage((m) => got.push(m));
    for (let i = 0; i < 1000; i++) a.send({ t: 'pos', seq: i, x: 0, y: 0, moving: true });
    for (let i = 0; i < 100; i++) a.send({ t: 'ping', id: i });
    vi.advanceTimersByTime(10);
    const pos = got.filter((m) => m.t === 'pos').length;
    expect(pos).toBeGreaterThan(920);
    expect(pos).toBeLessThan(980);
    expect(got.filter((m) => m.t === 'ping')).toHaveLength(100);
  });

  it("goes through the protocol's check: what isn't a message never arrives", () => {
    const [a, b] = memoryPair();
    const got: Msg[] = [];
    b.onMessage((m) => got.push(m));
    a.send({ t: 'nope' } as unknown as Msg);
    a.send({ t: 'pos', seq: 1, x: 1, y: 1 } as unknown as Msg);
    vi.advanceTimersByTime(10);
    expect(got).toEqual([]);
  });

  it('a close reaches the other end after what was already sent; nothing after it', () => {
    const [a, b] = memoryPair({ a: { lagMs: 30, wobbleMs: 10 }, random: seeded(3) });
    const events: string[] = [];
    b.onMessage((m) => events.push(m.t));
    b.onClose(() => events.push('closed'));
    let aClosed = false;
    a.onClose(() => (aClosed = true));
    a.send({ t: 'bye' });
    a.close();
    a.send({ t: 'start' });
    vi.advanceTimersByTime(100);
    expect(events).toEqual(['bye', 'closed']);
    // The end that closed isn't told it closed.
    expect(aClosed).toBe(false);
    b.send({ t: 'ping', id: 1 });
    vi.advanceTimersByTime(100);
    expect(events).toEqual(['bye', 'closed']);
  });
});

describe("the folder's rules", () => {
  const SOURCES = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  const all = Object.entries(SOURCES);

  it('only peerLink.ts imports peerjs, and the rest load it with import()', () => {
    const importers = all.filter(([, text]) => /from 'peerjs'|import\('peerjs'\)/.test(text));
    expect(importers.map(([path]) => path)).toEqual(['/src/net/peerLink.ts']);
    const statics = all.filter(([, text]) => /^import[^;]*from '\.\/peerLink'/m.test(text));
    expect(statics).toEqual([]);
    expect(SOURCES['/src/net/session.ts']).toContain("import('./peerLink')");
  });

  it('the engine imports nothing from src/net', () => {
    const engine = all.filter(([path]) => path.startsWith('/src/engine/'));
    expect(engine.length).toBeGreaterThan(0);
    for (const [path, text] of engine) expect(text, path).not.toMatch(/['/]net\//);
  });
});
