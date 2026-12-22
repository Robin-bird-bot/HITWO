/**
 * The booklet's map (81-booklet-second-edition.md, section 6): the booklet's
 * own little trail, drawn the way the hike draws its map, in a fixed frame.
 *
 * - The land is the real Illustrated land, with the map's own tiles, paths,
 *   cost badges and tokens over it, and its night. While the land is being
 *   drawn, if it can't be, or when Map style is Classic, it's the Classic map.
 * - The camera is the demo's: a zoom, and the tile it looks at. Nothing pans.
 */
import { useMemo, useState, type ReactNode } from 'react';
import type { GameState, Hiker, HikerId, TileId } from '../../../engine';
import { hikerColor } from '../../../content/characters';
import { useNightLight } from '../../app/lookSettings';
import { useReducedMotion } from '../../app/useReducedMotion';
import type { DropProps } from '../../drag/drag';
import { createCameraStore } from '../../map/cameraStore';
import { DayFires } from '../../map/DayFires';
import { HikerTokens } from '../../map/HikerTokens';
import { MapGeometryContext, placer } from '../../map/illustrated/geometryContext';
import { pathMiddle } from '../../map/illustrated/geometry';
import { landGrade } from '../../map/illustrated/grade';
import { PlaceLabels } from '../../map/illustrated/IllustratedOverlay';
import { LandCanvas } from '../../map/illustrated/LandCanvas';
import { paintedPlaces, revealedTiles } from '../../map/illustrated/land/mask';
import { mapBounds, worldToStage, worldTransform, type Point } from '../../map/mapLayout';
import { MapTile } from '../../map/MapTile';
import { NightLights } from '../../map/NightLights';
import { lanternHolders, nightPools } from '../../map/nightPools';
import { tileLook } from '../../map/looks';
import { LineBadges, TrailLines } from '../../map/TrailLines';
import { bookGeometry, useBookLand } from './bookLand';
import { Board, type BoardSize } from './DemoParts';
import { DEMO_SEED, trailSection } from './demoState';
import styles from './Demos.module.css';

/** The board's size, in its own px: a wide page's TRY IT box on the computer (Movement's mock-up). */
const BOOK_BOARD = { w: 586, h: 430 };

/** Where the board looks: a zoom, and a tile with an offset from its middle (map px). */
export interface BookView {
  zoom: number;
  tile: TileId;
  dx?: number;
  dy?: number;
}

/** Where things are on the board, in its own px, for what a demo draws over it. */
export interface BookMap {
  zoom: number;
  /** The board's size as it's drawn: at least `BOOK_BOARD`'s one way. */
  size: BoardSize;
  /** A tile's middle. */
  at(tileId: TileId): Point;
  /** A line's middle, and which way it runs there going from one of its ends (degrees, 0 is up). */
  line(lineId: string, from: TileId): Point & { turn: number };
}

const PAINT_ALL = { reveal: 'all' } as const;

interface BookBoardProps {
  state: GameState;
  /** The hikers whose tokens show. */
  hikers: readonly Hiker[];
  selectedId: HikerId | null;
  view: BookView;
  /** The tiles the picked hiker can go to: the gold ring and line. */
  reach?: ReadonlyMap<TileId, 'ok' | 'blocked'>;
  onTile?(tileId: TileId): void;
  drop?(tileId: TileId): DropProps;
  onToken?(id: HikerId): void;
  canDrag?(hiker: Hiker): boolean;
  /** Its own size, for a demo with less room for it (Your Pack's strip). */
  board?: BoardSize;
  /** Drawn over the map, in the board's px. */
  children?(map: BookMap): ReactNode;
}

export function BookBoard({ board = BOOK_BOARD, ...props }: BookBoardProps) {
  return (
    <Board width={board.w} height={board.h} fill className={styles.map}>
      {(size) => <Trail {...props} size={size} />}
    </Board>
  );
}

