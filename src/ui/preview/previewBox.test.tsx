/**
 * The held-card preview in Phone mode (71-phone-select-and-audit.md, section
 * 9): the left half of the safe area (the right with RIGHT), [10] px in; an
 * item card filling its height on an iPhone 15 and an iPhone SE; the notes
 * under it or beside it; and Preview side's row only in Phone mode.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ControlsSettings } from '../panels/ControlsSettings';
import { PREVIEW_SIDE_SETTING, setDevice } from '../app/device';
import { fitPreview, hintRoom, phonePreviewBox, placePhonePreview } from './previewBox';

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (cb: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const P = BALANCE.phone.preview;
/** An iPhone 15 on its side, its notch's sides as `?safe=59,21` fakes them. */
const IPHONE_15 = { width: 852, height: 393, safe: { left: 59, right: 59, top: 0, bottom: 21 } };
/** An iPhone SE on its side: no notch. */
const IPHONE_SE = { width: 667, height: 375, safe: { left: 0, right: 0, top: 0, bottom: 0 } };
/** An item card at its own size (260 wide). */
const ITEM = { w: 260, h: 364 };

describe('71 section 9: the box', () => {
  it('is the left half of the safe area, [10] px in, top to bottom', () => {
    const half = (852 - 59 - 59) / 2;
    expect(phonePreviewBox(IPHONE_15, 'left')).toEqual({
      left: 59 + P.insetPx,
      top: P.insetPx,
      width: half - 2 * P.insetPx,
      height: 393 - 21 - 2 * P.insetPx,
    });
  });

  it('is the right half with RIGHT', () => {
    const left = phonePreviewBox(IPHONE_15, 'left');
    const right = phonePreviewBox(IPHONE_15, 'right');
    expect(right.left).toBe(59 + (852 - 118) / 2 + P.insetPx);
    expect(right.left + right.width + P.insetPx).toBe(852 - 59);
    expect([right.top, right.width, right.height]).toEqual([left.top, left.width, left.height]);
  });
});

describe('71 section 9: the card', () => {
  for (const [name, screen] of [
    ['852 × 393', IPHONE_15],
    ['667 × 375', IPHONE_SE],
  ] as const) {
    it(`an item card fills the box’s height on ${name}, under the line to close it`, () => {
      const box = phonePreviewBox(screen, 'left');
      const { scale } = placePhonePreview(ITEM, box, {});
      const room = box.height - hintRoom(true);
      expect(ITEM.h * scale).toBeCloseTo(room, 5);
      expect(ITEM.w * scale).toBeLessThanOrEqual(box.width);
    });
  }

  it('on an iPhone 15 it’s about 228 px wide, as the spec says', () => {
    const { scale } = placePhonePreview(ITEM, phonePreviewBox(IPHONE_15, 'left'), {});
    expect(ITEM.w * scale).toBeGreaterThan(220);
    expect(ITEM.w * scale).toBeLessThan(240);
  });

  it('a trait window grows to the half’s width, at most [1.8]×', () => {
    const box = phonePreviewBox(IPHONE_15, 'left');
    const small = placePhonePreview({ w: 150, h: 90 }, box, { trait: true });
    expect(small.scale).toBe(P.traitMax);
    const wide = placePhonePreview({ w: 300, h: 190 }, box, { trait: true });
    expect(wide.scale).toBeCloseTo(box.width / 300, 5);
  });

  it('notes go under the card if they fit, else beside it, else under a smaller card', () => {
    const box = phonePreviewBox(IPHONE_15, 'left');
    // A short card leaves room under it.
    expect(
      placePhonePreview({ w: 260, h: 200 }, box, { notes: { h: 30, at: box.width } }).notes,
    ).toBe('under');
    // An item card fills the height: there's room beside it in the notched iPhone's 347 px half.
    const tall = placePhonePreview(ITEM, box, { notes: { h: 30, at: box.width } });
    expect(tall.notes).toBe('beside');
    expect(tall.notesWidth).toBeGreaterThanOrEqual(P.notesBesideMinPx);
    // A narrow half: under it, the card smaller so both fit.
    const narrow = { ...box, width: 250 };
    const under = placePhonePreview(ITEM, narrow, { notes: { h: 40, at: 250 } });
    expect(under.notes).toBe('under');
    const cardH = ITEM.h * under.scale;
    const notesH = (40 * 250) / (ITEM.w * under.scale);
    expect(cardH + 8 + notesH).toBeLessThanOrEqual(narrow.height - hintRoom(true) + 0.5);
  });

  it('fits by both sides', () => {
    expect(fitPreview({ w: 100, h: 100 }, { width: 50, height: 200 })).toBe(0.5);
    expect(fitPreview({ w: 100, h: 100 }, { width: 500, height: 200 }, 1.5)).toBe(1.5);
  });
});

describe('71 section 9: Preview side', () => {
  it('is kept as hitwo.previewSide, LEFT unless RIGHT was picked', () => {
    expect(PREVIEW_SIDE_SETTING.key).toBe('hitwo.previewSide');
    const values: Record<string, string> = {};
    const storage = {
      getItem: (k: string) => values[k] ?? null,
      setItem: (k: string, v: string) => void (values[k] = v),
      removeItem: (k: string) => void delete values[k],
    };
    expect(PREVIEW_SIDE_SETTING.read(storage)).toBe('left');
    PREVIEW_SIDE_SETTING.write(storage, 'right');
    expect(PREVIEW_SIDE_SETTING.read(storage)).toBe('right');
    values['hitwo.previewSide'] = 'up';
    expect(PREVIEW_SIDE_SETTING.read(storage)).toBe('left');
  });

  it('has its row in Settings → Controls only in Phone mode, with the spec’s words', () => {
    const controls = () => renderToStaticMarkup(createElement(ControlsSettings));
    setDevice('computer');
    expect(controls()).not.toContain('PREVIEW SIDE');
    setDevice('phone');
    const html = controls();
    expect(html).toContain('PREVIEW SIDE');
    expect(html).toContain('>LEFT<');
    expect(html).toContain('>RIGHT<');
    expect(html).toContain('Where a held card shows on a phone.');
    setDevice('computer');
  });
});
