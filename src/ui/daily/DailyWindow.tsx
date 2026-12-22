/**
 * The Daily Challenge window (74-stamps-daily-and-pass-and-play.md, section
 * 4.10; mock-ups docs/mockups/dec20/daily-pc.png and daily-phone.png):
 * today's theme, its biomes, hikers, rules and games, the reward, the bests
 * on this device and the countdown, then Start (or Continue and Start over).
 * On the phone stage it's a page of its own in two columns.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { biome } from '../../content/biomes';
import { DAILY_LEVEL_WORDS } from '../../content/dailies';
import { BALANCE } from '../../config/balance';
import { asset } from '../../config/assets';
import type { Daily } from '../../store/daily';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { ROSTER_BY_ID } from '../../content/roster';
import { Tri } from '../icons/Tri';
import { Cap } from '../parchment/Cap';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { tilePoster } from '../gallery/gallery';
import { Stage } from '../stage/Stage';
import { boxOf } from '../app/fromScreen';
import { ComputerBox } from '../stage/ComputerBox';
import { PathsWindow } from '../select/PathsWindow';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { PathBadge, PathPopup } from './DailyPaths';
import { pathView } from './pathView';
import {
  bonusParts,
  countdownWords,
  DAILY_PURPLE,
  dailyKicker,
  footerWords,
  LEVEL_CHIP,
  olderTryWords,
  posterName,
  POSTERS_SHOWN,
  ruleBoxes,
  themeLine,
  type BestRow,
  type DailyTry,
} from './dailyWords';
import styles from './Daily.module.css';

/** The posters' tier: their usual art (as the Custom window shows them). */
const POSTER_TIER = 3;
/** The biomes with a map still (all twelve); any without one shows its name on its color. */
const STILLS: ReadonlySet<string> = new Set(BALANCE.ui.menu.stills);

export interface DailyWindowProps {
  passName: string;
  daily: Daily;
  /** An unfinished try in the daily slot. */
  open: DailyTry | null;
  tries: number;
  paid: boolean;
  bests: readonly BestRow[];
  /** The pass's path picks for today (76, section 1.4). */
  picks: Readonly<Record<string, string>>;
  /** A path picked in a Pick theme's pop-up. */
  onPick(hikerId: string, treeId: string): void;
  onStart(): void;
  onContinue(): void;
  onBack(): void;
  onClose(): void;
}

/** The time now, redrawn on each minute for the countdown. */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const t = new Date();
      setNow(t);
      timer = window.setTimeout(tick, 60_000 - (t.getTime() % 60_000) + 50);
    };
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

/** The level chip: EASY, MEDIUM, HARD or VERY HARD in its color. */
function LevelChip({ daily }: { daily: Daily }) {
  const level = daily.theme.level;
  return (
    <span
      className={`${parch.pix} ${styles.chip}`}
      style={{ '--c': LEVEL_CHIP[level] } as CSSProperties}
      data-level={level}
    >
      {DAILY_LEVEL_WORDS[level]}
    </span>
  );
}

