/**
 * Trail Gauntlet on the GPS (48-hikers-games-and-gallery.md, section 9.10):
 * one little game after another. A big word says what to do, then the game
 * plays with a fuse burning along the bottom.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { current, playing as hikerPlaying, turnWord } from '../../../minigames/quick/turns';
import { gauntletBot, type GauntletAction } from '../../../minigames/trailGauntlet/bot';
import {
  hatTo,
  needle,
  newGauntlet,
  press,
  PROMPT,
  result,
  swatKey,
  tick,
  type Key,
} from '../../../minigames/trailGauntlet/logic';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const TG = BALANCE.minigames.trailGauntlet;
const KEY: Readonly<Record<string, Key>> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ' ': 'action',
  Enter: 'action',
};
const SPOTS = [
  [160, 66],
  [244, 116],
  [160, 170],
  [76, 116],
] as const;
const LANES = [92, 132, 172];

export function TrailGauntlet({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newGauntlet(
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

  const act = (a: GauntletAction) => {
    const out = typeof a === 'object' ? hatTo(game, a.hat) : press(game, a);
    if (out === game) return;
    if (typeof a !== 'object')
      mgSfx(game.micro.kind === 'mash' ? 'mg.tick' : 'ui.click', { volume: 0.6 });
    setGame(out);
  };
  useKeys(running, (k) => {
    const key = KEY[k];
    if (!key) return false;
    act(key);
    return true;
  });
  useDemoBot(demo && running, game, gauntletBot, act);

  const verdict = game.stage === 'result' ? (game.won ? 'won' : 'lost') : '';
  useEffect(() => {
    if (verdict) mgSfx(verdict === 'won' ? 'mg.point' : 'mg.miss');
  }, [verdict]);

  const m = game.micro;
  const t = game.stageTime;
  const play = game.stage === 'play' && hikerPlaying(game.turns);
  const name = who ? byId(who).name.toUpperCase() : '';
  const hiker = who ? byId(who) : hikers[0];
  const tap = (x: number, y: number) => {
    switch (m.kind) {
      case 'swat': {
        const [fx, fy] = SPOTS[m.spot]!;
        act(Math.hypot(x - fx, y - fy) < 26 ? swatKey(m.spot) : swatKey((m.spot + 1) % 4));
        return;
      }
      case 'pick':
        act(x < 135 ? 'left' : x < 185 ? 'down' : 'right');
        return;
      case 'dodge':
        act(y < 132 ? 'up' : 'down');
        return;
      case 'duck':
        act('down');
        return;
      case 'catch':
        act({ hat: x });
        return;
      default:
        act('action');
    }
  };

  const scene = () => {
    switch (m.kind) {
      case 'swat': {
        const [fx, fy] = SPOTS[m.spot]!;
        const jitter = Math.sin(game.time * 40) * 1.5;
        return (
          <g>
            {SPOTS.map(([x, y], k) => (
              <text
                key={k}
                x={x}
                y={y + 22}
                fontSize={7}
                textAnchor="middle"
                fill={g(5)}
                fontFamily="var(--font-pixel)"
              >
                {['↑', '→', '↓', '←'][k]}
              </text>
            ))}
            <ellipse cx={fx + jitter} cy={fy} rx={5} ry={3.5} fill={g(0)} />
            <ellipse
              cx={fx - 3 + jitter}
              cy={fy - 4}
              rx={4}
              ry={2.4}
              fill={g(7)}
              stroke={g(2)}
              strokeWidth={0.5}
            />
            <ellipse
              cx={fx + 3 + jitter}
              cy={fy - 4}
              rx={4}
              ry={2.4}
              fill={g(7)}
              stroke={g(2)}
              strokeWidth={0.5}
            />
          </g>
        );
      }
      case 'catch': {
        const y = Math.min(184, 40 + (t / (m.sec * 0.85)) * 144);
        return (
          <g>
            <path d="M0 40 h320" stroke={g(3)} strokeWidth={3} />
            <g transform={`translate(${m.x} ${y})`}>
              <ellipse cx={0} cy={2} rx={4} ry={5} fill={g(3)} />
              <path d="M-5 -1 q5 -6 10 0z" fill={g(1)} />
            </g>
            <path d={`M${m.hat - 14} 190 h28 l-4 -8 h-20z`} fill={g(2)} />
          </g>
        );
      }
      case 'jump':
      case 'duck': {
        const air = t < m.airUntil;
        const k = air ? (m.airUntil - t) / 0.5 : 0;
        const lift = m.kind === 'jump' && air ? Math.sin(Math.PI * (1 - k)) * 36 : 0;
        const speed = 220 / m.arrive;
        const ox = 100 + (m.arrive - t) * speed;
        return (
          <g>
            <rect x={0} y={190} width={320} height={4} fill={g(3)} />
            {m.kind === 'jump' ? (
              <g transform={`translate(${ox} 182) rotate(${-t * 400})`}>
                <circle r={8} fill={g(3)} stroke={g(1)} strokeWidth={1} />
                <circle r={4} fill="none" stroke={g(6)} strokeWidth={0.7} />
              </g>
            ) : (
              <rect x={ox - 30} y={150} width={60} height={7} rx={3} fill={g(2)} />
            )}
            {hiker && (
              <g
                transform={
                  m.kind === 'duck' && air
                    ? 'translate(100 190) scale(1 0.6) translate(-100 -190)'
                    : undefined
                }
              >
                <HikerFigure hiker={hiker} x={100} y={190 - lift} scale={2} pose="stand" />
              </g>
            )}
          </g>
        );
      }
      case 'stop': {
        const a = (needle(m, t) * Math.PI) / 180;
        return (
          <g>
            <circle cx={160} cy={122} r={46} fill={g(9)} stroke={g(1)} strokeWidth={2} />
            <path d="M160 80 l-9 -2 l9 -10 l9 10z" fill={RED} />
            <text
              x={160}
              y={96}
              fontSize={8}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              N
            </text>
            <path
              d={`M160 122 L${160 + Math.sin(a) * 38} ${122 - Math.cos(a) * 38}`}
              stroke={g(0)}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <circle cx={160} cy={122} r={3} fill={g(1)} />
          </g>
        );
      }
      case 'mash': {
        const need = TG.mash[tier];
        const y = 196 - (Math.min(m.presses, need) / need) * 140;
        return (
          <g>
            <path d="M160 30 V200" stroke={g(3)} strokeWidth={3} strokeDasharray="5 3" />
            <path d="M140 52 h40" stroke={g(1)} strokeWidth={2} />
            {hiker && (
              <HikerFigure
                hiker={hiker}
                x={160}
                y={y}
                scale={2}
                pose={m.presses % 2 ? 'walk1' : 'walk2'}
              />
            )}
          </g>
        );
      }
      case 'pick':
        return (
          <g>
            {[0, 1, 2].map((k) => {
              const x = 110 + k * 50;
              const odd = k === m.spot;
              return (
                <g key={k}>
                  {odd ? (
                    <path d={`M${x} 136 l-9 -10 a5 5 0 0 1 9 -6 a5 5 0 0 1 9 6z`} fill={g(1)} />
                  ) : (
                    <circle cx={x} cy={126} r={9} fill={g(4)} stroke={g(1)} strokeWidth={0.8} />
                  )}
                  <text
                    x={x}
                    y={158}
                    fontSize={7}
                    textAnchor="middle"
                    fill={g(5)}
                    fontFamily="var(--font-pixel)"
                  >
                    {['←', '↓', '→'][k]}
                  </text>
                </g>
              );
            })}
          </g>
        );
      case 'dodge': {
        const speed = 220 / m.arrive;
        const bx = 90 + (m.arrive - t) * speed;
        return (
          <g>
            {LANES.map((y) => (
              <path
                key={y}
                d={`M20 ${y + 4} h290`}
                stroke={g(6)}
                strokeWidth={0.6}
                strokeDasharray="3 4"
              />
            ))}
            <g transform={`translate(${bx} ${LANES[m.spot]! - 6})`}>
              <ellipse rx={7} ry={5} fill={g(5)} stroke={g(0)} strokeWidth={0.8} />
              <path d="M-3 -5 v10 M1 -5 v10" stroke={g(0)} strokeWidth={1.2} />
              <ellipse cx={-1} cy={-7} rx={4} ry={2.5} fill={g(9)} opacity={0.8} />
            </g>
            {hiker && (
              <HikerFigure hiker={hiker} x={90} y={LANES[m.lane]! + 6} scale={1.4} pose="stand" />
            )}
          </g>
        );
      }
    }
  };

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="TRAIL GAUNTLET"
      tier={tier}
      meter={{
        label: `GAME ${game.index + 1} OF ${game.order.length}`,
        value: game.index / game.order.length,
      }}
      hint="DO WHAT THE BIG WORD SAYS, QUICK! ARROWS, SPACE, OR TAP."
      banner={!game.over && who && !hikerPlaying(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={TG.tiers[tier].lives} lit={game.lives} label="Lives" />
        ) : null
      }
      onPointerMove={(e) => {
        if (!running || demo || m.kind !== 'catch') return;
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        setGame((s) => hatTo(s, p.x));
      }}
      onPointerDown={(e) => {
        if (!running || demo || !play) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        tap(p.x, p.y);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {game.stage === 'prompt' && hikerPlaying(game.turns) ? (
          <g>
            <text
              x={160}
              y={118}
              fontSize={16}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              {PROMPT[m.kind]}
            </text>
          </g>
        ) : (
          scene()
        )}
        {play && (
          <g>
            <rect x={20} y={204} width={280} height={4} fill={g(6)} />
            <rect x={20} y={204} width={280 * Math.max(0, 1 - t / m.sec)} height={4} fill={g(1)} />
            <circle cx={20 + 280 * Math.max(0, 1 - t / m.sec)} cy={206} r={3} fill={RED} />
          </g>
        )}
        {game.stage === 'result' && (
          <text
            x={160}
            y={44}
            fontSize={10}
            textAnchor="middle"
            fill={game.won ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.won ? 'GOT IT!' : 'MISSED!'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
