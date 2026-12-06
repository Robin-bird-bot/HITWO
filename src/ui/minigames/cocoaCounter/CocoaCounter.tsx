/**
 * Cocoa Counter on the GPS, rebuilt (50-gallery-mode-fixes-and-new-looks.md,
 * sections 6 and 10; the look is `docs/mockups/dec6/cocoa-counter/
 * four-pots-tier-4.png`, with the room and patrons of `serving.png`): a
 * ski-lodge cocoa bar. Patrons wait behind the counters with their wish
 * bubbles; the hiker walks the aisle on the right between the four pots.
 *
 * ↑ ↓ (or W S) walk; Space, Enter or a click takes a mug at a pot (held, it
 * brews faster) or slides the next mug at a counter's end. On a phone: drag
 * to walk, tap to act, hold to brew.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { cocoaCounterBot, type CocoaAction } from '../../../minigames/cocoaCounter/bot';
import {
  boostedPot,
  counterY,
  DOOR,
  END,
  hikerSpot,
  newCocoaCounter,
  PATRON_W,
  press,
  release,
  result,
  sideways,
  stillWants,
  stopNear,
  tick,
  walk,
  walkTo,
  winFor,
  type CocoaCounterState,
  type Patron,
} from '../../../minigames/cocoaCounter/logic';
import { g } from '../../../minigames/greens';
import { winText } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import {
  ANY_ROWS,
  ARROW_ROWS,
  art,
  BROKEN_COLORS,
  BROKEN_ROWS,
  brewBarY,
  bubbleRows,
  bubbleWidth,
  COUNTER_LEFT,
  FLAKE_ROWS,
  HEART_ROWS,
  KIND_COLORS,
  KIND_NAMES,
  KIND_ROWS,
  MINI_MUG_ROWS,
  MISSES_AT,
  MUG_COLORS,
  MUG_GHOST,
  MUG_ROWS,
  PATRON_ROWS,
  PATRON_SCALE,
  patronColors,
  POT_SPOT,
  potArt,
  rrectRows,
  SIGN,
  SLASH_ROWS,
  stillGame,
  TOP_POT_BASE,
  TRAY_AT,
  trayWidth,
} from './art';

const CC = BALANCE.minigames.cocoaCounter;
const PIXEL = { imageRendering: 'pixelated' } as const;
const FONT = 'var(--font-pixel)';
/** A touch held this long without moving is the button held (to brew). */
const HOLD_MS = 220;
/** A touch that moves this far (scene units) is a drag: walking. */
const DRAG = 6;
/** How long a miss's red mark stays up. */
const MISS_SEC = 0.9;

const PANEL = { a: g(2), b: g(9) };
const SLOT_FULL = { a: g(2), b: g(8) };
const SLOT_EMPTY = { a: g(5), b: g(9) };
const BAR = { a: g(1), b: g(9) };

/** A kind's symbol, top-left at (x, y). */
function Kind({ kind, x, y }: { kind: number; x: number; y: number }) {
  const rows = KIND_ROWS[kind];
  return rows ? <PixelSprite art={rows} colors={KIND_COLORS} x={x} y={y} /> : null;
}

/** A cold patron's wish bubble (cc2.py's `wish`): one kind, A / B, ?, or A + B. */
function Bubble({ p, x, y }: { p: Patron; x: number; y: number }) {
  const any = p.wish.mode === 'any';
  const kinds = stillWants(p);
  const n = any ? 1 : Math.max(1, kinds.length);
  const w = bubbleWidth(n);
  return (
    <g>
      <PixelSprite art={bubbleRows(w)} colors={PANEL} x={x} y={y} />
      {any ? (
        <PixelSprite art={ANY_ROWS} colors={{ a: g(1) }} x={x + 4} y={y + 3} />
      ) : (
        kinds.map((k, i) => {
          const cx = x + 3 + i * 14;
          return (
            <g key={k}>
              <Kind kind={k} x={cx} y={y + 3} />
              {i < kinds.length - 1 &&
                (p.wish.mode === 'either' ? (
                  <PixelSprite art={SLASH_ROWS} colors={{ a: g(3) }} x={cx + 9} y={y + 3} />
                ) : (
                  <path
                    d={`M${cx + 9} ${y + 6}h3v1h-3z M${cx + 10} ${y + 5}h1v3h-1z`}
                    fill={g(3)}
                    shapeRendering="crispEdges"
                  />
                ))}
            </g>
          );
        })
      )}
    </g>
  );
}

