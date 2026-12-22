/**
 * The booklet's sections, and the shape of its pages (78-the-booklet.md,
 * sections 4.2 and 5.1). The pages themselves are in `pages.ts`, the
 * cut-outs in `art.ts`.
 */
import type { BookArtId } from './art';

export type BookSectionId = 'gameplay' | 'hikers' | 'start' | 'advanced';

export interface BookSection {
  id: BookSectionId;
  /** As the tab says it: 'Gameplay'. */
  name: string;
  /** The section tab. */
  color: string;
  /** The part tab and the lighter bits. */
  light: string;
}

/**
 * The four sections in Wyatt's order, their colors from the pamphlet's tabs.
 * TODO(wyatt): the colors (78, section 4.2).
 */
export const BOOK_SECTIONS: readonly BookSection[] = [
  { id: 'gameplay', name: 'Gameplay', color: '#4F7A4E', light: '#86A88C' },
  { id: 'hikers', name: 'Hikers', color: '#6B4C8A', light: '#A08BBC' },
  { id: 'start', name: 'Getting Started', color: '#B5302E', light: '#E3A03A' },
  { id: 'advanced', name: 'Advanced', color: '#3E4668', light: '#8A6E5A' },
];

export const BOOK_SECTION_BY_ID: ReadonlyMap<BookSectionId, BookSection> = new Map(
  BOOK_SECTIONS.map((s) => [s.id, s]),
);

/** The contents' header bar, and links back to the contents or the back cover. TODO(wyatt). */
export const CONTENTS_COLOR = '#2F3B35';

/**
 * The live demos (section 6.1), one per page that has one. The must-haves
 * come first.
 */
export const BOOK_DEMO_IDS = [
  'move',
  'wheel',
  'tiles',
  'scavenge',
  'items',
  'challenge',
  'card',
  'classes',
  'levels',
  'builder',
  'settings',
  'bars',
  'abundance',
  'craft',
  'bag',
  'phases',
  'opportunity',
  'weather',
  'biomes',
  'traits',
  'levelup',
  'trails',
  'unlock',
  'select',
  'slots',
] as const;

export type BookDemoId = (typeof BOOK_DEMO_IDS)[number];

/**
 * Where a cut-out sits on a computer page (78, section 4.3): a corner or a
 * side, overlapping the page's edge. The top left is Claude's addition: the
 * Movement mock-up's map sits there.
 */
export type ArtCorner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'left' | 'right';

export interface ArtPlace {
  /** A name from BOOK_ART: 'bear', 'boots'. */
  art: BookArtId;
  /** Where on the computer page: a corner or a side. */
  at: ArtCorner;
  /** Height in stage px. */
  size: number;
  /**
   * Moved along its edge, in stage px: inward from the corner for the top
   * and bottom (two cut-outs side by side), down for the sides.
   */
  shift?: number;
  /** Words lettered on its board (the signpost on the contents and the back cover). */
  label?: string;
}

export interface BookPage {
  /** 'movement'. */
  id: string;
  /** null: the contents and the back cover. */
  section: BookSectionId | null;
  /** The small tab beside the section's: 'How to Play & Movement'. */
  part: string | null;
  title: string;
  /** The contents' line on the right of its header. */
  kicker?: string;
  /** The words, exactly as in 78-booklet-text.md (the markup is `bookText.ts`'s). */
  text: string;
  art: readonly ArtPlace[];
  demo?: BookDemoId;
  /** The words a demo shows (the class lines), as `- **Name:** line.` bullets. */
  demoLines?: string;
}
