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
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { extraLivesOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { hailstormBot, type HailAction } from '../../../minigames/hailstorm/bot';
import {
  aimAt,
  heartsOf,
  HERO,
  newHailstorm,
  result,
  setAim,
  throwBall,
  tick,
} from '../../../minigames/hailstorm/logic';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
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

const HS = BALANCE.minigames.hailstorm;

export function Hailstorm({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newHailstorm(
      { tier, extraLives: extraLivesOf(settings) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const act = (a: HailAction) => {
    if (a === 'throw') {
      const out = throwBall(game);
      if (out === game) return;
      mgSfx('dodge.throw', { volume: 0.6 });
      setGame(out);
    } else setGame((s) => setAim(s, a.aim));
  };
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') setGame((s) => setAim(s, s.aim - HS.turnDegSec / 30));
      else if (k === 'ArrowRight' || k === 'd')
        setGame((s) => setAim(s, s.aim + HS.turnDegSec / 30));
      else if (k === ' ') act('throw');
      else return false;
      return true;
    },
    undefined,
    true,
  );
  useDemoBot(demo && running, game, hailstormBot, act);
  // Phone mode: a tap turns the hiker, flashes the aim line there, and throws.
  const phone = usePhoneInput(HAILSTORM_PHONE);
  const [flashAt, setFlashAt] = useState<number | null>(null);
  // AIM: STICK (63, section 11): the mark starts on the crosshair and sets the angle.
  const stickAim = phone.on && aimWay(phone.choice) === 'stick';
  const [mark, setMark] = useState<AimPoint | null>(null);
  const latest = useRef({ game, mark });
  useEffect(() => {
    latest.current = { game, mark };
  });
  const markNow = (): AimPoint => latest.current.mark ?? crossMiddle(latest.current.game.aim);
  useAimStick({
    phone,
    on: stickAim && running && !demo,
    mark: markNow,
    setMark: (p) => {
      latest.current.mark = p;
      setMark(p);
      setGame((s) => aimThrough(s, p));
    },
    box: HAIL_AIM_BOX,
    fire: () => {
      const m = markNow();
      const s = latest.current.game;
      // The game's own wait between throws: a held THROW throws as soon as it allows.
      if (throwThrough(s, m).lastThrow === s.lastThrow) return;
      mgSfx('dodge.throw', { volume: 0.6 });
      setGame((x) => throwThrough(x, m));
    },
    repeat: true,
  });
  // The pop-up's demo lights THROW as the bot throws.
  const botThrew = demo && game.time - game.lastThrow < BALANCE.phone.reaction.mirrorSec;
  useEffect(() => {
    phone.mirror('throw', botThrew);
  }, [phone, botThrew]);
  const throwAt = (e: ReactPointerEvent) => {
    if (!running || demo || stickAim) return;
    e.preventDefault();
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const out = throwBall(aimAt(game, p.x, p.y));
    if (out.balls.length > game.balls.length) mgSfx('dodge.throw', { volume: 0.6 });
    if (phone.on) setFlashAt(game.time);
    setGame(out);
  };

  const name = who ? byId(who).name.toUpperCase() : '';
  const reduced = useReducedMotion();
  const blink = game.time < game.safeUntil && Math.floor(game.time * 12) % 2 === 0;
  // The hiker in the middle of the logic's hit circle, throwing arm toward the aim.
  const flip = Math.cos((game.aim * Math.PI) / 180) < 0;
  const thrower = chunkyByFeet(
    HERO.x,
    HERO.y + (CHUNKY.h / 2) * THROWER_SCALE,
    THROWER_SCALE,
    flip,
  );
  const aiming = playing(game.turns) && !game.done;
  // With AIM: STICK the crosshair is the mark; else it sits along the aim.
  const markAt = mark ?? crossMiddle(game.aim);
  const cross = stickAim
    ? { x: Math.round(markAt.x) - CROSS_HALF, y: Math.round(markAt.y) - CROSS_HALF }
    : crosshairAt(HERO.x, HERO.y, game.aim);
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
        value: Math.max(0, game.clock) / HS.tiers[tier].clockSec,
      }}
      hint={
        phone.on
          ? (hintFor(HAILSTORM_PHONE, phone.choice) ?? '')
          : 'AIM WITH THE POINTER (OR ← →) AND THROW. BIG HAIL BREAKS INTO SMALLER HAIL.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={heartsOf(game)} lit={game.hearts} label="Hearts" />
        ) : null
      }
      {...(phone.on
        ? {}
        : {
            onPointerMove: (e: ReactPointerEvent) => {
              if (!running || demo) return;
              const p = toScene(sceneRef.current, e.clientX, e.clientY);
              setGame((s) => aimAt(s, p.x, p.y));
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
              d={pxPath(aimDashes(HERO.x, HERO.y, game.aim))}
              fill={aimFlashing(flashAt, game.time) ? g(0) : g(4)}
              shapeRendering="crispEdges"
            />
            <PixelSprite art={CROSSHAIR} colors={CROSSHAIR_COLORS} x={cross.x} y={cross.y} />
          </>
        )}
        {who && !blink && (
          <PixelHiker
            hiker={byId(who)}
            x={thrower.x}
            y={thrower.y}
            scale={THROWER_SCALE}
            armUp
            flip={flip}
          />
        )}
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
          const hit = b.x === HERO.x && b.y === HERO.y;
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
        {game.done && who && (
          <text
            x={160}
            y={40}
            fontSize={7}
            textAnchor="middle"
            fill={game.passed[who] ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.passed[who] ? 'THE STORM PASSES!' : 'OUT OF HEARTS'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}

/** The crosshair's middle along an aim (the stick's mark starts there). */
function crossMiddle(aim: number): AimPoint {
  const c = crosshairAt(HERO.x, HERO.y, aim);
  return { x: c.x + CROSS_HALF, y: c.y + CROSS_HALF };
}
