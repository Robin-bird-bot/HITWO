/**
 * Hailstorm on the GPS (48-hikers-games-and-gallery.md, section 9.7): a
 * snowy clearing ringed by pines, the hiker in the middle with an armful of
 * snowballs. Jagged hailstones drift across and wrap round the edges.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): storm
 * clouds, snowy pines, ice hail in three sizes with streaks, the aim line and
 * the crosshair, and the mock-ups' chunky hiker.
 *
 * On a phone (60-phone-controls.md, section 8.7) a tap aims and throws at
 * once: the hiker turns to it and the aim line flashes there. With AIM:
 * STICK (63-phone-patch.md, section 11) the AIM stick moves the aim mark and
 * a held THROW keeps throwing through it, at the game's own wait.
 *
 * Online (96-online-movement-games.md, section 2) a hiker from each player is
 * in the clearing at once: this player's has the aim line, and the others are
 * see-through with their players' names.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { extraLivesOf, speedOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { hailstormBot, hailstormSeatBot, type HailAction } from '../../../minigames/hailstorm/bot';
import {
  aimAt,
  HAILSTORM_RULES,
  hailWord,
  heartsOf,
  HERO,
  newHailstorm,
  result,
  setAim,
  standing,
  stormSec,
  throwBall,
  throwerOf,
  tick,
  turnBy,
  type HailstormState,
  type Thrower,
} from '../../../minigames/hailstorm/logic';
import { playing } from '../../../minigames/quick/turns';
import type { MinigameHiker } from '../../../minigames/types';
import { useDemoBot, useDemoMode } from '../demo';
import { SEE_THROUGH, useOnlinePlay, useSeats, type OnlinePlayer } from '../onlinePlay';
import { SmallName } from '../SmallName';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useReducedMotion } from '../../app/useReducedMotion';
import { GameShell, Scene } from '../shell/GameShell';
import { usePhoneInput } from '../phone';
import { aimWay, type AimPoint } from '../phone/aim';
import { hintFor } from '../phone/scheme';
import { useAimStick } from '../phone/useAimStick';
import {
  aimFlashing,
  aimThrough,
  CROSS_HALF,
  HAIL_AIM_BOX,
  HAILSTORM_PHONE,
  throwThrough,
} from './phoneHailstorm';
import { PixelLayer } from '../shell/PixelLayer';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { CHUNKY, chunkyByFeet, pxPath } from '../shell/pixelPlacement';
import {
  aimDashes,
  CROSSHAIR,
  CROSSHAIR_COLORS,
  crosshairAt,
  HAIL_ART,
  hailBox,
  SHARDS,
  SNOWBALL,
  SNOWBALL_COLORS,
  streaks,
  THROWER_SCALE,
} from './hailArt';
import { useFed } from '../fed';

const HS = BALANCE.minigames.hailstorm;

/** The pop-up's demo has one hiker in the clearing. */
const demoBot = (s: HailstormState) => hailstormBot(s);
/** Online an angle goes out to a tenth of a degree. */
const near = (deg: number) => Math.round(deg * 10) / 10;

