/**
 * Snake Slots on the GPS (47-opportunities-and-new-challenges.md, section
 * 6.3): a pixel slot machine with a snake coiled on top. Three reels that
 * stop left to right, the lever, SPIN and CASH OUT, the cost of the next
 * spin, and the tray of prizes under the machine. A big win flashes the
 * lights; three snakes slither off with the last prize.
 */
import { useRef, useState } from 'react';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { snakeSlotsBot } from '../../../minigames/snakeSlots/bot';
import {
  canSpin,
  cashOut,
  newSnakeSlots,
  result,
  spin,
  SYMBOLS,
  tick,
  type Symbol,
} from '../../../minigames/snakeSlots/logic';
import { RESOURCE_BY_ID } from '../../../content/resources';
import type { ResourceId } from '../../../engine/types';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const REEL_X = [104, 144, 184] as const;
const REEL_Y = 58;
const REEL = { w: 34, h: 40 };

/** A reel symbol in the greens, centered on (x, y). */
function SymbolArt({ sym, x, y }: { sym: Symbol; x: number; y: number }) {
  const dark = g(1);
  switch (sym) {
    case 'seven':
      return <path d={`M${x - 8} ${y - 10} h16 v4 l-8 16 h-5 l8 -15 h-11z`} fill={dark} />;
    case 'tent':
      return (
        <path
          d={`M${x - 11} ${y + 9} L${x} ${y - 10} L${x + 11} ${y + 9}z M${x} ${y + 9} l-3 -8 l6 0z`}
          fill={dark}
        />
      );
    case 'pack':
      return (
        <>
          <rect x={x - 8} y={y - 7} width={16} height={17} rx={3} fill={dark} />
          <rect x={x - 6} y={y - 10} width={12} height={6} rx={2} fill={g(3)} />
          <rect x={x - 5} y={y + 2} width={10} height={5} fill={g(4)} />
        </>
      );
    case 'caps':
      return (
        <>
          <path d={`M${x - 10} ${y} a10 7 0 0 1 20 0z`} fill={dark} />
          <rect x={x - 1.5} y={y - 11} width={3} height={5} fill={dark} />
          <text
            x={x}
            y={y + 10}
            fontSize={7}
            textAnchor="middle"
            fill={dark}
            fontFamily="var(--font-pixel)"
          >
            ×15
          </text>
        </>
      );
    case 'log':
      return (
        <>
          <rect x={x - 11} y={y - 6} width={22} height={12} rx={3} fill={dark} />
          <circle cx={x + 9} cy={y} r={5.5} fill={g(4)} />
          <circle cx={x + 9} cy={y} r={2.5} fill="none" stroke={dark} strokeWidth={1} />
        </>
      );
    case 'berries':
      return (
        <>
          <circle cx={x - 5} cy={y + 2} r={5} fill={dark} />
          <circle cx={x + 5} cy={y + 2} r={5} fill={dark} />
          <circle cx={x} cy={y - 6} r={5} fill={dark} />
        </>
      );
    case 'acorn':
      return (
        <>
          <ellipse cx={x} cy={y + 3} rx={7} ry={8} fill={g(3)} />
          <path d={`M${x - 9} ${y - 2} a9 6 0 0 1 18 0z`} fill={dark} />
        </>
      );
    case 'snake':
      return (
        <path
          d={`M${x - 10} ${y + 8} q5 -10 10 0 q5 10 10 0 M${x + 8} ${y - 8} q-8 -4 -12 4 q-4 8 6 10`}
          fill="none"
          stroke={dark}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      );
  }
}

const resName = (id: string) => (RESOURCE_BY_ID.get(id as ResourceId)?.name ?? id).toUpperCase();

