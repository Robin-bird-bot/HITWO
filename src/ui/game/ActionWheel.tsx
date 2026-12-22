/**
 * The action wheel (35-ui-overhaul.md, section 4; round since
 * 42-phase-12e.md, section 9): paper buttons that pop out around the
 * selected hiker's token on a faint dotted ring, one after another with a
 * small overshoot, clockwise from the top. Each has its cost on a badge and
 * its name under it. Pointing at one (or a long-press on touch) shows its
 * name, cost and what it does, or why it can't be done now, in the paper
 * bubble above the ring; blocked ones are hatched and faded, and pressing one
 * shakes it and says why. A gold button with a tag over it is better right
 * now for a limited time (a free move).
 *
 * Number keys press the buttons in the ring's order (Claude's idea); Esc
 * closes it, as do a click on the map and picking an action. It follows the
 * token as the map pans or zooms: the screen places it from the camera every
 * render, and scrolls the map so the ring fits when it opens.
 */
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { useIsPhone } from '../app/device';
import { useReducedMotion } from '../app/useReducedMotion';
import { Icon } from '../icons/Icon';
import { usePhoneStage, useStageSize } from '../stage/StageContext';
import {
  actionForKey,
  costWords,
  labelRoom,
  phoneLabelSides,
  ringPlace,
  type LabelSide,
  type WheelAction,
} from './wheel';
import styles from './ActionWheel.module.css';

const W = BALANCE.ui.overhaul.wheel;
/** The phone stage's sizes (70-phone-hike.md, section 8). */
const PW = BALANCE.phone.hike.wheel;

interface ActionWheelProps {
  actions: readonly WheelAction[];
  /** The token's middle, in stage pixels. */
  at: { x: number; y: number };
  /** "WYATT’S TURN". */
  title: string;
  /** At night: Sleep and Keep Watch sit either side of the top. */
  night: boolean;
  /** An extra action this phase, and where it came from ("Tank Butt III"). */
  extra?: string;
  /**
   * On the phone stage: where the labels' sides are judged (where the camera's
   * glide will land it), when that isn't `at`.
   */
  sidesAt?: { x: number; y: number };
  /**
   * Only these buttons show, each in its usual place on the ring, and there's
   * no title above it (81-booklet-second-edition.md, section 7: the Movement
   * page's wheel has just Move).
   */
  only?: readonly string[];
  onPick(action: WheelAction): void;
  onClose(): void;
}

