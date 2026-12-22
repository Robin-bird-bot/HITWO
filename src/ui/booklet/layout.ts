/**
 * Where the booklet's pieces sit (78-the-booklet.md, sections 2 and 4), in
 * stage px: the page's panel on the computer's 1600 × 1000 stage or on the
 * phone stage, the contents' panel beside its cover, and each cut-out at its
 * corner or side. A cut-out may overlap a page's edge, never its words or
 * its demo: the column under one keeps that much room free at its bottom.
 */
import { BOOK_ART_SIZES } from '../../content/booklet/art';
import type { ArtPlace, BookPage } from '../../content/booklet/sections';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A page on the computer (4.3): 1180 × 720, a little below the middle. */
export const PANEL: Box = { left: 210, top: 160, width: 1180, height: 720 };

/** The contents' panel, right of the cover (2.4). */
export const CONTENTS_PANEL: Box = { left: 608, top: 90, width: 912, height: 820 };

/** The phone's margin around a page (4.4). */
export const PHONE_MARGIN = 8;

/** The contents' cover strip on a phone: this share of the stage's width (2.4). */
export const PHONE_COVER_SHARE = 0.22;

/** The page's panel. */
export function panelBox(
  page: BookPage,
  phone: boolean,
  stage: { width: number; height: number },
): Box {
  if (phone) {
    const left =
      page.id === 'contents' ? Math.round(stage.width * PHONE_COVER_SHARE) : PHONE_MARGIN;
    return {
      left,
      top: PHONE_MARGIN,
      width: stage.width - left - PHONE_MARGIN,
      height: stage.height - PHONE_MARGIN * 2,
    };
  }
  return page.id === 'contents' ? CONTENTS_PANEL : PANEL;
}

/** Where the top corners' cut-outs stand: just above the page's top edge (160). */
const TOP_ART_FOOT = 152;

/** A cut-out's width at a height. */
export const artWidth = (place: Pick<ArtPlace, 'art' | 'size'>): number => {
  const { w, h } = BOOK_ART_SIZES[place.art];
  return Math.round((place.size * w) / h);
};

/**
 * Where a cut-out sits on the computer stage (Claude's call): the top
 * corners stand just above the page (as the Movement mock-up's map does),
 * the bottom corners overlap its bottom corners, and the sides fill the
 * margins above the arrows.
 */
export function artBox(place: ArtPlace): Box {
  const width = artWidth(place);
  const height = place.size;
  const shift = place.shift ?? 0;
  switch (place.at) {
    case 'topLeft':
      return { left: 240 + shift, top: TOP_ART_FOOT - height, width, height };
    case 'topRight':
      return { left: 1360 - shift - width, top: TOP_ART_FOOT - height, width, height };
    case 'bottomLeft':
      return { left: 120 + shift, top: 992 - height, width, height };
    case 'bottomRight':
      return { left: 1480 - shift - width, top: 992 - height, width, height };
    case 'left':
      return { left: 105 - width / 2, top: 196 + shift, width, height };
    case 'right':
      return { left: 1495 - width / 2, top: 196 + shift, width, height };
  }
}

/** The computer page's body: its padding, and the words' share beside a demo (4.3). */
export const BODY = { padTop: 24, padRight: 30, padBottom: 30, padLeft: 38, gap: 38, words: 0.52 };

const TABS = 58;

/** The words column and the demo box on the computer stage. */
export function columns(page: BookPage, hasDemo: boolean): { words: Box; demo: Box | null } {
  const p = PANEL;
  const top = p.top + TABS + BODY.padTop;
  const height = p.top + p.height - BODY.padBottom - top;
  const inner = p.width - BODY.padLeft - BODY.padRight;
  const left = p.left + BODY.padLeft;
  if (!hasDemo || page.id === 'contents')
    return { words: { left, top, width: inner, height }, demo: null };
  const wordsW = Math.round((inner - BODY.gap) * BODY.words);
  return {
    words: { left, top, width: wordsW, height },
    demo: { left: left + wordsW + BODY.gap, top, width: inner - wordsW - BODY.gap, height },
  };
}

const overlapX = (a: Box, b: Box) =>
  Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);

/**
 * How much room a column keeps free at its bottom for the cut-outs over it:
 * the most any bottom cut-out reaches into it (0 if none does).
 */
export function reserveFor(column: Box, art: readonly ArtPlace[]): number {
  let most = 0;
  const bottom = column.top + column.height;
  for (const place of art) {
    const box = artBox(place);
    // Only a cut-out across the column's bottom edge reaches into it.
    if (overlapX(box, column) < 12 || box.top >= bottom || box.top + box.height <= bottom) continue;
    most = Math.max(most, bottom - box.top + 8);
  }
  return Math.max(0, Math.min(most, column.height - 120));
}

/**
 * The back cover's cut-outs on a phone (4.4: shown only there and on the
 * contents): smaller, in a row above the bottom bar, in the order they sit
 * on the computer.
 */
export function phoneBackArt(
  art: readonly ArtPlace[],
  panel: Box,
): { place: ArtPlace; box: Box }[] {
  const scale = panel.height / PANEL.height / 1.8;
  const sized = art.map((place) => {
    const height = Math.round(place.size * scale);
    return { place, height, width: artWidth({ art: place.art, size: height }) };
  });
  const total = sized.reduce((n, s) => n + s.width, 0);
  const gap = Math.max(4, (panel.width - 40 - total) / Math.max(1, sized.length - 1));
  let x = panel.left + 20;
  // Standing on the bottom bar (56 tall), not under its fade.
  const bottom = panel.top + panel.height - 50;
  return sized.map((s) => {
    const box = { left: x, top: bottom - s.height, width: s.width, height: s.height };
    x += s.width + gap;
    return { place: s.place, box };
  });
}

/** The cover's pieces on the computer: the wordmark, and the signpost under it. */
export const COVER: Record<'wordmark' | 'signpost', Box> = {
  wordmark: { left: 138, top: 48, width: artWidth({ art: 'wordmark', size: 684 }), height: 684 },
  signpost: { left: 236, top: 662, width: artWidth({ art: 'signpost', size: 262 }), height: 262 },
};

/** The cover's wordmark in the phone's strip, as big as fits. */
export function phoneWordmark(stage: { width: number; height: number }): Box {
  const strip = Math.round(stage.width * PHONE_COVER_SHARE);
  const maxW = strip - PHONE_MARGIN * 2;
  const maxH = stage.height - PHONE_MARGIN * 4;
  let height = maxH;
  if (artWidth({ art: 'wordmark', size: height }) > maxW) {
    height = Math.floor((maxW * height) / artWidth({ art: 'wordmark', size: height }));
  }
  const width = artWidth({ art: 'wordmark', size: height });
  return { left: (strip - width) / 2, top: (stage.height - height) / 2, width, height };
}