/** A patron behind a counter (top at the counter's top − 19), with their bubble, or warm and going home. */
function PatronSprite({ p, cy, bob }: { p: Patron; cy: number; bob: number }) {
  const top = cy + 9 - 14 * PATRON_SCALE;
  const warm = p.state !== 'walk';
  return (
    <g>
      <PixelSprite
        art={PATRON_ROWS[p.look] ?? PATRON_ROWS[0]!}
        colors={patronColors(p.look)}
        x={Math.round(p.x)}
        y={top - bob}
        scale={PATRON_SCALE}
      />
      {warm && (
        <>
          <PixelSprite art={MUG_ROWS} colors={MUG_COLORS} x={Math.round(p.x) + 14} y={cy - 6} />
          <PixelSprite art={HEART_ROWS} colors={{ a: g(9) }} x={Math.round(p.x) + 9} y={top - 10} />
          <path
            d={[0, 1, 2]
              .map((k) => `M${Math.round(p.x) + 8 + k * 3} ${top - 3 - (k % 2)}h1v1h-1z`)
              .join(' ')}
            fill={g(9)}
            shapeRendering="crispEdges"
          />
          {(p.state === 'drink' || p.t < 0.6) && (
            <text x={Math.round(p.x) + 24} y={top - 2} fontSize={4} fill={g(9)} fontFamily={FONT}>
              WARM!
            </text>
          )}
        </>
      )}
    </g>
  );
}

/** A pot: its layer, the pips up its side, steam (more while brewing faster), and its brew bar. */
function PotSprite({
  kind,
  fill,
  potMax,
  brew,
  boosted,
  phase,
}: {
  kind: number;
  fill: number;
  potMax: number;
  brew: number;
  boosted: boolean;
  phase: number;
}) {
  const spot = POT_SPOT[kind];
  if (!spot) return null;
  const { x, y } = spot;
  const steamCols = boosted ? [9, 15, 21] : [13];
  const steam = fill > 0 || boosted ? steamCols : [];
  const barY = brewBarY(kind);
  const below = barY > y;
  return (
    <g>
      <image href={potArt(kind, fill > 0)} x={x} y={y} width={27} height={23} style={PIXEL}>
        <title>{KIND_NAMES[kind]}</title>
      </image>
      <path
        d={Array.from({ length: potMax }, (_, k) => `M${x + 28} ${y + 19 - k * 3}h3v2h-3z`)
          .filter((_, k) => k < fill)
          .join(' ')}
        fill={g(3)}
        shapeRendering="crispEdges"
      />
      <path
        d={Array.from({ length: potMax }, (_, k) => `M${x + 28} ${y + 19 - k * 3}h3v2h-3z`)
          .filter((_, k) => k >= fill)
          .join(' ')}
        fill={g(7)}
        shapeRendering="crispEdges"
      />
      <path
        d={steam
          .flatMap((dx, k) =>
            Array.from(
              { length: boosted ? 5 : 3 },
              (_, j) => `M${x + dx + ((j + phase) % 2)} ${y - 2 - j * 2 - k}h1v1h-1z`,
            ),
          )
          .join(' ')}
        fill={g(9)}
        shapeRendering="crispEdges"
      />
      {boosted && (
        <g>
          <PixelSprite art={rrectRows(30, 6, 2)} colors={BAR} x={x - 1} y={barY} />
          <rect
            x={x + 1}
            y={barY + 2}
            width={Math.round(26 * Math.max(0, Math.min(1, brew)))}
            height={2}
            fill={g(3)}
            shapeRendering="crispEdges"
          />
          <text
            x={x + 14}
            y={below ? barY + 11 : barY - 2}
            fontSize={4}
            textAnchor="middle"
            fill={g(1)}
            fontFamily={FONT}
          >
            BREWING…
          </text>
        </g>
      )}
    </g>
  );
}

