/**
 * Firefly Catch on the GPS (docs/design/18-minigames-quick.md, section 2;
 * an opportunity since 48-hikers-games-and-gallery.md, section 6.13), in
 * scene units (320 × 240): a night meadow, the play box drawn as a thin light
 * frame, the jar ring in the active hiker's color, and several fireflies.
 * Colored ones glow and carry a resource; the golden one glows gold and soon
 * flies off. The ring drifts toward the pointer (or moves with the arrows);
 * a tap catches what's in it, and the catch flies down into the hiker's jar
 * in the bottom bar. In Phone mode (60-phone-controls.md, section 8) the
 * left stick moves the ring and CATCH catches.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { fireflyBot } from '../../../minigames/fireflyCatch/bot';
import { ghostOf } from '../../../minigames/fireflyCatch/ghost';
import {
  aimAt,
  isDark,
  newFireflyCatch,
  result,
  steer,
  tap,
  tick,
  type Fly,
  type FireflyState,
} from '../../../minigames/fireflyCatch/logic';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { TIER_LABELS } from '../../../minigames/types';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import { GhostLayer, Ghosts } from '../Ghosts';
import { useOnlinePlay } from '../onlinePlay';
import { PixelScreen } from '../PixelScreen';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, playSound, useClockTicks } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './FireflyCatch.module.css';
import q from './Quick.module.css';
import { TurnBar } from './TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from './useQuick';
import { PHONE } from './phoneFireflyCatch';
import { usePhoneHint, usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const F = BALANCE.minigames.fireflyCatch;
const BOX = F.box;
const art = (f: string) => asset(`minigames/firefly-catch/${f}`);
/** The colored fireflies' glows, by resource (Claude's call), and the golden one's. */
const COLORED = ['#7FD3E6', '#CDA6EE', '#F0875A'] as const;
const GOLDEN = '#E9B44C';

const STEER_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  a: [-1, 0],
  ArrowRight: [1, 0],
  d: [1, 0],
  ArrowUp: [0, -1],
  w: [0, -1],
  ArrowDown: [0, 1],
  s: [0, 1],
};

function glowOf(s: FireflyState, f: { kind: Fly['kind']; res?: string }): string | null {
  if (f.kind === 'golden') return GOLDEN;
  if (f.kind === 'colored') return COLORED[Math.max(0, s.pool.indexOf(f.res ?? '')) % 3]!;
  return null;
}

