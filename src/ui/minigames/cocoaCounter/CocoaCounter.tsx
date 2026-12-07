/**
 * Cocoa Counter on the GPS, rebuilt (50-gallery-mode-fixes-and-new-looks.md,
 * sections 6 and 10; the kitchen is 52, section 7, and `docs/mockups/
 * dec6-evening/cocoa-counter.png`): a ski-lodge cocoa bar. Patrons wait
 * behind the counters with their wish bubbles; the hiker walks the kitchen
 * right of the rail, between the brewers in its corners.
 *
 * WASD or the arrows walk; E takes a mug at a brewer with cocoa, brews
 * faster held at a dry one, and slides the next mug at a counter's end. On a
 * phone: drag to walk, and the E button.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { cocoaCounterBot, type CocoaAction } from '../../../minigames/cocoaCounter/bot';
import {
  boostedBrewer,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  counterY,
  DOOR,
  END,
  move,
  newCocoaCounter,
  PATRON_W,
  press,
  release,
  result,
  stillWants,
  tick,
  upTop,
  eDoes,
  walkTo,
  walkToSpot,
  winFor,
  type Brewer,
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
import { coarsePointer } from '../shell/coarse';
import { GameShell, Scene } from '../shell/GameShell';
import { Pad } from '../shell/Pad';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import {
  ANY_ROWS,
  ARROW_ROWS,
  art,
  BROKEN_COLORS,
  BROKEN_ROWS,
  brewerMid,
  bubbleRows,
  bubbleWidth,
  COUNTER_H,
  COUNTER_LEFT,
  FLAKE_ROWS,
  HEART_ROWS,
  KEY_CAP,
  KIND_COLORS,
  KIND_NAMES,
  KIND_ROWS,
  ledSegments,
  LEDS,
  MISSES_AT,
  MUG_COLORS,
  MUG_GHOST,
  MUG_ROWS,
  PATRON_ROWS,
  PATRON_SCALE,
  patronColors,
  PLAQUE,
  RING,
  ringPixels,
  rrectRows,
  SIGN,
  SLASH_ROWS,
  stillGame,
  TRAY_AT,
  trayWidth,
} from './art';

const CC = BALANCE.minigames.cocoaCounter;
const PIXEL = { imageRendering: 'pixelated' } as const;
const FONT = 'var(--font-pixel)';
/** How long a miss's red mark stays up. */
const MISS_SEC = 0.9;

