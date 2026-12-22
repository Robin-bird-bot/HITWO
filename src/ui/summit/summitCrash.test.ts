/**
 * 51-past-hikes-pop-up-shops-and-trail-signs.md, section 12, "The crash" and
 * "The safe board": the summit screen can't freeze on its first frame or
 * lose a score.
 *
 * Tests run in Node (no DOM, no canvas): the scene gets a small stand-in for
 * the canvas and its 2D context, which throws like a real one when it's
 * asked to draw a missing frame. React's error boundaries don't run under
 * `renderToStaticMarkup`, so the boundary's parts are checked one by one.
 */
import { createElement, isValidElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hiker } from '../../engine';
import { hikeScore, scoreHike } from '../../engine/score';
import { fixtureGame } from '../../engine/test/fixtures';
import { memoryStorage, type MemoryStorage } from '../../store/test/memoryStorage';
import { clearCrash, LAST_CRASH_KEY, readCrash, recordCrash } from './crashRecord';
import { HikeScore } from './HikeEnd';
import { SAFE_NOTE, SafeBoard } from './SafeBoard';
import { SummitBoundary } from './SummitBoundary';
import { guardFrames, summitClock } from './summitFrame';
import { spriteOf, summitViewOf, summitWords } from './summitParty';
import { forceSafeBoard } from './summitPreview';
import { createSummitScene, timelineFor, type SummitLook } from './summitScene';
import { SummitScreen } from './SummitScreen';

/** A 2D context that does nothing, but throws as a browser does for a missing image. */
function fakeContext() {
  return {
    imageSmoothingEnabled: true,
    fillStyle: '',
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: () => {},
    fillRect: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    drawImage: (img: unknown) => {
      if (!img) throw new TypeError("Failed to execute 'drawImage': no image");
    },
  };
}
const fakeCanvas = () => {
  const ctx = fakeContext();
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
};

const LOOKS: readonly SummitLook[] = ['alpine', 'lava', 'glacier', 'abandoned'];
const hiker = (i: number, family: Hiker['family']): Hiker => {
  const base = fixtureGame().hikers[i % 4]!;
  return { ...base, id: `${base.id}-${i}`, family };
};
/** Parties of 1 to 4, with a Plush, a dog and a cat. */
const PARTIES: Hiker[][] = [
  [hiker(0, 'human')],
  [hiker(0, 'plush'), hiker(1, 'dog')],
  [hiker(0, 'cat'), hiker(1, 'human'), hiker(2, 'plush')],
  [hiker(0, 'human'), hiker(1, 'plush'), hiker(2, 'dog'), hiker(3, 'cat')],
];

let storage: MemoryStorage;
beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => fakeCanvas() });
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forceSafeBoard.set(false);
});

