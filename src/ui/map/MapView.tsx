/**
 * The trail map: tiles, lines, cost badges and hiker tokens on a camera you
 * can scroll (wheel or drag) and zoom (ctrl/pinch + wheel, or the buttons).
 * On a touch screen one finger drags it and two fingers pinch it, zooming
 * around their middle (60-phone-controls.md, section 10).
 *
 * A pan, pinch or wheel moves the live camera (a store, 68-hike-lag-and-
 * crashes.md section 2) and the world is moved on the page directly, at most
 * once a frame; the screen's camera (`camera`, React state) is told through
 * `setCamera` only when the gesture ends, or after a wheel's quiet.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { Hiker, HikerId, Section, Tile } from '../../engine';
import { hikerColor } from '../../content/characters';
import { useMapBox, usePhoneStage, useStage } from '../stage/StageContext';
import { pinchStep, type Pt } from '../touch/touch';
import { useDragPointer, useDragState, useDrop, type DropTarget } from '../drag/drag';
import { NO_DROP } from '../drag/itemDrops';
import { HikerTokens } from './HikerTokens';
import { Icon } from '../icons/Icon';
import { MapTile, type TileMark } from './MapTile';
import { TileTips } from './TileTips';
import type { NightLight } from '../app/lookSettings';
import {
  HEX,
  stageToWorld,
  worldToStage,
  worldTransform,
  wheelPan,
  type Bounds,
  type Camera,
} from './mapLayout';
import { tileLook } from './looks';
import { NightLights } from './NightLights';
import { MapWeather, type MapWeatherProps } from './weather/MapWeather';
import { MapWater, type MapWaterProps } from './water/MapWater';
import type { Ride } from './water/WaterRide';
import { nightPools } from './nightPools';
import { DayFires } from './DayFires';
import styles from './MapView.module.css';
import { LineBadges, TrailLines } from './TrailLines';
import { StormLayer, StormReach, type StormView } from './StormLayer';
import { AreaLines, SmogLayer, type AreaMark } from './NightmareLayers';
import { useReducedMotion } from '../app/useReducedMotion';
import { useStableCallback } from '../app/useStableCallback';
import { crumbs } from '../app/crumbs';
import { SignBanner, SignLines, type SignInUse } from './TrailSignLayer';
import type { MapGeometry } from './illustrated/geometry';
import type { Bridge } from './illustrated/land/features';
import { revealedTiles } from './illustrated/land/mask';
import { tableImage } from './illustrated/sheet';
import { placeTable } from './tableLayer';
import { flingCamera, flingVelocity, recentSamples, type FlingSample } from './fling';
import { MapGeometryContext, placer, type Placer } from './illustrated/geometryContext';
import { shopIcons } from '../trail/popupLook';
import { BeatenFlags } from '../cosmetics/BeatenFlags';
import type { Cloth } from '../cosmetics/flagLook';
import { fromScreen, fromScreenDelta } from '../app/fromScreen';
import { BALANCE } from '../../config/balance';
import { MAP_STYLE } from '../../config/mapStyle';
import {
  createCameraStore,
  onCameraFrame,
  panCamera,
  pinchCamera,
  useLiveCamera,
  useSyncCamera,
  zoomCamera,
  type CameraStore,
} from './cameraStore';

interface MapViewProps {
  section: Section;
  hikers: Hiker[];
  /** Pass and play (72, section 3.3): hikers who aren't up, their tokens dimmed. */
  notUp?: ReadonlySet<string>;
  /** Connected tiles for the selected hiker: reason null = can move there. */
  targets: { tileId: string; reason: string | null }[];
  /** What clicking a target does, for screen readers: "Move here" unless a tool is picking. */
  reachLabel?: string;
  /** This section's checkpoint: its number, and whether it's the summit. */
  checkpoint?: { number: number; summit: boolean; wants?: string; loop?: number };
  onTileClick(tileId: string): void;
  /** Simple mode shows the checkpoint's label only on hover. */
  checkpointLabelOnHover?: boolean;
  /** Trial tiles: orange where one was revealed, red for Rocco's tile, blue for one just made easier. */
  marks?: Partial<Record<string, TileMark>>;
  /** A card revealed early: its tile's icon was tapped. */
  onRevealedClick?(tileId: string): void;
  /** A found Wonder: its tile's icon was tapped. */
  onWonderClick?(tileId: string): void;
  /** The trailhead's kiosk was tapped (only when the biome has a Trail Infoboard). */
  onInfoboardClick?(): void;
  /**
   * A shop's icon was tapped (51, section 4): only on `shopTiles`, where one
   * of this turn's active hikers stands. Elsewhere it shows its tooltip.
   */
  onShopClick?(tileId: string): void;
  shopTiles?: readonly string[];
  /** A tile's binoculars mark: opens what Binoculars saw there (42-phase-12e.md, section 5). */
  onGuessClick?(tileId: string): void;
  /** Settings → Testing → Show placed cards: every tile shows its placed card. */
  showPlaced?: boolean;
  /** Goggle Maps: every picked card shows this phase. */
  goggles?: boolean;
  /** Trail Signs a hiker stands on, and the tiles each shows (51, section 6). */
  signs?: readonly SignInUse[];
  /** A challenge or window is up: a sign's banner waits to open until it's gone. */
  signHold?: boolean;
  /** A card waiting for a hiker (Traveller II): its tile, and who it waits for. */
  waiting?: { tileId: string; name: string };
  /** Scouting just happened: tiles swept, and maybe counts to show where. */
  fx?: ScoutFx[];
  /** Extra things in map space, over the tokens (Preview Next Trail's line picks). */
  overlay?: ReactNode;
  selectedId: HikerId | null;
  /** `add`: Shift- or Ctrl-click a token: add to (or take out of) the group. */
  onSelectHiker(id: HikerId, add?: boolean): void;
  /** Multi-select (Nov 14 update): each grouped hiker's turn-order number. */
  order?: Partial<Record<HikerId, number>>;
  /** A click on the map away from any tile or token (clears the group). */
  onEmptyClick?(): void;
  /** The screen's camera (React state): the map follows it when it changes. */
  camera: Camera;
  /** Told where a pan, pinch or wheel left the camera, when it's done. */
  setCamera(cam: Camera): void;
  /**
   * The live camera (68, section 2), shared with what follows the map. Without
   * one (Preview Next Trail), the map keeps its own.
   */
  store?: CameraStore;
  bounds: Bounds;
  /**
   * Dragging hikers to move them (Nov 14 update): who can be picked up, which
   * tiles take them, what dropping does, and the cost to show on the tile
   * under the pointer.
   */
  hikerDrag?: {
    canDrag(hiker: Hiker): boolean;
    accepts(hikerId: HikerId, tileId: string): boolean;
    onDrop(hikerId: HikerId, tileId: string): void;
    costOn?(hikerId: HikerId, tileId: string): string;
  };
  /**
   * Dragging pack things onto the map (Nov 14 update): a tile (a map tool's
   * target, or a shelter's own tile), or anywhere (a tool with no tile).
   */
  itemDrag?: { tile: DropTarget; map: DropTarget };
  /** The route view (Phase 10.5): only walked paths stay bright. */
  routes?: boolean;
  /** Where tiles and paths are drawn: Classic's grid, or the Illustrated map's (Phase 10.5). */
  geo?: MapGeometry;
  /** The map style being drawn (Phase 10.5): Illustrated has paper beyond its land. */
  mapStyle?: 'classic' | 'illustrated';
  /** Under everything in map space: the Illustrated map's land. */
  underlay?: ReactNode;
  /** The illustrated map's wood table behind the sheet (Phase 10.6). */
  table?: boolean;
  /** It's snowing: people's footsteps crunch. */
  snowing?: boolean;
  /** Night: darkness, with a lantern on each token and the campfire (36-phase-12b.md, section 4). */
  night?: boolean;
  /**
   * Night (39-phase-12c.md, #17): who holds each tile's lantern, and the
   * Night light setting (Lanterns, Headlamps, Red headlamps).
   */
  lanterns?: ReadonlyMap<string, string>;
  nightLight?: NightLight;
  /** Each glowing tile's cost while a hiker picks where to walk (the wheel's Move). */
  costs?: Readonly<Record<string, string>>;
  /** The Illustrated map's bridges, where paths cross water. */
  bridges?: readonly Bridge[];
  /** Over the tiles, under the tokens: the Illustrated map's place names. */
  labels?: ReactNode;
  /** Weather on the map (41-phase-12d.md, section 6), in either map style. */
  weather?: Omit<MapWeatherProps, 'store' | 'bounds' | 'night'>;
  /** Water that moves (43-phase-12f.md, section 7): the Illustrated map's lakes and ocean. */
  water?: Omit<MapWaterProps, 'store' | 'bounds'>;
  /** Lake Country: a tile on the water, its hikers' ride and the lake's color. */
  rideOf?(tileId: string): { kind: Ride; water: string } | undefined;
  /** The Storm in this section (54, section 6.4): the rows it covers and tomorrow's line. */
  storm?: StormView & { key: number };
  /**
   * Something covers the map (75-phone-memory-for-real.md, section 5): the
   * night lights hold still. Its water and weather take their own `paused`.
   */
  paused?: boolean;
  /**
   * A screen covers all of the map (the station, a minigame): the viewport is
   * `visibility: hidden`, keeping its sizes and camera, so nothing in it paints.
   */
  hidden?: boolean;
  /**
   * Flags on beaten challenges (55, section 18.2): the tiles, the pass's
   * flag, and whether a window is up (a new flag waits to drop). `key` is
   * the section: a new map starts with its own.
   */
  flags?: {
    key: number;
    tiles: readonly string[];
    cloth: Cloth;
    /** A moving flag (56, section 20): its cloth at `t` seconds. */
    at?: ((t: number) => Cloth) | undefined;
    hold: boolean;
  };
  /**
   * Black Diamond's areas (56-custom-black-diamond-and-shop.md, section
   * 11.3): a dashed line and sign at each new area, and the trailhead's sign.
   */
  areas?: readonly AreaMark[];
  /**
   * Smog (56, section 14): the covered tiles (only their outline shows), the
   * clear ones (the haze thins around them), whether it's smog now (the haze
   * rolls in or lifts), and the cooler grey outside burned land.
   */
  smog?: { covered: ReadonlySet<string>; clear: readonly string[]; on: boolean; cool?: boolean };
}

