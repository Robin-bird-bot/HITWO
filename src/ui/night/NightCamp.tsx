/**
 * The night camp recap (36-phase-12b.md, section 5; the prototype's
 * `nightCamp`): not a window but the whole screen, covered in a dark blur
 * with fireflies above it. A strip of nights slides from last night to
 * tonight (the top banner went in 39-phase-12c.md, #11); what earned XP comes in as small
 * chips, then +15 XP TODAY; one smooth bar fills (no ticks) with `xp.fill`
 * rising as it goes. At the end of a level PARTY LEVEL 3! stamps on over the
 * bar with rays and confetti, and the bar fills again from 0 with what's
 * left. Then SPEND POINTS (when there are any) and LATER, or CONTINUE. A
 * click or a key skips to the end first.
 *
 * Phase 12g (44-phase-12g.md, section 14.3): a level gives a roll, not a
 * point. At each PARTY LEVEL stamp with a roll waiting the recap pauses and
 * the reel (LevelReel) plays under the bar; CONTINUE after its points goes on.
 * A roll that Bonus XP added past tonight's levels plays at the end. A click
 * or a key skips to the next roll, not past it.
 *
 * In co-op every player has a reel at each level (97-co-op-changes.md, section
 * 7): in pass and play one after another here, with `MOM, SPIN` between them;
 * online each on their own device, at once, with the host spinning for a
 * player who's away.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { loop, sfx, type LoopHandle } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import {
  lastRoll,
  owedRoll,
  partyOf,
  pointsOf,
  rollersFor,
  treesOf,
  xpForLevel,
  type Action,
  type GameState,
  type LevelRollEvent,
} from '../../engine';
import { playerAt, playerOf, type PlayerIndex } from '../../engine/coop';
import { playerColor } from '../../content/playerColors';
import { useReducedMotion } from '../app/useReducedMotion';
import { busyGuard, recoveredIn } from '../app/busyMarker';
import { gameStore } from '../app/gameStore';
import { Icon } from '../icons/Icon';
import {
  barFills,
  campTimeline,
  easeInOut,
  moonShade,
  nightStrip,
  recapPlan,
  type CampStep,
} from './campRecap';
import { LevelReel } from './LevelReel';
import { PartyBar } from './PartyBar';
import { nextReel, rollAfter, type NextReel } from './reel';
import { scatter } from './scatter';
import styles from './NightCamp.module.css';

const C = BALANCE.ui.overhaul.camp;
const ROMAN = ['', 'I', 'II', 'III'];
/** The strip's nights, each this wide (stage px). */
const NIGHT_W = 333;