describe('51 §1.4: the summit freeze', () => {
  it('the old scene threw on a moment just before 0 (the race, pinned down)', () => {
    // The leader's walk frame was frames[Math.floor(t * 6) % 2]: -1 for t in (-1/6, 0).
    expect(Math.floor(-0.05 * 6) % 2).toBe(-1);
  });

  it('draws at negative, start and end times for every look and party', () => {
    for (const look of LOOKS) {
      for (const party of PARTIES) {
        const TL = timelineFor(look === 'abandoned', 7);
        const scene = createSummitScene(fakeCanvas(), {
          look,
          party: party.map(spriteOf),
          timeline: TL,
          fireworks: look === 'abandoned' ? null : party.length % 2 ? 'gold' : 'holo',
        });
        for (const t of [-0.2, -0.05, -1e-3, 0, TL.top, TL.overall + 0.5, TL.end, TL.end + 1])
          expect(() => scene.draw(t), `${look}, ${party.length} at ${t}`).not.toThrow();
      }
    }
  });

  it('draws every moment of the timeline, from before 0 to after the end', () => {
    for (const look of LOOKS) {
      const TL = timelineFor(look === 'abandoned', 7);
      const scene = createSummitScene(fakeCanvas(), {
        look,
        party: PARTIES[3]!.map(spriteOf),
        timeline: TL,
        fireworks: look === 'abandoned' ? null : 'holo',
      });
      for (let t = -0.5; t < TL.end + 2; t += 0.29)
        expect(() => scene.draw(t), `${look} at ${t}`).not.toThrow();
    }
  });

  it('the clock never runs below 0', () => {
    // The first frame's timestamp is often a few milliseconds before the start.
    expect(summitClock(1000, 1004, 0)).toBe(0);
    expect(summitClock(1000, 1300, 0)).toBe(0);
    expect(Object.is(summitClock(1000, 1000, 0), 0)).toBe(true);
    expect(summitClock(3000, 1000, 0)).toBe(2);
    // A skip adds its offset.
    expect(summitClock(2000, 1000, 3)).toBe(4);
    for (let ms = -50; ms <= 50; ms += 7)
      expect(summitClock(1000 + ms, 1000, 0)).toBeGreaterThanOrEqual(0);
  });

  it('a frame that throws jumps to the end (board, grade and buttons) and stops drawing', () => {
    const end = 12;
    const applied: [number, boolean][] = [];
    let draws = 0;
    let boardShown = false;
    const crashes: unknown[] = [];
    const guard = guardFrames({
      apply: (t, quiet) => {
        applied.push([t, quiet]);
        boardShown = t >= end;
      },
      draw: (t) => {
        draws++;
        if (t > 1) throw new TypeError("Cannot read properties of undefined (reading 'width')");
      },
      end,
      onCrash: (e) => crashes.push(e),
      onFail: () => {
        throw new Error('the end state should show');
      },
    });
    expect(guard.run(0.5, false)).toBe(true);
    expect(boardShown).toBe(false);
    expect(guard.run(1.5, false)).toBe(false);
    expect(guard.broken).toBe(true);
    expect(crashes).toHaveLength(1);
    expect(applied.at(-1)).toEqual([end + 1, true]);
    expect(boardShown).toBe(true);
    // No more frames are drawn.
    expect(guard.run(2, false)).toBe(false);
    expect(draws).toBe(2);
  });

  it('if even the end state fails, the safe board shows', () => {
    let failed = false;
    const guard = guardFrames({
      apply: () => {
        throw new Error('apply');
      },
      draw: () => {},
      end: 10,
      onCrash: () => {},
      onFail: () => (failed = true),
    });
    expect(guard.run(0, false)).toBe(false);
    expect(failed).toBe(true);
  });

  it('a scene that fails to build goes straight to the end', () => {
    const applied: number[] = [];
    const guard = guardFrames({
      apply: (t) => void applied.push(t),
      draw: () => {},
      end: 10,
      onCrash: (e) => recordCrash('frame', e),
      onFail: () => {},
    });
    guard.crash(new Error('no canvas'));
    expect(applied).toEqual([11]);
    expect(readCrash()?.where).toBe('frame');
  });
});

