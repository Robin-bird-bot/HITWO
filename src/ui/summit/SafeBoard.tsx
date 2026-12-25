/**
 * The end screen's safe board (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 1.5): if the summit screen ever fails, the score still shows. The
 * plain board (the title, the rows, their letters and the overall), the note
 * and the buttons, in the summit board's look, with no canvas and no
 * animation. The music still plays.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useMusic } from '../../audio/useMusic';
import type { ScoreCard } from '../../engine/score';
import type { PastHiker } from '../../store/pastHikes';
import { GRAPH_WORDS } from '../hikeGraph/graphWords';
import { HikeGraphWindow } from '../hikeGraph/HikeGraphWindow';
import type { HikeGraph } from '../hikeGraph/graphLayout';
import { TrailLine } from '../levels/TrailLine';
import {
  blackDiamondOn,
  blackDiamondRows,
  blackDiamondStamp,
  gradeKey,
  type BlackDiamondView,
  type CoopSides,
} from './summitParty';
import { rowShares } from '../../engine/coopScore';
import { useIsPhone } from '../app/device';
import type { BoardSide } from '../coop/coopWords';
import { CapsStrip, type CapsOnBoard } from './CapsEarned';
import { CoopCells, CoopFoot, CoopHead, PartyCell } from './CoopBoard';
import { placeUnder } from './capsFlight';
import { RECAP_BUTTON } from '../recap/recapPlan';
import styles from './SummitScreen.module.css';

export const SAFE_NOTE =
  "The summit's animation hit a snag, so here's your score. It's saved in Gallery → Past Hikes.";

export function SafeBoard({
  card,
  blackDiamond: bd,
  abandoned,
  title,
  sub,
  difficulty,
  partial = false,
  onNewHike,
  onTitle,
  onClose,
  closeLabel = 'BACK TO THE HIKE',
  graph,
  onRecap,
  party = [],
  caps,
  coop,
}: {
  /** Null only if even the score failed: the title, the note and the buttons. */
  card: ScoreCard | null;
  /** A Black Diamond hike: the same lines as its board (54, section 7.2). */
  blackDiamond?: BlackDiamondView | undefined;
  abandoned: boolean;
  title: string;
  sub?: string | undefined;
  difficulty: string;
  partial?: boolean | undefined;
  onNewHike?: (() => void) | undefined;
  onTitle(): void;
  onClose?: (() => void) | undefined;
  /** The close button's words, as on the summit screen (BACK in a Past Hikes replay). */
  closeLabel?: string;
  /** The hike graph (54, section 9.2): its button shows when there's a history. */
  graph?: HikeGraph | undefined;
  /** TRAIL RECAP (80, section 1.2), when the hike has a trail record. */
  onRecap?: (() => void) | undefined;
  /** The party, for the graph's legend. */
  party?: readonly PastHiker[] | undefined;
  /** The golden and prismatic caps the hike paid (55, section 9.2): the strip, still. */
  caps?: CapsOnBoard | undefined;
  /** Co-op (72, section 8; 92, section 2): the board's columns. */
  coop?: CoopSides | undefined;
}) {
  useMusic(abandoned ? { place: 'over' } : { place: 'summit' });
  const [graphOpen, setGraphOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (boardRef.current && stripRef.current)
      placeUnder(boardRef.current, stripRef.current, buttonsRef.current);
  });
  return (
    <div
      className={styles.screen}
      data-look={abandoned ? 'abandoned' : 'summit'}
      data-safe=""
      role="dialog"
      aria-modal="true"
      aria-label={abandoned ? 'Hike abandoned' : 'Summit reached'}
    >
      <h1 className={styles.title} aria-label={title}>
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
      {sub && <div className={styles.sub}>{sub}</div>}
      <p className={styles.note}>{SAFE_NOTE}</p>
      {bd && <SafeBlackDiamond bd={bd} abandoned={abandoned} boardRef={boardRef} />}
      {card && !bd && (
        <ScoreBoard
          card={card}
          abandoned={abandoned}
          difficulty={difficulty}
          partial={partial}
          boardRef={boardRef}
          coop={coop}
        />
      )}
      {caps && <CapsStrip earned={caps.earned} daily={caps.daily} stripRef={stripRef} still />}
      <div ref={buttonsRef} className={styles.buttons}>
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
          // The way on is first, and focused (as on the real screen once it ends).
          <button type="button" autoFocus onClick={onNewHike}>
            {abandoned ? 'TRY AGAIN' : 'NEW HIKE'}
          </button>
        )}
        {onClose ? (
          <button type="button" className={styles.alt} onClick={onClose}>
            {closeLabel}
          </button>
        ) : (
          <button type="button" className={styles.alt} autoFocus={!onNewHike} onClick={onTitle}>
            MAIN MENU
          </button>
        )}
      </div>
      {graphOpen && graph && (
        <HikeGraphWindow
          history={graph.history}
          party={party}
          ended={graph.ended}
          onClose={() => setGraphOpen(false)}
        />
      )}
    </div>
  );
}

