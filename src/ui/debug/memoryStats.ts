/**
 * The page's memory as the audit measures it (71-phone-select-and-audit.md,
 * section 7), for the debug tools' Memory line:
 * - **pictures:** `naturalWidth × naturalHeight × 4` over every finished
 *   `<img>` on the page (what a phone keeps as raw pixels; the same on any
 *   machine);
 * - **canvases:** `width × height × 4` over every `<canvas>`;
 * - **elements:** how many there are.
 */
import { createElement, useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';

export interface MemoryStats {
  picturesMB: number;
  canvasesMB: number;
  elements: number;
}

interface Sized {
  readonly width: number;
  readonly height: number;
}
interface Picture {
  readonly complete: boolean;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
}

const MB = 1e6;
const oneDecimal = (n: number): number => Math.round(n * 10) / 10;

/** The numbers from the page's pictures, canvases and element count. */
export function measureMemory(
  pictures: Iterable<Picture>,
  canvases: Iterable<Sized>,
  elements: number,
): MemoryStats {
  let px = 0;
  for (const p of pictures) if (p.complete) px += p.naturalWidth * p.naturalHeight;
  let cv = 0;
  for (const c of canvases) cv += c.width * c.height;
  return { picturesMB: oneDecimal((px * 4) / MB), canvasesMB: oneDecimal((cv * 4) / MB), elements };
}

/** The page's numbers now. */
export function memoryStats(doc: Document = document): MemoryStats {
  return measureMemory(
    doc.images,
    doc.getElementsByTagName('canvas'),
    doc.getElementsByTagName('*').length,
  );
}

/** "MEMORY: pictures 18.5 MB · canvases 30.1 MB · 662 elements" (71-game-text.md). */
export const memoryLine = (m: MemoryStats): string =>
  `MEMORY: pictures ${m.picturesMB} MB · canvases ${m.canvasesMB} MB · ${m.elements} elements`;

/** The line, refreshed every [2] s while it's showing. */
export function useMemoryLine(): string {
  const [line, setLine] = useState(() =>
    typeof document === 'undefined' ? '' : memoryLine(memoryStats()),
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const id = window.setInterval(
      () => setLine(memoryLine(memoryStats())),
      BALANCE.ui.audit.memoryLineMs,
    );
    return () => window.clearInterval(id);
  }, []);
  return line;
}

/** The Memory line, for the debug tools (Settings → TESTING, the debug panel). */
export function MemoryLine({ className }: { className?: string }) {
  const line = useMemoryLine();
  return createElement('span', { className, 'data-memory-line': '' }, line);
}
