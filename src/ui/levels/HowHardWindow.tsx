/**
 * How Hard? (54-difficulty-storm-and-food.md, section 5): picked before Hiker
 * Select for every new hike. Four level buttons on the left, the picked
 * level's pane on the right: its line, the length, three cards, what it adds,
 * and the trail map (or Black Diamond's tracker). Mock-ups in
 * docs/mockups/dec7b/how-hard-*.png.
 *
 * Online it's the Trailhead's settings board (87-online-co-op.md, section
 * 2.3): shorter, with Custom as a fifth level, everyone looking at the host's
 * picks, and only the host changing them (`online`).
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  CUSTOM_COLOR,
  CUSTOM_NAME,
  DIFFICULTY,
  DIFFICULTY_IDS,
  type DifficultyId,
  type HikeLength,
} from '../../config/difficulty';
import { AREAS } from '../../content/areas';
import type { MapTrailId } from '../../content/howHardTrails';
import type { BoardLevel } from '../../net/roomSettings';
import type { PassRecord } from '../../store/passes';
import { useTrailMapLook } from '../app/lookSettings';
import { useReducedMotion } from '../app/useReducedMotion';
import { BACK_COLORS } from '../reveal/revealTimeline';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import {
  LENGTH_WORDS,
  LEVEL_LINES,
  ROMAN,
  addedChallenges,
  endlessLine,
  blackDiamondRows,
  lengthOn,
  levelFacts,
  levelOpen,
  startingPick,
  tilesWords,
  type BlackDiamondTracker,
} from './howHard';
import { LevelMark } from './LevelMark';
import styles from './HowHard.module.css';
import { TrailLine } from './TrailLine';
import { TrailMap } from './TrailMap';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';

const WIN = { left: 120, top: 20, width: 1360, height: 960 };
/** Over the co-op panel (the mock-up's 1360 x 765). */
const ONLINE_WIN = { left: 120, top: 10, width: 1360, height: 768 };
const STANDARD = '#2E7D6B';
/** Online, Custom comes after the four levels. */
const ONLINE_LEVELS: readonly BoardLevel[] = [...DIFFICULTY_IDS, 'custom'];

/** The settings board: the room's level and length, which only the host changes. */
export interface OnlineBoard {
  kicker: ReactNode;
  level: BoardLevel;
  length: HikeLength;
  /** Black Diamond is open on the host's pass. */
  black: boolean;
  /** Everyone but the host: they only look. */
  readOnly: boolean;
  onLevel(level: BoardLevel): void;
  onLength(length: HikeLength): void;
  /** Custom's pane, under its name. */
  custom: ReactNode;
  /** The bottom row's middle line, and the button's word. */
  note: string;
  done: string;
}

interface Props {
  /** The slot the new hike goes in. */
  slot: number;
  record: Pick<PassRecord, 'lastDifficulty' | 'lastLength' | 'summitsBy'>;
  /** Black Diamond's best and tries on this pass. */
  tracker: BlackDiamondTracker;
  /** Every level is open (the debug panel's Open every level). */
  openAll: boolean;
  /** Dev builds: the Open every level switch, here too. */
  dev?: { on: boolean; toggle(): void } | undefined;
  online?: OnlineBoard;
  /** Something is open over it, with an Esc of its own. */
  holdEscape?: boolean;
  onStart(difficulty: DifficultyId, length: HikeLength): void;
  onBack(): void;
  onClose(): void;
}

