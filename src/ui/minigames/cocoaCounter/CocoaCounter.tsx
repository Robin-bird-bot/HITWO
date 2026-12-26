/**
 * Cocoa Counter on the GPS, rebuilt (50-gallery-mode-fixes-and-new-looks.md,
 * sections 6 and 10; the kitchen is 52, section 7, and `docs/mockups/
 * dec6-evening/cocoa-counter.png`; one shift for the party is 53, section
 * 18): a ski-lodge cocoa bar. Patrons wait behind the counters with their
 * wish bubbles, each in a hiker's color (a hat and scarf); the first hiker in
 * line works the kitchen right of the rail, between the brewers in its
 * corners, the tray over their head. From Tier IV a chef walks the kitchen.
 *
 * WASD or the arrows walk; E takes a mug at a brewer with cocoa, brews
 * faster held at a dry one, and slides the next mug at a counter's end. In
 * Phone mode, MOVE: TAP (64-touch-reworks.md, section 6): tap a brewer, a
 * counter or the floor to go there, swipe down for a mug, left to slide
 * it, and hold to brew faster (phoneCocoaCounter.ts); or STICK
 * (60-phone-controls.md, section 8): the WALK stick walks and MUG is E, lit
 * when it would do something. When the shift ends, everyone's results stay
 * up: {NAME} SERVED {n}, with the prize steps they reached.
 *
 * Pass and play (72-pass-and-play.md, sections 7.3 and 7.4): the shift's bar
 * is cut into the players' parts (no seconds); the part's hikers lead the
 * bottom bar and the other player's wait after them, dimmed; the misses
 * panel counts the part's. A player's hikers count together: each shows the
 * player's patrons served and the steps they reached.
 *
 * Online (88-minigames-online.md, section 3) each player's first hiker works
 * the one kitchen, with their own tray and their own E, all shift. The others
 * and their trays are see-through.
 */
import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import {
  cocoaCounterBot,
  cocoaSeatBot,
  type CocoaAction,
} from '../../../minigames/cocoaCounter/bot';
import {
  boostedBrewer,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  COCOA_COUNTER_RULES,
  counterY,
  DOOR,
  END,
  newCocoaCounter,
  PATRON_W,
  press,
  result,
  missesNow,
  servedAll,
  stepOf,
  stillWants,
  teamServed,
  tick,
  upTop,
  eDoes,
  viewOf,
  viewsOf,
  type Brewer,
  type Chef,
  type CocoaCounterState,
  type Patron,
} from '../../../minigames/cocoaCounter/logic';
import { extraLivesOf, speedOf } from '../../../minigames/customMods';
import { g } from '../../../minigames/greens';
import { resourcePool } from '../../../minigames/prizes/prizes';
import type { MinigameHiker } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { wentUp } from '../wentUp';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { Squares } from '../quick/TurnBar';
import { GameShell, Scene } from '../shell/GameShell';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { CoopTimerBar } from '../CoopTimerBar';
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
  CHEF_COLORS,
  CHEF_H,
  CHEF_ROWS,
  CHEF_W,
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
  missesWidth,
  MUG_COLORS,
  MUG_GHOST,
  MUG_ROWS,
  OVERHEAD,
  PATRON_ROWS,
  PATRON_SCALE,
  patronColors,
  plankLeft,
  plankWidth,
  PLAQUE,
  RING,
  ringPixels,
  rrectRows,
  servedWords,
  SIGN,
  SLASH_ROWS,
  stillGame,
} from './art';
import {
  doKept,
  holdBrew,
  keepSwipe,
  onTheWay,
  PHONE,
  swipeAct,
  swipeAt,
  tapAct,
  tapTarget,
} from './phoneCocoaCounter';
import type { Way } from '../phone/gestures';
import { usePlayerTouch } from '../phone/playTouch';
import { hintFor } from '../phone/scheme';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const PIXEL = { imageRendering: 'pixelated' } as const;
const FONT = 'var(--font-pixel)';
/** How long a miss's red mark stays up. */
const MISS_SEC = 0.9;
/** The prize steps (53, section 18): a bundle and Morale, then Energy and caps, then the top. */
const STEPS = 3;

const PANEL = { a: g(2), b: g(9) };
const PLANK = { a: g(1), b: g(6) };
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

/**
 * A patron behind a counter (top at the counter's top − 19), in their
 * hiker's hat and scarf, with their bubble, or warm and going home.
 */
