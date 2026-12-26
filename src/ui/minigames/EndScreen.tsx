/**
 * Challenge Passed / Challenge Failed (docs/design/16-challenge-end-screen.md;
 * mockups in docs/mockups/minigames/end-screens/): the end screen every
 * minigame shares, drawn in the 320 × 240 scene over the game's last frame.
 *
 * - **Failing:** red drips run down from the top until the screen is red,
 *   then the end screen wipes in from the top, leaving short dark drips
 *   hanging from its top edge.
 * - **Passing:** a clockwise clock wipe from 12 o'clock, with a thin light
 *   hand, like the scene changes in the old Star Wars movies.
 * - **Then:** the dark green screen, the big title flashing for a moment,
 *   the game and tier, a row per hiker (passed or failed, and what really
 *   happened to them, as chips: 47-opportunities-and-new-challenges.md,
 *   section 1.1), a line about the tile for passing challenges, and a big
 *   CONTINUE (97-co-op-changes.md, section 3.2), which only takes input a
 *   moment after the screen is in, so a late tap from the game doesn't skip
 *   it. A tap anywhere continues too. Online, it's then who it waits for,
 *   with a tick for each player who has pressed.
 * - **A practice** (94-practice-postcards-and-version.md, section 2.3) says so
 *   in its title and under it, leaves out what the game would cost or give,
 *   and has PRACTICE AGAIN and BACK TO PREPARE in place of the tap.
 * - **Reduced motion:** a short crossfade, and the title doesn't flash.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
} from 'react';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import {
  canContinue,
  endPassed,
  endRows,
  endTitle,
  endTransition,
  practicePassed,
  practiceRowPassed,
  tileLine,
  titleShown,
  transitionSec,
  type TileThing,
} from '../../minigames/endScreen';
import type { Change } from '../../engine/changes';
import { g, RED } from '../../minigames/greens';
import type { MinigameHiker, MinigameResult } from '../../minigames/types';
import { useIsPhone } from '../app/device';
import { useReducedMotion } from '../app/useReducedMotion';
import { chipText, fitChips, hasIcon, resultChanges, signed } from './endChips';
import { HikerToken } from './HikerToken';
import { PixelScreen } from './PixelScreen';
import {
  BACK_TO_PREPARE,
  NO_PRACTICES_LEFT,
  PRACTICE_AGAIN,
  PRACTICE_FAILED,
  PRACTICE_NOTHING_COUNTS,
  PRACTICE_PASSED,
} from './practiceWords';
import { mgSfx } from './sound';
import styles from './EndScreen.module.css';

const E = BALANCE.minigames.endScreen;

/** Online, after CONTINUE: a player, and whether they've pressed it too. */
export interface EndPlayer {
  name: string;
  color: string;
  done: boolean;
}
const DARK_RED = '#8E2A24';

interface Drip {
  x: number;
  w: number;
  start: number;
  sec: number;
  /** The short drip left hanging from the end screen's top edge (0: none). */
  hang: number;
}

/** The drips, from the seed: side by side across the whole width, each with its own timing. */
function makeDrips(seed: number): Drip[] {
  const rng = seedRng(seed ^ 0x5eed);
  const span = (a: readonly [number, number]) => a[0] + nextFloat(rng) * (a[1] - a[0]);
  const out: Drip[] = [];
  for (let x = 0; x < 320;) {
    const w = Math.round(span(E.drips.width));
    const start = span(E.drips.startSec);
    // Each one reaches the bottom between 70% and all of the cover time.
    const end = E.drips.coverSec * (0.7 + 0.3 * nextFloat(rng));
    const hang = nextFloat(rng) < E.drips.hangShare ? Math.round(span(E.drips.hang)) : 0;
    out.push({ x, w, start, sec: Math.max(0.1, end - start), hang });
    x += w;
  }
  return out;
}

/** One change as a chip: a green icon and a number, or words; red for a loss. */
function ChangeChip({ c }: { c: Change }) {
  return (
    <span className={styles.loss} style={{ color: c.gain ? g(9) : RED }} title={c.text}>
      {hasIcon(c) ? (
        <>
          <img src={asset(`resources-green/${c.key.slice(2)}.png`)} alt={c.text} />
          {signed(c.count ?? 0)}
        </>
      ) : (
        <b>{chipText(c)}</b>
      )}
    </span>
  );
}

