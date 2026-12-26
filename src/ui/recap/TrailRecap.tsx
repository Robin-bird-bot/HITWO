/**
 * The trail recap (80-trail-recap-icon-costs-and-tier-v.md, section 1): every
 * biome the party hiked, stacked, then every move again in fast motion, each
 * line in the color of who walked it first, and who led at the end.
 *
 * It plays before the score (SKIP and CONTINUE go on to it), and again from
 * the score and from Past Hikes (`again`: BACK). It only reads the hike's
 * trail record: the camera, tokens and lines here are its own, so the hike's
 * map and camera never move.
 *
 * One clock runs it all (`recapPlan.ts`): each frame places the maps, the
 * tokens and the labels straight from refs, and React draws only when a move
 * starts. Holding the screen (or Space) plays [3]× as fast.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { bookArt } from '../../content/booklet/art';
import type { HikerId, TrailRecord } from '../../engine';
import { useBusy } from '../app/busyMarker';
import { useIsPhone } from '../app/device';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { useReducedMotion } from '../app/useReducedMotion';
import { preloadBookletFonts } from '../booklet/fonts';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { useMapStyle, type MapStyle } from '../map/mapStyleSetting';
import { spreadAt } from '../map/tokenSpread';
import { pathD } from '../map/illustrated/geometry';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { useWindowBox } from '../stage/StageContext';
import { RecapMap } from './RecapMap';
import {
  arrivals,
  dayWords,
  ledWords,
  partAt,
  pathPoint,
  pathUpTo,
  poseAt,
  recapClock,
  recapPlan,
  recapWords,
  sectionAt,
  stepAt,
  stepPath,
  tilePoint,
  toStage,
  type Place,
  type RecapHiker,
  type RecapPart,
  type RecapView,
} from './recapPlan';
import styles from './TrailRecap.module.css';

const R = BALANCE.ui.recap;
/** Each hiker brought along starts this much of a move after the one before. */
const BEHIND = 0.12;
/** A token on the map at zoom 1 (`tokenSpread`'s offsets are for this size). */
const TOKEN = 56;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const glideIn = (u: number) => u * u * (3 - 2 * u);

/** The recap's spots on the stage: the key on the right, or along the bottom on a phone. */
function viewFor(
  win: { left: number; top: number; right: number; bottom: number },
  phone: boolean,
): RecapView {
  const view = { x: win.left, y: win.top, w: win.right - win.left, h: win.bottom - win.top };
  return phone
    ? {
        view,
        whole: { x: 0, y: 40, w: STAGE_WIDTH, h: STAGE_HEIGHT - 70 },
        end: { x: 0, y: 30, w: STAGE_WIDTH, h: STAGE_HEIGHT - 260 },
        minZoom: 0.42,
      }
    : {
        view,
        whole: { x: 0, y: 125, w: STAGE_WIDTH, h: STAGE_HEIGHT - 160 },
        end: { x: 60, y: 125, w: 1160, h: STAGE_HEIGHT - 160 },
        minZoom: 0.36,
      };
}

/** The part of the recap React draws, and the move being played (every move done, outside the replay). */
interface Shown {
  part: RecapPart;
  step: number;
}

export interface TrailRecapProps {
  trail: TrailRecord;
  /** The hike's seed: its maps are drawn from it. */
  seed: number;
  /** The party, in order, in their party colors. */
  party: readonly RecapHiker[];
  /** How many biomes the run had, how many it reached, and its last day. */
  biomes: number;
  reached: number;
  day: number;
  /** Played again (from the score or Past Hikes): its end has BACK, not CONTINUE. */
  again?: boolean;
  /** A hike's own end (68, section 5): the busy marker is kept while it plays. */
  guarded?: boolean;
  /** SKIP, CONTINUE, BACK and Esc. */
  onDone(): void;
}

