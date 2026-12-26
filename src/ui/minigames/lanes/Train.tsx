/**
 * Train! on the GPS (docs/design/17-minigames-lanes.md, section 2; mockups
 * 4-train.png and 5-train-fog.png; run and grab in 53, section 12, mock-up
 * docs/mockups/dec7/train.png), in scene units (320 × 240): tracks across
 * the screen, the party's sprite running along them (A D or the arrows) and
 * hopping between them (W S or the arrows), gear glowing on the tracks to
 * grab, and trains warned by a flashing headlight and a "!" at the edge they
 * come from. With fog (Tiers IV and V), the far side is hidden: the warnings
 * show through, dimmed, and trains only appear as they come out of it. On a
 * phone (60-phone-controls.md, section 8): the RUN stick runs, and pushed up
 * or down it hops a track, once per push; a swipe up or down hops too
 * (phoneLanes.ts). In pass and play (72-pass-and-play.md, section 7.3) the
 * clock is cut into the players' parts, and the other player's hikers wait
 * after the current player's, dimmed. Online (88-minigames-online.md, section
 * 2) every player runs at once on the same tracks: the others' sprites are
 * see-through, and whoever gets to a piece of gear first has it.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import {
  newTrain,
  offTracks,
  result,
  run,
  runnerOf,
  runnersIn,
  spriteAt,
  tick,
  TRAIN_RULES,
  trainSpan,
  type Gear,
  type GearKind,
  type Train as TrainT,
  type TrainAct,
} from '../../../minigames/train/logic';
import { TIER_LABELS } from '../../../minigames/types';
import { PixelHeart } from '../../icons/PixelHeart';
import { art as dodgeArt } from '../dodge/parts/drawTypes';
import { outKey, useTinted } from '../dodge/tint';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import { clock, pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { playSound, useFrameSounds, useMgLoop, type FrameSound } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './Lanes.module.css';
import { useLaneInput } from './useLaneInput';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { trainBot } from '../../../minigames/train/bot';
import { useDemoBot, useDemoMode } from '../demo';
import { stripIds } from '../quick/strip';
import { useKeys } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine, usePlayerTouch } from '../phone/playTouch';
import { stickHop, TRAIN_PHONE } from './phoneLanes';
import { frameSec, useCountingIn, useGameSpeedRef } from '../gameClock';
import { inPart, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { speedOf } from '../../../minigames/customMods';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const T = BALANCE.minigames.train;
const FIXED = 1 / 120;
const art = (f: string) => asset(`minigames/train/${f}`);
const num = (v: unknown): 'auto' | number => (typeof v === 'number' ? v : 'auto');

/** The words (53-game-text.md). */
const WORDS = {
  hint: 'A D RUN · W S HOP TRACKS · GRAB THE GLOWING GEAR',
  meter: (n: number, goal: number) => `GRABBED ${n}/${goal}`,
};

/** Held keys that run: left or right. */
const RUN_KEYS: Readonly<Record<string, -1 | 1>> = { a: -1, ArrowLeft: -1, d: 1, ArrowRight: 1 };