/** What really happened to each hiker, by hiker id (47, section 1.1). */
export type ChangesByHiker = Readonly<Record<string, readonly Change[]>>;

/** The bottom of the end screen: its buttons, or who it waits for. */
function Foot({ ready, children }: { ready: boolean; children: ReactNode }) {
  const phone = useIsPhone();
  const size = phone ? E.phoneButton : E.button;
  return (
    <div
      className={styles.foot}
      data-fingers={phone || undefined}
      style={
        {
          bottom: size.bottom,
          opacity: ready ? 1 : 0,
          '--w': `${size.width}px`,
          '--h': `${size.height}px`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

/** A big button in the LCD's greens: pale on dark, with a gentle pulse; the second of two is dark and still. */
function EndButton({
  ready,
  second = false,
  sound,
  onClick,
  children,
}: {
  ready: boolean;
  second?: boolean;
  sound?: string;
  onClick: MouseEventHandler;
  children: string;
}) {
  return (
    <button
      type="button"
      className={styles.button}
      data-second={second || undefined}
      disabled={!ready}
      {...(sound ? { 'data-sound': sound } : {})}
      style={
        second
          ? { background: g(2), borderColor: g(6), color: g(9), boxShadow: `0 1.6px 0 ${g(0)}` }
          : { background: g(9), borderColor: g(9), color: g(1), boxShadow: `0 1.6px 0 ${g(0)}` }
      }
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A practice's ways on: another (null with none left), or back to the pop-up. */
interface PracticeWays {
  onAgain: (() => void) | null;
  onBack(): void;
  /** It's another player's, and this one is only watching: neither is theirs to press. */
  watching?: boolean;
}

/** The ways on from a practice's end. They come in with the tap's own wait, so a late press from the game does nothing. */
function PracticeEnd({ practice, ready }: { practice: PracticeWays; ready: boolean }) {
  const { onAgain, onBack } = practice;
  return (
    <Foot ready={ready}>
      {!onAgain && <p style={{ color: g(7) }}>{NO_PRACTICES_LEFT}</p>}
      <span>
        {onAgain && (
          <EndButton ready={ready} onClick={onAgain}>
            {PRACTICE_AGAIN}
          </EndButton>
        )}
        <EndButton ready={ready} second={!!onAgain} sound="ui.cancel" onClick={onBack}>
          {BACK_TO_PREPARE}
        </EndButton>
      </span>
    </Foot>
  );
}

/** A row's height: one line of chips, or two. */
const ROW_LINE = 9;

export function EndScreen({
  result,
  hikers,
  subtitle,
  thing,
  seed,
  changes,
  waiting,
  pressed,
  practice,
  onContinue,
}: {
  /**
   * A real challenge: exactly what happened to each hiker (47, section 1.1),
   * from a dry run of the resolve. The testing tab has none and shows the
   * game's own default instead.
   */
  changes?: Readonly<Record<string, readonly Change[]>>;
  result: MinigameResult;
  /** In line order. */
  hikers: readonly MinigameHiker[];
  /** "CHOP TREE · TIER II". */
  subtitle: string;
  /** What stands on the tile, for passing challenges ("THE BEAR STAYS ON THE TILE"). */
  thing: TileThing;
  seed: number;
  /** Online, once this player has pressed: who the others wait for, in place of CONTINUE. */
  waiting?: string | null;
  /** Under `waiting`: every player, with a tick for each who has pressed. */
  pressed?: readonly EndPlayer[];
  /** A practice's end. `onContinue` is never called. */
  practice?: PracticeWays;
  onContinue(): void;
}) {
  const reduced = useReducedMotion();
  const passed = practice ? practicePassed(result) : endPassed(result);
  const drips = useMemo(() => makeDrips(seed), [seed]);
  const tr = endTransition(result, reduced, passed);
  const inSec = transitionSec(tr);
  const doneSec = inSec + Math.max(E.flash.forSec, E.inputAfterSec);

  // The clock: seconds since the game ended, until everything has played.
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let frame = requestAnimationFrame(function loop(now) {
      const sec = (now - t0) / 1000;
      setT(sec);
      if (sec < doneSec) frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [doneSec]);

  const ready = canContinue(t, tr);
  const left = useRef(false);
  // "+N MORE": tapping the row lists every change for that hiker.
  const [listing, setListing] = useState<string | null>(null);
  const go = () => {
    if (listing) {
      setListing(null);
      return;
    }
    if (practice || !ready || left.current) return;
    left.current = true;
    onContinue();
  };
  // Space or Enter continues too.
  useEffect(() => {
    if (!ready || practice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (left.current) return;
      left.current = true;
      onContinue();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, practice, onContinue]);

  const titleOn = titleShown(t, tr);
  // Challenge Passed's fanfare or Failed's sad tune, then the stamp as the title lands.
  useEffect(() => {
    mgSfx(passed ? 'mg.passed' : 'mg.failed');
  }, [passed]);
  const stamped = useRef(false);
  useEffect(() => {
    if (!titleOn || stamped.current) return;
    stamped.current = true;
    mgSfx('mg.stamp');
  }, [titleOn]);

  // How the screen comes in.
  let screenStyle: CSSProperties;
  if (tr === 'fade') {
    screenStyle = { opacity: Math.min(1, t / E.fadeSec) };
  } else if (tr === 'wipe') {
    const turn = Math.min(1, t / E.wipeSec) * 360;
    const mask = `conic-gradient(from 0deg at 50% 50%, #000 ${turn}deg, transparent ${turn}deg)`;
    screenStyle = turn >= 360 ? {} : { maskImage: mask, WebkitMaskImage: mask };
  } else {
    const wipe = Math.max(0, Math.min(1, (t - E.drips.coverSec) / E.drips.wipeSec));
    screenStyle = wipe >= 1 ? {} : { clipPath: `inset(0 0 ${(1 - wipe) * 100}% 0)` };
  }
  const wiping = tr === 'wipe' && t < E.wipeSec;
  const dripping = tr === 'drips' && t < inSec;

  const rows = endRows(
    result,
    hikers.map((h) => h.id),
  );
  const title = practice ? (passed ? PRACTICE_PASSED : PRACTICE_FAILED) : endTitle(result);
  const tile = practice ? null : tileLine(result, thing);
  // Each row's chips, and where it sits: a row with two lines of chips pushes
  // the rows below down (rowGap is the least gap).
  // The testing tab has no real changes: the game's own winnings as chips (they wrap).
  // A practice has none: nothing about it counts.
  const chips = practice
    ? undefined
    : (changes ??
      resultChanges(
        result,
        hikers.map((h) => h.id),
      ));
  const fits = rows.map((r) => fitChips(chips?.[r.id] ?? []));
  const tops: number[] = [];
  let y = E.rowsTop;
  for (const f of fits) {
    tops.push(y);
    y += Math.max(E.rowGap, 14 + (f.lines - 1) * ROW_LINE + 6);
  }
  const lastRow = tops.at(-1) ?? E.rowsTop;
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  return (
    <PixelScreen transparent className={styles.overlay}>
      <div className={styles.hit} onPointerDown={go}>
        {/* Failing: the drips running down over the game. */}
        {dripping && (
          <span className={styles.drips} aria-hidden="true">
            {drips.map((d, k) => {
              const u = Math.max(0, Math.min(1, (t - d.start) / d.sec));
              const h = (240 + d.w) * u * u;
              return h > 0 ? (
                <span
                  key={k}
                  className={styles.drip}
                  style={{ left: d.x, width: d.w + 0.5, height: h, background: RED }}
                />
              ) : null;
            })}
          </span>
        )}

        {/* The end screen. */}
        <div
          className={styles.screen}
          style={{ ...screenStyle, background: g(1) }}
          role="status"
          aria-label={title}
        >
          {tr === 'drips' && (
            <span className={styles.hanging} aria-hidden="true">
              {drips.map((d, k) =>
                d.hang ? (
                  <span
                    key={k}
                    className={styles.drip}
                    style={{ left: d.x, width: d.w, height: d.hang, background: DARK_RED }}
                  />
                ) : null,
              )}
            </span>
          )}
          <p
            className={styles.title}
            style={{
              top: E.titleY,
              fontSize: E.titleSize,
              color: passed ? g(9) : RED,
              textShadow: `1.5px 1.5px 0 ${g(0)}`,
              visibility: titleOn ? 'visible' : 'hidden',
            }}
          >
            {title}
          </p>
          <p className={styles.subtitle} style={{ top: E.titleY + 22, color: g(7) }}>
            {practice ? PRACTICE_NOTHING_COUNTS : subtitle}
          </p>
          {rows.map((r, k) => {
            const h = byId(r.id);
            const did = practice ? practiceRowPassed(result, r.id) : r.passed;
            const fit = fits[k]!;
            return (
              <span
                key={r.id}
                className={styles.row}
                style={{ top: tops[k] }}
                {...(fit.more
                  ? {
                      onPointerDown: (e: React.PointerEvent) => {
                        e.stopPropagation();
                        setListing(r.id);
                      },
                    }
                  : {})}
              >
                <HikerToken hiker={h} size={13} className={styles.token} />
                <span className={styles.name} style={{ color: g(9) }}>
                  {h.name.toUpperCase()}
                </span>
                {(practice || r.gain === undefined) && (
                  <span className={styles.state} style={{ color: did ? g(9) : RED }}>
                    {did ? 'PASSED' : 'FAILED'}
                  </span>
                )}
                {/* In a run, what really happened as chips (an opportunity's winnings too,
                    47 section 5.5); the testing tab shows the game's own words. */}
                {practice ? null : chips && fit.shown.length > 0 ? (
                  <span className={styles.losses}>
                    {fit.shown.map((c) => (
                      <ChangeChip key={c.key} c={c} />
                    ))}
                    {fit.more > 0 && (
                      <span className={styles.loss} style={{ color: g(7) }}>
                        <b>+{fit.more} MORE</b>
                      </span>
                    )}
                  </span>
                ) : r.gain !== undefined ? (
                  <span
                    className={styles.cost}
                    style={{ color: r.gain === 'NOTHING' || chips ? g(7) : g(9) }}
                  >
                    {chips ? 'NOTHING' : r.gain}
                  </span>
                ) : chips ? null : (
                  r.cost && (
                    <span className={styles.cost} style={{ color: g(7) }}>
                      {r.cost}
                    </span>
                  )
                )}
              </span>
            );
          })}
          {tile && (
            <p
              className={styles.line}
              style={{ top: Math.max(E.tileY, lastRow + 20), color: g(7) }}
            >
              {tile}
            </p>
          )}
          {practice ? (
            !practice.watching && <PracticeEnd practice={practice} ready={ready} />
          ) : (
            <Foot ready={ready}>
              {waiting ? (
                <>
                  <b style={{ color: g(9) }}>{waiting}</b>
                  {pressed && (
                    <ul className={styles.ticks}>
                      {pressed.map((p) => (
                        <li key={p.name} style={{ color: p.done ? g(9) : g(6) }}>
                          <i
                            style={{
                              borderColor: p.color,
                              background: p.done ? p.color : 'transparent',
                            }}
                          />
                          {p.done && (
                            <svg viewBox="0 0 8 7" aria-label="Ready">
                              <path d="M1 3.5 3 5.6 7 1.2" fill="none" stroke={g(9)} />
                            </svg>
                          )}
                          {p.name.toUpperCase()}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                // The press is the tap anywhere; this is the keyboard's and a screen reader's.
                <EndButton ready={ready} onClick={(e) => e.detail === 0 && go()}>
                  CONTINUE
                </EndButton>
              )}
            </Foot>
          )}
          {listing && (
            <span className={styles.list} style={{ background: g(0), borderColor: g(6) }}>
              <b style={{ color: g(9) }}>{byId(listing).name.toUpperCase()}</b>
              {(chips?.[listing] ?? []).map((c) => (
                <ChangeChip key={c.key} c={c} />
              ))}
            </span>
          )}
        </div>

        {/* Passing: the clock wipe's hand. */}
        {wiping && (
          <span
            className={styles.hand}
            style={{
              background: g(9),
              transform: `rotate(${Math.min(1, t / E.wipeSec) * 360}deg)`,
            }}
            aria-hidden="true"
          />
        )}
      </div>
    </PixelScreen>
  );
}
