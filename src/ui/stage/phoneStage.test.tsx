/**
 * The phone stage (70-phone-hike.md, section 2) and today's look on it
 * (section 9.3, `ComputerBox`): the fit for three phones and two odd windows,
 * points from the screen onto it and into a box on it, the stage's size off
 * it (1600 × 1000, unchanged), and the live stage.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { pointFrom, pointTo, type ScreenTurn } from '../app/fromScreen';
import { ComputerBox } from './ComputerBox';
import {
  computerBoxFit,
  fitPhoneStage,
  fitStage,
  stagePoint,
  STAGE_BOX,
  type StageFit,
} from './fitStage';
import { liveStage, publishStage, subscribeLiveStage, unpublishStage } from './liveStage';
import {
  BleedContext,
  StageContext,
  StageLayoutContext,
  useMapBox,
  usePhoneStage,
  useStage,
  useStageSize,
} from './StageContext';

const L = BALANCE.phone.layout;
const NO_SAFE = { top: 0, right: 0, bottom: 0, left: 0 };

describe('the phone stage (section 2)', () => {
  it('has its numbers in balance.ts', () => {
    expect(L.stageHeight).toBe(440);
    expect(L.minWidth).toBe(760);
    expect(L.maxWidth).toBe(1000);
  });

  it('an iPhone 15 (852 × 393, notch 59 each side, home bar 21): 440 tall, 868 wide', () => {
    const fit = fitPhoneStage(
      { width: 852, height: 393 },
      { top: 0, right: 59, bottom: 21, left: 59 },
    );
    expect(fit.height).toBe(440);
    expect(fit.scale).toBeCloseTo(372 / 440, 6);
    expect(fit.width).toBe(868);
    // Centred in the safe area: the notch side's gap kept.
    expect(fit.left).toBe(Math.round(59 + (734 - 868 * fit.scale) / 2));
    expect(fit.top).toBe(0);
  });

  it('a big Android phone (915 × 412): 977 wide', () => {
    const fit = fitPhoneStage({ width: 915, height: 412 }, NO_SAFE);
    expect(fit.scale).toBeCloseTo(412 / 440, 6);
    expect(fit.width).toBe(977);
    expect(fit.height).toBe(440);
  });

  it('an iPhone SE (667 × 375): 783 wide', () => {
    const fit = fitPhoneStage({ width: 667, height: 375 }, NO_SAFE);
    expect(fit.scale).toBeCloseTo(375 / 440, 6);
    expect(fit.width).toBe(783);
  });

  it('a wide window (1200 × 440): 1000 wide at most, centred across', () => {
    const fit = fitPhoneStage({ width: 1200, height: 440 }, NO_SAFE);
    expect(fit).toEqual({ scale: 1, left: 100, top: 0, width: 1000, height: 440 });
  });

  it('a narrow window (600 × 400): 760 wide at least, centred up and down', () => {
    const fit = fitPhoneStage({ width: 600, height: 400 }, NO_SAFE);
    expect(fit.width).toBe(760);
    expect(fit.scale).toBeCloseTo(600 / 760, 6);
    expect(fit.left).toBe(0);
    expect(fit.top).toBe(Math.round((400 - 440 * fit.scale) / 2));
    expect(fit.top).toBe(26);
  });

  it('falls back before the window has a size', () => {
    expect(fitPhoneStage({ width: 0, height: 0 }, NO_SAFE)).toEqual({
      scale: 1,
      left: 0,
      top: 0,
      width: 760,
      height: 440,
    });
  });
});

/** A screen point through a turn (PLAY SIDEWAYS ANYWAY or not) onto a fit, and back. */
const onto = (t: ScreenTurn, fit: StageFit, x: number, y: number) => {
  const p = pointFrom(t, x, y);
  return stagePoint(fit, p.x, p.y);
};
const back = (t: ScreenTurn, fit: StageFit, s: { x: number; y: number }) =>
  pointTo(t, fit.left + s.x * fit.scale, fit.top + s.y * fit.scale);

describe('points onto the phone stage and into a ComputerBox', () => {
  const safe = { top: 0, right: 59, bottom: 21, left: 59 };
  const phone = fitPhoneStage({ width: 852, height: 393 }, safe);

  it('a point on the window lands on the phone stage, and goes back where it was', () => {
    for (const turn of [0, 90, -90] as const) {
      const t: ScreenTurn = { turn, width: turn ? 393 : 852, height: turn ? 852 : 393 };
      const s = onto(t, phone, 300, 200);
      const p = back(t, phone, s);
      expect(p.x).toBeCloseTo(300, 6);
      expect(p.y).toBeCloseTo(200, 6);
    }
    // The stage's top left is the fit's corner; its bottom right is width × 440 on.
    expect(stagePoint(phone, phone.left, phone.top)).toEqual({ x: 0, y: 0 });
    const end = stagePoint(
      phone,
      phone.left + phone.width * phone.scale,
      phone.top + phone.height * phone.scale,
    );
    expect(end.x).toBeCloseTo(868, 6);
    expect(end.y).toBeCloseTo(440, 6);
  });

  it('inside a ComputerBox, the fit is fitStage’s for the window: points land as on a computer', () => {
    const view = { width: 852, height: 393 };
    const { fit, box } = computerBoxFit(phone, view);
    expect(fit).toEqual(fitStage(852, 393));
    expect(fit.width).toBe(1600);
    expect(fit.height).toBe(1000);
    // A 1600 × 1000 point, through the box onto the phone stage, then onto the screen…
    const inBox = { x: 800, y: 500 };
    const onPhone = { x: box.left + inBox.x * box.scale, y: box.top + inBox.y * box.scale };
    const screen = {
      x: phone.left + onPhone.x * phone.scale,
      y: phone.top + onPhone.y * phone.scale,
    };
    // …is where fitStage puts it, and comes back the same.
    expect(screen.x).toBeCloseTo(fit.left + inBox.x * fit.scale, 6);
    expect(screen.y).toBeCloseTo(fit.top + inBox.y * fit.scale, 6);
    const again = stagePoint(fit, screen.x, screen.y);
    expect(again.x).toBeCloseTo(800, 6);
    expect(again.y).toBeCloseTo(500, 6);
  });
});

