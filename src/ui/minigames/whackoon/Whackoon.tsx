/**
 * Whackoon on the GPS (docs/design/14-minigames-trail-blocks.md, section 4;
 * mockup 6-whackoon.png), in scene units (320 × 240): raccoons pop out of
 * ribbed trash cans at a campsite; click or tap one to whack it with the
 * mallet (the cursor: Wyatt's hammer, Nov 25). Everyone plays at once on one clock.
 *
 * - Each raccoon's bandit mask is in a hiker's color; the bottom bar shows
 *   each hiker's squares filling with whacks on their color, and DONE.
 * - A done hiker's raccoons still pop up: whacking one does nothing, and the
 *   mallet rests for a moment.
 * - Skunks are decoys: a whacked skunk sprays a fog over the cans and takes
 *   time off the clock.
 * - On a phone (60-phone-controls.md, section 8), a tap whacks.
 * - Pass and play (72-pass-and-play.md, sections 7.3 and 7.4): the clock bar
 *   is cut into the players' parts; the part's hikers lead the bar and the
 *   other player's wait after them, dimmed. A player's hikers count
 *   together: their squares fill in line order.
 * - Online (88-minigames-online.md, section 2): everyone whacks on one board,
 *   and the others' pointers show where their mallets are.
 */
import { TIER_LABELS } from '../../../minigames/types';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import {
  isDone,
  newWhackoon,
  result,
  teamOf,
  teamWhacks,
  tick,
  restUntil,
  whack,
  WHACKOON_SHARED,
} from '../../../minigames/whackoon/logic';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { HikerToken } from '../HikerToken';
import { Bar } from '../Bar';
import { usePhoneInput } from '../phone';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, playSound, useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { tintKey, useTintedArt } from '../tintArt';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import { WHACKOON_PHONE } from './phoneWhackoon';
import styles from './Whackoon.module.css';
import { slowerShare } from '../../../minigames/popups/common';
import { prepNumber } from '../../../minigames/prepare';
import { whackoonBot } from '../../../minigames/whackoon/bot';
import { useDemoBot, useDemoMode } from '../demo';
import { frameSec, useGameSpeedRef } from '../gameClock';
import { speedOf } from '../../../minigames/customMods';
import { useSeats } from '../onlinePlay';
import { useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const W = BALANCE.minigames.whackoon;
const FIXED = 1 / 120;
const file = (f: string) => `minigames/whackoon/${f}`;
const art = (f: string) => asset(file(f));
/** The bandit masks, tinted in each hiker's color. */
const MASKS = ['raccoon-up-mask.png', 'raccoon-peek-mask.png', 'raccoon-bonk-mask.png'].map(file);
/** The cans' rows (their tops; the 36 × 44 cans sit 4 units higher than the old ones) and columns (their middles). */
const ROWS = [58, 106, 154];
const COLS: Readonly<Record<number, readonly number[]>> = {
  3: [95, 160, 225],
  4: [70, 130, 190, 250],
};

export function Whackoon({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const skunks = pickOf(settings, 'skunks');
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newWhackoon(
      {
        tier,
        skunks: skunks === 'on' || skunks === 'off' ? skunks : 'auto',
        slower: slowerShare(prepNumber(settings, 'prep.slower')),
        noSkunks: prepNumber(settings, 'prep.noSkunks') > 0,
        fewerWhacks: prepNumber(settings, 'prep.bait'),
        // Pass and play (72, section 7.3): the clock split between the players.
        ...(coopOwners ? { coop: coopOwners } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  // Online: everyone's on this board (88, section 2).
  const shared = useShared(game, setGame, WHACKOON_SHARED, speedOf(settings));
  const sceneRef = useRef<HTMLDivElement>(null);
  const [mallet, setMallet] = useFed<{ x: number; y: number; at: number } | null>('mallet', null);
  const reported = useRef(false);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const tints = useTintedArt(
    MASKS,
    hikers.map((h) => h.color),
  );
  const cols = COLS[game.cols] ?? COLS[3]!;
  const spot = (i: number) => ({ x: cols[i % game.cols]!, y: ROWS[Math.floor(i / game.cols)]! });

  const running = !still && !game.over;
  const ticking = running && !shared.on;
  const demo = useDemoMode();
  // The game's clock: Slower Minigames slows it (56, section 9.7).
  const speed = useGameSpeedRef();
  useEffect(() => {
    if (!ticking) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const steps = Math.floor(spare / FIXED);
      spare -= steps * FIXED;
      if (steps > 0) {
        setGame((s) => {
          let out = s;
          for (let i = 0; i < steps && !out.over; i++) out = tick(out, FIXED);
          return out;
        });
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [ticking, speed, setGame]);

  useEffect(() => {
    if (!game.over || still || reported.current) return;
    // real time: the pause after the game ends, before the results.
    const id = window.setTimeout(() => {
      reported.current = true;
      onDone(result(game));
    }, 1600);
    return () => window.clearTimeout(id);
  }, [game, still, onDone]);

  /** The can under a scene point (its sprite, or the raccoon above it). */
  const canAt = (p: { x: number; y: number }) =>
    game.cans.findIndex((_, i) => {
      const c = spot(i);
      return p.x >= c.x - 20 && p.x <= c.x + 20 && p.y >= c.y - 14 && p.y <= c.y + 44;
    });

  // A raccoon chitters as it pops up (a skunk just pops).
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    b.cans.forEach((m, i) => {
      if (m && m !== a.cans[i] && m.upAt !== a.cans[i]?.upAt) {
        out.push(m.kind === 'raccoon' ? 'raccoon.chitter' : 'mg.pop');
      }
      // Online: the others' whacks are heard too.
      if (m?.by !== undefined && m.by !== shared.me && a.cans[i]?.by === undefined)
        out.push('whackoon.bonk');
    });
    return out;
  });
  useClockTicks(game.timeLeft, running);

  const onDown = (e: ReactPointerEvent) => {
    if (!running) return;
    e.preventDefault();
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setMallet({ x: p.x, y: p.y, at: game.time });
    const i = canAt(p);
    if (i < 0) return;
    const { outcome } = whack(game, i, shared.me);
    if (outcome === 'bonk') mgSfx('whackoon.bonk');
    if (outcome === 'spray' || outcome === 'wasted') playSound('miss');
    if (outcome !== 'empty') shared.act({ can: i });
  };
  const onMove = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setMallet((old) => ({ x: p.x, y: p.y, at: old?.at ?? -9 }));
  };

  usePhoneInput(WHACKOON_PHONE);

  const allDone = game.order.every((id) => isDone(game, id));
  const fogged = game.time < game.fogUntil;
  const swinging = mallet && game.time - mallet.at < W.mallet.swingSec;
  const resting = game.time < restUntil(game, shared.me);
  // (In pass and play only the part's hikers' raccoons pop up.)
  const done = game.order.filter((id) => isDone(game, id) && inPart(game.coop, id));
  const names = done.map((id) => byId(id).name.toUpperCase());
  const hint =
    game.over || !done.length
      ? null
      : done.length === 1
        ? `${names[0]} IS DONE. SKIP ${names[0]}’S RACCOONS.`
        : `${names.slice(0, -1).join(', ')} AND ${names.at(-1)} ARE DONE. SKIP THEIR RACCOONS.`;

  // The pop-up's demo: the bot whacks a can, as a click would.
  useDemoBot(demo && running, game, whackoonBot, (i) => shared.act({ can: i }));
  // Online, it also plays for someone who's gone.
  useSeatBots(shared, game, game.over, (g, _, mem, rng, time) => {
    const can = whackoonBot(g, mem, rng, time);
    return can === null ? null : { can };
  });
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerLeave={() => setMallet(null)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <img className={`${ui.sprite} ${styles.bg}`} src={art('bg.png')} alt="" draggable={false} />

        {/* The cans, and whatever's up in them. */}
        {game.cans.map((m, i) => {
          const c = spot(i);
          const peek = m && game.time - m.upAt < W.peekSec;
          const frame = !m
            ? null
            : m.kind === 'skunk'
              ? peek
                ? 'skunk-peek.png'
                : 'skunk-up.png'
              : m.bonkedAt !== undefined
                ? 'raccoon-bonk.png'
                : peek
                  ? 'raccoon-peek.png'
                  : 'raccoon-up.png';
          const color = m?.color ? byId(m.color)?.color : undefined;
          const mask = frame && color ? file(frame.replace('.png', '-mask.png')) : null;
          return (
            <span key={i}>
              {frame && (
                <img
                  className={`${ui.sprite} ${styles.critter}`}
                  data-peek={peek || undefined}
                  src={art(frame)}
                  alt={
                    m?.kind === 'skunk'
                      ? 'A skunk'
                      : m?.color
                        ? `A raccoon in ${byId(m.color)?.name}’s color`
                        : 'A raccoon'
                  }
                  draggable={false}
                  style={{ left: c.x - 18, top: c.y - 12 }}
                />
              )}
              {mask && color && tints[tintKey(mask, color)] && (
                <img
                  className={`${ui.sprite} ${styles.critter}`}
                  data-peek={peek || undefined}
                  src={tints[tintKey(mask, color)]}
                  alt=""
                  draggable={false}
                  style={{ left: c.x - 18, top: c.y - 12 }}
                />
              )}
              {m?.bonkedAt !== undefined && (
                <img
                  className={`${ui.sprite} ${styles.stars}`}
                  src={art('stars.png')}
                  alt=""
                  draggable={false}
                  style={{ left: c.x - 12, top: c.y - 18 }}
                />
              )}
              <img
                className={`${ui.sprite} ${styles.can}`}
                src={art(m ? 'can-open.png' : 'can.png')}
                alt=""
                draggable={false}
                style={{ left: c.x - 18, top: c.y }}
              />
            </span>
          );
        })}

        {/* The skunk's spray over the cans. */}
        {fogged && (
          <span className={styles.fog} aria-hidden="true">
            {[
              [60, 54],
              [150, 60],
              [200, 120],
              [80, 130],
              [140, 150],
            ].map(([x, y], k) => (
              <img
                key={k}
                className={ui.sprite}
                src={art('spray.png')}
                alt=""
                draggable={false}
                style={{ left: x, top: y }}
              />
            ))}
          </span>
        )}

        {hint && <p className={`${ui.text} ${styles.hint}`}>{hint}</p>}

        {/* The mallet (resting for a moment after a wasted whack). */}
        {mallet && running && (
          <img
            className={`${ui.sprite} ${styles.mallet}`}
            data-resting={resting || undefined}
            src={art(swinging ? 'mallet-whack.png' : 'mallet-ready.png')}
            alt=""
            draggable={false}
            style={{
              left: mallet.x - W.mallet.hotX,
              top: mallet.y - W.mallet.hotY,
              width: W.mallet.w,
              height: W.mallet.h,
            }}
          />
        )}

        {/* (Pass and play: the last player done early, with the first one short, says neither.) */}
        {game.over && (allDone || game.timeLeft <= 0) && (
          <span className={`${hud.pop} ${styles.big}`} style={{ left: 160, top: 100 }}>
            {allDone ? 'EVERYONE DONE!' : 'TIME’S UP'}
          </span>
        )}

        {/* The top HUD: the shared clock. */}
        <div className={`${ui.box} ${hud.name}`}>WHACKOON</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>TIME</span>
          {game.coop && game.coop.parts.length > 1 ? (
            // Pass and play: cut into the players' parts, filling as it goes (72, section 7.3).
            <CoopTimerBar run={game.coop} at={game.clockSec - game.timeLeft} />
          ) : (
            <Bar value={game.timeLeft / game.clockSec} live />
          )}
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        {/* Each hiker's squares, filled by whacks on their color. In pass and play
            the part's hikers lead, the other player's wait after them, dimmed, and a
            player's hikers fill their squares together, in line order (72, sections 7.3, 7.4). */}
        <div className={`${ui.box} ${hud.panel}`}>
          <span className={styles.hikers}>
            {partFirst(game.coop, game.order).map((id) => {
              const h = byId(id);
              const before = teamOf(game, id).indexOf(id) * game.target;
              const got = Math.max(0, Math.min(game.target, teamWhacks(game, id) - before));
              return (
                <span
                  key={id}
                  className={styles.who}
                  data-waiting={!inPart(game.coop, id) || undefined}
                >
                  <HikerToken hiker={h} size={10} state={isDone(game, id) ? 'safe' : undefined} />
                  <span className={styles.whoWords}>
                    <span>
                      {h.name.toUpperCase()}
                      {isDone(game, id) && <span className={styles.doneWord}> DONE</span>}
                    </span>
                    <span className={styles.squares} aria-label={`${got} of ${game.target}`}>
                      {Array.from({ length: game.target }, (_, k) => (
                        <span
                          key={k}
                          style={k < got ? { background: h.color } : undefined}
                          data-on={k < got || undefined}
                        />
                      ))}
                    </span>
                  </span>
                </span>
              );
            })}
          </span>
        </div>
      </div>
    </PixelScreen>
  );
}
