/**
 * The tutorial over the real screens (49-tutorial-gallery-and-rewards.md,
 * sections 9.2–9.5): a layer on top of everything, laid out on the same
 * 1600 × 1000 stage, or on the phone stage while the hike is on it
 * (70-phone-hike.md, section 12: the live stage's fit and size).
 *
 * - **The highlight:** the screen dims (60% black) except the box's targets,
 *   found by their `data-tut` ids each frame, cut out with rounded corners
 *   and a glow ring. A bouncing arrow points at the first, from the side with
 *   the most room.
 * - **The box:** Ranger Finn, his name tag, the text, dots for the step's
 *   boxes, ← BACK and NEXT (Enter). A box that waits for something done has
 *   no NEXT, and a small SKIP THIS STEP.
 * - **Clicks:** only the tutorial's own parts and, on a box that waits for
 *   something done, its targets take clicks and keys. Anything else shakes
 *   the box.
 * - **The rail** on the left: a circle per lesson, the current one's
 *   subsections as dots, a tooltip on hover, and a click jumps there.
 * - **Esc** asks Leave the tutorial? (LEAVE / STAY).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { TutBox, TutLesson } from '../../content/tutorial/types';
import { fillNumbers } from '../../tutorial/numbers';
import { deviceLine, useIsPhone } from '../app/device';
import { boxAt, canBack, dotsOf, subAt, waitsForNext, type TutRun } from '../../tutorial/run';
import { useReducedMotion } from '../app/useReducedMotion';
import { boxOf, fromScreenBox, subscribeScreenTurn, viewSize } from '../app/fromScreen';
import { Icon } from '../icons/Icon';
import { fitStage, STAGE_HEIGHT, STAGE_WIDTH, type StageFit } from '../stage/fitStage';
import { useLivePhoneFit } from '../stage/liveStage';
import { LESSON_ICONS, TUTORIAL_COLOR } from './look';
import { setStepTargets } from './stepTargets';
import { arrowSide, BOX, boxSpot, RAIL_W, type Rect, type StageSize } from './placement';
import styles from './Tutorial.module.css';

const FINN = `${import.meta.env.BASE_URL}assets/tutorial/ranger-finn.png`;
/** How far the cut-out reaches past a target, in stage pixels. */
const PAD = 8;
/** The end box's top on the 1600 × 1000 stage (scaled to the stage's height on the phone's). */
const END_TOP = 360;

/** The elements a box points at, by `data-tut` id (an element can carry several ids). */
function targetEls(ids: readonly string[]): HTMLElement[] {
  return ids.flatMap((id) => [
    ...document.querySelectorAll<HTMLElement>(`[data-tut~="${CSS.escape(id)}"]`),
  ]);
}

/**
 * An element's box on screen (in the app's frame: `fromScreen`); a wrapper
 * with no box of its own (display: contents) uses its children's.
 */
function screenRect(
  el: Element,
): { left: number; top: number; right: number; bottom: number } | null {
  const r = fromScreenBox(el.getBoundingClientRect());
  if (r.width > 0 && r.height > 0) return r;
  const parts = [...el.children].map(screenRect).filter((p) => p !== null);
  if (!parts.length) return null;
  return {
    left: Math.min(...parts.map((p) => p.left)),
    top: Math.min(...parts.map((p) => p.top)),
    right: Math.max(...parts.map((p) => p.right)),
    bottom: Math.max(...parts.map((p) => p.bottom)),
  };
}

/** Is this element one of the targets, or inside one? */
function inTargets(el: Element | null, ids: readonly string[]): boolean {
  for (let at: Element | null = el; at; at = at.parentElement) {
    const tut = at.getAttribute('data-tut');
    if (tut && tut.split(/\s+/).some((t) => ids.includes(t))) return true;
  }
  return false;
}

/** The targets' boxes on the stage, measured every frame (they move, open and close). */
function useTargetRects(ids: readonly string[], fit: StageFit): Rect[] {
  const [rects, setRects] = useState<Rect[]>([]);
  const key = ids.join(' ');
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const next = targetEls(key ? key.split(' ') : [])
        .map(screenRect)
        .filter((r) => r !== null && r.right > r.left && r.bottom > r.top)
        .map((r) => ({
          x: (r!.left - fit.left) / fit.scale,
          y: (r!.top - fit.top) / fit.scale,
          w: (r!.right - r!.left) / fit.scale,
          h: (r!.bottom - r!.top) / fit.scale,
        }))
        // Off the stage (a row scrolled sideways): left out.
        .filter((r) => r.x + r.w > 0 && r.y + r.h > 0 && r.x < fit.width && r.y < fit.height);
      setRects((old) =>
        old.length === next.length &&
        old.every(
          (o, i) =>
            Math.abs(o.x - next[i]!.x) < 0.5 &&
            Math.abs(o.y - next[i]!.y) < 0.5 &&
            Math.abs(o.w - next[i]!.w) < 0.5 &&
            Math.abs(o.h - next[i]!.h) < 0.5,
        )
          ? old
          : next,
      );
      raf = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(raf);
  }, [key, fit]);
  return rects;
}