/** Dropped gear from above, in the greens (about 9 units across, its middle at 0, 0). */
const GEAR_ART: Readonly<Record<GearKind, ReactNode>> = {
  bottle: (
    <>
      <rect
        x={-2.1}
        y={-2.8}
        width={4.2}
        height={7}
        rx={1.2}
        fill={g(7)}
        stroke={g(0)}
        strokeWidth={0.6}
      />
      <rect x={-1.3} y={-4.4} width={2.6} height={1.8} fill={g(1)} />
      <rect x={-1.2} y={-0.6} width={2.4} height={1.6} fill={g(4)} />
    </>
  ),
  map: (
    <>
      <rect x={-4} y={-3} width={8} height={6} fill={g(9)} stroke={g(0)} strokeWidth={0.6} />
      <path d="M-1.3 -3 V3 M1.3 -3 V3" stroke={g(6)} strokeWidth={0.35} />
      <path d="M-3 1 L-1.2 -0.6 L0.6 0.8 L3 -1.4" fill="none" stroke={g(3)} strokeWidth={0.6} />
    </>
  ),
  hat: (
    <>
      <ellipse cx={0} cy={1.2} rx={4.6} ry={1.6} fill={g(2)} stroke={g(0)} strokeWidth={0.6} />
      <rect
        x={-2.5}
        y={-2.8}
        width={5}
        height={4}
        rx={1.2}
        fill={g(4)}
        stroke={g(0)}
        strokeWidth={0.6}
      />
      <rect x={-2.5} y={-0.4} width={5} height={0.9} fill={g(8)} />
    </>
  ),
  phone: (
    <>
      <rect
        x={-2.4}
        y={-3.9}
        width={4.8}
        height={7.8}
        rx={0.9}
        fill={g(1)}
        stroke={g(0)}
        strokeWidth={0.6}
      />
      <rect x={-1.7} y={-3.1} width={3.4} height={5.2} fill={g(8)} />
      <circle cx={0} cy={3} r={0.45} fill={g(6)} />
    </>
  ),
};

/** A piece of gear glowing on its track: two soft rings and the thing itself. */
function GearSprite({ gear, top }: { gear: Gear; top: number }) {
  return (
    <svg
      className={`${styles.thing} ${styles.gear}`}
      viewBox="-11 -11 22 22"
      style={{ left: gear.x - 11, top: top - 11, width: 22, height: 22 }}
      aria-hidden="true"
    >
      <circle r={8} fill={g(9)} opacity={0.12} />
      <circle r={8} fill="none" stroke={g(9)} strokeWidth={0.8} strokeDasharray="1.6 1.1" />
      <circle r={9.8} fill="none" stroke={g(8)} strokeWidth={0.7} strokeDasharray="1.2 1.4" />
      {GEAR_ART[gear.kind]}
    </svg>
  );
}