export function HowHardWindow({
  slot,
  record,
  tracker,
  openAll,
  dev,
  online,
  holdEscape = false,
  onStart,
  onBack,
  onClose,
}: Props) {
  const [start] = useState(() => startingPick(record, openAll));
  const [own, setOwn] = useState<BoardLevel>(start.difficulty);
  const level = online?.level ?? own;
  const setLevel = online?.onLevel ?? setOwn;
  // The length picked for the levels that choose one; Hard and Black Diamond are always full.
  const [ownLength, setOwnLength] = useState<HikeLength>(start.length);
  const picked = online?.length ?? ownLength;
  const setPicked = online?.onLength ?? setOwnLength;
  const readOnly = !!online?.readOnly;

  const levels = online ? ONLINE_LEVELS : DIFFICULTY_IDS;
  const isOpen = (id: BoardLevel): boolean =>
    id === 'custom' ||
    (online ? online.black || id !== 'blackDiamond' : levelOpen(record, id, openAll));
  // Online a locked level can't be picked: everyone would be looking at it.
  const shut = (id: BoardLevel): boolean => !!online && !isOpen(id);
  const move = (dir: 1 | -1) => {
    if (readOnly) return;
    for (let at = levels.indexOf(level) + dir + levels.length, i = 0; i < levels.length; i++) {
      const next = levels[(at + i * dir + levels.length * 2) % levels.length];
      if (next && !shut(next)) {
        setLevel(next);
        return;
      }
    }
  };
  const colorOf = (id: BoardLevel) => (id === 'custom' ? CUSTOM_COLOR : DIFFICULTY[id].color);

  return (
    <ParchWindow
      kicker={online?.kicker ?? `STANDARD · SLOT ${slot + 1}`}
      kickerColor={STANDARD}
      title="How Hard?"
      box={online ? ONLINE_WIN : WIN}
      clear={online !== undefined}
      onClose={onClose}
      holdEscape={holdEscape}
    >
      <div
        className={styles.body}
        data-online={online ? '' : undefined}
        data-look={readOnly ? '' : undefined}
      >
        <div
          className={styles.levels}
          role="radiogroup"
          aria-label="Level"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            move(e.key === 'ArrowDown' ? 1 : -1);
          }}
        >
          {levels.map((id) => {
            const locked = !isOpen(id);
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={id === level}
                tabIndex={id === level ? 0 : -1}
                className={styles.level}
                style={{ '--c': colorOf(id) } as CSSProperties}
                data-on={id === level || undefined}
                data-locked={locked || undefined}
                disabled={readOnly || shut(id)}
                title={shut(id) ? OPENS_AFTER : undefined}
                onClick={() => setLevel(id)}
              >
                <span className={styles.mark}>
                  <LevelMark level={id} size={72} />
                </span>
                <span className={styles.name}>
                  {id === 'custom' ? CUSTOM_NAME : DIFFICULTY[id].name}
                </span>
                {locked && <Lock />}
              </button>
            );
          })}
        </div>

        <section className={styles.pane} style={{ '--c': colorOf(level) } as CSSProperties}>
          {level === 'custom' ? (
            <>
              <h3 className={styles.title}>{CUSTOM_NAME}</h3>
              {online?.custom}
            </>
          ) : (
            <LevelPane
              level={level}
              picked={picked}
              onLength={setPicked}
              readOnly={readOnly}
              open={isOpen(level)}
              tracker={online ? null : tracker}
            />
          )}

          <div className={styles.foot}>
            {readOnly ? (
              <span />
            ) : (
              <button type="button" className={parch.btn} onClick={onBack}>
                <Tri dir="left" /> Back
              </button>
            )}
            {dev && (
              <label className={styles.dev}>
                <input type="checkbox" checked={dev.on} onChange={dev.toggle} />
                DEV · OPEN EVERY LEVEL
              </label>
            )}
            {online && (
              <span className={styles.note} data-look={readOnly ? '' : undefined}>
                {online.note}
              </span>
            )}
            <button
              type="button"
              className={`${parch.btn} ${parch.go} ${styles.start}`}
              style={{ '--c': colorOf(level) } as CSSProperties}
              disabled={!isOpen(level)}
              data-sound={online ? 'ui.confirm' : 'title.start'}
              onClick={() => {
                if (online) onClose();
                else if (level !== 'custom') onStart(level, lengthOn(level, picked));
              }}
            >
              {online ? online.done : 'START'} <Tri dir="right" />
            </button>
          </div>
        </section>
      </div>
    </ParchWindow>
  );
}

const OPENS_AFTER = 'Opens after a summit on Hard.';

