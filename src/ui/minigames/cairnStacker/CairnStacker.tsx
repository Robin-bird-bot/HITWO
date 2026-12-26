/**
 * Cairn Stacker on the GPS (48-hikers-games-and-gallery.md, section 9.1): a
 * cairn grows on a ledge, a row of stones sliding over it. Pennants mark
 * the prize rows. At a prize row, TAKE IT or KEEP STACKING.
 */
import { useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { cairnStackerBot, type CairnAction } from '../../../minigames/cairnStacker/bot';
import {
  drop,
  keepGoing,
  newCairnStacker,
  prizeAt,
  result,
  take,
  tick,
} from '../../../minigames/cairnStacker/logic';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import { PHONE } from './phoneCairnStacker';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const CS = BALANCE.minigames.cairnStacker;
const CELL_W = 14;
const CELL_H = 11;
const X0 = 160 - (CS.cols * CELL_W) / 2;
const Y0 = 200;
const rowY = (r: number) => Y0 - (r + 1) * CELL_H;
const SIZE_WORD = { small: 'SMALL', medium: 'MEDIUM', big: 'BIG' } as const;

function Stone({ x, y, w, fill }: { x: number; y: number; w: number; fill: string }) {
  return (
    <g>
      {Array.from({ length: w }, (_, k) => (
        <g key={k}>
          <rect
            x={x + k * CELL_W + 0.5}
            y={y + 0.5}
            width={CELL_W - 1}
            height={CELL_H - 1}
            rx={3.5}
            fill={fill}
            stroke={g(1)}
            strokeWidth={0.8}
          />
          <path
            d={`M${x + k * CELL_W + 3} ${y + 3} h${CELL_W - 7}`}
            stroke={g(6)}
            strokeWidth={0.8}
            opacity={0.7}
          />
        </g>
      ))}
    </g>
  );
}

export function CairnStacker({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const phone = usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newCairnStacker(
      { tier, ...(typeof settings.width === 'number' ? { width: settings.width } : {}) },
      hikers.map((h) => h.id),
      resourcePool(settings),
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

  const act = (a: CairnAction) => {
    if (a === 'drop') {
      const out = drop(game);
      if (out === game) return;
      mgSfx(out.phase === 'fell' ? 'rocks.fall' : out.phase === 'slide' ? 'mg.place' : 'res.caps');
      setGame(out);
    } else if (a === 'take') {
      if (game.phase !== 'offer' || game.phaseTime < 0.4) return;
      mgSfx('res.caps');
      setGame(take(game));
    } else {
      if (game.phase !== 'offer' || game.phaseTime < 0.4) return;
      mgSfx('card.shuffle');
      setGame(keepGoing(game));
    }
  };
  useKeys(running, (k) => {
    if (k === ' ' || k === 'Enter') {
      // On a phone Space is the strip's DROP: it only drops (the offer has its own buttons).
      if (game.phase !== 'offer') act('drop');
      else if (!phone.on) act('keep');
      return true;
    }
    if (k === 't' && game.phase === 'offer') {
      act('take');
      return true;
    }
    return false;
  });
  useDemoBot(demo && running, game, cairnStackerBot, act);

  const btn = (label: string, x: number, w: number, a: CairnAction) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => act(a)}
      style={{ position: 'absolute', left: x, top: 34, width: w, height: 15, fontSize: 5.5 }}
    >
      {label}
    </button>
  );
  const hiker = who ? byId(who) : hikers[0];
  const name = who ? byId(who).name.toUpperCase() : '';
  const nextSize = game.potSize === 'small' ? 'MEDIUM' : 'BIG';
  const status =
    game.phase === 'fell'
      ? 'THE CAIRN TOPPLED!'
      : game.phase === 'top'
        ? `THE TOP! ${game.pot ? prizeLabel(game.pot) : ''}${game.topItem ? ' + AN ITEM' : ''}`
        : game.phase === 'took'
          ? `${name} TAKES ${game.pot ? prizeLabel(game.pot) : ''}`
          : game.phase === 'offer'
            ? `TAKE ${game.pot ? prizeLabel(game.pot) : ''}, OR STACK ON FOR A ${nextSize} PRIZE?`
            : '';

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CAIRN STACKER"
      tier={tier}
      meter={{
        label: game.pot
          ? `POT: ${prizeLabel(game.pot)}`
          : `ROW ${game.rows.length + 1} OF ${CS.rows}`,
        value: game.rows.length / CS.rows,
      }}
      hint="PRESS TO DROP THE ROW ON THE ONE BELOW. PRIZES AT ROWS 4, 8 AND 12."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo || game.phase !== 'slide') return;
        e.preventDefault();
        act('drop');
      }}
      overlay={
        game.phase === 'offer' && playing(game.turns) ? (
          <>
            {btn(phone.on ? 'TAKE IT' : 'TAKE IT (T)', 70, 80, 'take')}
            {btn(phone.on ? 'KEEP STACKING' : 'KEEP STACKING (SPACE)', 160, 100, 'keep')}
          </>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <path
          d="M0 150 l40 -40 l30 22 l46 -58 l40 46 l34 -30 l52 54 l40 -26 l38 32 v60 h-320z"
          fill={g(7)}
        />
        <rect x={0} y={Y0} width={320} height={40} fill={g(3)} />
        <path d={`M0 ${Y0} h320`} stroke={g(1)} strokeWidth={1} />
        {/* The prize rows: a pennant and a dashed line. */}
        {[CS.prizeRows.small, CS.prizeRows.medium, CS.prizeRows.big].map((r) => {
          const size = prizeAt(r)!;
          const y = rowY(r - 1);
          const reached = game.rows.length >= r;
          return (
            <g key={r} opacity={reached ? 0.45 : 1}>
              <path
                d={`M${X0 - 6} ${y} h${CS.cols * CELL_W + 12}`}
                stroke={g(4)}
                strokeWidth={0.6}
                strokeDasharray="2 2"
              />
              <path
                d={`M${X0 + CS.cols * CELL_W + 8} ${y + 8} v-12 l14 4 l-14 4`}
                fill={g(2)}
                stroke={g(1)}
                strokeWidth={0.5}
              />
              <text
                x={X0 + CS.cols * CELL_W + 26}
                y={y + 3}
                fontSize={5}
                fill={g(1)}
                fontFamily="var(--font-pixel)"
              >
                {SIZE_WORD[size]}
              </text>
            </g>
          );
        })}
        {game.rows.map((row, r) => (
          <Stone key={r} x={X0 + row.left * CELL_W} y={rowY(r)} w={row.width} fill={g(4)} />
        ))}
        {game.fallen.map((p, k) => {
          const age = game.time - p.at;
          if (age > 1.2) return null;
          return (
            <g key={k} opacity={1 - age / 1.2}>
              <Stone
                x={X0 + p.left * CELL_W + age * 12}
                y={rowY(p.row) + 140 * age * age}
                w={1}
                fill={g(5)}
              />
            </g>
          );
        })}
        {game.phase === 'slide' && playing(game.turns) && (
          <Stone
            x={X0 + game.moving.x * CELL_W}
            y={rowY(game.rows.length)}
            w={game.moving.width}
            fill={g(2)}
          />
        )}
        {hiker && <HikerFigure hiker={hiker} x={44} y={Y0} scale={2} pose="stand" />}
        <text
          x={160}
          y={30}
          fontSize={6}
          textAnchor="middle"
          fill={game.phase === 'fell' ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {status}
        </text>
      </Scene>
    </GameShell>
  );
}