export function NightCamp({
  state,
  night = true,
  onSeen,
  onSpend,
  onDone,
  onAction,
  online = false,
}: {
  state: GameState;
  /** At the night's end (the nights roll); otherwise a level-up shown around the station. */
  night?: boolean;
  /** The recap played to its end: the party bar as it is now is the one to show. */
  onSeen(): void;
  onSpend(): void;
  onDone(): void;
  /** The reel's rolls and the free trinket's carrier. */
  onAction(action: Action): void;
  /** An online hike (87, section 4.7): everyone's reels stop on the same rolls. */
  online?: boolean;
}) {
  const reduced = useReducedMotion();
  // The crash guard (68-hike-lag-and-crashes.md, section 5): the reel closed the game last
  // time, so tonight's reel plays in its reduced-motion form, with the "picked up" note.
  const [crashLight] = useState(
    () => !!recoveredIn(busyGuard.recovered(), ['levelReel'], gameStore.where()),
  );
  // What tonight shows is fixed when it opens.
  const [plan] = useState(() => recapPlan(state));
  const fills = useMemo(() => barFills(plan), [plan]);
  const steps = useMemo(
    () => campTimeline(plan, fills, { reduced, night }),
    [plan, fills, reduced, night],
  );
  const [upTo, setUpTo] = useState(-1);
  const upToRef = useRef(-1);
  const last = steps.length - 1;
  // The bar: the XP it shows now, while a fill animates.
  const [barXp, setBarXp] = useState(plan.from.xp);
  const frame = useRef(0);
  const fillSound = useRef<LoopHandle | null>(null);
  // The level-up reel: the level being rolled (its stamp shows) and whose, and whether it's up.
  const [rolling, setRolling] = useState<NextReel | null>(null);
  const rollingRef = useRef<NextReel | null>(null);
  const rollers = rollersFor(state);
  const [reelUp, setReelUp] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const reelTimer = useRef(0);
  // It landed (the rays spin faster), and the Bonus XP it gave (this reel's, and tonight's).
  const [won, setWon] = useState(false);
  const [reelBonus, setReelBonus] = useState(0);
  const [extraXp, setExtraXp] = useState(0);
  const [startPoints] = useState(
    () => new Map(rollers.map((p) => [p, pointsOf(state, p)] as const)),
  );
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  /** Online: the last roll this device has shown. */
  const [shownRoll, setShownRoll] = useState(() =>
    Math.max(0, ...rollers.map((p) => lastRoll(state, p))),
  );
  const shownRollRef = useRef(shownRoll);
  /** The next reel to show: a level still to roll for, or a roll that's in already. */
  const upNext = nextReel(state, rollers, shownRoll);
  const nextUp = (): NextReel | undefined =>
    nextReel(stateRef.current, rollersFor(stateRef.current), shownRollRef.current);

  /** A level's roll: the recap holds on its stamp, then the reel comes up under the bar. */
  const openReel = (next: NextReel) => {
    pausedRef.current = true;
    setPaused(true);
    rollingRef.current = next;
    setRolling(next);
    clearTimeout(reelTimer.current);
    reelTimer.current = window.setTimeout(() => setReelUp(true), reduced ? 0 : C.reel.afterStampMs);
  };

  const stopFill = () => {
    cancelAnimationFrame(frame.current);
    fillSound.current?.fadeOut(0.15);
    fillSound.current = null;
  };

  /** A fill: the bar eases from its start to its end, the loop rising with it. */
  const runFill = (index: number, ms: number) => {
    const f = fills[index];
    if (!f) return;
    stopFill();
    const lo = xpForLevel(f.level);
    const size = Math.max(1, xpForLevel(f.level + 1) - lo);
    if (ms <= 0) {
      setBarXp(f.to);
      return;
    }
    fillSound.current = loop('xp.fill', { fadeIn: 0.05 });
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const xp = f.from + (f.to - f.from) * easeInOut(t);
      setBarXp(xp);
      fillSound.current?.setRate(1 + (C.fillRate - 1) * Math.min(1, (xp - lo) / size));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else stopFill();
    };
    frame.current = requestAnimationFrame(tick);
  };

  const apply = (step: CampStep) => {
    if (step.sound) {
      const { id, rate, volume } = step.sound;
      sfx(id, { ...(rate ? { rate } : {}), ...(volume ? { volume } : {}) });
    }
    if (step.kind === 'fill') runFill(step.index, step.ms);
    else if (step.kind === 'levelUp') {
      // The fill before it is done: the bar is at its end.
      stopFill();
      const before = [...fills].reverse().find((f) => f.levelUp === step.level);
      if (before) setBarXp(before.to);
      // A roll waits: hold here for the reel.
      const next = nextUp();
      if (next) openReel(next);
    } else if (step.kind === 'done') rollLeftOver();
  };
  /** A roll Bonus XP added past tonight's levels (or one left from before) plays at the end. */
  const rollLeftOver = () => {
    const next = nextUp();
    if (next) openReel(next);
  };
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  // The timeline: each step at its time, from where it is (a roll pauses it).
  useEffect(() => {
    if (paused) return;
    const base = upToRef.current >= 0 ? (steps[upToRef.current]?.at ?? 0) : 0;
    const timers = steps.map((step, i) =>
      i <= upToRef.current
        ? 0
        : window.setTimeout(
            () => {
              if (i <= upToRef.current || pausedRef.current) return;
              upToRef.current = i;
              applyRef.current(step);
              setUpTo(i);
            },
            Math.max(0, step.at - base),
          ),
    );
    return () => timers.forEach((t) => clearTimeout(t));
  }, [steps, paused]);
  useEffect(
    () => () => {
      clearTimeout(reelTimer.current);
      cancelAnimationFrame(frame.current);
      fillSound.current?.fadeOut(0.1);
      fillSound.current = null;
    },
    [],
  );

  /** The reel's points are in and CONTINUE was pressed: the recap goes on. */
  const reelDone = () => {
    // Co-op: the next player's reel for this level comes straight up.
    const next = nextUp();
    if (next && rollingRef.current && next.level <= rollingRef.current.level) {
      rollingRef.current = next;
      setRolling(next);
      setWon(false);
      return;
    }
    setReelUp(false);
    rollingRef.current = null;
    setRolling(null);
    setWon(false);
    setReelBonus(0);
    // Past the end, a roll Bonus XP added comes next.
    if (upToRef.current >= last && next) {
      rollLeftOver();
      return;
    }
    pausedRef.current = false;
    setPaused(false);
  };

  // A click or a key skips to the end (a level-up it passes still plays its
  // jingle), or to the next level-up with a roll waiting. The reel takes its own.
  const skip = () => {
    if (rollingRef.current !== null) return false;
    if (upToRef.current >= last) return false;
    const rolls = nextUp() !== undefined;
    const next = rolls
      ? steps.findIndex((s, i) => i > upToRef.current && s.kind === 'levelUp')
      : -1;
    stopFill();
    if (next >= 0) {
      upToRef.current = next;
      setUpTo(next);
      applyRef.current(steps[next]!);
      return true;
    }
    const passed = steps.slice(upToRef.current + 1).some((s) => s.kind === 'levelUp');
    upToRef.current = last;
    setUpTo(last);
    setBarXp(plan.to.xp);
    if (passed) sfx('levelUp');
    rollLeftOver();
    return true;
  };
  const skipRef = useRef(skip);
  useEffect(() => {
    skipRef.current = skip;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (skipRef.current()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Where the recap is now.
  const applied = steps.slice(0, upTo + 1);
  const has = (kind: CampStep['kind']) => applied.some((s) => s.kind === kind);
  const fillAt = applied.findLast((s) => s.kind === 'fill');
  const fill = fillAt?.kind === 'fill' ? fills[fillAt.index] : undefined;
  const levelAt = applied.findLast((s) => s.kind === 'levelUp');
  const leveled = levelAt?.kind === 'levelUp' ? levelAt.level : undefined;
  const party = partyOf(state);
  // Done once the timeline has played and every roll is in.
  const done =
    upTo >= last && rolling === null && !upNext && !rollers.some((p) => owedRoll(state, p));
  // Online: someone's Bonus XP reached another level since, or a roll came in: it still shows here.
  const missed = online && upTo >= last && rolling === null && !!upNext;
  useEffect(() => {
    if (missed) applyRef.current({ kind: 'done', at: 0 } as CampStep);
  }, [missed]);
  // A level-up's stamp stays until the bar starts filling again, or while its roll plays.
  const stamped =
    rolling?.level ??
    (leveled !== undefined && (!fill || fill.level < leveled) ? leveled : undefined);

  const seen = useRef(false);
  useEffect(() => {
    if (!done || seen.current) return;
    seen.current = true;
    onSeen();
  }, [done, onSeen]);

  const level = fill?.level ?? plan.from.level;
  const lo = xpForLevel(level);
  const size = Math.max(1, xpForLevel(level + 1) - lo);
  // At the end the bar is the party's as it is (Bonus XP included).
  const shownXp = done ? party.xp : barXp + extraXp;
  const shownLevel = done
    ? party.level
    : reelUp && rolling !== null
      ? rolling.level
      : (leveled ?? level);
  const doneLo = xpForLevel(shownLevel);
  const doneSize = Math.max(1, xpForLevel(shownLevel + 1) - doneLo);
  // With the reel up, the bar is the new level's: just started, plus its Bonus XP.
  const into = done
    ? shownXp - doneLo
    : reelUp && rolling !== null
      ? reelBonus
      : stamped !== undefined
        ? size
        : Math.round(shownXp) - lo;
  const ofSize = done || (reelUp && rolling !== null) ? doneSize : size;
  const width = Math.max(0, Math.min(1, into / ofSize));

  // What tonight's rolls gave: the party's, or in co-op each player's here.
  const gains = rollers.flatMap((p) => {
    const n = pointsOf(state, p) - (startPoints.get(p) ?? pointsOf(state, p));
    return n > 0 ? [{ p, n }] : [];
  });
  const canSpend = rollers.some(
    (p) =>
      pointsOf(state, p) > 0 &&
      state.hikers.some(
        (h) =>
          h.status !== 'abandoned' && !!treesOf(h) && (!state.coop || playerOf(state, h.id) === p),
      ),
  );
  /** Whose reel comes after this one, when it's another player's on this screen. */
  const afterThis = rolling
    ? nextReel(state, rollers, Math.max(shownRoll, state.nextEventId))
    : undefined;
  const nextPlayer: PlayerIndex | undefined =
    !online &&
    state.coop &&
    rolling &&
    afterThis &&
    afterThis.player !== rolling.player &&
    afterThis.level <= rolling.level
      ? afterThis.player
      : undefined;
  const strip = nightStrip(state.day);
  const rolled = !night || has('roll');
  const centered = rolled ? strip.to : strip.from;

  const flies = useMemo(
    () =>
      Array.from({ length: C.fireflies }, (_, i) => ({
        left: 330 + scatter(i, 1) * 950,
        top: 130 + scatter(i, 2) * 780,
        fx: (scatter(i, 3) - 0.5) * 120,
        fy: (scatter(i, 4) - 0.5) * 100,
        delay: -scatter(i, 5) * 6,
        duration: 4 + scatter(i, 6) * 4,
      })),
    [],
  );

  return (
    <div className={styles.camp} onPointerDown={() => skip()} data-sound="none" data-wide-dim="">
      <div className={styles.cover} aria-hidden="true" />
      <div className={styles.flies} aria-hidden="true">
        {flies.map((f, i) => (
          <i
            key={i}
            style={
              {
                left: f.left,
                top: f.top,
                '--fx': `${f.fx}px`,
                '--fy': `${f.fy}px`,
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <section
        className={styles.wrap}
        role="dialog"
        aria-label="Tonight at camp"
        data-reel={reelUp || undefined}
      >
        {stamped !== undefined && (
          <div className={styles.rays} data-won={won || undefined} aria-hidden="true" />
        )}

        {night && (
          <div className={styles.nights} aria-hidden="true">
            <div
              className={styles.track}
              data-still={!rolled || reduced || undefined}
              style={{ transform: `translateX(${500 - NIGHT_W / 2 - (centered - 1) * NIGHT_W}px)` }}
            >
              {strip.nights.map((k) => (
                <div key={k} className={styles.night} data-now={k === centered || undefined}>
                  <Moon k={k} />
                  <b>NIGHT {k}</b>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={styles.chips} data-on={has('chips') || undefined}>
          {plan.lines.map((l, i) => (
            <span
              key={l.key}
              className={styles.chip}
              style={{ transitionDelay: `${i * C.chipGapMs}ms` }}
            >
              <Icon name={l.icon} size={15} />
              <span>{l.text}</span>
              <b data-lost={l.xp < 0 || undefined}>
                {l.xp < 0 ? '−' : '+'}
                {Math.abs(l.xp)}
              </b>
            </span>
          ))}
          {!plan.lines.length && <span className={styles.quiet}>No XP today.</span>}
        </div>
        <p className={styles.today} data-on={has('today') || undefined}>
          {plan.total < 0 ? '−' : '+'}
          {Math.abs(plan.total)} XP TODAY
        </p>

        <PartyBar
          level={shownLevel}
          pop={leveled !== undefined}
          share={width}
          into={into}
          of={ofSize}
          stamped={stamped}
          bonus={reelUp && reelBonus > 0}
          reduced={reduced}
        />

        {reelUp && rolling !== null && (
          <LevelReel
            key={`${rolling.level}-${rolling.player}`}
            state={state}
            level={rolling.level}
            player={rolling.player}
            next={nextPlayer}
            reduced={reduced || crashLight}
            pickedUp={crashLight}
            onRoll={() =>
              onAction({
                type: 'rollLevel',
                ...(state.coop ? { player: rolling.player } : {}),
                ...(online ? { after: lastRoll(state, rolling.player, shownRollRef.current) } : {}),
              })
            }
            {...(online
              ? {
                  shared: {
                    next: rollAfter(state, [rolling.player], shownRoll),
                    onShown: (e: LevelRollEvent) => {
                      shownRollRef.current = e.id;
                      setShownRoll(e.id);
                    },
                  },
                }
              : {})}
            onGive={(hikerId) => onAction({ type: 'giveRollTrinket', hikerId })}
            onLanded={(e) => {
              setWon(!!e);
              if (e?.outcome === 'xp' && e.xp) {
                const xp = e.xp;
                setReelBonus((b) => b + xp);
                setExtraXp((b) => b + xp);
              }
            }}
            onContinue={reelDone}
          />
        )}

        <div className={styles.news}>
          {(has('news') || done) &&
            gains.map(({ p, n }) => (
              <span
                key={p}
                className={styles.newsChip}
                style={
                  state.coop && rollers.length > 1
                    ? { borderColor: playerColor(playerAt(state.coop, p).colorId).shade }
                    : undefined
                }
              >
                <Icon name="star" size={14} />
                {state.coop && rollers.length > 1 ? `${playerAt(state.coop, p).name}: ` : ''}+{n}{' '}
                point{n === 1 ? '' : 's'} to spend
              </span>
            ))}
          {has('news') &&
            plan.opened.map((tier) => (
              <span key={tier} className={styles.newsChip}>
                <Icon name="sparkles" size={14} />
                Tier {ROMAN[tier]} steps are open
              </span>
            ))}
        </div>

        <div className={styles.buttons} data-on={done || undefined}>
          {done && (
            <>
              <button type="button" className={styles.btn} data-sound="cancel" onClick={onDone}>
                {canSpend ? 'LATER' : 'CONTINUE'}
              </button>
              {canSpend && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.go}`}
                  data-sound="confirm"
                  autoFocus
                  onClick={onSpend}
                >
                  SPEND POINTS
                </button>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/** A moon a little fuller each night (Claude's idea). */
function Moon({ k }: { k: number }) {
  const id = `moon-${k}`;
  return (
    <svg width="64" height="64" viewBox="-30 -30 60 60">
      <defs>
        <mask id={id}>
          <rect x="-30" y="-30" width="60" height="60" fill="#fff" />
          <circle cx={moonShade(k)} cy="-3" r="25" fill="#000" />
        </mask>
      </defs>
      <circle r="24" fill="#2a2f4a" />
      <circle r="24" fill="#fff3c4" mask={`url(#${id})`} />
      <circle r="24" fill="none" stroke="#fff3c4" strokeOpacity="0.35" strokeWidth="1.5" />
    </svg>
  );
}
