/**
 * The paw marks for a player with the sound off (57-minigame-changes.md,
 * section 1.1): toward the bear, at the screen's edge, as bright as the step
 * is loud, at most a few.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import type { BearStep } from '../../../minigames/creepyStation/logic';
import { VIEW } from '../station/coords';
import { StepMarks } from './StepMarks';
import { edgePoint } from './stepSense';

const S = BALANCE.minigames.creepyStation.steps;

const step = (n: number, at: number, from: { x: number; y: number }, volume = 1): BearStep => ({
  n,
  at,
  bear: 0,
  heard: { volume, pan: 0, rate: S.rate, from, muffled: false },
});

describe('57 §1.1: paw marks when the sound is off', () => {
  it('a mark goes to the edge of the view toward the sound', () => {
    const mid = { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 };
    const right = edgePoint(mid, 0);
    expect(right.y).toBeCloseTo(mid.y);
    expect(right.x).toBeGreaterThan(VIEW.x + VIEW.w - 10);
    expect(right.x).toBeLessThan(VIEW.x + VIEW.w);
    const up = edgePoint(mid, -Math.PI / 2);
    expect(up.x).toBeCloseTo(mid.x);
    expect(up.y).toBeLessThan(VIEW.y + 10);
  });

  it('shows the recent heard steps, at most a few, as bright as they’re loud', () => {
    const pos = { x: 10.5, y: 10.5 };
    const steps = [1, 2, 3, 4, 5].map((n) => step(n, 1 + n * 0.05, { x: 20, y: 10.5 }, 0.5));
    const html = renderToStaticMarkup(
      createElement(
        'svg',
        null,
        createElement(StepMarks, {
          game: { steps, time: 1.3, pos },
          shift: { x: 0, y: 0 },
          reduced: true,
        }),
      ),
    );
    expect(html.match(/<g opacity=/g)).toHaveLength(S.marksMost);
    expect(html).toContain('opacity="0.5"');
    // Old steps and unheard ones leave no mark.
    const old = renderToStaticMarkup(
      createElement(
        'svg',
        null,
        createElement(StepMarks, {
          game: { steps: [{ ...step(1, 0, pos), heard: null }, step(2, 0, pos)], time: 5, pos },
          shift: { x: 0, y: 0 },
          reduced: false,
        }),
      ),
    );
    expect(old).not.toContain('data-step-marks');
  });
});
