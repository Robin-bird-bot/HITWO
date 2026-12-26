/**
 * Floor Is Lava on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.7; 48, section 6.1): inside a cinder cone, ledges up to the rim, lava
 * rising from below, spiked ledges and erupting rocks higher up.
 * The camera follows the climber. ← → (or A, D) to run, Space, W or ↑ to
 * jump; on a phone (60-phone-controls.md, section 8), the RUN stick and JUMP
 * in the strips, or (TOUCH, the default: 64-touch-reworks.md, section 9) a
 * finger held on either half runs that way and a swipe up jumps, leaning
 * the swipe's way (phoneFloorIsLava.ts).
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a rock
 * shaft, rock ledges with their marks, the rim and the sky, Wyatt's magma
 * rising and sparks off it, and the mock-ups' chunky hiker.
 *
 * Rocks to throw (52-gallery-dodge-biome-games-and-muffin.md, section 6):
 * from Tier II, E throws a rock at the pointer (on a phone, a tap throws at
 * that spot; a double tap in TOUCH), at bats, embers and crows with their
 * health pips.
 *
 * Online (88-minigames-online.md, section 3) a hiker from each player climbs
 * at once: the camera follows this player's, and the others' are
 * see-through. Once this player's is at the rim or caught, a moment later it
 * follows someone still climbing.
 */
import { useEffect, useId, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { floorIsLavaBot, floorIsLavaSeatBot } from '../../../minigames/floorIsLava/bot';
import {
  FLOOR_IS_LAVA_RULES,
  ledgeThere,
  ledgeX,
  newFloorIsLava,
  canThrow,
  result,
  seatsClimbing,
  seatsUp,
  spikeHeight,
  throwsAt,
  tick,
  viewOf,
  type FloorIsLavaState,
  type Foe,
} from '../../../minigames/floorIsLava/logic';
import { g, RED } from '../../../minigames/greens';
import { MAGMA } from '../../../minigames/palette';
import type { MinigameHiker } from '../../../minigames/types';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useSeatBots, useShared } from '../useShared';
import { useCountingIn } from '../gameClock';
import { toScene } from '../sceneCoords';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { usePlayerTouch } from '../phone/playTouch';
import {
  FLOOR_IS_LAVA_PHONE,
  fingerDown,
  fingerMove,
  fingerUp,
  landed,
  lavaHint,
  NO_TOUCH,
  swipeJump,
  touchDir,
  touchThrows,
  type LavaTouch,
} from './phoneFloorIsLava';
import { GameShell, Scene } from '../shell/GameShell';
import { MagmaPattern } from '../shell/MagmaPattern';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { PixelLayer } from '../shell/PixelLayer';
import { chunkyByFeet, pxPath } from '../shell/pixelPlacement';
import { useReducedMotion } from '../../app/useReducedMotion';
import ui from '../gpsUi.module.css';
import {
  BAT_COLORS,
  BAT_DOWN,
  BAT_UP,
  camOf,
  CLIMBER_SCALE,
  crackMarks,
  CROW,
  CROW_COLORS,
  EMBER,
  EMBER_COLORS,
  HEAT,
  healthPips,
  jumpTrail,
  LAVA_ART,
  LAVA_ROCK,
  LAVA_ROCK_COLORS,
  LEDGE_COLORS,
  poofPixels,
  RIM,
  rockLedge,
  SHAFT,
  slideMarks,
  sparks,
  spikeTeeth,
  THROWN_ROCK,
  THROWN_ROCK_COLORS,
  thrownTrail,
  TOP,
} from './lavaArt';
import { useFed } from '../fed';

const FL = BALANCE.minigames.floorIsLava;
/** Online: how long after the rim or the lava the screen stays with this player's hiker (s). */
const AFTER_SEC = 1.3;

/**
 * A spiked ledge's spikes: pixel teeth `up` (0 to 1) of the way out, red once
 * they're out (they bounce whoever touches them). In, the holes show as
 * notches so the ledge reads as spiked.
 */
function Spikes({ x, y, w, up }: { x: number; y: number; w: number; up: number }) {
  const { teeth, holes } = spikeTeeth(x, y, w, up, FL.spike.h);
  return (
    <g shapeRendering="crispEdges">
      {holes.length > 0 && <path d={pxPath(holes)} fill={g(2)} />}
      {teeth.length > 0 && <path d={pxPath(teeth)} fill={up >= 1 ? RED : g(2)} />}
    </g>
  );
}