/** The board itself, still: the seven rows with their letters, and the overall. */
export function ScoreBoard({
  card,
  abandoned = false,
  difficulty,
  partial = false,
  boardRef,
  coop,
}: {
  card: ScoreCard;
  abandoned?: boolean;
  difficulty: string;
  partial?: boolean;
  boardRef?: RefObject<HTMLDivElement>;
  coop?: CoopSides | undefined;
}) {
  const phone = useIsPhone();
  const [side, setSide] = useState<BoardSide>('player');
  const cols = side === 'hiker' && coop?.hikers ? coop.hikers : coop?.players;
  const overall = (
    <div className={styles.overall}>
      <div className={styles.overallLabel}>
        {abandoned ? 'FINAL GRADE' : 'OVERALL'}
        <small>ON {difficulty}</small>
      </div>
      <div
        className={`${styles.grade} ${styles.big}`}
        data-grade
        data-on=""
        data-letter={gradeKey(abandoned ? 'F' : card.overall)}
        aria-label={`Overall: ${card.overall}`}
      >
        {card.overall}
      </div>
    </div>
  );
  return (
    <div
      ref={boardRef}
      className={styles.board}
      data-coop={cols?.length}
      data-touch={(phone && !!cols) || undefined}
      data-few={phone && cols && cols.length > 2 ? '' : undefined}
    >
      {cols && <CoopHead cols={cols} side={side} onSide={coop?.hikers ? setSide : undefined} />}
      {card.rows.map((row) => (
        <div
          key={row.id}
          className={styles.row}
          data-row={row.id}
          data-shares={cols && rowShares(cols, row.id) ? '' : undefined}
        >
          <div className={styles.name}>{row.name.toUpperCase()}</div>
          {cols ? (
            <PartyCell cols={cols} row={row.id}>
              <div className={styles.value} data-penalty={row.penalty || undefined}>
                {row.shown}
              </div>
            </PartyCell>
          ) : (
            <div className={styles.value} data-penalty={row.penalty || undefined}>
              {row.shown}
            </div>
          )}
          <div
            className={styles.grade}
            data-grade
            data-on=""
            data-letter={gradeKey(row.letter)}
            aria-label={row.letter ? `${row.shown}, ${row.letter}` : row.shown}
          >
            {row.letter ?? ''}
          </div>
          {cols && <CoopCells cols={cols} row={row.id} />}
        </div>
      ))}
      {card.bonus ? (
        <div className={styles.bonus} style={{ opacity: 1 }}>
          FULL LENGTH +{Math.round(card.bonus)}
        </div>
      ) : null}
      {cols ? <CoopFoot side={side}>{overall}</CoopFoot> : overall}
      {partial && <p className={styles.partial}>Counted from when scoring arrived</p>}
    </div>
  );
}

/** Black Diamond's board, still: the rows climbed, the trail line, the two rows and the stamp. */
function SafeBlackDiamond({
  bd,
  abandoned,
  boardRef,
}: {
  bd: BlackDiamondView;
  abandoned: boolean;
  boardRef: RefObject<HTMLDivElement>;
}) {
  const stamp = blackDiamondStamp(bd, abandoned);
  return (
    <div ref={boardRef} className={styles.board} data-black-diamond="">
      {stamp && (
        <div className={styles.bdStamp} data-kind={stamp.kind} data-on="">
          {stamp.text}
        </div>
      )}
      <div className={styles.bdTop}>
        <span className={styles.bdNum}>{bd.climbed}</span>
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
          {...(abandoned ? {} : { walked: '#E9B44C' })}
        />
      </div>
      {blackDiamondRows(bd).map((row) => (
        <div key={row.id} className={styles.row} data-row={row.id}>
          <div className={styles.name}>{row.name.toUpperCase()}</div>
          <div className={styles.value}>{row.shown}</div>
          <div className={styles.grade} data-letter="none" />
        </div>
      ))}
      <div className={`${styles.overall} ${styles.bdOn}`}>{blackDiamondOn(bd)}</div>
    </div>
  );
}
