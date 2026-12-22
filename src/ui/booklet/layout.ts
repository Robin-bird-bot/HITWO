/**
 * Where the booklet's pieces sit (78-the-booklet.md, sections 2 and 4;
 * 81-booklet-second-edition.md, sections 3 to 5), in stage px: every page's
 * panel, the contents' too, on the computer's 1600 × 1000 stage or on the
 * phone stage, its words and demo, and its cut-outs: at a corner or a side,
 * on the page itself, or out from behind its edge. A cut-out may overlap a
 * page's edge, never its words or its demo: the column under a bottom corner
 * keeps that much room free, and `on` art stands where nothing else is.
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

/** The phone's margin around a page (4.4). */
export const PHONE_MARGIN = 8;

/** The cover's share of the contents page: its left 40%, 34% on a phone (81, section 3). */
export const COVER_SHARE = { computer: 0.4, phone: 0.34 };

/** A page's panel: every page's the same, the contents' too (81, section 3). */
export function panelBox(phone: boolean, stage: { width: number; height: number }): Box {
  if (!phone) return PANEL;
  return {
    left: PHONE_MARGIN,
    top: PHONE_MARGIN,
    width: stage.width - PHONE_MARGIN * 2,
    height: stage.height - PHONE_MARGIN * 2,
  };
}

/** Where the top corners' cut-outs stand: just above the page's top edge (160). */
const TOP_ART_FOOT = 152;

/** A cut-out's width at a height. */
export const artWidth = (place: Pick<ArtPlace, 'art' | 'size'>): number => {
  const { w, h } = BOOK_ART_SIZES[place.art];
  return Math.round((place.size * w) / h);
};

/** How much of an `edge` cut-out is tucked under the page (81, section 4.2): about a third. */
const TUCKED = 1 / 3;

/**
 * Where an `on` cut-out sits on the page, from the panel's top left: its feet
 * (its bottom's middle) stand at (`x`, `y`) (81, section 4.2).
 */
export function onBox(place: ArtPlace): Box {
  const width = artWidth(place);
  return {
    left: Math.round((place.x ?? 0) - width / 2),
    top: (place.y ?? 0) - place.size,
    width,
    height: place.size,
  };
}

/** An `edge` cut-out: out from behind the page's edge, its middle `along` it (Claude's call). */
function edgeBox(place: ArtPlace): Box {
  const p = PANEL;
  const width = artWidth(place);
  const height = place.size;
  const along = place.along ?? 0;
  switch (place.side) {
    case 'left':
      return {
        left: p.left - width * (1 - TUCKED),
        top: p.top + along - height / 2,
        width,
        height,
      };
    case 'top':
      return {
        left: p.left + along - width / 2,
        top: p.top - height * (1 - TUCKED),
        width,
        height,
      };
    case 'bottom':
      return {
        left: p.left + along - width / 2,
        top: p.top + p.height - height * TUCKED,
        width,
        height,
      };
    default:
      return {
        left: p.left + p.width - width * TUCKED,
        top: p.top + along - height / 2,
        width,
        height,
      };
  }
}

/**
 * Where a cut-out sits on the computer stage (Claude's call): the top
 * corners stand just above the page (as the Movement mock-up's map does),
 * the bottom corners overlap its bottom corners, and the sides fill the
 * margins, above the arrows or (shifted 330 or more) below them.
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
      // A wide one stops short of the words (which start at 248), and runs off the stage's edge.
      return { left: Math.min(105 - width / 2, 240 - width), top: 196 + shift, width, height };
    case 'right':
      return { left: Math.max(1495 - width / 2, 1364), top: 196 + shift, width, height };
    case 'on': {
      const on = onBox(place);
      return { ...on, left: PANEL.left + on.left, top: PANEL.top + on.top };
    }
    case 'edge':
      return edgeBox(place);
  }
}

/**
 * Each layout's share for the words, of the page's inside (81, section 5.1).
 * `wide` is `split` on a phone.
 */
export const WORDS_SHARE = {
  computer: { split: 0.52, wide: 0.42, words: 0.6 },
  phone: { split: 0.55, wide: 0.55, words: 1 },
} as const;

/** The computer page's body: its padding, and the gap before a demo (4.3). */
export const BODY = { padTop: 24, padRight: 30, padBottom: 30, padLeft: 38, gap: 38 };

const TABS = 58;

/**
 * The words column and the demo box on the computer stage. A page without a
 * demo has its words across the page, or on its left 60% (`words`).
 */
export function columns(page: BookPage, hasDemo: boolean): { words: Box; demo: Box | null } {
  const p = PANEL;
  const top = p.top + TABS + BODY.padTop;
  const height = p.top + p.height - BODY.padBottom - top;
  const inner = p.width - BODY.padLeft - BODY.padRight;
  const left = p.left + BODY.padLeft;
  const layout = page.layout ?? 'split';
  if (layout === 'words') {
    const width = Math.round(inner * WORDS_SHARE.computer.words);
    return { words: { left, top, width, height }, demo: null };
  }
  if (!hasDemo || layout === 'cover')
    return { words: { left, top, width: inner, height }, demo: null };
  const wordsW = Math.round(inner * WORDS_SHARE.computer[layout]);
  return {
    words: { left, top, width: wordsW, height },
    demo: { left: left + wordsW + BODY.gap, top, width: inner - wordsW - BODY.gap, height },
  };
}

const overlapX = (a: Box, b: Box) =>
  Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);

/**
 * How far a bottom-corner cut-out stands over the demo box's bottom right
 * corner, in px across (Claude's call, as the mock-ups draw it): the box
 * keeps its size, and its bottom row of words and buttons stops short of it.
 */
export function cornerIn(box: Box, art: readonly ArtPlace[]): number {
  let most = 0;
  for (const place of art) {
    if (place.at !== 'bottomRight') continue;
    const a = artBox(place);
    if (a.top < box.top + box.height - 14) most = Math.max(most, box.left + box.width - a.left);
  }
  return Math.max(0, Math.round(most));
}

/**
 * How much room a column keeps free at its bottom for the cut-outs over it:
 * the most any bottom cut-out reaches into it (0 if none does).
 */
export function reserveFor(column: Box, art: readonly ArtPlace[]): number {
  let most = 0;
  const bottom = column.top + column.height;
  for (const place of art) {
    // On the page, it stands where nothing else is (81, section 4.2); behind it, it covers nothing.
    if (place.at === 'on' || place.at === 'edge') continue;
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

/** The contents' cover: the page's left part, under its header, in panel px. */
export function coverBox(panel: Box, phone: boolean): Box {
  const top = phone ? 44 : TABS;
  const share = phone ? COVER_SHARE.phone : COVER_SHARE.computer;
  return { left: 0, top, width: Math.round(panel.width * share), height: panel.height - top };
}

/** The phone's cover: the wordmark alone, as big as fits, in the cover's own px. */
export function phoneWordmark(cover: Box): Box {
  const maxW = cover.width - PHONE_MARGIN * 3;
  const maxH = cover.height - PHONE_MARGIN * 3;
  const full = artWidth({ art: 'wordmark', size: maxH });
  const height = full > maxW ? Math.floor((maxH * maxW) / full) : maxH;
  const width = artWidth({ art: 'wordmark', size: height });
  return { left: (cover.width - width) / 2, top: (cover.height - height) / 2, width, height };
}
