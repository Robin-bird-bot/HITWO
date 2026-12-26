/**
 * Leaf Raker on the GPS (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.2; one rake for the party, 53-dec-7-fixes-games-and-dodge-weather.md,
 * section 15; mock-up `docs/mockups/dec6-evening/leaf-raker.png`): a lawn
 * from above with leaves scattered on it and a tarp in the top-right corner.
 * Each hiker's leaves are in their color, the plain ones in the greens. The
 * first hiker in line walks with WASD or the arrows; the rake points the way
 * the mouse is from the screen's middle (a faint ring), and leaves its head
 * touches move with it. On a phone, RAKE: DRAG (64-touch-reworks.md,
 * section 8): a finger on the lawn, the rake pointing at it from the hiker
 * and the hiker following; or STICKS (60-phone-controls.md, section 8): the
 * WALK stick, and the RAKE stick or a drag on the game points the rake. Each
 * hiker's count shows in the strip; the LEAVES meter counts the party's
 * leaves that count; the clock box at the top left counts down.
 *
 * From Tier III a gust's arrows stream across the lawn; from Tier IV a
 * dotted line inside the tarp shows where leaves can blow off.
 *
 * Pass and play (72-pass-and-play.md, sections 7.3 and 7.4): the meter
 * becomes the TIME bar cut into the players' parts (no seconds); the part's
 * hikers lead the strip and the other player's wait after them, dimmed.
 * A player's hikers count together: each shows the player's leaves of their
 * goal.
 *
 * Online (88-minigames-online.md, section 2) each player rakes with their
 * own rake, held by their first hiker: the others' are see-through. Walking
 * and pointing go to everyone as they change.
 */
import { memo, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import {
  applyMove,
  leafRakerBot,
  leafRakerSeatBot,
  playFor,
} from '../../../minigames/leafRaker/bot';
import {
  aimAt,
  dragTo,
  goalOf,
  headOf,
  LEAF_RAKER_RULES,
  made,
  newLeafRaker,
  onTarpCount,
  partyCount,
  raker,
  result,
  teamCount,
  tick,
  viewOf,
  walk,
  type LeafRakerAct,
  type LeafRakerOptions,
  type LeafRakerState,
} from '../../../minigames/leafRaker/logic';
import { LEAF_ROWS, type LeafKind } from '../../../minigames/leafSearch/shapes';
import { g, RED } from '../../../minigames/greens';
import type { MinigameHiker, MinigameSettings } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { leafPaths } from '../leafSearch/art';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { usePhoneInput } from '../phone';
import { usePlayerTouch } from '../phone/playTouch';
import { hintFor } from '../phone/scheme';
import { LEAF_RAKER_PHONE, rakeFinger, rakePointer } from './phoneLeafRaker';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet } from '../shell/pixelPlacement';
import { pixelDigits, pixelDigitsWidth, rrectRows } from '../shell/pixelShapes';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { CROSS, edgeDots, lawnSpecks, MIDDLE_RING, rakePaths, tarpPaths, windArrows } from './art';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const LR = BALANCE.minigames.leafRaker;
const T = LR.tarp;

/** The words (53-game-text.md; the words at the end are Claude's; the phone's hint is 59-60-game-text.md's). */
const WORDS = {
  hint: 'WASD MOVES · THE RAKE POINTS TOWARD THE MOUSE',
  made: 'ENOUGH LEAVES!',
  short: 'TIME’S UP!',
} as const;

type Way = 'up' | 'down' | 'left' | 'right';
const KEY_WAY: Readonly<Record<string, Way>> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
};

/** The chunky hiker's sleeve ends this far above their feet (the rake's hand). */
const HAND_ABOVE_FEET = 12;
/** The clock box, under the game's name (Claude's). */
const CLOCK = { x: 5, y: 22, w: 28, h: 13 } as const;
/** How much of the clock shows while a leaf is under it. */
const CLOCK_SEE_THROUGH = 0.45;

const num = (s: MinigameSettings, id: string): number | undefined =>
  typeof s[id] === 'number' ? (s[id] as number) : undefined;
const onOff = (v: unknown): 'on' | 'off' | undefined => (v === 'on' || v === 'off' ? v : undefined);