/** A scouting tool at work, for a few seconds: tiles to sweep, and counts to fade away. */
export interface ScoutFx {
  key: number;
  sweep: string[];
  counts?: { challenge: number; opportunity: number; trial: number; at: string[] };
  /** Lines a trait just changed: a sparkle at their middle (Trooper II; 55, section 29). */
  lines?: string[];
  /** Hikers a trait just gave something to: a heart over their token (Live Laugh Love). */
  hearts?: string[];
}

const COUNT_COLOR = { challenge: '#E5624A', opportunity: '#7FC29B', trial: '#CDA6EE' } as const;
/** The counts float this far above the tiles they're about, clear of the hiker tokens. */
const COUNT_LIFT = 84;

const DRAG_THRESHOLD = 5;

/**
 * The wood table (Phase 10.6): an image made once at stage size, repeated,
 * moving and scaling with the camera like the sheet on it.
 */
function tableAt(
  camera: Camera,
  b: Bounds,
  shift: StagePoint = NO_SHIFT,
): { backgroundSize: string; backgroundPosition: string } {
  const origin = worldToStage(camera, { x: 0, y: 0 }, b);
  const w = 800 * 2 * camera.zoom;
  const h = 500 * 2 * camera.zoom;
  return {
    backgroundSize: `${w}px ${h}px`,
    backgroundPosition: `${origin.x - shift.x}px ${origin.y - shift.y}px`,
  };
}