/** A level's pane: its line, the length, three cards, what it adds, and the map or the tracker. */
function LevelPane({
  level,
  picked,
  onLength,
  readOnly,
  open,
  tracker,
}: {
  level: DifficultyId;
  picked: HikeLength;
  onLength(length: HikeLength): void;
  readOnly: boolean;
  open: boolean;
  /** Black Diamond's, or null online (a joiner's device hasn't the host's). */
  tracker: BlackDiamondTracker | null;
}) {
  const reduced = useReducedMotion();
  const look = useTrailMapLook();
  const d = DIFFICULTY[level];
  const length = lengthOn(level, picked);
  const facts = levelFacts(level);
  const added = addedChallenges(level);
  return (
    <>
      <h3 className={styles.title}>{d.name}</h3>
      <p className={styles.line}>{LEVEL_LINES[level]}</p>

      <div className={styles.lengthRow}>
        {facts.areas ? (
          // Black Diamond's one trail in areas (56, section 17.1): no length to pick.
          <span className={styles.chip}>{facts.areas.names}</span>
        ) : (
          <span className={styles.label}>LENGTH</span>
        )}
        {facts.areas ? null : facts.choosesLength ? (
          <span className={styles.seg} role="radiogroup" aria-label="Length">
            {(['normal', 'full'] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={length === l}
                data-on={length === l || undefined}
                disabled={readOnly}
                onClick={() => onLength(l)}
              >
                {LENGTH_WORDS[l]}
              </button>
            ))}
          </span>
        ) : (
          <span className={styles.chip}>3 BIOMES</span>
        )}
        <span className={styles.tiles}>
          {facts.areas ? (
            <AreaTiles n={facts.tiles} parts={facts.areas.count} />
          ) : (
            <TileRow n={facts.tiles} color={d.color} />
          )}
          <b>{tilesWords(facts)}</b>
        </span>
      </div>

      <div className={styles.cards}>
        <div
          className={styles.card}
          title="How many injuries a hiker can take. The next one makes them pass out."
        >
          <InjuryPips n={facts.injuries} />
          <span>
            <small>INJURIES ALLOWED</small>
            <b>{facts.injuries || 'None'}</b>
            <i>{facts.injuryLine}</i>
          </span>
        </div>
        <div className={styles.card}>
          <Density of10={facts.challengesOf10} />
          <span>
            <small>CHALLENGES</small>
            <b>{facts.challengeWords}</b>
          </span>
        </div>
        <div className={styles.card}>
          <TierCard tier={facts.tier} />
          <span>
            <small>STARTING TIER</small>
            <b>Tier {ROMAN[facts.tier]}</b>
            <i>{facts.tierLine}</i>
          </span>
        </div>
      </div>

      <div className={styles.under}>
        <p className={styles.practiceLine}>{facts.practiceLine}</p>
        {facts.startLine && <p className={styles.startLine}>{facts.startLine}</p>}
      </div>

      {added.length > 0 && (
        <div className={styles.added}>
          <h4>ADDED CHALLENGES</h4>
          <ul>
            {added.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {endlessLine(level) && <p className={styles.endless}>{endlessLine(level)}</p>}
        </div>
      )}

      <div className={styles.map}>
        {level === 'blackDiamond' ? (
          open ? (
            tracker && <Tracker tracker={tracker} />
          ) : (
            <div className={styles.locked}>
              <Lock big />
              <p>{OPENS_AFTER}</p>
            </div>
          )
        ) : (
          <div className={styles.mapFrame}>
            <TrailMap picked={level as MapTrailId} length={length} look={look} reduced={reduced} />
          </div>
        )}
      </div>
    </>
  );
}

/** Black Diamond's tracker (section 5.4): the best rows climbed, the best stats and the line. */
function Tracker({ tracker }: { tracker: BlackDiamondTracker }) {
  const best = tracker.best;
  return (
    <div className={styles.tracker}>
      <div className={styles.trackTop}>
        <div className={styles.trackNum}>{best ? best.climbed : '—'}</div>
        <div className={styles.trackLab}>
          <small>YOUR FURTHEST</small>
          <b>ROWS CLIMBED</b>
          {!best && <p>No tries yet. How far can you get?</p>}
        </div>
      </div>
      {best && (
        <dl className={styles.trackStats}>
          <dt>BEST CHALLENGES BEATEN</dt>
          <dd>{best.beaten}</dd>
          <dt>BEST ITEMS CRAFTED</dt>
          <dd>{best.crafted}</dd>
          <dt>LONGEST HIKE</dt>
          <dd>{best.days} DAYS</dd>
          <dt>TRIES</dt>
          <dd>{tracker.tries}</dd>
        </dl>
      )}
      <div className={styles.trackLine}>
        <TrailLine
          width={760}
          height={120}
          climbed={best?.climbed}
          of={blackDiamondRows()}
          tries={tracker.ends}
          labels={AREAS.map((a) => a.caps)}
        />
      </div>
    </div>
  );
}

/** A small lock: the locked Black Diamond button, and its pane. */
function Lock({ big = false }: { big?: boolean }) {
  const s = big ? 34 : 26;
  // Cream on the grey button; brown on the pane.
  const body = big ? '#8A7560' : '#F6EEDB';
  return (
    <svg
      className={big ? undefined : styles.lock}
      width={s}
      height={s}
      viewBox="0 0 24 24"
      role="img"
      aria-label="Locked"
    >
      <rect
        x={4}
        y={10}
        width={16}
        height={12}
        rx={2}
        fill={body}
        stroke="#2B2520"
        strokeWidth={2}
      />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke={body} strokeWidth={2.6} />
      <circle cx={12} cy={16} r={1.8} fill="#2B2520" />
    </svg>
  );
}

