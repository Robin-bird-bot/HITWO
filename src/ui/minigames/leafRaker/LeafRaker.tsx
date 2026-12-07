/**
 * Leaf Raker on the GPS (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.2; one rake for the party, 53-dec-7-fixes-games-and-dodge-weather.md,
 * section 15; mock-up `docs/mockups/dec6-evening/leaf-raker.png`): a lawn
 * from above with leaves scattered on it and a tarp in the top-right corner.
 * Each hiker's leaves are in their color, the plain ones in the greens. The
 * first hiker in line walks with WASD or the arrows (the Pad on a phone);
 * the rake points the way the mouse is from the screen's middle (a faint
 * ring; a drag on a phone), and leaves its head touches move with it. Each
 * hiker's count shows in the strip; the LEAVES meter counts the party's
 * leaves that count; the clock box at the top left counts down.
 *
 * From Tier III a gust's arrows stream across the lawn; from Tier IV a
 * dotted line inside the tarp shows where leaves can blow off.
 */
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BALANCE } from '../../../config/balance';
import { applyMove, leafRakerBot, playFor } from '../../../minigames/leafRaker/bot';
import {
  aimAt,
  headOf,
  made,
  newLeafRaker,
  onTarpCount,
  partyCount,
  raker,
  result,
  tick,
  walk,
  type LeafRakerOptions,
  type LeafRakerState,
} from '../../../minigames/leafRaker/logic';
import { LEAF_ROWS, type LeafKind } from '../../../minigames/leafSearch/shapes';
import { g, RED } from '../../../minigames/greens';
import type { MinigameSettings } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { leafPaths } from '../leafSearch/art';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { coarsePointer } from '../shell/coarse';
import { GameShell, Scene } from '../shell/GameShell';
import { Pad } from '../shell/Pad';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet } from '../shell/pixelPlacement';
import { pixelDigits, pixelDigitsWidth, rrectRows } from '../shell/pixelShapes';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { CROSS, edgeDots, lawnSpecks, MIDDLE_RING, rakePaths, tarpPaths, windArrows } from './art';

const LR = BALANCE.minigames.leafRaker;
const T = LR.tarp;

