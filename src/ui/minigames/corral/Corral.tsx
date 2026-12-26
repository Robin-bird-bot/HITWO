/**
 * Corral on the GPS (48-hikers-games-and-gallery.md, section 9.8): a meadow
 * from above. Roped-off ground turns to pasture; the rope being laid is a
 * dark line; the elk bounds about the open meadow. On a phone
 * (60-phone-controls.md, section 8), the WALK stick, four ways; or MOVE:
 * SWIPE (64-touch-reworks.md, section 7), swipes anywhere and a tap to stop.
 *
 * The look (50-gallery-mode-fixes-and-new-looks.md, section 10): a fenced
 * meadow in the pines, trampled grass for the roped-off ground, the rope
 * with its stakes, a proper elk and fox, and the mock-ups' chunky hiker.
 *
 * After a catch (57-minigame-changes.md, section 5): `READY…` over the next
 * hiker while the foxes wait.
 *
 * Online (88-minigames-online.md, section 3) every player has a hiker out at
 * once: the others and their ropes are see-through. A player whose hikers
 * have all been caught watches the rest.
 */
import { useEffect, useId, useMemo, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { corralBot, corralSeatBot } from '../../../minigames/corral/bot';
import {
  COLS,
  CORRAL_RULES,
  newCorral,
  result,
  ROWS,
  share,
  tick,
  viewOf,
  type CorralState,
  type Dir,
} from '../../../minigames/corral/logic';
import { speedOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { SEE_THROUGH, useSeats } from '../onlinePlay';
import { usePhoneInput } from '../phone';
import { usePlayerTouch } from '../phone/playTouch';
import { hintFor } from '../phone/scheme';
import { DIR_VECTOR } from '../berryPatch/phoneBerryPatch';
import { DIR_WAY } from '../phone/markShapes';
import {
  CORRAL_INPUT,
  CORRAL_PHONE,
  corralEarly,
  corralSwipe,
  type CorralInput,
} from './phoneCorral';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useSeatBots, useShared } from '../useShared';
import { wentUp } from '../wentUp';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelLayer } from '../shell/PixelLayer';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet, pxPath } from '../shell/pixelPlacement';
import {
  CELL,
  claimedEdge,
  CORRAL_ART,
  ELK,
  ELK_COLORS,
  FOX,
  FOX_COLORS,
  ropeLine,
  ROPE_COLORS,
  ROPER_SCALE,
  trampled,
  trampledRects,
  X0,
  Y0,
} from './corralArt';
import { useFed } from '../fed';

const CR = BALANCE.minigames.corral;
const KEY_DIR: Readonly<Record<string, Dir>> = {
  ArrowUp: 0,
  w: 0,
  ArrowRight: 1,
  d: 1,
  ArrowDown: 2,
  s: 2,
  ArrowLeft: 3,
  a: 3,
};

function Rope({ line }: { line: ReturnType<typeof ropeLine> }) {
  return (
    <g shapeRendering="crispEdges">
      <path d={pxPath(line.shade)} fill={ROPE_COLORS.shade} />
      <path d={pxPath(line.light)} fill={ROPE_COLORS.light} />
      <path d={pxPath(line.dark)} fill={ROPE_COLORS.dark} />
      <path d={pxPath(line.stakes)} fill={ROPE_COLORS.stake} />
    </g>
  );
}

