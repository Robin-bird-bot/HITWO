/**
 * The menu's trail map (46-menu-and-trail-passes.md, sections 4.1–4.5 and
 * 4.9): a real map still climbing slowly up the trail, three hikers hopping
 * tile to tile to keep up, and every 20–30 s a fade to the next biome with
 * other hikers. The math is `menuPlan.ts`; this draws it, one transform per
 * still and one per token, written straight to the elements each frame.
 *
 * The map's clock adds up the frames' time, so it pauses while the tab is
 * hidden and picks up where it was. Nothing here takes the pointer.
 *
 * On a window wider than the stage's shape it fills the window, edge to edge
 * (63-phone-patch.md, section 7): `MenuScreen` draws it behind the stage
 * (`StageBleed`), and each scene sits through `mapView`, its hikers on it.
 * It fades in as it opens, with the loading mark if its first still isn't
 * there yet (section 8).
 *
 * Lighter (71-phone-select-and-audit.md, section 6.3): its tokens are found
 * once per scene, not every frame; it draws at [30] frames a second under
 * Lighter; and it stops while a screen covers the menu (`paused`).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PARTY_COLORS } from '../../content/partyColors';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { lighter } from '../app/device';
import { FadeIn } from '../loading/FadeIn';
import { useWindowBox } from '../stage/StageContext';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { clock } from '../who/clock';
import { portraitSrc } from '../who/passWords';
import { keepPictures, loadAllMetas, loadPicture, MENU_STILLS, pictureReady } from './menuMaps';
import {
  camY,
  dealHikers,
  faceScale,
  hikerAt,
  mapView,
  planHops,
  prepScene,
  sceneAt,
  seededRandom,
  stillOnStage,
  type Hop,
  type MapMeta,
  type Scene,
} from './menuPlan';
import styles from './MenuMap.module.css';

/** The tag's scene: which biome and which hikers. */
export interface MapTag {
  biome: string;
  hikers: readonly string[];
}

interface MenuMapProps {
  /** The pass's hikers, and its favorite (in the first scene). */
  pool: readonly string[];
  favorite: string;
  /** Each spot's token color: the pass's player colors' still shades (56, section 19.5). */
  colors?: readonly string[];
  reduced: boolean;
  /** The biome tag's scene changed (at each fade's midpoint). */
  onTag(tag: MapTag): void;
  /** A screen covers the menu (Settings, the Gallery): it stops, and picks up where it was. */
  paused?: boolean;
}

/** How many scenes' hikers are dealt ahead (the menu loops, so plenty). */
const DEALT = 120;
/** Frames longer than this (a hidden tab) count as this long. */
const MAX_STEP = 0.1;

