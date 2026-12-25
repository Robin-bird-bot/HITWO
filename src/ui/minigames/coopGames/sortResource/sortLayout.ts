/**
 * Where everything is on Sort Resource's screen, in scene units (320 × 240)
 * (89-co-op-games.md, sections 3.1, 3.8 and 3.9). On a computer the notes are
 * over the table, in two columns; on a phone they're beside it. The rack is
 * down the table's left side, and the table starts right of it. The things
 * lie at the same spots on every screen, as shares of the table.
 */
import { BALANCE } from '../../../../config/balance';
import type { Box } from '../../phone/layout';

const { rack: RACK } = BALANCE.coopGames.sortResource;
/** Screen px (of the 1600-wide stage) in a scene unit, on a computer. */
const PX = 4;

export interface SortLayout {
  notes: Box & { columns: 1 | 2; font: number; line: number };
  /** The tools' shelves, and how big a pixel of a tool is on its shelf and in the hand. */
  rack: (Box & { shelf: { w: number; h: number }; toolPx: number; handPx: number }) | null;
  /** Where things can lie. */
  table: Box;
  /** All of the table that's drawn: under the bins too. */
  top: Box;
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
  const rackW = tools ? (phone ? 35 : RACK.widthPx / PX) : 0;
  const binH = phone ? 47 : 38;
  const binY = 240 - binH - 4;
  const tableH = binY - 5 - top;
  // A phone's bins keep the whole width: beside the rack, four would be too narrow for a finger.
  const binsX = phone ? left : left + rackW;
  const width = 320 - binsX;
  const gap = phone ? 4 : 8;
  const binW = Math.min(64, (width - gap * (bins + 1)) / bins);
  const x0 = binsX + (width - bins * binW - (bins - 1) * gap) / 2;
  return {
    notes: { ...notes, font: phone ? (lines > 9 ? 7.4 : 8) : 5.8, line },
    rack: tools
      ? {
          x: left,
          y: top,
          w: rackW,
          h: phone ? tableH + 2 : 240 - top,
          shelf: phone ? { w: 31, h: 17 } : { w: 27, h: 13 },
          toolPx: RACK.shelfPx / PX,
          handPx: RACK.handPx / PX,
        }
      : null,
    table: { x: left + rackW, y: top, w: 320 - left - rackW, h: tableH },
    top: { x: binsX, y: top, w: width, h: 240 - top },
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

interface Point {
  x: number;
  y: number;
}

/** How far a thing's middle stays from the table's edges: it never hangs over one. */
const margin = (l: SortLayout): number => l.thing / 2 + 2;

/** The middle of a thing at (x, y) of the table (0 to 1 each way). */
export function thingAt(l: SortLayout, at: Point): Point {
  const m = margin(l);
  return {
    x: l.table.x + m + at.x * (l.table.w - 2 * m),
    y: l.table.y + m + at.y * (l.table.h - 2 * m),
  };
}

/** …and back: where on the table a point is, the nearest spot a thing can lie at. */
export function spotAt(l: SortLayout, p: Point): Point {
  const m = margin(l);
  const share = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000;
  return {
    x: share((p.x - l.table.x - m) / (l.table.w - 2 * m)),
    y: share((p.y - l.table.y - m) / (l.table.h - 2 * m)),
  };
}

/** Let go here, it's on the table (between the bins too). A little over its top edge still is. */
export function onTable(l: SortLayout, p: Point): boolean {
  const over = l.thing / 4;
  const { table: t } = l;
  return p.x >= t.x - over && p.x <= t.x + t.w && p.y >= t.y - over && p.y <= 240;
}

/** The thing a press at `p` takes: the topmost under it, or the nearest within `reach` more. */
export function thingUnder<T extends { x: number; y: number; move: number }>(
  l: SortLayout,
  p: Point,
  things: readonly T[],
  reach: number,
): T | null {
  let best: { it: T; far: number } | null = null;
  for (const it of things) {
    const c = thingAt(l, it);
    const far = Math.max(0, Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) - l.thing / 2);
    if (far > reach) continue;
    if (!best || far < best.far || (far === best.far && it.move >= best.it.move))
      best = { it, far };
  }
  return best?.it ?? null;
}
