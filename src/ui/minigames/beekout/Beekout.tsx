/**
 * Beekout on the GPS (47-opportunities-and-new-challenges.md, section 8.2):
 * comb at the top, the honey dipper at the bottom in the playing hiker's
 * color, and a bee for the ball. Move with the pointer (or ← →); click,
 * tap or Space launches a bee waiting on the dipper. Catch every honey
 * jar to win.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { beekoutBot } from '../../../minigames/beekout/bot';
import {
  aim,
  honeyLeft,
  launch,
  newBeekout,
  result,
  steer,
  tick,
} from '../../../minigames/beekout/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const BK = BALANCE.minigames.beekout;

function BeeArt({ x, y, t }: { x: number; y: number; t: number }) {
  const flap = Math.sin(t * 40) > 0 ? 2.5 : 1.5;
  return (
    <g>
      <ellipse cx={x - 1.5} cy={y - 3} rx={2} ry={flap} fill={g(9)} />
      <ellipse cx={x + 1.5} cy={y - 3} rx={2} ry={flap} fill={g(9)} />
      <ellipse cx={x} cy={y} rx={3.6} ry={2.8} fill={g(1)} />
      <path
        d={`M${x - 1} ${y - 2.6} v5.2 M${x + 1.2} ${y - 2.6} v5.2`}
        stroke={g(6)}
        strokeWidth={0.8}
      />
    </g>
  );
}

export function Beekout({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newBeekout(
      { tier },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef({ left: false, right: false });
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // A sound for what just happened.
  const lastAt = game.events.at(-1)?.at ?? -1;
  useEffect(() => {
    if (!running || lastAt < 0) return;
    const now = game.events.filter((e) => e.at === lastAt).map((e) => e.kind);
    if (now.includes('sting')) mgSfx('dodge.hurt');
    else if (now.includes('jar')) mgSfx('res.food');
    else if (now.includes('bee')) mgSfx('dodge.bees', { volume: 0.5 });
    else if (now.includes('break')) mgSfx('pots.shard', { volume: 0.5 });
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAt]);

  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => aim(s, p.x));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    onMove(e);
    setGame((s) => launch(s));
  };
  const update = () =>
    setGame((s) => steer(s, (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0)));
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = true;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = true;
      else if (k === ' ') {
        setGame((s) => launch(s));
        return true;
      } else return false;
      update();
      return true;
    },
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = false;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = false;
      else return;
      update();
    },
  );
  useDemoBot(
    demo && running,
    game,
    (s, mem, rng) => beekoutBot(s, mem, rng),
    (a) => (a === 'launch' ? setGame((s) => launch(s)) : setGame((s) => aim(s, a.x))),
  );

  const honeyTotal = BK.tiers[tier].honey;
  const color = who ? byId(who).color : g(3);
  const name = who ? byId(who).name.toUpperCase() : '';
  const recent = (kind: string) =>
    game.events.filter((e) => e.kind === kind && game.time - e.at < 0.8);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="BEEKOUT"
      tier={tier}
      meter={{
        label: `HONEY ${honeyTotal - honeyLeft(game)}/${honeyTotal}`,
        value: (honeyTotal - honeyLeft(game)) / honeyTotal,
      }}
      hint="BOUNCE THE BEE TO BREAK THE COMB. CATCH EVERY HONEY JAR. DROP THE BEE AND YOU'RE STUNG."
      banner={
        !game.over && who && !playing(game.turns)
          ? `STUNG! ${name}, YOUR TURN`
          : game.over
            ? game.won
              ? 'ALL THE HONEY!'
              : 'EVERYONE GOT STUNG'
            : null
      }
      hikers={hikers}
      word={(id) => (game.stung.includes(id) && !game.over ? 'STUNG' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      onPointerDown={onDown}
      onPointerMove={onMove}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <rect
          x={BK.field.left}
          y={BK.field.top}
          width={BK.field.right - BK.field.left}
          height={BK.field.bottom - BK.field.top}
          fill={g(7)}
        />
        {/* The comb. */}
        {game.blocks.map((b, k) =>
          b.hits <= 0 ? null : (
            <g key={k}>
              <rect
                x={b.x}
                y={b.y}
                width={BK.block.w}
                height={BK.block.h}
                rx={1.5}
                fill={
                  b.kind === 'honey'
                    ? g(9)
                    : b.kind === 'hard'
                      ? b.hits > 1
                        ? g(0)
                        : g(2)
                      : b.kind === 'bee'
                        ? g(4)
                        : g(3)
                }
                stroke={g(1)}
                strokeWidth={0.6}
              />
              {b.kind === 'honey' && (
                <path
                  d={`M${b.x + 11} ${b.y + 2} h6 v5 h-6z M${b.x + 12} ${b.y + 1} h4`}
                  fill="none"
                  stroke={g(1)}
                  strokeWidth={0.8}
                />
              )}
              {b.kind === 'bee' && (
                <path
                  d={`M${b.x + 4} ${b.y + 4.5} h20`}
                  stroke={g(1)}
                  strokeWidth={2}
                  strokeDasharray="3 2"
                />
              )}
              {b.kind === 'comb' && (
                <path
                  d={`M${b.x + 7} ${b.y + 2} l3 2.5 l-3 2.5 l-3 -2.5z M${b.x + 21} ${b.y + 2} l3 2.5 l-3 2.5 l-3 -2.5z`}
                  fill="none"
                  stroke={g(5)}
                  strokeWidth={0.6}
                />
              )}
            </g>
          ),
        )}
        {/* Jars falling. */}
        {game.jars.map((j, k) => (
          <g key={k}>
            <rect
              x={j.x - 3.5}
              y={j.y - 4}
              width={7}
              height={8}
              rx={1.5}
              fill={g(9)}
              stroke={g(1)}
              strokeWidth={0.8}
            />
            <rect x={j.x - 4} y={j.y - 5.5} width={8} height={2} fill={g(1)} />
          </g>
        ))}
        {/* The dipper. */}
        <rect
          x={game.paddle - game.paddleW / 2}
          y={BK.paddleY}
          width={game.paddleW}
          height={5}
          rx={2.5}
          fill={color}
          stroke={g(0)}
          strokeWidth={0.8}
        />
        {game.bees.map((b, k) => (
          <BeeArt key={k} x={b.x} y={b.y} t={game.time + k} />
        ))}
        {recent('jar').map((e, k) => (
          <text
            key={`j${k}`}
            x={e.x}
            y={e.y - 8 - (game.time - e.at) * 10}
            fontSize={5}
            textAnchor="middle"
            fill={g(1)}
            fontFamily="var(--font-pixel)"
          >
            +HONEY
          </text>
        ))}
        {recent('miss').map((e, k) => (
          <text
            key={`m${k}`}
            x={e.x}
            y={e.y - 6}
            fontSize={5}
            textAnchor="middle"
            fill={RED}
            fontFamily="var(--font-pixel)"
          >
            SPLAT
          </text>
        ))}
      </Scene>
    </GameShell>
  );
}
