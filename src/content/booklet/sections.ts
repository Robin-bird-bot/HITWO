/**
 * The booklet's sections, and the shape of its pages (78-the-booklet.md,
 * sections 4.2 and 5.1; 81-booklet-second-edition.md, sections 4.1 and 5.1).
 * The pages themselves are in `pages.ts`, the cut-outs in `art.ts`.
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

/** The live demos (81, section 7), one per page that has one, in the pages' order. */
export const BOOK_DEMO_IDS = [
  'day',
  'bars',
  'morale',
  'move',
  'tiles',
  'abundance',
  'wheel',
  'scavenge',
  'craft',
  'rest',
  'bag',
  'items',
  'phases',
  'score',
  'station',
  'challenge',
  'opportunity',
  'weather',
  'biomes',
  'card',
  'traits',
  'classes',
  'levelup',
  'trails',
  'unlock',
  'pass',
  'levels',
  'select',
  'slots',
  'modes',
  'builder',
  'settings',
] as const;

export type BookDemoId = (typeof BOOK_DEMO_IDS)[number];

/**
 * Where a cut-out sits on a computer page (78, section 4.3): a corner or a
 * side, overlapping the page's edge. The top left is Claude's addition: the
 * Movement mock-up's map sits there.
 */
export type ArtCorner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'left' | 'right';

/** Where else a cut-out can sit (81, section 4.2): on the page, or out from behind its edge. */
export type ArtSpot = ArtCorner | 'on' | 'edge';

/** A cut-out's slow loop (81, section 4.3). */
export type ArtMotion = 'bob' | 'sway' | 'spin' | 'drift' | 'breathe';

export interface ArtPlace {
  /** A name from BOOK_ART: 'bear', 'boots'. */
  art: BookArtId;
  /** Where on the computer page: a corner, a side, on it, or behind its edge. */
  at: ArtSpot;
  /** Height in stage px. */
  size: number;
  /**
   * Corners and sides: moved along its edge, in stage px: inward from the
   * corner for the top and bottom (two cut-outs side by side), down for the
   * sides.
   */
  shift?: number;
  /** Words lettered on its board (the signpost on the contents and the back cover). */
  label?: string;
  /** `on`: where its feet stand (its bottom's middle), in the panel's px: 0,0 is its top left. */
  x?: number;
  y?: number;
  /** `edge`: the edge it comes out from behind, and how far along it its middle is, in panel px. */
  side?: 'left' | 'right' | 'top' | 'bottom';
  along?: number;
  /** Turned, in degrees. */
  rotate?: number;
  /** Mirrored left to right (before it's turned). */
  flip?: boolean;
  motion?: ArtMotion;
}

/**
 * How a page's words and demo share it (81, section 5.1):
 *
 * - `split`: words on the left, the TRY IT box on the right (most pages);
 * - `wide`: fewer words, a wider TRY IT box;
 * - `words`: no box: words on the left 60%, the rest free for art;
 * - `cover`: the contents.
 */
export type BookLayout = 'split' | 'wide' | 'words' | 'cover';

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
  /** `split` without one. */
  layout?: BookLayout;
  /** The words, exactly as in 81-booklet-text.md (the markup is `bookText.ts`'s). */
  text: string;
  art: readonly ArtPlace[];
  demo?: BookDemoId;
  /** The words a demo shows (the class lines), as `- **Name:** line.` bullets. */
  demoLines?: string;
}