export function SnakeSlots({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newSnakeSlots(
      {
        tier,
        pool: resourcePool(settings),
        packs: Object.fromEntries(hikers.map((h) => [h.id, h.pack ?? {}])),
        ...(typeof settings.spins === 'number' ? { spins: settings.spins } : {}),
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

  const doSpin = () => {
    if (!canSpin(game)) return;
    mgSfx('packing.reels');
    setGame(spin(game));
  };
  const doCash = () => {
    const out = cashOut(game);
    if (out === game) return;
    if (game.tray.length) mgSfx('res.caps');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (k === ' ' || k === 'Enter') {
      doSpin();
      return true;
    }
    if (k === 'c') {
      doCash();
      return true;
    }
    return false;
  });
  useDemoBot(demo && running, game, snakeSlotsBot, (a) => (a === 'spin' ? doSpin() : doCash()));

  // Where each reel shows now: spinning ones cycle; stopped ones show their symbol.
  const sp = game.spinning;
  const shown = (k: number): Symbol => {
    if (sp && game.time < sp.stops[k]!) {
      const i = Math.floor((game.time - sp.at) * 14 + k * 3);
      return SYMBOLS[i % SYMBOLS.length]!;
    }
    if (sp) return sp.symbols[k]!;
    return game.last?.symbols[k] ?? (['seven', 'snake', 'log'] as const)[k]!;
  };
  const last = game.last;
  const bigWin =
    !sp &&
    last &&
    ['tier3', 'shelter', 'lotOfCaps'].includes(last.outcome) &&
    game.time - last.stops[2] < 2;
  const blink = Math.floor(game.time * 6) % 2 === 0;
  const name = who ? byId(who).name.toUpperCase() : '';
  const costLine = !playing(game.turns)
    ? ''
    : sp
      ? 'SPINNING…'
      : game.spins === 0
        ? 'FIRST SPIN IS FREE!'
        : game.spins >= game.maxSpins
          ? ''
          : game.nextCost
            ? `NEXT SPIN: 1 ${resName(game.nextCost)} FROM ${name}`
            : 'NOTHING TO BET';
  const lastLine =
    last && !sp
      ? last.outcome === 'snakes'
        ? last.stolen
          ? `SNAKES! THEY TOOK ${prizeLabel(last.stolen)}`
          : 'SNAKES! NOTHING TO TAKE'
        : last.outcome === 'nothing'
          ? 'NO LUCK'
          : `YOU WON ${prizeLabel(last.prize)}!`
      : '';

  const btn = (label: string, x: number, onClick: () => void, disabled: boolean) => (
    <button
      type="button"
      className={ui.button}
      disabled={disabled || demo || !running}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      style={{ position: 'absolute', left: x, top: 172, width: 58, height: 15, fontSize: 5.5 }}
    >
      {label}
    </button>
  );

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="SNAKE SLOTS"
      tier={tier}
      meter={{ label: `SPINS ${game.spins}/${game.maxSpins}`, value: game.spins / game.maxSpins }}
      hint="PULL THE LEVER. CASH OUT TO KEEP YOUR TRAY. THREE SNAKES STEAL A PRIZE BACK."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        turnWord(game.turns, id) === 'PASSED' ? 'CASHED OUT' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.maxSpins} lit={game.maxSpins - game.spins} label="spins left" />
        ) : null
      }
      overlay={
        <>
          {btn('SPIN', 98, doSpin, !canSpin(game))}
          {btn('CASH OUT', 164, doCash, !!sp || game.spins === 0)}
        </>
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {/* The cabinet, the lights and the snake on top. */}
        <rect x={84} y={30} width={152} height={98} rx={8} fill={g(2)} />
        <rect x={90} y={36} width={140} height={86} rx={5} fill={g(1)} />
        {Array.from({ length: 9 }, (_, k) => (
          <circle
            key={k}
            cx={96 + k * 16}
            cy={33}
            r={1.8}
            fill={
              bigWin
                ? blink === (k % 2 === 0)
                  ? g(9)
                  : g(4)
                : (k + Math.floor(game.time * 2)) % 3 === 0
                  ? g(7)
                  : g(4)
            }
          />
        ))}
        <path
          d="M120 30 q8 -12 20 -6 q12 6 24 -2 q10 -6 18 2"
          fill="none"
          stroke={g(1)}
          strokeWidth={5}
          strokeLinecap="round"
        />
        <circle cx={184} cy={24} r={5} fill={g(1)} />
        <circle cx={186} cy={23} r={1} fill={g(8)} />
        <text
          x={160}
          y={50}
          fontSize={7}
          textAnchor="middle"
          fill={g(7)}
          fontFamily="var(--font-pixel)"
        >
          SNAKE SLOTS
        </text>
        {/* The reels. */}
        {REEL_X.map((x, k) => (
          <g key={k}>
            <rect
              x={x - REEL.w / 2}
              y={REEL_Y}
              width={REEL.w}
              height={REEL.h}
              rx={2}
              fill={g(9)}
              stroke={g(0)}
              strokeWidth={1}
            />
            <SymbolArt sym={shown(k)} x={x} y={REEL_Y + REEL.h / 2} />
          </g>
        ))}
        {/* The lever. */}
        <rect x={238} y={64} width={6} height={30} rx={2} fill={g(2)} />
        <line
          x1={244}
          y1={78}
          x2={252}
          y2={sp && game.time - sp.at < 0.4 ? 96 : 54}
          stroke={g(1)}
          strokeWidth={2.5}
        />
        <circle cx={252} cy={sp && game.time - sp.at < 0.4 ? 96 : 54} r={5} fill={RED} />
        {/* The cost line and the last result. */}
        <text
          x={160}
          y={110}
          fontSize={5.5}
          textAnchor="middle"
          fill={g(8)}
          fontFamily="var(--font-pixel)"
        >
          {lastLine}
        </text>
        <text
          x={160}
          y={138}
          fontSize={5.5}
          textAnchor="middle"
          fill={game.nextCost || game.spins === 0 ? g(1) : RED}
          fontFamily="var(--font-pixel)"
        >
          {costLine}
        </text>
        {/* The tray. */}
        <rect
          x={40}
          y={146}
          width={240}
          height={20}
          rx={3}
          fill={g(6)}
          stroke={g(3)}
          strokeWidth={0.75}
        />
        <text x={46} y={153} fontSize={4} fill={g(2)} fontFamily="var(--font-pixel)">
          TRAY
        </text>
        <text
          x={160}
          y={160}
          fontSize={5}
          textAnchor="middle"
          fill={g(1)}
          fontFamily="var(--font-pixel)"
        >
          {game.tray.length ? game.tray.map(prizeLabel).join(' · ') : 'EMPTY'}
        </text>
      </Scene>
    </GameShell>
  );
}