const PANEL = { a: g(2), b: g(9) };
const SLOT_FULL = { a: g(2), b: g(8) };
const SLOT_EMPTY = { a: g(5), b: g(9) };
/** The ring's pixels, clockwise from the top. */
const RING_PIXELS = ringPixels(RING.r);
/** The walking keys: which way each walks. */
const WALK_KEYS: Readonly<Record<string, readonly [-1 | 0 | 1, -1 | 0 | 1]>> = {
  w: [0, -1],
  ArrowUp: [0, -1],
  s: [0, 1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  ArrowLeft: [-1, 0],
  d: [1, 0],
  ArrowRight: [1, 0],
};
const E_KEYS = new Set(['e']);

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

/** Pixels as one path, each 1 × 1, at (x, y) plus each offset. */
const dots = (x: number, y: number, ps: readonly { x: number; y: number }[]) =>
  ps.map((p) => `M${x + p.x} ${y + p.y}h1v1h-1z`).join(' ');

/** A brewer: its layer, the kind's symbol on its plaque, a light for each mug in it, and steam while it brews. */
function BrewerSprite({
  b,
  holds,
  boosted,
  phase,
}: {
  b: Brewer;
  holds: number;
  boosted: boolean;
  phase: number;
}) {
  const at = BREWER_AT[b.kind];
  if (!at) return null;
  const { x, y } = at;
  const leds = ledSegments(holds);
  const brewing = b.fill <= 0;
  const steam = brewing ? (boosted ? [9, 14, 19] : [14]) : [];
  return (
    <g>
      <image href={art('brewer.png')} x={x} y={y} width={BREWER_W} height={BREWER_H} style={PIXEL}>
        <title>{KIND_NAMES[b.kind]}</title>
      </image>
      <Kind kind={b.kind} x={x + PLAQUE.x} y={y + PLAQUE.y} />
      {leds.xs.map((lx, k) => (
        <rect
          key={k}
          x={x + lx}
          y={y + LEDS.y}
          width={leds.w}
          height={LEDS.h}
          fill={k < b.fill ? g(8) : g(3)}
          shapeRendering="crispEdges"
        />
      ))}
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
    </g>
  );
}

/** A dry brewer's batch: a ring that fills clockwise, out from its front, with BREWING… while E is held. */
function BrewRing({ b, boosted }: { b: Brewer; boosted: boolean }) {
  const at = BREWER_AT[b.kind];
  if (!at || b.fill > 0) return null;
  const cx = brewerMid(at.x);
  const top = upTop(b.kind);
  const cy = top ? at.y + BREWER_H + RING.out : at.y - RING.out;
  const lit = Math.round(RING_PIXELS.length * Math.max(0, Math.min(1, b.brew)));
  return (
    <g>
      <circle cx={cx + 0.5} cy={cy + 0.5} r={RING.r - 0.5} fill={g(9)} />
      <path d={dots(cx, cy, RING_PIXELS.slice(lit))} fill={g(5)} shapeRendering="crispEdges" />
      <path d={dots(cx, cy, RING_PIXELS.slice(0, lit))} fill={g(1)} shapeRendering="crispEdges" />
      {boosted && (
        <text
          x={cx + 0.5}
          y={top ? cy + RING.r + 6 : cy - RING.r - 2}
          fontSize={4}
          textAnchor="middle"
          fill={g(1)}
          stroke={g(9)}
          strokeWidth={1}
          paintOrder="stroke"
          fontFamily={FONT}
        >
          BREWING…
        </text>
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

/** The hiker in the kitchen, their arm up while E is held, facing the way they last walked. */
function Server({ game, color, bob }: { game: CocoaCounterState; color: string; bob: number }) {
  return (
    <PixelHiker
      hiker={{ color }}
      x={Math.round(game.x) - 7}
      y={Math.round(game.y) - 30 - bob}
      armUp={game.holding}
      flip={game.facing < 0}
    />
  );
}

/** The mugs the hiker carries, under their feet in a row, each with its kind under it (the mock-up). */
function Carried({ game }: { game: CocoaCounterState }) {
  const n = game.tray.length;
  if (n === 0) return null;
  const left = Math.round(game.x - (n * 8 - 1) / 2);
  const y = Math.round(game.y) + 2;
  return (
    <g>
      {game.tray.map((kind, k) => (
        <g key={k}>
          <PixelSprite art={MUG_ROWS} colors={MUG_COLORS} x={left + k * 8} y={y} />
          <Kind kind={kind} x={left + k * 8} y={y + 7} />
        </g>
      ))}
    </g>
  );
}

/** The E key over the hiker's shoulder when E would do something where they stand. */
function KeyCap({ game }: { game: CocoaCounterState }) {
  const x = Math.round(game.x) + 5;
  const y = Math.round(game.y) - 44;
  return (
    <g>
      <PixelSprite art={rrectRows(KEY_CAP.w, KEY_CAP.h, 2)} colors={PANEL} x={x} y={y} />
      <text
        x={x + KEY_CAP.w / 2}
        y={y + 6.5}
        fontSize={6}
        textAnchor="middle"
        fill={g(1)}
        fontFamily={FONT}
      >
        E
      </text>
    </g>
  );
}

export function CocoaCounter({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() => {
    const options = {
      tier,
      ...(typeof settings.holds === 'number' ? { holds: settings.holds } : {}),
      ...(typeof settings.trayMax === 'number' ? { trayMax: settings.trayMax } : {}),
    };
    const order = hikers.map((h) => h.id);
    return still ? stillGame(options, order, seed) : newCocoaCounter(options, order, seed);
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  const [phone] = useState(coarsePointer);
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // E: takes a mug or slides one (the sound from the frame on screen).
  const pressDown = () => {
    const out = press(game);
    if (out.tray.length > game.tray.length) mgSfx('infoboard.clink', { volume: 0.6 });
    else if (out.mugs.length > game.mugs.length) mgSfx('shuffle.slide');
    setGame((s) => press(s));
  };
  const letGo = () => setGame((s) => release(s));

  // Keys: the walking keys held add up to a way to walk; E is the button.
  const held = useRef(new Set<string>());
  const walkHeld = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      const d = WALK_KEYS[k];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    const sx = Math.sign(x) as -1 | 0 | 1;
    const sy = Math.sign(y) as -1 | 0 | 1;
    setGame((s) => move(s, sx, sy));
  };
  useKeys(
    running,
    (k) => {
      if (E_KEYS.has(k)) {
        pressDown();
        return true;
      }
      if (!WALK_KEYS[k]) return false;
      held.current.add(k);
      walkHeld();
      return true;
    },
    (k) => {
      if (E_KEYS.has(k)) letGo();
      else if (held.current.delete(k)) walkHeld();
    },
  );
  // Walking keys already held when a shift starts walk at once.
  const live = running && playing(game.turns) && !game.shiftOver;
  const shift = game.turns.at;
  useEffect(() => {
    if (live && held.current.size) walkHeld();
    // walkHeld only reads the held keys (a ref) and sets the state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, shift]);
  // Keys let go while the window was elsewhere don't stay held.
  useEffect(() => {
    const clear = () => {
      held.current.clear();
      setGame((s) => release(move(s, 0, 0)));
    };
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, []);

  // A phone: a finger on the floor walks the hiker there (a drag keeps them following it).
  const finger = useRef<number | null>(null);
  const follow = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => walkTo(s, p.x, p.y));
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!running || demo || e.pointerType === 'mouse') return;
    e.preventDefault();
    finger.current = e.pointerId;
    follow(e);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!running || demo || finger.current !== e.pointerId) return;
    follow(e);
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (finger.current === e.pointerId) finger.current = null;
  };

  useDemoBot(demo && running, game, cocoaCounterBot, (a: CocoaAction) => {
    if (a === 'press') setGame((s) => press(s));
    else if (a === 'release') setGame((s) => release(s));
    else setGame((s) => walkToSpot(s, a.to));
  });

  // Sounds: someone warmed up; a mug broke or someone got cold; a batch is done.
  useEffect(() => {
    if (game.served > 0) mgSfx('item.drink', { volume: 0.7 });
  }, [game.served]);
  const lastMiss = game.misses.at(-1);
  useEffect(() => {
    if (lastMiss) mgSfx(lastMiss.why === 'mug' ? 'item.break' : 'mg.miss');
  }, [lastMiss]);
  const full = game.brewers.map((b) => (b.fill > 0 ? '1' : '0')).join('');
  const lastFull = useRef({ at: game.turns.at, full });
  useEffect(() => {
    const was = lastFull.current;
    if (
      !still &&
      was.at === game.turns.at &&
      [...full].some((c, k) => c === '1' && was.full[k] === '0')
    )
      mgSfx('mg.pop', { volume: 0.6 });
    lastFull.current = { at: game.turns.at, full };
  }, [full, game.turns.at, still]);

  const hiker = who ? byId(who) : hikers[0];
  const name = who ? byId(who).name.toUpperCase() : '';
  const won = winFor(game.served, tier);
  const boosted = boostedBrewer(game);
  const moving = game.dir.x !== 0 || game.dir.y !== 0 || game.goal !== null;
  const hikerBob = moving && !reduced ? Math.floor(game.time * 8) % 2 : 0;
  const phase = reduced ? 0 : Math.floor(game.time * 3) % 2;
  const shown = hiker && playing(game.turns);
  const does = eDoes(game);
  // The brewers and the hiker, back to front by where their feet are.
  const standing = [
    ...game.brewers.map((b) => ({
      base: (BREWER_AT[b.kind]?.y ?? 0) + BREWER_H,
      node: (
        <BrewerSprite
          key={`b${b.kind}`}
          b={b}
          holds={game.holds}
          boosted={b.kind === boosted}
          phase={phase}
        />
      ),
    })),
    ...(shown
      ? [
          {
            base: game.y,
            node: <Server key="hiker" game={game} color={hiker.color} bob={hikerBob} />,
          },
        ]
      : []),
  ].sort((a, b) => a.base - b.base);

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
      hint="WASD MOVES · E: TAKE A MUG, HOLD TO BREW, SLIDE A MUG"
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
      overlay={
        phone && running && !demo ? <Pad label="E" x={6} onDown={pressDown} onUp={letGo} /> : null
      }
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
                width={END - COUNTER_LEFT + 3}
                height={COUNTER_H}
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
        {/* The panels hang on the wall: the hiker, the patrons and the E key go in front. */}
        <TrayPanel tray={game.tray} max={game.trayMax} />
        <MissesPanel misses={game.misses.length} />
        {standing.map((x) => x.node)}
        {game.brewers.map((b) => (
          <BrewRing key={b.kind} b={b} boosted={b.kind === boosted} />
        ))}
        {shown && <Carried game={game} />}
        {shown && does && <KeyCap game={game} />}
      </Scene>
    </GameShell>
  );
}
