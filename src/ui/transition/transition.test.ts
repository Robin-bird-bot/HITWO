import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  coverRadius,
  SIGN_NAME_BOX,
  signNameFit,
  spotlightBlack,
  spotlightMs,
  spotlightSteps,
  type SpotlightView,
} from './transition';

const S = BALANCE.ui.overhaul.spotlight;

describe('the spotlight (35-ui-overhaul.md, section 10)', () => {
  it('closes to 90 px, holds, goes black, changes, then opens', () => {
    const steps = spotlightSteps({ cover: 1500 });
    expect(steps.map((s) => s.kind)).toEqual(['iris', 'wait', 'iris', 'change', 'wait', 'iris']);
    expect(steps[0]).toMatchObject({ r0: 1500, r1: S.minR, ms: S.closeMs, sound: 'trans.irisIn' });
    expect(steps[1]).toMatchObject({ ms: S.holdMs });
    expect(steps[2]).toMatchObject({ r0: S.minR, r1: 0, ms: S.blackMs });
    expect(steps[5]).toMatchObject({ r0: 0, r1: 1500, ms: S.openMs, sound: 'trans.irisOut' });
    expect(spotlightMs(steps)).toBe(S.closeMs + S.holdMs + S.blackMs + S.gapMs + S.openMs);
  });

  it('checking in, the sign drops in on black, then a clock wipe (36-phase-12b.md, section 6)', () => {
    const steps = spotlightSteps({ cover: 1500, sign: true });
    expect(steps.map((s) => s.kind)).toEqual(['iris', 'wait', 'iris', 'change', 'sign', 'wipe']);
    expect(steps[4]).toEqual({
      kind: 'sign',
      ms: S.signDropMs + S.signHoldMs,
      landMs: S.signLandMs,
      sound: 'trans.sign',
    });
    expect(steps[5]).toEqual({
      kind: 'wipe',
      ms: S.wipeMs,
      sound: 'trans.wipe',
      then: 'station.enter',
    });
    // The drop is [1.25 s], the hold [1.1 s] and the wipe [0.85 s].
    expect([S.signDropMs, S.signHoldMs, S.wipeMs]).toEqual([1250, 1100, 850]);
    // No iris opening: the wipe reveals the station.
    expect(steps.filter((s) => s.kind === 'iris')).toHaveLength(2);
  });

  it('with reduced motion, a short fade instead (0.4 s checking in, with no sign)', () => {
    expect(spotlightSteps({ cover: 1500, reduced: true })).toEqual([
      { kind: 'fade', to: 1, ms: S.fadeMs },
      { kind: 'change' },
      { kind: 'fade', to: 0, ms: S.fadeMs },
    ]);
    const steps = spotlightSteps({ cover: 1500, reduced: true, sign: true });
    expect(steps).toEqual([
      { kind: 'fade', to: 1, ms: 400 },
      { kind: 'change' },
      { kind: 'fade', to: 0, ms: 400, then: 'station.enter' },
    ]);
    expect(S.signFadeMs).toBe(400);
  });

  it('fits every station’s name on the sign: smaller when long, never squeezed past 84%', () => {
    expect(signNameFit('BEA-R-E-I')).toEqual({ size: 36, squeeze: false });
    // The prototype's Finn: full size, squeezed into the board.
    expect(signNameFit('FANCY FINN’S FASHION FRANCHISE')).toMatchObject({
      size: 36,
      squeeze: true,
    });
    const long = signNameFit('SERIOUS BUSINESSMAN’S SOPHISTICATED SELECTION');
    expect(long.size).toBeLessThan(36);
    expect(long.size).toBeGreaterThan(20);
    for (const name of [
      'SERIOUS BUSINESSMAN’S SOPHISTICATED SELECTION',
      'ROCCO RACCOON’S “BORROWED” BOUTIQUE',
    ]) {
      const { size } = signNameFit(name);
      // About 0.68 em a capital: squeezed at most to 84% of its width.
      expect(SIGN_NAME_BOX / (name.length * 0.68 * size)).toBeGreaterThanOrEqual(0.84 - 1e-9);
    }
  });

  it('opens wide enough to show every corner', () => {
    const r = coverRadius({ x: 100, y: 50 }, 1600, 1000);
    expect(r).toBeGreaterThanOrEqual(Math.hypot(1500, 950));
    expect(coverRadius({ x: 800, y: 500 }, 1600, 1000)).toBeGreaterThanOrEqual(
      Math.hypot(800, 500),
    );
  });
});

describe('63 §2: the backgrounds hold still while the window is black', () => {
  const view = (v: Partial<SpotlightView>): SpotlightView => ({
    active: true,
    x: 0,
    y: 0,
    r: 0,
    fade: null,
    sign: null,
    ...v,
  });

  it('black once the circle has closed, or a fade has gone all the way', () => {
    expect(spotlightBlack(view({ r: 0 }))).toBe(true);
    expect(spotlightBlack(view({ r: 90 }))).toBe(false);
    expect(spotlightBlack(view({ fade: 1 }))).toBe(true);
    expect(spotlightBlack(view({ fade: 0.6 }))).toBe(false);
    // Idle: nothing over the screen.
    expect(spotlightBlack(view({ active: false, r: 0 }))).toBe(false);
  });
});
