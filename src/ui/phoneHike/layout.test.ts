/**
 * The hike's phone layout as numbers (70-phone-hike.md, sections 3 and 4):
 * the strip's tiles, the strip's glide, the bottom row and the toasts' top.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame } from '../../engine/test/fixtures';
import { focusOn, type Bounds, type Camera } from '../map/mapLayout';
import {
  bottomRow,
  extraChipsShow,
  freeArea,
  stripGlideTarget,
  stripLayout,
  stripTileHeight,
  toastTop,
} from './layout';

const S = BALANCE.phone.hike.strip;

describe('the party strip’s tiles (section 4)', () => {
  it('has its numbers in balance.ts', () => {
    expect(S.tileWidth).toBe(106);
    expect(S.tileHeight).toBe(68);
    expect(S.gap).toBe(6);
    expect(S.portrait).toBe(56);
    expect(S.top).toBe(64);
    expect(S.bottom).toBe(356);
  });

  it('4 hikers: 68 tall, the portrait 56, no scrolling', () => {
    expect(stripTileHeight(4)).toBe(68);
    expect(stripLayout(4)).toEqual({ tile: 68, portrait: 56, scrolls: false });
    // Fewer stay 68 too.
    expect(stripTileHeight(1)).toBe(68);
    expect(stripTileHeight(3)).toBe(68);
  });

  it('6 hikers: min(68, (292 − 6 × 5) / 6), the portrait 12 less', () => {
    expect(stripTileHeight(6)).toBeCloseTo((292 - 6 * 5) / 6, 6);
    expect(stripTileHeight(5)).toBeCloseTo((292 - 6 * 4) / 5, 6);
    expect(stripLayout(5)).toEqual({
      tile: (292 - 24) / 5,
      portrait: (292 - 24) / 5 - 12,
      scrolls: false,
    });
  });

  it('under [48] tall the strip scrolls, at 48', () => {
    // 6 share 43.7 each: under 48 (see the report: [48] and "6 shrink" disagree).
    expect(stripLayout(6)).toEqual({ tile: 48, portrait: 36, scrolls: true });
    expect(stripLayout(9)).toEqual({ tile: 48, portrait: 36, scrolls: true });
    expect(stripTileHeight(9)).toBeLessThan(S.scrollUnder);
  });
});

describe('the strip’s glide (section 4)', () => {
  const W = 868;
  const view = freeArea(W);
  const bounds: Bounds = { minX: 0, minY: 0, maxX: 4000, maxY: 4000, view };
  const cam: Camera = { x: 1000, y: 1000, zoom: 1 };

  it('stays put while the hiker’s tile is on screen', () => {
    // The point the camera looks at is in the middle of the view.
    expect(stripGlideTarget(cam, { x: 1000, y: 1000 }, bounds)).toBeNull();
  });

  it('glides onto them, at the same zoom, when they’re off screen', () => {
    const far = { x: 2500, y: 1000 };
    const to = stripGlideTarget(cam, far, bounds);
    expect(to).toEqual(focusOn(far, cam.zoom, bounds));
    expect(to?.zoom).toBe(cam.zoom);
  });

  it('has its 250 ms in balance.ts', () => {
    expect(S.glideMs).toBe(250);
  });
});

describe('the bottom row (section 3)', () => {
  it('on an iPhone 15 (868): tools at 124, 194, 264; the next step 300 wide between them and END', () => {
    const row = bottomRow(868);
    expect(row.tools).toEqual([124, 194, 264]);
    expect(row.end).toEqual({ left: 868 - 8 - 212, width: 212 });
    expect(row.next.width).toBe(300);
    // Centred between the last tool's right (328) and END's left (648).
    expect(row.next.left + row.next.width / 2).toBe((328 + 648) / 2);
  });

  it('on a narrow stage (760) the next step shrinks to fit, still centred', () => {
    const row = bottomRow(760);
    const endLeft = 760 - 8 - 212;
    expect(row.next.width).toBe(endLeft - 328 - 2 * BALANCE.phone.hike.bottom.nextGap);
    expect(row.next.left + row.next.width / 2).toBe((328 + endLeft) / 2);
  });
});

describe('the extra chips and the toasts (section 3)', () => {
  it('toasts sit at 64, or 104 under the extra chips', () => {
    expect(toastTop(false)).toBe(64);
    expect(toastTop(true)).toBe(104);
  });

  it('the extra chips show for the Perfection tracker or Endless, not on a plain hike', () => {
    const state = fixtureGame();
    expect(extraChipsShow(state, false)).toBe(false);
    expect(extraChipsShow(state, true)).toBe(true);
    expect(extraChipsShow({ ...state, endless: {} } as unknown as typeof state, false)).toBe(true);
  });

  it('and for a Trial’s countdown, whose chips join them', () => {
    const state = fixtureGame();
    expect(extraChipsShow({ ...state, trials: [] }, false)).toBe(false);
    expect(extraChipsShow({ ...state, trials: [{}] } as unknown as typeof state, false)).toBe(true);
  });

  it('online, the players’ chips are under the turn card, clear of the zoom buttons and END', () => {
    const L = BALANCE.phone.hike;
    const online = { coop: { mode: 'online' } } as unknown as Parameters<typeof extraChipsShow>[0];
    const passing = { coop: { mode: 'pass' } } as unknown as typeof online;
    expect(extraChipsShow(online, false)).toBe(false);
    expect(extraChipsShow(passing, false)).toBe(true);
    expect(L.online.playersTop).toBeGreaterThanOrEqual(L.turnCard.top + L.turnCard.height);
    // Four chips, 24 tall and 4 apart, end above the zoom row.
    expect(L.online.playersTop + 4 * 24 + 3 * 4).toBeLessThanOrEqual(L.bottom.zoomTops[0]!);
  });
});

describe('the turn note toast across (70-phone-hike.md, section 3)', () => {
  it('sits in the gap between the strip and the turn card', async () => {
    const { toastSpan } = await import('./layout');
    for (const w of [760, 783, 868, 1000]) {
      const { center, maxWidth } = toastSpan(w);
      expect(center - maxWidth / 2).toBeCloseTo(122);
      expect(center + maxWidth / 2).toBeCloseTo(w - 16 - 236);
    }
    // An iPhone 15's stage fits the note and ✕ CANCEL (about 470 wide) in one row.
    expect(toastSpan(868).maxWidth).toBeGreaterThanOrEqual(470);
  });
});
