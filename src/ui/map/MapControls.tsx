/**
 * The map's tools, in a paper strip over the map (42-phase-12e.md, section
 * 10): ◂ MAP | LEGEND | ROUTES | − 100% + | CENTRE. Legend and Routes are
 * toggles (dark with gold letters when on); the zoom shows its percent
 * between − and +. ◂ MAP folds the row into just that tab and ▸ MAP opens it
 * again; whether it's folded is remembered on the device.
 *
 * Phase 12g (44-phase-12g.md, section 8.2; docs/mockups/phase-12g/prototype/
 * maptools/): the ⋮⋮ grip at its left end drags the strip. The ⚙ opens SHOW
 * ON THE TOOLS: a checkbox per tool, PUT BACK (every tool, and home) and HIDE
 * ALL (just the grip, ⚙ and ×). All of it is remembered on the device
 * (mapTools.ts).
 *
 * Dec 7 (53, section 2): it goes anywhere on the stage, above the side panels,
 * and always lies flat; near the top or bottom edge it sticks there. The × at
 * its right end hides it all; Settings → MAP TOOLS: SHOW brings it back.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { MAP_STYLE } from '../../config/mapStyle';
import { useDeviceSetting } from '../app/deviceSetting';
import { useIsPhone } from '../app/device';
import { Icon } from '../icons/Icon';
import { usePanelCollapsed } from '../panels/panelState';
import { usePhoneStage, useStage, useStageSize } from '../stage/StageContext';
import { Glyph } from '../trails/classGlyphs';
import { useStableCallback } from '../app/useStableCallback';
import { useLiveZoom, zoomCamera, type CameraStore } from './cameraStore';
import {
  ZOOM,
  maxZoomOf,
  minZoomOf,
  viewCenter,
  zoomPercent,
  type Bounds,
  type Camera,
} from './mapLayout';
import {
  dropAt,
  HOME_LAYOUT,
  MAP_TOOL_NAMES,
  MAP_TOOLS,
  MAP_TOOLS_LAYOUT,
  placeTools,
  readLayout,
  toggleTool,
  withStripOff,
  writeLayout,
  type MapTool,
  type ToolsLayout,
} from './mapTools';
import styles from './MapView.module.css';
import { fromScreen } from '../app/fromScreen';

interface MapToolsProps {
  /**
   * The live camera (68, section 2): − and + move it at once, and hand it to
   * `onCamera` at most every MAP_STYLE.camera.commitMs.
   */
  store: CameraStore;
  bounds: Bounds;
  onCamera(cam: Camera): void;
  onCenter(): void;
  /** The route view (Phase 10.5): only walked paths stay bright. */
  routes: boolean;
  onRoutes(): void;
  /** The illustrated map's legend card, opened by LEGEND (none on the classic map). */
  legend?: (close: () => void) => ReactNode;
  /** Each hiker's color while Routes is on, above the row. */
  routeLegend?: ReactNode;
}

/** Half the widest card over the strip (the legend): closer to a side, it lines up with the strip's end. */
const POP_ROOM = 220;
/** The ⚙: a gear (the prototype's). */
const GEAR =
  'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z';

/** The route view's legend: each hiker's color. */
export function RouteLegend({ hikers }: { hikers: { id: string; name: string; color: string }[] }) {
  return (
    <div className={styles.routeLegend} role="note" aria-label="Route colors">
      <span className={styles.routeTitle}>ROUTES</span>
      {hikers.map((h) => (
        <span key={h.id} className={styles.routeHiker}>
          <span className={styles.routeDot} style={{ background: h.color }} />
          {h.name}
        </span>
      ))}
    </div>
  );
}

