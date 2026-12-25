/**
 * The map's tools strip (44-phase-12g.md, section 8.2; 53-dec-7, section 2):
 * where it is and which tools show, remembered on this device.
 *
 * - **Moving:** a grip drags it anywhere on the stage, over the side panels
 *   too. Dropped within [60 px] of the top or bottom edge it sticks there,
 *   [14 px] in; otherwise it stays where it's dropped. It's always flat, and
 *   never leaves the stage (1600 × 1000, or the phone stage's area).
 * - **Showing:** each tool can be left off the strip; PUT BACK shows them all
 *   and sends it home (bottom centre), HIDE ALL leaves just the grip and ⚙.
 * - **Hidden:** the × hides the whole strip, grip included; Settings → MAP
 *   TOOLS: SHOW brings it back.
 */
import { BALANCE } from '../../config/balance';
import { deviceText } from '../app/deviceSetting';

const T = BALANCE.ui.mapTools;

export type MapTool = 'map' | 'legend' | 'routes' | 'zoom' | 'centre';
export const MAP_TOOLS: readonly MapTool[] = ['map', 'legend', 'routes', 'zoom', 'centre'];
/** The ⚙ card's words for each tool. */
export const MAP_TOOL_NAMES: Record<MapTool, string> = {
  map: '◂ MAP (FOLD)',
  legend: 'LEGEND',
  routes: 'ROUTES',
  zoom: 'ZOOM − 100% +',
  centre: 'CENTER',
};

/** The edges it sticks to: only the top and bottom (53-dec-7, section 2: it stays flat). */
export type Edge = 'top' | 'bottom';

/** Where the strip is: its top left on the stage, and the edge it sticks to (none: home). */
export interface ToolsAt {
  x: number;
  y: number;
  edge: Edge | null;
}

export interface ToolsLayout {
  /** None: home, bottom centre. */
  at: ToolsAt | null;
  hidden: MapTool[];
  /** The whole strip is hidden (its ×); Settings → MAP TOOLS: SHOW brings it back. */
  off: boolean;
}

export const HOME_LAYOUT: ToolsLayout = { at: null, hidden: [], off: false };

/** Remembered on this device, as JSON. */
export const MAP_TOOLS_LAYOUT = deviceText('hike-in-the-woods/map-tools', '');

/**
 * The stored layout (anything unreadable: home, with every tool). An older
 * strip stood up on a side edge: it stays where it was, lying flat.
 */
export function readLayout(stored: string): ToolsLayout {
  try {
    const raw = JSON.parse(stored) as Partial<
      Omit<ToolsLayout, 'at'> & { at: { x: number; y: number; edge?: string | null } }
    > | null;
    const hidden = Array.isArray(raw?.hidden)
      ? raw.hidden.filter((t): t is MapTool => MAP_TOOLS.includes(t as MapTool))
      : [];
    const at = raw?.at;
    const ok = !!at && Number.isFinite(at.x) && Number.isFinite(at.y);
    const edge = at?.edge === 'top' || at?.edge === 'bottom' ? at.edge : null;
    return { at: ok ? { x: at.x, y: at.y, edge } : null, hidden, off: raw?.off === true };
  } catch {
    return HOME_LAYOUT;
  }
}

export const writeLayout = (layout: ToolsLayout): string => JSON.stringify(layout);

/** A tool shown or left off the strip. */
export function toggleTool(layout: ToolsLayout, tool: MapTool): ToolsLayout {
  const off = layout.hidden.includes(tool);
  return {
    ...layout,
    hidden: off ? layout.hidden.filter((t) => t !== tool) : [...layout.hidden, tool],
  };
}

/** The strip hidden by its ×, or shown again from Settings. */
export const withStripOff = (layout: ToolsLayout, off: boolean): ToolsLayout => ({
  ...layout,
  off,
});

/**
 * Where a dropped strip goes: stuck to the top or bottom edge if it's within
 * `edgePx` of it, otherwise where it was dropped (it never leaves the stage).
 */
export function dropAt(
  rect: { x: number; y: number; w: number; h: number },
  area = T.area,
  edgePx = T.edgePx,
): ToolsAt {
  const top = rect.y - area.y;
  const bottom = area.y + area.h - (rect.y + rect.h);
  const edge: Edge | null =
    Math.min(top, bottom) >= edgePx ? null : top <= bottom ? 'top' : 'bottom';
  return { x: rect.x, y: rect.y, edge };
}

/**
 * The strip's top left for its size: home (bottom centre), stuck to its edge
 * `insetPx` in, or where it was dropped, kept inside the stage.
 */
export function placeTools(
  at: ToolsAt | null,
  size: { w: number; h: number },
  area = T.area,
  inset = T.insetPx,
): { left: number; top: number } {
  const clampX = (x: number) =>
    Math.max(area.x + inset, Math.min(area.x + area.w - size.w - inset, x));
  if (!at) {
    // Home: as far across the area as at 892 of 1600, and the bottom's gap above its foot
    // (the same spot on the 1600 × 1000 stage; on the phone stage, 70-phone-hike.md, section 9.2).
    const centre = area.x + ((T.home.centreX - T.area.x) * area.w) / T.area.w;
    const left = centre - size.w / 2;
    return {
      left: area === T.area ? left : clampX(left),
      top: area.y + area.h - T.home.bottomPx - size.h,
    };
  }
  const clampY = (y: number) =>
    Math.max(area.y + inset, Math.min(area.y + area.h - size.h - inset, y));
  switch (at.edge) {
    case 'top':
      return { left: clampX(at.x), top: area.y + inset };
    case 'bottom':
      return { left: clampX(at.x), top: area.y + area.h - size.h - inset };
    default:
      return { left: clampX(at.x), top: clampY(at.y) };
  }
}