function tableStyle(camera: Camera, b: Bounds, shift?: StagePoint): CSSProperties {
  return { backgroundImage: `url(${tableImage()})`, ...tableAt(camera, b, shift) };
}

/**
 * The table on the phone stage: its own layer, moved by transform (`tableLayer.ts`). React draws
 * only its picture; its size, place and pattern are written here, before every paint.
 */
function placePhoneTable(
  el: HTMLElement,
  cam: Camera,
  b: Bounds,
  shift: StagePoint,
  box: MapBox,
): void {
  const origin = worldToStage(cam, { x: 0, y: 0 }, b);
  placeTable(el, { x: origin.x - shift.x, y: origin.y - shift.y }, cam.zoom, {
    width: box.right - box.left,
    height: box.bottom - box.top,
  });
}

/** Writes the camera straight to the page: the world's transform, and the table under it. */
function showCamera(
  world: HTMLElement | null,
  viewport: HTMLElement | null,
  cam: Camera,
  b: Bounds,
  table: boolean,
  shift?: StagePoint,
  tableEl?: HTMLElement | null,
  box?: MapBox,
): void {
  if (world) world.style.transform = worldTransform(cam, b);
  if (tableEl && box) placePhoneTable(tableEl, cam, b, shift ?? NO_SHIFT, box);
  else if (viewport && table) Object.assign(viewport.style, tableAt(cam, b, shift));
}

const NO_SIGNS: readonly SignInUse[] = [];

/** A stage point: where the map's box starts (the stage's top left, but on the phone stage). */
type StagePoint = { x: number; y: number };
const NO_SHIFT: StagePoint = { x: 0, y: 0 };
/** The map's box on the stage (`useMapBox`). */
type MapBox = { left: number; top: number; right: number; bottom: number };

