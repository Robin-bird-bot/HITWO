/**
 * Past Hikes (51-past-hikes-pop-up-shops-and-trail-signs.md, section 1.3;
 * mock-up docs/mockups/dec6-evening/past-hikes.png): the Gallery's fourth
 * tile. A full-size parchment window with the pass's finished hikes on the
 * left, newest first, and the picked hike's board on the right, in the
 * summit board's look.
 *
 * - **A row:** the date, SUMMIT REACHED or HIKE ABANDONED, the difficulty,
 *   days and biomes, the party's portraits in their colors, the golden caps
 *   it earned (55-medium-fixes-caps-and-the-shop.md, section 9.2), the overall.
 * - **The board:** the title and `{PEAK} · DAY {n} · {DATE}`, the seven rows
 *   with their letters, OVERALL on the difficulty, "Saved the moment the
 *   hike ended." and ▶ WATCH THE SUMMIT AGAIN (or THE END).
 * - **WATCH … AGAIN** plays the end screen from the record, with BACK.
 * - Older records kept on this device (from before Past Hikes) sit at the
 *   bottom, under their own header, with their board only.
 * - ↑ ↓ pick a row; Esc goes back to the chooser.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { browserStorage } from '../../store/autosave';
import type { TrailPass } from '../../store/passes';
import { HISTORY_KEY, olderHikes, type PastHike } from '../../store/pastHikes';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { HikeGraphWindow } from '../hikeGraph/HikeGraphWindow';
import { GRAPH_WORDS } from '../hikeGraph/graphWords';
import { Cap } from '../parchment/Cap';
import { ParchWindow } from '../parchment/ParchWindow';
import { Tri } from '../icons/Tri';
import { pastEarned } from '../summit/capsWords';
import { recapOfPast } from '../recap/recapAbout';
import { RecapBoundary } from '../recap/RecapBoundary';
import { hasRecap, RECAP_BUTTON } from '../recap/recapPlan';
import { TrailRecap } from '../recap/TrailRecap';
import { SafeBoard } from '../summit/SafeBoard';
import { SummitBoundary } from '../summit/SummitBoundary';
import { TrailLine } from '../levels/TrailLine';
import {
  blackDiamondOn,
  blackDiamondStamp,
  gradeKey,
  summitViewOfHike,
  summitWords,
  type BlackDiamondView,
} from '../summit/summitParty';
import { SummitScreen } from '../summit/SummitScreen';
import {
  canWatch,
  cardOf,
  pastDate,
  pastLine,
  pastCustom,
  pastResult,
  pastSub,
  watchLabel,
} from './pastHikesWords';
import { LevelMark } from '../levels/LevelMark';
import { coopWithLine } from '../coop/coopWords';
import { LEFT_EARLY } from '../online/onlineWords';
import styles from './PastHikes.module.css';

const BOX = { left: 100, top: 60, width: 1400, height: 880 } as const;

/** The device's older list, read where storage is on. */
function readHistory(): unknown {
  try {
    return JSON.parse(browserStorage()?.getItem(HISTORY_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function PastHikesWindow({
  pass,
  passes,
  onBack,
  onClose,
}: {
  pass: TrailPass;
  /** Every pass on this computer: an older record shows only if none of them has it. */
  passes: readonly TrailPass[];
  /** Esc: back to the chooser. */
  onBack(): void;
  onClose(): void;
}) {
  const hikes = pass.record.pastHikes;
  const older = useMemo(() => {
    const seeds = new Set(passes.flatMap((p) => p.record.pastHikes.map((h) => h.seed)));
    return olderHikes(readHistory(), seeds);
  }, [passes]);
  const all = useMemo(() => [...hikes, ...older], [hikes, older]);
  const [at, setAt] = useState(0);
  const [watching, setWatching] = useState<PastHike | null>(null);
  /** The hike whose graph is open (54, section 9.2). */
  const [graphOf, setGraphOf] = useState<PastHike | null>(null);
  /** The hike whose trail recap is playing (80, section 1.2). */
  const [recapOf, setRecapOf] = useState<PastHike | null>(null);
  const recap = useMemo(() => recapOf && recapOfPast(recapOf), [recapOf]);
  const list = useRef<HTMLDivElement>(null);
  const picked = all[Math.min(at, all.length - 1)];

  // ↑ ↓ pick a row (not while the end screen plays or the graph is open).
  useEffect(() => {
    if (watching || graphOf || recapOf) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      setAt((i) => Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [watching, graphOf, recapOf, all.length]);
  // The picked row scrolls into view.
  useEffect(() => {
    list.current?.querySelector('[data-on]')?.scrollIntoView?.({ block: 'nearest' });
  }, [at]);

  const row = (h: PastHike, i: number) => {
    const { month, day } = pastDate(h);
    const custom = pastCustom(h);
    return (
      <button
        key={h.seed}
        type="button"
        className={styles.row}
        data-on={i === at || undefined}
        aria-pressed={i === at}
        data-past-row={h.seed}
        onClick={() => setAt(i)}
      >
        <span className={styles.when}>
          {month}
          <b>{day}</b>
        </span>
        <span className={styles.mid}>
          <span className={styles.res} data-k={h.summit ? 'summit' : 'over'}>
            {pastResult(h)}
          </span>
          {custom ? (
            <span className={styles.customRow}>
              <span
                className={styles.customChip}
                data-past-custom={custom.chip}
                data-daily={custom.daily || undefined}
              >
                {!custom.daily && <LevelMark level="custom" size={11} />}
                {custom.chip}
              </span>
              {custom.preset && <span className={styles.preset}>{custom.preset}</span>}
              <span className={styles.line}>{pastLine(h)}</span>
            </span>
          ) : (
            <span className={styles.line}>{pastLine(h)}</span>
          )}
          {/* Pass and play (72, section 8): who it was played with. */}
          {h.coopWith && (
            <span className={styles.coopWith} data-past-coop="">
              {coopWithLine(h.coopWith)}
              {h.leftEarly && ` · ${LEFT_EARLY}`}
            </span>
          )}
          {h.party.length > 0 && (
            <span className={styles.party}>
              {h.party.map((p) => (
                <HikerPortrait
                  key={p.id}
                  art="list"
                  hikerId={p.id}
                  className={styles.face}
                  style={{ '--c': p.color } as CSSProperties}
                />
              ))}
            </span>
          )}
        </span>
        {h.earned && (
          <span
            className={styles.earned}
            data-past-earned={h.earned.gold}
            title={`${h.earned.gold} golden caps`}
          >
            <Cap kind="gold" size={20} />
            {pastEarned(h.earned.gold)}
          </span>
        )}
        {/* Kept going past the summit (56, section 15.4). */}
        {h.blackDiamond?.loop && (
          <span className={styles.endlessChip}>ENDLESS · LOOP {h.blackDiamond.loop}</span>
        )}
        {h.blackDiamond ? (
          <BlackDiamondBadge climbed={h.blackDiamond.climbed} old={h.trail !== 2} />
        ) : (
          <Grade letter={h.card.overall} abandoned={!h.summit} />
        )}
      </button>
    );
  };

  return (
    <>
      <ParchWindow
        kicker={`GALLERY · ${pass.name.toUpperCase()}`}
        kickerColor="#B5533C"
        title="Past Hikes"
        box={BOX}
        holdEscape={!!watching || !!graphOf || !!recapOf}
        onEscape={onBack}
        onClose={onClose}
      >
        {all.length === 0 ? (
          <p className={styles.empty}>
            No finished hikes yet. Reach the summit, and it’ll be here.
          </p>
        ) : (
          <div className={styles.wrap}>
            <div ref={list} className={styles.list}>
              {hikes.map((h, i) => row(h, i))}
              {older.length > 0 && (
                <>
                  <span className={styles.older}>ON THIS DEVICE, FROM BEFORE PAST HIKES</span>
                  {older.map((h, i) => row(h, hikes.length + i))}
                </>
              )}
            </div>
            {picked && (
              <Board
                hike={picked}
                onWatch={() => setWatching(picked)}
                onGraph={() => setGraphOf(picked)}
                onRecap={() => setRecapOf(picked)}
              />
            )}
          </div>
        )}
      </ParchWindow>
      {recap && (
        <RecapBoundary onFail={() => setRecapOf(null)}>
          <TrailRecap {...recap} again onDone={() => setRecapOf(null)} />
        </RecapBoundary>
      )}
      {watching && <Replay hike={watching} onBack={() => setWatching(null)} />}
      {graphOf?.history?.length ? (
        <HikeGraphWindow
          history={graphOf.history}
          party={graphOf.party}
          ended={graphOf.ended}
          onClose={() => setGraphOf(null)}
        />
      ) : null}
    </>
  );
}

/** A letter chip in the summit's grade colors. */
function Grade({
  letter,
  abandoned = false,
  size,
}: {
  letter: string | null;
  abandoned?: boolean;
  size?: 'row' | 'big';
}) {
  return (
    <span
      className={styles.grade}
      data-letter={gradeKey(abandoned ? 'F' : letter)}
      data-size={size}
    >
      {letter ?? ''}
    </span>
  );
}

/** A Black Diamond hike's badge in place of a letter (54-game-text.md, "Past Hikes"). */
function BlackDiamondBadge({ climbed, old = false }: { climbed: number; old?: boolean }) {
  return (
    <span
      className={styles.bdBadge}
      title={`Rows climbed: ${climbed}${old ? ' (the old trail)' : ''}`}
      aria-label={`Rows climbed: ${climbed}${old ? ', on the old trail' : ''}`}
    >
      <b>
        <i aria-hidden="true">◆</i>
        {climbed}
      </b>
      <small>ROWS</small>
      {/* A try from before the Nightmare Lands (56, section 17.2). */}
      {old && <span className={styles.oldTrail}>OLD TRAIL</span>}
    </span>
  );
}

/** A Black Diamond hike's board (54, section 7.2; mock-up black-diamond-board.png). */
function BlackDiamondBoard({ bd, summit }: { bd: BlackDiamondView; summit: boolean }) {
  const stamp = blackDiamondStamp(bd, !summit);
  return (
    <>
      {stamp && (
        <span className={styles.bdStamp} data-kind={stamp.kind}>
          {stamp.text}
        </span>
      )}
      <div className={styles.bdTop}>
        <b>{bd.climbed}</b>
        <span>ROWS CLIMBED</span>
      </div>
      <div className={styles.bdLine}>
        <TrailLine
          width={706}
          height={96}
          climbed={bd.climbed}
          of={bd.of}
          labels={bd.labels}
          best={bd.best}
          {...(summit ? { walked: '#C99A2E' } : {})}
        />
      </div>
      <div className={styles.rows}>
        <div className={styles.r}>
          <span>CHALLENGES BEATEN</span>
          <i>{bd.beaten}</i>
        </div>
        <div className={styles.r}>
          <span>ITEMS CRAFTED</span>
          <i>{bd.crafted}</i>
        </div>
      </div>
      <div className={styles.bdOn}>{blackDiamondOn(bd)}</div>
    </>
  );
}

/** The picked hike's board, in the summit board's look. */
function Board({
  hike,
  onWatch,
  onGraph,
  onRecap,
}: {
  hike: PastHike;
  onWatch(): void;
  /** How the Hike Went: only for a hike that kept its history. */
  onGraph(): void;
  /** The trail recap: only for a hike that kept its record. */
  onRecap(): void;
}) {
  const bd = summitViewOfHike(hike).blackDiamond;
  return (
    <div className={styles.board} data-past-board={hike.seed}>
      <div className={styles.bh}>{pastResult(hike)}</div>
      <div className={styles.bs}>{pastSub(hike)}</div>
      {bd ? <BlackDiamondBoard bd={bd} summit={hike.summit} /> : <LetterBoard hike={hike} />}
      <div className={styles.note}>
        <span>Saved the moment the hike ended.</span>
        <span className={styles.acts}>
          {!!hike.history?.length && (
            <button type="button" className={styles.watch} data-graph-button="" onClick={onGraph}>
              {GRAPH_WORDS.button}
            </button>
          )}
          {hasRecap(hike.route) && (
            <button type="button" className={styles.watch} data-recap-button="" onClick={onRecap}>
              {RECAP_BUTTON}
            </button>
          )}
          {canWatch(hike) && (
            <button type="button" className={styles.watch} onClick={onWatch}>
              <Tri dir="right" /> {watchLabel(hike)}
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/** The seven lettered rows and the overall. */
function LetterBoard({ hike }: { hike: PastHike }) {
  return (
    <>
      <div className={styles.rows}>
        {hike.card.rows.map((r) => (
          <div key={r.id} className={styles.r}>
            <span>{r.name.toUpperCase()}</span>
            <i data-penalty={r.penalty || undefined}>{r.shown}</i>
            {r.letter ? (
              <Grade letter={r.letter} size="row" />
            ) : (
              <span className={styles.noGrade} />
            )}
          </div>
        ))}
      </div>
      {hike.card.bonus ? (
        <div className={styles.bonus}>FULL LENGTH +{Math.round(hike.card.bonus)}</div>
      ) : null}
      <div className={styles.ov}>
        <div>
          <b>{hike.summit ? 'OVERALL' : 'FINAL GRADE'}</b>
          <small>
            ON {hike.difficulty.toUpperCase()}
            {hike.fullLength ? ' · FULL LENGTH' : ''}
          </small>
        </div>
        <Grade letter={hike.card.overall} abandoned={!hike.summit} size="big" />
      </div>
    </>
  );
}

/** WATCH … AGAIN: the end screen from the record, with BACK (and Esc once it's over). */
function Replay({ hike, onBack }: { hike: PastHike; onBack(): void }) {
  const view = summitViewOfHike(hike);
  const card = cardOf(hike);
  const abandoned = !hike.summit;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  const { title, sub, difficulty } = summitWords(view, abandoned);
  // What it paid, still: nothing flies in a replay.
  const caps = hike.earned ? { earned: hike.earned } : undefined;
  return (
    <SummitBoundary
      fallback={
        <SafeBoard
          caps={caps}
          card={card}
          blackDiamond={view.blackDiamond}
          abandoned={abandoned}
          title={title}
          sub={sub}
          difficulty={difficulty}
          partial={hike.card.partial}
          onTitle={onBack}
          onClose={onBack}
          closeLabel="BACK"
          coop={view.blackDiamond ? undefined : view.coop}
        />
      }
    >
      <SummitScreen
        view={view}
        card={card}
        abandoned={abandoned}
        partial={hike.card.partial}
        caps={caps}
        onTitle={onBack}
        onClose={onBack}
        closeLabel="BACK"
      />
    </SummitBoundary>
  );
}