function Section({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${styles.section} ${className ?? ''}`}>
      <h3 className={`${parch.pix} ${styles.label}`}>{label}</h3>
      {children}
    </section>
  );
}

function Biomes({ daily }: { daily: Daily }) {
  return (
    <div className={styles.biomes}>
      {daily.biomes.map((id, i) => (
        <div key={id} className={styles.biome} data-biome={id}>
          {STILLS.has(id) ? (
            <img src={asset(`menu/maps/${id}.webp`)} alt="" draggable={false} />
          ) : (
            // No map still: the biome's own color, as the Custom window shows it.
            <span className={styles.biomeColor} style={{ background: biome(id).passColor }} />
          )}
          <span className={styles.biomeBand}>
            <b>{biome(id).name}</b>
            <span className={parch.pix}>BIOME {i + 1}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** The open path pop-up: whose, and (on the computer) where its arrow points. */
interface PathPop {
  hikerId: string;
  arrowX: number;
}

/** The paths' state: the open pop-up, and the hiker whose whole tree is shown. */
function usePaths() {
  const [pop, setPop] = useState<PathPop | null>(null);
  const [trees, setTrees] = useState<string | null>(null);
  return { pop, setPop, trees, setTrees, holding: !!pop || !!trees };
}
type Paths = ReturnType<typeof usePaths>;

/** The day's hikers with paths, in party order: the trees window's ← and →. */
const treeOrder = (daily: Daily) => daily.hikers.ids.filter((id) => TREES_BY_HIKER.has(id));

/**
 * VIEW WHOLE TREE's window (76, section 1.3): over the menu, outside the
 * parchment (in its computer-sized box on the phone stage).
 */
function TreesWindow({ daily, paths, phone }: { daily: Daily; paths: Paths; phone: boolean }) {
  if (!paths.trees) return null;
  const window = (
    <PathsWindow
      hikerId={paths.trees}
      order={treeOrder(daily)}
      onShow={paths.setTrees}
      onClose={() => paths.setTrees(null)}
    />
  );
  if (phone) return <ComputerBox z="var(--layer-overlays)">{window}</ComputerBox>;
  return <div className={styles.treesLayer}>{window}</div>;
}

function Hikers({
  daily,
  phone,
  picks,
  paths,
  onPick,
}: {
  daily: Daily;
  phone: boolean;
  picks: Readonly<Record<string, string>>;
  paths: Paths;
  onPick(hikerId: string, treeId: string): void;
}) {
  const row = useRef<HTMLDivElement>(null);
  // New Faces: new hikers every try, so the window shows ? cards.
  if (daily.own.includes('newFaces')) {
    return (
      <div className={styles.hikers}>
        {daily.hikers.ids.map((id) => (
          <div key={id} className={styles.hiker} data-new-face>
            <span className={styles.face}>
              <span className={styles.q}>?</span>
            </span>
            {!phone && <b className={styles.name}>?</b>}
            <span className={`${parch.pix} ${styles.reason}`}>NEW EACH TRY</span>
          </div>
        ))}
      </div>
    );
  }
  const nameOf = (id: string) => ROSTER_BY_ID.get(id)?.name ?? id;
  /** The badge's middle from the row's left edge, in stage px. */
  const arrowAt = (badge: HTMLElement): number => {
    const r = row.current;
    // In the app's frame, so a phone turned sideways (63, section 16) measures the same.
    const box = boxOf(r);
    const b = boxOf(badge);
    if (!r || !box || !b) return 0;
    const scale = box.width ? r.offsetWidth / box.width : 1;
    return (b.left + b.width / 2 - box.left) * scale;
  };
  const open = paths.pop ? pathView(daily, paths.pop.hikerId, picks) : null;
  return (
    <div ref={row} className={styles.hikers}>
      {daily.hikers.ids.map((id) => {
        const view = pathView(daily, id, picks);
        return (
          <div key={id} className={styles.hiker} data-hiker={id}>
            <span className={styles.face}>
              <HikerPortrait
                hikerId={id}
                view="strip"
                aspect={1}
                art="list"
                foil={null}
                backdrop={false}
                className={styles.portrait}
              />
              {daily.hikers.trial.includes(id) && (
                <span className={`${parch.pix} ${styles.trial}`}>TRIAL</span>
              )}
              {view && (
                <PathBadge
                  view={view}
                  name={nameOf(id)}
                  phone={phone}
                  open={paths.pop?.hikerId === id}
                  onToggle={(badge) =>
                    paths.setPop(
                      paths.pop?.hikerId === id ? null : { hikerId: id, arrowX: arrowAt(badge) },
                    )
                  }
                />
              )}
            </span>
            <b className={styles.name}>{nameOf(id)}</b>
            {!phone && (
              <span className={`${parch.pix} ${styles.reason}`}>
                {daily.hikers.reasons[id] ?? ''}
              </span>
            )}
          </div>
        );
      })}
      {open && !phone && (
        <PathPopup
          view={open}
          name={nameOf(open.hikerId)}
          phone={false}
          arrowX={paths.pop?.arrowX ?? 0}
          onPick={(treeId) => onPick(open.hikerId, treeId)}
          onView={() => {
            paths.setPop(null);
            paths.setTrees(open.hikerId);
          }}
          onClose={() => paths.setPop(null)}
        />
      )}
    </div>
  );
}

/** The phone's path pop-up: over the whole page, so it's drawn from the page. */
function PhonePathPopup({
  daily,
  picks,
  paths,
  onPick,
}: {
  daily: Daily;
  picks: Readonly<Record<string, string>>;
  paths: Paths;
  onPick(hikerId: string, treeId: string): void;
}) {
  const open = paths.pop ? pathView(daily, paths.pop.hikerId, picks) : null;
  if (!open) return null;
  return (
    <PathPopup
      view={open}
      name={ROSTER_BY_ID.get(open.hikerId)?.name ?? open.hikerId}
      phone
      arrowX={0}
      onPick={(treeId) => onPick(open.hikerId, treeId)}
      onView={() => {
        paths.setPop(null);
        paths.setTrees(open.hikerId);
      }}
      onClose={() => paths.setPop(null)}
    />
  );
}

function Rules({ daily }: { daily: Daily }) {
  const boxes = ruleBoxes(daily);
  if (boxes.length === 0) return <p className={styles.noRules}>No extra rules today.</p>;
  return (
    <div className={styles.rules}>
      {boxes.map((b) => (
        <div key={b.name} className={styles.rule}>
          <b>{b.name}</b>
          <span>{b.line}</span>
        </div>
      ))}
    </div>
  );
}

function Games({ daily, onMore }: { daily: Daily; onMore(): void }) {
  if (daily.games.any) return <p className={`${parch.pix} ${styles.anyGame}`}>ANY GAME</p>;
  const shown = daily.games.shown.slice(0, POSTERS_SHOWN);
  const more = daily.games.shown.length > POSTERS_SHOWN || !!daily.games.one;
  return (
    <div className={styles.games}>
      {shown.map((t) => {
        const src = tilePoster(t, POSTER_TIER, 'thumb');
        return (
          <figure key={t.key} className={styles.game} data-game={t.key}>
            <span className={styles.poster}>
              {src ? (
                <img src={src} alt="" draggable={false} />
              ) : (
                <span className={styles.posterName}>{t.name}</span>
              )}
            </span>
            <figcaption className={parch.pix}>{posterName(t)}</figcaption>
          </figure>
        );
      })}
      {more && (
        <button type="button" className={`${parch.pix} ${styles.more}`} onClick={onMore}>
          AND MORE
        </button>
      )}
    </div>
  );
}

/** AND MORE's list: every game of the day, by its short name. */
function GameList({ daily, onClose }: { daily: Daily; onClose(): void }) {
  return (
    <div
      className={styles.listDim}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`${parch.parch} ${styles.list}`} role="dialog" aria-label="Today's games">
        <h3 className={`${parch.pix} ${styles.label}`}>TODAY&rsquo;S GAMES</h3>
        <ul>
          {daily.games.shown.map((t) => (
            <li key={t.key} className={parch.pix}>
              {posterName(t)}
            </li>
          ))}
        </ul>
        <button type="button" className={parch.btn} onClick={onClose}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </div>
  );
}

function Reward({ daily, paid }: { daily: Daily; paid: boolean }) {
  const parts = bonusParts(daily.bonus);
  return (
    <div className={styles.box} data-reward={paid ? 'paid' : 'open'}>
      <h3 className={`${parch.pix} ${styles.label}`}>FIRST SUMMIT TODAY</h3>
      {paid ? (
        <>
          <p className={styles.paid}>PAID TODAY ✓</p>
          <p className={styles.small}>Come back tomorrow for a new one.</p>
        </>
      ) : (
        <>
          <p className={styles.bonus}>
            <Cap kind="gold" size={44} />
            <span>{parts.gold}</span>
            {parts.prism && (
              <>
                <Cap kind="prism" size={44} />
                <span>{parts.prism}</span>
              </>
            )}
          </p>
          <p className={styles.small}>On top of the hike&rsquo;s usual caps. Once a day.</p>
        </>
      )}
    </div>
  );
}

function Bests({ bests }: { bests: readonly BestRow[] }) {
  return (
    <div className={styles.box}>
      <h3 className={`${parch.pix} ${styles.label}`}>BEST TODAY ON THIS DEVICE</h3>
      <ol className={styles.bests}>
        {bests.map((b) => (
          <li key={b.passId}>
            <span className={styles.dot} style={{ background: b.color }} />
            <b>{b.name}</b>
            <span className={parch.pix}>{b.words}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The buttons: Start, or Continue with Start over beside it (which asks first). */
function useStartOver(props: DailyWindowProps) {
  const [asking, setAsking] = useState(false);
  const confirm = asking ? (
    <ParchConfirm
      title="Start over?"
      message="Today's try so far will be lost."
      confirmLabel="Start over"
      cancelLabel="Keep it"
      confirmColor={DAILY_PURPLE}
      onConfirm={() => {
        setAsking(false);
        props.onStart();
      }}
      onCancel={() => setAsking(false)}
    />
  ) : null;
  return { asking, ask: () => setAsking(true), confirm };
}

/** The left column: the biomes, hikers, rules and games. */
function Left({
  daily,
  phone,
  picks,
  paths,
  onPick,
  onMore,
}: {
  daily: Daily;
  phone: boolean;
  picks: Readonly<Record<string, string>>;
  paths: Paths;
  onPick(hikerId: string, treeId: string): void;
  onMore(): void;
}) {
  return (
    <div className={styles.left}>
      <Section label="THE BIOMES">
        <Biomes daily={daily} />
      </Section>
      <Section label="THE HIKERS">
        <Hikers daily={daily} phone={phone} picks={picks} paths={paths} onPick={onPick} />
      </Section>
      <div className={styles.pair}>
        <Section label="THE RULES" className={styles.rulesCol}>
          <Rules daily={daily} />
        </Section>
        <Section label="TODAY'S GAMES">
          <Games daily={daily} onMore={onMore} />
        </Section>
      </div>
    </div>
  );
}

export function DailyWindow(props: DailyWindowProps) {
  const { daily, open, tries, paid, bests, picks, onPick, onContinue, onBack, onClose } = props;
  const now = useMinute();
  const [list, setList] = useState(false);
  const over = useStartOver(props);
  const paths = usePaths();
  return (
    <>
      <ParchWindow
        kicker={dailyKicker(daily.dayKey)}
        kickerColor={DAILY_PURPLE}
        title={daily.theme.name}
        titleAfter={<LevelChip daily={daily} />}
        box={{ left: 230, top: 110, width: 1140, height: 780 }}
        holdEscape={list || over.asking || paths.holding}
        onClose={onClose}
      >
        <div className={styles.window} data-daily-window>
          <p className={styles.line}>{themeLine(daily.theme, daily)}</p>
          <div className={styles.cols}>
            <Left
              daily={daily}
              phone={false}
              picks={picks}
              paths={paths}
              onPick={onPick}
              onMore={() => setList(true)}
            />
            <div className={styles.right}>
              <Reward daily={daily} paid={paid} />
              <Bests bests={bests} />
              <p className={`${parch.pix} ${styles.countdown}`}>{countdownWords(now)}</p>
            </div>
          </div>
          <div className={styles.foot}>
            <button type="button" className={parch.btn} onClick={onBack}>
              <Tri dir="left" /> Back
            </button>
            <span className={`${parch.pix} ${styles.footWords}`}>
              {open?.older ? olderTryWords(open.dayKey) : footerWords(tries)}
            </span>
            {open && (
              <button type="button" className={parch.btn} data-start-over onClick={over.ask}>
                Start over
              </button>
            )}
            <button
              type="button"
              className={`${parch.btn} ${parch.go}`}
              style={{ '--c': DAILY_PURPLE } as CSSProperties}
              data-daily-go={open ? 'continue' : 'start'}
              onClick={open ? onContinue : props.onStart}
            >
              {open ? 'Continue' : 'Start'} <Tri dir="right" />
            </button>
          </div>
        </div>
        {list && <GameList daily={daily} onClose={() => setList(false)} />}
        {over.confirm}
      </ParchWindow>
      <TreesWindow daily={daily} paths={paths} phone={false} />
    </>
  );
}

/** The phone stage's page (4.10): one parchment in two columns, the reward and buttons on the right. */
export function DailyPhonePage(props: DailyWindowProps) {
  const { daily, open, paid, bests, picks, onPick, onContinue, onBack } = props;
  const now = useMinute();
  const [list, setList] = useState(false);
  const over = useStartOver(props);
  const paths = usePaths();
  const holding = paths.holding;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || list || over.asking || holding) return;
      onBack();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onBack, list, over.asking, holding]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <Stage layout="phone">
      <div className={`${parch.parch} ${styles.sheet}`} data-phone data-daily-window>
        <div className={styles.phoneLeft}>
          <span className={`${parch.pix} ${styles.kicker}`}>{dailyKicker(daily.dayKey)}</span>
          <h2 className={styles.title}>
            {daily.theme.name}
            <LevelChip daily={daily} />
          </h2>
          <p className={styles.line}>{themeLine(daily.theme, daily)}</p>
          <Left
            daily={daily}
            phone
            picks={picks}
            paths={paths}
            onPick={onPick}
            onMore={() => setList(true)}
          />
        </div>
        <div className={styles.right}>
          <Reward daily={daily} paid={paid} />
          <Bests bests={bests} />
          <p className={`${parch.pix} ${styles.countdown}`}>
            {open?.older ? olderTryWords(open.dayKey) : countdownWords(now)}
          </p>
          <div className={styles.phoneButtons}>
            <button type="button" className={parch.btn} onClick={onBack}>
              <Tri dir="left" /> BACK
            </button>
            <button
              type="button"
              className={`${parch.btn} ${parch.go}`}
              style={{ '--c': DAILY_PURPLE } as CSSProperties}
              data-daily-go={open ? 'continue' : 'start'}
              onClick={open ? onContinue : props.onStart}
            >
              {open ? 'CONTINUE' : 'START'} <Tri dir="right" />
            </button>
          </div>
          {open && (
            <button
              type="button"
              className={`${parch.btn} ${styles.phoneOver}`}
              data-start-over
              onClick={over.ask}
            >
              START OVER
            </button>
          )}
        </div>
        {list && <GameList daily={daily} onClose={() => setList(false)} />}
        {over.confirm}
      </div>
      {/* Over the whole page, the buttons at its edge too. */}
      <PhonePathPopup daily={daily} picks={picks} paths={paths} onPick={onPick} />
      <TreesWindow daily={daily} paths={paths} phone />
    </Stage>,
    document.body,
  );
}
