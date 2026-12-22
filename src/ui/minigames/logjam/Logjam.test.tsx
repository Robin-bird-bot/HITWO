/**
 * Logjam on the screen (83-movement-crossroads-and-logjam.md, section 3.3):
 * a log let go outside the game still lands, a cancelled finger moves
 * nothing, and the result line is clear of the hint strip.
 *
 * There's no browser here, so React's hooks are stood in for by a small
 * runner that keeps the component's state between "renders", and the game's
 * frame (`GameShell`) is read straight from what the component returns.
 */
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { minigameHiker } from '../../../minigames/hikers';
import { newLogjam, room, tick, type LogjamState } from '../../../minigames/logjam/logic';
import type { ShellProps } from '../shell/GameShell';
import quickCss from '../quick/Quick.module.css?raw';
import css from './Logjam.module.css?raw';

const r = vi.hoisted(() => ({
  states: [] as unknown[],
  refs: [] as { current: unknown }[],
  state: 0,
  ref: 0,
}));

vi.mock('react', async (real) => {
  const React = await real<typeof import('react')>();
  const hooks = {
    useState: (init: unknown) => {
      const k = r.state++;
      if (!(k in r.states)) r.states[k] = typeof init === 'function' ? init() : init;
      const set = (next: unknown) => {
        r.states[k] = typeof next === 'function' ? next(r.states[k]) : next;
      };
      return [r.states[k], set];
    },
    useRef: (v: unknown) => (r.refs[r.ref++] ??= { current: v }),
    useContext: (c: { _currentValue: unknown }) => c._currentValue,
    useSyncExternalStore: (_: unknown, get: () => unknown, server?: () => unknown) =>
      (server ?? get)(),
    useMemo: (make: () => unknown) => make(),
    useCallback: (f: unknown) => f,
    useEffect: () => undefined,
    useLayoutEffect: () => undefined,
  };
  return { ...React, ...hooks, default: { ...React, ...hooks } };
});
// The pointer's place on the page is its place on the scene.
vi.mock('../sceneCoords', () => ({ toScene: (_: unknown, x: number, y: number) => ({ x, y }) }));
vi.mock('../sound', () => ({ mgSfx: () => undefined }));

const { Logjam } = await import('./Logjam');

const SEED = 4;
const TIER = 1;
const CELL = 24;
const X0 = 88;
const Y0 = 32;

/** One render: what the component gives its frame now. */
function shell(): ShellProps {
  r.state = 0;
  r.ref = 0;
  const el = Logjam({
    settings: { tier: TIER },
    hikers: [minigameHiker('finn'), minigameHiker('mom')],
    seed: SEED,
    onDone: () => undefined,
  }) as ReactElement<ShellProps>;
  return el.props;
}
const game = () => r.states[0] as LogjamState;
const put = (s: LogjamState) => (r.states[0] = s);
const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);

const capture = vi.fn();
const at = (x: number, y: number, pointerId = 1) =>
  ({
    clientX: x,
    clientY: y,
    pointerId,
    preventDefault: () => undefined,
    currentTarget: { setPointerCapture: capture },
  }) as never;

/** A log with room to slide forward, and the middle of its first cell. */
function movable() {
  const { logs } = game();
  const i = logs.findIndex((_, k) => room(logs, k)[1] > 0);
  const l = logs[i]!;
  return { i, l, x: X0 + (l.c + 0.5) * CELL, y: Y0 + (l.r + 0.5) * CELL, fwd: room(logs, i)[1] };
}

beforeEach(() => {
  r.states = [];
  r.refs = [];
  capture.mockClear();
  shell();
});