export function MapView({
  section,
  hikers,
  notUp,
  targets,
  reachLabel,
  checkpoint,
  onTileClick,
  checkpointLabelOnHover,
  marks,
  onRevealedClick,
  waiting,
  onWonderClick,
  onInfoboardClick,
  onShopClick,
  shopTiles,
  onGuessClick,
  showPlaced,
  goggles,
  signs = NO_SIGNS,
  signHold = false,
  fx = [],
  overlay,
  selectedId,
  onSelectHiker,
  camera,
  setCamera,
  store: sharedStore,
  bounds,
  hikerDrag,
  itemDrag,
  order,
  onEmptyClick,
  routes = false,
  geo,
  mapStyle = 'classic',
  underlay,
  table = false,
  snowing = false,
  night = false,
  lanterns,
  nightLight = 'lanterns',
  costs,
  bridges,
  labels,
  weather,
  water,
  rideOf,
  storm,
  paused = false,
  hidden = false,
  flags,
  areas,
  smog,
}: MapViewProps) {
  const reduced = useReducedMotion();
  const fit = useStage();
  // On the phone stage the map bleeds to the whole window (70-phone-hike.md, section 2): the
  // viewport covers the map's box, and the world moves back by its top left so world points
  // still land on the same stage points.
  const phoneStage = usePhoneStage();
  const box = useMapBox();
  const shift = useMemo(
    () => (phoneStage ? { x: box.left, y: box.top } : NO_SHIFT),
    [phoneStage, box],
  );
  const hearts = new Set(fx.flatMap((f) => f.hearts ?? []));
  const drag = useDragState();
  const dragged = drag?.payload.kind === 'hiker' ? drag.payload.hikerId : null;
  const tileDrop = useDrop('tile', {
    accepts: (p, arg) =>
      p.kind === 'hiker'
        ? !!hikerDrag && !!arg && hikerDrag.accepts(p.hikerId, arg)
        : !!itemDrag && itemDrag.tile.accepts(p, arg),
    onDrop: (p, arg, at) => {
      if (p.kind === 'hiker') {
        if (hikerDrag && arg) hikerDrag.onDrop(p.hikerId, arg);
      } else itemDrag?.tile.onDrop(p, arg, at);
    },
  });
  const mapDrop = useDrop('map', itemDrag?.map ?? NO_DROP);
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  // The table's own layer, on the phone stage only (70-phone-hike.md, section 11).
  const tableRef = useRef<HTMLDivElement>(null);
  const tableLayerOn = phoneStage && table;
  const draggedRef = useRef(false);
  // The fingers (or the mouse) on the map now, by pointer: two pinch it.
  const fingers = useRef(new Map<number, Pt>());
  const stopFingers = useRef<((commit?: boolean) => void) | null>(null);
  // A quick touch pan coasting on after the finger lifts (74, section 5.2).
  const stopFling = useRef<(() => void) | null>(null);
  // A click on the map folds the Trail Signs' banners; hovering a sign brings its banner back.
  const [signFold, setSignFold] = useState(0);
  const [signHover, setSignHover] = useState<string | null>(null);

  // ── The live camera (68, section 2) ──
  const [ownStore] = useState(() => createCameraStore(camera));
  const store = sharedStore ?? ownStore;
  // Latest values for the native listeners and the frame callback below.
  const live = useRef({ fit, bounds, table, shift, box });
  useLayoutEffect(() => {
    live.current = { fit, bounds, table, shift, box };
  });
  // The screen's camera changed (CENTRE, a new section, the end of a gesture): the store takes it,
  // before it's written to the page below.
  useSyncCamera(store, camera);
  // After every render, the page shows the live camera, so a render mid-pan never jumps back…
  useLayoutEffect(() => {
    showCamera(
      worldRef.current,
      viewportRef.current,
      store.get(),
      bounds,
      table,
      shift,
      tableRef.current,
      box,
    );
  });
  // …and on each frame a gesture moves it, without a render.
  useLayoutEffect(
    () =>
      onCameraFrame(store, (cam) => {
        const { bounds: b, table: t, shift: sh, box: bx } = live.current;
        showCamera(worldRef.current, viewportRef.current, cam, b, t, sh, tableRef.current, bx);
      }),
    [store],
  );
  // The gesture is over: the screen's camera takes the live one (if it moved).
  const commit = useStableCallback(() => {
    const cam = store.commit();
    if (cam) setCamera(cam);
  });
  const wheelQuiet = useRef(0);
  useEffect(
    () => () => {
      stopFingers.current?.(false);
      stopFling.current?.();
      window.clearTimeout(wheelQuiet.current);
    },
    [],
  );
  // Crash breadcrumbs (74, section 5.3): the hike's map tells them its zoom, camera and pan.
  useEffect(() => {
    if (!sharedStore) return;
    crumbs.camera(() => {
      const c = sharedStore.get();
      return { zoom: c.zoom, x: c.x, y: c.y, panning: sharedStore.moving(performance.now(), 0) };
    });
    // A pan starting is written at once, so a crash in its first second says so.
    const stop = sharedStore.onGesture((on) => {
      if (on) crumbs.note();
    });
    return () => {
      stop();
      crumbs.camera(null);
    };
  }, [sharedStore]);
  // The gesture's over (its fling too): the store hears, then the screen takes the camera.
  const endGesture = useStableCallback(() => {
    store.gesture(false);
    commit();
  });
  // The world is its own layer only while a gesture moves it, and [500] ms after
  // (74-stamps-daily-and-pass-and-play.md, section 5.2).
  useEffect(() => {
    let off = 0;
    const world = () => worldRef.current;
    const stop = store.onGesture((on) => {
      window.clearTimeout(off);
      if (on) {
        const w = world();
        if (w) w.style.willChange = 'transform';
      } else
        off = window.setTimeout(() => {
          const w = world();
          if (w) w.style.willChange = '';
        }, BALANCE.phone.hike.gestureEndMs);
    });
    return () => {
      stop();
      window.clearTimeout(off);
    };
  }, [store]);

  // Wheel scrolls (Shift + wheel sideways); ctrl + wheel (and trackpad pinch) zooms around the pointer.
  // Attached natively (not passive) so preventDefault stops the browser from zooming
  // the page, or taking a sideways touchpad swipe as Back (53-dec-7, section 1.8).
  // A stream of them moves the live camera, and the screen hears of it after a quiet moment.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { fit: f, bounds: b } = live.current;
      if (e.ctrlKey || e.metaKey) {
        const unit = e.deltaMode === 1 ? 32 : 1;
        const p = fromScreen(e.clientX, e.clientY);
        const anchor = { x: (p.x - f.left) / f.scale, y: (p.y - f.top) / f.scale };
        zoomCamera(store, Math.exp(-e.deltaY * unit * 0.01), anchor, b);
      } else {
        const pan = wheelPan(e);
        const { x: dx, y: dy } = fromScreenDelta(pan.dx, pan.dy);
        panCamera(store, dx / f.scale, dy / f.scale, b);
      }
      store.gesture(true);
      window.clearTimeout(wheelQuiet.current);
      wheelQuiet.current = window.setTimeout(endGesture, MAP_STYLE.camera.commitMs);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [store, endGesture]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (signs.length) setSignFold((n) => n + 1);
    const on = fingers.current;
    // The first finger (or the mouse) starts afresh, whatever a lost pointerup left behind.
    if (e.isPrimary || !on.size) {
      stopFingers.current?.(false);
      // A fling still coasting stops where it is.
      stopFling.current?.();
      stopFling.current = null;
      // That, the wheel or a zoom button still settling: the screen takes the live camera now,
      // so whatever this press opens (the wheel, a pop-up) is placed from where the map is.
      window.clearTimeout(wheelQuiet.current);
      store.gesture(false);
      commit();
      on.clear();
      draggedRef.current = false;
    }
    on.set(e.pointerId, fromScreen(e.clientX, e.clientY));
    // A second finger: a pinch is never a tap on what's under it, and never flings.
    if (on.size > 1) {
      draggedRef.current = true;
      return;
    }
    const start = fromScreen(e.clientX, e.clientY);
    // Only a touch pan with one finger coasts (a mouse drag stops where it's let go).
    const touch = e.pointerType === 'touch';
    let pinched = false;
    let samples: FlingSample[] = [];
    // Moves only the live camera: the screen hears of it when the last finger lifts.
    const move = (ev: PointerEvent) => {
      const last = on.get(ev.pointerId);
      if (!last) return;
      const now = fromScreen(ev.clientX, ev.clientY);
      const { fit: f, bounds: b } = live.current;
      const [one, two] = [...on.entries()];
      if (one && two) {
        pinched = true;
        store.gesture(true);
        // Two fingers: zoom by how far apart they are, around their middle, and pan with it.
        const before = [one[1], two[1]] as const;
        on.set(ev.pointerId, now);
        const after = [on.get(one[0])!, on.get(two[0])!] as const;
        const step = pinchStep(before, after);
        const at = { x: (step.at.x - f.left) / f.scale, y: (step.at.y - f.top) / f.scale };
        pinchCamera(
          store,
          { factor: step.factor, at, dx: step.dx / f.scale, dy: step.dy / f.scale },
          b,
        );
        return;
      }
      const dist = Math.hypot(now.x - start.x, now.y - start.y);
      if (!draggedRef.current && dist < DRAG_THRESHOLD) return;
      draggedRef.current = true;
      store.gesture(true);
      on.set(ev.pointerId, now);
      panCamera(store, (now.x - last.x) / f.scale, (now.y - last.y) / f.scale, b);
      if (touch)
        samples = [...recentSamples(samples, performance.now()), { t: performance.now(), ...now }];
    };
    const up = (ev: PointerEvent) => {
      on.delete(ev.pointerId);
      if (!on.size) stop(true, ev.type === 'pointerup');
    };
    const stop = (andCommit = true, lifted = false) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      stopFingers.current = null;
      if (!andCommit) return;
      // A quick one-finger touch pan coasts on; the screen hears of the camera when it stops.
      const v = touch && lifted && !pinched ? flingVelocity(samples, performance.now()) : null;
      if (v) {
        const { fit: f, bounds: b } = live.current;
        stopFling.current = flingCamera(store, v, f.scale, b, () => {
          stopFling.current = null;
          endGesture();
        });
        return;
      }
      endGesture();
    };
    stopFingers.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const place = placer(section, geo);
  const illustrated = mapStyle === 'illustrated';
  // Made once per section and party, so the lines and tiles (memoised) see the same props.
  const painted = useMemo(
    () => (illustrated ? new Set(revealedTiles(section)) : undefined),
    [illustrated, section],
  );
  const reachable = useMemo(
    () => targets.filter((t) => t.reason === null).map((t) => t.tileId),
    [targets],
  );
  const colors = useMemo(
    () => Object.fromEntries(hikers.map((h) => [h.id, hikerColor(h)])),
    [hikers],
  );
  const shopsOn = useMemo(
    () => new Map(Object.values(section.tiles).map((t) => [t.id, shopIcons(section, t)])),
    [section],
  );
  // The tiles' handlers keep one identity and get the tile's id.
  const tileClick = useStableCallback((tileId: string) => onTileClick(tileId));
  const revealedClick = useStableCallback((tileId: string) => onRevealedClick?.(tileId));
  const wonderClick = useStableCallback((tileId: string) => onWonderClick?.(tileId));
  const shopClick = useStableCallback((tileId: string) => onShopClick?.(tileId));
  const guessClick = useStableCallback((tileId: string) => onGuessClick?.(tileId));
  const infoboardClick = useStableCallback(() => onInfoboardClick?.());
  const signHoverOn = useStableCallback((on: boolean, tileId: string) =>
    setSignHover(on ? tileId : null),
  );
  const selected = hikers.find((h) => h.id === selectedId);
  const currentTileId = selected?.tileId ?? null;
  const tiles = Object.values(section.tiles);
  const checkpointInfo = {
    number: checkpoint?.number ?? 1,
    summit: checkpoint?.summit ?? false,
    ...(checkpoint?.wants ? { wants: checkpoint.wants } : {}),
    ...(checkpoint?.loop ? { loop: checkpoint.loop } : {}),
    checkedIn: hikers.filter((h) => h.status === 'checkedIn').length,
    total: hikers.filter((h) => h.status !== 'abandoned').length,
  };
  const signTurn = new Map<string, number>();
  for (const s of signs) {
    s.targets.forEach((id, i) => {
      if (!signTurn.has(id)) signTurn.set(id, i);
    });
  }
  const signInUse = new Set(signs.map((s) => s.signId));
  const reachOf = (tileId: string) => {
    const target = targets.find((t) => t.tileId === tileId);
    return target ? (target.reason === null ? 'ok' : 'blocked') : undefined;
  };
  // The storm covers every tile on its row or below (54, section 6.2).
  const covered = (t: { row: number } | undefined) => !!storm && !!t && t.row <= storm.row;
  const stormy = storm
    ? new Set(hikers.filter((h) => covered(section.tiles[h.tileId])).map((h) => h.id))
    : undefined;

  return (
    <div
      ref={viewportRef}
      className={styles.viewport}
      data-tut="map"
      // Tiles and tokens make no click or hover sound (picking a hiker has its own).
      data-sound="none"
      data-dragging={dragged ? 'hiker' : undefined}
      data-routes={routes || undefined}
      data-style={mapStyle}
      data-table-layer={tableLayerOn || undefined}
      style={{
        ...(phoneStage
          ? {
              left: box.left,
              top: box.top,
              width: box.right - box.left,
              height: box.bottom - box.top,
            }
          : table
            ? tableStyle(camera, bounds)
            : {}),
        ...(hidden ? { visibility: 'hidden' as const } : {}),
      }}
      data-covered={hidden || undefined}
      {...(itemDrag ? { ...mapDrop.props(), 'data-drop-exact': '' } : {})}
      onPointerDown={onPointerDown}
      // A new touch clears the last pan's flag before a token (which keeps its press to itself,
      // as a drag source) gets it: otherwise the first tap on a hiker after a pan did nothing.
      // A mouse keeps today's path: its pan always ends in a click that clears the flag.
      onPointerDownCapture={(e) => {
        if (e.isPrimary && e.pointerType !== 'mouse') draggedRef.current = false;
      }}
      onClickCapture={(e) => {
        // A drag shouldn't also count as a click on whatever it ended over.
        if (draggedRef.current) {
          e.stopPropagation();
          draggedRef.current = false;
        }
      }}
      onClick={(e) => {
        // Empty map: the viewport itself, or the world layer behind the tiles.
        if (e.target === e.currentTarget || e.target === worldRef.current) {
          onEmptyClick?.();
        }
      }}
      aria-label="Trail map"
    >
      <MapGeometryContext.Provider value={geo}>
        {tableLayerOn && (
          <>
            <div
              ref={tableRef}
              className={styles.table}
              style={{ backgroundImage: `url(${tableImage()})` }}
              aria-hidden
            />
            <div className={styles.tableShade} aria-hidden />
          </>
        )}
        <div
          ref={worldRef}
          className={styles.world}
          style={
            phoneStage
              ? { transform: worldTransform(camera, bounds), left: -shift.x, top: -shift.y }
              : { transform: worldTransform(camera, bounds) }
          }
        >
          {underlay}
          {water && <MapWater {...water} store={store} bounds={bounds} />}
          <TrailLines
            section={section}
            bounds={bounds}
            from={currentTileId}
            reachable={reachable}
            colors={colors}
            routes={routes}
            illustrated={illustrated}
            {...(bridges ? { bridges } : {})}
          />
          {weather && <MapWeather {...weather} night={night} store={store} bounds={bounds} />}
          {areas?.length ? (
            <AreaLines
              section={section}
              bounds={bounds}
              marks={areas}
              part="lines"
              onSheet={illustrated}
            />
          ) : null}
          <SignLines signs={signs} section={section} place={place} />
          {tiles.map((t) => (
            <MapTile
              key={t.id}
              tile={t}
              at={place.center(t)}
              scale={place.scale(t.id)}
              look={tileLook(section, t, currentTileId)}
              currentColor={selected ? hikerColor(selected) : undefined}
              reach={reachOf(t.id)}
              stormy={covered(t)}
              // A Trail Sign's tiles show while a hiker stands on it, smog or not.
              smog={!!smog?.covered.has(t.id) && !signTurn.has(t.id)}
              reachLabel={reachLabel}
              checkpoint={checkpointInfo}
              mark={marks?.[t.id]}
              onRevealed={onRevealedClick ? revealedClick : undefined}
              onWonder={onWonderClick ? wonderClick : undefined}
              shops={shopsOn.get(t.id)}
              {...(onShopClick && t.shop && shopTiles?.includes(t.id) ? { onShop: shopClick } : {})}
              {...(onGuessClick ? { onGuess: guessClick } : {})}
              {...(t.kind === 'trailhead' && onInfoboardClick
                ? { onInfoboard: infoboardClick }
                : {})}
              {...(showPlaced ? { showPlaced } : {})}
              {...(goggles ? { goggles } : {})}
              {...(signTurn.has(t.id) ? { signShown: signTurn.get(t.id) } : {})}
              {...(signInUse.has(t.id) ? { onSignHover: signHoverOn } : {})}
              {...(waiting?.tileId === t.id ? { waiting: waiting.name } : {})}
              checkpointLabelOnHover={checkpointLabelOnHover}
              onClick={reachOf(t.id) ? tileClick : undefined}
              {...(hikerDrag || itemDrag ? { drop: tileDrop.props(t.id) } : {})}
              {...(painted
                ? {
                    illustrated: {
                      revealed: painted.has(t.id),
                      ...(rideOf?.(t.id) ? { water: rideOf(t.id)?.water } : {}),
                    },
                  }
                : {})}
            />
          ))}
          <LineBadges section={section} />
          {labels}
          {flags && (
            <BeatenFlags
              key={flags.key}
              tiles={flags.tiles}
              cloth={flags.cloth}
              at={flags.at}
              hold={flags.hold}
              centerOf={(id) => {
                const t = section.tiles[id];
                return t ? place.center(t) : undefined;
              }}
              scaleOf={(id) => place.scale(id)}
            />
          )}
          {smog && (
            <SmogLayer
              bounds={bounds}
              clear={smog.clear.flatMap((id) => {
                const t = section.tiles[id];
                return t ? [place.center(t)] : [];
              })}
              on={smog.on}
              reduced={reduced}
              {...(smog.cool ? { cool: true } : {})}
            />
          )}
          {storm && (
            <StormLayer
              key={storm.key}
              section={section}
              bounds={bounds}
              row={storm.row}
              tomorrow={storm.tomorrow}
              reduced={reduced}
            />
          )}
          {storm && (
            <StormReach
              tiles={tiles.filter((t) => covered(t) && reachOf(t.id) === 'ok')}
              center={place.center}
            />
          )}
          {areas?.length ? (
            <AreaLines
              section={section}
              bounds={bounds}
              marks={areas}
              part="signs"
              onSheet={illustrated}
            />
          ) : null}
          {!night && (
            <DayFires
              hikers={hikers}
              centerOf={(id) => {
                const t = section.tiles[id];
                return t ? place.center(t) : undefined;
              }}
            />
          )}
          {night && (
            <NightLights
              pools={nightPools(
                hikers,
                (id) => {
                  const t = section.tiles[id];
                  return t ? place.center(t) : undefined;
                },
                {
                  ...(lanterns ? { holders: lanterns } : {}),
                  headlamps: nightLight !== 'lanterns',
                },
              )}
              store={store}
              bounds={bounds}
              look={nightLight}
              paused={paused}
            />
          )}
          <HikerTokens
            section={section}
            hikers={hikers}
            selectedId={selectedId}
            onSelect={onSelectHiker}
            {...(hikerDrag ? { canDrag: hikerDrag.canDrag } : {})}
            {...(order ? { order } : {})}
            snowing={snowing}
            night={night}
            {...(lanterns ? { lanternHolders: lanterns } : {})}
            headlamps={nightLight !== 'lanterns'}
            {...(rideOf ? { rideOf } : {})}
            {...(stormy ? { stormy } : {})}
            {...(hearts.size ? { hearts } : {})}
            {...(notUp?.size ? { notUp } : {})}
          />
          {signs.map((s) => (
            <SignBanner
              key={s.signId}
              sign={s}
              section={section}
              place={place}
              foldKey={signFold}
              hold={signHold}
              hovered={signHover === s.signId}
              onHover={(on) => setSignHover(on ? s.signId : null)}
            />
          ))}
          {overlay}
          {dragged && (
            <DragArrow
              from={tileOf(section, hikers.find((h) => h.id === dragged)?.tileId)}
              place={place}
              store={store}
              bounds={bounds}
            />
          )}
          {dragged && hikerDrag?.costOn && drag?.hover?.id === 'tile' && drag.hover.arg && (
            <CostChip
              at={tileOf(section, drag.hover.arg)}
              place={place}
              text={hikerDrag.costOn(dragged, drag.hover.arg)}
            />
          )}
          {costs &&
            Object.entries(costs).map(([tileId, text]) => (
              <CostChip key={tileId} at={tileOf(section, tileId)} place={place} text={text} />
            ))}
          {/* Over the tokens, so the numbers are never hidden behind a hiker. */}
          {fx.map((f) => (
            <ScoutLayer key={f.key} fx={f} section={section} place={place} />
          ))}
        </div>
      </MapGeometryContext.Provider>
      <TileTips root={viewportRef} />
    </div>
  );
}