export function MenuMap({
  pool,
  favorite,
  colors = PARTY_COLORS,
  reduced,
  onTag,
  paused = false,
}: MenuMapProps) {
  const [metas, setMetas] = useState<MapMeta[] | null>(null);
  // The first still decoded (the map is ready to show: section 8's mark until then).
  const [firstIn, setFirstIn] = useState(() => !!MENU_STILLS[0] && pictureReady(MENU_STILLS[0]));
  useEffect(() => {
    let live = true;
    void loadAllMetas().then((m) => live && setMetas(m));
    const first = MENU_STILLS[0];
    if (first) void loadPicture(first).then(() => live && setFirstIn(true));
    return () => {
      live = false;
    };
  }, []);

  // The window on the stage, sideways only: a wide window's sides show the
  // map; a tall window's bars stay as they are (63, section 7).
  const box = useWindowBox();
  const side = { left: Math.min(0, box.left), right: Math.max(STAGE_WIDTH, box.right) };
  const sideRef = useRef(side);
  useEffect(() => {
    sideRef.current = side;
  });

  // A seed per menu visit: the hikers and their hops differ each time.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const scenes = useMemo(
    () => metas?.map((m) => prepScene(m, { reduced })) ?? [],
    [metas, reduced],
  );
  const dealt = useMemo(
    () => dealHikers(pool, favorite, DEALT, seededRandom(seed)),
    [pool, favorite, seed],
  );
  const hopsOf = useRef(new Map<number, Hop[][]>());
  useEffect(() => hopsOf.current.clear(), [scenes]);

  /** The scenes on screen: the showing one, and the next while it fades in. */
  const [shown, setShown] = useState<number[]>([0]);
  const layerRefs = useRef(new Map<number, HTMLDivElement>());

  const live = useRef({ onTag, dealt, paused });
  useEffect(() => {
    live.current = { onTag, dealt, paused };
  });

  useEffect(() => {
    if (!scenes.length) return;
    const durs = scenes.map((s) => s.dur);
    const sceneOf = (k: number): Scene => scenes[k % scenes.length]!;
    const hops = (k: number) => {
      let h = hopsOf.current.get(k);
      if (!h) {
        // Planned on the map as it shows now (a wide window's view), so the panel's tiles hold.
        const scene = sceneOf(k);
        h = planHops(scene, seed + k * 7919, mapView(sideRef.current, stillOnStage(scene)));
        hopsOf.current.set(k, h);
      }
      return h;
    };
    let frame = 0;
    let nap = 0;
    let last: number | null = null;
    let drawn = -Infinity;
    let v = 0;
    let tagK = -1;
    // Nothing yet, so the first frame loads the first still and the next one.
    let showing = '';
    // Each layer's hiker tokens, found once (71, section 6.3); looked for again while there are none.
    const tokens = new WeakMap<HTMLElement, HTMLElement[]>();
    const tokensIn = (el: HTMLElement): HTMLElement[] => {
      let t = tokens.get(el);
      if (!t || t.length === 0) {
        t = [...el.querySelectorAll<HTMLElement>('[data-tok]')];
        tokens.set(el, t);
      }
      return t;
    };
    const tick = () => {
      frame = 0;
      // Covered: no frames at all; a look every [0.5] s, then it picks up where it was.
      if (live.current.paused) {
        last = null;
        nap = window.setTimeout(() => {
          nap = 0;
          frame = requestAnimationFrame(tick);
        }, BALANCE.ui.phoneMemory.menuMapNapMs);
        return;
      }
      const ms = clock();
      v += last === null ? 0 : Math.min(MAX_STEP, Math.max(0, (ms - last) / 1000));
      last = ms;
      // Lighter: the clock runs every frame, the map is drawn [30] times a second.
      if (lighter() && ms - drawn < 1000 / BALANCE.ui.phoneMemory.menuMapFps - 4) {
        frame = requestAnimationFrame(tick);
        return;
      }
      drawn = ms;
      const at = sceneAt(v, durs, { reduced });
      const want = at.fade > 0 ? [at.k, at.k + 1] : [at.k];
      const key = want.join(',');
      if (key !== showing) {
        showing = key;
        setShown(want);
        // The next still starts loading as this scene starts; at most two kept.
        const ids = [at.k, at.k + 1].map((k) => MENU_STILLS[k % scenes.length]!);
        keepPictures(ids);
        for (const id of ids) void loadPicture(id);
      }
      if (at.tagK !== tagK) {
        tagK = at.tagK;
        live.current.onTag({
          biome: sceneOf(tagK).meta.biome,
          hikers: live.current.dealt[tagK % DEALT] ?? [],
        });
      }
      for (const [k, u, opacity] of [
        [at.k, at.u, 1],
        [at.k + 1, at.nextU, at.fade],
      ] as const) {
        const el = layerRefs.current.get(k);
        if (!el) continue;
        const scene = sceneOf(k);
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = k === at.k ? '0' : '1';
        const still = el.firstElementChild as HTMLElement | null;
        const y = camY(scene, u);
        if (still)
          still.style.transform = `translate(${scene.tx.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scene.s.toFixed(5)})`;
        tokensIn(el).forEach((tok, j) => {
          const p = hikerAt(scene, hops(k), j, Math.max(0, u));
          tok.style.transform = `translate(${(p.x - 33).toFixed(1)}px, ${(p.y - 33 - p.lift).toFixed(1)}px)`;
          const [fx, fy] = faceScale(p.squash);
          const face = tok.lastElementChild as HTMLElement | null;
          if (face) face.style.transform = `scale(${fx.toFixed(3)}, ${fy.toFixed(3)})`;
          const sh = tok.firstElementChild as HTMLElement | null;
          if (sh)
            sh.style.transform = `translateY(${p.lift.toFixed(1)}px) scale(${(1 - 0.4 * Math.min(1, p.lift / 80)).toFixed(3)})`;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(nap);
    };
  }, [scenes, reduced, seed]);

  // The map's box: the stage, or the window's width on a wide one.
  const mapBox = {
    left: side.left,
    top: 0,
    width: side.right - side.left,
    height: STAGE_HEIGHT,
  };
  const ready = scenes.length > 0 && firstIn;
  return (
    <FadeIn className={styles.map} ready={ready} aria-hidden="true" data-menu-map="" style={mapBox}>
      {shown.map((k) => {
        if (!scenes.length) return null;
        const scene = scenes[k % scenes.length]!;
        const id = MENU_STILLS[k % scenes.length]!;
        const view = mapView(side, stillOnStage(scene));
        return (
          <div
            key={k}
            ref={(el) => void (el ? layerRefs.current.set(k, el) : layerRefs.current.delete(k))}
            className={styles.scene}
            style={{
              opacity: k === shown[0] ? 1 : 0,
              // The stage's own corner, then the map's view on a wide window.
              left: -side.left,
              transform: `translate(${view.x.toFixed(2)}px, ${view.y.toFixed(2)}px) scale(${view.z.toFixed(5)})`,
            }}
          >
            <img
              className={styles.still}
              src={asset(`menu/maps/${id}.webp`)}
              width={scene.meta.width}
              height={scene.meta.height}
              alt=""
              draggable={false}
            />
            {(dealt[k % DEALT] ?? []).map((hiker, j) => (
              <div
                key={`${hiker}-${j}`}
                data-tok=""
                className={styles.tok}
                style={{ '--c': colors[j] } as CSSProperties}
              >
                <i className={styles.sh} />
                <span className={styles.face}>
                  <img src={portraitSrc(hiker)} alt="" draggable={false} />
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </FadeIn>
  );
}
