/**
 * The card reveal (47-opportunities-and-new-challenges.md, section 3; Wyatt's
 * idea): a "!" pops over the landing hiker like a trainer spotting you, the
 * card deals down from the top, flips to its poster, and a click lifts it
 * into the window. Over the map, before `MinigameFlow`'s pop-up and before
 * `ChallengeWindow`.
 *
 * - **Skips:** any click, tap or key before the card is face up jumps there;
 *   the sting keeps playing.
 * - **The music:** the "!" stops it at once, and the game's piece starts as
 *   the card finishes flipping (section 4.2).
 * - **Already revealed:** no "!" and no sting; the card lifts off its tile
 *   face up, and the music still changes.
 * - **A Split Path** (section 15.5): two cards deal side by side and both
 *   flip; clicking one (or ← → and Enter) picks it. The picked card lifts
 *   into its window and the other slides back up and away. Its game's music
 *   starts at the pick (Claude's call: neither is the game until then).
 * - **Reduced motion:** the face-up card fades in where it would settle, and
 *   the lift is a crossfade.
 * - **The Woods Monster** (53-dec-7, section 17): the card he replaced deals
 *   face down (its back, "!" and sting), trembles, and turns into his black
 *   card with two eyes and IT'S THE WOODS MONSTER!; his sting, then Big
 *   Trouble. Reduced motion: a plain swap.
 *
 * Its timing is `revealTimeline.ts`.
 *
 * It fades in as it mounts, and its backs and posters start loading at once,
 * a second or more before they show; if they still aren't in after [0.4 s],
 * the loading mark shows in the middle (63-phone-patch.md, section 8).
 * Nothing waits for them.
 *
 * Lighter (68-hike-lag-and-crashes.md, section 5):
 * - **It draws frames only while something moves:** once the card is face up,
 *   every cue played and the hint faded in, the loop rests until the click;
 *   the card's bob is a CSS loop on `transform` (held still with Lighter
 *   effects). The shadows are `box-shadow`s, and the "!" moves by `transform`,
 *   so its outlined glyph is drawn once.
 * - **Resumed** (a hike reopened on a challenge, or after a crash): the card
 *   is face up where the reveal leaves it, at once and still, with no loop
 *   and no sound, and a big CONTINUE: {name} under it opens it. A Split
 *   Path's two cards are face up and still under PICK ONE, and a tap on one
 *   picks and opens it. After a crash, the "picked up here" line shows under
 *   the button (or under PICK ONE).
 * - **The crash guard:** the busy marker is kept while it's up (a resumed
 *   reveal from its tap on).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useBusy } from '../app/busyMarker';
import { continueLabel } from '../app/crashWords';
import { PickedUpNote } from '../app/PickedUpNote';
import { sfx } from '../../audio/engine';
import type { MusicScene } from '../../audio/music';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { tierLabel } from '../../minigames/types';
import { WOODS_MONSTER_REVEAL } from '../../content/minigameChallenges';
import { isPhone } from '../app/device';
import { decodeFirst } from '../app/decodeFirst';
import { loadImages } from '../loading/decode';
import { FADE_IN, fadeStyle, useLate } from '../loading/fade';
import { LoadingMark } from '../loading/FadeIn';
import { useReducedMotion } from '../app/useReducedMotion';
import { useStage } from '../stage/StageContext';
import { Poster } from './Poster';
import { ribbonFontPx } from './ribbonFit';
import { SPECIAL_LOOK } from '../map/looks';
import { emitTut } from '../tutorial/bus';
import {
  backColors,
  backFile,
  bangColor,
  cuesOnSkip,
  faceUpAt,
  liftAt,
  MONSTER_LOOK,
  MONSTER_STING,
  revealCues,
  revealFrame,
  revealKey,
  revealPress,
  ribbonTone,
  stillAt,
  stingFor,
  tierOf,
  type Cue,
  type RevealFrame,
  type RevealInput,
  type RevealKind,
} from './revealTimeline';
import styles from './CardReveal.module.css';
import { boxOf, fromScreenBox, type Box as AppBox } from '../app/fromScreen';

const R = BALANCE.ui.cardReveal;

/** The card's size on the stage (half the backs' 560 × 784). */
export const CARD_W = 280;
export const CARD_H = 392;
/** Where a card settles (stage px), and a Split Path's two apart. */
const CENTER = { x: 800, y: 460 };
const SPLIT_DX = 175;

