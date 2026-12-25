/**
 * Summit Reached and Hike Abandoned (43-phase-12f.md, sections 12 and 13), in
 * the pixel look Wyatt picked: they replace the old "hike is over" screen.
 *
 * - **Summit Reached:** the view rises up the mountain, the party climbs the
 *   last switchbacks and the leader plants a flag; SUMMIT REACHED drops in;
 *   the board slides up and each row types its name, counts its number and
 *   stamps its letter; then the overall grade (a shake, and fireworks for A
 *   and better), the party's portraits, and NEW HIKE and MAIN MENU (the menu, 46).
 * - **Hike Abandoned:** the same mountain in dark reds, with rain, scanlines
 *   and a glitching title; the rows against how far the party got, "Days on
 *   the trail" with no letter, and F− to F++; TRY AGAIN and MAIN MENU.
 * - A click or a key skips to the end. Under reduced motion it shows the end
 *   at once: no drops, no shake, no fireworks.
 *
 * The scene is a canvas (summitScene.ts); the words are drawn over it and
 * moved each frame by the same clock, without re-rendering.
 *
 * The crash guard (68-hike-lag-and-crashes.md, section 5): a hike's own end
 * (not a Past Hike's replay) keeps the busy marker while it's up. If it closed
 * the game last time, it plays in its reduced-motion form, with the "picked
 * up here" note for a few seconds.
 *
 * It can't lose a score (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * sections 1.4 and 1.5): the clock never runs below 0, and if a frame
 * throws, the screen jumps to its end and saves the crash. If even that
 * fails it shows the safe board.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { press, useIsPhone } from '../app/device';
import { useMusic } from '../../audio/useMusic';
import { BALANCE } from '../../config/balance';
import { rowShares } from '../../engine/coopScore';
import type { RowId, ScoreCard } from '../../engine/score';
import { TrailLine } from '../levels/TrailLine';
import type { PastHiker } from '../../store/pastHikes';
import { usePasses } from '../app/gameStore';
import { useReducedMotion } from '../app/useReducedMotion';
import { useBusy } from '../app/busyMarker';
import { PickedUpNote } from '../app/PickedUpNote';
import { playerColor } from '../../content/playerColors';
import { flagLookOf, equippedFlag, flagColors } from '../cosmetics/flagLook';
import { PlayerRing } from '../cosmetics/playerColorLook';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { GRAPH_WORDS } from '../hikeGraph/graphWords';
import { HikeGraphWindow } from '../hikeGraph/HikeGraphWindow';
import { RECAP_BUTTON } from '../recap/recapPlan';
import type { HikeGraph } from '../hikeGraph/graphLayout';
import type { BoardSide } from '../coop/coopWords';
import { CapsStrip, CapsWallet, type CapsOnBoard } from './CapsEarned';
import { CoopCells, CoopFoot, CoopHead, PartyCell } from './CoopBoard';
import { capsFlight, paidOnBoard, placeUnder } from './capsFlight';
import { recordCrash } from './crashRecord';
import { SafeBoard } from './SafeBoard';
import { summitClock, guardFrames } from './summitFrame';
import {
  blackDiamondOn,
  blackDiamondRows,
  blackDiamondStamp,
  countUp,
  gradeKey,
  spriteOf,
  summitWords,
  type SummitView,
} from './summitParty';
import { useForceSafeBoard } from './summitPreview';
import { createSummitScene, timelineFor, type SummitLook, type SummitScene } from './summitScene';
import styles from './SummitScreen.module.css';

const BALANCE_ROW = BALANCE.ui.summit.row;
const FLIGHT = BALANCE.goldenCaps.flight;
/** A Black Diamond summit's walked trail. */
const GOLD = '#E9B44C';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => u * u * (3 - 2 * u);
/** The caps strip's width under pass and play's wider board: the usual board's (its CSS). */
const STRIP_WIDTH = 820;
/** Co-op's rows start uncounted; the clock moves these from there. */
const COUNT_IN = { '--in': 0, '--stack': 0 } as CSSProperties;

