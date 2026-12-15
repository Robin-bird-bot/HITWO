/**
 * Pop-ups and small pieces on the phone stage (70-phone-hike.md, sections 3,
 * 4 and 9.2): a card preview taller than the stage less [16] scaled down to
 * fit, the area banner scaled down if wider than the stage less [32], and
 * the strip taking no taps under a window, as the party frames do.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARD_H, CARD_W } from '../hikers/HikerCard';
import { bannerScale, previewScale } from '../stage/popupScale';

const CSS = import.meta.glob<string>('/src/ui/phoneHike/PartyStrip.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('card previews on the phone stage (section 3)', () => {
  const stage = { width: 868, height: 440 };

  it('room [16]', () => {
    expect(BALANCE.phone.hike.popups.previewRoom).toBe(16);
  });

  it('a short one keeps its size', () => {
    expect(previewScale({ w: 300, h: 190 }, stage)).toBe(1);
    expect(previewScale({ w: 260, h: 424 }, stage)).toBe(1);
  });

  it('an item card with its note (460 tall) shrinks to the stage less 16', () => {
    const k = previewScale({ w: 260, h: 460 }, stage);
    expect(k).toBeCloseTo((440 - 16) / 460, 6);
    expect(460 * k).toBeCloseTo(424, 6);
  });

  it('a lifted hiker card (360 × 504) shrinks to fit too', () => {
    const k = previewScale({ w: CARD_W * 1.2, h: CARD_H * 1.2 }, stage);
    expect(CARD_H * 1.2 * k).toBeLessThanOrEqual(424 + 1e-9);
  });

  it('nothing measured yet: as it is', () => {
    expect(previewScale({ w: 0, h: 0 }, stage)).toBe(1);
  });
});

describe('the area banner on the phone stage (section 3)', () => {
  it('as wide as it is up to the stage less [32], then scaled down', () => {
    expect(BALANCE.phone.hike.popups.bannerRoom).toBe(32);
    expect(bannerScale(680, 760)).toBe(1);
    expect(bannerScale(728, 760)).toBe(1);
    expect(bannerScale(800, 760)).toBeCloseTo(728 / 800, 6);
    expect(bannerScale(0, 760)).toBe(1);
  });
});

describe('the strip under a window (section 4)', () => {
  it('takes no taps, presses or hints while covered, as the party frames', () => {
    const css = Object.values(CSS)[0] ?? '';
    const at = css.indexOf('.strip[data-covered],');
    expect(at).toBeGreaterThanOrEqual(0);
    const rule = css.slice(at, css.indexOf('}', at));
    expect(rule).toContain('.strip[data-covered] .tile');
    expect(rule).toContain('pointer-events: none');
  });
});