export function MapControls({
  store,
  bounds,
  onCamera,
  onCenter,
  routes,
  onRoutes,
  legend,
  routeLegend,
}: MapToolsProps) {
  const [foldedPref, toggleFolded] = usePanelCollapsed('mapTools');
  const phone = useIsPhone();
  const [legendOn, setLegendOn] = useState(false);
  const [menu, setMenu] = useState(false);
  // The zoom: the live one, stepped around the view's middle; the game screen hears of it after.
  const zoom = useLiveZoom(store);
  const commitAt = useRef(0);
  const commitZoom = useStableCallback(() => {
    window.clearTimeout(commitAt.current);
    commitAt.current = 0;
    const cam = store.commit();
    if (cam) onCamera(cam);
  });
  // Put away with a zoom still waiting: the screen takes it now.
  useEffect(
    () => () => {
      if (commitAt.current) commitZoom();
    },
    [commitZoom],
  );
  const zoomBy = (factor: number) => {
    zoomCamera(store, factor, viewCenter(bounds), bounds);
    if (!commitAt.current)
      commitAt.current = window.setTimeout(commitZoom, MAP_STYLE.camera.commitMs);
  };
  const stored = useDeviceSetting(MAP_TOOLS_LAYOUT);
  const layout = useMemo(() => readLayout(stored), [stored]);
  const save = (next: ToolsLayout) => MAP_TOOLS_LAYOUT.set(writeLayout(next));
  const shows = (t: MapTool) => !layout.hidden.includes(t);
  // With ◂ MAP left off the strip it can't stay folded.
  const folded = foldedPref && shows('map');
  const showLegend = legendOn && !folded && !!legend && shows('legend');

  // Where it is: placed for its measured size, kept on the stage (1600 × 1000, or the
  // phone stage's whole width and height: 70-phone-hike.md, section 9.2).
  const fit = useStage();
  const stage = useStageSize();
  const phoneStage = usePhoneStage();
  const area = useMemo(
    () => (phoneStage ? { x: 0, y: 0, w: stage.width, h: stage.height } : undefined),
    [phoneStage, stage],
  );
  const rowRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ dx: number; dy: number; x: number; y: number } | null>(null);
  const [placed, setPlaced] = useState<{ left: number; top: number; w: number } | null>(null);
  // After every render: folding, hidden tools and the zoom's text all change its size.
  // It only sets state when the place changes, so it settles at once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const size = { w: row.offsetWidth, h: row.offsetHeight };
    const next = {
      ...(drag ? { left: drag.x, top: drag.y } : placeTools(layout.at, size, area)),
      w: size.w,
    };
    setPlaced((p) =>
      p && p.left === next.left && p.top === next.top && p.w === next.w ? p : next,
    );
  });
  const toStage = (e: { clientX: number; clientY: number }) => {
    const p = fromScreen(e.clientX, e.clientY);
    return { x: (p.x - fit.left) / fit.scale, y: (p.y - fit.top) / fit.scale };
  };
  const grab = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0 || !placed) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toStage(e);
    setMenu(false);
    setDrag({ dx: p.x - placed.left, dy: p.y - placed.top, x: placed.left, y: placed.top });
  };
  const move = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const row = rowRef.current;
    if (!drag || !row) return;
    const p = toStage(e);
    // Kept inside the stage while it's dragged, too.
    const size = { w: row.offsetWidth, h: row.offsetHeight };
    const at = placeTools({ x: p.x - drag.dx, y: p.y - drag.dy, edge: null }, size, area);
    setDrag({ ...drag, x: at.left, y: at.top });
  };
  const drop = () => {
    const row = rowRef.current;
    if (!drag || !row) return;
    setDrag(null);
    save({
      ...layout,
      at: dropAt({ x: drag.x, y: drag.y, w: row.offsetWidth, h: row.offsetHeight }, area),
    });
  };
  // The legend, the route colors and the ⚙ card open above the strip, or below it near the top,
  // lined up with its end near a side of the stage.
  const below = !!placed && placed.top < stage.height / 2;
  const side = !placed
    ? undefined
    : placed.left + placed.w / 2 < POP_ROOM
      ? 'left'
      : placed.left + placed.w / 2 > stage.width - POP_ROOM
        ? 'right'
        : undefined;
  // Hidden by its ×: nothing shows, grip included, until Settings brings it back.
  if (layout.off) return null;

  return (
    <>
      <div
        className={styles.tools}
        data-tut="map-tools"
        data-folded={folded || undefined}
        data-below={below || undefined}
        data-side={side}
        data-open={menu || showLegend || undefined}
        data-dragging={drag ? 'true' : undefined}
        style={{
          left: placed?.left ?? 0,
          top: placed?.top ?? 0,
          visibility: placed ? undefined : 'hidden',
        }}
      >
        <div ref={rowRef} className={styles.toolsRow} role="toolbar" aria-label="Map tools">
          <span
            className={styles.grip}
            title="Drag to move the tools"
            aria-hidden="true"
            onPointerDown={grab}
            onPointerMove={move}
            onPointerUp={drop}
            onPointerCancel={drop}
          >
            ⋮⋮
          </span>
          {shows('map') && (
            <button
              type="button"
              className={styles.tool}
              data-tool="map"
              aria-expanded={!folded}
              title={folded ? 'Show the map tools' : 'Fold the map tools'}
              onClick={toggleFolded}
            >
              <span aria-hidden>{folded ? '▸' : '◂'}</span> MAP
            </button>
          )}
          {!folded && (
            <>
              {shows('map') && (shows('legend') || shows('routes')) && (
                <span className={styles.toolsGap} aria-hidden />
              )}
              {legend && shows('legend') && (
                <button
                  type="button"
                  className={styles.tool}
                  data-tool="legend"
                  data-tut="legend"
                  aria-pressed={showLegend}
                  data-on={showLegend || undefined}
                  title="What the lines on the map mean"
                  onClick={() => setLegendOn((on) => !on)}
                >
                  <Icon name="menu" size={16} strokeWidth={2.4} /> LEGEND
                </button>
              )}
              {shows('routes') && (
                <button
                  type="button"
                  className={styles.tool}
                  data-tool="routes"
                  aria-pressed={routes}
                  data-on={routes || undefined}
                  title={
                    phone
                      ? 'Routes: show who walked where'
                      : 'Routes: show who walked where (or hold Tab)'
                  }
                  onClick={onRoutes}
                >
                  <Icon name="road" size={16} strokeWidth={2.4} /> ROUTES
                </button>
              )}
              {shows('zoom') && (
                <>
                  <span className={styles.toolsGap} aria-hidden />
                  <span className={styles.zoom} data-tool="zoom">
                    <button
                      type="button"
                      className={styles.tool}
                      aria-label="Zoom out"
                      title="Zoom out"
                      disabled={zoom <= minZoomOf(bounds) + 1e-6}
                      onClick={() => zoomBy(1 / ZOOM.step)}
                    >
                      <Icon name="minus" size={16} strokeWidth={2.6} />
                    </button>
                    <span className={styles.zoomText} aria-label="Zoom">
                      {zoomPercent(zoom)}
                    </span>
                    <button
                      type="button"
                      className={styles.tool}
                      aria-label="Zoom in"
                      title="Zoom in"
                      disabled={zoom >= maxZoomOf(bounds) - 1e-6}
                      onClick={() => zoomBy(ZOOM.step)}
                    >
                      <Icon name="plus" size={16} strokeWidth={2.6} />
                    </button>
                  </span>
                </>
              )}
              {shows('centre') && (
                <>
                  <span className={styles.toolsGap} aria-hidden />
                  <button
                    type="button"
                    className={styles.tool}
                    data-tool="centre"
                    title="Centre on the selected hiker"
                    onClick={onCenter}
                  >
                    <Icon name="crosshair" size={16} strokeWidth={2.4} /> CENTRE
                  </button>
                </>
              )}
            </>
          )}
          <button
            type="button"
            className={`${styles.tool} ${styles.gear}`}
            aria-expanded={menu}
            aria-label="Pick which tools show"
            title="Pick which tools show"
            onClick={() => setMenu((m) => !m)}
          >
            <Glyph path={GEAR} size={18} color="currentColor" strokeWidth={2} />
          </button>
          <button
            type="button"
            className={`${styles.tool} ${styles.toolsHide}`}
            aria-label="Hide the map tools"
            title="Hide the map tools. Turn them back on in Settings."
            onClick={() => {
              setMenu(false);
              save(withStripOff(layout, true));
            }}
          >
            <Icon name="x" size={16} strokeWidth={2.6} />
          </button>
        </div>
        <div className={styles.toolsPop}>
          {menu && (
            <ToolsMenu
              layout={layout}
              onToggle={(t) => save(toggleTool(layout, t))}
              onPutBack={() => {
                save(HOME_LAYOUT);
                if (foldedPref) toggleFolded();
                setMenu(false);
              }}
              onHideAll={() => save({ ...layout, hidden: [...MAP_TOOLS] })}
            />
          )}
          {showLegend && (
            <div className={styles.toolsLegend}>{legend(() => setLegendOn(false))}</div>
          )}
          {routes && routeLegend}
        </div>
      </div>
    </>
  );
}

