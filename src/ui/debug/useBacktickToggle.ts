/**
 * Debug panels open and close with the backtick key (not while typing in a
 * field). With no key on a phone, Settings → Testing's `Open the debug panel`
 * opens the one on screen (60-phone-controls.md, section 10).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

/** The debug panels on screen now: each one's way to open itself. */
const panels = new Set<() => void>();
const listeners = new Set<() => void>();
const changed = () => {
  for (const l of listeners) l();
};

/** Opens the debug panel on screen (the newest, if there are two). */
export function openDebugPanel(): void {
  const open = [...panels].pop();
  open?.();
}

/** Is there a debug panel on this screen to open? */
export function useDebugPanelHere(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => panels.size > 0,
    () => false,
  );
}

export function useBacktickToggle(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Backquote' && e.key !== '`') return;
      const target = e.target as HTMLElement | null;
      if (target instanceof Element && target.closest('input, textarea, select')) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    const show = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    panels.add(show);
    changed();
    return () => {
      window.removeEventListener('keydown', onKey);
      panels.delete(show);
      changed();
    };
  }, []);
  return [open, setOpen];
}