/** The game's settings: the testing tab's overrides. */
function leafRakerOptions(settings: MinigameSettings): LeafRakerOptions {
  const goal = num(settings, 'each');
  const sec = num(settings, 'time');
  const gusts = onOff(settings.gusts);
  const edge = onOff(settings.edge);
  return {
    tier: tierOf(settings),
    ...(goal !== undefined ? { goal } : {}),
    ...(sec !== undefined ? { sec } : {}),
    ...(gusts ? { gusts } : {}),
    ...(edge ? { edge } : {}),
  };
}

/** The lawn and its specks (seeded, so it never changes in a game). */
const Lawn = memo(function Lawn({ seed }: { seed: number }) {
  const s = useMemo(() => lawnSpecks(seed), [seed]);
  return (
    <g>
      <rect width={320} height={240} fill={g(5)} />
      <path d={s.dark} fill={g(4)} />
      <path d={s.light} fill={g(6)} />
      <path d={s.tufts} fill={g(4)} />
    </g>
  );
});

/** The tarp, its stripes and rolled edge, and (Tiers IV and V) the dotted line where leaves blow off. */
const Tarp = memo(function Tarp({ edge }: { edge: boolean }) {
  const t = tarpPaths(T.x, T.y, T.w, T.h);
  return (
    <g>
      <PixelSprite art={rrectRows(T.w, T.h, 3)} colors={{ f: g(8), o: g(2) }} x={T.x} y={T.y} />
      <path d={t.stripes} fill={g(7)} />
      {edge && <path d={edgeDots(T.x, T.y, T.w, T.h, LR.edgeBand)} fill={g(6)} />}
      <PixelSprite
        art={rrectRows(t.roll.w, t.roll.h, 2)}
        colors={{ f: g(2), o: g(0) }}
        x={t.roll.x}
        y={t.roll.y}
      />
    </g>
  );
});

/**
 * A leaf by its middle (whole units), Leaf Search's art at 2 units a pixel:
 * in the greens, or a hiker's color with a dark green edge and stem.
 */
const LeafSprite = memo(function LeafSprite({
  kind,
  flip,
  shade,
  color,
  x,
  y,
}: {
  kind: LeafKind;
  flip: boolean;
  shade: number;
  color: string | undefined;
  x: number;
  y: number;
}) {
  const p = leafPaths(kind, flip);
  const rows = LEAF_ROWS[kind];
  return (
    <g transform={`translate(${x - rows[0]!.length} ${y - rows.length}) scale(2)`}>
      <path d={p.a} fill={color ? g(0) : g(shade - 3)} />
      <path d={p.b} fill={color ?? g(shade)} />
      <path d={p.c} fill={color ? g(0) : g(shade - 4)} />
    </g>
  );
});

/** The leaves of the party's hikers on the tarp now. */
const ownedOnTarp = (s: LeafRakerState) => s.order.reduce((n, id) => n + onTarpCount(s, id), 0);

/** The rake, from the hiker's hand to its head. */
function Rake({ game, hand }: { game: LeafRakerState; hand: { x: number; y: number } }) {
  const h = headOf(game);
  const p = rakePaths(hand, { x: Math.round(h.cx), y: Math.round(h.cy) }, h.nx, h.ny, LR.head.half);
  return (
    <g>
      <path d={p.handle} fill={g(2)} />
      <path d={p.head} fill={g(1)} />
      <path d={p.tines} fill={g(1)} />
    </g>
  );
}

/** A hiker with a rake, facing the way it points; the rake behind them when it points up the lawn. */
function Raker({ game, hiker }: { game: LeafRakerState; hiker: MinigameHiker }) {
  const flip = Math.cos(game.angle) < 0;
  const hx = Math.round(game.x);
  const hy = Math.round(game.y);
  const feet = chunkyByFeet(hx, hy + HAND_ABOVE_FEET, 1, flip);
  const hand = { x: hx + (flip ? -7 : 6), y: hy };
  const rakeBehind = Math.sin(game.angle) < 0;
  return (
    <g>
      {rakeBehind && <Rake game={game} hand={hand} />}
      <PixelHiker hiker={hiker} x={feet.x} y={feet.y} flip={flip} />
      {!rakeBehind && <Rake game={game} hand={hand} />}
    </g>
  );
}

/** A place as it's sent to the others. */
const round = (p: { x: number; y: number }) => ({
  x: Math.round(p.x * 10) / 10,
  y: Math.round(p.y * 10) / 10,
});