/** A ledge in the mock-ups' rock, with its mark: cracks (crumbling), arrows (sliding) or spikes. */
function RockLedge({
  x,
  y,
  w,
  crumbles,
  moves,
  spikes,
}: {
  x: number;
  y: number;
  w: number;
  crumbles: boolean;
  moves: boolean;
  spikes: number | null;
}) {
  return (
    <g shapeRendering="crispEdges">
      {rockLedge(x, y, w, FL.ledge.h).map((rects, k) => (
        <path key={k} d={pxPath(rects)} fill={LEDGE_COLORS[k]} />
      ))}
      {crumbles && <path d={pxPath(crackMarks(x, y, w))} fill={g(1)} />}
      {moves && <path d={pxPath(slideMarks(x, y, w))} fill={g(8)} />}
      {spikes !== null && <Spikes x={x} y={y} w={w} up={spikes} />}
    </g>
  );
}

/** A bat (flapping), an ember or a crow, with its health pips over it; it flashes when hit. */
function FoeSprite({
  foe,
  y,
  most,
  game,
  still,
}: {
  foe: Foe;
  y: number;
  most: number;
  game: FloorIsLavaState;
  still: boolean;
}) {
  const art =
    foe.kind === 'ember'
      ? EMBER
      : foe.kind === 'crow'
        ? CROW
        : !still && Math.floor(game.time * 8) % 2
          ? BAT_DOWN
          : BAT_UP;
  const colors =
    foe.kind === 'ember' ? EMBER_COLORS : foe.kind === 'crow' ? CROW_COLORS : BAT_COLORS;
  const w = art[0]!.length;
  const h = art.length;
  const x = Math.round(foe.x);
  const top = Math.round(y) - Math.floor(h / 2);
  const hit = game.turnTime - foe.hitAt < FL.foes.poofSec / 2;
  const pips = healthPips(x, top - 2, foe.health, most);
  return (
    <g>
      <PixelSprite
        art={art}
        colors={colors}
        x={x - Math.floor(w / 2)}
        y={top}
        {...(hit ? { opacity: 0.5 } : {})}
      />
      <g shapeRendering="crispEdges">
        <path d={pxPath(pips.full)} fill={RED} />
        {pips.empty.length > 0 && <path d={pxPath(pips.empty)} fill={g(2)} />}
      </g>
    </g>
  );
}

/** A climber with their feet at `y` on the scene: an arm up in the air, and at the rim. */
function ClimberSprite({
  climber: c,
  hiker,
  y,
}: {
  climber: FloorIsLavaState;
  hiker: MinigameHiker;
  y: number;
}) {
  const flip = c.knock ? c.knock.vx > 0 : c.vx < -5;
  const at = chunkyByFeet(c.x, y, CLIMBER_SCALE, flip);
  const armUp = c.stage === 'rim' || (c.on < 0 && c.stage === 'climb');
  return (
    <PixelHiker hiker={hiker} x={at.x} y={at.y} scale={CLIMBER_SCALE} armUp={armUp} flip={flip} />
  );
}

/** Online: whose climb a player's screen shows: their own, then someone's still climbing, or whoever finished last. */
function shownFor(s: FloorIsLavaState, me: number): number {
  const { climbers } = s;
  if (!climbers) return me;
  const mine = climbers[me];
  if (mine && seatsUp(s).includes(me) && (mine.stage === 'climb' || mine.stageTime < AFTER_SEC))
    return me;
  const seats = Object.keys(climbers).map(Number);
  const done = seats
    .filter((seat) => climbers[seat]!.stage !== 'climb')
    .sort((a, b) => climbers[a]!.stageTime - climbers[b]!.stageTime);
  return seatsClimbing(s)[0] ?? done[0] ?? seats[0] ?? me;
}

/** Whether a tap landed on the scene, not on the boxes over it (name, meter, tier, turns, hint). */
function onScenePicture(target: EventTarget): boolean {
  return target instanceof Element && target.closest(`.${ui.box}, .${ui.muted}`) === null;
}