/** The TRAY panel (cc2.py's `tray`): the mugs in the order they were taken, NEXT over the first. */
function TrayPanel({ tray, max }: { tray: readonly number[]; max: number }) {
  const { x, y } = TRAY_AT;
  const w = trayWidth(max);
  return (
    <g>
      <PixelSprite art={rrectRows(w, 22, 3)} colors={PANEL} x={x} y={y} />
      {Array.from({ length: max }, (_, k) => {
        const sx = x + 4 + k * 15;
        const kind = tray[k];
        return (
          <g key={k}>
            <PixelSprite
              art={rrectRows(13, 12, 2)}
              colors={kind === undefined ? SLOT_EMPTY : SLOT_FULL}
              x={sx}
              y={y + 8}
            />
            {kind !== undefined && <Kind kind={kind} x={sx + 3} y={y + 10} />}
          </g>
        );
      })}
      {tray.length > 0 && (
        <>
          <PixelSprite art={ARROW_ROWS} colors={{ a: g(1) }} x={x + 8} y={y + 2} />
          <text x={x + 14} y={y + 6.5} fontSize={4} fill={g(1)} fontFamily={FONT}>
            NEXT
          </text>
        </>
      )}
      <text x={x + w - 4} y={y + 6.5} fontSize={4} textAnchor="end" fill={g(1)} fontFamily={FONT}>
        TRAY {tray.length}/{max}
      </text>
    </g>
  );
}

/** The MISSES panel (cc2.py's `misses`): a broken red mug for each miss. */
function MissesPanel({ misses }: { misses: number }) {
  const { x, y } = MISSES_AT;
  return (
    <g>
      <PixelSprite art={rrectRows(46, 22, 3)} colors={PANEL} x={x} y={y} />
      <text x={x + 23} y={y + 6.5} fontSize={4} textAnchor="middle" fill={g(1)} fontFamily={FONT}>
        MISSES
      </text>
      {Array.from({ length: CC.misses }, (_, k) => (
        <PixelSprite
          key={k}
          art={k < misses ? BROKEN_ROWS : MUG_ROWS}
          colors={k < misses ? BROKEN_COLORS : MUG_GHOST}
          x={x + 5 + k * 13}
          y={y + 10}
        />
      ))}
    </g>
  );
}

/** The hiker in the aisle, with the tray's mugs in hand (or an arm up while the button's held). */
function Server({ game, color, bob }: { game: CocoaCounterState; color: string; bob: number }) {
  const spot = hikerSpot(game);
  const x = Math.round(spot.x);
  const y = Math.round(spot.feet) - 30 - bob;
  const carried = game.tray.slice(0, 4);
  return (
    <g>
      <PixelHiker hiker={{ color }} x={x} y={y} armUp={game.holding} />
      {!game.holding && carried.length > 0 && (
        <g>
          <rect
            x={x + 12}
            y={y + 9}
            width={16}
            height={2}
            fill={g(2)}
            shapeRendering="crispEdges"
          />
          {carried.map((_, k) => (
            <PixelSprite
              key={k}
              art={MINI_MUG_ROWS}
              colors={{ a: g(1), b: g(9) }}
              x={x + 13 + (k % 2) * 4 + Math.floor(k / 2) * 8}
              y={y + 6}
            />
          ))}
        </g>
      )}
    </g>
  );
}