export function LeafRaker({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [game, setGame] = useFed('game', () => {
    const s = newLeafRaker(
      // Pass and play (72, section 7.3): the clock split between the players.
      {
        ...leafRakerOptions(settings),
        ...(coopOwners && !still ? { coop: coopOwners } : {}),
        ...(seats && !still ? { seats } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    );
    // The still: the raker a few seconds in.
    return still ? playFor(s, LR.stillSec, seed) : s;
  });
  const shared = useShared(game, setGame, LEAF_RAKER_RULES, speedOf(settings));
  const { on: together, me } = shared;
  // Online: the yard with this player's own rake. (One with no hikers in it only looks on.)
  const inIt = !game.rakes || !!game.rakes[me];
  const mine = viewOf(game, me);
  const sayWalk = useHeldAct<LeafRakerAct>(shared);
  const sayAim = useHeldAct<LeafRakerAct>(shared);
  const sayDrag = useHeldAct<LeafRakerAct>(shared);
  /** Online, where this device's pointer is now. */
  const [ownPointer, setOwnPointer] = useFed<{ x: number; y: number } | null>('ownPointer', null);
  const aim = (p: { x: number; y: number }) => {
    if (!together) {
      setGame((s) => aimAt(s, p.x, p.y));
      return;
    }
    setOwnPointer(p);
    sayAim({ aim: round(p) });
  };
  const drag = (p: { x: number; y: number } | null) => {
    if (together) sayDrag({ drag: p && round(p) }, p === null);
    else setGame((s) => dragTo(s, p));
  };
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  const sceneRef = useRef<HTMLDivElement>(null);
  // Each key held down now (the WALK stick's too, on a phone); a way walks while any of its keys is held.
  const held = useRef(new Set<string>());
  // The finger aiming the rake on a touch screen.
  const aiming = useRef<number | null>(null);
  const running = !still && !game.over && inIt;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  // Phone mode: the WALK stick holds the arrows; the RAKE stick points the rake (and leaves it).
  const rakerNow = game.holders ? game.holders[me] : raker(game);
  const phone = usePhoneInput(
    LEAF_RAKER_PHONE,
    rakerNow ? { active: hikers.find((h) => h.id === rakerNow) } : {},
  );
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  // RAKE: DRAG (64-touch-reworks.md, section 8): the first finger on the lawn rakes; let go, the hiker stops.
  const dragPick = phone.on && phone.choice === 'drag';
  const raking = useRef<number | null>(null);
  const touch = usePlayerTouch(sceneRef, phone, running && dragPick, {
    onDown(p, finger) {
      const r = rakeFinger(raking.current, finger, 'down');
      raking.current = r.raking;
      if (r.mine) drag(p);
    },
    onDrag(_by, p, _far, finger) {
      if (together) {
        if (finger === raking.current) drag(p);
        return;
      }
      if (finger === raking.current) setGame((s) => dragTo(s, p));
    },
    onUp(_p, finger) {
      const r = rakeFinger(raking.current, finger, 'up');
      raking.current = r.raking;
      if (r.mine) drag(null);
    },
  });
  // Gestures off (the turn's end, a game over): no finger rakes.
  const dragLive = running && dragPick;
  useEffect(() => {
    if (!dragLive) raking.current = null;
  }, [dragLive]);

  // The held keys walk the hiker, every step; the RAKE stick aims.
  const heldWay = (): [number, number] => {
    const on = new Set<Way>();
    for (const k of held.current) {
      const w = KEY_WAY[k];
      if (w) on.add(w);
    }
    const n = (w: Way) => (on.has(w) ? 1 : 0);
    return [n('right') - n('left'), n('down') - n('up')];
  };
  useFixedLoop(!still && !game.over && !together, setGame, (s, dt) => {
    if (demo) return tick(s, dt);
    const ph = phoneRef.current;
    const p = ph.on ? rakePointer(ph.stick('rake')) : null;
    const aimed = p ? aimAt(s, p.x, p.y) : s;
    return tick(walk(aimed, ...heldWay()), dt);
  });
  // Online they're sent as they change; the stick is asked as the game moves on.
  const sayWay = () => {
    if (together) sayWalk({ walk: heldWay() }, true);
  };
  useEffect(() => {
    if (!together || !running || !phone.on || dragPick) return;
    const p = rakePointer(phone.stick('rake'));
    if (p) sayAim({ aim: round(p) });
  });
  // Nothing counts before it starts for everyone: a key held or a mouse resting since then does now.
  const started = together && game.time > 0;
  const early = useRef(() => {});
  useEffect(() => {
    early.current = () => {
      if (!running) return;
      shared.act({ walk: heldWay() });
      if (ownPointer) shared.act({ aim: round(ownPointer) });
    };
  });
  useEffect(() => {
    if (started) early.current();
  }, [started]);
  useReportOnce(game, still, onDone, result);
  useClockTicks(game.timeLeft, running);

  useKeys(
    running,
    (k) => {
      if (!KEY_WAY[k]) return false;
      held.current.add(k);
      sayWay();
      return true;
    },
    (k) => {
      held.current.delete(k);
      sayWay();
    },
  );
  // Keys let go while the window was elsewhere don't stay held.
  useEffect(() => {
    const clear = () => {
      held.current.clear();
      if (together) sayWalk({ walk: [0, 0] }, true);
    };
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, [together, sayWalk]);
  useDemoBot(demo && running, game, leafRakerBot, (m) => setGame((s) => applyMove(s, m)));
  // Online, it also rakes for someone who's gone.
  useSeatBots(shared, game, game.over, leafRakerSeatBot);
  // DRAG's demo (64-touch-reworks.md, section 13): a finger mark at the rake's head.
  const demoHead = demo && dragPick && running ? headOf(game) : null;
  const headX = demoHead && Math.round(demoHead.cx);
  const headY = demoHead && Math.round(demoHead.cy);
  useEffect(() => {
    phone.finger(headX === null || headY === null ? null : { x: headX, y: headY });
  }, [headX, headY, phone]);
  useEffect(() => () => phone.finger(null), [phone]);

  // The rake catching leaves, a leaf onto the tarp, a gust, and enough leaves.
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    const caught = viewOf(b, me).catchAt;
    if (caught !== null && caught !== viewOf(a, me).catchAt)
      out.push('leafRaker.rake', ['scav.brush.forest', { volume: 0.4 }]);
    if (b.leaves !== a.leaves && b.stage === 'play' && ownedOnTarp(b) > ownedOnTarp(a))
      out.push(['mg.point', { volume: 0.3 }]);
    if (b.lastGust && b.lastGust.at !== a.lastGust?.at) out.push('trails.gust');
    if (b.stage === 'done' && a.stage !== 'done' && b.outcome === 'made') out.push('ghost.mitten');
    return out;
  });

  const at = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  const who = rakerNow;
  const byId = (id: string) => hikers.find((h) => h.id === id);
  const rakerHiker = who ? byId(who) : undefined;
  const count = partyCount(game);
  const goalAll = game.goal * game.order.length;
  const playingNow = !game.over && game.stage === 'play';
  // Pass and play: the other player's hikers wait, dimmed, after the part's (72, section 7.3).
  const run = game.coop;
  const waiting = (id: string) => !inPart(run, id);

  // Online: the others, with their own rakes.
  const others = Object.entries(game.holders ?? {}).flatMap(([seat, id]) => {
    const hiker = Number(seat) === me ? undefined : byId(id);
    return hiker ? [{ seat: Number(seat), hiker }] : [];
  });
  const pointer = together ? inIt && ownPointer : game.pointer;

  // A gust's arrows, streaming the way it blows for a moment (still with reduced motion).
  const gust = game.lastGust;
  const gustFor = gust && game.stage === 'play' ? game.stageTime - gust.at : Infinity;
  const arrows =
    gust && gustFor < LR.gust.sec ? windArrows(gust.angle, reduced ? 0 : gustFor * 120) : null;

  const left = Math.ceil(game.timeLeft);
  const clock = String(left);
  const clockOverLeaf = game.leaves.some(
    (l) =>
      l.x + LR.leafR > CLOCK.x &&
      l.x - LR.leafR < CLOCK.x + CLOCK.w &&
      l.y + LR.leafR > CLOCK.y &&
      l.y - LR.leafR < CLOCK.y + CLOCK.h,
  );
  const doneWord =
    game.stage === 'done' && game.outcome ? WORDS[game.outcome === 'made' ? 'made' : 'short'] : '';

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="LEAF RAKER"
      tier={tier}
      meter={
        run && run.parts.length > 1
          ? {
              // Pass and play: cut into the players' parts, filling as it goes (72, section 7.3).
              label: 'TIME',
              value: 0,
              body: <CoopTimerBar run={run} at={game.sec - game.timeLeft} />,
            }
          : {
              label: `LEAVES ${count}/${goalAll}`,
              value: count / Math.max(1, goalAll),
              live: running && game.stage === 'play',
            }
      }
      hint={phone.on ? hintFor(LEAF_RAKER_PHONE, phone.choice) : WORDS.hint}
      hikers={partFirst(run, game.order).flatMap((id) => hikers.filter((h) => h.id === id))}
      waiting={waiting}
      word={(id) => {
        // Each hiker's leaves on the tarp (Claude's: like Camp Cleanup's strip); in pass and
        // play, their player's leaves of their player's goal.
        if (!playingNow) return made(game, id) ? 'PASSED' : 'FAILED';
        const n = teamCount(game, id);
        const goal = goalOf(game, id);
        return n >= goal ? 'DONE' : `${n} OF ${goal}`;
      }}
      active={game.over ? undefined : who}
      {...(dragPick
        ? touch
        : {
            onPointerDown: (e: ReactPointerEvent) => {
              if (!running || demo) return;
              e.preventDefault();
              aiming.current = e.pointerId;
              (e.target as Element).setPointerCapture?.(e.pointerId);
              aim(at(e));
            },
            onPointerMove: (e: ReactPointerEvent) => {
              if (!running || demo) return;
              // The mouse aims as it moves; a finger only while it drags on the scene.
              if (e.pointerType !== 'mouse' && e.pointerId !== aiming.current) return;
              aim(at(e));
            },
            onPointerUp: (e: ReactPointerEvent) => {
              if (e.pointerId === aiming.current) aiming.current = null;
            },
          })}
    >
      <Scene>
        <g shapeRendering="crispEdges">
          <Lawn seed={seed} />
          <Tarp edge={game.edge && game.lawn.gusts.length > 0} />
          {/* Where the rake aims from; not with DRAG, where it aims from the hiker. */}
          {!dragPick && (
            <PixelSprite
              art={MIDDLE_RING}
              colors={{ a: g(6) }}
              x={LR.middle.x - 2}
              y={LR.middle.y - 2}
            />
          )}
          {game.leaves.map((l) => (
            <LeafSprite
              key={l.id}
              kind={l.kind}
              flip={l.flip}
              shade={l.shade}
              color={l.owner ? byId(l.owner)?.color : undefined}
              x={Math.round(l.x)}
              y={Math.round(l.y)}
            />
          ))}
          {arrows && <path d={arrows} fill={g(8)} />}
          {others.map(({ seat, hiker }) => (
            <g key={seat} opacity={SEE_THROUGH}>
              <Raker game={viewOf(game, seat)} hiker={hiker} />
            </g>
          ))}
          {rakerHiker && <Raker game={mine} hiker={rakerHiker} />}
          {playingNow && pointer && (
            <PixelSprite
              art={CROSS}
              colors={{ a: g(9) }}
              x={Math.round(pointer.x) - 3}
              y={Math.round(pointer.y) - 3}
            />
          )}
          {/* The clock: see-through while a leaf is under it. */}
          <g opacity={clockOverLeaf ? CLOCK_SEE_THROUGH : 1}>
            <PixelSprite
              art={rrectRows(CLOCK.w, CLOCK.h, 2)}
              colors={{ f: g(9), o: g(2) }}
              x={CLOCK.x}
              y={CLOCK.y}
            />
            <PixelSprite
              art={pixelDigits(clock, true)}
              colors={{ d: left <= 5 && game.stage === 'play' ? RED : g(1) }}
              x={CLOCK.x + Math.round((CLOCK.w - pixelDigitsWidth(clock, true)) / 2)}
              y={CLOCK.y + 3}
            />
          </g>
        </g>
        {doneWord && (
          <text
            x={160}
            y={110}
            fontSize={7}
            textAnchor="middle"
            fill={game.outcome === 'made' ? g(1) : RED}
            stroke={g(9)}
            strokeWidth={2}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            {doneWord}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
