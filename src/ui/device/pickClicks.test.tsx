/**
 * How are you playing?'s halves at work (62-posters-covers-and-colors.md,
 * sections 3 and 7): a click or tap on either half picks it (`setDevice`,
 * and the sound wakes), Enter or Space picks the last pick, and the arrows
 * move between the halves. There's no page here, so React's hooks are stood
 * in for: state keeps its first value, and effects wait to be run by hand.
 */
import { isValidElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audio } from '../../audio/engine';
import type { Device } from '../app/device';
import { DevicePick } from './DevicePick';

const h = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
  last: null as 'computer' | 'phone' | null,
  setDevice: vi.fn(),
}));

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useState: (init: unknown) => [
      typeof init === 'function' ? (init as () => unknown)() : init,
      () => {},
    ],
    useRef: (init: unknown) => ({ current: init }),
    useEffect: (run: () => void | (() => void)) => {
      h.effects.push(run);
    },
    useSyncExternalStore: <T,>(_: unknown, get: () => T, server?: () => T) => (server ?? get)(),
  };
});

vi.mock('../app/device', async (original) => ({
  ...(await original<typeof import('../app/device')>()),
  lastPick: () => h.last,
  setDevice: h.setDevice,
}));

interface Half {
  'aria-label': string;
  onClick(): void;
  ref(el: { focus(): void } | null): void;
}

/** The halves' buttons in the screen's element tree. */
function halvesIn(node: ReactNode): Half[] {
  if (Array.isArray(node)) return node.flatMap(halvesIn);
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  // React 18 keeps an element's ref beside its props.
  const { ref } = node as unknown as { ref: Half['ref'] };
  const own = node.type === 'button' ? [{ ...(node.props as object), ref } as Half] : [];
  return [...own, ...halvesIn(node.props.children)];
}

let picked: Device[] = [];
const screen = () => {
  h.effects = [];
  return halvesIn(DevicePick({ onPicked: (d) => picked.push(d) }));
};

let unlock: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  picked = [];
  h.last = null;
  h.setDevice.mockClear();
  unlock = vi.spyOn(audio, 'unlock').mockImplementation(() => null);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Runs the screen's effects on a stand-in window; returns its key listener. */
function keys(): (key: string) => boolean {
  const listeners: ((e: KeyboardEvent) => void)[] = [];
  vi.stubGlobal('window', {
    addEventListener: (type: string, fn: (e: KeyboardEvent) => void) => {
      if (type === 'keydown') listeners.push(fn);
    },
    removeEventListener: () => {},
  });
  for (const run of h.effects) run();
  expect(listeners).toHaveLength(1);
  return (key) => {
    let prevented = false;
    const e = { key, target: null, preventDefault: () => (prevented = true) };
    listeners[0]!(e as unknown as KeyboardEvent);
    return prevented;
  };
}

describe('62 section 3: picking a half', () => {
  it('two halves, Computer then Phone, each a button', () => {
    expect(screen().map((b) => b['aria-label'])).toEqual([
      'Computer: mouse and keyboard',
      'Phone: touch, held sideways',
    ]);
  });

  it('a click or tap on either half calls setDevice, wakes the sound and moves on', () => {
    const [computer, phone] = screen();
    computer!.onClick();
    expect(h.setDevice).toHaveBeenLastCalledWith('computer');
    expect(picked).toEqual(['computer']);
    phone!.onClick();
    expect(h.setDevice).toHaveBeenLastCalledWith('phone');
    expect(picked).toEqual(['computer', 'phone']);
    expect(unlock).toHaveBeenCalledTimes(2);
  });

  it('Enter or Space picks the last pick', () => {
    h.last = 'phone';
    screen();
    const press = keys();
    expect(press('Enter')).toBe(true);
    expect(h.setDevice).toHaveBeenLastCalledWith('phone');
    expect(picked).toEqual(['phone']);
    h.last = 'computer';
    screen();
    keys()(' ');
    expect(h.setDevice).toHaveBeenLastCalledWith('computer');
    expect(unlock).toHaveBeenCalledTimes(2);
  });

  it('the very first time, Enter waits for a pick', () => {
    screen();
    expect(keys()('Enter')).toBe(false);
    expect(h.setDevice).not.toHaveBeenCalled();
    expect(picked).toEqual([]);
  });

  it('the arrows move to a half (it lights as it takes the focus), without picking', () => {
    const [computer, phone] = screen();
    const focus = { computer: vi.fn(), phone: vi.fn() };
    computer!.ref({ focus: focus.computer });
    phone!.ref({ focus: focus.phone });
    const press = keys();
    expect(press('ArrowRight')).toBe(true);
    expect(focus.phone).toHaveBeenCalledTimes(1);
    press('ArrowLeft');
    expect(focus.computer).toHaveBeenCalledTimes(1);
    press('ArrowDown');
    expect(focus.phone).toHaveBeenCalledTimes(2);
    expect(h.setDevice).not.toHaveBeenCalled();
  });
});
