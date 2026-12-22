/**
 * The booklet's live demos (78-the-booklet.md, section 6), by id: each its
 * one-line prompt and its component. A page whose demo isn't here yet shows
 * its words across the whole page (section 6.1).
 */
import type { ComponentType } from 'react';
import type { BookDemoId } from '../../../content/booklet/sections';

export interface BookDemo {
  /** The line above the demo (section 6.1). */
  prompt: string;
  Demo: ComponentType<{ phone: boolean }>;
}

export const BOOK_DEMOS: Partial<Record<BookDemoId, BookDemo>> = {};
