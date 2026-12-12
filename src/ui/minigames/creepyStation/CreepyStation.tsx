/**
 * Abandoned Ranger Station on the GPS (was Creepy;
 * 47-opportunities-and-new-challenges.md, section 8.4;
 * 48-hikers-games-and-gallery.md, section 6.4; and
 * 55-medium-fixes-caps-and-the-shop.md, section 2): the dark station, keys
 * to find, bears on patrol, then out the back door.
 *
 * Each area of the station fits the screen (no scrolling; the headlamp aims
 * from the hiker). At Tiers IV–V a door (and at V a staircase) leads to the
 * next area: walking into one fades to it, and a strip of boxes in the meter
 * shows the areas, the one the hiker's in lit, with a key for each key found
 * there. Bears (and their sight) show only in the headlamp; a heartbeat says
 * one is close, loud while one sniffs at the hiker's hiding spot (a "?" over
 * it, shown even in the dark). Furniture not searched yet has a soft outline; lockers and barrels
 * look like a door and a lid. Resources lying about are picked up by
 * walking over them. Once enough keys are found, an arrow beside the hiker
 * points the way to the back door (or to the door or stairs toward it).
 * Click or tap to walk (double-click, or hold Shift, to run); next to
 * furniture, click it or press E to search it, or to hide in a locker or
 * barrel (E or a click again gets out); click a door or walk into it to go
 * through. A click on a piece further off walks to it, then searches it or
 * hides in it (64-touch-reworks.md, section 5). In Phone mode, MOVE: TAP
 * (64, section 5): tap where to go or what to use, tap twice to run, the
 * LIGHT stick points the headlamp (let go, it points ahead), the piece
 * headed for blinks and a floor target gets a ring; or STICKS
 * (60-phone-controls.md, section 8.2): the left stick walks (all the way
 * runs), the right one points the headlamp, and SEARCH does what E does
 * there (HIDE, GET OUT, or OPEN at a door).
 *
 * Every bear's steps are heard (57-minigame-changes.md, section 1.1), louder
 * as it comes closer along the way through the station and from its side;
 * with the sound effects off, paw marks flash at the screen's edge instead.
 * The station is drawn torn up by the bears (57, section 2).
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { creepyBot } from '../../../minigames/creepyStation/bot';
import {
  areaOf,
  bearFor,
  exitHeading,
  exitOpen,
  hide,
  keysByArea,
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
  type AreaDoor,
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
import { cameraShift, sx, sy, toCellAt } from '../station/coords';
import { demoTapAt } from '../station/demoTaps';
import { StationScene } from '../station/StationScene';
import {
  blinkOn,
  creepyButton,
  creepyHint,
  creepyLight,
  creepyPress,
  creepySticks,
  creepyTap,
  PHONE_CREEPY,
  ringOpacity,
  walkTarget,
} from '../station/phoneStation';
import { usePlayerTouch } from '../phone/playTouch';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useJumpScares } from '../../app/lookSettings';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Jumpscare } from './Jumpscare';
import { scareLength } from './scareTimeline';
import { SniffMarks } from './SniffMarks';
import { StepMarks } from './StepMarks';
import { useStepsSilent } from './stepSense';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const G = BALANCE.phone.gesture;
/** The middle of an area (cells): the camera that shows it whole. */
const areaMiddle = (area: number) => ({ x: area * ST.cols + ST.cols / 2, y: ST.rows / 2 });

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
  // `&lit=1` on #debug-minigame: the lights on and every bear shown, for
  // stills of the rooms, the doors and where the bears go (64, section 1–2).
  const allLit = settings.lit === '1';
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
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode (60, section 8.2): the WALK and LOOK sticks, read every step, and SEARCH.
  const phone = usePhoneInput(PHONE_CREEPY, { active: who ? byId(who) : undefined });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const sticks = phone.on && !demo;
  // MOVE: TAP (64, section 5): taps on the game, and the LIGHT stick.
  const tapPick = phone.on && phone.choice === 'tap';
  useFixedLoop(
    running,
    setGame,
    sticks
      ? (s, dt) => {
          const ph = phoneRef.current;
          return tick(
            tapPick
              ? creepyLight(s, ph.stick('look'))
              : creepySticks(s, ph.stick('walk'), ph.stick('look')),
            dt,
          );
        }
      : tick,
  );
  // A tap: walk to what it picks (its cell in the hiker's area); a double tap runs there.
  const cellAt = (s: typeof game, p: { x: number; y: number }) =>
    toCellAt(p, areaMiddle(areaOf(s, s.pos)));
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && tapPick,
    {
      onTap: (p) => setGame((s) => creepyTap(s, cellAt(s, p))),
      onDoubleTap: (p) => setGame((s) => creepyTap(s, cellAt(s, p), true)),
    },
    4,
    false,
    G.stationDoubleMs,
  );
  useReportOnce(game, still, onDone, result);
  const button = creepyButton(game);
  useEffect(() => {
    phone.show('search', { lit: button.lit, label: button.word });
  }, [phone, button.lit, button.word]);

  // The area the hiker's in, shown whole, and its bears.
  const area = areaOf(game, game.pos);
  const camera = areaMiddle(area);
  const here = game.bears.filter((b) => areaOf(game, b.pos) === area);
  // A heartbeat while a bear is close, loud while one sniffs at the hiding
  // spot; a roar when one spots you; a find.
  const close = here.some((b) => Math.hypot(b.pos.x - game.pos.x, b.pos.y - game.pos.y) < 6);
  const sniffed = game.hidden !== null && here.some((b) => b.mode === 'sniff');
  useMgLoop(
    'ghost.heartbeat',
    running && (close || sniffed) && game.stage === 'search',
    sniffed ? CS.heartbeat.sniff : CS.heartbeat.near,
  );
  // The bears' steps (57, 1.1): each one heard as it lands, louder as the bear
  // comes closer, from its side; paw marks instead while the sound is off.
  const silent = useStepsSilent();
  const heardTo = useRef(game.stepCount);
  useEffect(() => {
    const fresh = game.steps.filter((st) => st.n > heardTo.current);
    heardTo.current = game.stepCount;
    if (!running || silent) return;
    for (const st of fresh)
      if (st.heard)
        mgSfx('station.bearStep', {
          volume: st.heard.volume,
          pan: st.heard.pan,
          rate: st.heard.rate,
        });
    // Only when a new step comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.stepCount]);
  const last = game.events.at(-1);
  useEffect(() => {
    if (!running || !last) return;
    if (last.kind === 'seen') mgSfx('bear.roar', { volume: 0.7 });
    if (last.kind === 'key') mgSfx('infoboard.clink');
    if (last.kind === 'open') mgSfx('traildle.key');
    if (last.kind === 'pickup') mgSfx('cleanup.pick', { volume: 0.8 });
    // A door creaks as the hiker goes through, and again as the wanderer comes in.
    if (last.kind === 'through' || last.kind === 'follow')
      mgSfx('bridge.creak', { volume: last.kind === 'follow' ? 0.8 : 0.5 });
    if (last.kind === 'sniff') mgSfx('minefield.sniff');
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
        // On a phone SEARCH is E, and OPEN at a door too.
        setGame((s) => (sticks ? creepyPress(s) : pressE(s)));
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
  const hiding =
    game.hidden !== null ? game.plan.furniture.find((f) => f.id === game.hidden) : undefined;
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || e.pointerType !== 'mouse') return;
    // The headlamp aims from the hiker toward the pointer.
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => {
      const c = toCellAt(p, areaMiddle(areaOf(s, s.pos)));
      return look(s, Math.atan2(c.y - s.pos.y, c.x - s.pos.x));
    });
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toCellAt(toScene(sceneRef.current, e.clientX, e.clientY), camera);
    const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    // A double-click runs.
    // real time: two clicks close together run (input).
    const t = performance.now();
    const twice =
      t - lastTap.current.at < G.stationDoubleMs &&
      Math.abs(cell.x - lastTap.current.x) + Math.abs(cell.y - lastTap.current.y) <=
        G.stationDoubleCells;
    lastTap.current = { at: t, ...cell };
    setGame((s) => walkTo(s, cell, twice || shift.current));
  };
  // The pop-up's demo on a phone: the WALK knob leans the way the bot walks.
  const shownPos = useRef(game.pos);
  useEffect(() => {
    if (!demo || !phone.on) return;
    const dx = game.pos.x - shownPos.current.x;
    const dy = game.pos.y - shownPos.current.y;
    shownPos.current = game.pos;
    const len = Math.hypot(dx, dy);
    phone.mirror('walk', len > 1e-4 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 });
  }, [demo, phone, game.pos]);
  useDemoBot(demo && running, game, creepyBot, (a) => {
    // TAP's demo (64-touch-reworks.md, section 13): a tap ring where the bot walks to or clicks.
    if (tapPick) {
      const at = demoTapAt(a, game.plan.furniture, game.pos, cameraShift(camera));
      if (at) phone.mark({ kind: 'tap', ...at });
    }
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
  const ways = game.doors.filter((d) => d.area === area);
  const needed = game.keysNeeded;
  // Going through a door: dark at the middle of the fade, when the hiker moves over.
  const fade =
    game.stage === 'door'
      ? Math.max(0, 1 - Math.abs(game.stageTime - CS.fadeSec / 2) / (CS.fadeSec / 2))
      : 0;
  // TAP: where the walk is headed (the piece blinks, a floor cell gets a ring).
  const headed = tapPick && !demo && game.stage === 'search' ? walkTarget(game) : null;
  const headedPiece =
    headed && 'piece' in headed
      ? game.plan.furniture.find((f) => f.id === headed.piece)
      : undefined;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="ABANDONED STATION"
      tier={tier}
      meter={{
        label: `KEYS ${Math.min(game.keysFound, needed)}/${needed}`,
        value: game.keysFound / needed,
        ...(game.areas > 1
          ? { body: <AreaStrip count={game.areas} here={area} keys={keysByArea(game)} /> }
          : {}),
      }}
      hint={creepyHint(game, tapPick)}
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
      {...(tapPick ? touch : { onPointerDown: onDown, onPointerMove: onMove })}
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
          look="torn"
          pos={hiding ? { x: hiding.x + hiding.w / 2, y: hiding.y + 0.5 } : game.pos}
          facing={game.facing}
          hiker={who ? byId(who) : undefined}
          searched={game.searched}
          hidden={game.hidden !== null}
          darkness={allLit ? 0 : 0.96}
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
              {/* Doors and stairs to the other areas. */}
              {ways.map((d) => (
                <Way key={`w${d.x},${d.y}`} d={d} />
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
                if (!allLit && !lit(game.plan, game.pos, game.facing, b.pos)) return null;
                const half = (CS.bear.coneDeg * Math.PI) / 360;
                const r = bearFor(tier).sight * ST.cell;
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
              {/* Doors and stairs show faintly in the dark, so they can be found. */}
              {ways.map((d) => (
                <rect
                  key={`o${d.x},${d.y}`}
                  x={sx(d.x) + 0.5}
                  y={sy(d.y) + 0.5}
                  width={ST.cell - 1}
                  height={ST.cell - 1}
                  fill="none"
                  stroke={g(7)}
                  strokeWidth={0.5}
                  opacity={0.45}
                />
              ))}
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
              {/* TAP: the piece the hiker's headed for blinks; a floor target's ring fades on arrival. */}
              {headedPiece && blinkOn(game.time, reduced) && (
                <rect
                  x={sx(headedPiece.x) - 0.5}
                  y={sy(headedPiece.y) - 0.5}
                  width={headedPiece.w * ST.cell + 1}
                  height={ST.cell + 1}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.8}
                />
              )}
              {headed && 'floor' in headed && (
                <circle
                  cx={sx(headed.floor.x + 0.5)}
                  cy={sy(headed.floor.y + 0.5)}
                  r={ST.cell * 0.55}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.7}
                  opacity={ringOpacity(headed.left)}
                />
              )}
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
              {/* A "?" over each bear sniffing at a hiding spot (55, 2.3): always shown. */}
              <SniffMarks game={game} />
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
        {silent && running && (
          <StepMarks game={game} shift={cameraShift(camera)} reduced={reduced} />
        )}
        {fade > 0 && <rect width={320} height={240} fill="#000" opacity={fade} />}
      </Scene>
    </GameShell>
  );
}

/** A door (in a side wall) or stairs (in the top or bottom wall) to another area. */
function Way({ d }: { d: AreaDoor }) {
  const x = sx(d.x);
  const y = sy(d.y);
  const c = ST.cell;
  if (d.kind === 'stairs')
    return (
      <g>
        <rect x={x + 0.5} y={y + 0.5} width={c - 1} height={c - 1} fill={g(4)} />
        {[1.6, 3.2, 4.8, 6.4].map((k, i) => (
          <path
            key={k}
            d={`M${x + 1} ${y + k} h${c - 2}`}
            stroke={g(d.out.y < 0 ? 6 - i : 3 + i)}
            strokeWidth={0.7}
          />
        ))}
      </g>
    );
  // A door: its leaf, and a knob on the side away from the hinge.
  return (
    <g>
      <rect
        x={x + 1}
        y={y + 0.6}
        width={c - 2}
        height={c - 1.2}
        fill={g(4)}
        stroke={g(0)}
        strokeWidth={0.4}
      />
      <circle cx={x + c / 2 - d.out.x * 1.6} cy={y + c / 2 + 1.4} r={0.6} fill={g(8)} />
    </g>
  );
}

/**
 * The strip of areas in the meter (55, 2.1): a box for each, the one the
 * hiker's in lit, a key in each for every key found there.
 */
function AreaStrip({ count, here, keys }: { count: number; here: number; keys: number[] }) {
  const W = 94;
  const H = 8;
  const gap = 3;
  const w = (W - gap * (count - 1)) / count;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {Array.from({ length: count }, (_, a) => {
        const x = a * (w + gap);
        const lit = a === here;
        const ink = lit ? g(0) : g(9);
        return (
          <g key={a}>
            <rect
              x={x + 0.3}
              y={0.3}
              width={w - 0.6}
              height={H - 0.6}
              rx={0.8}
              fill={lit ? g(9) : g(2)}
              stroke={lit ? g(9) : g(5)}
              strokeWidth={0.6}
            />
            {Array.from({ length: keys[a] ?? 0 }, (_, k) => {
              const kx = x + 2 + k * 6;
              return (
                <g key={k} stroke={ink} strokeWidth={0.7} fill="none">
                  <circle cx={kx + 1.1} cy={H / 2} r={1} />
                  <path
                    d={`M${kx + 2.1} ${H / 2} h2.6 M${kx + 3.9} ${H / 2} v1.2 M${kx + 4.7} ${H / 2} v1`}
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