export function CocoaCounter({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() => {
    const options = {
      tier,
      ...(typeof settings.potMax === 'number' ? { potMax: settings.potMax } : {}),
      ...(typeof settings.trayMax === 'number' ? { trayMax: settings.trayMax } : {}),
    };
    const order = hikers.map((h) => h.id);
    return still ? stillGame(options, order, seed) : newCocoaCounter(options, order, seed);
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // The button: a press takes a mug or slides one (the sound from the frame on screen).
  const pressDown = () => {
    const out = press(game);
    if (out.tray.length > game.tray.length) mgSfx('infoboard.clink', { volume: 0.6 });
    else if (out.mugs.length > game.mugs.length) mgSfx('shuffle.slide');
    setGame((s) => press(s));
  };
  const letGo = () => setGame((s) => release(s));

  // Keys: the walking keys held, newest last; let go of all and the hiker walks on to the next stop.
  const held = useRef(new Map<string, -1 | 1>());
  useKeys(
    running,
    (k) => {
      let d: -1 | 0 | 1 = 0;
      if (k === 'ArrowUp' || k === 'w') d = -1;
      else if (k === 'ArrowDown' || k === 's') d = 1;
      else if (k === 'ArrowLeft' || k === 'a') d = sideways(game, -1);
      else if (k === 'ArrowRight' || k === 'd') d = sideways(game, 1);
      else if (k === ' ' || k === 'Enter') {
        pressDown();
        return true;
      } else return false;
      if (d !== 0) {
        held.current.set(k, d);
        setGame((s) => walk(s, d));
      }
      return true;
    },
    (k) => {
      if (k === ' ' || k === 'Enter') letGo();
      else if (held.current.delete(k)) {
        const d = [...held.current.values()].at(-1) ?? 0;
        setGame((s) => walk(s, d));
      }
    },
  );

  // A phone: drag to walk, tap to act, hold to brew. A mouse: the button.
  const touch = useRef<{
    id: number;
    x: number;
    y: number;
    mode: 'wait' | 'drag' | 'hold';
    timer: number;
  } | null>(null);
  useEffect(
    () => () => {
      if (touch.current) window.clearTimeout(touch.current.timer);
    },
    [],
  );
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      pressDown();
      return;
    }
    if (touch.current) window.clearTimeout(touch.current.timer);
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const timer = window.setTimeout(() => {
      if (touch.current?.mode !== 'wait') return;
      touch.current.mode = 'hold';
      setGame((s) => press(s));
    }, HOLD_MS);
    touch.current = { id: e.pointerId, x: p.x, y: p.y, mode: 'wait', timer };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const t = touch.current;
    if (!running || demo || !t || t.id !== e.pointerId || t.mode === 'hold') return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    if (t.mode === 'wait') {
      if (Math.hypot(p.x - t.x, p.y - t.y) < DRAG) return;
      window.clearTimeout(t.timer);
      t.mode = 'drag';
    }
    setGame((s) => walkTo(s, stopNear(s, p.x, p.y)));
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse') {
      letGo();
      return;
    }
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    window.clearTimeout(t.timer);
    touch.current = null;
    if (!running || demo) return;
    if (t.mode === 'wait') {
      pressDown();
      letGo();
    } else if (t.mode === 'hold') letGo();
  };

  useDemoBot(demo && running, game, cocoaCounterBot, (a: CocoaAction) => {
    if (a === 'press') setGame((s) => press(s));
    else if (a === 'release') setGame((s) => release(s));
    else setGame((s) => walkTo(s, a.to));
  });

  // Sounds: someone warmed up; a mug broke or someone got cold.
  useEffect(() => {
    if (game.served > 0) mgSfx('item.drink', { volume: 0.7 });
  }, [game.served]);
  const lastMiss = game.misses.at(-1);
  useEffect(() => {
    if (lastMiss) mgSfx(lastMiss.why === 'mug' ? 'item.break' : 'mg.miss');
  }, [lastMiss]);

  const hiker = who ? byId(who) : hikers[0];
  const name = who ? byId(who).name.toUpperCase() : '';
  const won = winFor(game.served, tier);
  const boosted = boostedPot(game);
  const moving = game.walking !== 0 || game.goal !== null;
  const hikerBob = moving && !reduced ? Math.floor(game.time * 8) % 2 : 0;
  const phase = reduced ? 0 : Math.floor(game.time * 3) % 2;
  const feet = hikerSpot(game).feet;
  const shown = hiker && playing(game.turns);
  const server = shown ? <Server game={game} color={hiker.color} bob={hikerBob} /> : null;
  const pots = game.pots.map((p) => (
    <PotSprite
      key={p.kind}
      kind={p.kind}
      fill={p.fill}
      potMax={game.potMax}
      brew={p.brew}
      boosted={p.kind === boosted}
      phase={phase}
    />
  ));
  const top = pots.filter((_, k) => (POT_SPOT[k]?.y ?? 0) < TOP_POT_BASE);
  const bottom = pots.filter((_, k) => (POT_SPOT[k]?.y ?? 0) >= TOP_POT_BASE);
  const behindTop = feet < TOP_POT_BASE;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="COCOA COUNTER"
      tier={tier}
      meter={{
        label: `SERVED ${game.served} · ${clock(game.clock)}`,
        value: Math.min(1, game.served / CC.served.big),
      }}
      hint="↑ ↓ WALK · AT A POT: TAP TO TAKE A MUG, HOLD TO BREW FASTER · AT A COUNTER: SPACE SLIDES YOUR NEXT MUG"
      banner={
        game.over
          ? null
          : game.shiftOver
            ? `${game.served} SERVED${winText(won) ? `: ${winText(won)}` : ''}`
            : who && !playing(game.turns)
              ? `${name}, YOUR TURN`
              : null
      }
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <Scene>
        <image href={art('room.png')} width={320} height={240} style={PIXEL} />
        <text x={SIGN.x} y={SIGN.y} fontSize={6} textAnchor="middle" fill={g(8)} fontFamily={FONT}>
          HOT COCOA
        </text>
        {/* The counters, top to bottom: each one's patrons, their bubbles, then the counter. */}
        {Array.from({ length: game.counters }, (_, c) => {
          const cy = counterY(c, game.counters);
          const here = game.patrons.filter((p) => p.counter === c);
          return (
            <g key={c}>
              {here.map((p) => (
                <PatronSprite
                  key={p.id}
                  p={p}
                  cy={cy}
                  bob={
                    p.state === 'drink' || reduced ? 0 : Math.floor(game.time * 4 + p.id * 0.5) % 2
                  }
                />
              ))}
              {here
                .filter((p) => p.state === 'walk')
                .map((p) => (
                  <Bubble key={p.id} p={p} x={Math.round(p.x) + 12} y={cy - 26} />
                ))}
              <image
                href={art('counter.png')}
                x={COUNTER_LEFT}
                y={cy - 1}
                width={219}
                height={14}
                style={PIXEL}
              />
            </g>
          );
        })}
        {/* Mugs sliding, their kind over them. */}
        {game.mugs.map((m) => {
          const cy = counterY(m.counter, game.counters);
          const x = Math.round(m.x);
          return (
            <g key={m.id}>
              <PixelSprite art={MUG_ROWS} colors={MUG_COLORS} x={x} y={cy - 6} />
              <Kind kind={m.kind} x={x} y={cy - 16} />
              <path
                d={[0, 1, 2].map((k) => `M${x + 9 + k * 3} ${cy - 4 + k}h2v1h-2z`).join(' ')}
                fill={g(9)}
                shapeRendering="crispEdges"
              />
            </g>
          );
        })}
        {/* Misses: a broken mug off the door end, a frost flake where someone got to you cold. */}
        {game.misses.map((m, k) => {
          if (game.time - m.at > MISS_SEC) return null;
          const cy = counterY(m.counter, game.counters);
          return m.why === 'mug' ? (
            <PixelSprite key={k} art={BROKEN_ROWS} colors={BROKEN_COLORS} x={DOOR - 4} y={cy - 7} />
          ) : (
            <PixelSprite
              key={k}
              art={FLAKE_ROWS}
              colors={{ a: BROKEN_COLORS.c }}
              x={END - PATRON_W / 2 - 2}
              y={cy - 26}
              scale={2}
            />
          );
        })}
        {/* The pots and the hiker: behind the top pots at the top, behind the bottom pots at the bottom. */}
        {behindTop ? (
          <>
            {server}
            {top}
          </>
        ) : (
          <>
            {top}
            {server}
          </>
        )}
        {bottom}
        <TrayPanel tray={game.tray} max={game.trayMax} />
        <MissesPanel misses={game.misses.length} />
      </Scene>
    </GameShell>
  );
}