export function Hailstorm({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const play = useOnlinePlay();
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newHailstorm(
      { tier, extraLives: extraLivesOf(settings), ...(seats ? { seats } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const shared = useShared(game, setGame, HAILSTORM_RULES, speedOf(settings));
  const { on: together, me } = shared;
  const say = useHeldAct(shared);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running && !together, setGame, tick);
  useReportOnce(game, still, onDone, result);
  // This player's hiker in the clearing (online, none in a round they sit out).
  const mine = throwerOf(game, me);
  const who = mine?.id;
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Online this player's own aim shows at once, and goes out a few times a second.
  const [ownAim, setOwnAim] = useFed<number | null>('ownAim', null);
  const aim = (together ? ownAim : null) ?? mine?.aim ?? -90;
  const phone = usePhoneInput(HAILSTORM_PHONE);
  const [mark, setMark] = useFed<AimPoint | null>('mark', null);
  const latest = useRef({ game, mark, aim });
  useEffect(() => {
    latest.current = { game, mark, aim };
  });
  /** The game as this player sees it: their own aim is where they last put it. */
  const now = (): HailstormState =>
    together ? setAim(latest.current.game, latest.current.aim, me) : latest.current.game;

  /** Turns this player's hiker: `to` gives the game with the new aim. */
  const turn = (to: (s: HailstormState) => HailstormState) => {
    if (!together) {
      setGame(to);
      return;
    }
    const t = throwerOf(to(now()), me);
    if (!t) return;
    const deg = near(t.aim);
    latest.current.aim = deg;
    setOwnAim(deg);
    say({ aim: deg });
  };
  /** Turns, and throws if the wait's over: whether it did. */
  const fire = (to: (s: HailstormState) => HailstormState = (s) => s): boolean => {
    const s = together ? now() : game;
    const out = throwBall(to(s), me);
    const threw = out.balls.length > s.balls.length;
    if (!threw) {
      turn(to);
      return false;
    }
    mgSfx('dodge.throw', { volume: 0.6 });
    if (!together) {
      setGame(out);
      return true;
    }
    const deg = near(throwerOf(out, me)!.aim);
    latest.current.aim = deg;
    setOwnAim(deg);
    shared.act({ aim: deg, throw: true });
    return true;
  };
  useKeys(
    running,
    (k) => {
      const by = HS.turnDegSec / 30;
      if (k === 'ArrowLeft' || k === 'a') turn((s) => turnBy(s, -by, me));
      else if (k === 'ArrowRight' || k === 'd') turn((s) => turnBy(s, by, me));
      else if (k === ' ') fire();
      else return false;
      return true;
    },
    undefined,
    true,
  );
  useDemoBot(demo && running, game, demoBot, (a: HailAction) => {
    if (a === 'throw') fire();
    else turn((s) => setAim(s, a.aim, me));
  });
  // Online, it also plays for someone who's gone.
  useSeatBots(shared, game, game.over, hailstormSeatBot);
  // Phone mode: a tap turns the hiker, flashes the aim line there, and throws.
  const [flashAt, setFlashAt] = useFed<number | null>('flashAt', null);
  // AIM: STICK (63, section 11): the mark starts on the crosshair and sets the angle.
  const stickAim = phone.on && aimWay(phone.choice) === 'stick';
  const markNow = (): AimPoint =>
    latest.current.mark ??
    crossMiddle(throwerOf(latest.current.game, me) ?? HERO, latest.current.aim);
  useAimStick({
    phone,
    on: stickAim && running && !demo,
    mark: markNow,
    setMark: (p) => {
      latest.current.mark = p;
      setMark(p);
      turn((s) => aimThrough(s, p, undefined, me));
    },
    box: HAIL_AIM_BOX,
    fire: () => {
      const m = markNow();
      const s = now();
      // The game's own wait between throws: a held THROW throws as soon as it allows.
      const out = throwThrough(s, m, me);
      if (out.balls.length === s.balls.length) return;
      mgSfx('dodge.throw', { volume: 0.6 });
      if (together) shared.act({ aim: near(throwerOf(out, me)!.aim), throw: true });
      else setGame((x) => throwThrough(x, m));
    },
    repeat: true,
  });
  // The pop-up's demo lights THROW as the bot throws.
  const botThrew = demo && !!mine && game.time - mine.lastThrow < BALANCE.phone.reaction.mirrorSec;
  useEffect(() => {
    phone.mirror('throw', botThrew);
  }, [phone, botThrew]);
  const throwAt = (e: ReactPointerEvent) => {
    if (!running || demo || stickAim) return;
    e.preventDefault();
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    if (phone.on) setFlashAt(game.time);
    fire((s) => aimAt(s, p.x, p.y, me));
  };

  const name = who ? byId(who).name.toUpperCase() : '';
  const reduced = useReducedMotion();
  const spot = mine ?? HERO;
  const aiming = playing(game.turns) && !game.done && !!mine && standing(mine);
  // With AIM: STICK the crosshair is the mark; else it sits along the aim.
  const markAt = mark ?? crossMiddle(spot, aim);
  const cross = stickAim
    ? { x: Math.round(markAt.x) - CROSS_HALF, y: Math.round(markAt.y) - CROSS_HALF }
    : crosshairAt(spot.x, spot.y, aim);
  // Everyone in the clearing, this player's hiker on top.
  const throwers = [...game.throwers].sort((a, b) => Number(a.seat === me) - Number(b.seat === me));
  // How it went: for this player's hiker once they fall, and for everyone at the end.
  const stands = game.done
    ? mine
      ? game.passed[mine.id] === true
      : game.throwers.some(standing)
    : null;
  const said = stands ?? (together && mine && !standing(mine) ? false : null);
  const trails = reduced
    ? []
    : game.stones.flatMap((st) => streaks(st.x, st.y, st.vx, st.vy, HS.radius[st.size]));

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="HAILSTORM"
      tier={tier}
      meter={{
        label: `STORM ${Math.max(0, Math.ceil(game.clock))}S · HAIL ${game.stones.length}`,
        value: Math.max(0, game.clock) / stormSec(tier, game.throwers.length),
      }}
      hint={
        phone.on
          ? (hintFor(HAILSTORM_PHONE, phone.choice) ?? '')
          : 'AIM WITH THE POINTER (OR ← →) AND THROW. BIG HAIL BREAKS INTO SMALLER HAIL.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => hailWord(game, id)}
      active={game.over ? undefined : who}
      extra={(id) => {
        const t = game.over ? undefined : game.throwers.find((x) => x.id === id);
        return t ? <Squares total={heartsOf(game)} lit={t.hearts} label="Hearts" /> : null;
      }}
      {...(phone.on
        ? {}
        : {
            onPointerMove: (e: ReactPointerEvent) => {
              if (!running || demo) return;
              const p = toScene(sceneRef.current, e.clientX, e.clientY);
              turn((s) => aimAt(s, p.x, p.y, me));
            },
          })}
      onPointerDown={throwAt}
    >
      <Scene>
        {/* The storm, the snowy pines and the snowfield. */}
        <PixelLayer href={HAIL_ART.background} width={320} height={240} />
        {/* The aim line and the crosshair. */}
        {aiming && (
          <>
            <path
              d={pxPath(aimDashes(spot.x, spot.y, aim))}
              fill={aimFlashing(flashAt, game.time) ? g(0) : g(4)}
              shapeRendering="crispEdges"
            />
            <PixelSprite art={CROSSHAIR} colors={CROSSHAIR_COLORS} x={cross.x} y={cross.y} />
          </>
        )}
        {throwers.map((t) => (
          <Hiker
            key={t.seat}
            hiker={byId(t.id)}
            at={t}
            aim={t.seat === me ? aim : t.aim}
            time={game.time}
            other={t.seat === me ? undefined : play?.players.find((p) => p.seat === t.seat)}
            falls={together}
          />
        ))}
        {/* The hail: ice in three sizes, with streaks behind. */}
        {trails.length > 0 && <path d={pxPath(trails)} fill={g(6)} shapeRendering="crispEdges" />}
        {game.stones.map((st) => (
          <PixelLayer
            key={st.id}
            href={HAIL_ART[st.size]}
            {...hailBox(st.x, st.y, HS.radius[st.size])}
          />
        ))}
        {game.balls.map((b, k) => (
          <PixelSprite
            key={k}
            art={SNOWBALL}
            colors={SNOWBALL_COLORS}
            x={Math.round(b.x) - 3}
            y={Math.round(b.y) - 3}
          />
        ))}
        {/* A stone breaking into shards; red where hail hits the hiker. */}
        {game.bursts.map((b, k) => {
          const t = Math.min(1, (game.time - b.at) / 0.6);
          const hit = b.hurt;
          return (
            <g key={k} opacity={1 - t}>
              <circle
                cx={b.x}
                cy={b.y}
                r={4 + t * 6}
                fill="none"
                stroke={hit ? RED : g(7)}
                strokeWidth={1}
              />
              <path
                d={pxPath(
                  SHARDS.map(([dx, dy]) => ({
                    x: Math.round(b.x + dx * (0.5 + t)),
                    y: Math.round(b.y + dy * (0.5 + t)),
                    w: 2,
                    h: 2,
                  })),
                )}
                fill={hit ? RED : g(6)}
                shapeRendering="crispEdges"
              />
            </g>
          );
        })}
        {said !== null && (
          <text
            x={160}
            y={40}
            fontSize={7}
            textAnchor="middle"
            fill={said ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {said ? 'THE STORM PASSES!' : 'OUT OF HEARTS'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}

/**
 * A hiker in the middle of the logic's hit circle, throwing arm toward their
 * aim. Another player's is see-through, with the player's name over them; online
 * one who's out of hearts lies in the snow.
 */
function Hiker({
  hiker,
  at,
  aim,
  time,
  other,
  falls,
}: {
  hiker: MinigameHiker;
  at: Thrower;
  aim: number;
  time: number;
  other: OnlinePlayer | undefined;
  falls: boolean;
}) {
  const up = standing(at);
  if (up && time < at.safeUntil && Math.floor(time * 12) % 2 === 0) return null;
  const flip = Math.cos((aim * Math.PI) / 180) < 0;
  const p = chunkyByFeet(at.x, at.y + (CHUNKY.h / 2) * THROWER_SCALE, THROWER_SCALE, flip);
  const lies = falls && !up;
  return (
    <>
      <g
        {...(other ? { opacity: SEE_THROUGH } : {})}
        {...(lies ? { transform: `rotate(${flip ? -90 : 90} ${at.x} ${at.y})` } : {})}
      >
        <PixelHiker hiker={hiker} x={p.x} y={p.y} scale={THROWER_SCALE} armUp={!lies} flip={flip} />
      </g>
      {other && <SmallName player={other} x={at.x} y={at.y - (lies ? 6 : 13)} />}
    </>
  );
}

/** The crosshair's middle along an aim (the stick's mark starts there). */
function crossMiddle(from: { x: number; y: number }, aim: number): AimPoint {
  const c = crosshairAt(from.x, from.y, aim);
  return { x: c.x + CROSS_HALF, y: c.y + CROSS_HALF };
}
