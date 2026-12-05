/**
 * Rocco's Shell Game on the GPS (47-opportunities-and-new-challenges.md,
 * section 6.1): Rocco Raccoon behind a row of bins. The prize card shows
 * under one bin, the lids come down, the bins swap (one over the top, one
 * underneath), and the hiker taps a bin. A right pick fills the pot: TAKE
 * IT or DOUBLE OR NOTHING.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { shellGameBot, type ShellAction } from '../../../minigames/roccoShellGame/bot';
import {
  binPlace,
  doubleIt,
  newShellGame,
  pickSlot,
  result,
  slotsAt,
  takeIt,
  tick,
} from '../../../minigames/roccoShellGame/logic';
import { BALANCE } from '../../../config/balance';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const RS = BALANCE.minigames.roccoShellGame;
const BASE_Y = 132;
const BIN = { w: 34, h: 38 };

/** Rocco's head over the counter. */
/** Rocco the raccoon (Raccoon Cards deals with him too). */
export function Rocco({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 16} ${y - 6} l-4 -12 l12 6z M${x + 16} ${y - 6} l4 -12 l-12 6z`}
        fill={g(2)}
      />
      <ellipse cx={x} cy={y} rx={20} ry={15} fill={g(3)} />
      <path d={`M${x - 18} ${y - 2} q18 -10 36 0 q-6 8 -18 8 q-12 0 -18 -8z`} fill={g(0)} />
      <circle cx={x - 8} cy={y - 1} r={2.5} fill={g(9)} />
      <circle cx={x + 8} cy={y - 1} r={2.5} fill={g(9)} />
      <ellipse cx={x} cy={y + 8} rx={7} ry={5} fill={g(7)} />
      <circle cx={x} cy={y + 6} r={2} fill={g(0)} />
    </g>
  );
}

export function RoccoShellGame({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newShellGame(
      {
        tier,
        pool: resourcePool(settings),
        ...(typeof settings.bins === 'number' ? { bins: settings.bins } : {}),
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

  const gap = Math.min(60, 250 / game.bins);
  const slotX = (slot: number) => 160 + (slot - (game.bins - 1) / 2) * gap;

  const act = (a: ShellAction) => {
    if (a === 'take') {
      mgSfx('res.caps');
      setGame(takeIt(game));
    } else if (a === 'double') {
      mgSfx('card.shuffle');
      setGame(doubleIt(game));
    } else {
      const out = pickSlot(game, a.pick);
      if (out === game) return;
      mgSfx('shuffle.lift');
      setGame(out);
    }
  };
  // The shuffle's slides: one sound per swap as it starts.
  const started =
    game.stage === 'shuffle' ? game.swaps.filter((w) => w.at <= game.stageTime).length : 0;
  useEffect(() => {
    if (started > 0 && running) mgSfx('shuffle.slide', { volume: 0.7 });
  }, [started, running]);

  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo || game.stage !== 'pick') return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    for (let slot = 0; slot < game.bins; slot++)
      if (Math.abs(p.x - slotX(slot)) < gap / 2 && p.y > BASE_Y - 50 && p.y < BASE_Y + 30)
        act({ pick: slot });
  };
  useKeys(running && game.stage === 'pick', (k) => {
    const n = Number(k);
    if (n >= 1 && n <= game.bins) {
      act({ pick: n - 1 });
      return true;
    }
    return false;
  });
  useDemoBot(demo && running, game, shellGameBot, act);

  const t = game.stage === 'shuffle' ? game.stageTime : game.stage === 'show' ? 0 : Infinity;
  const finalSlots = slotsAt(game);
  /** How far up a bin's lid is lifted (0–1). */
  const lidUp = (bin: number): number => {
    if (game.stage === 'show') return Math.min(1, Math.max(0, (RS.showSec - game.stageTime) / 0.4));
    if (game.stage === 'reveal' || game.stage === 'choose') {
      const slot = finalSlots[bin]!;
      return slot === game.picked || bin === game.prizeBin ? Math.min(1, game.stageTime / 0.3) : 0;
    }
    return 0;
  };
  const name = who ? byId(who).name.toUpperCase() : '';
  const top =
    game.stage === 'show'
      ? `${game.doubles ? 'DOUBLE OR NOTHING: ' : 'PRIZE: '}${prizeLabel(game.prize)}`
      : game.stage === 'pick'
        ? 'WHICH BIN HAS IT?'
        : game.stage === 'reveal'
          ? game.right
            ? `YOU FOUND IT! ${prizeLabel(game.prize)}`
            : 'EMPTY! THE POT IS GONE.'
          : game.stage === 'choose'
            ? `POT: ${prizeLabel(game.pot ?? game.prize)}`
            : 'WATCH THE PRIZE…';
  const btn = (label: string, x: number, w: number, a: ShellAction) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => act(a)}
      style={{ position: 'absolute', left: x, top: 176, width: w, height: 15, fontSize: 5.5 }}
    >
      {label}
    </button>
  );

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ROCCO'S SHELL GAME"
      tier={tier}
      meter={{ label: `DOUBLES ${game.doubles}/${RS.doubles}`, value: game.doubles / RS.doubles }}
      hint="FOLLOW THE PRIZE AND TAP ITS BIN. THEN TAKE IT, OR GO DOUBLE OR NOTHING."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      onPointerDown={onDown}
      overlay={
        game.stage === 'choose' && playing(game.turns) ? (
          <>
            {btn('TAKE IT', 92, 56, 'take')}
            {btn('DOUBLE OR NOTHING', 154, 80, 'double')}
          </>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <Rocco x={160} y={48} />
        <rect x={20} y={150} width={280} height={8} fill={g(3)} />
        <text
          x={160}
          y={76}
          fontSize={6}
          textAnchor="middle"
          fill={game.stage === 'reveal' && !game.right ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {top}
        </text>
        {Array.from({ length: game.bins }, (_, bin) => {
          const place = binPlace(game, bin, t);
          const x = slotX(place.slot);
          const y = BASE_Y - place.lift * 20;
          const up = lidUp(bin) * 26;
          const hasPrize =
            bin === game.prizeBin &&
            (game.stage === 'show' || game.right || game.stage === 'reveal');
          return (
            <g key={bin}>
              {up > 2 && hasPrize && (
                <g>
                  <rect
                    x={x - 15}
                    y={BASE_Y + 2}
                    width={30}
                    height={14}
                    rx={1.5}
                    fill={g(9)}
                    stroke={g(0)}
                    strokeWidth={0.75}
                  />
                  <text
                    x={x}
                    y={BASE_Y + 11}
                    fontSize={4}
                    textAnchor="middle"
                    fill={g(0)}
                    fontFamily="var(--font-pixel)"
                  >
                    PRIZE
                  </text>
                </g>
              )}
              <path
                d={`M${x - BIN.w / 2} ${y + 18 - up} l4 ${-BIN.h + 4} h${BIN.w - 8} l4 ${BIN.h - 4}z`}
                fill={place.lift < 0 ? g(3) : g(2)}
                stroke={g(0)}
                strokeWidth={0.75}
              />
              <rect
                x={x - BIN.w / 2 - 2}
                y={y - BIN.h + 18 - up}
                width={BIN.w + 4}
                height={5}
                rx={1.5}
                fill={g(1)}
              />
              {game.stage === 'pick' && (
                <text
                  x={x}
                  y={y + 4 - up}
                  fontSize={8}
                  textAnchor="middle"
                  fill={g(7)}
                  fontFamily="var(--font-pixel)"
                >
                  {finalSlots[bin]! + 1}
                </text>
              )}
            </g>
          );
        })}
      </Scene>
    </GameShell>
  );
}