/** A row of small hexes in the level's color: one for each middle row of a biome. */
/** Black Diamond's tiles in areas: small hexes in a group an area, cold grey to fire. */
const AREA_COLORS = ['#6E6866', '#B0502A', '#F08A2E'];
function AreaTiles({ n, parts }: { n: number; parts: number }) {
  const per = Math.max(1, Math.round(n / parts));
  const hex = [
    [4.5, 0.5],
    [8.5, 3],
    [8.5, 8],
    [4.5, 10.5],
    [0.5, 8],
    [0.5, 3],
  ];
  const step = 9;
  const gap = 6;
  const width = n * step + (parts - 1) * gap + 2;
  return (
    <svg width={width} height={12} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const part = Math.min(parts - 1, Math.floor(i / per));
        const x = i * step + part * gap + 1;
        return (
          <polygon
            key={i}
            points={hex.map(([hx, hy]) => `${hx! + x},${hy! + 0.5}`).join(' ')}
            fill={AREA_COLORS[part % AREA_COLORS.length]}
            stroke="#2b2520"
            strokeWidth={1}
          />
        );
      })}
    </svg>
  );
}

function TileRow({ n, color }: { n: number; color: string }) {
  const hex = [
    [7, 1],
    [13, 4.5],
    [13, 12.5],
    [7, 16],
    [1, 12.5],
    [1, 4.5],
  ];
  return (
    <svg width={n * 15 + 4} height={18} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <polygon
          key={i}
          points={hex.map(([x, y]) => `${x! + i * 15 + 2},${y}`).join(' ')}
          fill={color}
          stroke="#2b2520"
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}

/** The party frames' injury diamonds, one for each injury a hiker can carry; a slashed one for none. */
function InjuryPips({ n }: { n: number }) {
  if (!n) {
    return (
      <svg width={30} height={30} viewBox="-15 -15 30 30" aria-hidden="true">
        <polygon points="0,-11 11,0 0,11 -11,0" fill="none" stroke="#8a7560" strokeWidth={2.5} />
        <path d="M-9,9 L9,-9" stroke="#C1502E" strokeWidth={3} strokeLinecap="round" />
      </svg>
    );
  }
  // The party frames' diamonds (55-medium-fixes-caps-and-the-shop.md, section 3).
  return <InjuryDiamonds taken={n} limit={n} size={16} light />;
}

/** Ten small tiles in two rows, the share with a challenge filled red. */
function Density({ of10 }: { of10: number }) {
  const hex = [
    [8, 0],
    [16, 4.5],
    [16, 13.5],
    [8, 18],
    [0, 13.5],
    [0, 4.5],
  ];
  return (
    <svg width={106} height={40} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const r = Math.floor(i / 5);
        const x = 4 + (i % 5) * 18 + (r ? 9 : 0);
        const y = 2 + r * 18;
        return (
          <polygon
            key={i}
            points={hex.map(([a, b]) => `${a! + x},${b! + y}`).join(' ')}
            fill={i < of10 ? '#D9533F' : '#efe4cc'}
            stroke="#2b2520"
            strokeWidth={1.3}
          />
        );
      })}
    </svg>
  );
}

/** A small challenge card back in its tier's color (47, section 3.2), with its numeral. */
function TierCard({ tier }: { tier: number }) {
  const c = BACK_COLORS.challenge[Math.min(5, Math.max(1, tier)) as 1 | 2 | 3 | 4 | 5];
  return (
    <svg width={34} height={46} aria-hidden="true">
      <rect
        x={2}
        y={2}
        width={30}
        height={42}
        rx={4}
        fill={c.bg}
        stroke="#2b2520"
        strokeWidth={2}
      />
      <rect
        x={6}
        y={6}
        width={22}
        height={34}
        rx={2}
        fill="none"
        stroke={c.line}
        strokeWidth={1.5}
      />
      <text
        x={17}
        y={30}
        textAnchor="middle"
        fill="#FFF6E4"
        style={{ font: '400 16px var(--font-slab)' }}
      >
        {ROMAN[tier]}
      </text>
    </svg>
  );
}
