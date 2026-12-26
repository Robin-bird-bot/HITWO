/**
 * Snake Slots on the GPS (47-opportunities-and-new-challenges.md, section
 * 6.3; 48-hikers-games-and-gallery.md, section 6.9): a pixel slot machine
 * with a snake coiled over its marquee. Three reels that roll and stop left
 * to right on a payline, the lever, SPIN and CASH OUT, the cost of the next
 * spin, a pay table, and the tray of prizes under the machine. A big win
 * chases the lights; three snakes slither off with the last prize.
 *
 * The sounds are the packing machine's (TrailMate's, made in code): the
 * lever's ratchet, ticks while the reels roll, a rising beep as each one
 * stops, the tease when the first two match, and a chime, win or fanfare by
 * the size of the win.
 */
import { useEffect, useId, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { RESOURCE_BY_ID } from '../../../content/resources';
import type { ResourceId } from '../../../engine/types';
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
  teasing,
  tick,
  winSize,
  type Outcome,
  type Symbol,
  type WinSize,
} from '../../../minigames/snakeSlots/logic';
import { TRAILMATE_SOUNDS } from '../../packing/trailmate/sounds';
import type { SoundName } from '../../packing/synth';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx, soundsMuted } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PHONE } from './phoneSnakeSlots';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const SS = BALANCE.minigames.snakeSlots;

/** The reels' centers, the payline's height, a reel's size and the gap between symbols on it. */
const REEL_X = [124, 160, 196] as const;
const PAYLINE_Y = 79;
const REEL = { w: 32, h: 42 };
const STRIP_GAP = 27;
/** Symbols a second while a reel rolls. */
const ROLL = 14;

/** A packing machine sound (TrailMate's), quiet while the pop-up's demo plays. */
function slotSound(name: SoundName, order?: number) {
  if (soundsMuted()) return;
  TRAILMATE_SOUNDS[name](order);
}

const WIN_SOUND: Readonly<Record<Exclude<WinSize, null>, SoundName>> = {
  jackpot: 'fanfare',
  big: 'win',
  small: 'chime',
  snakes: 'sad',
};

/** A reel symbol in the greens, drawn around (0, 0), about 22 across. */
function SymbolArt({
  sym,
  x,
  y,
  scale = 1,
}: {
  sym: Symbol;
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <SymbolShape sym={sym} />
    </g>
  );
}

