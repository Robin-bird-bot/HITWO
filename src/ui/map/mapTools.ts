/**
 * The map's tools strip (44-phase-12g.md, section 8.2): where it is and which
 * tools show, remembered on this device.
 *
 * - **Moving:** a grip drags it anywhere over the map's area. Dropped within
 *   [60 px] of an edge it sticks to that edge, [14 px] in; on the left or
 *   right edge it stands up. It never leaves the area.
 * - **Showing:** each tool can be left off the strip; PUT BACK shows them all
 *   and sends it home (bottom centre), HIDE ALL leaves just the grip and ⚙.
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
  centre: 'CENTRE',
};

export type Edge = 'left' | 'right' | 'top' | 'bottom';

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
}

export const HOME_LAYOUT: ToolsLayout = { at: null, hidden: [] };

/** Remembered on this device, as JSON. */
export const MAP_TOOLS_LAYOUT = deviceText('hike-in-the-woods/map-tools', '');

/** The stored layout (anything unreadable: home, with every tool). */
export function readLayout(stored: string): ToolsLayout {
  try {
    const raw = JSON.parse(stored) as Partial<ToolsLayout> | null;
    const hidden = Array.isArray(raw?.hidden)
      ? raw.hidden.filter((t): t is MapTool => MAP_TOOLS.includes(t as MapTool))
      : [];
    const at = raw?.at;
    const ok =
      !!at &&
      Number.isFinite(at.x) &&
      Number.isFinite(at.y) &&
      (at.edge === null || ['left', 'right', 'top', 'bottom'].includes(at.edge as string));
    return { at: ok ? { x: at.x, y: at.y, edge: at.edge ?? null } : null, hidden };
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

/** A side edge stands the strip up. */
export const isUpright = (edge: Edge | null): boolean => edge === 'left' || edge === 'right';

/**
 * Where a dropped strip goes: the nearest edge of the area if it's within
 * `edgePx`, otherwise where it was dropped (it never leaves the area).
 */
export function dropAt(
  rect: { x: number; y: number; w: number; h: number },
  area = T.area,
  edgePx = T.edgePx,
): ToolsAt {
  const gaps: [Edge, number][] = [
    ['left', rect.x - area.x],
    ['right', area.x + area.w - (rect.x + rect.w)],
    ['top', rect.y - area.y],
    ['bottom', area.y + area.h - (rect.y + rect.h)],
  ];
  const [edge, gap] = gaps.reduce((a, b) => (b[1] < a[1] ? b : a));
  return { x: rect.x, y: rect.y, edge: gap < edgePx ? edge : null };
}

/**
 * The strip's top left for its size: home (bottom centre), stuck to its edge
 * `insetPx` in, or where it was dropped, kept inside the area.
 */
export function placeTools(
  at: ToolsAt | null,
  size: { w: number; h: number },
  area = T.area,
  inset = T.insetPx,
): { left: number; top: number } {
  if (!at) return { left: T.home.centreX - size.w / 2, top: 1000 - T.home.bottomPx - size.h };
  const clampX = (x: number) =>
    Math.max(area.x + inset, Math.min(area.x + area.w - size.w - inset, x));
  const clampY = (y: number) =>
    Math.max(area.y + inset, Math.min(area.y + area.h - size.h - inset, y));
  switch (at.edge) {
    case 'left':
      return { left: area.x + inset, top: clampY(at.y) };
    case 'right':
      return { left: area.x + area.w - size.w - inset, top: clampY(at.y) };
    case 'top':
      return { left: clampX(at.x), top: area.y + inset };
    case 'bottom':
      return { left: clampX(at.x), top: area.y + area.h - size.h - inset };
    default:
      return { left: clampX(at.x), top: clampY(at.y) };
  }
}
