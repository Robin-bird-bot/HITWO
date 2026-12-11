/**
 * Citro Tub on the GPS (48-hikers-games-and-gallery.md, section 6.12): an
 * ice tub seen from above, full of bottle caps. Click or tap a bottle (or
 * pick one with ← → and Space): it lifts out and its label shows what it
 * gives. One pick each; ANOTHER buys one more for 2 caps from the party
 * purse (at most 5 across the party), DONE ends the turn.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { citroTubBot } from '../../../minigames/citroTub/bot';
import {
  another,
  canBuy,
  done,
  drinkLabel,
  moveCursor,
  newCitroTub,
  pick,
  result,
  tick,
  TUB,
  type Bottle,
} from '../../../minigames/citroTub/logic';
import { g } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PHONE } from './phoneCitroTub';
import { usePhoneInput } from '../phone/usePhoneInput';

const CT = BALANCE.minigames.citroTub;
/** A bottle cap's radius (scene units). */
const CAP = 9;

/** A bottle cap seen from above: a crimped ring, the cap, a glint. */
function Cap({ b, lit }: { b: Bottle; lit: boolean }) {
  const teeth = Array.from({ length: 14 }, (_, k) => {
    const a = ((k / 14) * 360 + b.turn) * (Math.PI / 180);
    const r = k % 2 === 0 ? CAP : CAP - 1.6;
    return `${b.x + Math.cos(a) * r},${b.y + Math.sin(a) * r}`;
  }).join(' ');
  return (
    <g>
      <ellipse cx={b.x + 1.5} cy={b.y + 2.5} rx={CAP} ry={CAP * 0.8} fill={g(4)} />
      <polygon points={teeth} fill={lit ? g(1) : g(2)} />
      <circle cx={b.x} cy={b.y} r={CAP - 3} fill={lit ? g(3) : g(1)} />
      <circle cx={b.x - 2} cy={b.y - 2} r={1.4} fill={g(7)} />
    </g>
  );
}

