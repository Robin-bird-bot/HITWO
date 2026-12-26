/**
 * Spooky Ghost! on the GPS (docs/design/24-challenges-reset.md, section 6;
 * mockup 54-spooky-ghost.png), in scene units (320 × 240): a pitch-black
 * field but for the flashlight around the pointer. Inside the light: the
 * ground, the hikers' mittens (each tinted with its hiker's color, ringed),
 * and the ghosts, fading in and out, with a BOO wobble when the light finds
 * one. The screen's edges pulse red while sanity drains fast.
 *
 * Mouse: the light follows the pointer and a click taps. In Phone mode
 * (60-phone-controls.md, section 8.1) the pop-up's switch picks the light:
 * FINGER (it sits above the finger) or STICK (the right stick moves it);
 * either way a tap on a mitten in the light finds it.
 *
 * Online (88-minigames-online.md, section 3) every player looks at once,
 * each with their own light and their own sanity. The others' lights show
 * what's in them fainter, ringed in their player's color, and their bars sit
 * under this player's. One whose sanity is gone watches by the others' lights.
 */
import { useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { prepNumber } from '../../../minigames/prepare';
import { spookyGhostBot, spookyGhostSeatBot } from '../../../minigames/spookyGhost/bot';
import {
  ghostOpacity,
  inField,
  isDone,
  isLooking,
  isLost,
  litByAnyone,
  newSpookyGhost,
  result,
  SPOOKY_GHOST_RULES,
  tick,
  viewOf,
  type Point,
} from '../../../minigames/spookyGhost/logic';
import { TIER_LABELS } from '../../../minigames/types';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import { SEE_THROUGH, useOnlinePlay, useSeats } from '../onlinePlay';
import { PixelScreen } from '../PixelScreen';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { useFrameSounds, useMgLoop, type FrameSound } from '../sound';
import { tintKey, useTintedArt } from '../tintArt';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { PHONE } from './phoneSpookyGhost';
import { useFlashlight } from '../phone/useFlashlight';
import { usePhoneHint, usePhoneInput } from '../phone/usePhoneInput';
import styles from './SpookyGhost.module.css';
import { fromScreen } from '../../app/fromScreen';
import { useFed } from '../fed';

const G = BALANCE.minigames.spookyGhost;
const file = (f: string) => `minigames/spooky-ghost/${f}`;
const MITTEN = file('mitten.png');
const num = (v: unknown): number | 'auto' => (typeof v === 'number' ? v : 'auto');
/** A press that moves less than this (screen px) is a tap. */
const TAP_PX = 8;
/** The light's soft edge (scene units). */
const SOFT = 3;

const PHONE_HINT = {
  finger: 'THE LIGHT SITS ABOVE YOUR FINGER · KEEP IT OFF THE GHOSTS',
  stick: 'THE RIGHT STICK MOVES THE LIGHT · KEEP IT OFF THE GHOSTS',
};

const sanityOf = (name: string) => `${name.toUpperCase()}’S SANITY`;

/** What a light shows, as a mask: `see` is how clearly. */
const circle = ({ x, y }: Point, r: number, see = 1) =>
  `radial-gradient(circle at ${x}px ${y}px, rgba(0, 0, 0, ${see}) ${r - SOFT}px, transparent ${r}px)`;

/** The light's edge. */
function Beam({ at, r, color }: { at: Point; r: number; color?: string }) {
  return (
    <span
      className={styles.beam}
      style={{
        left: at.x - r,
        top: at.y - r,
        width: r * 2,
        height: r * 2,
        ...(color ? { borderColor: color, opacity: SEE_THROUGH } : {}),
      }}
    />
  );
}

export function SpookyGhost({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [all, setGame] = useFed('all', () =>
    newSpookyGhost(
      {
        tier,
        finds: num(settings.finds),
        sanitySec: num(settings.sanity),
        ghosts: num(settings.ghosts),
        // Prepare (24-challenges-reset.md, section 6).
        slower: prepNumber(settings, 'prep.slower') * G.foodSlower,
        biggerLight: prepNumber(settings, 'prep.lantern') * G.lanternBigger,
        calmGhosts: prepNumber(settings, 'prep.charm') > 0,
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, SPOOKY_GHOST_RULES, speedOf(settings));
  const say = useHeldAct(shared);
  const online = useOnlinePlay();
  // Online: the dark with this player's own light and sanity.
  const game = useMemo(() => viewOf(all, shared.me), [all, shared.me]);
  const looking = isLooking(all, shared.me);
  /** Online: where this player points, so their light never waits for the others. */
  const [pointer, setPointer] = useFed<Point | null>('pointer', null);
  const light = (shared.on && pointer) || game.light;
  const demo = useDemoMode();
  const running = !still && !game.over && looking;
  useFixedLoop(!still && !all.over && !shared.on, setGame, tick);
  useReportOnce(all, still, onDone, result);
  const sceneRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const colors = hikers.map((h) => h.color);
  const tinted = useTintedArt([MITTEN], colors);
  const byId = (id: string) => hikers.find((h) => h.id === id);

  const doTap = (at: Point) => say({ kind: 'tap', at }, true);
  const moveTo = (to: Point) => {
    if (shared.on) setPointer(inField(to));
    say({ kind: 'move', to });
  };
  // The flashlight clicks on, ghosts wail as they float in, a mitten's chime, and a
  // heartbeat while sanity is low.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    if (a.time === 0 && b.time > 0) out.push('ghost.flashlight');
    if (b.nextGhostId > a.nextGhostId) out.push('ghost.wail');
    if (b.lastFind && b.lastFind !== a.lastFind) out.push('ghost.mitten');
    return out;
  });
  useMgLoop('ghost.heartbeat', running && game.sanity < game.sanitySec * BALANCE.audio.lowSanity);
  useDemoBot(demo && running, game, spookyGhostBot, say);
  useSeatBots(shared, all, all.over, spookyGhostSeatBot);

  // Phone mode (section 8.1): the FINGER or STICK light, a tap in it finds.
  const phone = usePhoneInput(PHONE);
  const hintInStrip = usePhoneHint(PHONE_HINT[phone.choice === 'stick' ? 'stick' : 'finger']);
  const lightHandlers = useFlashlight({
    phone,
    sceneRef,
    on: phone.on && !demo && running,
    demo: phone.on && demo && running,
    light,
    radius: game.lightR,
    clamp: inField,
    move: moveTo,
    pick: doTap,
  });

  const scene = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    press.current = fromScreen(e.clientX, e.clientY);
    moveTo(scene(e));
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    moveTo(scene(e));
  };
  const onUp = (e: ReactPointerEvent) => {
    const start = press.current;
    press.current = null;
    if (!start || !running || demo) return;
    const at = fromScreen(e.clientX, e.clientY);
    if (Math.hypot(at.x - start.x, at.y - start.y) < TAP_PX) doTap(scene(e));
  };

  const { lightR } = game;
  const others = (online?.players ?? []).flatMap((p) => {
    const l = p.seat === shared.me ? undefined : all.lookers?.[p.seat];
    return l ? [{ ...p, ...l }] : [];
  });
  const lights = others.filter((o) => o.sanity > 0);
  const mask = [
    ...(looking ? [circle(light, lightR)] : []),
    ...lights.map((o) => circle(o.light, lightR, looking ? SEE_THROUGH : 1)),
  ].join(', ');
  const dark = 'linear-gradient(transparent, transparent)';
  const litStyle: CSSProperties = { maskImage: mask || dark, WebkitMaskImage: mask || dark };
  const frame = Math.floor(game.time / 0.4) % 2 === 0 ? 'ghost-1.png' : 'ghost-2.png';
  const mine = shared.on ? online?.players.find((p) => p.seat === shared.me) : undefined;
  const fresh = game.lastFind && game.time - game.lastFind.at < 0.7 ? game.lastFind : null;

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={`${q.play} ${styles.play}`}
        data-demo={demo || undefined}
        {...(phone.on && !demo
          ? lightHandlers
          : { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp })}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Only what's in the light shows. */}
        <div className={styles.lit} style={litStyle}>
          <span className={styles.ground} />
          {game.mittens.map((m) => {
            const color = byId(m.owner)?.color ?? '#d3dfaf';
            return (
              <span key={`${m.owner}-${m.at}`}>
                <span
                  className={styles.ring}
                  style={{ left: m.x - 9, top: m.y - 9, borderColor: color }}
                />
                <img
                  className={`${ui.sprite} ${q.thing}`}
                  src={tinted[tintKey(MITTEN, color)] ?? asset(MITTEN)}
                  alt=""
                  draggable={false}
                  style={{ left: m.x - 6, top: m.y - 6, width: 12, height: 12 }}
                />
              </span>
            );
          })}
          {game.ghosts.map((g) => {
            const opacity = ghostOpacity(g, game.time);
            if (opacity <= 0) return null;
            const boo = g.booAt !== null && game.time - g.booAt < G.booSec;
            return (
              <span key={g.id}>
                <img
                  className={`${ui.sprite} ${q.thing} ${styles.ghost}`}
                  data-boo={boo || undefined}
                  src={asset(file(frame))}
                  alt=""
                  draggable={false}
                  style={{ left: g.x - 10, top: g.y - 11, width: 20, height: 22, opacity }}
                />
                {boo && litByAnyone(all, g) && (
                  <span className={styles.boo} style={{ left: g.x + 9, top: g.y - 12 }}>
                    BOO
                  </span>
                )}
              </span>
            );
          })}
        </div>
        {/* The light's edge, over the others'. */}
        {!game.over &&
          lights.map((o) => <Beam key={o.seat} at={o.light} r={lightR} color={o.color} />)}
        {!game.over && looking && <Beam at={light} r={lightR} />}
        {fresh && (
          <span
            className={q.word}
            style={{
              left: fresh.x,
              top: fresh.y - 10 - (game.time - fresh.at) * 10,
              color: byId(fresh.owner)?.color,
              fontSize: 5,
            }}
          >
            FOUND!
          </span>
        )}
        {/* Sanity draining fast: the edges pulse red. */}
        {game.draining && !game.over && <span className={styles.pulse} aria-hidden="true" />}

        {!hintInStrip && (
          <p className={`${ui.muted} ${q.hint}`}>
            ONLY YOUR LIGHT SHOWS ANYTHING. KEEP IT OFF THE GHOSTS: THEY DRAIN YOUR SANITY.
          </p>
        )}

        {/* The top HUD: the party's sanity (online, each player's own). */}
        <div className={`${ui.box} ${hud.name}`}>SPOOKY GHOST!</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>{game.over ? 'DONE' : mine ? sanityOf(mine.name) : 'SANITY'}</span>
          <Bar
            className={`${hud.bar} ${styles.sanity}`}
            value={game.sanity / game.sanitySec}
            live
          />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        {others.length > 0 && (
          <div className={styles.others}>
            {others.map((o) => (
              <span key={o.seat} className={ui.box}>
                <i style={{ background: o.color }} />
                {sanityOf(o.name)}
                <Bar
                  className={`${hud.bar} ${styles.sanity}`}
                  value={o.sanity / game.sanitySec}
                  live
                />
              </span>
            ))}
          </div>
        )}

        <TurnBar
          hikers={hikers}
          word={(id) => {
            const n = game.found[id] ?? 0;
            if (game.over || isLost(all, id)) return isDone(game, id) ? 'PASSED' : 'FAILED';
            return isDone(game, id) ? 'DONE' : `${n} OF ${game.need} FOUND`;
          }}
          extra={(id) => {
            const n = Math.min(game.need, game.found[id] ?? 0);
            return (
              <span className={styles.finds} aria-label={`${n} of ${game.need} found`}>
                {Array.from({ length: game.need }, (_, k) => (
                  <span key={k} style={k < n ? { background: byId(id)?.color } : undefined} />
                ))}
              </span>
            );
          }}
        />
      </div>
    </PixelScreen>
  );
}
