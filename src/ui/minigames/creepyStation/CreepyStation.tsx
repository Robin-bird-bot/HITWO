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
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BALANCE } from '../../../config/balance';
import { creepyBot } from '../../../minigames/creepyStation/bot';
import {
  areaOf,
  bearFor,
  doAct,
  exitHeading,
  exitOpen,
  keysByArea,
  newCreepy,
  pickedCount,
  result,
  tick,
  type AreaDoor,
  type CreepyAct,
  type CreepyState,
} from '../../../minigames/creepyStation/logic';
import {
  cameraOut,
  confused,
  CREEPY_RULES,
  creepySeatBot,
  hearNoise,
  honeyWait,
  newCreepyTogether,
  noiseWait,
  onCameras,
  roomShown,
  searcherOf,
  seenBy,
  viewFor,
  watched,
  type CreepyTeamAct,
} from '../../../minigames/creepyStation/together';
import { speedOf } from '../../../minigames/customMods';
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { whenShared } from '../../../minigames/shared';
import { camerasSeat } from '../../../net/mg';
import { clearLine, lit } from '../../../minigames/station/sight';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { SEE_THROUGH, useOnlinePlay, useSeats } from '../onlinePlay';
import { toScene } from '../sceneCoords';
import { mgSfx, useMgLoop } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import { cameraShift, sx, sy, toCellAt } from '../station/coords';
import { demoTapAt } from '../station/demoTaps';
import { StationScene } from '../station/StationScene';
import {
  blinkOn,
  creepyButton,
  creepyHint,
  creepyLight,
  creepyPressAct,
  creepySticks,
  creepyTapAct,
  PHONE_CAMERAS,
  PHONE_CREEPY,
  PHONE_CREEPY_DARK,
  ringOpacity,
  walkTarget,
} from '../station/phoneStation';
import { usePlayerTouch } from '../phone/playTouch';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { useJumpScares } from '../../app/lookSettings';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BearMark } from './BearMark';
import { CAMERA_WORDS, cameraTarget, lureAt } from './cameraSpots';
import { CameraRoom, HoneyPot } from './CameraRoom';
import { Jumpscare } from './Jumpscare';
import { scareLength } from './scareTimeline';
import { SniffMarks } from './SniffMarks';
import { StepMarks } from './StepMarks';
import { useStepsSilent } from './stepSense';
import { useFed } from '../fed';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const G = BALANCE.phone.gesture;
/** The middle of an area (cells): the camera that shows it whole. */
const areaMiddle = (area: number) => ({ x: area * ST.cols + ST.cols / 2, y: ST.rows / 2 });

