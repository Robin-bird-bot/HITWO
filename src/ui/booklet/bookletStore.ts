/**
 * The booklet's place (78-the-booklet.md, section 2.1): open or closed, and
 * its page. Kept for the session only, never saved: the first time a session
 * opens the booklet it starts on the contents, and after that on the page it
 * was closed on (Claude's call).
 */
import { useSyncExternalStore } from 'react';

export interface BookletView {
  open: boolean;
  /** The page it shows, or will open on (a page id). */
  page: string;
}

let view: BookletView = { open: false, page: 'contents' };
const listeners = new Set<() => void>();

function set(next: BookletView): void {
  if (next.open === view.open && next.page === view.page) return;
  view = next;
  for (const l of [...listeners]) l();
}

export const bookletView = (): BookletView => view;

/** Opens the booklet: on `pageId`, or on the page it was last closed on. */
export const openBooklet = (pageId?: string): void =>
  set({ open: true, page: pageId ?? view.page });

/** Closes it, remembering the page. */
export const closeBooklet = (): void => set({ ...view, open: false });

/** The page now showing (the window tells the store as it turns). */
export const setBookletPage = (page: string): void => set({ ...view, page });

export function subscribeBooklet(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useBooklet = (): BookletView =>
  useSyncExternalStore(subscribeBooklet, bookletView, bookletView);

/** Tests only: closed, on the contents, as a new session starts. */
export function resetBooklet(): void {
  view = { open: false, page: 'contents' };
}