/** Renders `node` and gives back its text. */
const html = (node: ReactNode) => renderToStaticMarkup(createElement('div', null, node));

function SizeProbe() {
  const size = useStageSize();
  const fit = useStage();
  const box = useMapBox();
  return createElement(
    'p',
    null,
    `${size.width}x${size.height} s${fit.scale} phone:${usePhoneStage()} box:${box.left},${box.top},${box.right},${box.bottom}`,
  );
}

describe('the stage’s size off the phone stage (unchanged)', () => {
  it('is 1600 × 1000 outside a Stage and on the 1600 × 1000 stage', () => {
    expect(html(createElement(SizeProbe))).toContain('1600x1000 s1 phone:false box:0,0,1600,1000');
    const fit = fitStage(852, 393);
    const out = html(
      createElement(StageContext.Provider, { value: fit }, createElement(SizeProbe)),
    );
    expect(out).toContain('1600x1000');
    expect(out).toContain('phone:false');
    expect(out).toContain('box:0,0,1600,1000');
  });

  it('is the phone stage’s on it, and its map box reaches the whole window', () => {
    const phone = fitPhoneStage(
      { width: 852, height: 393 },
      { top: 0, right: 59, bottom: 21, left: 59 },
    );
    const out = html(
      createElement(
        BleedContext.Provider,
        { value: { el: null, width: 852, height: 393 } },
        createElement(
          StageContext.Provider,
          { value: phone },
          createElement(StageLayoutContext.Provider, { value: 'phone' }, createElement(SizeProbe)),
        ),
      ),
    );
    expect(out).toContain('868x440');
    expect(out).toContain('phone:true');
    // The map box: the window, left of 0 and below 440 (the notch and the home bar).
    const m = /box:(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)/.exec(out)!;
    expect(Number(m[1])).toBeLessThan(0);
    expect(Number(m[3])).toBeGreaterThan(868);
    expect(Number(m[4])).toBeGreaterThan(440);
  });
});

describe('ComputerBox (section 9.3)', () => {
  it('is nothing off the phone stage: the children render as they always have', () => {
    const child = createElement('p', { className: 'x' }, 'hi');
    expect(renderToStaticMarkup(createElement(ComputerBox, { z: '100', children: child }))).toBe(
      '<p class="x">hi</p>',
    );
    // On the 1600 × 1000 stage with a window behind it: still nothing.
    const fit = fitStage(1600, 1000);
    expect(
      renderToStaticMarkup(
        createElement(
          BleedContext.Provider,
          { value: { el: null, width: 1600, height: 1000 } },
          createElement(
            StageContext.Provider,
            { value: fit },
            createElement(ComputerBox, { z: '100', children: child }),
          ),
        ),
      ),
    ).toBe('<p class="x">hi</p>');
  });

  it('on the phone stage: a 1600 × 1000 box fitted to the window, with its letterbox and z', () => {
    const phone = fitPhoneStage(
      { width: 852, height: 393 },
      { top: 0, right: 59, bottom: 21, left: 59 },
    );
    const out = renderToStaticMarkup(
      createElement(
        BleedContext.Provider,
        { value: { el: null, width: 852, height: 393 } },
        createElement(
          StageContext.Provider,
          { value: phone },
          createElement(
            StageLayoutContext.Provider,
            { value: 'phone' },
            createElement(ComputerBox, {
              z: 'var(--layer-windows)',
              children: createElement(SizeProbe),
            }),
          ),
        ),
      ),
    );
    expect(out).toContain('z-index:var(--layer-windows)');
    expect(out).toContain('width:1600px;height:1000px');
    const { box } = computerBoxFit(phone, { width: 852, height: 393 });
    expect(out).toContain(`scale(${box.scale})`);
    // Inside: the 1600 × 1000 stage, fitStage's scale, not the phone stage.
    expect(out).toContain(`1600x1000 s${fitStage(852, 393).scale} phone:false box:0,0,1600,1000`);
  });
});

describe('the live stage (section 12)', () => {
  it('is the last Stage mounted, and none once they’ve gone', () => {
    let heard = 0;
    const off = subscribeLiveStage(() => heard++);
    const a = Symbol('a');
    const b = Symbol('b');
    const computer = fitStage(1600, 1000);
    const phone = fitPhoneStage({ width: 915, height: 412 }, NO_SAFE);
    publishStage(a, { fit: computer, layout: 'computer' });
    publishStage(b, { fit: phone, layout: 'phone' });
    expect(liveStage()?.layout).toBe('phone');
    // The first one changing keeps its place: the phone stage is still the live one.
    publishStage(a, { fit: fitStage(1200, 800), layout: 'computer' });
    expect(liveStage()?.fit).toBe(phone);
    unpublishStage(b);
    expect(liveStage()?.layout).toBe('computer');
    unpublishStage(a);
    expect(liveStage()).toBeNull();
    // Heard: a, then b, then a again (b gone), then none; not the first one changing.
    expect(heard).toBe(4);
    off();
  });

  it('the map’s box is the stage’s own on a computer', () => {
    expect(STAGE_BOX).toEqual({ left: 0, top: 0, right: 1600, bottom: 1000 });
  });
});