export function SummitScreen({
  view,
  card,
  abandoned,
  partial = false,
  onNewHike,
  onTitle,
  onClose,
  closeLabel = 'BACK TO THE HIKE',
  graph,
  onRecap,
  caps,
  guarded = false,
  pickedUp = false,
}: {
  /** What it draws: the summit, the party and the words (a hike's, or a past hike's). */
  view: SummitView;
  card: ScoreCard;
  /** Hike Abandoned (the hike ended early). */
  abandoned: boolean;
  /** An older save: "Counted from when scoring arrived". */
  partial?: boolean;
  /** NEW HIKE, or TRY AGAIN on Hike Abandoned. */
  onNewHike?(): void;
  onTitle(): void;
  /** Close the screen instead of MAIN MENU: back to the hike (debug), or to Past Hikes. */
  onClose?(): void;
  closeLabel?: string;
  /**
   * The hike graph's history and when the hike ended (54, section 9.2): 📈
   * HOW THE HIKE WENT opens it. No button when there's no history.
   */
  graph?: HikeGraph | undefined;
  /** TRAIL RECAP (80, section 1.2): plays the recap again, over the score. None without a record. */
  onRecap?: (() => void) | undefined;
  /**
   * The golden and prismatic caps the hike paid (55, section 9.2): the strip
   * under the board, and (when it just paid) the caps flying to the wallet.
   */
  caps?: CapsOnBoard | undefined;
  /** A hike's own end (68, section 5): the busy marker is kept while it's up. */
  guarded?: boolean;
  /** It closed the game last time: its reduced-motion form, and the "picked up" note. */
  pickedUp?: boolean;
}) {
  const phone = useIsPhone();
  const reduced = useReducedMotion() || pickedUp;
  useBusy('summit', guarded, { finishes: true });
  const [graphOpen, setGraphOpen] = useState(false);
  const look: SummitLook = abandoned ? 'abandoned' : view.look;
  // Black Diamond's board (54, section 7.2): rows climbed and two plain rows, no letters.
  const bd = view.blackDiamond;
  const lines = useMemo(() => (bd ? blackDiamondRows(bd) : card.rows), [bd, card.rows]);
  // Co-op's columns (72, section 8; 92, section 2): on the lettered board only.
  const coop = bd ? undefined : view.coop;
  const [side, setSide] = useState<BoardSide>('player');
  const cols = side === 'hiker' && coop?.hikers ? coop.hikers : coop?.players;
  const stamp = bd ? blackDiamondStamp(bd, abandoned) : null;
  const TL = useMemo(() => timelineFor(abandoned, lines.length), [abandoned, lines.length]);
  const great = bd ? !abandoned : !abandoned && ['P+', 'P', 'A+', 'A'].includes(card.overall);
  const { title, sub, difficulty } = summitWords(view, abandoned);
  /** Even the end state failed to show: the safe board instead. */
  const [failed, setFailed] = useState(false);
  const forced = useForceSafeBoard();
  // The leader plants the pass's flag (55-medium-fixes-caps-and-the-shop.md, section 18.2).
  const { active } = usePasses();
  const flagId = equippedFlag(active);
  const leader = view.party[0] ? spriteOf(view.party[0]).color : null;
  // An animated leader's color moves on the Party Color flag (56, section 19.5).
  const leaderId = view.party[0]?.colorId;
  const passColor = active?.color;
  const flagLook = useMemo(
    () =>
      leader
        ? flagLookOf(flagId, flagColors(passColor ? { color: passColor } : null, leader, leaderId))
        : undefined,
    [flagId, leader, leaderId, passColor],
  );
  const flag = flagLook?.cloth;
  const flagAt = reduced ? undefined : flagLook?.at;

  // The music: the summit's piece, or Hike Abandoned's silence (Claude's call).
  useMusic(abandoned ? { place: 'over' } : { place: 'summit' });

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const overallRef = useRef<HTMLDivElement>(null);
  /** The full-length bonus's line (54, section 3.2): it shows with the overall. */
  const bonusRef = useRef<HTMLDivElement>(null);
  /** Black Diamond's big number, and its NEW BEST or BLACK DIAMOND SUMMIT stamp. */
  const climbedRef = useRef<HTMLSpanElement>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  const partyRef = useRef<HTMLDivElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLDivElement>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const capsRef = useRef<HTMLDivElement>(null);
  const walletRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  /** Skipping moves the clock forward by this much. */
  const offset = useRef(0);
  const start = useRef(0);

  useLayoutEffect(() => {
    const cv = canvas.current;
    const root = stage.current;
    if (!cv || !root) return;
    const letters = [...(titleRef.current?.querySelectorAll<HTMLElement>('[data-letter]') ?? [])];
    const rows = [...(boardRef.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
    const played = new Set<string>();
    const once = (key: string, id: string | null) => {
      if (played.has(key)) return;
      played.add(key);
      if (id) sfx(id);
    };
    let last = 0;
    let raf = 0;
    start.current = performance.now();
    // The caps strip sits under the board; its caps fly to the wallet after the overall.
    // Pass and play's wider board: the strip keeps the usual board's width, clear of the party.
    if (boardRef.current && capsRef.current)
      placeUnder(
        boardRef.current,
        capsRef.current,
        buttonsRef.current,
        cols ? STRIP_WIDTH : undefined,
      );
    const capsMove = caps
      ? capsFlight(
          root,
          { strip: capsRef.current, wallet: walletRef.current, flying: flyRef.current },
          caps,
          { stripAt: TL.overall + FLIGHT.stripAfter, flyAt: TL.overall + FLIGHT.flyAfter },
        )
      : null;

    const apply = (t: number, quiet: boolean) => {
      const play = (key: string, id: string) => once(key, quiet ? null : id);
      // The title drops in letter by letter, falling and bouncing.
      letters.forEach((el, i) => {
        const at = TL.title + i * TL.letterGap;
        const u = clamp((t - at) / 0.45, 0, 1);
        if (u <= 0) {
          el.style.opacity = '0';
          return;
        }
        const y =
          u < 0.7
            ? -260 * (1 - u / 0.7) ** 2
            : -26 * Math.sin(((u - 0.7) / 0.3) * Math.PI) * (1 - (u - 0.7) / 0.3);
        el.style.opacity = '1';
        el.style.transform = `translateY(${y.toFixed(1)}px)`;
      });
      const title = titleRef.current;
      if (title) {
        const landed = t > TL.title + letters.length * TL.letterGap + 0.5;
        title.toggleAttribute('data-shine', !abandoned && landed && !reduced);
        title.toggleAttribute('data-glitch', abandoned && t > TL.title + 1 && !reduced);
      }
      if (subRef.current) subRef.current.style.opacity = String(clamp((t - TL.sub) / 0.5, 0, 1));
      const bu = smooth(clamp((t - TL.board) / 0.5, 0, 1));
      if (boardRef.current) {
        boardRef.current.style.opacity = String(bu);
        boardRef.current.style.transform = `translateY(${(1 - bu) * 60}px)`;
      }
      if (t > TL.top) play('flag', 'score.flag');
      // Black Diamond: the rows climbed count up as the board arrives.
      if (bd && climbedRef.current) {
        const cu = clamp((t - TL.board - 0.2) / BALANCE_ROW.count, 0, 1);
        climbedRef.current.textContent = String(Math.round(bd.climbed * smooth(cu)));
        if (cu > 0) play('climbed', 'score.count');
      }
      // Each row: its name types out, its number counts up, its letter stamps in.
      lines.forEach((row, i) => {
        const el = rows[i];
        if (!el) return;
        const t0 = TL.rows + i * TL.rowGap;
        const nu = clamp((t - t0) / BALANCE_ROW.name, 0, 1);
        const chars = Math.round(row.name.length * nu);
        const name = el.querySelector<HTMLElement>('[data-name]');
        if (name) {
          name.textContent = row.name.slice(0, chars).toUpperCase();
          name.toggleAttribute('data-typing', nu > 0 && nu < 1);
        }
        if (chars > 0) play(`type-${i}-${chars}`, 'score.type');
        const cu = clamp((t - t0 - BALANCE_ROW.name) / BALANCE_ROW.count, 0, 1);
        const value = el.querySelector<HTMLElement>('[data-value]');
        if (value) {
          value.style.opacity = cu > 0 ? '1' : '0';
          value.textContent = cu > 0 ? countUp(row.shown, cu) : '';
        }
        if (cu > 0) play(`count-${i}`, 'score.count');
        // Co-op: each column's number and bar come in with the party's, and
        // the party's bar after them. On the row, so the switch keeps them.
        if (cols) {
          const su = clamp(
            (t - t0 - BALANCE_ROW.name - BALANCE_ROW.count) / BALANCE_ROW.stack,
            0,
            1,
          );
          el.style.setProperty('--in', String(cu));
          el.style.setProperty('--stack', String(smooth(su)));
        }
        const on = t >= t0 + BALANCE_ROW.stamp && row.letter !== null;
        el.querySelector('[data-grade]')?.toggleAttribute('data-on', on);
        if (on)
          play(
            `stamp-${i}`,
            row.letter === 'P' || row.letter === 'P+' ? 'score.stampP' : 'score.stamp',
          );
      });
      if (bonusRef.current) bonusRef.current.style.opacity = t > TL.overall - 0.3 ? '1' : '0';
      if (overallRef.current) {
        overallRef.current.style.opacity = t > TL.overall - 0.3 ? '1' : '0';
        const on = t >= TL.overall;
        overallRef.current.querySelector('[data-grade]')?.toggleAttribute('data-on', on);
        if (on) {
          play('overall', 'score.overall');
          if (!quiet && !reduced && !played.has('shake')) {
            played.add('shake');
            root.removeAttribute('data-shake');
            void root.offsetWidth;
            root.setAttribute('data-shake', '');
          }
          played.add('shake');
        }
      }
      if (stampRef.current) {
        const on = t >= TL.overall + 0.25;
        stampRef.current.toggleAttribute('data-on', on);
        if (on) play('stamp', 'score.stampP');
      }
      if (great && !reduced && t > TL.overall + 0.1) play('fireworks', 'score.fireworks');
      if (partyRef.current)
        partyRef.current.style.opacity = String(clamp((t - TL.party) / 0.6, 0, 1));
      if (buttonsRef.current) {
        const bu2 = clamp((t - TL.end) / 0.4, 0, 1);
        buttonsRef.current.style.opacity = String(bu2);
        buttonsRef.current.style.pointerEvents = bu2 > 0 ? 'auto' : 'none';
        if (bu2 > 0 && !played.has('focus')) {
          played.add('focus');
          firstButton.current?.focus();
        }
      }
      if (skipRef.current) skipRef.current.style.opacity = t < TL.overall ? '0.55' : '0';
      // A jump to the end (a skip, reduced motion) lands every cap at once.
      capsMove?.(quiet && t >= TL.end ? Infinity : t, quiet);
    };

    // A frame that throws jumps to the end and stops drawing (the canvas keeps its last frame).
    let scene: SummitScene | null = null;
    const guard = guardFrames({
      apply,
      draw: (t) => scene?.draw(t),
      end: TL.end,
      onCrash: (error) => recordCrash('frame', error),
      onFail: () => setFailed(true),
    });
    try {
      scene = createSummitScene(cv, {
        look,
        party: view.party.map(spriteOf),
        timeline: TL,
        fireworks:
          great && !reduced ? (!bd && card.overall.startsWith('P') ? 'holo' : 'gold') : null,
        ...(flag ? { flag } : {}),
        ...(flagAt ? { flagAt } : {}),
      });
    } catch (error) {
      guard.crash(error);
      return;
    }

    if (reduced) {
      // The end at once: the scene still, every row stamped, no shake and no fireworks.
      guard.run(TL.end + 1, true);
      return;
    }
    const frame = (now: number) => {
      const t = summitClock(now, start.current, offset.current);
      // A skip jumps the clock: what it jumps over happens without its sounds.
      if (!guard.run(t, t - last > 0.5)) return;
      last = t;
      if (t < TL.end + 60) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // The screen is drawn once for its state and card (and the pass's flag).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, TL, reduced, flag, flagAt]);

  // Any click or key skips to the end.
  const skip = () => {
    const t = summitClock(performance.now(), start.current, offset.current);
    if (t < TL.end) offset.current += TL.end - t;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') return;
      const t = summitClock(performance.now(), start.current, offset.current);
      if (t >= TL.end) return;
      e.preventDefault();
      skip();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [TL]);

  const ended = (h: PastHiker) =>
    h.left
      ? 'LEFT THE HIKE'
      : !abandoned
        ? 'REACHED THE TOP'
        : view.cashedOut
          ? 'CASHED OUT'
          : 'PASSED OUT';

  // Debug: FORCE SAFE BOARD throws here, for the error boundary to catch.
  if (forced) throw new Error('FORCE SAFE BOARD (debug)');
  if (failed)
    return (
      <SafeBoard
        card={card}
        blackDiamond={bd}
        abandoned={abandoned}
        title={title}
        sub={sub}
        difficulty={difficulty}
        partial={partial}
        onNewHike={onNewHike}
        onTitle={onTitle}
        onClose={onClose}
        graph={graph}
        onRecap={onRecap}
        party={view.party}
        caps={caps}
        coop={coop}
      />
    );

  /** The party's one grade. */
  const overall = (
    <div ref={overallRef} className={styles.overall}>
      <div className={styles.overallLabel}>
        {abandoned ? 'FINAL GRADE' : 'OVERALL'}
        <small>ON {difficulty}</small>
      </div>
      <div
        className={`${styles.grade} ${styles.big}`}
        data-grade
        data-letter={gradeKey(abandoned ? 'F' : card.overall)}
        aria-label={`Overall: ${card.overall}`}
      >
        {card.overall}
      </div>
    </div>
  );

  return (
    <div
      ref={stage}
      className={styles.screen}
      data-look={abandoned ? 'abandoned' : 'summit'}
      role="dialog"
      aria-modal="true"
      aria-label={abandoned ? 'Hike abandoned' : 'Summit reached'}
      onClick={skip}
    >
      <canvas ref={canvas} className={styles.art} width={320} height={200} aria-hidden="true" />
      {abandoned && <div className={styles.scan} aria-hidden="true" />}
      {pickedUp && <PickedUpNote timed className={styles.pickedUp} />}
      <h1 ref={titleRef} className={styles.title} aria-label={title}>
        {[...title].map((ch, i) =>
          ch === ' ' ? (
            <span key={i} className={styles.space} />
          ) : (
            <span key={i} data-letter aria-hidden="true">
              {ch}
            </span>
          ),
        )}
      </h1>
      <div ref={subRef} className={styles.sub}>
        {sub}
      </div>
      <div
        ref={boardRef}
        className={styles.board}
        data-black-diamond={bd ? '' : undefined}
        data-coop={cols?.length}
        data-touch={(phone && !!cols) || undefined}
        data-few={phone && cols && cols.length > 2 ? '' : undefined}
      >
        {cols && <CoopHead cols={cols} side={side} onSide={coop?.hikers ? setSide : undefined} />}
        {bd && (
          <>
            {stamp && (
              <div ref={stampRef} className={styles.bdStamp} data-kind={stamp.kind}>
                {stamp.text}
              </div>
            )}
            <div className={styles.bdTop}>
              <span ref={climbedRef} className={styles.bdNum} aria-label={String(bd.climbed)}>
                {bd.climbed}
              </span>
              <span className={styles.bdLab}>ROWS CLIMBED</span>
            </div>
            <div className={styles.bdLine}>
              <TrailLine
                tone="dark"
                width={760}
                height={96}
                climbed={bd.climbed}
                of={bd.of}
                labels={bd.labels}
                best={bd.best}
                {...(abandoned ? {} : { walked: GOLD })}
              />
            </div>
          </>
        )}
        {lines.map((row) => (
          <div
            key={row.id}
            className={styles.row}
            data-row
            data-shares={cols && rowShares(cols, row.id as RowId) ? '' : undefined}
            style={cols ? COUNT_IN : undefined}
          >
            <div className={styles.name}>
              <span data-name aria-hidden="true" />
              <span className={styles.sr}>{row.name}</span>
            </div>
            {cols ? (
              <PartyCell cols={cols} row={row.id as RowId}>
                <div className={styles.value} data-value data-penalty={row.penalty || undefined} />
              </PartyCell>
            ) : (
              <div className={styles.value} data-value data-penalty={row.penalty || undefined} />
            )}
            <div
              className={styles.grade}
              data-grade
              data-letter={gradeKey(row.letter)}
              aria-label={row.letter ? `${row.shown}, ${row.letter}` : row.shown}
            >
              {row.letter ?? ''}
            </div>
            {cols && <CoopCells cols={cols} row={row.id as RowId} />}
          </div>
        ))}
        {!bd && card.bonus ? (
          <div ref={bonusRef} className={styles.bonus}>
            FULL LENGTH +{Math.round(card.bonus)}
          </div>
        ) : null}
        {bd ? (
          // No grades: where the overall sits, the level (54, section 7.2).
          <div
            ref={overallRef}
            className={`${styles.overall} ${styles.bdOn}`}
            // Endless's longer line, a size smaller so it stays on one line.
            data-long={bd.loop ? true : undefined}
          >
            {blackDiamondOn(bd)}
          </div>
        ) : cols ? (
          <CoopFoot side={side}>{overall}</CoopFoot>
        ) : (
          overall
        )}
        {partial && <p className={styles.partial}>Counted from when scoring arrived</p>}
      </div>
      {caps && <CapsStrip earned={caps.earned} daily={caps.daily} stripRef={capsRef} />}
      {caps?.before && (
        <CapsWallet
          before={caps.before}
          earned={paidOnBoard(caps)}
          walletRef={walletRef}
          flyRef={flyRef}
        />
      )}
      <div ref={partyRef} className={styles.party}>
        {view.party.map((h) => (
          <div key={h.id} style={{ '--c': h.color } as CSSProperties}>
            <span className={styles.faceBox}>
              <HikerPortrait art="list" hikerId={h.id} className={styles.face} />
              {/* An animated player color moves round the circle (56, section 19.5). */}
              {h.colorId && playerColor(h.colorId).look && (
                <PlayerRing colorId={h.colorId} width={4} />
              )}
            </span>
            {h.name.toUpperCase()}
            <small>{ended(h)}</small>
          </div>
        ))}
      </div>
      <div ref={buttonsRef} className={styles.buttons} onClick={(e) => e.stopPropagation()}>
        {!!graph?.history.length && (
          <button
            type="button"
            className={`${styles.alt} ${styles.graph}`}
            data-graph-button=""
            onClick={() => setGraphOpen(true)}
          >
            {GRAPH_WORDS.button}
          </button>
        )}
        {onRecap && (
          <button
            type="button"
            className={`${styles.alt} ${styles.graph}`}
            data-recap-button=""
            onClick={onRecap}
          >
            {RECAP_BUTTON}
          </button>
        )}
        {onNewHike && (
          <button ref={firstButton} type="button" onClick={onNewHike}>
            {abandoned ? 'TRY AGAIN' : 'NEW HIKE'}
          </button>
        )}
        {onClose ? (
          // Debug: the screen is over the hike, so the way out is back to it (or to Past Hikes).
          <button ref={firstButton} type="button" className={styles.alt} onClick={onClose}>
            {closeLabel}
          </button>
        ) : (
          <button
            ref={onNewHike ? undefined : firstButton}
            type="button"
            className={styles.alt}
            onClick={onTitle}
          >
            MAIN MENU
          </button>
        )}
      </div>
      <div ref={skipRef} className={styles.skip} aria-hidden="true">
        {press(false, phone).toUpperCase()} TO SKIP
      </div>
      {graphOpen && graph && (
        <HikeGraphWindow
          history={graph.history}
          party={view.party}
          ended={graph.ended}
          onClose={() => setGraphOpen(false)}
        />
      )}
    </div>
  );
}