function Trail({
  state,
  hikers,
  selectedId,
  view,
  reach,
  onTile,
  drop,
  onToken,
  canDrag,
  children,
  size,
}: Omit<BookBoardProps, 'board'> & { size: BoardSize }) {
  const land = useBookLand();
  const ready = land.status === 'ready' ? land.result : undefined;
  const style = ready ? 'illustrated' : 'classic';
  const illustrated = style === 'illustrated';
  const geo = bookGeometry(style);
  const section = useMemo(() => trailSection(state), [state]);
  const place = placer(section, geo);
  const reduceMotion = useReducedMotion();
  const nightLight = useNightLight();
  const night = state.phase === 'night';
  const { w, h } = size;
  const bounds = useMemo(
    () => ({ ...mapBounds(section), view: { x: 0, y: 0, w, h } }),
    [section, w, h],
  );

  const on = geo.centers[view.tile] ?? { x: 0, y: 0 };
  const x = on.x + (view.dx ?? 0);
  const y = on.y + (view.dy ?? 0);
  const { zoom } = view;
  const cam = useMemo(() => ({ x, y, zoom }), [x, y, zoom]);
  // The night follows a camera store; this one never moves by itself.
  const store = useMemo(() => createCameraStore(cam), [cam]);

  const centerOf = (id: TileId): Point | undefined => geo.centers[id];
  const map: BookMap = {
    zoom,
    size,
    at: (id) => worldToStage(cam, geo.centers[id] ?? on, bounds),
    line: (id, from) => {
      const pts = geo.paths[id] ?? [];
      const back = section.lines.find((l) => l.id === id)?.b === from;
      const mid = pathMiddle(pts);
      const i = Math.floor(pts.length / 2);
      const a = pts[Math.max(0, i - 2)] ?? mid;
      const b = pts[Math.min(pts.length - 1, i + 2)] ?? mid;
      const turn = (Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + (back ? 180 : 0);
      return { ...worldToStage(cam, mid, bounds), turn };
    },
  };

  const [names, setNames] = useState('');
  const shown = useMemo(() => new Set(names ? names.split('\n') : []), [names]);
  const painted = useMemo(() => new Set(revealedTiles(section)), [section]);
  const holders = useMemo(
    () => (night ? lanternHolders([...hikers], state.log) : undefined),
    [night, hikers, state.log],
  );
  const headlamps = night && nightLight !== 'lanterns';
  const colors = useMemo(
    () => Object.fromEntries(state.hikers.map((h) => [h.id, hikerColor(h)])),
    [state.hikers],
  );
  const picked = hikers.find((h) => h.id === selectedId);
  const reachable = useMemo(
    () => [...(reach ?? [])].filter(([, r]) => r === 'ok').map(([id]) => id),
    [reach],
  );

  return (
    <>
      <MapGeometryContext.Provider value={geo}>
        <div
          key={style}
          className={styles.bookWorld}
          data-style={style}
          style={{ transform: worldTransform(cam, bounds) }}
        >
          {ready && (
            <LandCanvas
              result={ready}
              section={section}
              geo={geo}
              runSeed={DEMO_SEED}
              sectionIndex={0}
              grade={landGrade(state, false, ready, geo, {}, { shimmer: 0 })}
              reduceMotion={reduceMotion}
              debug={PAINT_ALL}
              onMask={(paintAt) =>
                setNames(
                  paintedPlaces(ready.features.places, paintAt)
                    .map((p) => p.name)
                    .join('\n'),
                )
              }
            />
          )}
          <TrailLines
            section={section}
            bounds={bounds}
            from={picked?.tileId ?? null}
            reachable={reachable}
            colors={colors}
            illustrated={illustrated}
            {...(ready ? { bridges: ready.features.bridges } : {})}
          />
          {ready && <PlaceLabels places={ready.features.places} shown={shown} />}
          {Object.values(section.tiles).map((tile) => {
            const r = reach?.get(tile.id);
            return (
              <MapTile
                key={tile.id}
                tile={tile}
                at={place.center(tile)}
                scale={place.scale(tile.id)}
                look={tileLook(section, tile, picked?.tileId ?? null)}
                {...(picked ? { currentColor: hikerColor(picked) } : {})}
                {...(illustrated ? { illustrated: { revealed: painted.has(tile.id) } } : {})}
                {...(r ? { reach: r } : {})}
                {...(r === 'ok' && onTile ? { onClick: onTile } : {})}
                {...(drop ? { drop: drop(tile.id) } : {})}
              />
            );
          })}
          <LineBadges section={section} />
          {!night && <DayFires hikers={hikers} centerOf={centerOf} />}
          {night && (
            <NightLights
              pools={nightPools(hikers, centerOf, { ...(holders ? { holders } : {}), headlamps })}
              store={store}
              bounds={bounds}
              look={nightLight}
            />
          )}
          <HikerTokens
            section={section}
            hikers={[...hikers]}
            selectedId={selectedId}
            onSelect={(id) => onToken?.(id)}
            {...(canDrag ? { canDrag } : {})}
            night={night}
            {...(holders ? { lanternHolders: holders } : {})}
            headlamps={headlamps}
          />
        </div>
      </MapGeometryContext.Provider>
      {children?.(map)}
    </>
  );
}
