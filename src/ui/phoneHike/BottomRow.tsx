/**
 * The bottom row on the hike's phone layout (70-phone-hike.md, section 3):
 * GROUP, zoom + and −, and the map tools LEGEND, ROUTES and CENTRE (an icon
 * over the word). The next step, the encounter buttons and END are today's,
 * placed by PhoneHike.
 *
 * The map tools here can't be folded, moved, hidden or picked, and the zoom
 * shows no percent. LEGEND's and ROUTES' pop-outs open above their buttons.
 */
import { useState, type ComponentProps } from 'react';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import type { MapControls } from '../map/MapControls';
import { ZOOM } from '../map/mapLayout';
import { useZoomStep } from '../map/useZoomStep';
import styles from './PhoneHike.module.css';

const B = BALANCE.phone.hike.bottom;

/** GROUP: picks hikers for a group, as Select does today; `DONE` while picking. */
export function GroupButton({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  return (
    <button
      type="button"
      className={`${styles.paper} ${styles.group}`}
      aria-pressed={on}
      title="Pick several hikers to act one after another"
      onClick={(e) => {
        e.stopPropagation();
        onChange(!on);
      }}
    >
      <Icon name="users" size={20} />
      {on ? 'DONE' : 'GROUP'}
    </button>
  );
}

type ToolsProps = ComponentProps<typeof MapControls>;

/**
 * + and −, right 8: a step of 1.25× around the view's middle. Side by side
 * online, where END sits over DONE (87-online-co-op.md, section 6).
 */
export function ZoomButtons({
  store,
  bounds,
  onCamera,
  beside = false,
}: ToolsProps & { beside?: boolean }) {
  const { zoomBy, atMin, atMax } = useZoomStep(store, bounds, onCamera);
  return (
    <>
      <button
        type="button"
        className={`${styles.paper} ${styles.zoom}`}
        style={{ top: B.zoomTops[0] }}
        aria-label="Zoom in"
        disabled={atMax}
        onClick={() => zoomBy(ZOOM.step)}
      >
        <Icon name="plus" size={26} strokeWidth={2.6} />
      </button>
      <button
        type="button"
        className={`${styles.paper} ${styles.zoom}`}
        style={
          beside
            ? { top: B.zoomTops[0], right: 8 + B.zoomSize + BALANCE.phone.hike.online.zoomGap }
            : { top: B.zoomTops[1] }
        }
        aria-label="Zoom out"
        disabled={atMin}
        onClick={() => zoomBy(1 / ZOOM.step)}
      >
        <Icon name="minus" size={26} strokeWidth={2.6} />
      </button>
    </>
  );
}

/** LEGEND, ROUTES and CENTRE at `lefts` (stage px), with their pop-outs above. */
export function MapToolButtons({
  lefts,
  onCenter,
  routes,
  onRoutes,
  legend,
  routeLegend,
}: ToolsProps & { lefts: readonly number[] }) {
  const [legendOn, setLegendOn] = useState(false);
  const showLegend = legendOn && !!legend;
  // From the left in order; on the classic map (no legend) ROUTES and CENTRE move up.
  const first = legend ? 0 : 1;
  const left = (i: number) => {
    const k = i - first;
    return lefts[k] ?? B.toolsLeft + k * B.toolsStep;
  };
  // The toolbar is the tools' own box; they sit in it.
  const origin = left(first);
  const at = (i: number) => left(i) - origin;
  return (
    <div
      className={styles.tools}
      role="toolbar"
      aria-label="Map tools"
      style={{ left: origin, top: B.rowTop, width: left(2) + B.toolWidth - origin }}
    >
      {legend && (
        <button
          type="button"
          className={`${styles.paper} ${styles.tool}`}
          data-on={showLegend || undefined}
          aria-pressed={showLegend}
          style={{ left: at(0) }}
          onClick={() => setLegendOn((on) => !on)}
        >
          <Icon name="menu" size={20} strokeWidth={2.4} />
          LEGEND
        </button>
      )}
      <button
        type="button"
        className={`${styles.paper} ${styles.tool}`}
        data-on={routes || undefined}
        aria-pressed={routes}
        style={{ left: at(1) }}
        onClick={onRoutes}
      >
        <Icon name="road" size={20} strokeWidth={2.4} />
        ROUTES
      </button>
      <button
        type="button"
        className={`${styles.paper} ${styles.tool}`}
        style={{ left: at(2) }}
        onClick={onCenter}
      >
        <Icon name="crosshair" size={20} strokeWidth={2.4} />
        CENTRE
      </button>
      {showLegend && legend && (
        <div className={styles.toolPop} style={{ left: at(0) }}>
          {legend(() => setLegendOn(false))}
        </div>
      )}
      {routes && routeLegend && (
        <div className={styles.toolPop} style={{ left: at(1) }}>
          {routeLegend}
        </div>
      )}
    </div>
  );
}
