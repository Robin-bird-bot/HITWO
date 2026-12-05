/**
 * Hailstorm on the GPS (48-hikers-games-and-gallery.md, section 9.7): a
 * snowy clearing ringed by pines, the hiker in the middle with an armful of
 * snowballs. Jagged hailstones drift across and wrap round the edges.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { hailstormBot, type HailAction } from '../../../minigames/hailstorm/bot';
import {
  aimAt,
  FIELD,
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
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const HS = BALANCE.minigames.hailstorm;

/** A jagged stone of radius r. */
const jag = (r: number, id: number) =>
  Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI * 2;
    const rr = r * (0.8 + 0.25 * Math.abs(Math.sin(id * 7.3 + k * 2.1)));
    return `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`;
  }).join(' ');

export function Hailstorm({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newHailstorm(
      { tier },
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

  const name = who ? byId(who).name.toUpperCase() : '';
  const a = (game.aim * Math.PI) / 180;
  const blink = game.time < game.safeUntil && Math.floor(game.time * 12) % 2 === 0;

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
      hint="AIM WITH THE POINTER (OR ← →) AND THROW. BIG HAIL BREAKS INTO SMALLER HAIL."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={HS.tiers[tier].hearts} lit={game.hearts} label="Hearts" />
        ) : null
      }
      onPointerMove={(e) => {
        if (!running || demo) return;
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        setGame((s) => aimAt(s, p.x, p.y));
      }}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        const out = throwBall(aimAt(game, p.x, p.y));
        if (out.balls.length > game.balls.length) mgSfx('dodge.throw', { volume: 0.6 });
        setGame(out);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {Array.from({ length: 14 }, (_, k) => (
          <path
            key={k}
            d={`M${k * 24 + 6} ${FIELD.top + 6} l7 -14 l7 14z`}
            fill={g(4)}
            opacity={0.6}
          />
        ))}
        {Array.from({ length: 30 }, (_, k) => (
          <circle
            key={k}
            cx={(k * 53 + game.time * 9) % 320}
            cy={FIELD.top + ((k * 37 + game.time * 20) % (FIELD.bottom - FIELD.top))}
            r={0.7}
            fill={g(9)}
          />
        ))}
        <ellipse cx={HERO.x} cy={HERO.y + 10} rx={22} ry={6} fill={g(7)} />
        {/* The aim. */}
        {playing(game.turns) && !game.done && (
          <path
            d={`M${HERO.x + Math.cos(a) * 12} ${HERO.y + Math.sin(a) * 12} L${HERO.x + Math.cos(a) * 26} ${HERO.y + Math.sin(a) * 26}`}
            stroke={g(2)}
            strokeWidth={1.2}
            strokeDasharray="2 2"
          />
        )}
        {who && !blink && (
          <HikerFigure hiker={byId(who)} x={HERO.x} y={HERO.y + 10} scale={1.4} pose="stand" />
        )}
        {game.stones.map((st) => (
          <g key={st.id} transform={`translate(${st.x} ${st.y})`}>
            <polygon
              points={jag(HS.radius[st.size], st.id)}
              fill={g(9)}
              stroke={g(3)}
              strokeWidth={0.9}
            />
            <path
              d={`M${-HS.radius[st.size] * 0.4} ${-HS.radius[st.size] * 0.3} l3 -2`}
              stroke={g(6)}
              strokeWidth={0.8}
            />
          </g>
        ))}
        {game.balls.map((b, k) => (
          <circle key={k} cx={b.x} cy={b.y} r={2} fill={g(9)} stroke={g(4)} strokeWidth={0.5} />
        ))}
        {game.bursts.map((b, k) => {
          const age = game.time - b.at;
          return (
            <g key={k} stroke={g(3)} strokeWidth={0.8} opacity={1 - age / 0.6}>
              {[0, 1, 2, 3, 4, 5].map((j) => {
                const ang = (j / 6) * Math.PI * 2;
                const r0 = 3 + age * 20;
                return (
                  <path
                    key={j}
                    d={`M${b.x + Math.cos(ang) * r0} ${b.y + Math.sin(ang) * r0} l${Math.cos(ang) * 3} ${Math.sin(ang) * 3}`}
                  />
                );
              })}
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
