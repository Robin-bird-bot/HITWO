/**
 * Where everything is on Sort Resource's screen, in scene units (320 × 240)
 * (89-co-op-games.md, sections 3.1 and 3.8). On a computer the notes are
 * over the table, in two columns; on a phone they're beside it. The things
 * lie at the same spots on every screen, as shares of the table.
 */
import type { Box } from '../../phone/layout';

export interface SortLayout {
  notes: Box & { columns: 1 | 2; font: number; line: number };
  tray: Box | null;
  table: Box;
  bins: readonly Box[];
  /** How tall a bin's lid is. */
  lid: number;
  /** How big a thing is drawn. */
  thing: number;
}

const HUD_BOTTOM = 22;

export function sortLayout({
  phone,
  lines,
  bins,
  tools,
}: {
  phone: boolean;
  /** The most notes any player can have: the table's as big on every screen. */
  lines: number;
  /** This player's bins. */
  bins: number;
  tools: boolean;
}): SortLayout {
  const left = phone ? 151 : 0;
  const width = 320 - left;
  const line = phone ? 9.6 : 8.6;
  const notes = phone
    ? { x: 0, y: HUD_BOTTOM, w: left, h: 240 - HUD_BOTTOM, columns: 1 as const }
    : {
        x: 0,
        y: HUD_BOTTOM,
        w: 320,
        h: 15 + Math.ceil(lines / 2) * line,
        columns: 2 as const,
      };
  const top = phone ? HUD_BOTTOM : notes.y + notes.h;
  const trayH = tools ? (phone ? 27 : 18) : 0;
  const binH = phone ? 47 : 38;
  const gap = phone ? 4 : 8;
  const binW = Math.min(64, (width - gap * (bins + 1)) / bins);
  const x0 = left + (width - bins * binW - (bins - 1) * gap) / 2;
  const binY = 240 - binH - 4;
  return {
    notes: { ...notes, font: phone ? (lines > 9 ? 7.4 : 8) : 5.8, line },
    tray: tools ? { x: left, y: top, w: width, h: trayH } : null,
    table: { x: left, y: top + trayH, w: width, h: binY - 5 - top - trayH },
    bins: Array.from({ length: bins }, (_, i) => ({
      x: x0 + i * (binW + gap),
      y: binY,
      w: binW,
      h: binH,
    })),
    lid: phone ? 16 : 13,
    thing: phone ? 23 : 24,
  };
}

/** The middle of a thing at (x, y) of the table (0 to 1 each way). */
export function thingAt(l: SortLayout, at: { x: number; y: number }): { x: number; y: number } {
  const m = l.thing / 2 + 2;
  return {
    x: l.table.x + m + at.x * (l.table.w - 2 * m),
    y: l.table.y + m + at.y * (l.table.h - 2 * m),
  };
}
