/**
 * One section's map in the trail recap (80, section 1.3): the map's own
 * tiles and lines in a fixed frame, over its land (Illustrated) or its
 * biome's color (Classic, or while the land is still being drawn). No cards,
 * shops, storm, smog or weather, and nothing to click.
 *
 * Walked lines are the mock-ups': a bold line in the walker's color with a
 * cream edge, over the tiles, so who led reads from far out (Claude's call;
 * the map's own ROUTES look is a few px wide at that size).
 *
 * Never `MapView`: its camera is the hike's.
 */
import { memo, useMemo } from 'react';
import { biome } from '../../content/biomes';
import type { HikerId, LineId } from '../../engine';
import { MapGeometryContext } from '../map/illustrated/geometryContext';
import { pathD } from '../map/illustrated/geometry';
import { StillLand } from '../map/illustrated/StillLand';
import { tileLook } from '../map/looks';
import { mapBounds } from '../map/mapLayout';
import type { MapStyle } from '../map/mapStyleSetting';
import { MapTile } from '../map/MapTile';
import { TrailLines } from '../map/TrailLines';
import { recapLand } from './recapLand';
import type { RecapCard, RecapStep } from './recapPlan';
import styles from './TrailRecap.module.css';

export const RecapMap = memo(function RecapMap({
  card,
  index,
  seed,
  land,
  look,
  onLand,
  drawn,
  walked,
  upTo,
  step,
  colors,
  summit,
}: {
  card: RecapCard;
  index: number;
  seed: number;
  /** Draw its land (the device's Map style is Illustrated). */
  land: boolean;
  /** How it looks now: Classic until its land is on screen. */
  look: MapStyle;
  onLand(card: number, state: 'drawn' | 'failed'): void;
  /** Its land is on screen, or there won't be one. */
  drawn: boolean;
  walked: Readonly<Record<LineId, { by: HikerId; step: number }>>;
  /** Lines first walked before this step have their walker's color. */
  upTo: number;
  /** The move being walked here: its line takes its walker's color as they go (the recap sets how far). */
  step?: RecapStep | undefined;
  colors: Readonly<Record<HikerId, string>>;
  /** Its checkpoint is the summit. */
  summit: boolean;
}) {
  const { box, dx, dy } = card;
  const geo = card.geo[look];
  const request = useMemo(() => (land ? recapLand(card, seed) : null), [land, card, seed]);
  const bounds = useMemo(() => mapBounds(card.section), [card]);
  // Its lines as they were before anyone walked them: the walked ones are drawn over the tiles.
  const section = useMemo(
    () => ({
      ...card.section,
      lines: card.section.lines.map(({ id, a, b, kind }) => ({ id, a, b, kind })),
    }),
    [card],
  );
  const illustrated = look === 'illustrated';
  const done = card.section.lines.flatMap((l) => {
    const w = walked[l.id];
    return w && w.step < upTo ? [{ id: l.id, color: colors[w.by] }] : [];
  });
  const color = step?.first.length ? colors[step.move.by] : undefined;
  return (
    <MapGeometryContext.Provider value={geo}>
      <div
        className={styles.card}
        data-recap-card={card.rec.index}
        data-look={look}
        data-drawn={drawn || undefined}
        style={{
          left: box.x,
          top: box.y,
          width: box.w,
          height: box.h,
          background: `color-mix(in srgb, ${biome(card.rec.biome).passColor} 58%, #e8dfc6)`,
        }}
      >
        {/* The section's own (0, 0). */}
        <div className={styles.origin} style={{ left: dx - box.x, top: dy - box.y }}>
          {request && <StillLand request={request} onState={(s) => onLand(index, s)} />}
          <TrailLines
            section={section}
            bounds={bounds}
            colors={colors}
            routes={false}
            illustrated={illustrated}
          />
          {Object.values(card.section.tiles).map((t) => (
            <MapTile
              key={t.id}
              tile={t.visited ? t : { ...t, nodes: [] }}
              at={geo.centers[t.id] ?? { x: 0, y: 0 }}
              scale={geo.scales[t.id] ?? 1}
              look={tileLook(card.section, t, null)}
              checkpointLabelOnHover
              checkpoint={{ number: card.rec.index + 1, summit, checkedIn: 0, total: 0 }}
              {...(illustrated ? { illustrated: { revealed: true } } : {})}
            />
          ))}
          {/* Every cream edge under every color, so two lines meet cleanly. */}
          <svg className={styles.routes} aria-hidden="true">
            {(['edge', 'line'] as const).map((part) => (
              <g key={part} className={styles[part]}>
                {done.map((l) => (
                  <path key={l.id} d={pathD(geo.paths[l.id] ?? [])} stroke={l.color} />
                ))}
                {color && <path data-walking="" stroke={color} />}
              </g>
            ))}
          </svg>
        </div>
      </div>
    </MapGeometryContext.Provider>
  );
});