/** The sweep on each scanned tile, and the counts floating over where they were taken. */
function ScoutLayer({ fx, section, place }: { fx: ScoutFx; section: Section; place: Placer }) {
  const centers = (ids: readonly string[]) =>
    ids.flatMap((id) => {
      const t = section.tiles[id];
      return t ? [place.center(t)] : [];
    });
  const at = fx.counts ? centers(fx.counts.at) : [];
  const mid = at.length
    ? {
        x: at.reduce((n, p) => n + p.x, 0) / at.length,
        y: at.reduce((n, p) => n + p.y, 0) / at.length,
      }
    : null;
  // A changed line's middle, along its path.
  const middles = (fx.lines ?? []).flatMap((id) => {
    const line = section.lines.find((l) => l.id === id);
    const a = tileOf(section, line?.a);
    const b = tileOf(section, line?.b);
    if (!line || !a || !b) return [];
    const path = place.path(line.id, a, b);
    const p = path[Math.floor((path.length - 1) / 2)];
    const q = path[Math.ceil((path.length - 1) / 2)];
    return p && q ? [{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }] : [];
  });
  return (
    <>
      {centers(fx.sweep).map((p, i) => (
        <div key={i} className={styles.sweep} style={{ left: p.x, top: p.y }} />
      ))}
      {middles.map((p, i) => (
        <div
          key={`line-${i}`}
          className={styles.lineSparkle}
          style={{ left: p.x, top: p.y }}
          aria-hidden="true"
        >
          <Icon name="sparkles" size={28} color="#E9B44C" strokeWidth={2.5} />
        </div>
      ))}
      {fx.counts && mid && (
        <div
          className={styles.counts}
          style={{ left: mid.x, top: mid.y - COUNT_LIFT }}
          role="status"
          aria-label={`${fx.counts.challenge} challenges, ${fx.counts.opportunity} opportunities, ${fx.counts.trial} Trials`}
        >
          {(['challenge', 'opportunity', 'trial'] as const).map((k) => (
            <span key={k} className={styles.count} style={{ color: COUNT_COLOR[k] }}>
              {fx.counts?.[k]}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

const tileOf = (section: Section, id: string | undefined) => (id ? section.tiles[id] : undefined);

/** While a hiker is dragged: an arrow from their tile to the pointer, in map space. */
function DragArrow({
  from,
  place,
  store,
  bounds,
}: {
  from: Tile | undefined;
  place: Placer;
  store: CameraStore;
  bounds: Bounds;
}) {
  const fit = useStage();
  const at = useDragPointer();
  const camera = useLiveCamera(store);
  if (!from || !at) return null;
  const a = place.center(from);
  const b = stageToWorld(
    camera,
    {
      x: (at.x - fit.left) / fit.scale,
      y: (at.y - fit.top) / fit.scale,
    },
    bounds,
  );
  // Stop short of the pointer, so the head sits just under the ghost.
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 30) return null;
  const k = (len - 24) / len;
  const end = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  return (
    <svg className={styles.dragArrow} width="1" height="1" aria-hidden="true">
      <defs>
        <marker
          id="drag-head"
          viewBox="0 0 10 10"
          refX="6"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="#F2B950" />
        </marker>
      </defs>
      <line x1={a.x} y1={a.y} x2={end.x} y2={end.y} markerEnd="url(#drag-head)" />
    </svg>
  );
}

/** The move's cost, on the tile under a dragged hiker. */
function CostChip({ at, place, text }: { at: Tile | undefined; place: Placer; text: string }) {
  if (!at) return null;
  const c = place.center(at);
  return (
    <div className={styles.costChip} style={{ left: c.x, top: c.y + HEX.h / 2 - 10 }} role="status">
      {text}
    </div>
  );
}
