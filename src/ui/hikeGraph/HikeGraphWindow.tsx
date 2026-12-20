/**
 * How the Hike Went (54-difficulty-storm-and-food.md, section 9.2; mock-up
 * docs/mockups/dec7b/hike-graph.png; changed by
 * 55-medium-fixes-caps-and-the-shop.md, sections 6 and 7): the hike, phase
 * by phase, as a line graph or a table.
 *
 * - **The switch:** `📈 GRAPH` | `▦ TABLE` at the top (the one on is light
 *   brown).
 * - **The tabs:** up to [4] open at once on one plot and one axis. One tab
 *   alone is solid; with two or more, each takes the next free line style
 *   (solid, dashed, dotted, dash-dot), which its chip and the style key
 *   show. Opening a 5th closes the oldest. It opens on RESOURCES HELD. CAPS
 *   is one party line.
 * - **The hikers' boxes:** `ALL`, then a tick box, portrait and name for
 *   each hiker (CAPS' line has its own `PARTY` box). Unticking hides their
 *   lines and their row in the tooltip.
 * - **The plot:** days along the bottom with M, A, N under each, nights
 *   shaded faintly, a dashed `BIOME {n}` where each new biome began, and
 *   lines straight from point to point in the hikers' colors (a darker step
 *   for a color too pale on parchment), each over a parchment casing, with a
 *   dot at every point. Equal values sit [1.8] px apart. With one tab open,
 *   names sit at the lines' right ends.
 * - **Pointing at a phase** lights its column, puts a big dot on each line
 *   and shows a dark tooltip beside it with each shown hiker's values and
 *   notes. ← → move the phase.
 * - **The table:** the results table, and a number clicked turn by turn
 *   (`ResultsTable.tsx`).
 */
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { BALANCE } from '../../config/balance';
import { deviceLine, useIsPhone } from '../app/device';
import { isTouch } from '../touch/touch';
import { PHASES, type PhaseSnap } from '../../engine/types';
import type { PastHiker } from '../../store/pastHikes';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { ParchWindow } from '../parchment/ParchWindow';
import {
  DASHES,
  FIRST_TABS,
  PARTY,
  axisOf,
  biomeMarks,
  columnsOf,
  daysOf,
  lineEnd,
  linePath,
  linePoints,
  linesOf,
  maxOf,
  nightColumns,
  nudges,
  plotFrame,
  pointX,
  rowAt,
  slotsOf,
  spreadLabels,
  styleShown,
  tipHikers,
  toggleTab,
  valuesLine,
  type GraphHiker,
  type LineStyle,
  type OpenTab,
} from './graphLayout';
import {
  GRAPH_WORDS,
  PHASE_TICK,
  TAB_IDS,
  TAB_LABEL,
  biomeLabel,
  areaLabel,
  loopLabel,
  dayLabel,
  graphKicker,
  phaseTitle,
  type StatId,
} from './graphWords';
import { lineInk } from './ink';
import { ResultsTable, TurnByTurn } from './ResultsTable';
import styles from './HikeGraphWindow.module.css';
import { fromScreen, fromScreenBox } from '../app/fromScreen';

const G = BALANCE.hikeGraph;

/** The window on the 1600 × 1000 stage. */
const BOX = { left: 60, top: 40, width: 1480, height: 920 } as const;
/** The plot's SVG, and its margins inside it (wider on the right for the names). */
const W = 1398;
const H = 616;
const MARGIN = { left: 44, right: 20, top: 18, bottom: 40 } as const;
const NAMES_RIGHT = 96;
/** The plot box's border and padding: where the SVG sits in the body. */
const INSET = { x: 7, y: 11 } as const;
const BODY_W = BOX.width - 68;
const TIP = { width: 330, gap: 16, top: 60 } as const;
/** The party's line ink (CAPS). */
const PARTY_INK = '#2B2520';
const PAPER = G.plotPaper;

/** The hikers on the graph: the party's, in its order, then anyone else the history names. */
function hikersOf(history: readonly PhaseSnap[], party: readonly PastHiker[]): GraphHiker[] {
  const ids = new Set(history.flatMap((s) => Object.keys(s.hikers)));
  const out: GraphHiker[] = party
    .filter((p) => ids.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, color: p.color, ink: lineInk(p.color) }));
  for (const id of ids) {
    if (!out.some((h) => h.id === id)) {
      out.push({ id, name: id, color: '#C9C2B2', ink: lineInk('#C9C2B2') });
    }
  }
  return out;
}