export interface RevealCard {
  cardId: string;
  name: string;
  kind: RevealKind;
  /** The tier it shows, I to V. */
  tier: number;
  poster?: string;
  /** A minigame's name, under a Split Path's card. */
  game?: string;
  /** The game's music, which starts as it finishes flipping (or at its pick). */
  music?: MusicScene;
  /** A badge on the face: Hot Springs' "4 SOAKS" (47, section 7.8). */
  badge?: string;
  /** An extreme space's tag over the card's top, back and face: "EXTREME · +3 TIERS" (49, section 7). */
  tag?: string;
  /**
   * The Woods Monster took the place of a card of this tier (53-dec-7,
   * section 17): its back, "!" and sting deal first, then his card.
   */
  monster?: { dealTier: number };
}

/** The tier a card deals as: the replaced card's for the Woods Monster, else its own. */
const dealTier = (card: RevealCard): number => card.monster?.dealTier ?? card.tier;

interface Point {
  x: number;
  y: number;
}
interface Box extends Point {
  w: number;
  h: number;
}

/** The "!" or the opportunity's white star. */
function Bang({ kind, tier }: { kind: RevealKind; tier: number }) {
  if (kind === 'opportunity') {
    return (
      <svg className={styles.star} viewBox="0 0 48 48" aria-hidden>
        <path
          d="M24 3l6.2 13.4 14.6 1.6-10.9 9.9 3 14.4L24 35l-12.9 7.3 3-14.4L3.2 18l14.6-1.6z"
          fill="#fff"
          stroke="#1d2220"
          strokeWidth={3.5}
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <span className={styles.bangGlyph} style={{ color: bangColor(kind, tier) }}>
      !
    </span>
  );
}

/**
 * The Woods Monster's card: the back he replaced turning black, two eyes
 * opening, and IT'S THE WOODS MONSTER! (`turn` 0 to 1).
 */
export function MonsterCard({ back, turn }: { back: string; turn: number }) {
  const eyes = Math.max(0, Math.min(1, (turn - 0.45) / 0.4));
  const words = Math.max(0, Math.min(1, (turn - 0.6) / 0.4));
  return (
    <span
      className={styles.monster}
      style={
        {
          '--monster-bg': MONSTER_LOOK.bg,
          '--monster-line': MONSTER_LOOK.line,
          '--monster-eye': MONSTER_LOOK.eye,
        } as CSSProperties
      }
    >
      {turn < 1 && <img className={styles.back} src={back} alt="" draggable={false} />}
      <span className={styles.monsterFace} style={{ opacity: turn }}>
        <span className={styles.monsterEyes} style={{ transform: `scaleY(${eyes})` }} aria-hidden>
          <span className={styles.monsterEye} />
          <span className={styles.monsterEye} />
        </span>
        <span
          className={styles.monsterWords}
          style={{ opacity: words, transform: `scale(${0.85 + 0.15 * words})` }}
        >
          {WOODS_MONSTER_REVEAL}
        </span>
      </span>
    </span>
  );
}

/** The face-up card: the poster in a cream frame, the name in a ribbon, the tier numeral. */
export function CardFace({ card }: { card: RevealCard }) {
  const tone = ribbonTone(card.kind, card.tier);
  const name = card.name.toUpperCase();
  return (
    <div className={styles.face} style={{ '--tone': tone } as CSSProperties}>
      <div className={styles.posterBox}>
        <Poster
          src={card.poster}
          id={card.cardId}
          name={card.name}
          kind={card.kind}
          tier={card.tier}
        />
      </div>
      <span className={styles.numeral}>{tierLabel(card.tier)}</span>
      {card.badge && <span className={styles.badge}>{card.badge}</span>}
      <span className={styles.ribbonShadow} aria-hidden="true" />
      <span className={styles.ribbon}>
        <span className={styles.ribbonText} style={{ fontSize: ribbonFontPx(name) }}>
          {name}
        </span>
      </span>
    </div>
  );
}

export function CardReveal({
  cards: given,
  faceUp,
  hikerId,
  landDelaySec,
  onPick,
  onOpen,
  onDone,
  resumed = false,
  pickedUp = false,
}: {
  /** One card, or a Split Path's two. */
  cards: readonly RevealCard[];
  /** The card was face up on the map before anyone landed. */
  faceUp: boolean;
  /** The landing hiker: the "!" pops over their token. */
  hikerId?: string;
  /** The landing comes this long after the reveal mounts (the token's walk). */
  landDelaySec: number;
  /** A Split Path: the card picked. */
  onPick?(cardId: string): void;
  /** The lift begins: show the window under it. */
  onOpen(): void;
  /** The lift is done: the reveal goes. */
  onDone(): void;
  /**
   * A reopened hike (68, section 5): face up and still at once, no sound, and
   * CONTINUE: {name} (a Split Path: PICK ONE) opens it.
   */
  resumed?: boolean;
  /** After a crash: the "picked up here" line under CONTINUE (or PICK ONE). */
  pickedUp?: boolean;
}) {
  // Fixed at mount: a Split Path's pick changes the open challenge under it.
  const [cards] = useState(() => given);
  const reduced = useReducedMotion();
  const fit = useStage();
  const split = cards.length > 1;
  const first = cards[0]!;
  // The Woods Monster's extra beat (one card only: he never takes a Split Path).
  const monster = !split && !!first.monster;
  const opts = { faceUp: faceUp && !monster, reduced, monster };
  const rootRef = useRef<HTMLDivElement>(null);
  // Resumed: where the reveal leaves it, from the first frame.
  const [frame, setFrame] = useState<RevealFrame>(() =>
    revealFrame(resumed ? stillAt(opts, split) : -1, opts),
  );
  const [frame2, setFrame2] = useState<RevealFrame>(() =>
    revealFrame(resumed ? stillAt(opts, split) - R.splitGapSec : -1, opts),
  );
  // Frames are drawn only while something moves: until it's still, then from the click.
  const [looping, setLooping] = useState(!resumed);
  const [bangAt, setBangAt] = useState<Point | null>(null);
  const [from, setFrom] = useState<Point | null>(null);
  const [music, setMusic] = useState<MusicScene | null>(null);
  const [chosen, setChosen] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [lift, setLift] = useState<{ p: number; target: Box | null } | null>(null);
  const [touch] = useState(isPhone);
  useMusic(music, MUSIC_LAYER.window);
  // The backs and posters, loaded ahead: the mark if they're late (63, section 8).
  const [artIn, setArtIn] = useState(false);
  useEffect(() => {
    let live = true;
    const srcs = cards.flatMap((c) => [
      asset(backFile(c.kind, dealTier(c))),
      ...(c.poster ? [c.poster] : []),
    ]);
    void loadImages(srcs).then(() => live && setArtIn(true));
    return () => {
      live = false;
    };
  }, [cards]);
  const artLate = useLate(artIn);
  // The first card's poster is decoded before the clock starts, so its decode doesn't land on
  // a frame of the deal; at most [150] ms (71-phone-select-and-audit.md, section 6.2).
  const posterGo = useRef(false);
  useEffect(() => {
    const first = cards[0]?.poster;
    if (!first) {
      posterGo.current = true;
      return;
    }
    void decodeFirst(first).then(() => {
      posterGo.current = true;
    });
  }, [cards]);

  // The clock and cues live in refs, run by requestAnimationFrame.
  const start = useRef<number | null>(null);
  const skipBy = useRef(0);
  const fired = useRef(new Set<Cue>());
  const liftStart = useRef<number | null>(null);
  const doneRef = useRef(false);
  /** The press that skipped: its click doesn't open the card too. */
  const skippedPress = useRef(false);
  const latest = useRef({ cards, onOpen, onDone, onPick, picked, hikerId, fit });
  useLayoutEffect(() => {
    latest.current = { cards, onOpen, onDone, onPick, picked, hikerId, fit };
  });

  /** A point on the stage from a screen rect's center (the root fills the stage). */
  const toStage = (r: AppBox, top = false): Point | null => {
    const root = boxOf(rootRef.current);
    if (!root) return null;
    const s = latest.current.fit.scale || 1;
    return {
      x: (r.left + r.width / 2 - root.left) / s,
      y: ((top ? r.top : r.top + r.height / 2) - root.top) / s,
    };
  };

  useEffect(() => {
    if (!looping) return;
    const fire = (cue: Cue) => {
      const { cards: cs, picked: p } = latest.current;
      const card = cs[p ?? 0]!;
      if (cue === 'sting') sfx(stingFor(card.kind, dealTier(card)));
      else if (cue === 'monsterSting') sfx(MONSTER_STING);
      else if (cue === 'deal') sfx('card.deal');
      else if (cue === 'flip') sfx('card.flip');
      else if (cue === 'musicStop') setMusic({ place: 'none', stopSec: R.musicStopSec });
      else if (cue === 'musicStart' && cs.length === 1 && card.music) {
        setMusic({ ...card.music, immediate: true });
      }
    };
    const cues = revealCues(opts);
    const still = stillAt(opts, latest.current.cards.length > 1);
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      if (start.current === null && !posterGo.current && !resumed) {
        raf = requestAnimationFrame(tick);
        return;
      }
      start.current ??= now + landDelaySec * 1000;
      const t = (now - start.current) / 1000 + skipBy.current;
      for (const c of cues) {
        if (t >= c.at && !fired.current.has(c.cue)) {
          fired.current.add(c.cue);
          fire(c.cue);
        }
      }
      setFrame(revealFrame(t, opts));
      if (latest.current.cards.length > 1) setFrame2(revealFrame(t - R.splitGapSec, opts));
      // The landing hiker's token: the "!" sits over it, and a face-up card lifts off its tile.
      if (t < faceUpAt(opts)) {
        const id = latest.current.hikerId;
        const token = id ? document.querySelector(`[data-token="${CSS.escape(id)}"]`) : null;
        const at = token ? toStage(fromScreenBox(token.getBoundingClientRect()), true) : null;
        if (at) {
          setBangAt(at);
          setFrom(at);
        }
      }
      // The lift into the window: find its poster spot as it appears.
      if (liftStart.current !== null) {
        const p = liftAt((now - liftStart.current) / 1000);
        const el = document.querySelector('[data-reveal-target]');
        const r = boxOf(el);
        const c = r && toStage(r);
        const s = latest.current.fit.scale || 1;
        setLift({ p, target: r && c ? { ...c, w: r.width / s, h: r.height / s } : null });
        if (now - liftStart.current >= R.liftSec * 1000 && !doneRef.current) {
          doneRef.current = true;
          latest.current.onDone();
          return;
        }
      } else if (t >= still) {
        // Face up, every cue played, the hint in: the loop rests until the click (the bob is CSS).
        setLooping(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // The reveal runs from mount until it's still, then again from the click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looping]);

  const settled = frame.settled && (!split || frame2.settled);

  /** Any click, tap or key before it's face up: jump there. The sting still plays. */
  const skip = () => {
    if (start.current === null) start.current = performance.now();
    const t = (performance.now() - start.current) / 1000 + skipBy.current;
    const end = faceUpAt(opts) + (split ? R.splitGapSec : 0);
    if (t < end) skipBy.current += end - t;
    for (const cue of cuesOnSkip(opts, fired.current)) {
      fired.current.add(cue);
      const card = cards[0]!;
      if (cue === 'sting') sfx(stingFor(card.kind, dealTier(card)));
      if (cue === 'monsterSting') sfx(MONSTER_STING);
      if (cue === 'musicStart' && !split && card.music)
        setMusic({ ...card.music, immediate: true });
    }
  };

  /** The click that opens: the card lifts into its window. */
  const open = (index = 0) => {
    if (liftStart.current !== null) return;
    if (resumed && start.current === null) {
      // Its clock starts where the reveal leaves it; nothing it would have played plays now.
      start.current = performance.now();
      skipBy.current = stillAt(opts, split);
      for (const c of revealCues(opts)) fired.current.add(c.cue);
      if (!split && first.music) setMusic({ ...first.music, immediate: true });
    }
    if (split) {
      const card = cards[index]!;
      setPicked(index);
      if (card.music) setMusic({ ...card.music, immediate: true });
      onPick?.(card.cardId);
    }
    sfx('ui.click');
    liftStart.current = performance.now();
    setLooping(true);
    emitTut('cardOpen');
    onOpen();
  };

  /** A click, tap or key, as `revealPress` and `revealKey` read it. */
  const act = (input: RevealInput) => {
    if (input === 'skip') skip();
    else if (input === 'none') return;
    else if ('open' in input) open(input.open);
    else {
      setChosen(input.choose);
      sfx('ui.hover');
    }
  };
  const inputState = () => ({ settled, split, lifting: liftStart.current !== null, chosen });

  // Keys: before it's face up, any key skips; then Enter or Space opens (← → choose on a Split Path).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (liftStart.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      act(revealKey(inputState(), e.key));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const lifting = lift !== null;
  const dim = lifting ? frame.dim * (1 - lift.p) : frame.dim;
  const hint = lifting ? 0 : frame.hint;
  // The crash guard (68, section 5): a resumed reveal is light until its tap.
  useBusy('reveal', !resumed || lifting);

  /** Each card's place and look. */
  const cardStyle = (i: number, f: RevealFrame): CSSProperties => {
    const cx = CENTER.x + (split ? (i === 0 ? -SPLIT_DX : SPLIT_DX) : 0);
    const cy = CENTER.y;
    let x = cx;
    let y: number;
    let scale = 1;
    let opacity = f.card.opacity;
    let rotate = f.card.rotate;
    if (opts.faceUp && from) {
      x = cx + f.card.from * (from.x - cx);
      y = cy + f.card.from * (from.y - cy);
      scale = 1 - Math.max(0, f.card.from) * 0.75;
    } else {
      y = cy + f.card.from * (-CARD_H / 2 - 40 - cy);
    }
    // The settled card's bob is CSS (`.bob`), not a frame each.
    if (lift) {
      const mine = !split || picked === i;
      if (mine && lift.target && !reduced) {
        const k = lift.p;
        const to = lift.target;
        x += (to.x - x) * k;
        y += (to.y - y) * k;
        // It fits inside the spot; a spot of another shape (a cost card's wide art) takes it as a fade.
        scale += (Math.min(to.w / CARD_W, to.h / CARD_H) - scale) * k;
        rotate *= 1 - k;
        if (Math.abs(to.w / to.h - CARD_W / CARD_H) > 0.15) opacity *= 1 - k;
      } else if (mine) {
        opacity *= 1 - lift.p;
      } else {
        // The other Split Path card slides back up and away.
        y += (-CARD_H - y) * lift.p;
      }
    }
    return {
      left: x - CARD_W / 2,
      top: y - CARD_H / 2,
      opacity,
      transform: `rotate(${rotate}deg) scale(${scale})`,
    };
  };

  const label = split
    ? `Split Path: pick one. ${cards.map((c) => c.name).join(' or ')}.`
    : monster
      ? `${WOODS_MONSTER_REVEAL} ${touch ? 'Tap' : 'Click'} to open.`
      : `${first.kind === 'opportunity' ? 'Opportunity' : 'Challenge'}: ${first.name}${/[.!?]$/.test(first.name) ? '' : '.'} ${touch ? 'Tap' : 'Click'} to open.`;

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${FADE_IN}`}
      style={
        {
          ...fadeStyle(),
          // The settled card's bob, as `revealFrame`'s wave (68, section 5).
          '--bob-px': `${R.bobPx}px`,
          '--bob-sec': `${R.bobSec}s`,
        } as CSSProperties
      }
      role="dialog"
      aria-modal="true"
      aria-label={label}
      // A press skips at once; opening waits for the whole click, so the
      // release can't land on the window coming in under the card. A click
      // whose press skipped doesn't open too.
      onPointerDown={(e) => {
        e.stopPropagation();
        const input = revealPress(inputState(), 'back');
        if (input !== 'skip') return;
        skippedPress.current = true;
        act(input);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (skippedPress.current) {
          skippedPress.current = false;
          return;
        }
        act(revealPress(inputState(), 'back'));
      }}
    >
      <div className={styles.dim} style={{ opacity: dim }} />
      {frame.bang && bangAt && (
        // Moved by transform only, so the outlined glyph inside is drawn once (68, section 5).
        <div
          className={styles.bang}
          style={{
            opacity: frame.bang.opacity,
            transform: `translate(${bangAt.x + frame.bang.shakeX}px, ${bangAt.y - 6}px) translate(-50%, -100%) scale(${frame.bang.scale})`,
          }}
        >
          <Bang kind={first.kind} tier={dealTier(first)} />
        </div>
      )}
      {cards.map((card, i) => {
        const f = i === 0 ? frame : frame2;
        const c = backColors(card.kind, card.tier);
        const glow = monster ? MONSTER_LOOK.glow : tierOf(card.tier) >= 4 ? c.line : c.bg;
        const back = asset(backFile(card.kind, dealTier(card)));
        return (
          <div key={card.cardId}>
            <button
              type="button"
              className={styles.card}
              data-tut="card-reveal"
              style={{ ...cardStyle(i, f), '--glow': glow } as CSSProperties}
              data-settled={(f.settled && !lifting) || undefined}
              data-bob={(f.settled && !lifting && !resumed && !reduced) || undefined}
              data-chosen={(split && settled && chosen === i && !lifting) || undefined}
              data-other={(split && settled && chosen !== i && !lifting) || undefined}
              aria-label={card.name}
              tabIndex={-1}
              onPointerEnter={() => split && settled && setChosen(i)}
              onClick={(e) => {
                e.stopPropagation();
                if (skippedPress.current) {
                  skippedPress.current = false;
                  return;
                }
                act(revealPress(inputState(), i));
              }}
            >
              <span className={styles.bob}>
                <span
                  className={styles.flipper}
                  style={{
                    transform: `translateX(${f.card.shakeX ?? 0}px) scaleX(${f.card.scaleX})`,
                  }}
                >
                  {monster ? (
                    <MonsterCard back={back} turn={f.card.turn ?? 0} />
                  ) : f.card.front ? (
                    <CardFace card={card} />
                  ) : (
                    <img className={styles.back} src={back} alt="" draggable={false} />
                  )}
                  {card.tag && (
                    <span className={styles.tag} style={{ background: SPECIAL_LOOK.extreme.bg }}>
                      {card.tag}
                    </span>
                  )}
                </span>
              </span>
            </button>
            {split && (
              <div
                className={styles.caption}
                style={{
                  left: CENTER.x + (i === 0 ? -SPLIT_DX : SPLIT_DX) - CARD_W / 2,
                  opacity: lifting ? 0 : f.settled ? 1 : 0,
                }}
              >
                <span className={styles.captionName}>{card.name.toUpperCase()}</span>
                <span className={styles.captionLine}>
                  TIER {tierLabel(card.tier)}
                  {card.game ? ` · ${card.game.toUpperCase()}` : ''}
                </span>
              </div>
            )}
          </div>
        );
      })}
      {split ? (
        <p className={styles.hint} data-split="" style={{ opacity: settled && !lifting ? 1 : 0 }}>
          <span data-tut="card-reveal">PICK ONE</span>
        </p>
      ) : resumed ? (
        // A reopened hike: the pop-up waits behind this (68, section 5).
        <div className={styles.resume} style={{ opacity: lifting ? 0 : 1 }}>
          <button
            type="button"
            className={styles.continue}
            data-tut="card-reveal"
            disabled={lifting}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              act(revealPress(inputState(), 0));
            }}
          >
            {continueLabel(first.name)}
          </button>
          {pickedUp && <PickedUpNote />}
        </div>
      ) : (
        <p className={styles.hint} style={{ opacity: hint }}>
          <span data-tut="card-reveal">{touch ? 'TAP TO OPEN' : 'CLICK TO OPEN'}</span>
        </p>
      )}
      {split && resumed && pickedUp && !lifting && (
        <div className={styles.resume} data-split="">
          <PickedUpNote />
        </div>
      )}
      {artLate && !lift && <LoadingMark />}
    </div>
  );
}