export function Corral({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [all, setGame] = useFed('all', () =>
    newCorral(
      { tier, ...(seats ? { seats } : {}) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(all, setGame, CORRAL_RULES, speedOf(settings));
  // Online: the meadow with this player's own hiker. (One with no hikers in it watches the first player's.)
  const inIt = !all.ropers || !!all.ropers[shared.me];
  const shownSeat = inIt ? shared.me : Number(Object.keys(all.ropers!)[0]);
  const game = useMemo(() => viewOf(all, shownSeat), [all, shownSeat]);
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over && inIt;
  const demo = useDemoMode();
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode: the WALK stick holds the arrows; the demo moves its knob as the bot walks.
  const phone = usePhoneInput(CORRAL_PHONE, who ? { active: byId(who) } : {});
  // MOVE: SWIPE (64-touch-reworks.md, section 7): swipes and taps anywhere, the strips too.
  const swipe = phone.on && phone.choice === 'swipe';
  const swiped = (way: Parameters<typeof corralSwipe>[1]) => {
    const next = corralSwipe(game, way);
    if (next !== game) shared.act({ hold: next.held });
  };
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && swipe,
    {
      onSwipe: swiped,
      onTap: () => swiped('tap'),
    },
    4,
    true,
  );
  // On a phone a turn pushed a moment early still counts (63-phone-patch.md,
  // section 9.4): the way held goes through `corralEarly`, each frame and as
  // it changes. A swipe holds its way in the game itself.
  const early = phone.on && !demo && !swipe;
  const heldWay = useRef<Dir | null>(null);
  const input = useRef<CorralInput>(CORRAL_INPUT);
  const give = (s: CorralState): CorralState => {
    const e = corralEarly(s, input.current, heldWay.current);
    input.current = e.input;
    return e.state;
  };
  useFixedLoop(
    !still && !all.over && !shared.on,
    setGame,
    early ? (s, dt) => tick(give(s), dt) : tick,
  );
  useReportOnce(all, still, onDone, result);
  // Online the early turns are asked as the game moves on, and only a new way is sent.
  const giveOnline = () => {
    const next = give(game);
    if (next !== game) shared.act({ hold: next.held });
  };
  useEffect(() => {
    if (shared.on && early && running) giveOnline();
  });
  // Nothing counts before it starts for everyone: a key held since then does now.
  const started = shared.on && all.time > 0;
  const giveHeld = useRef(() => {});
  useEffect(() => {
    giveHeld.current = () => {
      if (running && !early && heldWay.current !== null) shared.act({ hold: heldWay.current });
    };
  });
  useEffect(() => {
    if (started) giveHeld.current();
  }, [started]);

  useKeys(
    running,
    (k) => {
      const d = KEY_DIR[k];
      if (d === undefined) return false;
      heldWay.current = d;
      if (!early) shared.act({ hold: d });
      else if (shared.on) giveOnline();
      else setGame(give);
      return true;
    },
    (k) => {
      const d = KEY_DIR[k];
      if (d === undefined) return;
      if (heldWay.current === d) heldWay.current = null;
      if (!early) shared.act({ drop: d });
      else if (shared.on) giveOnline();
      else setGame(give);
    },
  );
  // SWIPE's demo (64-touch-reworks.md, section 13): a swipe arrow from the hiker as the bot
  // turns, and a tap ring as it stops.
  const demoWay = useRef<Dir | null | undefined>(undefined);
  useDemoBot(demo && running, game, corralBot, (d) => {
    phone.mirror('walk', d === null ? { x: 0, y: 0 } : DIR_VECTOR[d]!);
    if (swipe && d !== demoWay.current) {
      const x = X0 + (game.hiker.x + 0.5) * CELL;
      const y = Y0 + (game.hiker.y + 0.5) * CELL;
      phone.mark(d === null ? { kind: 'tap', x, y } : { kind: 'swipe', x, y, way: DIR_WAY[d]! });
    }
    demoWay.current = d;
    shared.act({ hold: d });
  });
  // Online, it also plays for someone who's gone.
  useSeatBots(shared, all, all.over, (s, seat, mem) => {
    const d = corralSeatBot(s, seat, mem);
    return d === s.ropers?.[seat]?.held ? null : { hold: d };
  });

  // Counts sound only when they go up, never in a still (76, section 6).
  const caught = game.caught.length;
  const caughtHeard = useRef(caught);
  useEffect(() => {
    if (wentUp(caughtHeard.current, caught, still)) mgSfx('rope.join', { rate: 0.6 });
    caughtHeard.current = caught;
  }, [caught, still]);
  const claimed = game.claimed;
  const claimedHeard = useRef(claimed);
  useEffect(() => {
    if (wentUp(claimedHeard.current, claimed, still)) mgSfx('rope.join');
    claimedHeard.current = claimed;
  }, [claimed, still]);

  const name = who ? byId(who).name.toUpperCase() : '';
  const snapped = game.time - game.snapAt < 1.2;
  const pct = Math.round(share(game) * 100);
  // The roped-off ground, trampled, with the old rope line round it.
  const ground = useMemo(() => {
    const t = trampled(game.cells);
    return { fill: pxPath(trampledRects(t)), edge: pxPath(claimedEdge(game.cells, t)) };
  }, [game.cells]);
  const rope = ropeLine(game.ropeFrom, game.rope);
  const trampledId = `corral-trampled-${useId().replace(/:/g, '')}`;
  // The elk faces where it's going (the sprite faces left).
  const e = game.elk;
  const elkX = Math.round(X0 + e.x * CELL - ELK[0]!.length / 2);
  const elkY = Math.round(Y0 + e.y * CELL - ELK.length / 2);
  const roper = game.hiker;
  const standing = ({ x, y }: { x: number; y: number }) =>
    chunkyByFeet(X0 + (x + 0.5) * CELL, Y0 + (y + 1) * CELL, ROPER_SCALE);
  const roperAt = standing(roper);
  // Online: the others' hikers and ropes.
  const others = Object.entries(all.ropers ?? {}).flatMap(([seat, o]) => {
    const id = current(o.turns);
    if (Number(seat) === shownSeat || !id || !playing(o.turns)) return [];
    return [{ seat, id, at: standing(o.hiker), rope: ropeLine(o.ropeFrom, o.rope) }];
  });
  const turnsOf = (id: string) =>
    Object.values(all.ropers ?? {}).find((o) => o.turns.order.includes(id))?.turns ?? game.turns;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CORRAL"
      tier={tier}
      meter={{
        label: `ROPED OFF ${pct}% / ${Math.round(CR.tiers[tier].need * 100)}%`,
        value: Math.min(1, share(game) / CR.tiers[tier].need),
      }}
      hint={
        phone.on
          ? hintFor(CORRAL_PHONE, phone.choice)
          : 'WALK THE FENCE, STEP OFF TO LAY ROPE, AND MEET THE FENCE AGAIN. KEEP IT FROM THE ELK.'
      }
      banner={
        snapped && !game.over
          ? 'THE ROPE SNAPPED!'
          : !game.over && who && !playing(game.turns)
            ? `${name}, YOUR TURN`
            : null
      }
      hikers={hikers}
      word={(id) => turnWord(turnsOf(id), id)}
      active={game.over ? undefined : who}
      {...touch}
    >
      <Scene>
        <defs>
          {/* Trampled grass: the mock-up's dots, every other one shifted, on darker grass. */}
          <pattern
            id={trampledId}
            patternUnits="userSpaceOnUse"
            x={X0}
            y={Y0}
            width={CELL}
            height={CELL * 2}
          >
            <rect width={CELL} height={CELL * 2} fill={g(6)} />
            <rect x={2} y={0} width={1} height={1} fill={g(5)} />
            <rect x={0} y={CELL} width={1} height={1} fill={g(5)} />
          </pattern>
        </defs>
        {/* The woods and the meadow. */}
        <PixelLayer href={CORRAL_ART.background} width={320} height={240} />
        {/* The roped-off ground. */}
        <g shapeRendering="crispEdges">
          <path d={ground.fill} fill={`url(#${trampledId})`} />
          <path d={ground.edge} fill={g(2)} />
        </g>
        {/* The fence. */}
        <PixelLayer href={CORRAL_ART.fence} width={320} height={240} />
        {/* The rope being laid, staked where it turns. */}
        {others.map((o) => (
          <g key={o.seat} opacity={SEE_THROUGH}>
            <Rope line={o.rope} />
          </g>
        ))}
        <Rope line={rope} />
        {/* The elk. */}
        <PixelSprite art={ELK} colors={ELK_COLORS} x={elkX} y={elkY} flip={e.vx > 0} />
        {game.foxes.map((f, k) => (
          <PixelSprite
            key={k}
            art={FOX}
            colors={FOX_COLORS}
            x={X0 + (f.x + 0.5) * CELL - FOX[0]!.length / 2}
            y={Y0 + (f.y + 0.5) * CELL - FOX.length / 2}
            flip={f.dir === 1}
          />
        ))}
        {others.map((o) => (
          <g key={o.seat} opacity={SEE_THROUGH}>
            <PixelHiker hiker={byId(o.id)} x={o.at.x} y={o.at.y} scale={ROPER_SCALE} />
          </g>
        ))}
        {who && playing(game.turns) && (
          <PixelHiker hiker={byId(who)} x={roperAt.x} y={roperAt.y} scale={ROPER_SCALE} />
        )}
        {who && playing(game.turns) && game.grace > 0 && (
          <text
            data-corral-ready
            x={Math.max(X0 + 14, Math.min(X0 + COLS * CELL - 14, X0 + (roper.x + 0.5) * CELL))}
            y={Math.max(Y0 - 2, roperAt.y - 2)}
            fontSize={7}
            textAnchor="middle"
            fill={g(1)}
            stroke={g(9)}
            strokeWidth={2}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            READY…
          </text>
        )}
        {game.over && (
          <text
            x={160}
            y={Y0 + ROWS * CELL + 14}
            fontSize={7}
            textAnchor="middle"
            fill={game.won ? g(1) : RED}
            fontFamily="var(--font-pixel)"
          >
            {game.won ? 'THE ELK IS CORRALLED!' : 'THE ELK RAN FREE'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