function SymbolShape({ sym }: { sym: Symbol }) {
  const ink = g(1);
  switch (sym) {
    case 'seven':
      return (
        <>
          <path
            d="M-7 -9 h15 v4 l-7 15 h-6 l7 -14 h-9z"
            fill={g(4)}
            transform="translate(1.5 1.5)"
          />
          <path d="M-7 -9 h15 v4 l-7 15 h-6 l7 -14 h-9z" fill={ink} />
          <rect x={-6} y={-8} width={12} height={1.2} fill={g(5)} />
        </>
      );
    case 'tent':
      return (
        <>
          <rect x={-12} y={9} width={24} height={1.5} fill={g(4)} />
          <path d="M-11 9 L0 -9 L11 9z" fill={g(2)} />
          <path d="M0 -9 L11 9 h-4 z" fill={ink} />
          <path d="M0 9 l-3.5 -9 l7 0z" fill={g(6)} />
          <path d="M0 -9 v-4 l4 1.5 l-4 1.5" fill={ink} stroke={ink} strokeWidth={0.6} />
        </>
      );
    case 'pack':
      return (
        <>
          <rect x={-8} y={-7} width={16} height={17} rx={3} fill={g(2)} />
          <rect x={-8} y={-7} width={16} height={17} rx={3} fill="none" stroke={ink} />
          <path d="M-7 -6 q7 -6 14 0 v4 h-14z" fill={g(4)} />
          <rect x={-5} y={2} width={10} height={6} rx={1} fill={g(5)} />
          <rect x={-1} y={-3} width={2} height={3} fill={ink} />
          <path d="M-4 -9 q4 -4 8 0" fill="none" stroke={ink} strokeWidth={1.5} />
        </>
      );
    case 'caps':
      return (
        <>
          <path
            d={Array.from({ length: 16 }, (_, k) => {
              const a = (k / 16) * Math.PI * 2;
              const r = k % 2 ? 8 : 9.5;
              return `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r - 2).toFixed(1)}`;
            }).join(' ')}
            fill={ink}
          />
          <circle cx={0} cy={-2} r={6} fill={g(4)} />
          <circle cx={-2} cy={-4} r={1.6} fill={g(6)} />
          <text
            x={0}
            y={12}
            fontSize={7}
            textAnchor="middle"
            fill={ink}
            fontFamily="var(--font-pixel)"
          >
            ×{SS.lotOfCaps}
          </text>
        </>
      );
    case 'log':
      return (
        <>
          <rect x={-11} y={-6} width={20} height={12} rx={2} fill={g(2)} />
          <path d="M-8 -3 h8 M-6 1 h10 M-9 4 h6" stroke={ink} strokeWidth={0.8} />
          <ellipse cx={9} cy={0} rx={4.5} ry={6} fill={g(5)} stroke={ink} />
          <ellipse cx={9} cy={0} rx={2} ry={3} fill="none" stroke={g(2)} strokeWidth={0.8} />
          <path d="M-4 -6 l2 -4 l2 1" fill="none" stroke={ink} strokeWidth={1.2} />
        </>
      );
    case 'berries':
      return (
        <>
          <path d="M0 -10 q4 -2 7 1 q-4 2 -7 -1z" fill={g(4)} />
          <path d="M0 -9 v4" stroke={ink} strokeWidth={1} />
          {(
            [
              [-5, 3],
              [5, 3],
              [0, -4],
            ] as const
          ).map(([cx, cy]) => (
            <g key={`${cx},${cy}`}>
              <circle cx={cx} cy={cy} r={5} fill={ink} />
              <circle cx={cx - 1.5} cy={cy - 1.5} r={1.2} fill={g(6)} />
            </g>
          ))}
        </>
      );
    case 'acorn':
      return (
        <>
          <ellipse cx={0} cy={3} rx={7} ry={8} fill={g(3)} />
          <ellipse cx={-2.5} cy={2} rx={2} ry={4} fill={g(5)} />
          <path d="M-9 -2 a9 6 0 0 1 18 0z" fill={ink} />
          <path d="M-6 -3 l3 -3 M-2 -3 l3 -4 M2 -3 l3 -3" stroke={g(3)} strokeWidth={0.8} />
          <rect x={-1} y={-11} width={2} height={4} fill={ink} />
        </>
      );
    case 'snake':
      return (
        <>
          <path
            d="M-10 8 q5 -10 10 0 q5 10 10 0 M8 -8 q-8 -4 -12 4 q-4 8 6 10"
            fill="none"
            stroke={ink}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d="M-10 8 q5 -10 10 0 q5 10 10 0"
            fill="none"
            stroke={g(5)}
            strokeWidth={1}
            strokeDasharray="1.5 2"
          />
          <circle cx={9} cy={-8} r={3.2} fill={ink} />
          <circle cx={10} cy={-9} r={0.9} fill={g(8)} />
          <path d="M12 -7 l3 1 l1 -1.5 M15 -6 l1 1.5" stroke={ink} strokeWidth={0.7} fill="none" />
        </>
      );
  }
}

/** What each line pays, for the pay table. */
const PAYS: readonly { sym: Symbol; label: string }[] = [
  { sym: 'seven', label: 'TIER III ITEM' },
  { sym: 'tent', label: 'SHELTER' },
  { sym: 'pack', label: 'ITEM' },
  { sym: 'caps', label: `${SS.lotOfCaps} CAPS` },
  { sym: 'log', label: 'BIG PRIZE' },
  { sym: 'berries', label: 'SMALL PRIZE' },
  { sym: 'acorn', label: `${SS.fewCaps} CAPS` },
  { sym: 'snake', label: 'STEALS ONE' },
];

/** A point on the marquee's arch (a quadratic curve), 0 to 1 across. */
const arch = (u: number, lift = 0) => {
  const [x0, y0, cx, cy, x1, y1] = [92, 46, 160, 16 - lift, 228, 46];
  const v = 1 - u;
  return {
    x: v * v * x0 + 2 * v * u * cx + u * u * x1,
    y: v * v * y0 + 2 * v * u * cy + u * u * y1,
  };
};

const resName = (id: string) => (RESOURCE_BY_ID.get(id as ResourceId)?.name ?? id).toUpperCase();