/** Whether a minigame is playing: Finn's box and the highlight step aside until it's done. */
function usePlaying(): boolean {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      setPlaying(document.querySelector('[data-tut-playing]') !== null);
      raf = requestAnimationFrame(check);
    };
    check();
    return () => cancelAnimationFrame(raf);
  }, []);
  return playing;
}

/** The window's fit, as the Stage works it out (the turned box's, played sideways anyway). */
function useFit(): StageFit {
  const fitNow = () => {
    const v = viewSize();
    return fitStage(v.width, v.height);
  };
  const [fit, setFit] = useState(() =>
    typeof window === 'undefined' ? fitStage(STAGE_WIDTH, STAGE_HEIGHT) : fitNow(),
  );
  useEffect(() => {
    const update = () => setFit(fitNow());
    window.addEventListener('resize', update);
    const unturn = subscribeScreenTurn(update);
    // The page may have turned since the first render (in a layout effect, before this subscribed).
    update();
    return () => {
      window.removeEventListener('resize', update);
      unturn();
    };
  }, []);
  return fit;
}

export interface OverlayProps {
  lessons: readonly TutLesson[];
  run: TutRun;
  /** The box's targets, worked out (tutorial/targets.ts). */
  targets: readonly string[];
  onNext(): void;
  onBack(): void;
  onSkip(): void;
  onJump(lesson: number, sub: number): void;
  onLeave(): void;
  /** The end boxes' buttons. */
  onNextLesson(): void;
  onToTutorials(): void;
  onStartHike(): void;
  onMenu(): void;
}