export function CitroTub({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newCitroTub(
      { tier, caps: typeof settings.caps === 'number' ? settings.caps : 0 },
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
  const picking = playing(game.turns) && game.stage === 'pick';
  const deciding = playing(game.turns) && game.stage === 'decide' && canBuy(game);

  const doPick = (k: number) =>
    setGame((s) => {
      const out = pick(s, k);
      if (out !== s) mgSfx('mg.pop');
      return out;
    });
  const doAnother = () =>
    setGame((s) => {
      const out = another(s);
      if (out !== s) mgSfx('res.capsSpend');
      return out;
    });
  const doDone = () => setGame((s) => done(s));

  /** The bottle under a point, if any. */
  const bottleAt = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    return game.bottles.findIndex((b) => !b.picked && Math.hypot(p.x - b.x, p.y - b.y) <= CAP + 2);
  };
  useKeys(running, (k) => {
    if (picking && (k === 'ArrowLeft' || k === 'a')) setGame((s) => moveCursor(s, -1));
    else if (picking && (k === 'ArrowRight' || k === 'd')) setGame((s) => moveCursor(s, 1));
    else if (picking && (k === ' ' || k === 'Enter')) doPick(game.cursor);
    else if (deciding && k === 'b') doAnother();
    else if (deciding && k === 'Enter') doDone();
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, citroTubBot, (a) =>
    a === 'another' ? doAnother() : a === 'done' ? doDone() : doPick(a.pick),
  );

  const shown = game.shown === null ? null : game.bottles[game.shown];
  const lift = shown ? Math.min(1, game.stageTime / (CT.revealSec * 0.5)) : 0;
  const labelOn = shown && (game.stage !== 'reveal' || lift >= 1);
  const name = who ? byId(who).name.toUpperCase() : '';
  const drink = shown?.drink;
  const btn = (label: string, x: number, onClick: () => void) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      style={{ position: 'absolute', left: x, top: 176, width: 70, height: 15, fontSize: 5.5 }}
    >
      {label}
    </button>
  );

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CITRO TUB"
      tier={tier}
      meter={{
        label: `EXTRA PICKS ${game.extras}/${CT.extraMax} · ${game.caps} CAPS`,
        value: game.extras / CT.extraMax,
      }}
      hint={
        deciding
          ? `ANOTHER PICK COSTS ${CT.extraCost} CAPS FROM THE PARTY.`
          : 'PICK A BOTTLE OUT OF THE ICE. ITS LABEL SAYS WHAT YOU GET.'
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo || !picking) return;
        const k = bottleAt(e);
        if (k >= 0) doPick(k);
      }}
      onPointerMove={(e) => {
        if (!running || demo || !picking) return;
        const k = bottleAt(e);
        if (k >= 0 && k !== game.cursor) setGame((s) => ({ ...s, cursor: k }));
      }}
      overlay={
        deciding ? (
          <>
            {btn(`ANOTHER · ${CT.extraCost} CAPS`, 84, doAnother)}
            {btn('DONE', 166, doDone)}
          </>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {/* The tub: a metal rim, ice water, cubes. */}
        <ellipse cx={TUB.x + 3} cy={TUB.y + 5} rx={TUB.rx + 6} ry={TUB.ry + 6} fill={g(5)} />
        <ellipse cx={TUB.x} cy={TUB.y} rx={TUB.rx + 6} ry={TUB.ry + 6} fill={g(3)} />
        <ellipse cx={TUB.x} cy={TUB.y} rx={TUB.rx} ry={TUB.ry} fill={g(6)} />
        <ellipse cx={TUB.x - 10} cy={TUB.y - 8} rx={TUB.rx - 20} ry={TUB.ry - 18} fill={g(7)} />
        {Array.from({ length: 16 }, (_, k) => {
          const a = (k / 16) * Math.PI * 2 + 0.3;
          const r = 0.55 + ((k * 7) % 5) * 0.08;
          const x = TUB.x + Math.cos(a) * TUB.rx * r;
          const y = TUB.y + Math.sin(a) * TUB.ry * r;
          return (
            <rect
              key={k}
              x={x - 4}
              y={y - 3.5}
              width={8}
              height={7}
              rx={1}
              fill={g(9)}
              transform={`rotate(${k * 23} ${x} ${y})`}
            />
          );
        })}
        {/* The bottles, by their caps; a picked one leaves a hole in the ice. */}
        {game.bottles.map((b, k) =>
          b.picked && k !== game.shown ? (
            <circle key={k} cx={b.x} cy={b.y} r={CAP - 2} fill={g(5)} />
          ) : k === game.shown ? null : (
            <g key={k}>
              <Cap b={b} lit={picking && k === game.cursor} />
              {picking && k === game.cursor && (
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={CAP + 3}
                  fill="none"
                  stroke={g(1)}
                  strokeWidth={0.75}
                  strokeDasharray="2 1.5"
                />
              )}
            </g>
          ),
        )}
        {/* The picked bottle, lifted out, with its label. */}
        {shown && drink && (
          <g transform={`translate(0 ${-lift * 18})`}>
            <circle cx={shown.x} cy={shown.y} r={CAP - 2} fill={g(5)} />
            <g
              transform={`translate(${shown.x} ${shown.y}) scale(${1 + lift * 0.4}) translate(${-shown.x} ${-shown.y})`}
            >
              <Cap b={shown} lit />
            </g>
            {labelOn && (
              <g>
                <rect
                  x={shown.x - 34}
                  y={shown.y + 14}
                  width={68}
                  height={18}
                  rx={2}
                  fill={g(9)}
                  stroke={g(1)}
                  strokeWidth={0.75}
                />
                <image
                  href={asset(`resources-green/${drink.kind}.png`)}
                  x={shown.x - 30}
                  y={shown.y + 17}
                  width={12}
                  height={12}
                  style={{ imageRendering: 'pixelated' }}
                />
                <text
                  x={shown.x + 6}
                  y={shown.y + 26}
                  fontSize={6}
                  textAnchor="middle"
                  fill={drink.n > 0 ? g(0) : g(4)}
                  fontFamily="var(--font-pixel)"
                >
                  {drinkLabel(drink)}
                </text>
              </g>
            )}
          </g>
        )}
      </Scene>
    </GameShell>
  );
}