/** SHOW ON THE TOOLS: a checkbox per tool, PUT BACK and HIDE ALL. */
function ToolsMenu({
  layout,
  onToggle,
  onPutBack,
  onHideAll,
}: {
  layout: ToolsLayout;
  onToggle(t: MapTool): void;
  onPutBack(): void;
  onHideAll(): void;
}) {
  return (
    <div className={styles.toolsMenu} role="dialog" aria-label="Show on the tools">
      <h4>SHOW ON THE TOOLS</h4>
      {MAP_TOOLS.map((t) => {
        const on = !layout.hidden.includes(t);
        return (
          <button
            key={t}
            type="button"
            role="checkbox"
            aria-checked={on}
            className={styles.toolsCheck}
            onClick={() => onToggle(t)}
          >
            <i aria-hidden="true" />
            {MAP_TOOL_NAMES[t]}
          </button>
        );
      })}
      <div className={styles.toolsMenuRow}>
        <button type="button" onClick={onPutBack}>
          PUT BACK
        </button>
        <button type="button" onClick={onHideAll}>
          HIDE ALL
        </button>
      </div>
      <small>
        Drag the ⋮⋮ to move the tools anywhere. Near the top or bottom they stick to it. The × hides
        them; Settings brings them back.
      </small>
    </div>
  );
}
