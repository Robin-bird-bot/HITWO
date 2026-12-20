/**
 * How the Hike Went's table view (55-medium-fixes-caps-and-the-shop.md,
 * section 7; mock-ups docs/mockups/dec7c/results-table.png and
 * turn-by-turn.png).
 *
 * - **The results table:** a row a hiker (a big portrait in a ring of their
 *   color, and their name), a column a stat under a light brown head (the
 *   gold one for challenges passed), big numbers, and a crown over the most
 *   in each column (the fewest for injuries). ▶ shows the more columns, ◀
 *   comes back. Clicking a number opens it turn by turn.
 * - **Turn by turn:** `◀ All stats`, the stat's icon and "{Stat}, turn by
 *   turn"; a row a phase (nights faintly shaded), a column a hiker with that
 *   phase's change and the running total small beside it, the clicked
 *   hiker's column lit pale gold, and "What {name} did". It scrolls with its
 *   head row kept in place.
 */
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { asset } from '../../config/assets';
import { deviceLine, useIsPhone } from '../app/device';
import { Tri } from '../icons/Tri';
import type { PhaseSnap } from '../../engine/types';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { CAP_ICON } from '../infoboard/posters';
import type { GraphHiker } from './graphLayout';
import {
  GRAPH_WORDS,
  MAIN_STATS,
  MORE_STATS,
  STAT_LABEL,
  statName,
  turnTitle,
  whatTheyDid,
  type StatId,
} from './graphWords';
import { FEWEST, changeText, crownsOf, resultsOf, turnByTurn } from './tableLayout';
import styles from './ResultsTable.module.css';

const WOOD = asset('resources/wood.png');

/** Each stat's icon (cream on the brown heads). */
const ICONS: Partial<Record<StatId, IconName>> = {
  passed: 'flag',
  crafted: 'hammer',
  food: 'utensils',
  tiles: 'footprints',
  energy: 'zap',
  scavenges: 'search',
  watches: 'binoculars',
  lost: 'cloud',
};

export function StatIcon({ stat, size = 40 }: { stat: StatId; size?: number }) {
  if (stat === 'caps')
    return <img className={styles.pic} src={CAP_ICON} alt="" width={size} height={size} />;
  if (stat === 'resources') {
    return <img className={styles.pic} src={WOOD} alt="" width={size} height={size} />;
  }
  if (stat === 'injuries')
    return <InjuryDiamonds taken={1} limit={1} size={Math.round(size * 0.7)} />;
  return <Icon name={ICONS[stat] ?? 'star'} size={size} color="#F1EADB" strokeWidth={2.2} />;
}

