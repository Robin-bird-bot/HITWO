/**
 * The sip in the Minigame Gallery (76-daily-paths-geocache-and-gallery.md,
 * section 6): every still is muted while it's up, and a count's sound plays
 * only when the count goes up, never in a still.
 *
 * Node can't run a mounted component's effects, so React's layout effect is
 * stood in for by one that runs at once (the browser check covers mounting).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactElement } from 'react';

const cleanups = vi.hoisted(() => [] as (() => void)[]);
vi.mock('react', async () => {
  const real = await vi.importActual<typeof import('react')>('react');
  return {
    ...real,
    useLayoutEffect: (run: () => void | (() => void)) => {
      const undo = run();
      if (undo) cleanups.push(undo);
    },
  };
});

const { StillFrame } = await import('./StillFrame');
const { PREVIEWS } = await import('./runners');
const { soundsMuted } = await import('./sound');
const { wentUp } = await import('./wentUp');

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

describe('76 §6: stills make no sound', () => {
  it('a StillFrame mutes minigame sounds while it’s up, and only then', () => {
    expect(soundsMuted()).toBe(false);
    StillFrame({ children: null });
    expect(soundsMuted()).toBe(true);
    cleanups.pop()!();
    expect(soundsMuted()).toBe(false);
  });

  it('every PREVIEWS still is drawn inside a StillFrame', () => {
    const ids = Object.keys(PREVIEWS);
    expect(ids.length).toBeGreaterThan(60);
    for (const id of ids) {
      const Still = PREVIEWS[id] as (props: object) => ReactElement;
      const out = Still({ settings: {}, hikers: [] });
      expect(isValidElement(out), id).toBe(true);
      expect(out.type, id).toBe(StillFrame);
    }
  });

  it('a count’s sound: only when it went up, and never in a still', () => {
    expect(wentUp(0, 1)).toBe(true);
    expect(wentUp(3, 4)).toBe(true);
    // A still built with servings already made (Cocoa Counter) mounts at 3: no sip.
    expect(wentUp(3, 3)).toBe(false);
    expect(wentUp(4, 3)).toBe(false);
    expect(wentUp(0, 5, true)).toBe(false);
  });
});
