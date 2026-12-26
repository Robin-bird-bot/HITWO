/**
 * Pile Jump on the GPS (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.3; mock-ups `docs/mockups/dec6-evening/pile-jump.png` and
 * `cliff-dive.png`): one hiker at a time jumps off the ledge and falls down
 * the shaft between the cliff and the trees. The camera follows them down;
 * the DOWN meter and the gauge on the right edge show how far is left. A D
 * or ← → (the STEER stick on a phone: 60-phone-controls.md, section 8)
 * steer, with a little drift. Branches and birds
 * cost a heart; land in the leaf pile, marked by an arrow as it comes into
 * view. The birds stay in the shaft, each flying its pattern at its own
 * depth (53-dec-7-fixes-games-and-dodge-weather.md, section 14).
 *
 * The Cliff Dive skin (`settings.skin`): rock walls with outcrops, gulls,
 * and the deep water between the rocks at the bottom.
 */
import { useEffect, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { playFor, pileJumpBot } from '../../../minigames/pileJump/bot';
import { ghostOf, lieOf, SINK, UNDER_SEC } from '../../../minigames/pileJump/ghost';
import {
  birdAt,
  birdClock,
  cameraAbove,
  gustAt,
  newPileJump,
  obstacleSpan,
  result,
  steer,
  tick,
  type Obstacle,
  type PileJumpOptions,
  type PileJumpState,
  type PileSkin,
} from '../../../minigames/pileJump/logic';
import { extraLivesOf } from '../../../minigames/customMods';
import { LEAF_ROWS, type LeafKind } from '../../../minigames/leafSearch/shapes';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import type { MinigameSettings } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { Ghosts } from '../Ghosts';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { PILE_JUMP_PHONE } from './phonePileJump';
import { hintFor } from '../phone/scheme';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { chunkyByFeet } from '../shell/pixelPlacement';
import { ellipseRows, rrectRows } from '../shell/pixelShapes';
import { SKIN } from '../shell/pixelSprites';
import { useFrameSounds, type FrameSound } from '../sound';
import {
  ARROW_DOWN,
  BIRD,
  cliffWalls,
  GULL,
  hash01,
  STEER_LEFT,
  STEER_RIGHT,
  treeWalls,
} from './art';
import { useFed } from '../fed';

const PJ = BALANCE.minigames.pileJump;
const CAM = PJ.camera;
const { left: L, right: R } = PJ.shaft;
/** Pile Jump's tree trunks, either side of the shaft (the mock-up's). */
const TRUNKS = [
  { x: L - 10, w: 10 },
  { x: R, w: 12 },
] as const;
const LEAF_KINDS: readonly LeafKind[] = ['maple', 'oak', 'long'];

/** The words (52-game-text.md; the landing words are Claude's; the phone's hint is 59-60-game-text.md's). */
const WORDS: Readonly<
  Record<PileSkin, { name: string; hint: string; phone: string; missed: string }>
> = {
  pile: {
    // Pile Jump until Dec 11 (62, section 2).
    name: 'PILE DIVE',
    hint: 'A D OR ← → TO STEER · LAND IN THE PILE',
    phone: 'STICK STEERS · LAND IN THE PILE',
    missed: 'MISSED THE PILE!',
  },
  cliffDive: {
    name: 'CLIFF DIVE',
    hint: 'A D OR ← → TO STEER · LAND IN THE DEEP WATER',
    phone: 'STICK STEERS · LAND IN THE DEEP WATER',
    missed: 'MISSED THE DEEP WATER!',
  },
};

const num = (s: MinigameSettings, id: string): number | undefined =>
  typeof s[id] === 'number' ? (s[id] as number) : undefined;

/** The game's settings: the testing tab's overrides. */
function pileJumpOptions(settings: MinigameSettings): PileJumpOptions {
  const target = num(settings, 'target');
  const screens = num(settings, 'screens');
  const fall = num(settings, 'fall');
  const hearts = num(settings, 'hearts');
  const gusts = settings.gusts;
  return {
    tier: tierOf(settings),
    skin: settings.skin === 'cliffDive' ? 'cliffDive' : 'pile',
    ...(target !== undefined ? { target } : {}),
    ...(screens !== undefined ? { screens } : {}),
    ...(fall !== undefined ? { fall } : {}),
    ...(hearts !== undefined ? { hearts } : {}),
    ...(gusts === 'on' || gusts === 'off' ? { gusts: gusts as 'on' | 'off' } : {}),
    extraLives: extraLivesOf(settings),
  };
}

/** A branch with autumn leaves along it, from its trunk. */
function Branch({ o, sy }: { o: Obstacle; sy: number }) {
  const span = obstacleSpan(o);
  const n = Math.max(1, Math.floor((span.to - span.from - 4) / 9));
  return (
    <g>
      <rect x={span.from} y={sy - 2} width={span.to - span.from} height={4} fill={g(2)} />
      <rect x={span.from} y={sy - 2} width={span.to - span.from} height={1} fill={g(3)} />
      {Array.from({ length: n }, (_, k) => {
        const lx = o.side === 'left' ? span.to - 9 - k * 9 : span.from + k * 9;
        const shade = [6, 7, 8][k % 3]!;
        return (
          <PixelSprite
            key={k}
            art={LEAF_ROWS[LEAF_KINDS[k % 2]!]}
            colors={{ a: g(shade - 3), b: g(shade), c: g(shade - 4) }}
            x={lx}
            y={sy - 6 + (k % 2) * 4}
            flip={k % 2 === 1}
          />
        );
      })}
    </g>
  );
}

/** A rock outcrop's rows: how far each 2-unit row stops short of the tip (flat on top, tapering under). */
const OUTCROP_ROWS = [6, 2, 0, 0, 3, 8] as const;

/** A rock outcrop from its wall (from behind the wall's face), with a grass tuft. */
function Outcrop({ o, sy }: { o: Obstacle; sy: number }) {
  const span = obstacleSpan(o);
  const back = 16;
  const rows = OUTCROP_ROWS.map((short, k) => {
    const y = sy - 6 + k * 2;
    return o.side === 'left'
      ? { x: span.from - back, y, w: span.to - short - (span.from - back) }
      : { x: span.from + short, y, w: span.to + back - (span.from + short) };
  });
  const tip = (r: { x: number; w: number }) => (o.side === 'left' ? r.x + r.w - 1 : r.x);
  const tuft = o.side === 'left' ? span.to - 14 : span.from + 4;
  return (
    <g>
      {rows.map((r, k) => (
        <rect key={k} x={r.x} y={r.y} width={r.w} height={2} fill={g(2)} />
      ))}
      {rows.map((r, k) => (
        <rect key={`t${k}`} x={tip(r)} y={r.y} width={1} height={2} fill={g(1)} />
      ))}
      <rect x={rows[5]!.x} y={sy + 5} width={rows[5]!.w} height={1} fill={g(1)} />
      <rect x={rows[0]!.x} y={sy - 6} width={rows[0]!.w} height={1} fill={g(4)} />
      <rect x={tuft} y={sy - 8} width={10} height={2} fill={g(5)} />
      <rect x={tuft + 2} y={sy - 10} width={2} height={2} fill={g(5)} />
      <rect x={tuft + 6} y={sy - 9} width={2} height={1} fill={g(5)} />
    </g>
  );
}

/** The bottom: the leaf pile on the ground, or the sea with its rocks and the deep water. */
function Bottom({ game, sy, seed }: { game: PileJumpState; sy: number; seed: number }) {
  const c = game.course;
  const w = c.target;
  const x0 = Math.round(c.targetX - w / 2);
  if (game.skin === 'cliffDive') {
    const rocks: { x: number; w: number }[] = [];
    for (let x = -10; x < 330; x += 30) {
      const rw = 22 + Math.round(hash01(x, seed) * 14);
      if (x + rw > x0 - 2 && x < x0 + w + 2) continue;
      rocks.push({ x, w: rw });
    }
    // The rocks just either side of the deep water.
    rocks.push({ x: x0 - 30, w: 30 }, { x: x0 + w, w: 30 });
    return (
      <g>
        <rect x={0} y={sy - 4} width={320} height={80} fill={g(5)} />
        {Array.from({ length: 54 }, (_, k) => (
          <rect key={k} x={k * 6} y={sy - 4 + (k % 2)} width={4} height={1} fill={g(9)} />
        ))}
        {rocks.map((r, k) => (
          <PixelSprite
            key={k}
            art={ellipseRows(r.w, 16)}
            colors={{ f: g(2), o: g(1) }}
            x={r.x}
            y={sy - 10}
          />
        ))}
        <PixelSprite art={ellipseRows(w, 12)} colors={{ f: g(3), o: g(9) }} x={x0} y={sy - 2} />
      </g>
    );
  }
  const leaves = Math.max(4, Math.floor(w / 4));
  return (
    <g>
      <rect x={0} y={sy + 12} width={320} height={80} fill={g(4)} />
      <rect x={0} y={sy + 12} width={320} height={1} fill={g(3)} />
      <PixelSprite art={ellipseRows(w, 26)} colors={{ f: g(5), o: g(3) }} x={x0} y={sy - 6} />
      {Array.from({ length: leaves }, (_, k) => {
        const shade = [6, 7, 8, 9][k % 4]!;
        return (
          <PixelSprite
            key={k}
            art={LEAF_ROWS[LEAF_KINDS[k % 3]!]}
            colors={{ a: g(shade - 3), b: g(shade), c: g(shade - 4) }}
            x={x0 + 2 + ((k * 17) % Math.max(1, w - 12))}
            y={sy - 8 + ((k * 5) % 14)}
            flip={k % 2 === 1}
          />
        );
      })}
    </g>
  );
}

export function PileJump({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () => {
    const s = newPileJump(
      pileJumpOptions(settings),
      hikers.map((h) => h.id),
      seed,
    );
    // The still: the first hiker on their way down.
    return still ? playFor(s, PJ.stillSec, seed) : s;
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef({ left: false, right: false });
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  const skin = game.skin;
  const words = WORDS[skin];
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  const update = () =>
    setGame((s) => steer(s, (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0)));
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = true;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = true;
      else return false;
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
  // A held key whose let-go never comes (the window lost focus) stops steering.
  useEffect(() => {
    if (!running) return;
    const clear = () => {
      held.current.left = false;
      held.current.right = false;
      setGame((s) => steer(s, 0));
    };
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, [running, setGame]);
  // Phone mode (60, section 8): the STEER stick holds ← and →, or (STEER:
  // BUTTONS, 63-phone-patch.md, section 12) ◀ STEER and STEER ▶ do; the demo
  // moves the knob or lights the button.
  const stepping = current(game.turns);
  const phone = usePhoneInput(
    PILE_JUMP_PHONE,
    stepping ? { active: hikers.find((h) => h.id === stepping) } : {},
  );
  useDemoBot(demo && running, game, pileJumpBot, (d) => {
    phone.mirror('steer', { x: d, y: 0 });
    phone.mirror('steerLeft', d < 0);
    phone.mirror('steerRight', d > 0);
    setGame((s) => steer(s, d));
  });
  // The jump's whoosh, a hit, a gust, and the landing.
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    if (a.stage === 'ready' && b.stage === 'fall') out.push('dodge.whoosh');
    if (b.lastHit && b.lastHit !== a.lastHit) out.push('mg.heartLost');
    if (
      b.stage === 'fall' &&
      a.stage === 'fall' &&
      gustAt(b.course, b.stageTime) !== 0 &&
      gustAt(a.course, a.stageTime) === 0
    )
      out.push('trails.gust');
    if (b.stage === 'landed' && a.stage !== 'landed') {
      if (b.outcome === 'made')
        out.push(
          ...(skin === 'cliffDive'
            ? ['crossing.splash']
            : ['pileJump.leafLand', ['scav.brush.forest', { volume: 0.6 }] as const]),
        );
      else out.push(b.outcome === 'missed' && skin === 'cliffDive' ? 'rocks.impact' : 'climb.fall');
    }
    return out;
  });

  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const c = game.course;
  // The camera follows the jumper down, a whole unit at a time, and stops at the
  // bottom. The faster the fall, the higher the jumper rides in the view.
  const above = cameraAbove(c.fall);
  const cam = Math.round(Math.max(-above, Math.min(c.depth - CAM.groundAt, game.y - above)));
  const sy = (y: number) => Math.round(y - cam + CAM.top);
  const viewFrom = cam - CAM.top - 10;
  const viewTo = cam + 240;
  const inView = (y: number, pad = 20) => y > viewFrom - pad && y < viewTo + pad;
  const flight = birdClock(game);
  const gust = game.stage === 'fall' ? gustAt(c, game.stageTime) : 0;
  const frame = reduced ? 0 : Math.floor(game.time * 6) % 2;
  const name = who ? byId(who).name.toUpperCase() : '';
  const jumping = who !== undefined && playing(game.turns);
  const waiting = game.turns.order.slice(game.turns.at + (jumping ? 1 : 0)).map(byId);
  const progress = Math.max(0, Math.min(1, game.y / c.depth));
  const groundY = sy(c.depth);
  const bob = reduced ? 0 : Math.round(Math.sin(game.time * 6) * 1.5);
  const landedWord =
    game.stage === 'landed'
      ? game.outcome === 'made'
        ? 'LANDED IT!'
        : game.outcome === 'out'
          ? 'OUT OF HEARTS!'
          : words.missed
      : '';
  const walls =
    skin === 'cliffDive' ? cliffWalls(Math.max(viewFrom, 0), viewTo, sy, L, R, seed) : null;
  const trees =
    skin === 'pile' ? treeWalls(Math.max(viewFrom, 0), viewTo, sy, PJ.ledge.h, TRUNKS) : null;

  // The jumper: standing on the ledge, falling with both arms up, or landed.
  const jumper = (() => {
    if (!jumping || !who) return null;
    const h = byId(who);
    const landedMade = game.stage === 'landed' && game.outcome === 'made';
    if (landedMade && skin === 'cliffDive' && game.stageTime > UNDER_SEC) return null;
    const feet = sy(game.y) + (landedMade ? SINK : 0);
    const p = chunkyByFeet(Math.round(game.x), feet, 1);
    const lie = lieOf(game);
    const blink = game.safe > 0 ? (reduced ? 0.6 : Math.floor(game.time * 10) % 2 ? 0.35 : 1) : 1;
    const armsUp = game.stage !== 'ready';
    return (
      <g
        opacity={blink}
        transform={lie ? `rotate(${lie} ${Math.round(game.x)} ${feet - 4})` : undefined}
      >
        <PixelHiker hiker={h} x={p.x} y={p.y} armUp={armsUp} />
        {armsUp && (
          <g shapeRendering="crispEdges">
            <rect x={p.x - 4} y={p.y + 4} width={3} height={8} fill={h.color} />
            <rect x={p.x - 4} y={p.y + 2} width={3} height={3} fill={SKIN} />
          </g>
        )}
        {game.stage === 'fall' && game.vy > 40 && (
          <g shapeRendering="crispEdges">
            {[0, 1, 2].map((k) => (
              <rect
                key={k}
                x={p.x + 2 + k * 5}
                y={p.y - 12 - (k % 2) * 4}
                width={1}
                height={6}
                fill={g(9)}
              />
            ))}
          </g>
        )}
        {game.stage === 'fall' && game.steer !== 0 && (
          <PixelSprite
            art={game.steer < 0 ? STEER_LEFT : STEER_RIGHT}
            colors={{ a: g(9) }}
            x={game.steer < 0 ? p.x - 18 : p.x + 22}
            y={p.y + 12}
          />
        )}
      </g>
    );
  })();

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name={words.name}
      tier={tier}
      meter={{ label: 'DOWN', value: progress, live: game.stage === 'fall' }}
      hint={phone.on ? (hintFor(PILE_JUMP_PHONE, phone.choice) ?? words.phone) : words.hint}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.hearts} lit={game.heartsLeft} label="Hearts" />
        ) : null
      }
    >
      <Scene>
        <g shapeRendering="crispEdges">
          {/* The sky (the coast's paler). */}
          <rect width={320} height={240} fill={g(skin === 'cliffDive' ? 8 : 7)} />
          {trees && (
            <g>
              <path d={trees.cliff} fill={g(3)} />
              <path d={trees.ledges} fill={g(2)} />
              <path d={trees.bits} fill={g(4)} />
              <path d={trees.trunk} fill={g(2)} />
              <path d={trees.bark} fill={g(1)} />
            </g>
          )}
          {walls && (
            <g>
              <path d={walls.rock} fill={g(3)} />
              <path d={walls.strata} fill={g(2)} />
              <path d={walls.edge} fill={g(1)} />
            </g>
          )}
          {/* The ledge at the top, where they jump from. */}
          {inView(0) && (
            <g>
              <rect x={0} y={sy(0)} width={PJ.ledge.right} height={PJ.ledge.h} fill={g(3)} />
              <rect x={0} y={sy(0)} width={PJ.ledge.right} height={2} fill={g(5)} />
              <rect x={PJ.ledge.right - 1} y={sy(0)} width={1} height={PJ.ledge.h} fill={g(1)} />
            </g>
          )}
          {/* Branches (outcrops) on screen. */}
          {c.obstacles
            .filter((o) => inView(o.y))
            .map((o, k) =>
              skin === 'cliffDive' ? (
                <Outcrop key={`${o.y}-${k}`} o={o} sy={sy(o.y)} />
              ) : (
                <Branch key={`${o.y}-${k}`} o={o} sy={sy(o.y)} />
              ),
            )}
          {/* Birds (gulls), each flying its pattern at its own depth. */}
          {c.birds
            .filter((b) => inView(b.y, 40))
            .map((b, k) => {
              const at = birdAt(b, flight);
              const gull = skin === 'cliffDive';
              const art = gull ? GULL[frame]! : BIRD[frame]!;
              const half = gull ? 9 : 7;
              return (
                <PixelSprite
                  key={k}
                  art={art}
                  colors={gull ? { a: g(1), b: g(9) } : { a: g(1), b: g(3) }}
                  x={Math.round(at.x) - half}
                  y={sy(at.y) - 4}
                  scale={2}
                  flip={at.face < 0}
                />
              );
            })}
          {inView(c.depth, 60) && <Bottom game={game} sy={groundY} seed={seed} />}
          {/* The marker over the target, as it comes into view. */}
          {groundY < 200 && (
            <PixelSprite
              art={ARROW_DOWN}
              colors={{ a: g(1) }}
              x={Math.round(c.targetX) - 7}
              y={groundY - 30 + bob}
              scale={2}
            />
          )}
          {/* The hikers waiting their turn, on the ledge. */}
          {inView(0) &&
            waiting.map((h, k) => {
              const p = chunkyByFeet(PJ.ledge.standX - 16 - k * 14, sy(0), 1);
              return <PixelHiker key={h.id} hiker={h} x={p.x} y={p.y} />;
            })}
          {/* Online, the others in the same shaft. */}
          <Ghosts
            mine={ghostOf(game)}
            nameAt={(o) => (inView(o.y) ? { x: o.x, y: sy(o.y) - 37 } : null)}
            draw={(o, color) => {
              const p = chunkyByFeet(Math.round(o.x), sy(o.y), 1);
              return (
                <g
                  transform={
                    o.tilt ? `rotate(${o.tilt} ${Math.round(o.x)} ${sy(o.y) - 4})` : undefined
                  }
                >
                  <PixelHiker hiker={{ color }} x={p.x} y={p.y} armUp={!!o.up} />
                </g>
              );
            }}
          />
          {jumper}
          {/* Landed in the pile: leaves fly up; in the water: a splash. */}
          {game.stage === 'landed' &&
            game.outcome === 'made' &&
            !reduced &&
            (skin === 'cliffDive' ? (
              <PixelSprite
                art={ellipseRows(
                  2 * Math.round(4 + game.stageTime * 10) + 1,
                  2 * Math.round(1.5 + game.stageTime * 2) + 1,
                  { fill: false },
                )}
                colors={{ o: g(9) }}
                x={Math.round(game.x) - Math.round(4 + game.stageTime * 10)}
                y={groundY - Math.round(1.5 + game.stageTime * 2)}
              />
            ) : (
              Array.from({ length: 6 }, (_, k) => {
                const t = Math.min(1, game.stageTime / 0.8);
                const dx = Math.round((k - 2.5) * 10 * t);
                const dy = Math.round(-30 * Math.sin(Math.PI * t) - k * 2 * t);
                const shade = [6, 7, 8][k % 3]!;
                return (
                  <PixelSprite
                    key={k}
                    art={LEAF_ROWS[LEAF_KINDS[k % 3]!]}
                    colors={{ a: g(shade - 3), b: g(shade), c: g(shade - 4) }}
                    x={Math.round(game.x) + dx - 4}
                    y={groundY - 10 + dy}
                  />
                );
              })
            ))}
          {/* A gust: wind lines streaming across. */}
          {gust !== 0 &&
            Array.from({ length: 6 }, (_, k) => {
              const run = reduced ? 0 : game.time * 240 * gust;
              const x = ((((run + k * 53) % 360) + 360) % 360) - 20;
              return (
                <rect key={k} x={Math.round(x)} y={40 + k * 25} width={14} height={1} fill={g(9)} />
              );
            })}
          {/* How far is left: the gauge on the right edge. */}
          <PixelSprite art={rrectRows(8, 150, 2)} colors={{ f: g(9), o: g(2) }} x={306} y={40} />
          <rect x={308} y={42} width={4} height={Math.round(146 * progress)} fill={g(3)} />
          {who && (
            <rect
              x={308}
              y={42 + Math.max(0, Math.round(146 * progress) - 2)}
              width={4}
              height={2}
              fill={byId(who).color}
            />
          )}
        </g>
        {landedWord && (
          <text
            x={160}
            y={50}
            fontSize={7}
            textAnchor="middle"
            fill={game.outcome === 'made' ? g(1) : RED}
            stroke={g(9)}
            strokeWidth={2}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            {landedWord}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
