/**
 * The booklet's pages as the window reads them (78-the-booklet.md, sections
 * 2.2 to 2.4): a page's index by id, the color a link to it shows in, and
 * the contents' list of sections and parts, made from BOOK_PAGES so it never
 * goes out of date.
 */
import { BOOK_PAGES } from '../../content/booklet/pages';
import {
  BOOK_SECTIONS,
  BOOK_SECTION_BY_ID,
  CONTENTS_COLOR,
  type BookSectionId,
} from '../../content/booklet/sections';

const INDEX_BY_ID = new Map(BOOK_PAGES.map((p, i) => [p.id, i]));

/** A page's index by id (0 for one it doesn't have). */
export const pageIndex = (id: string): number => INDEX_BY_ID.get(id) ?? 0;

const PAGE_BY_ID = new Map(BOOK_PAGES.map((p) => [p.id, p]));

/** The color a link to this page shows in: its section's tab, or the contents' green. */
export const pageColor = (id: string): string => {
  const section = PAGE_BY_ID.get(id)?.section;
  return section ? BOOK_SECTION_BY_ID.get(section)!.color : CONTENTS_COLOR;
};

export interface ContentsPart {
  name: string;
  /** 0-based index of its first page. */
  index: number;
}

export interface ContentsSection {
  id: BookSectionId;
  /** 0-based index of its first page. */
  index: number;
  parts: ContentsPart[];
}

/** Each section's first page, and its parts in order with their first pages. */
export function contentsList(): ContentsSection[] {
  return BOOK_SECTIONS.map((s) => {
    const parts: ContentsPart[] = [];
    let first = -1;
    BOOK_PAGES.forEach((p, i) => {
      if (p.section !== s.id) return;
      if (first < 0) first = i;
      if (p.part && !parts.some((x) => x.name === p.part)) parts.push({ name: p.part, index: i });
    });
    return { id: s.id, index: first, parts };
  });
}
