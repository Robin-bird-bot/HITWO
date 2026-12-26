/**
 * The level-up reel (44-phase-12g.md, section 14.3; prototype/levelup/): in
 * the night recap, under a PARTY LEVEL stamp. A strip of tiles spins until
 * STOP (the button, a click on the reel, or Space). The roll happens then,
 * with the engine's seeded RNG; the reel slows over [2.4 s] to land on what it
 * rolled, settles onto the tile's middle, and the result stamps under it.
 *
 * - Points: the line under the stamp says what there is to spend; CONTINUE.
 *   Each tile shows what it gives, never less than the level's least (73,
 *   section 3), so the stamp is always the landed number.
 * - Bonus XP: the bar fills by that much and the reel spins again.
 * - Free trinket: WHO CARRIES IT? (full bags greyed), then it spins again;
 *   with every bag full it's caps instead, and it spins again.
 *
 * Reduced motion: no spin; STOP shows the result after a short fade.
 *
 * The crash guard (68-hike-lag-and-crashes.md, section 5): the busy marker is
 * kept while the reel is up. If it closed the game last time, the reel plays
 * in its reduced-motion form, with the "picked up here" note over it for a
 * few seconds.
 *
 * STOP never does nothing (53-dec-7, section 1.5): with the free trinket's
 * carrier still to pick it asks WHO CARRIES IT?, and with no level waiting
 * it lands on nothing and CONTINUE goes on. A reel that opens with a trinket
 * waiting (a reload, or the recap opening again) asks straight away.
 *
 * In co-op each player has their own reel (97-co-op-changes.md, section 7):
 * their name and share are over it in their color, it shows what their share
 * gives, and a free trinket goes to one of their own hikers.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { useIsPhone } from '../app/device';
import { useBusy } from '../app/busyMarker';
import { PickedUpNote } from '../app/PickedUpNote';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { playerColor } from '../../content/playerColors';
import {
  hasBagRoom,
  shareOf,
  trinketOf,
  type GameState,
  type HikerId,
  type LevelRollEvent,
  type Share,
} from '../../engine';
import { playerAt, playerOf, type PlayerIndex } from '../../engine/coop';
import { tone } from '../packing/synth';
import {
  bandWords,
  easeOut,
  landedOutcome,
  landingSound,
  oddsChips,
  reelHead,
  reelStrip,
  resultWords,
  stopOutcome,
  stripAt,
  tileAt,
  tileFor,
  type ReelTile,
} from './reel';
import styles from './LevelReel.module.css';

const RC = BALANCE.ui.overhaul.camp.reel;
/** The strip repeats every this many tiles, so jumping back by it is seamless. */
const LOOP = 40;
/** Every trinket picture, for the strip's trinket tiles. */
const TRINKET_IDS = Object.values(ITEMS)
  .filter((d) => d.type === 'trinket' && d.art && !d.notCrafted)
  .map((d) => d.id);

type Phase = 'spin' | 'stop' | 'settle' | 'landed' | 'carrier' | 'empty';

/** The free trinket waiting for its carrier, as a landed roll (for WHO CARRIES IT?). */
const waitingTrinket = (
  state: GameState,
  level: number,
  player: PlayerIndex,
): LevelRollEvent | null => {
  const t = trinketOf(state, player);
  return t
    ? ({
        kind: 'levelRoll',
        id: 0,
        day: state.day,
        phase: state.phase,
        level,
        outcome: 'trinket',
        itemId: t.itemId,
      } as LevelRollEvent)
    : null;
};

/** Why STOP didn't roll, in the console (dev only). */
const devNote = (why: string) => {
  if (import.meta.env.DEV) console.info(`Level reel: STOP didn't roll. ${why}`);
};

/** A strip that repeats every LOOP tiles, three times over. */
function newStrip(level: number, share: Share): ReelTile[] {
  const base = reelStrip(level, LOOP, Math.random, TRINKET_IDS, share);
  return [...base, ...base, ...base];
}