/** A short line in a style, for a chip, the legend and the style key. */
function LineSample({
  style = 'solid',
  color,
  width = 22,
}: {
  style?: LineStyle;
  color: string;
  width?: number;
}) {
  return (
    <svg className={styles.sample} width={width} height={6} aria-hidden="true">
      <line
        x1={1}
        x2={width - 1}
        y1={3}
        y2={3}
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={DASHES[style]}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HikeGraphWindow({
  history,
  party,
  ended,
  onClose,
}: {
  history: readonly PhaseSnap[];
  party: readonly PastHiker[];
  /** When the hike ended (ISO), for the kicker's date. */
  ended: string;
  onClose(): void;
}) {
  const phone = useIsPhone();
  const [open, setOpen] = useState<OpenTab[]>(() => [...FIRST_TABS]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  /** The table's more columns are showing. */
  const [more, setMore] = useState(false);
  /** A number clicked in the table: that stat turn by turn, for that hiker. */
  const [turns, setTurns] = useState<{ stat: StatId; hikerId: string } | null>(null);

  const hikers = useMemo(() => hikersOf(history, party), [history, party]);
  const ids = useMemo(() => hikers.map((h) => h.id), [hikers]);
  const inkOf = (owner: string) =>
    owner === PARTY ? PARTY_INK : (hikers.find((h) => h.id === owner)?.ink ?? PARTY_INK);
  const nameOf = (owner: string) =>
    owner === PARTY
      ? GRAPH_WORDS.party
      : (hikers.find((h) => h.id === owner)?.name ?? owner).toUpperCase();
  const capsOpen = open.some((t) => t.id === 'caps');
  const last = history.length - 1;

  // ← → move the phase (on the graph).
  useEffect(() => {
    if (table || last < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const by = e.key === 'ArrowRight' ? 1 : -1;
      setAt((i) => (i === null ? (by > 0 ? 0 : last) : Math.max(0, Math.min(last, i + by))));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [table, last]);

  const plot = useMemo(() => {
    const slots = slotsOf(history);
    const columns = columnsOf(slots);
    const lines = linesOf(history, open, ids, hidden);
    const offsets = nudges(lines.map((l) => l.values));
    const axis = axisOf(maxOf(lines));
    const one = open.length === 1;
    const frame = plotFrame(
      { width: W, height: H, ...MARGIN, right: one ? NAMES_RIGHT : MARGIN.right },
      columns,
      axis.top,
    );
    return { slots, columns, lines, offsets, axis, frame, one };
  }, [history, open, ids, hidden]);
  const { slots, columns, lines, offsets, axis, frame, one } = plot;

  const toggleHiker = (id: string) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // ALL ticks every hiker, or unticks them all when they're all ticked (PARTY keeps its own box).
  const shownCount = ids.filter((id) => !hidden.has(id)).length;
  const allState = shownCount === ids.length ? 'true' : shownCount === 0 ? 'false' : 'mixed';
  const toggleAll = () =>
    setHidden((h) => {
      const next = new Set(h);
      for (const id of ids) {
        if (allState === 'true') next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = fromScreenBox(e.currentTarget.getBoundingClientRect());
    if (!r.width || last < 0) return;
    const x = ((fromScreen(e.clientX, e.clientY).x - r.left) / r.width) * W;
    const col = (x - frame.left) / frame.colW;
    setAt(col < 0 || col >= columns ? null : rowAt(col, slots));
  };

  const snap = at !== null ? history[at] : undefined;
  // The pointed-at phase's column, and its points' line across it.
  const col = at !== null ? (slots[at] ?? 0) : null;
  const cx = col !== null ? pointX(frame, col) : 0;

  // Names at the lines' right ends, when one tab is open.
  const names = useMemo(() => {
    if (!one) return [];
    const ends = lines
      .map((l, i) => {
        const end = lineEnd(l.values, slots);
        return end
          ? {
              owner: l.owner,
              x: pointX(frame, end.col) + 8,
              y: frame.y(end.value) + (offsets[i]?.[end.row] ?? 0),
            }
          : null;
      })
      .filter((e): e is { owner: string; x: number; y: number } => !!e);
    const ys = spreadLabels(
      ends.map((e) => e.y),
      13,
      frame.top + 4,
      frame.top + frame.height,
    );
    return ends.map((e, i) => ({ ...e, y: ys[i] ?? e.y }));
  }, [one, lines, slots, frame, offsets]);

  const tip = (() => {
    if (!snap || at === null) return null;
    const shown = tipHikers(history, hikers, hidden, at);
    const right = INSET.x + cx + TIP.gap;
    const left = right + TIP.width > BODY_W - 8 ? INSET.x + cx - TIP.gap - TIP.width : right;
    return (
      <div className={styles.tip} style={{ left, top: INSET.y + TIP.top }} data-graph-tip="">
        <h4>{phaseTitle(snap.day, snap.phase)}</h4>
        {shown.map((h) => {
          const row = snap.hikers[h.id];
          return (
            <div key={h.id} className={styles.who}>
              <b>
                <i style={{ background: h.ink }} />
                {h.name.toUpperCase()}
                <em>{valuesLine(snap, open, h.id)}</em>
              </b>
              {row?.notes.map((n, k) => (
                <div key={k} className={styles.note}>
                  {n}
                </div>
              ))}
            </div>
          );
        })}
        {capsOpen && !hidden.has(PARTY) && (
          <div className={styles.who}>
            <b>
              <i style={{ background: PARTY_INK, boxShadow: '0 0 0 1px #F1EADB' }} />
              {GRAPH_WORDS.party}
              <em>{valuesLine(snap, open, PARTY)}</em>
            </b>
          </div>
        )}
      </div>
    );
  })();

  const grid = (
    <svg
      className={styles.svg}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${GRAPH_WORDS.title}: ${open.map((t) => TAB_LABEL[t.id]).join(', ')}`}
      // By touch: drag along it (60, section 10). A finger shows the phase at once, and it
      // stays after the finger lifts; the mouse's hover leaves as it always has.
      onPointerDown={onMove}
      onPointerMove={onMove}
      onPointerLeave={(e) => {
        if (!isTouch(e.pointerType, phone)) setAt(null);
      }}
    >
      {nightColumns(columns).map((c) => (
        <rect
          key={c}
          x={frame.x(c)}
          y={frame.top}
          width={frame.colW}
          height={frame.height}
          className={styles.night}
        />
      ))}
      {axis.ticks.map((t) => (
        <g key={t}>
          <line
            x1={frame.left}
            x2={frame.left + frame.width}
            y1={frame.y(t)}
            y2={frame.y(t)}
            className={styles.grid}
          />
          <text x={frame.left - 8} y={frame.y(t) + 4} textAnchor="end" className={styles.tick}>
            {t}
          </text>
        </g>
      ))}
      {biomeMarks(history, slots).map((m) => (
        <g key={m.col}>
          <line
            x1={frame.x(m.col)}
            x2={frame.x(m.col)}
            y1={frame.top}
            y2={frame.top + frame.height}
            className={styles.biome}
          />
          <text x={frame.x(m.col) + 5} y={frame.top + 10} className={styles.biomeText}>
            {m.loop ? loopLabel(m.biome) : m.area ? areaLabel(m.biome) : biomeLabel(m.biome)}
          </text>
        </g>
      ))}
      {col !== null && (
        <g>
          <rect
            x={frame.x(col)}
            y={frame.top}
            width={frame.colW}
            height={frame.height}
            className={styles.lit}
          />
          <line
            x1={cx}
            x2={cx}
            y1={frame.top}
            y2={frame.top + frame.height}
            className={styles.litLine}
          />
        </g>
      )}
      {lines.map((l, i) => {
        const d = linePath(l.values, offsets[i] ?? [], slots, frame);
        const ink = inkOf(l.owner);
        return (
          <g key={`${l.tab}:${l.owner}`} data-graph-line={l.owner} data-style={l.style}>
            {/* The parchment casing under it, so crossings stay clear (55, section 6). */}
            <path
              d={d}
              fill="none"
              stroke={PAPER}
              strokeWidth={G.casingPx}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={d}
              fill="none"
              stroke={ink}
              strokeWidth={G.lineWidthPx}
              strokeDasharray={DASHES[l.style]}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {linePoints(l.values, offsets[i] ?? [], slots, frame).map((p) => (
              <circle key={p.row} cx={p.x} cy={p.y} r={G.dotPx / 2} fill={ink} />
            ))}
          </g>
        );
      })}
      {at !== null &&
        lines.map((l, i) => {
          const v = l.values[at];
          if (v === null || v === undefined) return null;
          return (
            <circle
              key={`dot:${l.tab}:${l.owner}`}
              cx={cx}
              cy={frame.y(v) + (offsets[i]?.[at] ?? 0)}
              r={4.5}
              fill={inkOf(l.owner)}
              stroke={PAPER}
              strokeWidth={2}
            />
          );
        })}
      {names.map((n) => (
        <text key={n.owner} x={n.x} y={n.y + 4} fill={inkOf(n.owner)} className={styles.endName}>
          {nameOf(n.owner)}
        </text>
      ))}
      {daysOf(history, columns).map(({ day, cols }) => {
        const mid = frame.x(cols[0] ?? 0) + (cols.length * frame.colW) / 2;
        return (
          <g key={day}>
            {cols.map((c) => (
              <text
                key={c}
                x={frame.x(c) + frame.colW / 2}
                y={frame.top + frame.height + 14}
                textAnchor="middle"
                className={styles.phaseTick}
              >
                {PHASE_TICK[PHASES[c % 3]!]}
              </text>
            ))}
            <text
              x={mid}
              y={frame.top + frame.height + 31}
              textAnchor="middle"
              className={styles.day}
            >
              {dayLabel(day)}
            </text>
          </g>
        );
      })}
    </svg>
  );

  const show = (asTable: boolean) => {
    setTable(asTable);
    setAt(null);
    setTurns(null);
  };

  const graphView = (
    <>
      <div className={styles.tabs} role="group" aria-label={GRAPH_WORDS.title}>
        {TAB_IDS.map((id) => {
          const on = open.find((t) => t.id === id);
          return (
            <button
              key={id}
              type="button"
              className={styles.tab}
              data-on={on ? '' : undefined}
              aria-pressed={!!on}
              data-graph-tab={id}
              onClick={() => setOpen((o) => toggleTab(o, id))}
            >
              {on && <LineSample style={styleShown(open, on)} color="#FFF6E4" />}
              {TAB_LABEL[id]}
            </button>
          );
        })}
        <span className={styles.hint}>{deviceLine(GRAPH_WORDS.hint, phone)}</span>
      </div>
      <div className={styles.legend}>
        <Tick
          label={GRAPH_WORDS.all}
          checked={allState}
          ink="#2B2520"
          id="all"
          onClick={toggleAll}
        />
        {hikers.map((h) => (
          <Tick
            key={h.id}
            label={h.name.toUpperCase()}
            checked={hidden.has(h.id) ? 'false' : 'true'}
            ink={h.ink}
            id={h.id}
            onClick={() => toggleHiker(h.id)}
          >
            <HikerPortrait
              art="list"
              hikerId={h.id}
              className={styles.face}
              style={{ '--c': h.color } as CSSProperties}
            />
          </Tick>
        ))}
        {capsOpen && (
          <Tick
            label={GRAPH_WORDS.party}
            checked={hidden.has(PARTY) ? 'false' : 'true'}
            ink={PARTY_INK}
            id={PARTY}
            onClick={() => toggleHiker(PARTY)}
          />
        )}
        {open.length > 1 && (
          <span className={styles.key}>
            {open.map((t) => (
              <span key={t.id}>
                <LineSample style={t.style} color="#2B2520" width={26} />
                {TAB_LABEL[t.id]}
              </span>
            ))}
          </span>
        )}
      </div>
      <div className={styles.body}>
        <div className={styles.plot}>{grid}</div>
        {tip}
      </div>
    </>
  );

  return (
    // Clicks stay in the window (the summit screen under it skips on a click).
    <div className={styles.layer} onClick={(e) => e.stopPropagation()}>
      <ParchWindow
        kicker={graphKicker(ended)}
        kickerColor="#B5533C"
        title={GRAPH_WORDS.title}
        box={BOX}
        onClose={onClose}
      >
        <div className={styles.switch} role="group" aria-label={GRAPH_WORDS.title}>
          <button
            type="button"
            data-on={table ? undefined : ''}
            aria-pressed={!table}
            data-graph-view="graph"
            onClick={() => show(false)}
          >
            {GRAPH_WORDS.graph}
          </button>
          <button
            type="button"
            data-on={table ? '' : undefined}
            aria-pressed={table}
            data-graph-view="table"
            onClick={() => show(true)}
          >
            {GRAPH_WORDS.table}
          </button>
        </div>
        {!table ? (
          graphView
        ) : turns ? (
          <TurnByTurn
            history={history}
            hikers={hikers}
            stat={turns.stat}
            hikerId={turns.hikerId}
            onBack={() => setTurns(null)}
            onPick={(hikerId) => setTurns({ ...turns, hikerId })}
          />
        ) : (
          <ResultsTable
            history={history}
            hikers={hikers}
            more={more}
            onMore={setMore}
            onOpen={(stat, hikerId) => setTurns({ stat, hikerId })}
          />
        )}
      </ParchWindow>
    </div>
  );
}

/**
 * A hiker's box in the legend (55, section 6): a tick box in their line's
 * ink, their portrait, their name. `mixed` for ALL when only some are shown.
 */
function Tick({
  label,
  checked,
  ink,
  id,
  onClick,
  children,
}: {
  label: string;
  checked: 'true' | 'false' | 'mixed';
  ink: string;
  id: string;
  onClick(): void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={styles.chip}
      data-off={checked === 'false' ? '' : undefined}
      data-graph-hiker={id}
      onClick={onClick}
    >
      <span className={styles.box} style={{ '--ink': ink } as CSSProperties} data-checked={checked}>
        {checked === 'true' && <Icon name="check" size={14} color="#FFF6E4" strokeWidth={3.5} />}
        {checked === 'mixed' && <i />}
      </span>
      {children}
      {label}
    </button>
  );
}