/** A small gold crown over the best number. */
function Crown() {
  return (
    <svg className={styles.crown} width={26} height={16} viewBox="0 0 26 16" aria-hidden="true">
      <path
        d="M2 14 L2 4 L8 9 L13 2 L18 9 L24 4 L24 14 Z"
        fill="#E9B44C"
        stroke="#B8862E"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ResultsTable({
  history,
  hikers,
  more,
  onMore,
  onOpen,
}: {
  history: readonly PhaseSnap[];
  hikers: readonly GraphHiker[];
  /** The more columns are showing. */
  more: boolean;
  onMore(more: boolean): void;
  /** A number clicked: that stat, turn by turn, for that hiker. */
  onOpen(stat: StatId, hikerId: string): void;
}) {
  const stats = more ? MORE_STATS : MAIN_STATS;
  const phone = useIsPhone();
  const ids = useMemo(() => hikers.map((h) => h.id), [hikers]);
  const values = useMemo(() => resultsOf(history, ids, stats), [history, ids, stats]);
  return (
    <div className={styles.results} data-results="">
      <div className={styles.grid} style={{ '--cols': stats.length } as CSSProperties}>
        <div className={styles.corner}>
          {more && (
            <button
              type="button"
              className={styles.page}
              aria-label={GRAPH_WORDS.less}
              onClick={() => onMore(false)}
            >
              <Tri dir="left" />
            </button>
          )}
        </div>
        {stats.map((s) => (
          <div key={s} className={styles.head} data-gold={s === 'passed' ? '' : undefined}>
            <StatIcon stat={s} />
            <span>{STAT_LABEL[s]}</span>
          </div>
        ))}
        {hikers.map((h, row) => (
          <Row key={h.id} hiker={h}>
            {stats.map((s) => {
              const v = values[s][row] ?? null;
              const crowned = crownsOf(values[s], FEWEST.has(s))[row];
              return (
                <button
                  key={s}
                  type="button"
                  className={styles.cell}
                  data-gold={s === 'passed' ? '' : undefined}
                  data-stat={s}
                  data-hiker={h.id}
                  aria-label={`${h.name}: ${STAT_LABEL[s]} ${v ?? '—'}`}
                  onClick={() => onOpen(s, h.id)}
                >
                  {crowned && <Crown />}
                  <b>{v ?? '—'}</b>
                </button>
              );
            })}
          </Row>
        ))}
      </div>
      {!more && (
        <button
          type="button"
          className={styles.next}
          aria-label={GRAPH_WORDS.more}
          onClick={() => onMore(true)}
        >
          <Tri dir="right" />
        </button>
      )}
      <p className={styles.under}>{deviceLine(GRAPH_WORDS.crownNote, phone)}</p>
    </div>
  );
}

/** A hiker's name cell: the big portrait in their ring, and their name. */
function Row({ hiker, children }: { hiker: GraphHiker; children: ReactNode }) {
  return (
    <>
      <div className={styles.who}>
        <HikerPortrait
          art="list"
          hikerId={hiker.id}
          className={styles.face}
          style={{ '--c': hiker.color } as CSSProperties}
        />
        <span>{hiker.name}</span>
      </div>
      {children}
    </>
  );
}

export function TurnByTurn({
  history,
  hikers,
  stat,
  hikerId,
  onBack,
  onPick,
}: {
  history: readonly PhaseSnap[];
  hikers: readonly GraphHiker[];
  stat: StatId;
  /** The hiker whose number was clicked: their column lit, their notes at the end. */
  hikerId: string;
  onBack(): void;
  /** A hiker's head clicked: their column lit and notes shown instead. */
  onPick(hikerId: string): void;
}) {
  const ids = useMemo(() => hikers.map((h) => h.id), [hikers]);
  const rows = useMemo(
    () => turnByTurn(history, stat, ids, hikerId),
    [history, stat, ids, hikerId],
  );
  const clicked = hikers.find((h) => h.id === hikerId);
  const lit = ids.indexOf(hikerId);
  return (
    <div className={styles.turns} data-turns={stat}>
      <div className={styles.turnsHead}>
        <button type="button" className={styles.back} onClick={onBack}>
          <Tri dir="left" /> {GRAPH_WORDS.back}
        </button>
        <span className={styles.tile}>
          <StatIcon stat={stat} size={34} />
        </span>
        <h3>{turnTitle(statName(stat))}</h3>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{GRAPH_WORDS.turn}</th>
              {hikers.map((h, i) => (
                <th key={h.id} scope="col" data-lit={i === lit ? '' : undefined}>
                  <button type="button" className={styles.pick} onClick={() => onPick(h.id)}>
                    <HikerPortrait
                      art="list"
                      hikerId={h.id}
                      className={styles.small}
                      style={{ '--c': h.color } as CSSProperties}
                    />
                    {h.name.toUpperCase()}
                  </button>
                </th>
              ))}
              <th scope="col" className={styles.did}>
                {whatTheyDid(clicked?.name ?? '').toUpperCase()}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-night={r.night ? '' : undefined}>
                <th scope="row">{r.title}</th>
                {r.cells.map((c, i) => (
                  <td key={i} data-lit={i === lit ? '' : undefined}>
                    {c === null ? null : c.total === null ? (
                      <span className={styles.none}>—</span>
                    ) : (
                      <>
                        <b data-none={c.change === 0 ? '' : undefined}>
                          {changeText(c.change ?? 0)}
                        </b>
                        <small>{c.total}</small>
                      </>
                    )}
                  </td>
                ))}
                <td className={styles.notes}>
                  {r.notes.map((n, k) => (
                    <div key={k}>{n}</div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
