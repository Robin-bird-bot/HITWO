/**
 * The Storm on the map (54-difficulty-storm-and-food.md, section 6.4): a
 * blanket of slate clouds over the covered rows, over the tiles, lines and
 * place names and under the hiker tokens. Clicks and hovers pass through to
 * the tiles under it.
 *
 * The field fills from the front line down; the ragged front strip rises
 * above the line so its cloud tops sit on the edge between the last covered
 * row and the next. A soft shadow falls on the land just ahead. The field
 * drifts, lightning flashes now and then, and at dawn the front slides up to
 * its new row. All of it is still with reduced motion.
 *
 * The drift moves a box, not its picture (68-hike-lag-and-crashes.md,
 * section 3): the cloud tile sits on a box `driftWiderPx` wider than the
 * field, which slides by `transform` inside the field's clipping box, so
 * nothing repaints. With Lighter effects on it holds still
 * (`lighterDriftPxPerSec` 0), unless that's set above 0.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { Section, Tile } from '../../engine';
import { useLighter } from '../app/device';
import { HEX, type Bounds } from './mapLayout';
import { usePlacer } from './illustrated/geometryContext';
import styles from './StormLayer.module.css';

const L = BALANCE.storm.look;
/** The front art (512 × 240): its cloud tops start about this far down. */
const FRONT_TOPS = 60;
const FRONT_H = 240;
/** The TOMORROW tag starts this far left of the leftmost tile's middle (the mock-up's place). */
const TAG_IN = 20;
/** How far past the map's edges the clouds reach, so no edge shows. */
const MARGIN = 2400;

export interface StormView {
  /** Covered up to this row (−1: behind the trailhead, nothing covered). */
  row: number;
  /** The row it reaches tomorrow, for the dashed line; null when it can't move. */
  tomorrow: number | null;
}

interface Props extends StormView {
  section: Section;
  bounds: Bounds;
  reduced: boolean;
}

/** Each row's mean height on the map, and the gap between rows. */
function useRows(section: Section) {
  const place = usePlacer(section);
  const sums = new Map<number, { y: number; n: number }>();
  let minX = Infinity;
  for (const t of Object.values(section.tiles)) {
    const c = place.center(t);
    const s = sums.get(t.row) ?? { y: 0, n: 0 };
    sums.set(t.row, { y: s.y + c.y, n: s.n + 1 });
    minX = Math.min(minX, c.x);
  }
  const rows = [...sums.keys()].sort((a, b) => a - b);
  const top = rows.at(-1) ?? 0;
  const y = (r: number) => {
    const s = sums.get(r);
    return s ? s.y / s.n : undefined;
  };
  const y0 = y(0) ?? 0;
  const gap = Math.abs(y0 - (y(1) ?? y0 - HEX.h));
  // Rows go up the map: row 0 (the trailhead) is lowest.
  const rowY = (r: number): number => y(r) ?? (r < 0 ? y0 + gap * -r : y0 - gap * r);
  /** The edge between row r and the one above it. */
  const edge = (r: number) => (r >= top ? rowY(top) - gap / 2 : (rowY(r) + rowY(r + 1)) / 2);
  return { edge, minX };
}

export function StormLayer({ section, bounds, row, tomorrow, reduced }: Props) {
  const { edge, minX } = useRows(section);
  // The front's cloud tops sit on the edge; the field starts at the line below them.
  const line = edge(row) + L.frontAbovePx - FRONT_TOPS;
  const left = bounds.minX - MARGIN;
  const width = bounds.maxX - bounds.minX + MARGIN * 2;
  const fieldH = bounds.maxY - bounds.minY + MARGIN * 2;
  // The drift: a slide of one `driftWiderPx` at its speed, then again. Lighter effects: its own speed (0: still).
  const lighter = useLighter();
  const speed = lighter ? L.lighterDriftPxPerSec : L.driftPxPerSec;
  const drifting = !reduced && speed > 0;
  const drift = {
    right: -L.driftWiderPx,
    '--drift': `${L.driftWiderPx}px`,
    ...(drifting ? { animationDuration: `${L.driftWiderPx / speed}s` } : {}),
  } as CSSProperties;
  const flash = useFlash(reduced);
  const nextEdge = tomorrow !== null && tomorrow > row ? edge(tomorrow) : null;
  return (
    <div className={styles.storm} style={{ left, width }} aria-hidden="true">
      <div
        className={styles.sky}
        style={{
          transform: `translateY(${line}px)`,
          transition: reduced ? 'none' : `transform ${L.slideSec}s ease-in-out`,
        }}
      >
        <div className={styles.shadow} style={{ top: -L.shadowPx, height: L.shadowPx }} />
        <div className={styles.field} style={{ top: 0, height: fieldH }}>
          <div
            className={styles.drift}
            data-drift={drifting ? '' : undefined}
            data-crawl={(drifting && lighter) || undefined}
            style={{ backgroundImage: `url(${asset('map/storm/storm-field.png')})`, ...drift }}
          />
        </div>
        <div
          className={styles.front}
          style={{
            top: -L.frontAbovePx,
            height: FRONT_H,
            backgroundImage: `url(${asset('map/storm/storm-front.png')})`,
          }}
        />
        {flash && (
          <div
            key={flash.key}
            className={styles.flash}
            style={{ left: MARGIN + flash.x * (bounds.maxX - bounds.minX), top: flash.y }}
          />
        )}
      </div>
      {nextEdge !== null && (
        <div className={styles.tomorrow} style={{ top: nextEdge }}>
          <span className={styles.tomorrowTag} style={{ left: minX - left - TAG_IN }}>
            TOMORROW
          </span>
        </div>
      )}
    </div>
  );
}

/** A faint lightning flash on a patch of cloud every [8–14] s (none with reduced motion). */
function useFlash(reduced: boolean) {
  const [flash, setFlash] = useState<{ key: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (reduced) return;
    const [lo, hi] = L.flashEverySec;
    let timer = 0;
    let key = 0;
    const next = () => {
      timer = window.setTimeout(
        () => {
          key += 1;
          // Somewhere across the map, a little way into the clouds.
          setFlash({ key, x: 0.15 + Math.random() * 0.7, y: 140 + Math.random() * 320 });
          next();
        },
        (lo + Math.random() * (hi - lo)) * 1000,
      );
    };
    next();
    return () => window.clearTimeout(timer);
  }, [reduced]);
  return reduced ? null : flash;
}

/**
 * Covered tiles a hiker can move to: their gold reach ring again, above the
 * clouds, so moving back is possible (the tile under it takes the click).
 */
export function StormReach({
  tiles,
  center,
}: {
  tiles: readonly Tile[];
  center(t: Tile): { x: number; y: number };
}) {
  const w = HEX.w + 8;
  const h = HEX.h + 9;
  const pts = [
    [w / 2, 0],
    [w, h / 4],
    [w, (h * 3) / 4],
    [w / 2, h],
    [0, (h * 3) / 4],
    [0, h / 4],
  ]
    .map((p) => p.join(','))
    .join(' ');
  return (
    <>
      {tiles.map((t) => {
        const c = center(t);
        return (
          <svg
            key={t.id}
            className={styles.reach}
            width={w + 8}
            height={h + 8}
            viewBox={`-4 -4 ${w + 8} ${h + 8}`}
            style={{ left: c.x - w / 2 - 4, top: c.y - h / 2 - 4 }}
            aria-hidden="true"
          >
            <polygon
              points={pts}
              fill="none"
              stroke="#E9B44C"
              strokeWidth={6}
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </>
  );
}