/** The words (53-game-text.md; the phone's hint and the words at the end are Claude's). */
const WORDS = {
  hint: 'WASD MOVES · THE RAKE POINTS TOWARD THE MOUSE',
  phone: 'THE PAD WALKS · DRAG TO AIM THE RAKE',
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

const PAD_WAY: Readonly<Record<string, Way>> = {
  'pad:up': 'up',
  'pad:down': 'down',
  'pad:left': 'left',
  'pad:right': 'right',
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
  const goal = num(settings, 'goal');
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

export function LeafRaker({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [phone] = useState(coarsePointer);
  const [game, setGame] = useState(() => {
    const s = newLeafRaker(
      leafRakerOptions(settings),
      hikers.map((h) => h.id),
      seed,
    );
    // The still: the raker a few seconds in.
    return still ? playFor(s, LR.stillSec, seed) : s;
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  // Each key (or Pad button, as "pad:up") held down now; a way walks while any of its keys is held.
  const held = useRef(new Set<string>());
  // The finger aiming the rake on a phone (not the one on the Pad).
  const aiming = useRef<number | null>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();

  // The held keys (or Pad buttons) walk the hiker, every step.
  useFixedLoop(running, setGame, (s, dt) => {
    if (demo) return tick(s, dt);
    const on = new Set<Way>();
    for (const k of held.current) {
      const w = KEY_WAY[k] ?? PAD_WAY[k];
      if (w) on.add(w);
    }
    const n = (w: Way) => (on.has(w) ? 1 : 0);
    return tick(walk(s, n('right') - n('left'), n('down') - n('up')), dt);
  });
  useReportOnce(game, still, onDone, result);
  useClockTicks(game.timeLeft, running);

  useKeys(
    running,
    (k) => {
      if (!KEY_WAY[k]) return false;
      held.current.add(k);
      return true;
    },
    (k) => {
      held.current.delete(k);
    },
  );
  // Keys let go while the window was elsewhere don't stay held.
  useEffect(() => {
    const clear = () => held.current.clear();
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, []);
  useDemoBot(demo && running, game, leafRakerBot, (m) => setGame((s) => applyMove(s, m)));

  // The rake catching leaves, a leaf onto the tarp, a gust, and enough leaves.
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    if (b.catchAt !== null && b.catchAt !== a.catchAt)
      out.push('leafRaker.rake', ['scav.brush.forest', { volume: 0.4 }]);
    if (b.leaves !== a.leaves && b.stage === 'play' && ownedOnTarp(b) > ownedOnTarp(a))
      out.push(['mg.point', { volume: 0.3 }]);
    if (b.lastGust && b.lastGust !== a.lastGust) out.push('trails.gust');
    if (b.stage === 'done' && a.stage !== 'done' && b.outcome === 'made') out.push('ghost.mitten');
    return out;
  });

  const at = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  const who = raker(game);
  const byId = (id: string) => hikers.find((h) => h.id === id);
  const rakerHiker = who ? byId(who) : undefined;
  const count = partyCount(game);
  const goalAll = game.goal * game.order.length;
  const playingNow = !game.over && game.stage === 'play';

  // The hiker, facing the way the rake points; the rake behind them when it points up the lawn.
  const flip = Math.cos(game.angle) < 0;
  const hx = Math.round(game.x);
  const hy = Math.round(game.y);
  const feet = chunkyByFeet(hx, hy + HAND_ABOVE_FEET, 1, flip);
  const hand = { x: hx + (flip ? -7 : 6), y: hy };
  const rakeBehind = Math.sin(game.angle) < 0;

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
  const pad = (label: string, w: Way, x: number, y: number) => (
    <Pad
      label={label}
      x={x}
      y={y}
      width={18}
      onDown={() => {
        held.current.add(`pad:${w}`);
      }}
      onUp={() => {
        held.current.delete(`pad:${w}`);
      }}
    />
  );

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="LEAF RAKER"
      tier={tier}
      meter={{
        label: `LEAVES ${count}/${goalAll}`,
        value: count / Math.max(1, goalAll),
        live: running && game.stage === 'play',
      }}
      hint={phone ? WORDS.phone : WORDS.hint}
      hikers={hikers}
      word={(id) => {
        // Each hiker's leaves on the tarp (Claude's: like Camp Cleanup's strip).
        if (!playingNow) return made(game, id) ? 'PASSED' : 'FAILED';
        const n = onTarpCount(game, id);
        return n >= game.goal ? 'DONE' : `${n} OF ${game.goal}`;
      }}
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        aiming.current = e.pointerId;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        const p = at(e);
        setGame((s) => aimAt(s, p.x, p.y));
      }}
      onPointerMove={(e) => {
        if (!running || demo) return;
        // The mouse aims as it moves; a finger only while it drags on the scene.
        if (e.pointerType !== 'mouse' && e.pointerId !== aiming.current) return;
        const p = at(e);
        setGame((s) => aimAt(s, p.x, p.y));
      }}
      onPointerUp={(e) => {
        if (e.pointerId === aiming.current) aiming.current = null;
      }}
      overlay={
        phone && running && !demo ? (
          <>
            {pad('↑', 'up', 28, 136)}
            {pad('←', 'left', 8, 156)}
            {pad('→', 'right', 48, 156)}
            {pad('↓', 'down', 28, 176)}
          </>
        ) : null
      }
    >
      <Scene>
        <g shapeRendering="crispEdges">
          <Lawn seed={seed} />
          <Tarp edge={game.edge && game.lawn.gusts.length > 0} />
          <PixelSprite
            art={MIDDLE_RING}
            colors={{ a: g(6) }}
            x={LR.middle.x - 2}
            y={LR.middle.y - 2}
          />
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
          {rakerHiker && (
            <g>
              {rakeBehind && <Rake game={game} hand={hand} />}
              <PixelHiker hiker={rakerHiker} x={feet.x} y={feet.y} flip={flip} />
              {!rakeBehind && <Rake game={game} hand={hand} />}
            </g>
          )}
          {playingNow && game.pointer && (
            <PixelSprite
              art={CROSS}
              colors={{ a: g(9) }}
              x={Math.round(game.pointer.x) - 3}
              y={Math.round(game.pointer.y) - 3}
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
