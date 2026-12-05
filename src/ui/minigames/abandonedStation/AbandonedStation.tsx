/**
 * Abandoned Ranger Station on the GPS (47-opportunities-and-new-challenges.md,
 * section 6.6): a dark station from above. The headlamp points at the
 * pointer (on a phone, the way the hiker walks); click or tap to walk
 * somewhere, or to search a piece of furniture once next to it. WASD or the
 * arrows walk too; E searches what's in reach. Search before time runs out.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { abandonedBot } from '../../../minigames/abandonedStation/bot';
import {
  look,
  nearest,
  newAbandoned,
  result,
  search,
  steer,
  tick,
  walkTo,
} from '../../../minigames/abandonedStation/logic';
import { g } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { lit } from '../../../minigames/station/sight';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { sx, sy, toCell } from '../station/coords';
import { StationScene } from '../station/StationScene';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;
const KEYS: Readonly<Record<string, [number, number]>> = {
  w: [0, -1],
  ArrowUp: [0, -1],
  s: [0, 1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  ArrowLeft: [-1, 0],
  d: [1, 0],
  ArrowRight: [1, 0],
};

export function AbandonedStation({
  settings,
  hikers,
  seed,
  onDone,
  still = false,
}: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newAbandoned(
      {
        tier,
        pool: resourcePool(settings),
        ...(typeof settings.sec === 'number' ? { sec: settings.sec } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const update = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      x += KEYS[k]![0];
      y += KEYS[k]![1];
    }
    setGame((s) => steer(s, x, y));
  };
  const doSearch = (id: number) => {
    const out = search(game, id);
    if (out === game) return;
    mgSfx('scav.uncover', { volume: 0.7 });
    setGame(out);
  };
  useKeys(
    running,
    (k) => {
      if (KEYS[k]) {
        held.current.add(k);
        update();
        return true;
      }
      if (k === 'e' || k === ' ') {
        const n = nearest(game);
        if (n) doSearch(n.id);
        return true;
      }
      return false;
    },
    (k) => {
      if (!KEYS[k]) return;
      held.current.delete(k);
      update();
    },
  );
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || e.pointerType !== 'mouse') return;
    const p = toCell(toScene(sceneRef.current, e.clientX, e.clientY));
    setGame((s) => look(s, Math.atan2(p.y - s.pos.y, p.x - s.pos.x)));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toCell(toScene(sceneRef.current, e.clientX, e.clientY));
    const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    const out = walkTo(game, cell);
    if (out.searching && !game.searching) mgSfx('scav.uncover', { volume: 0.7 });
    setGame(out);
  };
  useDemoBot(demo && running, game, abandonedBot, (a) =>
    'walk' in a ? setGame((s) => walkTo(s, a.walk)) : setGame((s) => search(s, a.search)),
  );

  const found = game.found && game.time - game.found.at < 1.6 ? game.found : null;
  const foundPiece = found ? game.plan.furniture.find((f) => f.id === found.id) : undefined;
  const inReach = nearest(game);
  const name = who ? byId(who).name.toUpperCase() : '';
  const walking = game.path.length > 0 || game.move.x !== 0 || game.move.y !== 0;
  const secs = AS.tiers[tier].sec;
  const count = (id: string) =>
    (game.wins[id]?.resources?.length ?? 0) + (game.wins[id]?.items?.length ?? 0);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ABANDONED STATION"
      tier={tier}
      meter={{
        label: `TIME ${clock(game.left)}`,
        value: game.left / (typeof settings.sec === 'number' ? settings.sec : secs),
        live: true,
      }}
      hint="CLICK TO WALK. NEXT TO SOMETHING, CLICK IT (OR PRESS E) TO SEARCH IT. WALLS BLOCK YOUR LIGHT."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.turns.done[id] !== undefined || game.over
          ? `${count(id)} FOUND`
          : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      onPointerDown={onDown}
      onPointerMove={onMove}
    >
      <Scene>
        <rect width={320} height={240} fill="#0b1209" />
        <StationScene
          plan={game.plan}
          pos={game.pos}
          facing={game.facing}
          hiker={who ? byId(who) : undefined}
          searched={game.searched}
          pose={walking ? (Math.floor(game.time * 8) % 2 ? 'walk1' : 'walk2') : 'stand'}
          lit={
            inReach &&
            lit(game.plan, game.pos, game.facing, {
              x: inReach.x + inReach.w / 2,
              y: inReach.y + 0.5,
            }) ? (
              <rect
                x={sx(inReach.x) - 0.5}
                y={sy(inReach.y) - 0.5}
                width={inReach.w * ST.cell + 1}
                height={ST.cell + 1}
                fill="none"
                stroke={g(9)}
                strokeWidth={0.8}
                strokeDasharray="1.5 1"
              />
            ) : null
          }
          over={
            <>
              {game.searching && (
                <text
                  x={sx(game.pos.x)}
                  y={sy(game.pos.y) - 9}
                  fontSize={4.5}
                  textAnchor="middle"
                  fill={g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  SEARCHING…
                </text>
              )}
              {found && foundPiece && (
                <text
                  x={sx(foundPiece.x + foundPiece.w / 2)}
                  y={sy(foundPiece.y) - 4 - (game.time - found.at) * 6}
                  fontSize={5}
                  textAnchor="middle"
                  fill={found.prize.kind === 'nothing' ? g(5) : g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  {found.prize.kind === 'nothing' ? 'EMPTY' : `+${prizeLabel(found.prize)}`}
                </text>
              )}
            </>
          }
        />
      </Scene>
    </GameShell>
  );
}
