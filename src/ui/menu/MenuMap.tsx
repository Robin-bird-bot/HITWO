/**
 * The menu's trail map (46-menu-and-trail-passes.md, sections 4.1–4.5 and
 * 4.9): a real map still climbing slowly up the trail, three hikers hopping
 * tile to tile to keep up, and every 20–30 s a fade to the next biome with
 * other hikers. The math is `menuPlan.ts`; this draws it, one transform per
 * still and one per token, written straight to the elements each frame.
 *
 * The map's clock adds up the frames' time, so it pauses while the tab is
 * hidden and picks up where it was. Nothing here takes the pointer.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PARTY_COLORS } from '../../content/partyColors';
import { asset } from '../../config/assets';
import { clock } from '../who/clock';
import { portraitSrc } from '../who/passWords';
import { keepPictures, loadAllMetas, loadPicture, MENU_STILLS } from './menuMaps';
import {
  camY,
  dealHikers,
  faceScale,
  hikerAt,
  planHops,
  prepScene,
  sceneAt,
  seededRandom,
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
}

/** How many scenes' hikers are dealt ahead (the menu loops, so plenty). */
const DEALT = 120;
/** Frames longer than this (a hidden tab) count as this long. */
const MAX_STEP = 0.1;

export function MenuMap({ pool, favorite, colors = PARTY_COLORS, reduced, onTag }: MenuMapProps) {
  const [metas, setMetas] = useState<MapMeta[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadAllMetas().then((m) => live && setMetas(m));
    return () => {
      live = false;
    };
  }, []);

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

  const live = useRef({ onTag, dealt });
  useEffect(() => {
    live.current = { onTag, dealt };
  });

  useEffect(() => {
    if (!scenes.length) return;
    const durs = scenes.map((s) => s.dur);
    const sceneOf = (k: number): Scene => scenes[k % scenes.length]!;
    const hops = (k: number) => {
      let h = hopsOf.current.get(k);
      if (!h) {
        h = planHops(sceneOf(k), seed + k * 7919);
        hopsOf.current.set(k, h);
      }
      return h;
    };
    let frame = 0;
    let last: number | null = null;
    let v = 0;
    let tagK = -1;
    let showing = '0';
    const tick = () => {
      const ms = clock();
      v += last === null ? 0 : Math.min(MAX_STEP, Math.max(0, (ms - last) / 1000));
      last = ms;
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
        const toks = el.querySelectorAll<HTMLElement>('[data-tok]');
        toks.forEach((tok, j) => {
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
    return () => cancelAnimationFrame(frame);
  }, [scenes, reduced, seed]);

  if (!scenes.length) return <div className={styles.map} aria-hidden="true" data-menu-map />;
  return (
    <div className={styles.map} aria-hidden="true" data-menu-map>
      {shown.map((k) => {
        const scene = scenes[k % scenes.length]!;
        const id = MENU_STILLS[k % scenes.length]!;
        return (
          <div
            key={k}
            ref={(el) => void (el ? layerRefs.current.set(k, el) : layerRefs.current.delete(k))}
            className={styles.scene}
            style={{ opacity: k === shown[0] ? 1 : 0 }}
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
    </div>
  );
}