export function SnakeSlots({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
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
  const clip = `slots-${useId().replace(/:/g, '')}`;
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // The packing machine's sounds, as the reels roll and stop.
  const heard = useRef<{
    at: number;
    outcome: Outcome;
    stopped: number;
    tick: number;
    teased: boolean;
    done: boolean;
  }>({ at: -1, outcome: 'nothing', stopped: 0, tick: -1, teased: false, done: true });
  useEffect(() => {
    if (still) return;
    const h = heard.current;
    const sp = game.spinning;
    if (sp && sp.at !== h.at) {
      heard.current = {
        at: sp.at,
        outcome: sp.outcome,
        stopped: 0,
        tick: -1,
        teased: false,
        done: false,
      };
    }
    const now = heard.current;
    if (now.done) return;
    // Each reel that's stopped since the last frame beeps (all of them when the spin just ended).
    const stops = sp?.stops ?? [-Infinity, -Infinity, -Infinity];
    while (now.stopped < 3 && game.time >= stops[now.stopped]!) {
      slotSound('stop', now.stopped);
      now.stopped += 1;
    }
    if (sp && now.stopped < 3) {
      const i = Math.floor((game.time - sp.at) * ROLL);
      if (i !== now.tick) slotSound('tick');
      now.tick = i;
      if (!now.teased && teasing(game)) {
        now.teased = true;
        slotSound('drum');
      }
      return;
    }
    now.done = true;
    const size = winSize(now.outcome);
    if (size) slotSound(WIN_SOUND[size]);
  }, [game, still]);

  const doSpin = () => {
    if (!canSpin(game)) return;
    slotSound('ratchet');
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

  // Each reel's strip: rolling ones scroll down; stopped ones rest on their symbol, with a little bounce.
  const sp = game.spinning;
  const resting = game.last?.symbols ?? (['seven', 'snake', 'log'] as const);
  const reel = (k: number): { at: number; offset: number; blur: boolean } => {
    if (sp && game.time < sp.stops[k]!) {
      const pos = (game.time - sp.at) * ROLL + k * 3;
      return { at: Math.floor(pos), offset: (pos % 1) * STRIP_GAP, blur: true };
    }
    const sym = sp ? sp.symbols[k]! : resting[k]!;
    const stoppedAt = sp ? sp.stops[k]! : (game.last?.stops[k] ?? -9);
    const p = (game.time - stoppedAt) / 0.15;
    const bounce = p >= 0 && p < 1 ? Math.sin(p * Math.PI) * 3 : 0;
    return { at: SYMBOLS.indexOf(sym), offset: bounce, blur: false };
  };
  const last = game.last;
  const size = !sp && last ? winSize(last.outcome) : null;
  const since = last ? game.time - last.stops[2] : 99;
  const lit = !sp && (size === 'jackpot' || size === 'big') && since < 2.5;
  const blink = Math.floor(game.time * (size === 'jackpot' ? 8 : 5)) % 2 === 0;
  const chase = Math.floor(game.time * (lit ? 10 : 3));
  const stealing = !sp && last?.outcome === 'snakes' && since < 1.6 ? since / 1.6 : null;
  const flick = Math.floor(game.time * 1.3) % 3 === 0 && (game.time * 1.3) % 1 < 0.3;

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
      : sp
        ? 'GOOD LUCK…'
        : 'PULL THE LEVER';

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

  const pulled = sp && game.time - sp.at < 0.4;
  const ballY = pulled ? 98 : 56;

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
          {btn('SPIN', 112, doSpin, !canSpin(game))}
          {btn('CASH OUT', 178, doCash, !!sp || game.spins === 0)}
        </>
      }
    >
      <Scene>
        <defs>
          {REEL_X.map((x, k) => (
            <clipPath key={k} id={`${clip}-${k}`}>
              <rect x={x - REEL.w / 2} y={PAYLINE_Y - REEL.h / 2} width={REEL.w} height={REEL.h} />
            </clipPath>
          ))}
        </defs>
        {/* The back wall: boards. */}
        <rect width={320} height={240} fill={g(8)} />
        {Array.from({ length: 16 }, (_, k) => (
          <rect key={k} x={k * 20 + 9} y={22} width={1} height={172} fill={g(7)} />
        ))}

        {/* The pay table. */}
        <rect x={6} y={30} width={74} height={118} rx={3} fill={g(9)} stroke={g(3)} />
        <rect x={6} y={30} width={74} height={11} rx={3} fill={g(3)} />
        <text
          x={43}
          y={38}
          fontSize={5.5}
          textAnchor="middle"
          fill={g(9)}
          fontFamily="var(--font-pixel)"
        >
          THREE IN A ROW
        </text>
        {PAYS.map((p, i) => {
          const y = 48 + i * 12.6;
          const hit =
            !!last && !sp && since < 2.5 && last.outcome !== 'nothing' && last.symbols[0] === p.sym;
          return (
            <g key={p.sym}>
              {hit && (
                <rect
                  x={8}
                  y={y - 5.8}
                  width={70}
                  height={11.6}
                  rx={2}
                  fill={blink ? g(6) : g(7)}
                />
              )}
              <SymbolArt sym={p.sym} x={16} y={y} scale={0.42} />
              <text x={26} y={y + 2} fontSize={4.4} fill={g(1)} fontFamily="var(--font-pixel)">
                {p.label}
              </text>
            </g>
          );
        })}

        {/* The cabinet: its shadow, the body and the marquee's arch. */}
        <rect x={89} y={43} width={146} height={92} rx={7} fill={g(6)} />
        <path d="M86 132 V48 Q160 8 234 48 V132 Q234 136 230 136 H90 Q86 136 86 132z" fill={g(2)} />
        <path d="M92 46 Q160 16 228 46z" fill={g(1)} />
        <path d="M100 44 Q160 23 220 44z" fill={g(3)} />
        <text
          x={160}
          y={41}
          fontSize={8}
          textAnchor="middle"
          fill={lit && blink ? g(9) : g(8)}
          fontFamily="var(--font-pixel)"
        >
          SNAKE SLOTS
        </text>
        {/* Bulbs round the arch, chasing faster on a big win. */}
        {Array.from({ length: 13 }, (_, k) => {
          const { x, y } = arch(k / 12, 2);
          const on = lit ? (k + chase) % 2 === 0 : (k + chase) % 4 === 0;
          return <circle key={k} cx={x} cy={y - 3} r={1.7} fill={on ? g(9) : g(4)} />;
        })}

        {/* The snake draped over the marquee, its rattle, and its tongue (below the bars on top). */}
        <path
          d="M92 48 Q160 2 228 46"
          fill="none"
          stroke={g(1)}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          d="M92 48 Q160 2 228 46"
          fill="none"
          stroke={g(4)}
          strokeWidth={2}
          strokeDasharray="2 3"
          strokeLinecap="round"
        />
        <g transform={`translate(${stealing !== null ? Math.sin(game.time * 60) * 1.2 : 0} 0)`}>
          {[0, 1, 2].map((k) => (
            <ellipse
              key={k}
              cx={89 - k * 3}
              cy={50 + k * 2.4}
              rx={2.2}
              ry={1.6}
              fill={k % 2 ? g(5) : g(3)}
              stroke={g(1)}
              strokeWidth={0.5}
            />
          ))}
        </g>
        <ellipse cx={232} cy={44} rx={6.5} ry={4.5} fill={g(1)} />
        <circle cx={234} cy={42.5} r={1.3} fill={g(8)} />
        <circle cx={234.4} cy={42.5} r={0.6} fill={g(0)} />
        {flick && (
          <path d="M238 45 h5 l2 -1.5 M243 45 l2 1.5" stroke={g(1)} strokeWidth={0.8} fill="none" />
        )}

        {/* The reel window: a dark frame, three reels and the payline. */}
        <rect x={102} y={54} width={116} height={50} rx={4} fill={g(0)} />
        {REEL_X.map((x, k) => {
          const r = reel(k);
          return (
            <g key={k}>
              <rect
                x={x - REEL.w / 2}
                y={PAYLINE_Y - REEL.h / 2}
                width={REEL.w}
                height={REEL.h}
                fill={g(9)}
              />
              <g clipPath={`url(#${clip}-${k})`} opacity={r.blur ? 0.75 : 1}>
                {[-1, 0, 1].map((j) => {
                  // j = -1 is above the payline: the next symbol on the strip rolls down into view.
                  const sym =
                    SYMBOLS[(((r.at - j) % SYMBOLS.length) + SYMBOLS.length) % SYMBOLS.length]!;
                  return (
                    <SymbolArt
                      key={j}
                      sym={sym}
                      x={x}
                      y={PAYLINE_Y + j * STRIP_GAP + r.offset}
                      scale={j === 0 ? 1 : 0.9}
                    />
                  );
                })}
                {r.blur &&
                  [-12, -4, 6, 14].map((dy) => (
                    <rect
                      key={dy}
                      x={x - 12}
                      y={PAYLINE_Y + dy}
                      width={24}
                      height={1}
                      fill={g(7)}
                      opacity={0.6}
                    />
                  ))}
              </g>
              {/* The curve of the reel: darker at the top and bottom. */}
              <rect
                x={x - REEL.w / 2}
                y={PAYLINE_Y - REEL.h / 2}
                width={REEL.w}
                height={6}
                fill={g(1)}
                opacity={0.3}
              />
              <rect
                x={x - REEL.w / 2}
                y={PAYLINE_Y + REEL.h / 2 - 6}
                width={REEL.w}
                height={6}
                fill={g(1)}
                opacity={0.3}
              />
            </g>
          );
        })}
        <rect
          x={104}
          y={PAYLINE_Y - 0.5}
          width={112}
          height={1}
          fill={lit && blink ? g(9) : g(5)}
          opacity={0.8}
        />
        <path
          d={`M100 ${PAYLINE_Y - 3} l4 3 l-4 3z M220 ${PAYLINE_Y - 3} l-4 3 l4 3z`}
          fill={lit && blink ? g(9) : g(7)}
        />

        {/* The message screen under the reels. */}
        <rect x={102} y={108} width={116} height={12} rx={2} fill={g(1)} />
        <text
          x={160}
          y={116.5}
          fontSize={5.5}
          textAnchor="middle"
          fill={size === 'snakes' ? RED : g(8)}
          fontFamily="var(--font-pixel)"
        >
          {lastLine}
        </text>
        <rect x={150} y={124} width={20} height={4} rx={1} fill={g(1)} />
        <rect x={153} y={125.3} width={14} height={1.4} fill={g(4)} />

        {/* The lever. */}
        <rect x={234} y={66} width={9} height={32} rx={2} fill={g(2)} />
        <rect x={235.5} y={68} width={2} height={28} fill={g(4)} />
        <line
          x1={243}
          y1={82}
          x2={254}
          y2={ballY}
          stroke={g(1)}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <line
          x1={243}
          y1={82}
          x2={254}
          y2={ballY}
          stroke={g(5)}
          strokeWidth={1}
          strokeLinecap="round"
        />
        <circle cx={254} cy={ballY} r={5.5} fill={RED} />
        <circle cx={252.3} cy={ballY - 1.8} r={1.6} fill={g(9)} opacity={0.8} />

        {/* The cost of the next spin. */}
        <text
          x={160}
          y={143}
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
          y={148}
          width={240}
          height={20}
          rx={3}
          fill={g(6)}
          stroke={g(3)}
          strokeWidth={0.75}
        />
        <rect x={42} y={150} width={236} height={3} rx={1} fill={g(5)} />
        <text x={46} y={159} fontSize={4} fill={g(2)} fontFamily="var(--font-pixel)">
          TRAY
        </text>
        <text
          x={160}
          y={162}
          fontSize={5}
          textAnchor="middle"
          fill={g(1)}
          fontFamily="var(--font-pixel)"
        >
          {game.tray.length ? game.tray.map(prizeLabel).join(' · ') : 'EMPTY'}
        </text>

        {/* Three little snakes slither from the reels down to the tray. */}
        {stealing !== null &&
          REEL_X.map((x, k) => {
            const p = Math.min(1, stealing * 1.3 - k * 0.12);
            if (p <= 0) return null;
            const sx = x + (160 - x) * p;
            const sy = PAYLINE_Y + (158 - PAYLINE_Y) * p;
            const w = Math.sin(game.time * 18 + k) * 2;
            return (
              <path
                key={k}
                d={`M${sx - 6} ${sy + w} q3 -4 6 0 q3 4 6 0`}
                fill="none"
                stroke={g(1)}
                strokeWidth={2.2}
                strokeLinecap="round"
                opacity={1 - Math.max(0, p - 0.85) / 0.15}
              />
            );
          })}
      </Scene>
    </GameShell>
  );
}
