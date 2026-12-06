/**
 * The tutorial's screens (49-tutorial-gallery-and-rewards.md, sections 9.1,
 * 9.2, 9.4 and 9.5), rendered to text, and where its box and arrow go.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../content/tutorial';
import { BALANCE } from '../../config/balance';
import { boxAt, jump, next, startRun, type TutRun } from '../../tutorial/run';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { arrowSide, BOTTOM_CENTER, BOX, boxSpot, overlap, RAIL_W, unionOf } from './placement';
import { TutorialOverlay, type OverlayProps } from './TutorialOverlay';
import { TutorialsWindow } from './TutorialsWindow';

const none = () => undefined;
const overlay = (run: TutRun, targets: string[] = []) =>
  renderToStaticMarkup(
    createElement(TutorialOverlay, {
      lessons: LESSONS,
      run,
      targets,
      onNext: none,
      onBack: none,
      onSkip: none,
      onJump: none,
      onLeave: none,
      onNextLesson: none,
      onToTutorials: none,
      onStartHike: none,
      onMenu: none,
    } satisfies OverlayProps),
  );

describe('the Tutorials window (9.1)', () => {
  it('has the kicker, the title, FULL TUTORIAL and a button for each lesson, finished ones checked', () => {
    const html = renderToStaticMarkup(
      createElement(TutorialsWindow, {
        passName: 'Claude',
        finished: ['goals'],
        onStart: none,
        onBack: none,
        onClose: none,
      }),
    );
    expect(html).toContain('TUTORIAL · CLAUDE');
    expect(html).toContain('Learn to Hike');
    expect(html).toContain('FULL TUTORIAL');
    expect(html).toContain('Every lesson, in order.');
    for (const l of LESSONS) {
      expect(html).toContain(`>${l.name}<`);
      expect(html).toContain(l.line);
    }
    expect(html).toContain('aria-label="2. Goals (finished)"');
    expect(html).toContain('aria-label="1. Getting Started"');
    expect(html.match(/data-done="true"/g)).toHaveLength(1);
  });
});

describe('Ranger Finn’s box and the rail (9.2, 9.4, 9.5)', () => {
  it('a reading box: RANGER FINN, its words with the numbers filled in, ← BACK and NEXT', () => {
    const html = overlay(startRun(null));
    expect(html).toContain('RANGER FINN');
    expect(html).toContain('ranger-finn.png');
    expect(html).toContain('← BACK');
    expect(html).toContain('>NEXT<');
    expect(html).not.toContain('SKIP THIS STEP');
    // The first box can't go back.
    expect(html).toMatch(/disabled=""[^>]*>← BACK/);
  });

  it('a box that waits for something done: no NEXT, and SKIP THIS STEP', () => {
    let r = jump(startRun(null), 3, 1);
    expect(boxAt(LESSONS, r).wait?.kind).toBe('action');
    const html = overlay(r);
    expect(html).toContain('SKIP THIS STEP');
    expect(html).not.toContain('>NEXT<');
    expect(html).toContain('One way: drag Wyatt’s token');
    // Three boxes, the first showing.
    expect(html.match(/<i data-on="true"><\/i>/g)).toHaveLength(1);
    r = next(LESSONS, r);
    expect(r.pos.box).toBe(0);
  });

  it('numbers come from balance.ts', () => {
    const html = overlay(jump(startRun(null), 3, 2));
    expect(html).toContain(
      `Moving along a line costs Appetite: ${BALANCE.lines.baseAppetite.normal} on most lines, ${BALANCE.lines.baseAppetite.paved} on a paved one.`,
    );
  });

  it('the rail: a circle for each lesson, the current one’s subsections as dots', () => {
    const html = overlay(jump(startRun(null), 3, 0));
    expect(html.match(/data-state="here"/g)).toHaveLength(1);
    expect(html.match(/data-state="later"/g)).toHaveLength(LESSONS.length - 1);
    for (const s of LESSONS[3]!.subsections)
      expect(html).toContain(`aria-label="${s.id} · ${s.title}"`);
    expect(html).toContain('aria-label="4 · Movement"');
  });

  it('the end of a lesson, and of Full Tutorial', () => {
    const lesson: TutRun = { ...startRun(1), end: 'lesson', finished: ['goals'] };
    const one = overlay(lesson);
    expect(one).toContain('That’s the end of Goals.');
    expect(one).toContain('NEXT LESSON');
    const all = overlay({ ...startRun(null), end: 'all' });
    expect(all).toContain('That’s everything you need to know. Ready for a real hike?');
    expect(all).toContain('START A HIKE');
    expect(all).toContain('BACK TO MENU');
  });
});

describe('where the box and the arrow go', () => {
  it('nothing highlighted: bottom center', () => {
    expect(boxSpot([])).toEqual(BOTTOM_CENTER);
    expect(BOTTOM_CENTER.x + BOX.w / 2).toBe(STAGE_WIDTH / 2);
  });

  it('beside what it points at, without covering it, and clear of the rail', () => {
    const targets = [
      { x: 700, y: 80, w: 200, h: 60 },
      { x: 700, y: 860, w: 200, h: 80 },
      { x: 90, y: 300, w: 160, h: 400 },
      { x: 1300, y: 300, w: 200, h: 300 },
      { x: 600, y: 300, w: 400, h: 300 },
    ];
    for (const t of targets) {
      const p = boxSpot([t]);
      expect(overlap({ ...p, ...BOX }, t), JSON.stringify(t)).toBe(0);
      expect(p.x).toBeGreaterThanOrEqual(RAIL_W);
      expect(p.x + BOX.w).toBeLessThanOrEqual(STAGE_WIDTH);
      expect(p.y + BOX.h).toBeLessThanOrEqual(STAGE_HEIGHT);
    }
  });

  it('something too big to miss (the map): the spot that covers least', () => {
    const map = { x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT };
    const p = boxSpot([map]);
    expect(p.y + BOX.h).toBeLessThanOrEqual(STAGE_HEIGHT);
  });

  it('with several targets, never over the first one (the one to act on)', () => {
    // Hiker Select's keys step: KEYS at the top right, the list along the bottom.
    const keys = { x: 1296, y: 30, w: 120, h: 44 };
    const list = { x: 20, y: 480, w: 1560, h: 520 };
    const box = { ...boxSpot([keys, list]), ...BOX };
    expect(overlap(box, keys)).toBe(0);
    expect(overlap(box, list)).toBe(0);
  });

  it('over a big window, the box keeps off its bottom (the buttons)', () => {
    // The scavenge window: nearly the whole stage.
    const win = { x: 200, y: 90, w: 1200, h: 810 };
    const box = { ...boxSpot([win]), ...BOX };
    expect(box.y + BOX.h).toBeLessThan(win.y + (win.h * 2) / 3);
  });

  it('a revealed card and CLICK TO OPEN under it: the box keeps clear of both', () => {
    const card = { x: 660, y: 267, w: 280, h: 392 };
    const hint = { x: 700, y: 690, w: 200, h: 34 };
    const box = { ...boxSpot([card, hint]), ...BOX };
    expect(overlap(box, card)).toBe(0);
    expect(overlap(box, hint)).toBe(0);
  });

  it('the arrow comes from the roomiest side, not the box’s', () => {
    const t = { x: 700, y: 100, w: 200, h: 60 };
    expect(arrowSide(t)).toBe('bottom');
    const box = { ...boxSpot([t]), ...BOX };
    expect(arrowSide(t, box)).not.toBe('bottom');
    expect(unionOf([t, { x: 0, y: 0, w: 10, h: 10 }])).toEqual({ x: 0, y: 0, w: 900, h: 160 });
    expect(unionOf([])).toBeNull();
  });
});