export function TrailRecap({
  trail,
  seed,
  party,
  biomes,
  reached,
  day,
  again = false,
  guarded = false,
  onDone,
}: TrailRecapProps) {
  // If the page closes on it, the hike opens on its score next time, not here again.
  useBusy('summit', guarded);
  const phone = useIsPhone();
  const reduced = useReducedMotion();
  const chosen = useMapStyle();
  const win = useWindowBox();
  const root = useFocusOnOpen<HTMLDivElement>();
  useEffect(preloadBookletFonts, []);

  const plan = useMemo(
    () => recapPlan(trail, party, { seed, biomes, day }),
    [trail, party, seed, biomes, day],
  );
  const clock = useMemo(() => recapClock(plan), [plan]);
  const view = useMemo(() => viewFor(win, phone), [win, phone]);
  const colors = useMemo(() => Object.fromEntries(party.map((h) => [h.id, h.color])), [party]);

  /** Which maps have their land on screen: the others look Classic (section 1.3). */
  const [lands, setLands] = useState<Readonly<Record<number, 'drawn' | 'failed'>>>({});
  const onLand = useCallback((card: number, state: 'drawn' | 'failed') => {
    setLands((was) => (was[card] === state ? was : { ...was, [card]: state }));
  }, []);
  const lookOf = (card: number): MapStyle =>
    chosen === 'illustrated' && lands[card] === 'drawn' ? 'illustrated' : 'classic';
  /**
   * It waits for its maps before it plays, [5] s at most (97-co-op-changes.md,
   * section 2). A map that takes longer looks Classic until its land fades in.
   */
  const [waited, setWaited] = useState(false);
  const drawing =
    chosen === 'illustrated' && !waited && !reduced && plan.cards.some((_, i) => !lands[i]);
  // Once it plays, it plays on.
  if (!drawing && !waited) setWaited(true);
  useEffect(() => {
    if (!drawing) return;
    const t = setTimeout(() => setWaited(true), R.waitSeconds * 1000);
    return () => clearTimeout(t);
  }, [drawing]);

  // What React draws: the part of the recap, and the move being played.
  const [shown, setShown] = useState<Shown>({
    part: reduced ? 'end' : 'out',
    step: plan.steps.length,
  });
  const time = useRef(reduced ? clock.end : 0);
  const [run, setRun] = useState(0);
  const fast = useRef(false);

  const world = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);

  /** Everything at a moment, straight onto the elements. Says what React should be drawing then. */
  const apply = (t: number): Shown | null => {
    const w = world.current;
    const o = over.current;
    if (!w || !o) return null;
    const pose = poseAt(plan, clock, t, view);
    // Everything here is placed inside the view, which starts at the window's own corner.
    const inside = { ...view.view, x: 0, y: 0 };
    const cx = inside.w / 2;
    const cy = inside.h / 2;
    w.style.transform = `translate(${(cx - pose.x * pose.zoom).toFixed(2)}px, ${(cy - pose.y * pose.zoom).toFixed(2)}px) scale(${pose.zoom.toFixed(5)})`;
    // In half steps, so the lines aren't drawn again on every frame of a zoom.
    // Bolder on a phone, where the maps are small.
    const px = `${(Math.round((phone ? 2.8 : 2) / pose.zoom) / 2).toFixed(1)}px`;
    if (w.style.getPropertyValue('--w') !== px) w.style.setProperty('--w', px);

    // The labels beside each map's left edge, and the stations between the maps.
    for (const el of o.querySelectorAll<HTMLElement>('[data-label]')) {
      const { box } = plan.cards[Number(el.dataset.label)]!;
      const p = toStage(pose, { x: box.x, y: box.y + box.h / 2 }, inside);
      // A map wider than its margin leaves no room: the label sits over its edge.
      el.style.transform = `translate(${Math.max(p.x - 20, el.offsetWidth + (phone ? inside.w * 0.07 : 12)).toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-100%, -50%)`;
    }
    for (const el of o.querySelectorAll<HTMLElement>('[data-station]')) {
      const p = toStage(pose, stationPoint(Number(el.dataset.station)), inside);
      const size = clamp(pose.zoom * 170, 34, 74) * (phone ? 1.3 : 1);
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) scale(${(size / 74).toFixed(3)})`;
    }

    // The tokens.
    const part = partAt(clock, t);
    const rt = clamp(t - clock.replay, 0, plan.replay);
    const i =
      part === 'out' || part === 'back' || part === 'end' ? plan.steps.length : stepAt(plan, rt);
    const step = part === 'replay' ? plan.steps[i] : undefined;
    const u = step ? clamp((rt - step.at) / step.dur, 0, 1) : 0;
    const { card, glide } = sectionAt(plan, rt);
    let before: Readonly<Record<HikerId, Place>>;
    let after: Readonly<Record<HikerId, Place>>;
    if (part === 'out' || part === 'back' || part === 'end') {
      before = after = plan.places.at(-1) ?? {};
    } else if (!step || step.card !== card) {
      // Between two sections, or before the first move: at the trailhead once the camera is nearer it.
      const arrived = glide >= 0.5 || !step;
      before = after = arrived ? plan.starts[card]! : plan.places[i + 1]!;
    } else {
      before = plan.places[i]!;
      after = plan.places[i + 1] ?? before;
    }
    // Not on the whole trail, where they'd cover it.
    const opacity =
      part === 'out'
        ? 1 - clamp((t / clock.out - 0.25) / 0.35, 0, 1)
        : part === 'in'
          ? clamp(((t - clock.in) / (clock.replay - clock.in) - 0.6) / 0.4, 0, 1)
          : part === 'replay'
            ? 1
            : 1 - clamp((t - clock.back) / 0.35, 0, 1);
    const size = (phone ? 84 : TOKEN) * clamp(pose.zoom / 0.5, 0.9, 1.25);
    const group = step ? [step.move.by, ...(step.move.with ?? [])] : [];
    const at = (place: Place, all: Readonly<Record<HikerId, Place>>, id: HikerId) => {
      const c = plan.cards[place.card]!;
      const p = toStage(pose, tilePoint(c, place.tile, lookRef.current(place.card)), inside);
      const here = party.filter((h) => {
        const o2 = all[h.id];
        return o2?.card === place.card && o2.tile === place.tile;
      });
      const [ox, oy] = spreadAt(
        here.length,
        here.findIndex((h) => h.id === id),
      );
      return { p, ox: (ox * size) / TOKEN, oy: (oy * size) / TOKEN };
    };
    for (const h of party) {
      const el = o.querySelector<HTMLElement>(`[data-recap-token="${CSS.escape(h.id)}"]`);
      if (!el) continue;
      const a = before[h.id];
      const b = after[h.id] ?? a;
      if (!a || !b || opacity <= 0) {
        el.style.opacity = '0';
        continue;
      }
      const n = group.indexOf(h.id);
      const from = at(a, before, h.id);
      const to = at(b, after, h.id);
      const lag = BEHIND * (group.length - 1);
      const k = n < 0 ? glideIn(u) : glideIn(clamp((u - BEHIND * n) / (1 - lag), 0, 1));
      let x = from.p.x + (to.p.x - from.p.x) * k;
      let y = from.p.y + (to.p.y - from.p.y) * k;
      if (step && n >= 0) {
        const c = plan.cards[step.card]!;
        const q = pathPoint(stepPath(c, step, lookRef.current(step.card)), k);
        const s = toStage(pose, { x: q.x + c.dx, y: q.y + c.dy }, inside);
        x = s.x;
        y = s.y;
      }
      x += from.ox + (to.ox - from.ox) * k;
      y += from.oy + (to.oy - from.oy) * k;
      el.style.opacity = opacity.toFixed(2);
      el.style.zIndex = n === 0 ? '3' : n > 0 ? '2' : '1';
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(size / 84).toFixed(3)})`;
      // The line behind the one who leads takes their color as they go.
      if (n === 0 && step?.first.length) {
        const c = plan.cards[step.card]!;
        const d = pathD(pathUpTo(stepPath(c, step, lookRef.current(step.card)), k));
        for (const path of w.querySelectorAll('[data-walking]')) path.setAttribute('d', d);
      }
    }

    return { part, step: part === 'replay' ? i : part === 'in' ? -1 : plan.steps.length };
  };

  const stationPoint = (i: number) => {
    const low = plan.cards[i]!;
    const up = plan.cards[i + 1]!;
    return {
      x: (low.box.x + low.box.w / 2 + up.box.x + up.box.w / 2) / 2,
      y: low.box.y - R.sectionGap / 2,
    };
  };

  // The frames read the newest of these without starting over.
  const lookRef = useRef(lookOf);
  const applyRef = useRef(apply);
  useLayoutEffect(() => {
    lookRef.current = lookOf;
    applyRef.current = apply;
    // A new size, a land just drawn, or a move that just started: placed again at once.
    // Only the frames below set the state, so this can't start another render.
    apply(time.current);
  });

  useEffect(() => {
    if (drawing || time.current >= clock.end) return;
    let raf = 0;
    let last = performance.now();
    let told: Shown = { part: 'end', step: -2 };
    const frame = (at: number) => {
      const dt = Math.min(0.1, (at - last) / 1000);
      last = at;
      time.current = Math.min(clock.end, time.current + dt * (fast.current ? R.fastForward : 1));
      const now = applyRef.current(time.current);
      if (now && (now.part !== told.part || now.step !== told.step)) {
        told = now;
        // At once: a frame later, the line just walked would blink out before React kept it.
        flushSync(() => setShown(now));
      }
      if (time.current < clock.end) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [clock, run, drawing]);

  const watchAgain = () => {
    time.current = 0;
    fast.current = false;
    setRun((n) => n + 1);
  };

  // Esc goes on (or back), Space held plays faster. The screen under it hears neither.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') return;
      const button = e.target instanceof HTMLButtonElement;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!e.repeat) done.current();
      } else if (e.key === ' ' && !button) {
        e.preventDefault();
        fast.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === ' ') fast.current = false;
    };
    const stop = () => {
      fast.current = false;
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', stop);
    };
  }, []);
  const hold = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    fast.current = true;
  };
  const release = () => {
    fast.current = false;
  };

  const { part, step } = shown;
  const ended = part === 'end';
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ended) first.current?.focus({ preventScroll: true });
  }, [ended]);
  const playing = part === 'replay' ? plan.steps[step] : undefined;
  // The first move's day while the camera is on its way in.
  const chip = part === 'replay' || part === 'in' ? (playing ?? plan.steps[0])?.move : undefined;
  const late = trail.sections[0]!.index > 0;
  const upTo = (card: number): number => {
    if (part === 'out' || part === 'back' || ended) return Infinity;
    const mine = plan.steps.findIndex((s) => s.card === card);
    // Its lines stand as they are until its moves start, and once they're done.
    if (mine < 0 || step < mine) return 0;
    const lastMine = plan.steps.findLastIndex((s) => s.card === card);
    return step > lastMine ? Infinity : step;
  };
  const starts = useMemo(() => arrivals(plan), [plan]);

  // A phone's title and SKIP go out to the window's corners, clear of the notch.
  const corners = phone
    ? ({
        '--left': `${view.view.x + view.view.w * 0.09}px`,
        '--right': `${STAGE_WIDTH - view.view.x - view.view.w * 0.91}px`,
      } as CSSProperties)
    : undefined;
  const box = { left: view.view.x, top: view.view.y, width: view.view.w, height: view.view.h };
  return (
    <div
      ref={root}
      tabIndex={-1}
      className={styles.recap}
      data-recap={part}
      data-drawing={drawing || undefined}
      data-full-window=""
      data-phone={phone || undefined}
      style={corners}
      role="dialog"
      aria-modal="true"
      aria-label="The trail"
      onPointerDown={hold}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={styles.wood} style={box} />
      <div className={styles.view} style={box} aria-hidden="true">
        <div ref={world} className={styles.world} data-moving={!ended || undefined}>
          <svg className={styles.between}>
            {plan.cards.slice(1).map((up, i) => {
              const low = plan.cards[i]!;
              const a = tilePoint(low, low.section.checkpointId, lookOf(i));
              const b = tilePoint(up, up.section.trailheadId, lookOf(i + 1));
              const m = stationPoint(i);
              return (
                <path
                  key={up.rec.index}
                  d={`M${a.x} ${a.y} Q${a.x} ${low.box.y} ${m.x} ${m.y} Q${b.x} ${up.box.y + up.box.h} ${b.x} ${b.y}`}
                />
              );
            })}
          </svg>
          {plan.cards.map((card, i) => (
            <RecapMap
              key={card.rec.index}
              card={card}
              index={i}
              seed={seed}
              land={chosen === 'illustrated' && lands[i] !== 'failed'}
              look={lookOf(i)}
              onLand={onLand}
              drawn={lands[i] !== undefined}
              walked={plan.walked[i]!}
              upTo={upTo(i)}
              step={playing?.card === i ? playing : undefined}
              colors={colors}
              summit={card.rec.index === biomes - 1}
            />
          ))}
        </div>
        <div ref={over} className={styles.over}>
          {plan.cards.slice(1).map((c, i) => (
            <span key={c.rec.index} className={styles.station} data-station={i}>
              <img src={bookArt('ranger-hat')} alt="" draggable={false} />
            </span>
          ))}
          {plan.cards.map((c, i) => (
            <span key={c.rec.index} className={styles.label} data-label={i} data-at={starts[i]}>
              <b>{c.label}</b>
              <small>{c.days}</small>
              {i === 0 && late && <small>The record starts here.</small>}
            </span>
          ))}
          {party.map((h) => (
            <span
              key={h.id}
              className={styles.token}
              data-recap-token={h.id}
              style={{ '--c': h.color } as CSSProperties}
            >
              <HikerPortrait art="list" hikerId={h.id} className={styles.face} />
            </span>
          ))}
        </div>
      </div>

      <header className={styles.title} data-at={ended || part === 'back' ? 'end' : undefined}>
        <h1>THE TRAIL</h1>
        <p>{recapWords(reached, day)}</p>
      </header>
      {chip && part === 'replay' && (
        <div className={styles.chip} data-day-chip="">
          <Icon
            name={chip.phase === 'night' ? 'moon' : 'sun'}
            size={phone ? 34 : 22}
            strokeWidth={2.4}
          />
          {dayWords(chip.day, chip.phase)}
        </div>
      )}
      {!ended && (
        <button type="button" className={styles.skip} data-recap-skip="" onClick={onDone}>
          SKIP ›
        </button>
      )}
      {part === 'replay' && <p className={styles.hint}>Hold to go faster</p>}
      {drawing && (
        <p className={styles.drawing} role="status">
          Drawing the map…
        </p>
      )}
      {ended && (
        <section className={styles.key} aria-label="Who led">
          <h2>WHO LED</h2>
          <ul>
            {party.map((h) => (
              <li key={h.id} style={{ '--c': h.color } as CSSProperties}>
                <span className={styles.keyFace}>
                  <HikerPortrait art="list" hikerId={h.id} className={styles.face} />
                </span>
                <b>{h.name}</b>
                <span>{ledWords(plan.led[h.id] ?? 0)}</span>
              </li>
            ))}
          </ul>
          <div className={styles.buttons}>
            <button
              ref={first}
              type="button"
              className={styles.go}
              data-recap-done=""
              onClick={onDone}
            >
              {again ? 'BACK' : 'CONTINUE ›'}
            </button>
            {!reduced && (
              <button type="button" data-recap-again="" onClick={watchAgain}>
                WATCH AGAIN
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