const ONLINE = BALANCE.online.minigames.creepyStation;
const TOGETHER = whenShared(CREEPY_RULES);
/** Online, a catch holds a place as long as the longest jumpscare: the same on every device. */
const CAUGHT_SEC = Math.max(CS.caughtSec, scareLength({ on: true, reduced: false }));
/** How long YOU'RE ON THE CAMERAS shows (s). */
const ROLE_SEC = 2.5;
/** A stick as it's sent to the others. */
const rounded = (v: number) => Math.round(v * 100) / 100;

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
  const seats = useSeats();
  const roles = useOnlinePlay()?.roles;
  const [start] = useState(() => {
    const options = {
      tier,
      pool: resourcePool(settings),
      ...(typeof settings.rooms === 'number' ? { rooms: settings.rooms } : {}),
    };
    const ids = hikers.map((h) => h.id);
    return {
      one: newCreepy(
        {
          ...options,
          ...(scare ? { caughtSec: Math.max(CS.caughtSec, scareLength(scare)) } : {}),
        },
        ids,
        seed,
      ),
      // Online: everyone goes in at once, or one of them is on the cameras (96, section 3.1).
      all:
        seats && !still
          ? newCreepyTogether(
              { ...options, caughtSec: CAUGHT_SEC },
              ids,
              seats,
              seed,
              roles ? camerasSeat(roles) : null,
            )
          : null,
    };
  });
  const [one, setGame] = useFed('one', start.one);
  const [all, setAll] = useFed('all', start.all);
  const shared = useShared(all, setAll, TOGETHER, speedOf(settings));
  const { me } = shared;
  const own = all ? searcherOf(all, me) : undefined;
  // The station as this player's hiker's; with nobody in there, as a searcher's.
  const game = useMemo(() => (all ? viewFor(all, seenBy(all, me)) : one), [all, me, one]);
  /** Seeing it through the cameras: on them, or with nobody left in there, looking on. */
  const cam = !!all && !own;
  const onCam = !!all && onCameras(all, me);
  /** Searching with only a small light: someone's on the cameras. */
  const small = !!all && watched(all);
  /** Does what this says about the game as it is. */
  const doIt = (what: (s: CreepyState) => CreepyAct | null) => {
    if (all) {
      const a = own ? what(game) : null;
      if (a) shared.act(a);
      return;
    }
    setGame((s) => {
      const a = what(s);
      return a ? doAct(s, a) : s;
    });
  };
  const sayWay = useHeldAct<CreepyTeamAct>(shared);
  const sayLook = useHeldAct<CreepyTeamAct>(shared);
  // YOU'RE ON THE CAMERAS, for a moment, whenever this player comes to them.
  const [role, setRole] = useFed('role', { cam, at: 0 });
  if (role.cam !== cam) setRole({ cam, at: game.time });
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());
  const shift = useRef(false);
  const lastTap = useRef({ at: 0, x: -1, y: -1 });
  const running = !still && !game.over;
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode (60, section 8.2): the WALK and LOOK sticks, read every step, and SEARCH.
  const phone = usePhoneInput(cam ? PHONE_CAMERAS : small ? PHONE_CREEPY_DARK : PHONE_CREEPY, {
    active: who ? byId(who) : undefined,
  });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const sticks = phone.on && !demo;
  // MOVE: TAP (64, section 5): taps on the game, and the LIGHT stick.
  const tapPick = phone.on && phone.choice === 'tap';
  useFixedLoop(
    running && !all,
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
  // Online the sticks are asked as the game goes on, and said as they change.
  useEffect(() => {
    if (!all || !running || !own || !sticks) return;
    const w = phone.stick('walk');
    if (!tapPick && (w.x || w.y || own.move.x || own.move.y))
      sayWay({ steer: { x: rounded(w.x), y: rounded(w.y) }, run: w.full });
    if (small) return;
    const l = phone.stick('look');
    if (l.x || l.y) sayLook({ look: rounded(Math.atan2(l.y, l.x)) });
    else if (tapPick && own.aimed) sayLook({ look: null });
  });
  // A tap: walk to what it picks (its cell in the hiker's area); a double tap runs there.
  const cellAt = (s: typeof game, p: { x: number; y: number }) =>
    toCellAt(p, areaMiddle(areaOf(s, s.pos)));
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && tapPick,
    {
      onTap: (p) => doIt((s) => creepyTapAct(s, cellAt(s, p))),
      onDoubleTap: (p) => doIt((s) => creepyTapAct(s, cellAt(s, p), true)),
    },
    4,
    false,
    G.stationDoubleMs,
  );
  useReportOnce(game, still, onDone, result);
  // Online: the host's bot searches, or watches the cameras, for someone who's gone.
  useSeatBots(
    shared,
    all,
    game.over,
    (s, seat, mem, rng, time) => s && creepySeatBot(s, seat, mem, rng, time),
  );
  const button = creepyButton(game);
  useEffect(() => {
    phone.show('search', { lit: button.lit, label: button.word });
  }, [phone, button.lit, button.word]);

  // The cameras: the room being looked at, the honey and the sound.
  const camRoom = all && cam ? roomShown(all, me) : null;
  const honeyIn = all && onCam ? Math.ceil(honeyWait(all)) : 0;
  const soundIn = all && onCam ? Math.ceil(noiseWait(all)) : 0;
  const camDown = !!all && camRoom !== null && cameraOut(all, camRoom);
  useEffect(() => {
    if (!cam) return;
    phone.show('honey', {
      lit: honeyIn === 0,
      label: honeyIn ? CAMERA_WORDS.wait(honeyIn) : CAMERA_WORDS.honey,
    });
    phone.show('sound', {
      lit: soundIn === 0,
      label: soundIn ? CAMERA_WORDS.soundWait(soundIn) : CAMERA_WORDS.sound,
    });
    phone.show('fix', { lit: camDown, label: 'FIX' });
  }, [phone, cam, honeyIn, soundIn, camDown]);
  const lookAt = (room: number) => {
    if (!onCam || room === camRoom) return;
    mgSfx('ui.click', { volume: 0.6 });
    shared.act({ cam: room });
  };
  const honey = () => {
    if (all && onCam && honeyWait(all) <= 0) shared.act('honey');
  };
  const sound = () => {
    if (all && onCam && noiseWait(all) <= 0) shared.act('sound');
  };
  const fix = (on: boolean) => {
    if (onCam) shared.act({ fix: on });
  };
  const onCamDown = (e: ReactPointerEvent) => {
    if (!running || !all || !onCam || camRoom === null) return;
    const shift = cameraShift(areaMiddle(area));
    const at = toScene(sceneRef.current, e.clientX, e.clientY);
    const p = { x: at.x - shift.x, y: at.y - shift.y };
    const lure = phone.on || camDown ? null : lureAt(p, game.plan.rooms[camRoom]!);
    if (lure) {
      if (lure === 'honey') honey();
      else sound();
      return;
    }
    const room = cameraTarget(game, area, p);
    if (room === null) return;
    lookAt(room);
    fix(cameraOut(all, room));
  };
  const onCamUp = () => fix(false);

  // The area the hiker's in (or the camera's), shown whole, and its bears.
  const area = areaOf(
    game,
    camRoom === null ? game.pos : { x: game.plan.rooms[camRoom]!.x0, y: 0 },
  );
  const camera = areaMiddle(area);
  const here = game.bears.filter((b) => areaOf(game, b.pos) === area);
  // A heartbeat while a bear is close, loud while one sniffs at the hiding
  // spot; a roar when one spots you; a find.
  const close = here.some((b) => Math.hypot(b.pos.x - game.pos.x, b.pos.y - game.pos.y) < 6);
  const sniffed = game.hidden !== null && here.some((b) => b.mode === 'sniff');
  useMgLoop(
    'ghost.heartbeat',
    running && !cam && (close || sniffed) && game.stage === 'search',
    sniffed ? CS.heartbeat.sniff : CS.heartbeat.near,
  );
  // The bears' steps (57, 1.1): each one heard as it lands, louder as the bear
  // comes closer, from its side; paw marks instead while the sound is off.
  const silent = useStepsSilent();
  const heardTo = useRef(game.stepCount);
  useEffect(() => {
    const fresh = game.steps.filter((st) => st.n > heardTo.current);
    heardTo.current = game.stepCount;
    if (!running || silent || cam) return;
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
    if (last.kind === 'caught' && (!scare || (all && own?.stage !== 'caught'))) mgSfx('dodge.hurt');
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  // Online: a camera goes out, or comes back; the honey's put out.
  const outCount = all ? all.cams.out.length : 0;
  const wasOut = useRef(0);
  useEffect(() => {
    if (running && cam && outCount !== wasOut.current)
      mgSfx(outCount > wasOut.current ? 'station.radioOff' : 'station.radioOn', { volume: 0.7 });
    wasOut.current = outCount;
  }, [outCount, running, cam]);
  const honeyOut = !!all?.honey;
  useEffect(() => {
    if (honeyOut && running) mgSfx('berryPatch.honeyDrop');
    // Only as it's put out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [honeyOut]);

  // The noise: beside the one who made it, and faint from its side in the station.
  const noiseAt = all?.noise?.at ?? -1;
  useEffect(() => {
    if (!running || !all || noiseAt < 0) return;
    if (onCam) mgSfx('station.rattle', { volume: 0.5 });
    const at = own && own.wait <= 0 ? hearNoise(all, own.pos) : null;
    if (at) mgSfx('station.rattle', { volume: at.volume, pan: at.pan });
    // Only as it's made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noiseAt]);

  const heldWay = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      x += KEYS[k]![0];
      y += KEYS[k]![1];
    }
    return { steer: { x, y }, run: shift.current };
  };
  const update = () => {
    const way = heldWay();
    if (!all) doIt(() => way);
    else if (own) sayWay(way, true);
  };
  // Online nothing counts before this player's hiker starts: a key held since then does now.
  const live = !!own && game.time > 0 && own.wait <= 0;
  const early = useRef(() => {});
  useEffect(() => {
    early.current = () => {
      const way = heldWay();
      if (running && (way.steer.x || way.steer.y)) shared.act(way);
    };
  });
  useEffect(() => {
    if (live) early.current();
  }, [live]);
  useKeys(
    running,
    (k) => {
      if (cam) {
        if (k === 'h') honey();
        else if (k === 's') sound();
        else if (k === 'e' || k === ' ') fix(true);
        else return false;
        return true;
      }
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
        doIt((s) => (sticks ? creepyPressAct(s) : 'press'));
        return true;
      }
      return false;
    },
    (k) => {
      if (cam && (k === 'e' || k === ' ')) fix(false);
      if (k === 'Shift') shift.current = false;
      else if (KEYS[k]) held.current.delete(k);
      else return;
      update();
    },
  );
  const hiding =
    game.hidden !== null ? game.plan.furniture.find((f) => f.id === game.hidden) : undefined;
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || small || e.pointerType !== 'mouse') return;
    // The headlamp aims from the hiker toward the pointer.
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const angle = (s: CreepyState) => {
      const c = toCellAt(p, areaMiddle(areaOf(s, s.pos)));
      return Math.atan2(c.y - s.pos.y, c.x - s.pos.x);
    };
    if (all) sayLook({ look: rounded(angle(game)) });
    else doIt((s) => ({ look: angle(s) }));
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
    doIt(() => ({ walk: cell, run: twice || shift.current }));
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
    doIt(() => a);
  });

  const name = who ? byId(who).name.toUpperCase() : '';
  const walking = game.path.length > 0 || game.move.x !== 0 || game.move.y !== 0;
  const recent = (kind: string) =>
    game.events.filter((e) => e.kind === kind && game.time - e.at < 1.4);
  const open = exitOpen(game);
  const justOpened = recent('open').length > 0;
  // Online: whoever else is searching this area, and the honey if it's there.
  const others = all ? all.searchers.filter((h) => h !== own && areaOf(game, h.pos) === area) : [];
  const pot = all?.honey && areaOf(game, all.honey.cell) === area ? all.honey : null;
  /** Whether the hiker's light falls there. */
  const inLight = (at: { x: number; y: number }) =>
    small
      ? Math.hypot(at.x - game.pos.x, at.y - game.pos.y) <= ONLINE.light &&
        clearLine(game.plan, game.pos, at)
      : lit(game.plan, game.pos, game.facing, at);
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
          ? {
              body: (
                <AreaStrip
                  count={game.areas}
                  here={area}
                  keys={keysByArea(game)}
                  {...(cam && all
                    ? { searching: all.searchers.map((h) => areaOf(game, h.pos)) }
                    : {})}
                />
              ),
            }
          : {}),
      }}
      hint={
        !cam
          ? creepyHint(game, tapPick)
          : !onCam
            ? CAMERA_WORDS.watching
            : phone.on
              ? CAMERA_WORDS.phone
              : CAMERA_WORDS.hint
      }
      banner={
        cam && !game.over
          ? onCam && game.time - role.at < ROLE_SEC
            ? CAMERA_WORDS.banner
            : justOpened
              ? 'THE BACK DOOR IS OPEN!'
              : null
          : game.stage === 'caught'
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
      word={(id) =>
        game.caught.includes(id) && !game.over
          ? 'CAUGHT'
          : all && !game.over
            ? all.searchers.some((h) => h.id === id)
              ? 'NOW'
              : onCameras(all, all.seats[id]!)
                ? CAMERA_WORDS.on
                : 'WAITING'
            : turnWord(game.turns, id)
      }
      extra={(id) =>
        pickedCount(game, id) > 0 ? (
          <span style={{ color: g(9) }}>+{pickedCount(game, id)}</span>
        ) : null
      }
      active={game.over ? undefined : who}
      {...(tapPick ? touch : { onPointerDown: onDown, onPointerMove: onMove })}
      {...(cam
        ? {
            onPointerDown: onCamDown,
            onPointerMove: undefined,
            onPointerUp: onCamUp,
            onPointerCancel: onCamUp,
          }
        : {})}
      overlay={
        scare && !cam && game.stage === 'caught' ? (
          <Jumpscare key={game.events.findLast((e) => e.kind === 'caught')?.at} options={scare} />
        ) : undefined
      }
    >
      <Scene>
        <rect width={320} height={240} fill="#0b1209" />
        {all && cam ? (
          <CameraRoom
            team={all}
            me={me}
            area={area}
            hikers={hikers}
            reduced={reduced}
            phone={phone.on}
          />
        ) : (
          <StationScene
            plan={game.plan}
            look="torn"
            pos={hiding ? { x: hiding.x + hiding.w / 2, y: hiding.y + 0.5 } : game.pos}
            facing={game.facing}
            hiker={who ? byId(who) : undefined}
            searched={game.searched}
            hidden={game.hidden !== null}
            darkness={allLit ? 0 : 0.96}
            {...(small ? { ring: ONLINE.light } : {})}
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
                {game.bears.map((b, k) =>
                  allLit || inLight(b.pos) ? (
                    <BearMark key={k} bear={b} sight={bearFor(tier).sight} />
                  ) : null,
                )}
              </>
            }
            over={
              <>
                {/* Online: the others searching, and the honey, wherever they are. */}
                {pot && <HoneyPot cell={pot.cell} />}
                {others.map((h) =>
                  h.hidden === null && h.stage === 'search' ? (
                    <g key={h.id} opacity={SEE_THROUGH}>
                      <HikerFigure
                        hiker={byId(h.id)}
                        x={sx(h.pos.x)}
                        y={sy(h.pos.y) + 4}
                        scale={0.9}
                        pose={
                          h.path.length || h.move.x || h.move.y
                            ? Math.floor(game.time * 8) % 2
                              ? 'walk1'
                              : 'walk2'
                            : 'stand'
                        }
                      />
                    </g>
                  ) : null,
                )}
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
                {/* A "?" over each bear sniffing at a hiding spot (55, 2.3), or confused by a noise: always shown. */}
                <SniffMarks game={game} {...(all ? { confused: confused(all) } : {})} />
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
        )}
        {silent && running && !cam && (
          <StepMarks game={game} shift={cameraShift(camera)} reduced={reduced} />
        )}
        {fade > 0 && !cam && <rect width={320} height={240} fill="#000" opacity={fade} />}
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
function AreaStrip({
  count,
  here,
  keys,
  searching = [],
}: {
  count: number;
  here: number;
  keys: number[];
  /** On the cameras: the areas someone's searching, each with a small hiker's head. */
  searching?: readonly number[];
}) {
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
            {searching.includes(a) && (
              <circle cx={x + w - 4} cy={H / 2} r={1.8} fill={ink} stroke="none" />
            )}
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