export function ActionWheel({
  actions,
  at,
  title,
  night,
  extra,
  sidesAt,
  only,
  onPick,
  onClose,
}: ActionWheelProps) {
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  // The phone stage (70-phone-hike.md, section 8): its sizes, labels outside the ring, no title.
  const phoneStage = usePhoneStage();
  const stage = useStageSize();
  const radius = phoneStage ? PW.radius : W.radius;
  const sizes = phoneStage ? PW.sizes : W.sizes;
  const sides: readonly LabelSide[] | null = phoneStage
    ? phoneLabelSides(actions, night, sidesAt ?? at, labelRoom(stage.width))
    : null;
  const [out, setOut] = useState(reduced);
  const [hint, setHint] = useState<WheelAction | null>(null);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const picked = useRef(false);

  // Pops open with its sound; closes with one, unless an action was picked.
  useEffect(() => {
    sfx('ui.wheelOpen');
    const frame = requestAnimationFrame(() => setOut(true));
    const opened = performance.now();
    return () => {
      cancelAnimationFrame(frame);
      if (!picked.current && performance.now() - opened > 100) sfx('ui.wheelClose');
    };
  }, []);

  const press = (a: WheelAction) => {
    if (!a.ready) {
      sfx('ui.error');
      setHint(a);
      setShake((s) => ({ id: a.id, n: (s?.n ?? 0) + 1 }));
      return;
    }
    picked.current = true;
    sfx('ui.confirm');
    onPick(a);
  };

  // Keys 1 to 8 press the buttons, clockwise from the top; Esc closes.
  const shows = (a: WheelAction) => !only || only.includes(a.id);
  const latest = useRef({ actions, press, onClose, shows });
  useEffect(() => {
    latest.current = { actions, press, onClose, shows };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        latest.current.onClose();
        return;
      }
      const a = actionForKey(latest.current.actions, e.key);
      if (!a || !latest.current.shows(a)) return;
      e.preventDefault();
      latest.current.press(a);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // A long-press shows the hint on touch, and that press doesn't act.
  const holding = useRef<{ timer: number; shown: boolean } | null>(null);
  const holdStart = (a: WheelAction, pointerType: string) => {
    if (pointerType === 'mouse') return;
    const h = { timer: 0, shown: false };
    h.timer = window.setTimeout(() => {
      h.shown = true;
      setHint(a);
    }, BALANCE.ui.longPressMs);
    holding.current = h;
  };
  const holdEnd = () => {
    if (holding.current) window.clearTimeout(holding.current.timer);
  };

  const n = actions.length;
  // On the phone stage the bubble has no title: it shows for a hint or an extra action only.
  const bubble = (!phoneStage && !only) || !!hint || !!extra;
  return (
    <div
      className={styles.wheel}
      data-phone={phoneStage || undefined}
      style={{ left: at.x, top: at.y } as CSSProperties}
    >
      <div
        className={styles.ring}
        data-out={out || undefined}
        data-night={night || undefined}
        data-extra={(extra && !hint) || undefined}
        style={{ width: radius * 2, height: radius * 2 }}
        aria-hidden
      />
      {bubble && (
        <Bubble {...(phoneStage ? { phoneAt: at, stageWidth: stage.width } : {})}>
          {hint ? (
            <>
              <b>
                {hint.label.toUpperCase()}
                {hint.bonus
                  ? ` · ${hint.bonus}`
                  : hint.ready && hint.cost
                    ? ` · ${costWords(hint.cost)}`
                    : ''}
              </b>
              <span>{hint.text}</span>
            </>
          ) : extra ? (
            <>
              <i className={styles.tag}>EXTRA ACTION</i>
              {/* The phone's turn card says whose turn it is (70, section 8). */}
              {!phoneStage && <b>{title}</b>}
              <span>{extra}: an extra action. Ends at the end of the phase.</span>
            </>
          ) : (
            <>
              <b>{title}</b>
              {/* Phone mode has no number keys (60, section 12). */}
              <span>{phone ? 'Pick an action.' : `Pick an action, or press 1 to ${n}.`}</span>
            </>
          )}
        </Bubble>
      )}
      {actions.map((a, i) => {
        if (!shows(a)) return null;
        const { dx, dy } = ringPlace(i, n, night, radius);
        const size = sizes[a.size];
        return (
          <button
            key={a.id}
            type="button"
            className={styles.button}
            data-size={a.size}
            data-ready={a.ready || undefined}
            data-lit={a.lit || undefined}
            data-night-energy={a.nightEnergy || undefined}
            data-bonus={a.bonus || undefined}
            data-shake={shake?.id === a.id ? shake.n % 2 : undefined}
            data-side={sides?.[i]}
            data-sound="none"
            aria-label={`${i + 1}. ${a.label}: ${a.text}`}
            aria-disabled={!a.ready || undefined}
            style={{
              width: size,
              height: size,
              left: -size / 2,
              top: -size / 2,
              transform: out
                ? `translate(${dx}px, ${dy}px) scale(1)`
                : 'translate(0, 0) scale(0.2)',
              opacity: out ? 1 : 0,
              transitionDelay: reduced ? '0ms' : `${i * W.staggerMs}ms`,
            }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHint(a)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setHint(null)}
            onFocus={() => setHint(a)}
            onPointerDown={(e) => holdStart(a, e.pointerType)}
            onPointerUp={holdEnd}
            onPointerCancel={holdEnd}
            onClick={(e) => {
              e.stopPropagation();
              if (holding.current?.shown) {
                holding.current = null;
                return;
              }
              press(a);
            }}
          >
            {a.bonus && <i className={styles.tag}>{a.bonus}</i>}
            <Icon name={a.icon} size={ICON[a.size]} strokeWidth={2.2} />
            {a.ready && a.cost && (
              <span className={styles.cost}>
                {a.cost.text}
                {a.cost.icon && (
                  <Icon name={a.cost.icon} size={phoneStage ? 12 : 10} strokeWidth={3} />
                )}
                {a.cost.also?.map((c) => (
                  <Fragment key={c.icon}>
                    {` ${c.text}`}
                    <Icon name={c.icon} size={phoneStage ? 12 : 10} strokeWidth={3} />
                  </Fragment>
                ))}
              </span>
            )}
            <span className={styles.name}>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * One of the wheel's buttons on its own, off the ring: its icon and its cost
 * badge, no name (81-booklet-second-edition.md, section 5.3: the booklet's
 * headings). What a press does is the caller's.
 */
export function WheelButton({
  action,
  size = 40,
  pressed,
  onPress,
}: {
  action: Pick<WheelAction, 'label' | 'icon' | 'cost'>;
  size?: number;
  pressed?: boolean;
  onPress(): void;
}) {
  return (
    <button
      type="button"
      className={styles.button}
      data-ready=""
      data-alone=""
      aria-label={action.label}
      aria-pressed={pressed}
      style={{ width: size, height: size }}
      onClick={onPress}
    >
      <Icon name={action.icon} size={Math.round(size / 2)} strokeWidth={2.2} />
      {action.cost && (
        <span className={styles.cost}>
          {action.cost.text}
          {action.cost.icon && <Icon name={action.cost.icon} size={10} strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

/** The icon's size in each size of button. */
const ICON: Record<WheelAction['size'], number> = { big: 28, normal: 22, small: 18 };

/** The phone bubble's half width at most (its max-width in ActionWheel.module.css), for keeping it on the stage. */
const PHONE_BUBBLE_HALF = 180;

/**
 * The paper bubble above the ring. On the phone stage (`phoneAt`, the wheel's
 * middle) there's no room above the ring, so it hangs from the stage's top
 * edge, over the top row, kept on the stage across.
 */
function Bubble({
  children,
  phoneAt,
  stageWidth = 0,
}: {
  children: ReactNode;
  phoneAt?: { x: number; y: number };
  stageWidth?: number;
}) {
  const edge = BALANCE.phone.layout.edgePx;
  const style = phoneAt
    ? {
        top: edge - phoneAt.y,
        left:
          Math.max(
            edge + PHONE_BUBBLE_HALF,
            Math.min(stageWidth - edge - PHONE_BUBBLE_HALF, phoneAt.x),
          ) - phoneAt.x,
      }
    : { top: -(W.radius + W.sizes.big / 2 + 28) };
  return (
    <div className={styles.bubble} style={style} role="status">
      {children}
    </div>
  );
}

/** The card goes left of the token within this far of the stage's right edge. */
const CARD_ROOM = 600;
/** Its middle stays this far from the stage's top and bottom (about half its tallest). */
const CARD_HALF = 230;

/**
 * A paper card beside the token for what an action needs next (Sleep's
 * check, the abilities), so it sits where the player is looking.
 */
export function WheelCard({
  at,
  children,
  label,
}: {
  at: { x: number; y: number };
  children: ReactNode;
  label: string;
}) {
  // Beside the token, on whichever side has room; level with it, kept on the stage
  // (1600 × 1000, or the phone stage: 70-phone-hike.md, section 9.2).
  const stage = useStageSize();
  const left = at.x > stage.width - CARD_ROOM;
  const half = Math.min(CARD_HALF, stage.height / 2);
  return (
    <div
      className={styles.card}
      data-left={left || undefined}
      style={{ left: at.x, top: Math.max(half, Math.min(at.y, stage.height - half)) }}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
}
