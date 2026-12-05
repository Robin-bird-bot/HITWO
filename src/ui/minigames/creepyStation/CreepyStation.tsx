/**
 * Abandoned Ranger Station on the GPS (was Creepy;
 * 47-opportunities-and-new-challenges.md, section 8.4, and
 * 48-hikers-games-and-gallery.md, section 6.4): the dark station, three
 * keys to find, bears on patrol, then out the back door.
 *
 * The station is bigger than the screen and scrolls with the hiker in the
 * middle (the headlamp aims from there). Bears (and their sight) show only
 * in the headlamp; a heartbeat says one is close. Furniture not searched yet
 * has a soft outline; lockers and barrels look like a door and a lid.
 * Resources lying about are picked up by walking over them. Once the third
 * key is found, an arrow beside the hiker points the way to the back door.
 * Click or tap to walk (double-click, or hold Shift, to run); next to
 * furniture, click it or press E to search it, or to hide in a locker or
 * barrel (E or a click again gets out).
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { creepyBot } from '../../../minigames/creepyStation/bot';
import {
  exitHeading,
  exitOpen,
  hide,
  look,
  newCreepy,
  pickedCount,
  result,
  search,
  steer,
  tick,
  unhide,
  pressE,
  walkTo,
} from '../../../minigames/creepyStation/logic';
import { asset } from '../../../config/assets';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { lit } from '../../../minigames/station/sight';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, useMgLoop } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { sx, sy, toCellAt, VIEW_MID } from '../station/coords';
import { StationScene } from '../station/StationScene';
import { useJumpScares } from '../../app/lookSettings';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Jumpscare } from './Jumpscare';
import { scareLength } from './scareTimeline';

const CS = BALANCE.minigames.creepyStation;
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

export function CreepyStation({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  // The bear jumpscare (48, section 7): not in a demo or a still, and the catch
  // holds the game while it plays.
  const demo = useDemoMode();
  const scares = useJumpScares();
  const reduced = useReducedMotion();
  const scare = !still && !demo ? { on: scares, reduced } : null;
  const [game, setGame] = useState(() =>
    newCreepy(
      {
        tier,
        pool: resourcePool(settings),
        ...(typeof settings.rooms === 'number' ? { rooms: settings.rooms } : {}),
        ...(scare ? { caughtSec: Math.max(CS.caughtSec, scareLength(scare)) } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());
  const shift = useRef(false);
  const lastTap = useRef({ at: 0, x: -1, y: -1 });
  const running = !still && !game.over;
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // A heartbeat while a bear is close; a roar when one spots you; a find.
  const close = game.bears.some((b) => Math.hypot(b.pos.x - game.pos.x, b.pos.y - game.pos.y) < 6);
  useMgLoop('ghost.heartbeat', running && close && game.stage === 'search');
  const last = game.events.at(-1);
  useEffect(() => {
    if (!running || !last) return;
    if (last.kind === 'seen') mgSfx('bear.roar', { volume: 0.7 });
    if (last.kind === 'key') mgSfx('infoboard.clink');
    if (last.kind === 'open') mgSfx('traildle.key');
    if (last.kind === 'pickup') mgSfx('cleanup.pick', { volume: 0.8 });
    // The jumpscare has its own sounds.
    if (last.kind === 'caught' && !scare) mgSfx('dodge.hurt');
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  const update = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      x += KEYS[k]![0];
      y += KEYS[k]![1];
    }
    setGame((s) => steer(s, x, y, shift.current));
  };
  useKeys(
    running,
    (k) => {
      if (k === 'Shift') {
        shift.current = true;
        update();
        return true;
      }
      if (KEYS[k]) {
        held.current.add(k);
        update();
        return true;
      }
      if (k === 'e' || k === ' ') {
        setGame((s) => pressE(s));
        return true;
      }
      return false;
    },
    (k) => {
      if (k === 'Shift') shift.current = false;
      else if (KEYS[k]) held.current.delete(k);
      else return;
      update();
    },
  );
  // The station scrolls: the hiker (or their hiding spot) stays in the middle.
  const hiding =
    game.hidden !== null ? game.plan.furniture.find((f) => f.id === game.hidden) : undefined;
  const camera = hiding ? { x: hiding.x + hiding.w / 2, y: hiding.y + 0.5 } : game.pos;
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || e.pointerType !== 'mouse') return;
    // The headlamp aims from the middle of the screen.
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => look(s, Math.atan2(p.y - VIEW_MID.y, p.x - VIEW_MID.x)));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toCellAt(toScene(sceneRef.current, e.clientX, e.clientY), camera);
    const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    // A double tap runs.
    const t = performance.now();
    const twice =
      t - lastTap.current.at < 350 &&
      Math.abs(cell.x - lastTap.current.x) + Math.abs(cell.y - lastTap.current.y) <= 1;
    lastTap.current = { at: t, ...cell };
    setGame((s) => walkTo(s, cell, twice || shift.current));
  };
  useDemoBot(demo && running, game, creepyBot, (a) => {
    if (a === 'unhide') setGame((s) => unhide(s));
    else if ('walk' in a) setGame((s) => walkTo(s, a.walk, a.run));
    else if ('search' in a) setGame((s) => search(s, a.search));
    else setGame((s) => hide(s, a.hide));
  });

  const name = who ? byId(who).name.toUpperCase() : '';
  const walking = game.path.length > 0 || game.move.x !== 0 || game.move.y !== 0;
  const recent = (kind: string) =>
    game.events.filter((e) => e.kind === kind && game.time - e.at < 1.4);
  const open = exitOpen(game);
  const justOpened = recent('open').length > 0;
  const arrow = game.stage === 'search' ? exitHeading(game) : null;
  const door = game.plan.backDoor;
  const unsearched = game.plan.furniture
    .filter((f) => f.kind !== 'locker' && f.kind !== 'barrel' && !game.searched.includes(f.id))
    .map((f) => f.id);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ABANDONED STATION"
      tier={tier}
      meter={{ label: `KEYS ${game.keysFound}/${CS.keys}`, value: game.keysFound / CS.keys }}
      hint={
        open
          ? 'THE EXIT →'
          : 'FIND 3 KEYS. IF A BEAR SEES YOU, HIDE IN A LOCKER OR BARREL. RUNNING IS LOUD.'
      }
      banner={
        game.stage === 'caught'
          ? 'CAUGHT!'
          : !game.over && who && !playing(game.turns)
            ? `${name}, YOUR TURN`
            : game.over
              ? game.escaped
                ? 'OUT THE BACK DOOR!'
                : 'EVERYONE GOT CAUGHT'
              : justOpened
                ? 'THE BACK DOOR IS OPEN!'
                : null
      }
      hikers={hikers}
      word={(id) => (game.caught.includes(id) && !game.over ? 'CAUGHT' : turnWord(game.turns, id))}
      extra={(id) =>
        pickedCount(game, id) > 0 ? (
          <span style={{ color: g(9) }}>+{pickedCount(game, id)}</span>
        ) : null
      }
      active={game.over ? undefined : who}
      onPointerDown={onDown}
      onPointerMove={onMove}
      overlay={
        scare && game.stage === 'caught' ? (
          <Jumpscare key={game.events.findLast((e) => e.kind === 'caught')?.at} options={scare} />
        ) : undefined
      }
    >
      <Scene>
        <rect width={320} height={240} fill="#0b1209" />
        <StationScene
          plan={game.plan}
          pos={hiding ? { x: hiding.x + hiding.w / 2, y: hiding.y + 0.5 } : game.pos}
          facing={game.facing}
          hiker={who ? byId(who) : undefined}
          searched={game.searched}
          hidden={game.hidden !== null}
          darkness={0.96}
          camera={camera}
          highlight={unsearched}
          pose={
            walking
              ? Math.floor(game.time * (game.running ? 12 : 8)) % 2
                ? 'walk1'
                : 'walk2'
              : 'stand'
          }
          lit={
            <>
              {/* Resources lying about. */}
              {game.loose.map((l) => (
                <image
                  key={`r${l.id}`}
                  href={asset(`resources-green/${l.resource}.png`)}
                  x={sx(l.x) - 3}
                  y={sy(l.y) - 3}
                  width={6}
                  height={6}
                  style={{ imageRendering: 'pixelated' }}
                />
              ))}
              {/* The back door, locked: a door with a padlock. */}
              {door && !open && (
                <g>
                  <rect
                    x={sx(door.x) + 0.8}
                    y={sy(door.y) + 1}
                    width={ST.cell - 1.6}
                    height={ST.cell - 1}
                    fill={g(3)}
                    stroke={g(0)}
                    strokeWidth={0.4}
                  />
                  <rect
                    x={sx(door.x) + ST.cell / 2 - 1.3}
                    y={sy(door.y) + 4}
                    width={2.6}
                    height={2.2}
                    fill={g(7)}
                  />
                  <path
                    d={`M${sx(door.x) + ST.cell / 2 - 0.8} ${sy(door.y) + 4} v-1 a0.8 0.8 0 0 1 1.6 0 v1`}
                    fill="none"
                    stroke={g(7)}
                    strokeWidth={0.5}
                  />
                </g>
              )}
              {/* Bears and their sight, where the light falls on them. */}
              {game.bears.map((b, k) => {
                if (!lit(game.plan, game.pos, game.facing, b.pos)) return null;
                const half = (CS.bear.coneDeg * Math.PI) / 360;
                const r = CS.bear.sight * ST.cell;
                const x = sx(b.pos.x);
                const y = sy(b.pos.y);
                return (
                  <g key={k}>
                    <path
                      d={`M${x} ${y} L${x + Math.cos(b.facing - half) * r} ${y + Math.sin(b.facing - half) * r} A${r} ${r} 0 0 1 ${x + Math.cos(b.facing + half) * r} ${y + Math.sin(b.facing + half) * r}z`}
                      fill={b.mode === 'chase' ? RED : g(9)}
                      opacity={0.14}
                    />
                    <ellipse cx={x} cy={y} rx={4.5} ry={4} fill={g(0)} />
                    <circle
                      cx={x + Math.cos(b.facing) * 3.5}
                      cy={y + Math.sin(b.facing) * 3.5}
                      r={2.4}
                      fill={g(0)}
                    />
                    <circle
                      cx={x + Math.cos(b.facing - 0.9) * 3}
                      cy={y + Math.sin(b.facing - 0.9) * 3}
                      r={1.2}
                      fill={g(1)}
                    />
                    <circle
                      cx={x + Math.cos(b.facing + 0.9) * 3}
                      cy={y + Math.sin(b.facing + 0.9) * 3}
                      r={1.2}
                      fill={g(1)}
                    />
                    {b.mode === 'chase' && (
                      <text
                        x={x}
                        y={y - 6}
                        fontSize={7}
                        textAnchor="middle"
                        fill={RED}
                        fontFamily="var(--font-pixel)"
                      >
                        !
                      </text>
                    )}
                  </g>
                );
              })}
            </>
          }
          over={
            <>
              {/* The back door, open: light from outside. */}
              {door && open && (
                <rect
                  x={sx(door.x) + 0.6}
                  y={sy(door.y)}
                  width={ST.cell - 1.2}
                  height={ST.cell}
                  fill={g(9)}
                  opacity={0.85}
                />
              )}
              {/* The arrow beside the hiker, pointing the way out. */}
              {arrow !== null && (
                <path
                  d="M4 -2.4 L8.5 0 L4 2.4 Z"
                  transform={`translate(${sx(game.pos.x)} ${sy(game.pos.y)}) rotate(${(arrow * 180) / Math.PI}) translate(3 0)`}
                  fill={g(9)}
                  stroke={g(0)}
                  strokeWidth={0.5}
                />
              )}
              {recent('pickup').map((e, k) => (
                <text
                  key={`p${k}`}
                  x={sx(e.x)}
                  y={sy(e.y) - 4}
                  fontSize={4.5}
                  textAnchor="middle"
                  fill={g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  +{prizeLabel({ kind: 'resources', ids: [e.resource ?? ''] })}
                </text>
              ))}
              {hiding && (
                <rect
                  x={sx(hiding.x) - 0.5}
                  y={sy(hiding.y) - 0.5}
                  width={hiding.w * ST.cell + 1}
                  height={ST.cell + 1}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.8}
                />
              )}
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
              {recent('key').map((e, k) => (
                <text
                  key={`k${k}`}
                  x={sx(e.x)}
                  y={sy(e.y) - 4}
                  fontSize={5.5}
                  textAnchor="middle"
                  fill={g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  A KEY!
                </text>
              ))}
              {recent('empty').map((e, k) => (
                <text
                  key={`e${k}`}
                  x={sx(e.x)}
                  y={sy(e.y) - 4}
                  fontSize={4.5}
                  textAnchor="middle"
                  fill={g(5)}
                  fontFamily="var(--font-pixel)"
                >
                  EMPTY
                </text>
              ))}
            </>
          }
        />
      </Scene>
    </GameShell>
  );
}
