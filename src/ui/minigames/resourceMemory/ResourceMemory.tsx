/**
 * Resource Memory on the GPS (47-opportunities-and-new-challenges.md, section
 * 6.2): a grid of cards with the GPS-green resource icons. Tap two cards; a
 * match flies to the hiker's pile and the bottom bar counts it. Lives are
 * the squares in the bottom bar.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import {
  faceUp,
  flip,
  gridFor,
  matchedCount,
  newResourceMemory,
  result,
  tick,
} from '../../../minigames/resourceMemory/logic';
import { resourceMemoryBot } from '../../../minigames/resourceMemory/bot';
import { g, RED } from '../../../minigames/greens';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const AREA = { left: 14, right: 306, top: 26, bottom: 192 };
const GAP = 4;

export function ResourceMemory({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newResourceMemory(
      {
        tier,
        pool: resourcePool(settings),
        ...(typeof settings.pairs === 'number' ? { pairs: settings.pairs } : {}),
        ...(typeof settings.lives === 'number' ? { lives: settings.lives } : {}),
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

  const { cols, rows } = gridFor(game.cards.length);
  const w = (AREA.right - AREA.left - GAP * (cols - 1)) / cols;
  const h = Math.min(w * 1.1, (AREA.bottom - AREA.top - GAP * (rows - 1)) / rows);
  const top = AREA.top + (AREA.bottom - AREA.top - (h * rows + GAP * (rows - 1))) / 2;
  const at = (pos: number) => ({
    x: AREA.left + (pos % cols) * (w + GAP),
    y: top + Math.floor(pos / cols) * (h + GAP),
  });

  const doFlip = (pos: number) => {
    const out = flip(game, pos);
    if (out === game) return;
    const last = out.events.at(-1);
    if (last && last.at === game.time && last !== game.events.at(-1))
      mgSfx(last.kind === 'match' ? 'memory.match' : 'mg.wrong');
    else mgSfx('card.flip', { volume: 0.6 });
    setGame(out);
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const pos = game.cards.findIndex((_, k) => {
      const c = at(k);
      return p.x >= c.x && p.x <= c.x + w && p.y >= c.y && p.y <= c.y + h;
    });
    if (pos >= 0) doFlip(pos);
  };
  useDemoBot(demo && running, game, resourceMemoryBot, doFlip);

  const missed = game.events.at(-1)?.kind === 'miss' && game.phase === 'miss';
  const banner =
    !game.over && who && !playing(game.turns) ? `${byId(who).name.toUpperCase()}, YOUR TURN` : null;
  const previewing = game.phase === 'preview' && playing(game.turns);
  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="RESOURCE MEMORY"
      tier={tier}
      meter={{
        label: `PAIRS ${game.matched.length}/${game.pairs}`,
        value: game.matched.length / game.pairs,
      }}
      hint={
        previewing
          ? 'REMEMBER THEM! THEY TURN OVER IN A MOMENT.'
          : 'FLIP TWO CARDS. EVERY PAIR YOU FIND IS YOURS. A WRONG GUESS COSTS A LIFE.'
      }
      banner={banner}
      hikers={hikers}
      word={(id) =>
        game.turns.done[id] !== undefined || game.over
          ? `+${matchedCount(game, id)} WON`
          : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.lives} lit={game.livesLeft} label={`${game.livesLeft} lives left`} />
        ) : null
      }
      onPointerDown={onDown}
    >
      <Scene>
        <rect x={0} y={0} width={320} height={240} fill={g(8)} />
        {game.cards.map((c, pos) => {
          const { x, y } = at(pos);
          const up = faceUp(game, pos);
          const wrong = missed && game.up.includes(pos);
          const matched = game.matched.includes(c.pair);
          return (
            <g key={pos}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={2}
                fill={up ? g(9) : g(2)}
                stroke={wrong ? RED : c.golden && up ? g(0) : g(1)}
                strokeWidth={c.golden && up ? 1.5 : 0.75}
                opacity={matched && game.phase !== 'preview' ? 0.55 : 1}
              />
              {up ? (
                <>
                  <image
                    href={asset(`resources-green/${c.resource}.png`)}
                    x={x + w / 2 - Math.min(w, h) * 0.32}
                    y={y + h / 2 - Math.min(w, h) * 0.32}
                    width={Math.min(w, h) * 0.64}
                    height={Math.min(w, h) * 0.64}
                    style={{ imageRendering: 'pixelated' }}
                  />
                  {c.golden && (
                    <text
                      x={x + w - 3}
                      y={y + 7}
                      fontSize={5}
                      textAnchor="end"
                      fill={g(0)}
                      fontFamily="var(--font-pixel)"
                    >
                      ×2
                    </text>
                  )}
                </>
              ) : (
                <path
                  d={`M${x + w / 2} ${y + h * 0.3} l${w * 0.18} ${h * 0.2} l${-w * 0.18} ${h * 0.2} l${-w * 0.18} ${-h * 0.2}z`}
                  fill="none"
                  stroke={g(4)}
                  strokeWidth={0.75}
                />
              )}
            </g>
          );
        })}
      </Scene>
    </GameShell>
  );
}
