/**
 * The map's tools, one row in a paper strip along the bottom of the map
 * (42-phase-12e.md, section 10): ◂ MAP | LEGEND | ROUTES | − 100% + | CENTRE.
 * Legend and Routes are toggles (dark with gold letters when on); the zoom
 * shows its percent between − and +. ◂ MAP folds the row into just that tab
 * and ▸ MAP opens it again; whether it's folded is remembered on the device.
 */
import { useState, type ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import { usePanelCollapsed } from '../panels/panelState';
import {
  MAP_VIEW,
  ZOOM,
  zoomAt,
  zoomPercent,
  type Bounds,
  type Camera,
  minZoomOf,
} from './mapLayout';
import styles from './MapView.module.css';

interface MapToolsProps {
  camera: Camera;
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

const CENTER = { x: MAP_VIEW.x + MAP_VIEW.w / 2, y: MAP_VIEW.y + MAP_VIEW.h / 2 };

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
  camera,
  bounds,
  onCamera,
  onCenter,
  routes,
  onRoutes,
  legend,
  routeLegend,
}: MapToolsProps) {
  const [folded, toggleFolded] = usePanelCollapsed('mapTools');
  const [legendOn, setLegendOn] = useState(false);
  const showLegend = legendOn && !folded && !!legend;
  return (
    <div className={styles.tools} data-folded={folded || undefined}>
      {showLegend && <div className={styles.toolsLegend}>{legend(() => setLegendOn(false))}</div>}
      {routes && routeLegend}
      <div className={styles.toolsRow} role="toolbar" aria-label="Map tools">
        <button
          type="button"
          className={styles.tool}
          aria-expanded={!folded}
          title={folded ? 'Show the map tools' : 'Fold the map tools'}
          onClick={toggleFolded}
        >
          <span aria-hidden>{folded ? '▸' : '◂'}</span> MAP
        </button>
        {!folded && (
          <>
            <span className={styles.toolsGap} aria-hidden />
            {legend && (
              <button
                type="button"
                className={styles.tool}
                aria-pressed={showLegend}
                data-on={showLegend || undefined}
                title="What the lines on the map mean"
                onClick={() => setLegendOn((on) => !on)}
              >
                <Icon name="menu" size={16} strokeWidth={2.4} /> LEGEND
              </button>
            )}
            <button
              type="button"
              className={styles.tool}
              aria-pressed={routes}
              data-on={routes || undefined}
              title="Routes: show who walked where (or hold Tab)"
              onClick={onRoutes}
            >
              <Icon name="road" size={16} strokeWidth={2.4} /> ROUTES
            </button>
            <span className={styles.toolsGap} aria-hidden />
            <span className={styles.zoom}>
              <button
                type="button"
                className={styles.tool}
                aria-label="Zoom out"
                title="Zoom out"
                disabled={camera.zoom <= minZoomOf(bounds) + 1e-6}
                onClick={() => onCamera(zoomAt(camera, 1 / ZOOM.step, CENTER, bounds))}
              >
                <Icon name="minus" size={16} strokeWidth={2.6} />
              </button>
              <span className={styles.zoomText} aria-label="Zoom">
                {zoomPercent(camera.zoom)}
              </span>
              <button
                type="button"
                className={styles.tool}
                aria-label="Zoom in"
                title="Zoom in"
                disabled={camera.zoom >= ZOOM.max}
                onClick={() => onCamera(zoomAt(camera, ZOOM.step, CENTER, bounds))}
              >
                <Icon name="plus" size={16} strokeWidth={2.6} />
              </button>
            </span>
            <span className={styles.toolsGap} aria-hidden />
            <button
              type="button"
              className={styles.tool}
              title="Centre on the selected hiker"
              onClick={onCenter}
            >
              <Icon name="crosshair" size={16} strokeWidth={2.4} /> CENTRE
            </button>
          </>
        )}
      </div>
    </div>
  );
}