export function Train({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const fogPick = pickOf(settings, 'fog');
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [all, setGame] = useFed('all', () =>
    newTrain(
      {
        tier,
        lives: num(settings.lives),
        timeSec: num(settings.time),
        grabs: num(settings.grabs),
        fog: fogPick === 'on' || fogPick === 'off' ? fogPick : 'auto',
        extraLives: perHikerCounts(settings, 'prep.lives'),
        slower: slowerShare(prepNumber(settings, 'prep.slower')),
        brighter: prepNumber(settings, 'prep.brighter'),
        // Pass and play (72, section 7.3): the clock split between the players.
        ...(coopOwners ? { coop: coopOwners } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, TRAIN_RULES, speedOf(settings));
  const sayRun = useHeldAct<TrainAct>(shared);
  // The game as this player has it (one who's only looking on: as the first player does).
  const own = all.runners?.[shared.me] ? shared.me : Number(Object.keys(all.runners ?? {})[0] ?? 0);
  const game = runnerOf(all, own);
  const playing = !all.runners || own === shared.me;
  /** Online: this player's done and off the tracks, while the others run on. */
  const off = offTracks(game);
  const peers = Object.keys(all.runners ?? {})
    .filter((seat) => Number(seat) !== own)
    .map((seat) => runnerOf(all, Number(seat)));
  const sceneRef = useRef<HTMLDivElement>(null);
  const reported = useRef(false);
  const tints = useTinted(hikers.map((h) => h.color));
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const running = !still && !game.over && playing && !off;
  const demo = useDemoMode();
  // Phone mode (60, section 8): the RUN stick (its keys run), its push up or down hops.
  const phone = usePhoneInput(TRAIN_PHONE, { active: byId(game.active) });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const { on: together, act } = shared;
  const hopArmed = useRef(true);
  const botStick = useRef({ x: 0, y: 0 });
  const counting = useCountingIn();
  // The game's clock: Slower Minigames slows it (56, section 9.7).
  const speed = useGameSpeedRef();
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const steps = Math.floor(spare / FIXED);
      spare -= steps * FIXED;
      // The RUN stick pushed up or down hops a track, once per push.
      const ph = phoneRef.current;
      if (ph.on && !demo && !counting) {
        const pushed = stickHop(hopArmed.current, ph.stick('run').y);
        hopArmed.current = pushed.armed;
        if (pushed.hop) act({ hop: pushed.hop });
      }
      // (Online the shared game keeps its own time.)
      if (steps > 0 && !together) {
        setGame((s) => {
          let out = s;
          for (let i = 0; i < steps && !out.over; i++) out = tick(out, FIXED);
          return out;
        });
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, together, act, speed, demo, counting, setGame]);

  const hitAt = game.lastHit?.at;
  useEffect(() => {
    if (hitAt !== undefined && !still) playSound('hit');
  }, [hitAt, still]);
  // The horn with the headlight's flash, the rumble going past, the crossing bell while one is near, and a grab.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    for (const t of b.trains) {
      if (a.time < t.warnAt && b.time >= t.warnAt) out.push('train.horn');
      if (a.time < t.enterAt && b.time >= t.enterAt) out.push('train.pass');
    }
    if (b.lastGrab && b.lastGrab.at !== a.lastGrab?.at)
      out.push('train.grab', ['mg.point', { volume: 0.7 }]);
    return out;
  });
  useMgLoop(
    'train.crossing',
    !still && !game.over && game.trains.some((t) => game.time >= t.warnAt && game.time < t.leaveAt),
  );

  useEffect(() => {
    if (!all.over || still || reported.current) return;
    // real time: the pause after the game ends, before the results.
    const id = window.setTimeout(() => {
      reported.current = true;
      onDone(result(all));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [all, still, onDone]);

  // The tracks, centered between the HUDs.
  const trackY = (k: number) => 112 - ((game.tracks - 1) * T.trackGap) / 2 + k * T.trackGap;
  const at = spriteAt(game);
  const input = useLaneInput({
    enabled: running && !demo,
    sceneRef,
    axes: 'vertical',
    anchor: () => ({ x: 160, y: trackY(at) }),
    onDir: (d) => act({ hop: d === 'up' ? -1 : 1 }),
  });
  // On a phone a swipe up or down hops too (a tap does nothing there).
  const touch = usePlayerTouch(sceneRef, phone, running, {
    onSwipe: (way) => {
      if (way === 'up' || way === 'down') act({ hop: way === 'up' ? -1 : 1 });
    },
  });
  const hint = usePhoneHintLine(phone, WORDS.hint, TRAIN_PHONE.hint!);

  // Running: A D or the arrows held (or the RUN stick's), the last one pressed winning.
  const held = useRef<(-1 | 1)[]>([]);
  const steer = () => {
    const dir = held.current.at(-1) ?? 0;
    if (together) sayRun({ run: dir });
    else setGame((s) => run(s, dir));
  };
  const hold = (dir: -1 | 1, on: boolean) => {
    held.current = held.current.filter((d) => d !== dir);
    if (on) held.current.push(dir);
    steer();
  };
  // Pass and play: a new part stands still until the handoff's CONTINUE (and
  // its 3-2-1). The next player starts with no run key held (the last
  // player's let go went unheard while the device passed).
  useCoopWait(game.coop, () => {
    held.current = [];
    setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop), run: 0 } : g));
  });
  useKeys(
    running,
    (k) => {
      const dir = RUN_KEYS[k];
      if (!dir) return false;
      hold(dir, true);
      return true;
    },
    (k) => {
      const dir = RUN_KEYS[k];
      if (dir) hold(dir, false);
    },
  );

  const flashOn = Math.floor(game.time / 0.12) % 2 === 0;
  const both = tier >= T.bothSidesFrom;
  const fogW = 320 * T.fogShare;

  const drawTrain = (tr: TrainT) => {
    const span = trainSpan(tr, game.time);
    if (!span || span.right < -4 || span.left > 324) return null;
    const pieces = ['engine', ...tr.cars];
    return (
      <span
        key={tr.id}
        className={`${styles.thing} ${tr.dir > 0 ? styles.flip : ''}`}
        style={{ left: span.left, top: trackY(tr.track) - 22, width: tr.length, height: 28 }}
      >
        {pieces.map((p, i) => (
          <img
            key={i}
            className={ui.sprite}
            src={art(`train-${p}.png`)}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              left: i === 0 ? 0 : T.engineLength + (i - 1) * T.carLength,
              top: 0,
              width: i === 0 ? T.engineLength : T.carLength,
              height: 28,
            }}
          />
        ))}
      </span>
    );
  };

  const warnings = game.trains.filter((tr) => game.time >= tr.warnAt && game.time < tr.enterAt);
  const who = game.active;
  /** Who's on the tracks now. */
  const up = runnersIn(all).map((r) => r.active);
  const color = byId(who)?.color ?? '#d3dfaf';
  const left = Math.max(0, game.lengthSec - game.time);
  const got = game.grabs[who] ?? 0;
  const grabbed = [game, ...peers].flatMap((r) =>
    r.lastGrab && game.time - r.lastGrab.at < 0.5 ? [r.lastGrab] : [],
  );
  const blinkOn = Math.floor(game.time / 0.1) % 2 === 0;

  // The pop-up's demo: the bot runs and hops through the same handlers.
  useDemoBot(demo && running, game, trainBot, (a) => {
    // On a phone, the demo moves the RUN stick's knob as the bot runs and hops.
    botStick.current = 'hop' in a ? { ...botStick.current, y: a.hop } : { x: a.run, y: 0 };
    phone.mirror('run', botStick.current);
    act(a);
  });
  // Online, it also plays for someone who's gone.
  useSeatBots(shared, all, all.over, (g, seat, mem, rng, time) => {
    const theirs = runnerOf(g, seat);
    return g.runners?.[seat] && !offTracks(theirs) ? trainBot(theirs, mem, rng, time) : null;
  });
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        {...(phone.on
          ? touch
          : { onPointerDown: input.onPointerDown, onPointerUp: input.onPointerUp })}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* The tracks. */}
        {Array.from({ length: game.tracks }, (_, k) => (
          <span
            key={k}
            className={styles.row}
            style={{ top: trackY(k) - 8, backgroundImage: `url(${art('tile-rail.png')})` }}
          />
        ))}

        {/* Trains, then the sprite (facing the way it runs, with a little dust behind). */}
        {game.trains.map(drawTrain)}
        {peers
          .filter((r) => !offTracks(r))
          .map((r) => (
            <img
              key={`r${r.active}`}
              className={`${ui.sprite} ${styles.hiker}`}
              data-hop={r.hop ? '' : undefined}
              data-left={r.run < 0 || undefined}
              src={tints[byId(r.active).color] ?? dodgeArt('person.png')}
              alt=""
              draggable={false}
              style={{
                left: r.x - T.hitHalf,
                top: trackY(spriteAt(r)) - 11,
                opacity: r.safeFor > 0 && !blinkOn ? SEE_THROUGH / 2 : SEE_THROUGH,
              }}
            />
          ))}
        {!off &&
          game.run !== 0 &&
          [0, 1, 2].map((k) => (
            <span
              key={`d${k}`}
              className={styles.dash}
              style={{ left: game.x - game.run * (9 + k * 4) - 1.5, top: trackY(at) - 5 + k * 1.5 }}
            />
          ))}
        {!off && (
          <img
            className={`${ui.sprite} ${styles.hiker}`}
            data-hop={game.hop ? '' : undefined}
            data-safe={game.safeFor > 0 || undefined}
            data-left={game.run < 0 || undefined}
            src={tints[color] ?? dodgeArt('person.png')}
            alt=""
            draggable={false}
            style={{ left: game.x - T.hitHalf, top: trackY(at) - 11 }}
          />
        )}

        {/* Fog over the far side(s) trains come from. */}
        {game.fog && (
          <>
            <span
              className={styles.fog}
              style={{
                right: 0,
                width: fogW,
                background: `linear-gradient(90deg, transparent, ${g(8)}e6 45%, ${g(8)}f5)`,
              }}
            />
            {both && (
              <span
                className={styles.fog}
                style={{
                  left: 0,
                  width: fogW,
                  background: `linear-gradient(270deg, transparent, ${g(8)}e6 45%, ${g(8)}f5)`,
                }}
              />
            )}
          </>
        )}

        {/* The gear glows through the fog; a grab rings out. */}
        {game.gear.map((gr) => (
          <GearSprite key={gr.id} gear={gr} top={trackY(gr.track) - 1} />
        ))}
        {grabbed.map((grab) => (
          <span
            className={styles.burst}
            style={{ left: grab.x, top: trackY(grab.track) - 1 }}
            key={`g${grab.hikerId}${grab.at}`}
          />
        ))}

        {/* Warnings: the headlight flashing at the edge it comes from, and a "!" (dimmed in fog). */}
        {warnings.map((tr) => {
          const x = tr.dir < 0 ? 296 : 0;
          const dim = game.fog ? 0.55 : 1;
          return (
            <span key={`w${tr.id}`}>
              {flashOn && (
                <img
                  className={`${ui.sprite} ${styles.thing}`}
                  src={art('headlight.png')}
                  alt=""
                  draggable={false}
                  style={{
                    left: x,
                    top: trackY(tr.track) - 18,
                    width: 24,
                    height: 24,
                    opacity: dim,
                  }}
                />
              )}
              <span
                className={`${ui.text} ${styles.mark}`}
                style={{
                  left: tr.dir < 0 ? 284 : 29,
                  top: trackY(tr.track) - 24,
                  opacity: dim,
                }}
              >
                !
              </span>
            </span>
          );
        })}

        {hint.inScene && (
          <p className={`${ui.muted} ${styles.hint}`}>
            {hint.text}
            {game.fog ? ' · FOG: TRAINS APPEAR LATE' : ''}
          </p>
        )}

        {/* The top HUD: the active hiker's grabs, and the clock under it. */}
        <div className={`${ui.box} ${hud.name}`}>TRAIN!</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>{WORDS.meter(got, game.goal)}</span>
          <Bar value={got / game.goal} />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        {game.coop && game.coop.parts.length > 1 ? (
          // Pass and play: the clock cut into the players' parts, filling as it goes (72, section 7.3).
          <div className={`${ui.box} ${styles.clock}`} data-coop="">
            <CoopTimerBar run={game.coop} at={game.lengthSec - left} />
          </div>
        ) : (
          <div className={`${ui.box} ${styles.clock}`}>{clock(left)}</div>
        )}

        {/* Each hiker with their hearts; the active one outlined. */}
        <div className={`${ui.box} ${hud.panel}`}>
          <span className={styles.slots}>
            {/* The hiker playing now leads (50, section 2); in pass and play the
                other player's hikers wait after, dimmed (72, section 7.3). */}
            {[
              ...stripIds(
                game.order.filter((id) => inPart(game.coop, id)),
                who,
              ),
              ...game.order.filter((id) => !inPart(game.coop, id)),
              // Online, everyone else's after them.
              ...peers.flatMap((r) => stripIds(r.order, r.active)),
            ].map((id) => {
              const lives = game.lives[id] ?? 0;
              return (
                <span
                  key={id}
                  className={styles.slot}
                  data-active={(up.includes(id) && !still && !game.over) || undefined}
                  data-out={lives === 0 || undefined}
                  data-waiting={!inPart(game.coop, id) || undefined}
                >
                  <img
                    className={ui.sprite}
                    src={
                      (lives === 0 ? tints[outKey(byId(id).color)] : undefined) ??
                      tints[byId(id).color] ??
                      dodgeArt('person.png')
                    }
                    alt=""
                    draggable={false}
                  />
                  <span className={styles.slotName}>
                    {byId(id).name.toUpperCase()}{' '}
                    <span className={styles.slotState}>
                      {game.grabs[id] ?? 0}/{game.goal}
                    </span>
                  </span>
                  <span className={styles.hearts}>
                    {Array.from({ length: game.startLives[id] ?? game.maxLives }, (_, i) => (
                      <span key={i} data-lit={i < lives || undefined}>
                        <PixelHeart flat />
                      </span>
                    ))}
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
