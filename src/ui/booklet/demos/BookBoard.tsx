/**
 * The booklet's map (81-booklet-second-edition.md, section 6): the booklet's
 * own little trail, drawn the way the hike draws its map, in a fixed frame.
 *
 * - The land is the real Illustrated land, with the map's own tiles, paths,
 *   cost badges and tokens over it, and its night. While the land is being
 *   drawn, if it can't be, or when Map style is Classic, it's the Classic map.
 * - The camera is the demo's: a zoom, and the tile it looks at. Nothing pans.
 * - While a token is dragged, the hike's own arrow and cost follow it
 *   (83-movement-crossroads-and-logjam.md, section 1.1).
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameState, Hiker, HikerId, TileId } from '../../../engine';
import { hikerColor } from '../../../content/characters';
import { boxOf } from '../../app/fromScreen';
import { useNightLight } from '../../app/lookSettings';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDragState, type DropProps } from '../../drag/drag';
import { createCameraStore } from '../../map/cameraStore';
import { DayFires } from '../../map/DayFires';
import { CostChip, DragArrow } from '../../map/DragParts';
import { HikerTokens } from '../../map/HikerTokens';
import { MapGeometryContext, placer, type Placer } from '../../map/illustrated/geometryContext';
import { landGrade } from '../../map/illustrated/grade';
import { PlaceLabels } from '../../map/illustrated/IllustratedOverlay';
import { LandCanvas } from '../../map/illustrated/LandCanvas';
import { paintedPlaces, revealedTiles } from '../../map/illustrated/land/mask';
import {
  mapBounds,
  stageToWorld,
  worldToStage,
  worldTransform,
  type Bounds,
  type Camera,
  type Point,
} from '../../map/mapLayout';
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
  /** What the dragged hiker's step onto a tile costs, for the chip under them. */
  dragCost?(hikerId: HikerId, tileId: TileId): string;
  /** A cost chip on each of these tiles, as in a hike after Move is pressed. */
  costs?: Readonly<Record<TileId, string>>;
  /** A tap on the map itself, beside every tile and token. */
  onEmpty?(): void;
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

/** What's on the board, at its size (`BookBoard` measures its room first). */
export function Trail({
  state,
  hikers,
  selectedId,
  view,
  reach,
  onTile,
  drop,
  onToken,
  canDrag,
  dragCost,
  costs,
  onEmpty,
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

  const ground = useRef<HTMLDivElement>(null);

  return (
    <>
      <div ref={ground} className={styles.bookGround} onClick={onEmpty} />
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
          <BoardDrag
            section={section}
            hikers={hikers}
            place={place}
            toWorld={(at) => pointerToWorld(at, boxOf(ground.current), size, cam, bounds)}
            {...(dragCost ? { cost: dragCost } : {})}
          />
          {costs &&
            Object.entries(costs).map(([tileId, text]) => (
              <CostChip key={tileId} at={section.tiles[tileId]} place={place} text={text} />
            ))}
        </div>
      </MapGeometryContext.Provider>
      {children?.(map)}
    </>
  );
}

/**
 * The drag's pointer on the board's map. The booklet's page is scaled on its
 * own, so it goes through the board's box on the screen, not the stage's fit.
 */
function pointerToWorld(
  at: Point,
  box: { left: number; top: number; width: number } | null,
  size: BoardSize,
  cam: Camera,
  bounds: Bounds,
): Point | null {
  if (!box?.width) return null;
  const k = size.w / box.width;
  return stageToWorld(cam, { x: (at.x - box.left) * k, y: (at.y - box.top) * k }, bounds);
}

/** While a token is dragged: the hike's arrow from its tile, and the step's cost on the tile under it. */
function BoardDrag({
  section,
  hikers,
  place,
  toWorld,
  cost,
}: {
  section: GameState['section'];
  hikers: readonly Hiker[];
  place: Placer;
  toWorld(pointer: Point): Point | null;
  cost?(hikerId: HikerId, tileId: TileId): string;
}) {
  const drag = useDragState();
  if (drag?.payload.kind !== 'hiker') return null;
  const { hikerId } = drag.payload;
  const from = hikers.find((h) => h.id === hikerId)?.tileId;
  const over = drag.hover?.arg;
  return (
    <>
      <DragArrow from={from ? section.tiles[from] : undefined} place={place} toWorld={toWorld} />
      {cost && over && section.tiles[over] && (
        <CostChip at={section.tiles[over]} place={place} text={cost(hikerId, over)} />
      )}
    </>
  );
}