export function FloorIsLava({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [all, setGame] = useFed('all', () =>
    newFloorIsLava(
      {
        tier,
        ...(typeof settings.height === 'number' ? { height: settings.height } : {}),
        ...(seats ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, FLOOR_IS_LAVA_RULES, speedOf(settings));
  // Online: whether this player has a hiker in this climb, and whose climb the screen shows.
  const inIt = !all.climbers || seatsUp(all).includes(shared.me);
  const shownSeat = shownFor(all, shared.me);
  const game = useMemo(() => viewOf(all, shownSeat), [all, shownSeat]);
  const own = shownSeat === shared.me ? game : viewOf(all, shared.me);
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef({ left: false, right: false });
  // The pointer on the scene (scene units), for aiming throws; null until it's been over it.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const running = !still && !all.over && inIt;
  const demo = useDemoMode();
  useFixedLoop(!still && !all.over && !shared.on, setGame, tick);
  useReportOnce(all, still, onDone, result);
  useSeatBots(shared, all, all.over, floorIsLavaSeatBot);
  const who = current(own.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode: the RUN stick and JUMP hold this game's keys; a tap throws. Or TOUCH.
  const phone = usePhoneInput(FLOOR_IS_LAVA_PHONE, who ? { active: byId(who) } : {});
  const counting = useCountingIn();
  const touchPick = phone.on && phone.choice === 'touch';

  const asked = useRef(0);
  const run = (dir: number) => {
    // Online only a change is sent (a new turn lets go of a way still held).
    if (shared.on && dir === asked.current && dir === own.dir) return;
    asked.current = dir;
    shared.act({ dir });
  };
  const update = () => run((held.current.right ? 1 : 0) - (held.current.left ? 1 : 0));
  const hop = () => {
    if (own.stage !== 'climb') return;
    if (own.on >= 0) mgSfx('crossing.hop', { volume: 0.6 });
    shared.act('jump');
  };
  // A throw toward a spot on the scene (or up and ahead, before the pointer's been over it).
  const fling = (at: { x: number; y: number } | null) => {
    if (!canThrow(own)) return;
    mgSfx('dodge.throw', { volume: 0.6 });
    shared.act({ throw: at && { x: at.x, y: at.y + camOf(own) - TOP } });
  };
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = true;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = true;
      else if (k === ' ' || k === 'w' || k === 'ArrowUp') {
        hop();
        return true;
      } else if (k === 'e') {
        if (!throwsAt(tier)) return false;
        fling(pointer.current);
        return true;
      } else return false;
      update();
      return true;
    },
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = false;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = false;
      else return;
      update();
    },
  );
  // TOUCH (64-touch-reworks.md, section 9): the fingers on either half (the strips too,
  // `screen`) and a jump's lean decide the way; while any finger is down or a lean
  // lasts, the hiker runs by them (a new turn too), and once they're gone it stops.
  const lava = useRef<LavaTouch>(NO_TOUCH);
  const touchOwned = useRef(false);
  const applyTouch = () => {
    const t = lava.current;
    const owns = t.fingers.length > 0 || t.lean !== null;
    const dir = touchDir(t);
    if (owns || touchOwned.current) run(dir);
    touchOwned.current = owns;
    phone.show('padLeft', { lit: dir < 0 });
    phone.show('padRight', { lit: dir > 0 });
  };
  // A double tap throws, as a tap does in STICK: on the picture, not the boxes over it.
  const downOnPicture = useRef(false);
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && touchPick,
    {
      onDown(at, finger) {
        lava.current = fingerDown(lava.current, finger, at.x);
        applyTouch();
      },
      onDrag(_by, at, _far, finger) {
        const next = fingerMove(lava.current, finger, at.x);
        if (next === lava.current) return;
        lava.current = next;
        applyTouch();
      },
      onUp(_at, finger) {
        lava.current = fingerUp(lava.current, finger);
        applyTouch();
      },
      onSwipe(way) {
        const r = swipeJump(lava.current, way);
        lava.current = r.touch;
        if (r.jump) hop();
        applyTouch();
      },
      onDoubleTap(at) {
        // Taps on the strips don't throw (64, section 4).
        if (!touchThrows(tier, at) || !downOnPicture.current) return;
        pointer.current = at;
        fling(at);
      },
    },
    8,
    touchPick,
  );
  // After each frame: a jump's lean ends once the hiker lands. (The demo lights its pads itself.)
  useEffect(() => {
    if (!touchPick || demo) return;
    lava.current = landed(lava.current, own);
    applyTouch();
  });
  // The fingers stop counting when the game stops taking them (the count-in, the end).
  const touchLive = running && touchPick && !counting && !demo;
  useEffect(() => {
    if (touchLive) return;
    lava.current = NO_TOUCH;
    touchOwned.current = false;
  }, [touchLive]);

  // A bounce off spikes, or a rock's hit.
  const knockAt = own.knock?.at;
  const knockBy = own.knock?.by;
  useEffect(() => {
    if (still || knockAt === undefined) return;
    const sound =
      knockBy === 'rock' ? 'rocks.impact' : knockBy === 'foe' ? 'dodge.hurt' : 'whackoon.bonk';
    mgSfx(sound, { volume: 0.7 });
  }, [still, knockAt, knockBy]);
  // A rock hitting a foe, and a foe poofing away.
  const hits = game.hits;
  const lastPoof = game.poofs.at(-1)?.at;
  useEffect(() => {
    if (!still && hits > 0) mgSfx('whackoon.bonk', { volume: 0.5 });
  }, [still, hits]);
  useEffect(() => {
    if (!still && lastPoof !== undefined) mgSfx('mg.pop', { volume: 0.7 });
  }, [still, lastPoof]);
  /** A world y on the scene now (the demo's marks). */
  const camY = (y: number) => y - camOf(game) + TOP;
  useDemoBot(
    demo && running,
    game,
    (s, mem, rng) => floorIsLavaBot(s, mem, rng),
    (a) => {
      if (a === 'jump') {
        // TOUCH's demo: a swipe arrow from the hiker, leaning the way they run (64, section 13).
        if (touchPick) {
          const way = game.dir < 0 ? 'up-left' : game.dir > 0 ? 'up-right' : 'up';
          phone.mark({ kind: 'swipe', way, x: game.x, y: camY(game.y) - 8 });
        }
        shared.act('jump');
      } else if ('throw' in a) {
        // A tap ring where it throws (a tap in STICK, a double tap in TOUCH).
        if (a.throw) phone.mark({ kind: 'tap', x: a.throw.x, y: camY(a.throw.y) });
        shared.act(a);
        mgSfx('dodge.throw', { volume: 0.6 });
      } else {
        // On a phone the demo moves the RUN stick's knob as the bot runs, or lights TOUCH's pad.
        phone.mirror('run', { x: a.dir, y: 0 });
        phone.mirror('padLeft', a.dir < 0);
        phone.mirror('padRight', a.dir > 0);
        shared.act(a);
      }
    },
  );

  // Wyatt's magma (50, section 9): drifts a pixel at a time, still with Reduced Motion.
  const ids = useId().replace(/:/g, '');
  const magmaId = `lava-magma-${ids}`;
  const shaftClip = `lava-shaft-${ids}`;
  const reduced = useReducedMotion();
  const magmaShift = reduced || still ? 0 : Math.floor(game.time * 2);

  // The camera moves a whole unit at a time, so the pixel art stays crisp.
  const cam = camOf(game);
  const sy = (y: number) => y - cam + TOP;
  const name = who ? byId(who).name.toUpperCase() : '';
  const shownId = current(game.turns);
  const climbed = 1 - Math.max(0, game.y) / game.height;
  const word = game.stage === 'rim' ? 'MADE THE RIM!' : game.stage === 'caught' ? 'TOO HOT!' : '';
  // The lava's wavy top, as points across the shaft.
  const surfaceAt = (dy: number) =>
    Array.from(
      { length: 17 },
      (_, k) => `L${k * 20} ${sy(game.lava) + dy + Math.sin(game.time * 4 + k) * 2}`,
    ).join(' ');
  const surface = surfaceAt(0);
  const rimY = sy(0);
  const lavaY = Math.round(sy(game.lava));
  // The shaft's tiles on screen: world y k × SHAFT.h, from the one over the top edge down.
  const firstTile = Math.floor((cam - TOP) / SHAFT.h);
  const climbing = shownId !== undefined && playing(game.turns);
  const feetY = Math.round(sy(game.y));
  const inAir = game.on < 0 && game.stage === 'climb';
  // Online: the others in this climb (one the lava caught is gone, as this player's is).
  const others = seatsUp(all).flatMap((seat) => {
    const v = viewOf(all, seat);
    const gone = v.stage === 'caught' && v.stageTime >= AFTER_SEC;
    return seat === shownSeat || !playing(v.turns) || gone ? [] : [{ seat, v }];
  });
  const turnsOf = (id: string) =>
    Object.values(all.climbers ?? {}).find((c) => c.turns.order.includes(id))?.turns ?? all.turns;
  const trail = climbing && inAir && !reduced ? jumpTrail(game.x, feetY - 8, game.vx, game.vy) : [];
  const spark = sparks(still ? 0 : game.time, lavaY, FL.left, FL.width);
  // The demo lights JUMP while the bot is in the air.
  const botJumping = demo && inAir;
  useEffect(() => {
    phone.mirror('jump', botJumping);
  }, [phone, botJumping]);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="FLOOR IS LAVA"
      tier={tier}
      meter={{ label: 'TO THE RIM', value: climbed, live: true }}
      hint={
        phone.on
          ? lavaHint(phone.choice, throwsAt(tier))
          : throwsAt(tier)
            ? '← → OR A D RUN · SPACE JUMPS · E THROWS A ROCK AT THE POINTER'
            : '← → TO RUN, SPACE TO JUMP. REACH THE RIM BEFORE THE LAVA CATCHES YOU.'
      }
      banner={!all.over && who && !playing(own.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => {
        const how = all.climbers && all.outcomes[id];
        return how ? (how === 'rim' ? 'PASSED' : 'FAILED') : turnWord(turnsOf(id), id);
      }}
      active={all.over ? undefined : who}
      onPointerMove={(e) => {
        if (touchPick) touch.onPointerMove?.(e as ReactPointerEvent<HTMLElement>);
        else pointer.current = toScene(sceneRef.current, e.clientX, e.clientY);
      }}
      onPointerDown={(e) => {
        // TOUCH: the kit's gestures (64, section 9).
        if (touchPick) {
          downOnPicture.current = onScenePicture(e.target);
          touch.onPointerDown?.(e as ReactPointerEvent<HTMLElement>);
          return;
        }
        // On a phone (or a touch screen), a tap on the scene throws at that spot at
        // once (60, section 8.7), not a tap on the boxes over it.
        if (!running || demo || counting || !throwsAt(tier)) return;
        if (e.pointerType === 'mouse' && !phone.on) return;
        if (!onScenePicture(e.target)) return;
        const at = toScene(sceneRef.current, e.clientX, e.clientY);
        pointer.current = at;
        fling(at);
      }}
      onPointerUp={touchPick ? touch.onPointerUp : undefined}
      onPointerCancel={touchPick ? touch.onPointerCancel : undefined}
    >
      <Scene>
        <defs>
          <MagmaPattern id={magmaId} shift={magmaShift} />
          <clipPath id={shaftClip}>
            <rect x={FL.left} y={0} width={FL.width} height={240} />
          </clipPath>
        </defs>
        {/* The rock shaft (back wall and side walls), repeating as the camera climbs. */}
        {[0, 1, 2].map((k) => (
          <PixelLayer
            key={firstTile + k}
            href={LAVA_ART.shaft}
            y={sy((firstTile + k) * SHAFT.h)}
            width={SHAFT.w}
            height={SHAFT.h}
          />
        ))}
        {/* The sky over the rim, its grass and the flag. */}
        {rimY > -2 && (
          <PixelLayer
            href={LAVA_ART.rim}
            x={RIM.x}
            y={rimY - RIM.line}
            width={RIM.w}
            height={RIM.h}
          />
        )}
        {/* The heat on the wall over the lava. */}
        <PixelLayer
          href={LAVA_ART.heat}
          x={HEAT.x}
          y={lavaY - HEAT.up}
          width={HEAT.w}
          height={HEAT.h}
        />
        {/* The ledges. */}
        {game.ledges.map((l, k) => {
          if (!ledgeThere(game, k)) return null;
          const x = Math.round(ledgeX(l, game.turnTime));
          const w = Math.round(ledgeX(l, game.turnTime) + l.w) - x;
          const y = Math.round(sy(l.y));
          if (y < -8 || y > 240) return null;
          // The rim is the sky's edge, with its name under the flag.
          if (k === game.ledges.length - 1) {
            return (
              <text
                key={k}
                x={160}
                y={y - 2}
                fontSize={6}
                textAnchor="middle"
                fill={g(1)}
                fontFamily="var(--font-pixel)"
              >
                THE RIM
              </text>
            );
          }
          const shaking =
            game.crumbling[k] !== undefined ? Math.round(Math.sin(game.turnTime * 80)) : 0;
          // A ledge that came back fades in (50, section 4).
          const since = game.back[k] === undefined ? Infinity : game.turnTime - game.back[k]!;
          const fade = Math.min(1, since / FL.crumbleFadeSec);
          return (
            <g
              key={k}
              transform={shaking ? `translate(${shaking} 0)` : undefined}
              opacity={fade < 1 ? fade : undefined}
            >
              <RockLedge
                x={x}
                y={y}
                w={w}
                crumbles={l.crumbles}
                moves={l.moves}
                spikes={l.spikes ? spikeHeight(l, game.turnTime) : null}
              />
            </g>
          );
        })}
        {others.map(({ seat, v }) => (
          <g key={seat} opacity={SEE_THROUGH}>
            <ClimberSprite climber={v} hiker={byId(current(v.turns)!)} y={Math.round(sy(v.y))} />
          </g>
        ))}
        {/* The climber, with a trail when they jump. */}
        {trail.length > 0 && <path d={pxPath(trail)} fill={g(9)} shapeRendering="crispEdges" />}
        {climbing && <ClimberSprite climber={game} hiker={byId(shownId)} y={feetY} />}
        {/* Erupting rocks: dark, with hot cracks. */}
        {game.rocks.map((r, k) => (
          <PixelSprite
            key={k}
            art={LAVA_ROCK}
            colors={LAVA_ROCK_COLORS}
            x={Math.round(r.x) - 4}
            y={Math.round(sy(r.y)) - 4}
          />
        ))}
        {/* Bats, embers and crows, with their health pips; poofs where they went. */}
        {game.foes.map((f, k) => {
          const y = sy(f.y);
          if (y < -12 || y > 252) return null;
          return (
            <FoeSprite
              key={k}
              foe={f}
              y={y}
              most={FL.foes.tiers[game.tier].health}
              game={game}
              still={still || reduced}
            />
          );
        })}
        {game.poofs.length > 0 && (
          <path
            d={pxPath(
              game.poofs.flatMap((p) =>
                poofPixels(p.x, sy(p.y), (game.turnTime - p.at) / FL.foes.poofSec),
              ),
            )}
            fill={g(9)}
            shapeRendering="crispEdges"
          />
        )}
        {/* Thrown rocks, with a dotted trail. */}
        {!reduced && game.thrown.length > 0 && (
          <path
            d={pxPath(game.thrown.flatMap((r) => thrownTrail(r, sy)))}
            fill={g(9)}
            shapeRendering="crispEdges"
          />
        )}
        {game.thrown.map((r, k) => (
          <PixelSprite
            key={k}
            art={THROWN_ROCK}
            colors={THROWN_ROCK_COLORS}
            x={Math.round(r.x) - 2}
            y={Math.round(sy(r.y)) - 2}
          />
        ))}
        {/* The lava and its bursts, between the shaft's walls. */}
        <g clipPath={`url(#${shaftClip})`}>
          {game.bursts.map((b, k) => {
            const age = game.turnTime - b.at;
            if (age > FL.burst.sec) return null;
            const up = Math.sin((age / FL.burst.sec) * Math.PI) * FL.burst.up;
            return (
              <ellipse
                key={k}
                cx={b.x}
                cy={sy(game.lava - up / 2)}
                rx={5}
                ry={up / 2 + 2}
                fill={MAGMA.orange}
                stroke={MAGMA.yellow}
                strokeWidth={1}
              />
            );
          })}
          {/* The lava: the magma tile under an orange skin with a yellow edge, as in the mock-up. */}
          <path d={`M0 ${sy(game.lava)} ${surface} L320 240 L0 240z`} fill={`url(#${magmaId})`} />
          <path
            d={`M0 ${sy(game.lava)} ${surface}`}
            fill="none"
            stroke={MAGMA.orange}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <path
            d={`M0 ${sy(game.lava) - 1.5} ${surfaceAt(-1.5)}`}
            fill="none"
            stroke={MAGMA.yellow}
            strokeWidth={1}
          />
        </g>
        {/* Sparks off the lava. */}
        {!reduced && (
          <g shapeRendering="crispEdges">
            <path d={pxPath(spark.orange)} fill={MAGMA.orange} />
            <path d={pxPath(spark.yellow)} fill={MAGMA.yellow} />
          </g>
        )}
        <text
          x={160}
          y={70}
          fontSize={7}
          textAnchor="middle"
          fill={game.stage === 'rim' ? g(0) : RED}
          fontFamily="var(--font-pixel)"
        >
          {word}
        </text>
      </Scene>
    </GameShell>
  );
}
