/**
 * Gone Fishin’ on the GPS (47-opportunities-and-new-challenges.md, section
 * 6.5): an ice tub of drinks, the hiker with a rod on the left. Hold to
 * swing the power meter and let go to cast; wait for the bobber to dip and
 * press; then hold and let go to keep the tension marker in the drifting
 * green zone while the catch bar fills. Mouse, finger or Space.
 */
import { useRef, useState } from 'react';
import { g, RED } from '../../../minigames/greens';
import { goneFishinBot } from '../../../minigames/goneFishin/bot';
import {
  CATCH_NAMES,
  newGoneFishin,
  nibbling,
  powerAt,
  press,
  release,
  result,
  tick,
} from '../../../minigames/goneFishin/logic';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';

const TUB = { x: 120, y: 120, w: 150, h: 62 };
const BAR = { x: 290, top: 40, bottom: 176, w: 12 };

const ENDINGS: Readonly<Record<string, string>> = {
  scared: 'TOO SOON: IT SWAM OFF',
  missed: 'TOO LATE: IT GOT AWAY',
  snapped: 'THE LINE SNAPPED!',
  slipped: 'IT SLIPPED OFF THE HOOK',
};

export function GoneFishin({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newGoneFishin(
      { tier, ...(typeof settings.casts === 'number' ? { casts: settings.casts } : {}) },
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

  const down = () => {
    setGame((s) => {
      const out = press(s);
      if (out.stage === 'reel' && s.stage === 'bite') mgSfx('climb.grab');
      if (out.ending === 'scared' && !s.ending) mgSfx('mg.wrong');
      return out;
    });
  };
  const up = () =>
    setGame((s) => {
      const out = release(s);
      if (s.stage === 'aim' && out.stage === 'wait') mgSfx('crossing.splash', { volume: 0.6 });
      return out;
    });
  useKeys(
    running,
    (k) => (k === ' ' ? (down(), true) : false),
    (k) => k === ' ' && up(),
  );
  useDemoBot(demo && running, game, goneFishinBot, (a) => (a === 'press' ? down() : up()));

  const caughtNow = game.stage === 'after' && game.ending === 'caught';
  const bobX = 116 + game.power * 140;
  const dip =
    game.stage === 'bite'
      ? 5
      : nibbling(game)
        ? Math.sin(game.time * 40) * 1.5
        : Math.sin(game.time * 3) * 0.8;
  const bobY = TUB.y + 8 + dip;
  const line =
    game.stage === 'aim'
      ? game.holding
        ? 'LET GO TO CAST'
        : 'HOLD TO CAST'
      : game.stage === 'wait'
        ? 'WAIT FOR THE DIP…'
        : game.stage === 'bite'
          ? 'NOW!'
          : game.stage === 'reel'
            ? 'KEEP IT IN THE GREEN'
            : caughtNow
              ? CATCH_NAMES[game.caught!]
              : (ENDINGS[game.ending ?? ''] ?? '');
  const name = who ? byId(who).name.toUpperCase() : '';
  const barY = (v: number) => BAR.bottom - v * (BAR.bottom - BAR.top);
  const hiker = who ? byId(who) : hikers[0];

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CITRO TUB"
      tier={tier}
      meter={
        game.stage === 'reel'
          ? { label: 'CATCH', value: game.fill, live: true }
          : {
              label: `CASTS ${game.casts - game.castsLeft}/${game.casts}`,
              value: (game.casts - game.castsLeft) / game.casts,
            }
      }
      hint="HOLD TO CAST. PRESS WHEN THE BOBBER DIPS. HOLD AND LET GO TO KEEP THE LINE IN THE GREEN."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.casts} lit={game.castsLeft} label="casts left" />
        ) : null
      }
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        down();
      }}
      onPointerUp={() => running && !demo && up()}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {/* The tub: ice water, cubes and cans. */}
        <rect x={TUB.x} y={TUB.y} width={TUB.w} height={TUB.h} rx={4} fill={g(3)} />
        <rect
          x={TUB.x + 4}
          y={TUB.y + 4}
          width={TUB.w - 8}
          height={TUB.h - 10}
          rx={2}
          fill={g(6)}
        />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <rect
            key={k}
            x={TUB.x + 12 + k * 22}
            y={TUB.y + 6 + (k % 2) * 4}
            width={8}
            height={7}
            fill={g(9)}
            transform={`rotate(${k * 17} ${TUB.x + 16 + k * 22} ${TUB.y + 10})`}
          />
        ))}
        {[0, 1, 2, 3].map((k) => (
          <rect
            key={`c${k}`}
            x={TUB.x + 20 + k * 32}
            y={TUB.y + 18 + (k % 2) * 6}
            width={9}
            height={14}
            rx={1.5}
            fill={g(1)}
          />
        ))}
        {/* The hiker and the rod. */}
        {hiker && <HikerFigure hiker={hiker} x={50} y={152} scale={2.6} />}
        <path
          d={`M58 128 L96 ${game.stage === 'reel' ? 74 + game.marker * 6 : 80}`}
          stroke={g(1)}
          strokeWidth={2}
        />
        {game.stage !== 'aim' && (
          <>
            <path
              d={`M96 ${game.stage === 'reel' ? 74 + game.marker * 6 : 80} Q ${(96 + bobX) / 2} ${game.stage === 'reel' ? 90 : 110} ${bobX} ${bobY}`}
              fill="none"
              stroke={g(1)}
              strokeWidth={0.6}
            />
            <circle cx={bobX} cy={bobY} r={3.5} fill={RED} />
            <rect x={bobX - 3.5} y={bobY - 3.5} width={7} height={3.5} fill={g(9)} />
            {game.stage === 'bite' && (
              <text
                x={bobX}
                y={bobY - 10}
                fontSize={12}
                textAnchor="middle"
                fill={RED}
                fontFamily="var(--font-pixel)"
              >
                !
              </text>
            )}
          </>
        )}
        {/* The power meter while aiming. */}
        {game.stage === 'aim' && (
          <>
            <rect
              x={30}
              y={60}
              width={8}
              height={60}
              fill={g(6)}
              stroke={g(1)}
              strokeWidth={0.75}
            />
            <rect
              x={30}
              y={60 + 60 * (1 - (game.holding ? powerAt(game) : 0))}
              width={8}
              height={60 * (game.holding ? powerAt(game) : 0)}
              fill={g(1)}
            />
          </>
        )}
        {/* The tension bar while reeling. */}
        {game.stage === 'reel' && (
          <>
            <rect
              x={BAR.x - BAR.w / 2}
              y={BAR.top}
              width={BAR.w}
              height={BAR.bottom - BAR.top}
              fill={g(6)}
              stroke={g(1)}
              strokeWidth={0.75}
            />
            <rect
              x={BAR.x - BAR.w / 2}
              y={barY(game.zone + game.zoneSize / 2)}
              width={BAR.w}
              height={game.zoneSize * (BAR.bottom - BAR.top)}
              fill={g(3)}
            />
            <rect
              x={BAR.x - BAR.w / 2 - 3}
              y={barY(game.marker) - 1.5}
              width={BAR.w + 6}
              height={3}
              fill={game.high > 0 || game.low > 0 ? RED : g(0)}
            />
            <text
              x={BAR.x}
              y={BAR.top - 4}
              fontSize={4}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              TENSION
            </text>
          </>
        )}
        <text
          x={190}
          y={60}
          fontSize={6.5}
          textAnchor="middle"
          fill={game.stage === 'bite' ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {line}
        </text>
      </Scene>
    </GameShell>
  );
}