export function FireflyCatch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const play = useOnlinePlay();
  const [game, setGame] = useFed('game', () =>
    newFireflyCatch(
      {
        tier,
        pool: resourcePool(settings),
        catches: typeof settings.catches === 'number' ? settings.catches : 'auto',
        timeSec: typeof settings.time === 'number' ? settings.time : 'auto',
        oneMap: !!play?.oneMap,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  const who = current(game.turns);
  const onTurn = playing(game.turns);
  const color = who ? byId(who).color : '#d3dfaf';
  // Phone mode (60, section 8): the stick holds the arrows, CATCH is Space.
  const phone = usePhoneInput(PHONE, { active: who ? byId(who) : undefined });
  const touchPlay = !phone.on;

  const press = () => {
    const out = tap(game);
    if (out === game) return;
    if (out.lastCatch !== game.lastCatch)
      mgSfx(out.lastCatch?.kind === 'golden' ? 'mg.point' : 'firefly.catch');
    else playSound('miss');
    setGame(out);
  };
  useClockTicks(game.timeLeft, running);

  // The arrows held, as one direction.
  const held = useRef(new Set<string>());
  const steerHeld = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      x += STEER_KEYS[k]![0];
      y += STEER_KEYS[k]![1];
    }
    setGame((s) => steer(s, x, y));
  };
  useKeys(
    running && !demo,
    (key) => {
      if (key === ' ' || key === 'Enter') {
        press();
        return true;
      }
      if (!STEER_KEYS[key]) return false;
      held.current.add(key);
      steerHeld();
      return true;
    },
    (key) => {
      if (!STEER_KEYS[key]) return;
      held.current.delete(key);
      steerHeld();
    },
  );
  const aim = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => aimAt(s, p.x, p.y));
  };

  const caughtBy = (id: string) =>
    id === who && !game.over ? game.caught : (game.record[id] ?? 0);
  // The last catch flying down to the jar (its slot's spot along the bottom bar).
  const toJar = game.lastCatch ? (game.time - game.lastCatch.at) / F.toJarSec : 1;
  const jarIndex = Math.max(0, game.turns.order.indexOf(game.lastCatch?.by ?? ''));
  const jarX = 5 + (310 / Math.max(1, hikers.length)) * (jarIndex + 0.5) - 32;
  const flying = game.lastCatch && toJar < 1 ? game.lastCatch : null;
  const gotFresh = game.lastCatch && game.time - game.lastCatch.at < 0.9 ? game.lastCatch : null;
  const missFresh = game.lastMiss && game.time - game.lastMiss.at < 0.6;
  const missSec = F.tiers[tier].missSec;

  // The pop-up's demo on a phone: the knob leans the way the ring goes, CATCH lights on a tap.
  const shownRing = useRef(game.ringAt);
  useEffect(() => {
    if (!demo || !phone.on) return;
    const dx = game.ringAt.x - shownRing.current.x;
    const dy = game.ringAt.y - shownRing.current.y;
    shownRing.current = game.ringAt;
    const len = Math.hypot(dx, dy);
    phone.mirror('move', len > 1e-3 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 });
  }, [demo, phone, game.ringAt]);
  const tappedAt = Math.max(game.lastCatch?.at ?? -1, game.lastMiss?.at ?? -1);
  const tapped = tappedAt >= 0 && game.time - tappedAt < 0.25;
  useEffect(() => {
    phone.mirror('catch', tapped);
  }, [phone, tapped]);
  const hintInStrip = usePhoneHint(PHONE.hint);

  // The pop-up's demo: the bot drifts the ring and taps through the same handlers.
  useDemoBot(demo && running, game, fireflyBot, (a) =>
    a === 'tap' ? press() : setGame((s) => aimAt(s, a.aim.x, a.aim.y)),
  );
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        onPointerMove={(e) => running && !demo && touchPlay && aim(e)}
        onPointerDown={(e) => {
          // On a phone the stick and CATCH play: a stray tap doesn't miss.
          if (!running || demo || !touchPlay) return;
          e.preventDefault();
          aim(e);
          press();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <img className={`${ui.sprite} ${q.bg}`} src={art('bg.png')} alt="" draggable={false} />
        <span
          className={styles.box}
          style={{
            left: BOX.left,
            top: BOX.top,
            width: BOX.right - BOX.left,
            height: BOX.bottom - BOX.top,
          }}
        />

        {/* Online, the others' rings in the same meadow. */}
        <GhostLayer>
          <Ghosts
            mine={ghostOf(game)}
            nameAt={(o) => ({ x: o.x, y: o.y - game.ring / 2 - 3 })}
            draw={(o, c) => (
              <circle
                cx={o.x}
                cy={o.y}
                r={game.ring / 2 - 0.75}
                fill="none"
                stroke={c}
                strokeWidth={1.5}
              />
            )}
          />
        </GhostLayer>
        {onTurn && (
          <>
            {/* The jar ring, in the hiker's color. */}
            <span
              className={styles.ring}
              style={{
                left: game.ringAt.x - game.ring / 2,
                top: game.ringAt.y - game.ring / 2,
                width: game.ring,
                height: game.ring,
                borderColor: color,
              }}
            />
            {game.flies.map((f) => {
              const glow = glowOf(game, f);
              const dark = isDark(game, f);
              // The golden one blinks in its last half second.
              const leaving =
                f.leaveAt !== undefined &&
                f.leaveAt - game.turnTime < 0.5 &&
                Math.floor(game.turnTime * 10) % 2 === 0;
              return (
                <span key={f.id}>
                  {glow && !dark && (
                    <span
                      className={styles.glow}
                      style={{ left: f.x - 7, top: f.y - 7, background: glow }}
                    />
                  )}
                  <img
                    className={`${ui.sprite} ${q.thing}`}
                    src={art(dark ? 'firefly-dim.png' : 'firefly.png')}
                    alt=""
                    draggable={false}
                    style={{
                      left: f.x - 7.5,
                      top: f.y - 7.5,
                      width: 15,
                      height: 15,
                      opacity: leaving ? 0.35 : 1,
                    }}
                  />
                  {f.kind === 'colored' && f.res && !dark && (
                    <img
                      className={`${ui.sprite} ${q.thing}`}
                      src={asset(`resources-green/${f.res}.png`)}
                      alt=""
                      draggable={false}
                      style={{ left: f.x + 3, top: f.y - 10, width: 7, height: 7 }}
                    />
                  )}
                </span>
              );
            })}
          </>
        )}

        {/* A caught firefly, flying down to the jar. */}
        {flying && (
          <span>
            {glowOf(game, flying) && (
              <span
                className={styles.glow}
                style={{
                  left: flying.x + (jarX + 9 - flying.x) * toJar - 5,
                  top: flying.y + (218 - flying.y) * toJar - 5,
                  width: 10,
                  height: 10,
                  background: glowOf(game, flying)!,
                }}
              />
            )}
            <img
              className={`${ui.sprite} ${q.thing}`}
              src={art('firefly.png')}
              alt=""
              draggable={false}
              style={{
                left: flying.x + (jarX + 9 - flying.x) * toJar - 5,
                top: flying.y + (218 - flying.y) * toJar - 5,
                width: 10,
                height: 10,
              }}
            />
          </span>
        )}

        {gotFresh && (
          <span className={q.word} style={{ left: gotFresh.x, top: Math.max(36, gotFresh.y - 12) }}>
            {gotFresh.prize.kind === 'stat'
              ? prizeLabel(gotFresh.prize)
              : `+${prizeLabel(gotFresh.prize)}`}
          </span>
        )}
        {missFresh && onTurn && (
          <span className={q.word} style={{ left: 160, top: 44 }}>
            {missSec > 0 ? `MISS −${missSec} S` : 'MISS'}
          </span>
        )}
        {!onTurn && !game.over && who && (
          <span className={`${ui.box} ${q.handoff}`}>
            {byId(who).name.toUpperCase()}, YOUR TURN
          </span>
        )}
        {!hintInStrip && (
          <p className={`${ui.muted} ${q.hint}`}>
            {phone.on
              ? PHONE.hint
              : 'MOVE THE RING ONTO A FIREFLY AND TAP. GOLDEN ONES DON’T STAY LONG.'}
          </p>
        )}

        {/* The top HUD: the hiker up and their time. */}
        <div className={`${ui.box} ${hud.name}`}>FIREFLY CATCH</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>
            {who && !game.over
              ? `${byId(who).name.toUpperCase()} ${Math.ceil(game.timeLeft)}S`
              : 'DONE'}
          </span>
          <Bar value={game.timeLeft / game.timeSec} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        <TurnBar
          hikers={hikers}
          word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
          active={game.over ? undefined : who}
          lead={(id) => {
            const got = caughtBy(id);
            return (
              <img
                className={`${ui.sprite} ${styles.jar}`}
                src={art(`jar-${Math.min(3, got)}.png`)}
                alt={`${got} of ${game.catchesNeeded} caught`}
                draggable={false}
              />
            );
          }}
        />
      </div>
    </PixelScreen>
  );
}
