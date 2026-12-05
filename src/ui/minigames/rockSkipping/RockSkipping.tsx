/**
 * Rock Skipping on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.5): a lake from the side, the hiker on the near shore. The stone
 * skips across; at each skip a key shows in a ring that closes in. Press
 * it in time to skip on. The party's skips fill the meter toward the
 * target. On a phone, one big SKIP button.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { rockSkippingBot } from '../../../minigames/rockSkipping/bot';
import { newRockSkipping, press, result, tick } from '../../../minigames/rockSkipping/logic';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const RK = BALANCE.minigames.rockSkipping;
const WATER_Y = 132;
const SHORE_X = 44;
const STEP = (290 - SHORE_X) / RK.maxSkips;
const skipX = (n: number) => SHORE_X + 10 + n * STEP;

const KEY_LABEL: Readonly<Record<string, string>> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

const coarse = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export function RockSkipping({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [phone] = useState(coarse);
  const [game, setGame] = useState(() =>
    newRockSkipping(
      {
        tier,
        anyKey: phone,
        ...(typeof settings.perHiker === 'number' ? { perHiker: settings.perHiker } : {}),
      },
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

  const hit = (key: string) => {
    const out = press(game, key);
    if (out === game) return;
    mgSfx(out.stage === 'sunk' ? 'crossing.splash' : 'raft.bump');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (game.stage !== 'ring') return false;
    if (!game.keys.includes(k) && !phone) return false;
    hit(k);
    return true;
  });
  useDemoBot(demo && running, game, (s, mem, rng) => rockSkippingBot(s, mem, rng), hit);

  // Where the stone is: flying from the shore, hopping between skips, or sinking.
  const st = game.stageTime;
  const stone = (() => {
    if (game.stage === 'throw') {
      const k = st / RK.throwSec;
      return { x: SHORE_X - 6 + k * 16, y: WATER_Y - 30 + k * 28 };
    }
    if (game.stage === 'ring') return { x: skipX(game.skips), y: WATER_Y - 2 };
    if (game.stage === 'hop') {
      const k = Math.min(1, st / RK.hopSec);
      return { x: skipX(game.skips - 1) + STEP * k, y: WATER_Y - 2 - Math.sin(Math.PI * k) * 12 };
    }
    return { x: skipX(game.skips), y: WATER_Y + 2 + st * 10 };
  })();
  const ringR = game.stage === 'ring' ? 6 + 20 * (1 - st / game.ringSec) : 0;
  const name = who ? byId(who).name.toUpperCase() : '';
  const hiker = who ? byId(who) : hikers[0];

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ROCK SKIPPING"
      tier={tier}
      meter={{ label: `SKIPS ${game.total} / ${game.target}`, value: game.total / game.target }}
      hint={
        phone ? 'TAP SKIP BEFORE EACH RING CLOSES.' : 'PRESS THE KEY IN EACH RING BEFORE IT CLOSES.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo || !phone) return;
        e.preventDefault();
        hit('tap');
      }}
      overlay={
        phone && running ? (
          <span
            className={ui.box}
            style={{
              position: 'absolute',
              left: 130,
              top: 172,
              width: 60,
              height: 18,
              fontSize: 7,
            }}
          >
            SKIP!
          </span>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {/* Hills, the far shore and the lake. */}
        <path d="M0 110 q60 -30 120 -6 q50 -26 110 -4 q40 -16 90 0 v22 h-320z" fill={g(6)} />
        <rect x={0} y={WATER_Y} width={320} height={64} fill={g(4)} />
        {[0, 1, 2, 3].map((k) => (
          <path
            key={k}
            d={`M${20 + k * 80} ${WATER_Y + 14 + k * 9} h22`}
            stroke={g(6)}
            strokeWidth={1}
          />
        ))}
        <path d={`M0 ${WATER_Y - 4} h${SHORE_X} l10 4 v64 h-${SHORE_X + 10}z`} fill={g(3)} />
        <path d={`M296 ${WATER_Y} l8 -6 h16 v70 h-24z`} fill={g(3)} />
        {hiker && (
          <HikerFigure
            hiker={hiker}
            x={24}
            y={WATER_Y - 4}
            scale={2.2}
            pose={game.stage === 'throw' && st < RK.throwSec / 2 ? 'walk1' : 'stand'}
          />
        )}
        {/* The ripples where it skipped. */}
        {game.splashes.map((sp, k) => {
          const age = game.time - sp.at;
          if (age > 1.6) return null;
          return (
            <ellipse
              key={k}
              cx={skipX(sp.skip - (sp.sunk ? 0 : 1)) + (sp.sunk ? 0 : STEP)}
              cy={WATER_Y + 1}
              rx={3 + age * 10}
              ry={1 + age * 2.5}
              fill="none"
              stroke={sp.sunk ? RED : g(8)}
              strokeWidth={0.8}
              opacity={1 - age / 1.6}
            />
          );
        })}
        {/* The stone, and the ring with its key. */}
        {playing(game.turns) && <ellipse cx={stone.x} cy={stone.y} rx={3.5} ry={2} fill={g(0)} />}
        {game.stage === 'ring' && playing(game.turns) && (
          <g>
            <circle
              cx={stone.x}
              cy={WATER_Y - 30}
              r={ringR}
              fill="none"
              stroke={g(0)}
              strokeWidth={1.2}
            />
            <circle
              cx={stone.x}
              cy={WATER_Y - 30}
              r={7}
              fill={g(9)}
              stroke={g(0)}
              strokeWidth={0.75}
            />
            <text
              x={stone.x}
              y={WATER_Y - 27.5}
              fontSize={7}
              textAnchor="middle"
              fill={g(0)}
              fontFamily="var(--font-pixel)"
            >
              {phone ? '!' : (KEY_LABEL[game.key] ?? game.key.toUpperCase())}
            </text>
          </g>
        )}
        <text
          x={160}
          y={44}
          fontSize={6}
          textAnchor="middle"
          fill={game.stage === 'sunk' ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {game.stage === 'sunk' && playing(game.turns)
            ? `${game.skips} SKIP${game.skips === 1 ? '' : 'S'}!`
            : game.over
              ? game.total >= game.target
                ? 'ENOUGH SKIPS!'
                : 'NOT ENOUGH SKIPS'
              : ''}
        </text>
      </Scene>
    </GameShell>
  );
}