export function LevelReel({
  state,
  level,
  player = 0,
  reduced,
  onRoll,
  onGive,
  onLanded,
  onContinue,
  next,
  pickedUp = false,
  demo,
  shared,
}: {
  /** The live game: the roll reads it at STOP. */
  state: GameState;
  /** The level this roll is for. */
  level: number;
  /** Whose reel it is, in co-op. */
  player?: PlayerIndex;
  reduced: boolean;
  /** STOP: roll (the `rollLevel` action). */
  onRoll(): void;
  /** The free trinket's carrier (the `giveRollTrinket` action). */
  onGive(hikerId: HikerId): void;
  /** It landed (the recap's rays spin faster; Bonus XP fills the bar), or spins again (null). */
  onLanded(e: LevelRollEvent | null): void;
  /** Points landed and CONTINUE was pressed. Left out, there's no CONTINUE (the booklet's). */
  onContinue?: () => void;
  /** Pass and play: whose reel comes next, on CONTINUE's button (`MOM, SPIN`). */
  next?: PlayerIndex | undefined;
  /** The reel closed the game last time: the "picked up here" note, for a few seconds. */
  pickedUp?: boolean;
  /**
   * The booklet's Leveling Up (81-booklet-second-edition.md, section 7): the
   * reel in a window `width` px wide. It keeps no crash marker, takes no
   * keys from the page and never takes the keyboard's focus.
   */
  demo?: { width: number };
  /**
   * An online hike (87, section 4.7): the host rolls, and the reel stops once
   * the roll is in. `next` is the first of this player's rolls this device
   * hasn't shown; `onShown` moves past it.
   */
  shared?: { next: LevelRollEvent | null; onShown(e: LevelRollEvent): void };
}) {
  const phone = useIsPhone();
  // The crash guard: up while the reel is; its end ends a recovered reel's lightest form.
  useBusy('levelReel', !demo, { finishes: true });
  const [round, setRound] = useState(0);
  const share = shareOf(state, player);
  const [strip, setStrip] = useState(() => newStrip(level, share));
  // A trinket already waiting for its carrier asks who carries it straight away.
  const [opening] = useState(() => waitingTrinket(state, level, player));
  const [phase, setPhase] = useState<Phase>(opening ? 'carrier' : 'spin');
  const phaseRef = useRef<Phase>(opening ? 'carrier' : 'spin');
  const [landed, setLanded] = useState<{ e: LevelRollEvent; k: number } | null>(
    opening ? { e: opening, k: -1 } : null,
  );
  // The round whose hint has brightened.
  const [hintRound, setHintRound] = useState(-1);
  const stripEl = useRef<HTMLDivElement>(null);
  // Where the strip is (px), and where it's easing to.
  const x = useRef(reduced ? stripAt(4) : 0);
  const tween = useRef<{ from: number; to: number; t0: number; ms: number } | null>(null);
  const lastTile = useRef(tileAt(reduced ? stripAt(4) : 0));
  const pendingLand = useRef<{ e: LevelRollEvent; k: number } | null>(null);
  const stateRef = useRef(state);
  const onLandedRef = useRef(onLanded);
  const sharedRef = useRef(shared);
  useEffect(() => {
    sharedRef.current = shared;
    stateRef.current = state;
    onLandedRef.current = onLanded;
  });

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  /** The result is in: sound, confetti, the stamp; specials spin again. */
  const land = (e: LevelRollEvent, k: number) => {
    go('landed');
    setLanded({ e, k });
    sfx(landingSound(e, share));
    onLandedRef.current(e);
  };
  const landRef = useRef(land);
  useEffect(() => {
    landRef.current = land;
  });

  // The strip moves: spinning, slowing onto the tile, then settling on its middle.
  useEffect(() => {
    if (reduced) {
      if (stripEl.current) stripEl.current.style.transform = `translateX(${x.current}px)`;
      return;
    }
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = phaseRef.current;
      if (p === 'spin') {
        x.current -= RC.speed * dt;
        // Seamless: the strip repeats every LOOP tiles.
        if (tileAt(x.current) > LOOP * 2 - 6) x.current += LOOP * (RC.tileW + RC.gap);
      } else if ((p === 'stop' || p === 'settle') && tween.current) {
        const tw = tween.current;
        const t = Math.min(1, (now - tw.t0) / tw.ms);
        x.current = tw.from + (tw.to - tw.from) * easeOut(t);
        if (t >= 1) {
          tween.current = null;
          if (p === 'stop') {
            const k = tileAt(x.current);
            tween.current = { from: x.current, to: stripAt(k), t0: now, ms: RC.settleSec * 1000 };
            go('settle');
          } else {
            const pending = pendingLand.current;
            if (pending) landRef.current(pending.e, pending.k);
          }
        }
      }
      if (stripEl.current) stripEl.current.style.transform = `translateX(${x.current}px)`;
      // A tick each time a tile passes the marker.
      const idx = tileAt(x.current);
      if (idx !== lastTile.current && (p === 'spin' || p === 'stop')) {
        lastTile.current = idx;
        tone(idx % 2 ? RC.tick.highHz : RC.tick.lowHz, RC.tick.sec, 'square', RC.tick.volume);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  // After a while spinning, the hint under STOP brightens.
  useEffect(() => {
    const t = setTimeout(() => setHintRound(round), RC.hintAfterSec * 1000);
    return () => clearTimeout(t);
  }, [round]);
  const hint = hintRound === round;

  /** STOP: roll now, then slow down to land on it. */
  const stop = () => {
    if (phaseRef.current !== 'spin') return;
    // Online the reel stops once the roll is in, whoever's it was.
    if (sharedRef.current) {
      if (!sharedRef.current.next && !trinketOf(stateRef.current, player)) onRoll();
      return;
    }
    const out = stopOutcome(stateRef.current, player);
    if (out.kind === 'carrier') {
      devNote('The free trinket still needs a carrier.');
      const e = waitingTrinket(stateRef.current, level, player);
      if (e) setLanded({ e, k: -1 });
      go('carrier');
      return;
    }
    if (out.kind === 'none') {
      devNote(out.reason);
      go('empty');
      return;
    }
    onRoll();
    stopOn(out.e);
  };
  /** Slows down to land on this roll. */
  const stopOn = (e: LevelRollEvent) => {
    const cur = tileAt(x.current);
    const k = reduced ? cur : cur + RC.landTiles;
    setStrip((s) => {
      const next = [...s];
      next[k] = tileFor(landedOutcome(e, share), e.level, e.itemId, share);
      return next;
    });
    pendingLand.current = { e, k };
    if (reduced) {
      go('stop');
      setTimeout(() => landRef.current(e, k), RC.fadeMs);
      return;
    }
    // Where on the tile the marker stops, then it settles onto the middle.
    const off = (Math.random() - 0.5) * RC.tileW * 0.7;
    tween.current = {
      from: x.current,
      to: stripAt(k, off),
      t0: performance.now(),
      ms: RC.stopSec * 1000,
    };
    go('stop');
  };
  const stopRef = useRef(stop);
  const stopOnRef = useRef(stopOn);
  useEffect(() => {
    stopRef.current = stop;
    stopOnRef.current = stopOn;
  });
  // Online: a roll is in, so the reel stops on it.
  const nextShared = phase === 'spin' ? (shared?.next ?? null) : null;
  useEffect(() => {
    if (!nextShared || phaseRef.current !== 'spin') return;
    sharedRef.current?.onShown(nextShared);
    stopOnRef.current(nextShared);
  }, [nextShared]);

  const keys = !demo;
  useEffect(() => {
    if (!keys) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code !== 'Space') return;
      ev.preventDefault();
      stopRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys]);

  /** A special: spin again for the same level. */
  const again = () => {
    pendingLand.current = null;
    setLanded(null);
    setStrip(newStrip(level, share));
    x.current = reduced ? stripAt(4) : 0;
    lastTile.current = tileAt(x.current);
    setRound((r) => r + 1);
    onLandedRef.current(null);
    go('spin');
  };
  const againRef = useRef(again);
  useEffect(() => {
    againRef.current = again;
  });

  // Bonus XP, or caps for a trinket: spin again after a moment. A trinket asks who carries it.
  useEffect(() => {
    if (phase !== 'landed' || !landed) return;
    const { e } = landed;
    if (e.outcome === 'points') return;
    if (e.outcome === 'trinket' && !e.caps) {
      const t = setTimeout(() => go('carrier'), RC.againMs / 2);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => againRef.current(), RC.againMs);
    return () => clearTimeout(t);
  }, [phase, landed]);

  // Online, the trinket has its carrier: the reel spins again.
  const carried = !!shared && phase === 'carrier' && !trinketOf(state, player);
  useEffect(() => {
    if (carried) againRef.current();
  }, [carried]);

  const chips = oddsChips(level, share);
  const head = reelHead(state, level, player);
  /** A player's color, and the words on it. */
  const colorOf = (p: PlayerIndex) => {
    if (!state.coop) return undefined;
    const c = playerColor(playerAt(state.coop, p).colorId);
    return { '--pc': c.shade, '--ink': c.light ? '#2b2520' : '#ffffff' } as CSSProperties;
  };
  const words = landed
    ? resultWords(landed.e, {
        ...(landed.e.itemId ? { item: ITEMS[landed.e.itemId]?.name ?? '' } : {}),
      })
    : null;
  const won = phase === 'landed' || phase === 'carrier';
  const carriers = state.hikers.filter(
    (h) => h.status !== 'abandoned' && (!state.coop || playerOf(state, h.id) === player),
  );

  return (
    <div
      className={styles.box}
      data-won={won || undefined}
      data-reduced={reduced || undefined}
      data-narrow={demo ? '' : undefined}
      style={demo ? { width: demo.width } : undefined}
    >
      {pickedUp && <PickedUpNote timed className={styles.pickedUp} />}
      {head && (
        <div className={styles.whose} style={colorOf(player)}>
          <b>{head.title}</b>
          <span>
            {head.share}
            {head.least && <em>{head.least}</em>}
          </span>
        </div>
      )}
      <div className={styles.head}>
        <b>ROLL FOR SKILL POINTS</b>
        <span>{bandWords(level, share)}</span>
      </div>
      <div
        className={styles.window}
        onClick={(ev) => {
          ev.stopPropagation();
          stop();
        }}
        role="button"
        tabIndex={-1}
        aria-label="Stop the reel"
      >
        <div
          className={styles.strip}
          ref={stripEl}
          // Narrower, the marker is still in the middle: the strip moves over by half of what's cut.
          style={demo ? { marginLeft: (demo.width - RC.width) / 2 } : undefined}
        >
          {strip.map((t, i) => (
            <Tile key={`${round}-${i}`} tile={t} win={won && landed?.k === i} />
          ))}
        </div>
        <div className={styles.marker} aria-hidden="true" />
      </div>
      <div className={styles.odds}>
        {chips.map((c) => (
          <span key={c.key} style={{ '--rc': c.color } as CSSProperties}>
            <i />
            {c.label} <em>{c.chance}</em>
          </span>
        ))}
      </div>

      {phase === 'empty' ? null : !won ? (
        <>
          <div className={styles.btnRow}>
            <button
              type="button"
              className={styles.stop}
              disabled={phase !== 'spin'}
              data-sound="none"
              autoFocus={!demo}
              onClick={(ev) => {
                ev.stopPropagation();
                stop();
              }}
            >
              STOP!
            </button>
          </div>
          <p className={styles.hint} data-bright={hint || undefined}>
            {phone
              ? 'TAP THE REEL OR PRESS STOP'
              : demo
                ? 'CLICK THE REEL OR PRESS STOP'
                : 'CLICK THE REEL, PRESS SPACE, OR PRESS STOP'}
          </p>
        </>
      ) : (
        words && (
          <div className={styles.result} role="status">
            <b data-tone={words.tone}>
              {words.stamp}
              {words.wise && <small>{words.wise}</small>}
            </b>
            <p>{words.line}</p>
            {!reduced && (
              <Burst color={landed ? (strip[landed.k]?.color ?? '#E9B44C') : '#E9B44C'} />
            )}
          </div>
        )
      )}

      {phase === 'carrier' && landed?.e.itemId && (
        <div className={styles.carrier} role="dialog" aria-label="Who carries it?">
          <img src={ASSETS.itemTrim(ITEMS[landed.e.itemId]?.art ?? '')} alt="" />
          <b>WHO CARRIES IT?</b>
          <div className={styles.carriers}>
            {carriers.map((h) => {
              const room = hasBagRoom(state, h);
              return (
                <button
                  key={h.id}
                  type="button"
                  disabled={!room}
                  data-sound="confirm"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onGive(h.id);
                    if (!shared) againRef.current();
                  }}
                >
                  {h.name}
                  <small>{room ? 'has room' : 'bag full'}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {onContinue &&
        ((phase === 'landed' && landed?.e.outcome === 'points') || phase === 'empty') && (
          <div className={styles.btnRow}>
            <button
              type="button"
              className={styles.go}
              data-next={next !== undefined || undefined}
              style={next === undefined ? undefined : colorOf(next)}
              data-sound="confirm"
              autoFocus
              onClick={(ev) => {
                ev.stopPropagation();
                onContinue();
              }}
            >
              {next === undefined || !state.coop
                ? 'CONTINUE'
                : `${playerAt(state.coop, next).name.toUpperCase()}, SPIN`}
            </button>
          </div>
        )}
    </div>
  );
}

const STAR =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2l2.9 6.9L22 9.6l-5.5 4.8L18.2 22 12 18.1 5.8 22l1.7-7.6L2 9.6l7.1-.7z'/%3E%3C/svg%3E\")";

function Tile({ tile, win }: { tile: ReelTile; win: boolean }) {
  return (
    <div
      className={styles.tile}
      data-kind={tile.kind}
      data-win={win || undefined}
      style={{ '--rc': tile.color, '--star': STAR } as CSSProperties}
    >
      {tile.kind === 'points' && (
        <>
          <span className={styles.star} />
          <span className={styles.n}>+{tile.points}</span>
          <span className={styles.w}>{tile.points === 1 ? 'POINT' : 'POINTS'}</span>
        </>
      )}
      {tile.kind === 'xp' && (
        <>
          <span className={styles.n}>
            +{tile.xp}
            <small> XP</small>
          </span>
          <span className={styles.w}>BONUS XP</span>
          <span className={styles.again}>ROLL AGAIN</span>
        </>
      )}
      {tile.kind === 'trinket' && (
        <>
          {tile.itemId && (
            <img src={ASSETS.itemTrim(ITEMS[tile.itemId]?.art ?? '')} alt="" draggable={false} />
          )}
          <span className={styles.w}>FREE TRINKET</span>
          <span className={styles.again}>ROLL AGAIN</span>
        </>
      )}
    </div>
  );
}

/** Confetti in the landed tile's color, from under the reel. */
function Burst({ color }: { color: string }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 + (i % 7) * 0.3;
        const far = 120 + ((i * 37) % 220);
        return {
          dx: Math.cos(a) * far,
          dy: Math.sin(a) * far * 0.6 - 120,
          spin: ((i * 53) % 720) - 360,
          color: i % 2 ? color : ['#E9B44C', '#F3E3B3', '#CF5A2C'][i % 3]!,
        };
      }),
    [color],
  );
  return (
    <span className={styles.burst} aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          style={
            {
              background: b.color,
              '--dx': `${b.dx}px`,
              '--dy': `${b.dy}px`,
              '--spin': `${b.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