describe('51 §1.5: the safe board', () => {
  const strong = {
    attempts: 48,
    passes: 41,
    faced: 14,
    capsGained: 96,
    crafted: 14,
    partyLevel: 11,
    days: 19,
    injuries: 2,
    abandoned: 0,
  };
  const card = scoreHike(strong, {
    trailRows: 15,
    challengeShare: 0.5,
    partySize: 4,
    reachedSummit: true,
  });

  it('shows the title, every row with its letter, the overall, the note and the buttons', () => {
    const out = renderToStaticMarkup(
      createElement(SafeBoard, {
        card,
        abandoned: false,
        title: 'SUMMIT REACHED',
        sub: 'MOUNT HOOD · DAY 19',
        difficulty: 'MEDIUM',
        onNewHike: () => {},
        onTitle: () => {},
      }),
    );
    expect(out).toContain('aria-label="SUMMIT REACHED"');
    expect(out).toContain('data-safe');
    for (const r of card.rows) {
      expect(out).toContain(r.name.toUpperCase());
      expect(out).toContain(`>${r.shown}<`);
      if (r.letter) expect(out).toContain(`aria-label="${r.shown}, ${r.letter}"`);
    }
    expect(out).toContain(`aria-label="Overall: ${card.overall}"`);
    expect(out).toContain('ON MEDIUM');
    expect(out).toContain(SAFE_NOTE.replace(/'/g, '&#x27;'));
    expect(out).toContain('NEW HIKE');
    expect(out).toContain('MAIN MENU');
    // No canvas and nothing to skip.
    expect(out).not.toContain('<canvas');
    expect(out).not.toContain('CLICK TO SKIP');
  });

  it('on an abandoned hike: TRY AGAIN and MAIN MENU', () => {
    const out = renderToStaticMarkup(
      createElement(SafeBoard, {
        card,
        abandoned: true,
        title: 'HIKE ABANDONED',
        difficulty: 'MEDIUM',
        onNewHike: () => {},
        onTitle: () => {},
      }),
    );
    expect(out).toContain('TRY AGAIN');
    expect(out).toContain('MAIN MENU');
    expect(out).toContain('FINAL GRADE');
  });

  it('a summit screen that throws while rendering is caught and saved, and shows the safe board', () => {
    const state = { ...fixtureGame(), summit: true as const, day: 19 };
    // FORCE SAFE BOARD (debug) makes the real screen throw while rendering.
    forceSafeBoard.set(true);
    expect(() =>
      renderToStaticMarkup(
        createElement(SummitScreen, {
          view: summitViewOf(state),
          card,
          abandoned: false,
          onTitle: () => {},
        }),
      ),
    ).toThrow('FORCE SAFE BOARD');
    // The boundary: a render error turns it to its fallback…
    expect(SummitBoundary.getDerivedStateFromError()).toEqual({ failed: true });
    const boundary = new SummitBoundary({ children: 'screen', fallback: 'safe board' });
    expect(boundary.render()).toBe('screen');
    boundary.state = { failed: true };
    expect(boundary.render()).toBe('safe board');
    // …and saves the error.
    boundary.componentDidCatch(new Error('render broke'), {
      componentStack: '\n    at SummitScreen',
    });
    expect(readCrash()).toMatchObject({ where: 'render', message: 'render broke' });
    expect(readCrash()?.stack).toContain('at SummitScreen');

    // HikeScore's fallback is the safe board with this hike's own letters.
    const end = HikeScore({ state, onTitle: () => {} }) as ReactElement<{ fallback: ReactElement }>;
    expect(end.type).toBe(SummitBoundary);
    const fallback = end.props.fallback;
    expect(isValidElement(fallback)).toBe(true);
    const out = renderToStaticMarkup(fallback);
    const score = hikeScore(state);
    expect(out).toContain(`aria-label="${summitWords(summitViewOf(state), false).title}"`);
    expect(out).toContain(`data-letter="${score.overall.replace(/\+/g, 'p').replace('−', 'm')}"`);
    for (const r of score.rows)
      if (r.letter) expect(out).toContain(`aria-label="${r.shown}, ${r.letter}"`);
    // No NEW HIKE was given, so only MAIN MENU.
    expect(out).toContain('MAIN MENU');
    expect(out).not.toContain('NEW HIKE');
  });

  it('both kinds of crash land in last-crash', () => {
    recordCrash('frame', new TypeError("Cannot read properties of undefined (reading 'width')"));
    const frame = JSON.parse(storage.data.get(LAST_CRASH_KEY)!);
    expect(frame).toMatchObject({ where: 'frame', message: expect.stringContaining('width') });
    expect(typeof frame.at).toBe('string');
    expect(frame.stack).toContain('TypeError');
    recordCrash('render', new Error('render broke'));
    expect(readCrash()).toMatchObject({ where: 'render', message: 'render broke' });
    clearCrash();
    expect(readCrash()).toBeNull();
  });

  it('a crash with storage off is still safe', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(() => recordCrash('frame', new Error('x'))).not.toThrow();
    expect(readCrash()).toBeNull();
  });
});
