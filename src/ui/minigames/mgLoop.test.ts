/**
 * A minigame's loop (32-audio-system.md, section 6): a new volume glides the
 * playing loop there instead of starting it over (Abandoned Ranger Station's
 * heartbeat, louder while a bear sniffs at the hiding spot: 55, section 2.3).
 * And a demo's loops are silent from its first frame (59, section 5).
 *
 * React's hooks are stood in for by a small runner: effects run after each
 * "render" when their deps change, cleanups first.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const r = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  effects: [] as ({ deps: readonly unknown[]; cleanup?: () => void } | undefined)[],
  ref: 0,
  effect: 0,
  queue: [] as { k: number; run: () => void | (() => void); deps: readonly unknown[] }[],
  /** What `useContext` gives: the demo's flag. */
  demo: false,
}));

vi.mock('react', () => ({
  createContext: (v: unknown) => ({ default: v }),
  useContext: () => r.demo,
  useRef: (v: unknown) => (r.refs[r.ref++] ??= { current: v }),
  useEffect: (run: () => void | (() => void), deps: readonly unknown[]) => {
    const k = r.effect++;
    const old = r.effects[k];
    if (old && old.deps.length === deps.length && deps.every((d, j) => Object.is(d, old.deps[j])))
      return;
    r.queue.push({ k, run, deps });
  },
}));

const handles = vi.hoisted(
  () =>
    [] as {
      volume: number;
      setVolume: ReturnType<typeof vi.fn>;
      fadeOut: ReturnType<typeof vi.fn>;
    }[],
);
vi.mock('../../audio/engine', () => ({
  loop: (_id: string, options: { volume: number }) => {
    const h = { volume: options.volume, setVolume: vi.fn(), fadeOut: vi.fn() };
    handles.push(h);
    return h;
  },
  sfx: () => ({ stop() {} }),
}));

const { muteSounds, useMgLoop } = await import('./sound');
const DEMO_RUNNER = (await import('./DemoRunner.tsx?raw')).default;

/** The hook as a component would call it. */
function Heartbeat({ on, volume }: { on: boolean; volume: number }) {
  useMgLoop('ghost.heartbeat', on, volume);
  return null;
}

/** One render, then its effects: the changed ones' cleanups, then their setups. */
function render(on: boolean, volume: number) {
  r.ref = 0;
  r.effect = 0;
  r.queue = [];
  Heartbeat({ on, volume });
  for (const q of r.queue) r.effects[q.k]?.cleanup?.();
  for (const q of r.queue) {
    const cleanup = q.run();
    r.effects[q.k] = { deps: q.deps, ...(cleanup ? { cleanup } : {}) };
  }
}

describe('useMgLoop', () => {
  beforeEach(() => {
    r.refs = [];
    r.effects = [];
    r.demo = false;
    handles.length = 0;
  });

  it('a new volume glides the playing loop there; it never starts it over', () => {
    render(true, 0.7);
    expect(handles.map((h) => h.volume)).toEqual([0.7]);
    // A bear starts sniffing: louder, the same loop.
    render(true, 1);
    render(true, 1);
    expect(handles).toHaveLength(1);
    expect(handles[0]!.setVolume).toHaveBeenCalledWith(1, 0.2);
    expect(handles[0]!.fadeOut).not.toHaveBeenCalled();
    // It gives up: back to the near level, still the same loop.
    render(true, 0.7);
    expect(handles).toHaveLength(1);
    expect(handles[0]!.setVolume).toHaveBeenLastCalledWith(0.7, 0.2);
    // Off: it fades out. On again at a new level: a new loop at that level.
    render(false, 0.7);
    expect(handles[0]!.fadeOut).toHaveBeenCalledTimes(1);
    render(true, 1);
    expect(handles.map((h) => h.volume)).toEqual([0.7, 1]);
  });

  // 59, section 5: Dodge's bees, Sleeping Bear's snore, Spooky Ghost's
  // heartbeat… are on from a game's first frame. React runs a child's effects
  // before its parent's, so the demo's mute must come first.
  it('a loop on from a demo game’s first frame stays silent', () => {
    // The demo mutes in a layout effect: before any of the game's effects run.
    expect(DEMO_RUNNER).toMatch(/useLayoutEffect\(\(\) => muteSounds\(\), \[\]\)/);
    expect(DEMO_RUNNER).not.toMatch(/useEffect\(\(\) => muteSounds\(\)/);
    // So the game's first frame finds the sound muted: no loop.
    const unmute = muteSounds();
    render(true, 1);
    expect(handles).toHaveLength(0);
    unmute();
    // And the loop checks the demo itself too (a demo without the mute).
    r.refs = [];
    r.effects = [];
    r.demo = true;
    render(true, 1);
    expect(handles).toHaveLength(0);
    // Out of the demo, the same loop plays.
    r.refs = [];
    r.effects = [];
    r.demo = false;
    render(true, 1);
    expect(handles).toHaveLength(1);
  });
});