function PatronSprite({
  p,
  cy,
  bob,
  color,
}: {
  p: Patron;
  cy: number;
  bob: number;
  color: string;
}) {
  const top = cy + 9 - 14 * PATRON_SCALE;
  const warm = p.state !== 'walk';
  return (
    <g>
      <PixelSprite
        art={PATRON_ROWS[p.look] ?? PATRON_ROWS[0]!}
        colors={patronColors(p.look, color)}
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

/** The MISSES panel (cc2.py's `misses`): a broken red mug for each miss, as many as end the shift. */
function MissesPanel({ misses, most }: { misses: number; most: number }) {
  const { x, y } = MISSES_AT;
  const w = missesWidth(most);
  return (
    <g>
      <PixelSprite art={rrectRows(w, 22, 3)} colors={PANEL} x={x} y={y} />
      <text
        x={x + w / 2}
        y={y + 6.5}
        fontSize={4}
        textAnchor="middle"
        fill={g(1)}
        fontFamily={FONT}
      >
        MISSES
      </text>
      {Array.from({ length: most }, (_, k) => (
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

/** Whether the walk bobs a hiker up a pixel now. */
const bobOf = (game: CocoaCounterState, reduced: boolean): number =>
  (game.dir.x !== 0 || game.dir.y !== 0 || game.goal !== null) && !reduced
    ? Math.floor(game.time * 8) % 2
    : 0;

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

/**
 * The tray over the hiker's head (53, section 18): a plank with a place for
 * each mug it holds, the mugs on it in the order they were taken, left to
 * right, each kind's symbol over its mug, and the arrow over the one that
 * goes next.
 */
function OverheadTray({ game, bob }: { game: CocoaCounterState; bob: number }) {
  const left = plankLeft(game.x, game.trayMax);
  const y = Math.round(game.y) - bob;
  return (
    <g>
      <PixelSprite
        art={rrectRows(plankWidth(game.trayMax), 3, 1)}
        colors={PLANK}
        x={left}
        y={y + OVERHEAD.plank}
      />
      {game.tray.map((kind, k) => {
        const x = left + 1 + k * OVERHEAD.slot;
        return (
          <g key={k}>
            <PixelSprite art={MUG_ROWS} colors={MUG_COLORS} x={x} y={y + OVERHEAD.mug} />
            <Kind kind={kind} x={x} y={y + OVERHEAD.kind} />
          </g>
        );
      })}
      {game.tray.length > 0 && (
        <PixelSprite art={ARROW_ROWS} colors={{ a: g(1) }} x={left + 2} y={y + OVERHEAD.arrow} />
      )}
    </g>
  );
}

/** The E key beside the hiker's head (the tray is over it) when E would do something there. */
function KeyCap({ game }: { game: CocoaCounterState }) {
  const right = Math.round(game.x) + 9;
  const x = right + KEY_CAP.w < 320 ? right : Math.round(game.x) - 9 - KEY_CAP.w;
  const y = Math.round(game.y) - 30;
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

/** The chef (Tier IV and up): his hat, mustache and apron, his feet at his (x, y). */
function ChefSprite({ chef, bob }: { chef: Chef; bob: number }) {
  return (
    <g>
      <title>Chef</title>
      <PixelSprite
        art={CHEF_ROWS}
        colors={CHEF_COLORS}
        x={Math.round(chef.x) - CHEF_W / 2}
        y={Math.round(chef.y) - CHEF_H - bob}
        flip={chef.facing < 0}
      />
    </g>
  );
}

/** The results board: its width, a row for each hiker, and the padding round them. */
const BOARD = { w: 150, row: 13, pad: 5 } as const;

/** When the shift ends: {NAME} SERVED {n} for each hiker, in their color, with their prize steps. */
function Results({ game, hikers }: { game: CocoaCounterState; hikers: readonly MinigameHiker[] }) {
  const h = BOARD.pad * 2 + BOARD.row * hikers.length - 2;
  const x = Math.round(160 - BOARD.w / 2);
  const y = Math.round(118 - h / 2);
  return (
    <g>
      <PixelSprite art={rrectRows(BOARD.w, h, 3)} colors={PANEL} x={x} y={y} />
      {hikers.map((hk, k) => {
        // (In pass and play, the player's: their hikers count together.)
        const n = teamServed(game, hk.id);
        const steps = stepOf(game, hk.id);
        const ry = y + BOARD.pad + k * BOARD.row;
        return (
          <g key={hk.id}>
            <rect
              x={x + 6}
              y={ry + 2}
              width={6}
              height={6}
              fill={hk.color}
              stroke={g(1)}
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            <text x={x + 16} y={ry + 8} fontSize={6} fill={g(1)} fontFamily={FONT}>
              {servedWords(hk.name, n)}
            </text>
            {Array.from({ length: STEPS }, (_, s) => (
              <PixelSprite
                key={s}
                art={MUG_ROWS}
                colors={s < steps ? MUG_COLORS : MUG_GHOST}
                x={x + BOARD.w - 30 + s * 8}
                y={ry + 2}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

export function CocoaCounter({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coopOwners = useCoopOwners();
  const seats = useSeats();
  const [all, setGame] = useFed('all', () => {
    const options = {
      tier,
      ...(typeof settings.holds === 'number' ? { holds: settings.holds } : {}),
      ...(typeof settings.trayMax === 'number' ? { trayMax: settings.trayMax } : {}),
      ...(typeof settings.time === 'number' ? { time: settings.time } : {}),
      pool: resourcePool(settings),
      extraLives: extraLivesOf(settings),
    };
    const order = hikers.map((h) => h.id);
    return still
      ? stillGame(options, order, seed)
      : // Pass and play (72, section 7.3): the shift split between the players.
        newCocoaCounter(
          { ...options, ...(coopOwners ? { coop: coopOwners } : {}), ...(seats ? { seats } : {}) },
          order,
          seed,
        );
  });
  const shared = useShared(all, setGame, COCOA_COUNTER_RULES, speedOf(settings));
  const { act } = shared;
  const say = useHeldAct(shared);
  // Online: the kitchen with this player's own hiker. (One with no hikers in it watches the first player's.)
  const inIt = !all.servers || !!all.servers[shared.me];
  const shownSeat = inIt ? shared.me : Number(Object.keys(all.servers!)[0]);
  const game = useMemo(() => viewOf(all, shownSeat), [all, shownSeat]);
  const others = viewsOf(all).filter((v) => v.server !== game.server);
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  // Pass and play: the other player's hikers wait, dimmed, after the part's (72, section 7.3).
  const run = game.coop;
  const waiting = (id: string) => !inPart(run, id);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over && inIt;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  // Phone mode (60, section 8): the WALK stick holds the arrows, MUG holds E.
  const phone = usePhoneInput(PHONE, { active: hikers.find((h) => h.id === game.server) });
  // MOVE: TAP (64-touch-reworks.md, section 6): taps, swipes and holds; swipes and holds
  // reach the game from the strips too (`screen`).
  const tapPick = phone.on && phone.choice === 'tap';
  // The swipes made on the way to a spot, for the arrival, and the finger holding still.
  const kept = useRef<readonly Way[]>([]);
  const holder = useRef<number | null>(null);
  // A mug onto the tray clinks, one slid off it slides (as E's do, from the frame on screen).
  const mugSound = (before: CocoaCounterState, after: CocoaCounterState) => {
    if (after.tray.length > before.tray.length) mgSfx('infoboard.clink', { volume: 0.6 });
    else if (after.mugs.length > before.mugs.length) mgSfx('shuffle.slide');
  };
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && tapPick,
    {
      // A tap that picks something walks there, and clears the swipes kept for the last spot.
      onTap(at) {
        if (!tapTarget(game, at.x, at.y)) return;
        kept.current = [];
        const a = tapAct(game, at);
        if (a) act(a);
      },
      onSwipe(way) {
        if (onTheWay(game)) {
          kept.current = keepSwipe(kept.current, way);
          return;
        }
        mugSound(game, swipeAt(game, way));
        const a = swipeAct(way);
        if (a) act(a);
      },
      onHold(_at, finger) {
        holder.current = finger;
      },
      onUp(_at, finger) {
        if (holder.current !== finger) return;
        holder.current = null;
        act('release');
      },
    },
    4,
    true,
  );
  const tapLive = running && tapPick && !demo;
  // On arrival, the swipes kept on the way, in order.
  useEffect(() => {
    if (!tapLive || onTheWay(game) || !kept.current.length) return;
    const ways = kept.current;
    kept.current = [];
    mugSound(game, doKept(game, ways));
    for (const way of ways) {
      const a = swipeAct(way);
      if (a) act(a);
    }
  }, [tapLive, game, act]);
  // Gestures off (the shift's end): nothing kept, no finger holding.
  useEffect(() => {
    if (tapLive) return;
    kept.current = [];
    holder.current = null;
  }, [tapLive]);
  // A finger held still at a dry brewer holds E while it's down.
  useFixedLoop(
    !still && !game.over && !shared.on,
    setGame,
    tapLive ? (s, dt) => tick(holder.current === null ? s : holdBrew(s), dt) : tick,
  );
  // (Online as the game moves on, and only a change is sent.)
  useEffect(() => {
    if (!shared.on || !tapLive || holder.current === null) return;
    const brew = eDoes(game) === 'brew';
    if (brew !== game.holding) act(brew ? 'press' : 'release');
  }, [shared.on, tapLive, game, act]);
  useReportOnce(all, still, onDone, result);
  useSeatBots(shared, all, all.over, cocoaSeatBot);
  const colorOf = (id: string) => hikers.find((h) => h.id === id)?.color ?? g(5);

  // E: takes a mug or slides one (the sound from the frame on screen).
  const pressDown = () => {
    mugSound(game, press(game));
    act('press');
  };
  const letGo = () => act('release');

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
    act({ walk: [sx, sy] });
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
  // Keys let go while the window was elsewhere don't stay held.
  useEffect(() => {
    const clear = () => {
      held.current.clear();
      act({ walk: [0, 0] });
      act('release');
    };
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, [act]);

  // A touch screen on a computer: a finger on the floor walks the hiker there (a drag keeps
  // them following it). On a phone the WALK stick walks.
  const finger = useRef<number | null>(null);
  const pointAt = (e: ReactPointerEvent) => {
    const { x, y } = toScene(sceneRef.current, e.clientX, e.clientY);
    return { to: { x, y } };
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!running || demo || phone.on || e.pointerType === 'mouse') return;
    e.preventDefault();
    finger.current = e.pointerId;
    act(pointAt(e));
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!running || demo || finger.current !== e.pointerId) return;
    (shared.on ? say : act)(pointAt(e));
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (finger.current === e.pointerId) finger.current = null;
  };

  useDemoBot(demo && running, game, cocoaCounterBot, (a: CocoaAction) => {
    // TAP's demo (64-touch-reworks.md, section 13): a tap ring where the bot taps a brewer or
    // a counter (or holds at a dry brewer), and a swipe arrow as it takes (down) or slides (left).
    if (tapPick && a !== 'release') {
      if (a === 'press') {
        const does = eDoes(game);
        if (does === 'take' || does === 'slide')
          phone.mark({
            kind: 'swipe',
            x: game.x,
            y: game.y,
            way: does === 'take' ? 'down' : 'left',
          });
        else if (does === 'brew') phone.mark({ kind: 'tap', x: game.x, y: game.y });
      } else {
        const spot = game.spots[a.to];
        if (spot) phone.mark({ kind: 'tap', x: spot.x, y: spot.y });
      }
    }
    act(a);
  });

  // Sounds: someone warmed up; a hiker reached a prize step; a mug broke or
  // someone got cold; a batch is done.
  // The sip only when someone's served more, never in a still (76, section 6).
  const total = servedAll(game);
  const lastTotal = useRef(total);
  useEffect(() => {
    if (wentUp(lastTotal.current, total, still)) mgSfx('item.drink', { volume: 0.7 });
    lastTotal.current = total;
  }, [total, still]);
  const steps = game.order.map((id) => stepOf(game, id)).join('');
  const lastSteps = useRef(steps);
  useEffect(() => {
    if (!still && [...steps].some((c, k) => c > (lastSteps.current[k] ?? '0')))
      mgSfx('mg.point', { volume: 0.7 });
    lastSteps.current = steps;
  }, [steps, still]);
  const lastMiss = game.misses.at(-1);
  const missHeard = useRef(lastMiss);
  useEffect(() => {
    if (!still && lastMiss && lastMiss !== missHeard.current)
      mgSfx(lastMiss.why === 'mug' ? 'item.break' : 'mg.miss');
    missHeard.current = lastMiss;
  }, [lastMiss, still]);
  const full = game.brewers.map((b) => (b.fill > 0 ? '1' : '0')).join('');
  const lastFull = useRef(full);
  useEffect(() => {
    if (!still && [...full].some((c, k) => c === '1' && lastFull.current[k] === '0'))
      mgSfx('mg.pop', { volume: 0.6 });
    lastFull.current = full;
  }, [full, still]);

  const server = hikers.find((h) => h.id === game.server) ?? hikers[0];
  const boosted = viewsOf(all).map(boostedBrewer);
  const hikerBob = bobOf(game, reduced);
  const chefBob = game.chef && game.chef.wait <= 0 && !reduced ? Math.floor(game.time * 6) % 2 : 0;
  const phase = reduced ? 0 : Math.floor(game.time * 3) % 2;
  const shown = !!server;
  const does = eDoes(game);
  // On a phone MUG lights where E would do something (in place of the E cap).
  const mugLit = running && !!does;
  useEffect(() => {
    phone.show('mug', { lit: mugLit });
  }, [phone, mugLit]);
  // The pop-up's demo on a phone: the WALK knob leans the way the bot walks.
  const shownAt = useRef({ x: game.x, y: game.y });
  useEffect(() => {
    if (!demo || !phone.on) return;
    const dx = game.x - shownAt.current.x;
    const dy = game.y - shownAt.current.y;
    shownAt.current = { x: game.x, y: game.y };
    const len = Math.hypot(dx, dy);
    phone.mirror('walk', len > 1e-3 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 });
  }, [demo, phone, game.x, game.y]);
  // The brewers, the chef and the hikers, back to front by where their feet are.
  const standing = [
    ...game.brewers.map((b) => ({
      base: (BREWER_AT[b.kind]?.y ?? 0) + BREWER_H,
      node: (
        <BrewerSprite
          key={`b${b.kind}`}
          b={b}
          holds={game.holds}
          boosted={boosted.includes(b.kind)}
          phase={phase}
        />
      ),
    })),
    ...(game.chef
      ? [{ base: game.chef.y, node: <ChefSprite key="chef" chef={game.chef} bob={chefBob} /> }]
      : []),
    ...others.map((v) => ({
      base: v.y,
      node: (
        <g key={v.server} opacity={SEE_THROUGH}>
          <Server game={v} color={colorOf(v.server ?? '')} bob={bobOf(v, reduced)} />
        </g>
      ),
    })),
    ...(shown
      ? [
          {
            base: game.y,
            node: <Server key="hiker" game={game} color={server.color} bob={hikerBob} />,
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
      meter={
        run && run.parts.length > 1
          ? {
              // Pass and play: cut into the players' parts, filling as it goes, no seconds (72, section 7.3).
              label: `SERVED ${total}`,
              value: 0,
              body: <CoopTimerBar run={run} at={game.shiftSec - game.clock} />,
            }
          : {
              label: `SERVED ${total} · ${clock(game.clock)}`,
              value: game.shiftSec > 0 ? Math.max(0, game.clock) / game.shiftSec : 0,
              live: !still && !game.shiftOver,
            }
      }
      hint={
        phone.on
          ? hintFor(PHONE, phone.choice)
          : 'WASD MOVES · E: TAKE A MUG, HOLD TO BREW, SLIDE A MUG'
      }
      hikers={partFirst(run, game.order).map(byId)}
      word={(id) => `SERVED ${teamServed(game, id)}`}
      waiting={waiting}
      extra={(id) => (
        <Squares total={STEPS} lit={stepOf(game, id)} label="Prizes" color={colorOf(id)} />
      )}
      active={game.over ? undefined : game.server}
      {...(tapPick ? touch : { onPointerDown, onPointerMove, onPointerUp })}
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
                  color={colorOf(p.owner)}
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
        {/* The panel hangs on the wall: the hiker, the chef, the tray and the E key go in front. */}
        <MissesPanel misses={missesNow(game)} most={game.missesMax} />
        {standing.map((x) => x.node)}
        {game.brewers.map((b) => (
          <BrewRing key={b.kind} b={b} boosted={boosted.includes(b.kind)} />
        ))}
        {others.map((v) => (
          <g key={v.server} opacity={SEE_THROUGH}>
            <OverheadTray game={v} bob={bobOf(v, reduced)} />
          </g>
        ))}
        {shown && <OverheadTray game={game} bob={hikerBob} />}
        {shown && does && !phone.on && <KeyCap game={game} />}
        {game.shiftOver && <Results game={game} hikers={hikers} />}
      </Scene>
    </GameShell>
  );
}