describe('83 §3.1: dragging a log', () => {
  it('keeps the pointer, so one let go far outside the game still finishes the slide', () => {
    const { i, l, x, y, fwd } = movable();
    shell().onPointerDown!(at(x, y));
    expect(capture).toHaveBeenCalledWith(1);
    // Past the game's right (or bottom) edge.
    const out = l.h ? at(900, y) : at(x, 900);
    shell().onPointerMove!(out);
    shell().onPointerUp!(out);
    const now = game().logs[i]!;
    expect([now.r - l.r, now.c - l.c]).toEqual(l.h ? [0, fwd] : [fwd, 0]);
    expect(game().moves).toBe(1);
    // Nothing's left in hand.
    shell().onPointerMove!(at(x, y));
    shell().onPointerUp!(at(x, y));
    expect(game().moves).toBe(1);
  });

  it('a cancelled finger drops the log where it was, and a second finger does nothing', () => {
    const { i, l, x, y } = movable();
    shell().onPointerDown!(at(x, y));
    shell().onPointerMove!(at(x + 60, y + 60));
    shell().onPointerDown!(at(x, y, 2));
    shell().onPointerUp!(at(x + 60, y + 60, 2));
    expect(game().moves).toBe(0);
    shell().onPointerCancel!(at(x + 60, y + 60));
    shell().onPointerUp!(at(x + 60, y + 60));
    expect(game().logs[i]).toEqual(l);
    expect(game().moves).toBe(0);
  });

  it('a log in hand as the time runs out is let go, and doesn’t slide the next hiker’s', () => {
    const { x, y } = movable();
    shell().onPointerDown!(at(x, y));
    shell().onPointerMove!(at(x + 60, y + 60));
    let s: LogjamState = { ...game(), clock: 0.001 };
    while (s.turns.at === 0) s = tick(s, 1 / 30);
    put({ ...s, turns: { ...s.turns, handoff: 0 } });
    shell().onPointerMove!(at(x + 60, y + 60));
    shell().onPointerUp!(at(x + 60, y + 60));
    expect(game().logs).toEqual(s.logs);
    expect(game().moves).toBe(0);
  });
});

describe('83 §3: the words', () => {
  it('FREED IN n MOVES! and STILL JAMMED are in the result’s box, and gone once the answer plays', () => {
    expect(html(shell().overlay)).toBe('');
    const start = game();
    put({ ...start, done: true, doneAt: start.time, moves: 6, passed: { finn: true } });
    expect(html(shell().overlay)).toMatch(/data-result="freed"[^>]*>FREED IN 6 MOVES!</);
    let s = tick({ ...start, clock: 0.001 }, 1 / 60);
    put(s);
    expect(html(shell().overlay)).toMatch(/data-result="jammed"[^>]*>STILL JAMMED</);
    while (!s.answer) s = tick(s, 1 / 60);
    put(s);
    const n = s.puzzle.solution.length;
    expect(html(shell().overlay)).toContain('HERE’S HOW IT GOES');
    expect(html(shell().overlay)).not.toContain('STILL JAMMED');
    expect(shell().meter!.label).toBe(`ANSWER · MOVE 0/${n}`);
    // Pressing a log does nothing while it plays.
    const { x, y } = movable();
    shell().onPointerDown!(at(x, y));
    expect(capture).not.toHaveBeenCalled();
    while (s.time < s.answer!.until - 0.1) s = tick(s, 1 / 60);
    put(s);
    expect(shell().meter!.label).toBe(`ANSWER · MOVE ${n}/${n}`);
  });

  it('the boxes sit over the banks: the result’s above the hint strip, the answer’s above the board', () => {
    const px = (sheet: string, rule: string, prop: string) => {
      for (const m of sheet.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (!m[1]!.split(',').some((x) => x.trim().split('\n').at(-1)!.trim() === rule)) continue;
        const v = new RegExp(`(?:^|[;\\s])${prop}: ([\\d.]+)px`).exec(m[2]!);
        if (v) return Number(v[1]);
      }
      throw new Error(`No ${prop} on ${rule}`);
    };
    const strip = px(quickCss, '.hint', 'top');
    const logsEnd = Y0 + 6 * CELL;
    const top = px(css, '.result', 'top');
    expect(top).toBeGreaterThanOrEqual(logsEnd);
    // Its shadow too.
    expect(top + px(css, '.result', 'height') + 1.25).toBeLessThan(strip);
    expect(px(css, '.answer', 'top') + px(css, '.answer', 'height')).toBeLessThanOrEqual(Y0);
  });

  it('a press between two hikers’ turns picks nothing up', () => {
    const start = newLogjam({ tier: TIER }, ['finn'], SEED);
    put({ ...start, turns: { ...start.turns, handoff: 1 } });
    const { x, y } = movable();
    shell().onPointerDown!(at(x, y));
    expect(capture).not.toHaveBeenCalled();
  });
});