export function TutorialOverlay(props: OverlayProps) {
  const { lessons, run } = props;
  // On the phone stage (the hike's phone layout), its fit and size; else the window's own.
  const phoneFit = useLivePhoneFit();
  const ownFit = useFit();
  const fit = phoneFit ?? ownFit;
  const size: StageSize = { width: fit.width, height: fit.height };
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const playing = usePlaying();
  const box: TutBox | null = run.end || playing ? null : boxAt(lessons, run);
  const targets = playing ? [] : props.targets;
  const rects = useTargetRects(targets, fit);
  // The screens hear of them too: the phone layout opens a drawer a target is in (70, section 12).
  const targetKey = targets.join(' ');
  useEffect(() => {
    setStepTargets(targetKey ? targetKey.split(' ') : []);
  }, [targetKey]);
  useEffect(() => () => setStepTargets([]), []);
  const [leaving, setLeaving] = useState(false);
  const [shake, setShake] = useState(0);

  // What takes clicks and keys: the tutorial's own parts, and an action box's targets.
  const live = useRef({ box, leaving, props, targets });
  useLayoutEffect(() => {
    live.current = { box, leaving, props, targets };
  });
  useEffect(() => {
    const allowed = (target: EventTarget | null): boolean => {
      const el = target instanceof Element ? target : null;
      if (!el || el.closest('[data-tut-ui]')) return true;
      if (el.closest('[data-tut-playing]')) return true;
      const { box: b, leaving: l, targets: t } = live.current;
      if (l || !b) return false;
      if (b.free) return true;
      if (waitsForNext(b)) return false;
      return inTargets(el, t);
    };
    const block = (e: Event) => {
      if (allowed(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'pointerdown') setShake((n) => n + 1);
    };
    const key = (e: KeyboardEvent) => {
      const { box: b, leaving: l, props: p, targets: t } = live.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setLeaving((x) => !x);
        return;
      }
      if (l) return;
      // A game that's playing takes its own keys.
      if (document.querySelector('[data-tut-playing]')) return;
      if (e.key === 'Enter' && b && waitsForNext(b)) {
        e.preventDefault();
        e.stopPropagation();
        p.onNext();
        return;
      }
      if (b?.free || (b && !waitsForNext(b) && inTargets(e.target as Element, t))) return;
      if (!(e.target instanceof Element && e.target.closest('[data-tut-ui]'))) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const types = ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu'] as const;
    for (const t of types) window.addEventListener(t, block, true);
    window.addEventListener('keydown', key, true);
    return () => {
      for (const t of types) window.removeEventListener(t, block, true);
      window.removeEventListener('keydown', key, true);
    };
  }, []);

  const spot = boxSpot(rects, size);
  const boxRect = { ...spot, ...BOX };
  // The end box, centred across, as high as on the 1600 × 1000 stage for its height.
  const endAt = {
    left: (size.width - BOX.w) / 2,
    top: (size.height * END_TOP) / STAGE_HEIGHT,
  };
  const lesson = lessons[run.pos.lesson]!;
  const sub = run.end ? null : subAt(lessons, run);
  const dots = run.end ? null : dotsOf(lessons, run);

  return (
    <div className={styles.layer} aria-live="polite">
      <div
        className={styles.stage}
        style={{
          width: size.width,
          height: size.height,
          transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})`,
        }}
      >
        <svg className={styles.dim} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
          <defs>
            <mask id="tut-holes">
              <rect width={size.width} height={size.height} fill="white" />
              {rects.map((r, i) => (
                <rect
                  key={i}
                  x={r.x - PAD}
                  y={r.y - PAD}
                  width={r.w + PAD * 2}
                  height={r.h + PAD * 2}
                  rx={14}
                  fill="black"
                />
              ))}
            </mask>
          </defs>
          {!playing && !box?.free && (
            <rect
              width={size.width}
              height={size.height}
              fill="rgba(0,0,0,0.6)"
              mask="url(#tut-holes)"
            />
          )}
          {rects.map((r, i) => (
            <rect
              key={i}
              className={styles.ring}
              x={r.x - PAD}
              y={r.y - PAD}
              width={r.w + PAD * 2}
              height={r.h + PAD * 2}
              rx={14}
            />
          ))}
        </svg>

        {box?.arrow && rects[0] && (
          <Arrow target={rects[0]} side={arrowSide(rects[0], boxRect, size)} reduced={reduced} />
        )}

        <Rail
          lessons={lessons}
          run={run}
          stageWidth={size.width}
          onJump={props.onJump}
          faded={playing || rects.some((r) => r.x - PAD < RAIL_W)}
          phone={!!phoneFit}
        />

        {box && sub && dots && (
          <div
            key={`${shake}`}
            className={styles.box}
            data-tut-ui
            data-shake={shake ? shake % 2 : undefined}
            style={{ left: spot.x, top: spot.y }}
          >
            <span
              className={styles.finn}
              style={{ backgroundImage: `url(${FINN})` }}
              aria-hidden="true"
            />
            <div className={styles.boxBody}>
              <span className={styles.tag}>RANGER FINN</span>
              <span className={styles.where}>
                {sub.id} · {sub.title}
              </span>
              {/* Ranger Finn says Tap on a phone (60, section 12). */}
              <p className={styles.text}>{deviceLine(fillNumbers(box.text), phone)}</p>
              <div className={styles.boxFoot}>
                <button
                  type="button"
                  className={styles.backBtn}
                  disabled={!canBack(run)}
                  onClick={props.onBack}
                >
                  ← BACK
                </button>
                {dots.count > 1 && (
                  <span className={styles.dots} aria-label={`Box ${dots.at + 1} of ${dots.count}`}>
                    {Array.from({ length: dots.count }, (_, i) => (
                      <i key={i} data-on={i === dots.at || undefined} />
                    ))}
                  </span>
                )}
                {waitsForNext(box) ? (
                  <button type="button" className={styles.nextBtn} onClick={props.onNext}>
                    NEXT
                  </button>
                ) : (
                  <button type="button" className={styles.skip} onClick={props.onSkip}>
                    SKIP THIS STEP
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {run.end && (
          <div className={`${styles.box} ${styles.endBox}`} data-tut-ui style={endAt}>
            <span
              className={styles.finn}
              style={{ backgroundImage: `url(${FINN})` }}
              aria-hidden="true"
            />
            <div className={styles.boxBody}>
              <span className={styles.tag}>RANGER FINN</span>
              {run.end === 'all' ? (
                <>
                  <p className={styles.text}>
                    That’s everything you need to know. Ready for a real hike?
                  </p>
                  <div className={styles.boxFoot}>
                    <button type="button" className={styles.backBtn} onClick={props.onMenu}>
                      BACK TO MENU
                    </button>
                    <button type="button" className={styles.nextBtn} onClick={props.onStartHike}>
                      START A HIKE
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.text}>That’s the end of {lesson.name}.</p>
                  <div className={styles.boxFoot}>
                    <button type="button" className={styles.backBtn} onClick={props.onToTutorials}>
                      ALL LESSONS
                    </button>
                    {run.pos.lesson + 1 < lessons.length && (
                      <button type="button" className={styles.nextBtn} onClick={props.onNextLesson}>
                        NEXT LESSON
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {leaving && (
          <div className={styles.leaveDim} data-tut-ui>
            <div className={styles.leave} role="dialog" aria-label="Leave the tutorial?">
              <h2>Leave the tutorial?</h2>
              <div className={styles.boxFoot}>
                <button type="button" className={styles.backBtn} onClick={props.onLeave}>
                  LEAVE
                </button>
                <button type="button" className={styles.nextBtn} onClick={() => setLeaving(false)}>
                  STAY
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** A bouncing arrow beside a target, pointing at it. */
function Arrow({
  target,
  side,
  reduced,
}: {
  target: Rect;
  side: 'top' | 'bottom' | 'left' | 'right';
  reduced: boolean;
}) {
  const gap = PAD + 14;
  const cx = target.x + target.w / 2;
  const cy = target.y + target.h / 2;
  const at =
    side === 'top'
      ? { x: cx, y: target.y - gap - 30, rot: 180 }
      : side === 'bottom'
        ? { x: cx, y: target.y + target.h + gap + 30, rot: 0 }
        : side === 'left'
          ? { x: target.x - gap - 30, y: cy, rot: 90 }
          : { x: target.x + target.w + gap + 30, y: cy, rot: -90 };
  return (
    <div
      className={styles.arrow}
      data-bounce={reduced ? undefined : side}
      style={{ left: at.x - 30, top: at.y - 30 } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 60 60" width={60} height={60} style={{ transform: `rotate(${at.rot}deg)` }}>
        {/* Points up (at a target above it) before turning. */}
        <path
          d="M30 4 L54 34 H39 V56 H21 V34 H6 Z"
          fill={TUTORIAL_COLOR}
          stroke="#1d2220"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** The progress rail on the left (section 9.5). */
function Rail({
  lessons,
  run,
  stageWidth,
  onJump,
  faded,
  phone,
}: {
  lessons: readonly TutLesson[];
  run: TutRun;
  /** The stage's width in stage pixels (1600, or the phone stage's). */
  stageWidth: number;
  onJump(lesson: number, sub: number): void;
  /** Something highlighted is under it (the party frames): it fades until hovered. */
  faded: boolean;
  /**
   * The phone layout (70-phone-hike.md, section 12): the rail covers half of each strip
   * tile, so while it's faded a tap goes through it to the hiker under it.
   */
  phone: boolean;
}) {
  const [tip, setTip] = useState<{ text: string; y: number } | null>(null);
  const show = (text: string) => (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const stage = boxOf(el.closest(`.${styles.stage}`));
    const r = fromScreenBox(el.getBoundingClientRect());
    const k = stage ? stage.width / stageWidth : 1;
    setTip({ text, y: stage ? (r.top - stage.top + r.height / 2) / k : 0 });
  };
  return (
    <nav
      className={styles.rail}
      data-tut-ui
      data-tut="tutorial-rail"
      data-faded={faded || undefined}
      data-phone={phone || undefined}
      aria-label="Lessons"
    >
      {lessons.map((l, i) => {
        const done = run.finished.includes(l.id);
        const here = i === run.pos.lesson;
        return (
          <div key={l.id} className={styles.railLesson}>
            <button
              type="button"
              className={styles.railCircle}
              data-state={here ? 'here' : done ? 'done' : 'later'}
              aria-label={`${l.n} · ${l.name}`}
              onPointerEnter={show(`${l.n} · ${l.name}`)}
              onPointerLeave={() => setTip(null)}
              onClick={() => onJump(i, 0)}
            >
              <Icon name={LESSON_ICONS[l.id] ?? 'help'} size={here ? 22 : 16} strokeWidth={2.4} />
              <i>{l.n}</i>
            </button>
            {here && (
              <div className={styles.railDots}>
                {l.subsections.map((s, j) => (
                  <button
                    key={s.id}
                    type="button"
                    className={styles.railDot}
                    data-here={j === run.pos.sub || undefined}
                    aria-label={`${s.id} · ${s.title}`}
                    onPointerEnter={show(`${s.id} · ${s.title}`)}
                    onPointerLeave={() => setTip(null)}
                    onClick={() => onJump(i, j)}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {tip && (
        <span className={styles.railTip} style={{ top: tip.y }} role="tooltip">
          {tip.text}
        </span>
      )}
    </nav>
  );
}
