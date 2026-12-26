/**
 * Leaf Search on the GPS (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.1; big leaves and stones, 53-dec-7-fixes-games-and-dodge-weather.md,
 * section 16; mock-ups `docs/mockups/dec7/leaf-search-big.png` and
 * `beach-glass-big.png`): one board for the whole party and one clock. Press
 * on the topmost leaf (stone), drag it and let go; a quick tap flicks it.
 * Each hiker's mitten (sea glass), 3× as big as before so it peeks out,
 * shows in their color once it's found, and their pip lights in the found
 * strip, top right. All in the greens but the hikers' colors.
 *
 * The Beach Glass skin (`settings.skin`): wet sand, rounded stones, the foam
 * along the top that washes down with each wave (Tier IV and V).
 *
 * Online (88-minigames-online.md, section 6): everyone sweeps this pile at
 * once. What someone found is outlined in their color, and so are its words.
 */
import { memo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { leafSearchBot, leafSearchSeatBot, playFor } from '../../../minigames/leafSearch/bot';
import { speedOf } from '../../../minigames/customMods';
import {
  carried,
  handOf,
  handsOf,
  isFound,
  LEAF_SEARCH_RULES,
  newLeafSearch,
  result,
  tick,
  type Cover,
  type LeafSearchOptions,
  type LeafSearchState,
  type Skin,
  type Thing,
} from '../../../minigames/leafSearch/logic';
import {
  GLASS_ROWS,
  GLOVE_ROWS,
  MITTEN_ROWS,
  THING_SCALE,
} from '../../../minigames/leafSearch/shapes';
import { g } from '../../../minigames/greens';
import { prepNumber } from '../../../minigames/prepare';
import type { MinigameHiker, MinigameSettings } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { GameShell, Scene } from '../shell/GameShell';
import { PixelSprite } from '../shell/PixelSprite';
import { rrectRows } from '../shell/pixelShapes';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import {
  bigLeafPaths,
  floorSpecks,
  foamPaths,
  HAND,
  STONE_SHINE_AT,
  stonePaths,
  stoneSpecks,
} from './art';
import { PHONE } from './phoneLeafSearch';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const LS = BALANCE.minigames.leafSearch;

/** The words (52-game-text.md). */
const WORDS: Readonly<Record<Skin, { name: string; hint: string; found: string }>> = {
  leaves: {
    name: 'LEAF SEARCH',
    hint: 'DRAG LEAVES AWAY · FIND EVERYONE’S MITTEN',
    found: 'MITTEN',
  },
  beachGlass: {
    name: 'BEACH GLASS',
    hint: 'DRAG STONES AWAY · FIND EVERYONE’S GLASS',
    found: 'GLASS',
  },
};

const num = (s: MinigameSettings, id: string): number | undefined =>
  typeof s[id] === 'number' ? (s[id] as number) : undefined;

/** The game's settings: the testing tab's overrides and Prepare. */
function leafSearchOptions(settings: MinigameSettings): LeafSearchOptions {
  const falling = settings.falling;
  const sec = num(settings, 'time');
  const cover = num(settings, 'cover');
  const decoys = num(settings, 'decoys');
  return {
    tier: tierOf(settings),
    skin: (settings.skin === 'beachGlass' ? 'beachGlass' : 'leaves') as Skin,
    ...(sec !== undefined ? { sec } : {}),
    ...(cover !== undefined ? { cover } : {}),
    ...(decoys !== undefined ? { decoys } : {}),
    ...(falling === 'on' || falling === 'off' ? { falling: falling as 'on' | 'off' } : {}),
    extraSec: prepNumber(settings, 'prep.extraSec'),
    fewer: prepNumber(settings, 'prep.fewer'),
  };
}

/** Stones with a crack across them: this many in ten (the mock-up's 40 %). */
const CRACKED_IN_TEN = 4;

/**
 * A leaf or a stone, at its place (and a drift while it falls in), as the
 * Dec 7 mock-ups draw them: a dark outline, a stone's light top, crack and
 * specks, a leaf's lighter half, midrib, veins and stem.
 */
const Piece = memo(function Piece({ c, dx = 0, dy = 0 }: { c: Cover; dx?: number; dy?: number }) {
  if (c.kind === 'stone') {
    const p = stonePaths(c.w, c.h);
    return (
      <g transform={`translate(${c.x + dx} ${c.y + dy})`}>
        <path d={p.body.o} fill={g(1)} />
        <path d={p.body.f} fill={g(c.shade)} />
        <path
          d={p.shine}
          fill={g(c.shade + 1)}
          transform={`translate(${STONE_SHINE_AT.x} ${STONE_SHINE_AT.y})`}
        />
        {c.id % 10 < CRACKED_IN_TEN && <path d={p.crack} fill={g(c.shade - 1)} />}
        <path d={stoneSpecks(c.w, c.h, c.id)} fill={g(c.shade - 1)} />
      </g>
    );
  }
  const p = bigLeafPaths(c.kind, c.turn);
  return (
    <g transform={`translate(${c.x + dx} ${c.y + dy})`}>
      {p.b && <path d={p.b} fill={g(c.shade)} />}
      {p.l && <path d={p.l} fill={g(c.shade + 1)} />}
      {p.v && <path d={p.v} fill={g(c.shade - 2)} />}
      {p.a && <path d={p.a} fill={g(1)} />}
      {p.m && <path d={p.m} fill={g(1)} />}
    </g>
  );
});

/** A hiker's thing in their color, or a decoy in the greens. Online, a found one is outlined in its finder's. */
function ThingSprite({
  skin,
  t,
  color,
  edge,
  dy = 0,
}: {
  skin: Skin;
  t: Thing;
  color: string | null;
  edge?: string | undefined;
  dy?: number;
}) {
  if (skin === 'beachGlass') {
    return (
      <PixelSprite
        art={GLASS_ROWS[t.shape % GLASS_ROWS.length]!}
        colors={color ? { a: edge ?? g(1), b: color, w: g(9) } : { a: g(4), b: g(8), w: g(9) }}
        x={t.x}
        y={t.y + dy}
        scale={THING_SCALE}
        flip={t.flip}
      />
    );
  }
  return (
    <PixelSprite
      art={t.owner === null ? GLOVE_ROWS : MITTEN_ROWS}
      colors={color ? { a: edge ?? g(0), b: color, c: g(9) } : { a: g(1), b: g(5), c: g(7) }}
      x={t.x}
      y={t.y + dy}
      scale={THING_SCALE}
      flip={t.flip}
    />
  );
}

/** The ground under it all: the forest floor or the wet sand. */
const Floor = memo(function Floor({ skin, seed }: { skin: Skin; seed: number }) {
  const beach = skin === 'beachGlass';
  const f = floorSpecks(beach, seed);
  return (
    <g shapeRendering="crispEdges">
      <rect width={320} height={240} fill={g(beach ? 6 : 3)} />
      <path d={f.litter} fill={g(beach ? 7 : 2)} />
      <path d={f.dark} fill={g(beach ? 5 : 2)} />
      <path d={f.light} fill={g(beach ? 7 : 4)} />
      {!beach && <path d={f.twigs} fill={g(1)} />}
    </g>
  );
});

/** The foam along the top of the beach, washing down with a wave. */
const Foam = memo(function Foam({ surge }: { surge: number }) {
  const p = foamPaths(surge);
  return (
    <g shapeRendering="crispEdges">
      <path d={p.wash} fill={g(8)} />
      <path d={p.edge} fill={g(9)} />
    </g>
  );
});

/** Who found theirs: a pip per hiker, top right under the tier box. */
function FoundStrip({
  skin,
  game,
  hikers,
}: {
  skin: Skin;
  game: LeafSearchState;
  hikers: readonly MinigameHiker[];
}) {
  const n = hikers.length;
  const x0 = 300 - n * 12;
  return (
    <g>
      <PixelSprite
        art={rrectRows(n * 12 + 6, 14, 3)}
        colors={{ f: g(9), o: g(2) }}
        x={x0 - 4}
        y={24}
      />
      {hikers.map((h, k) => {
        const got = isFound(game, h.id);
        return skin === 'beachGlass' ? (
          <PixelSprite
            key={h.id}
            art={GLASS_ROWS[0]!}
            colors={{ a: g(1), b: got ? h.color : g(7), w: got ? g(9) : g(8) }}
            x={x0 + k * 12}
            y={27}
          />
        ) : (
          <PixelSprite
            key={h.id}
            art={MITTEN_ROWS}
            colors={{ a: g(1), b: got ? h.color : g(7), c: got ? g(9) : g(8) }}
            x={x0 + k * 12}
            y={27}
          />
        );
      })}
    </g>
  );
}

export function LeafSearch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const seats = useSeats();
  const [game, setGame] = useFed('game', () => {
    const s = newLeafSearch(
      { ...leafSearchOptions(settings), ...(seats ? { seats } : {}) },
      hikers.map((h) => h.id),
      seed,
    );
    // The still: a few seconds in, with the bot's hand on a leaf.
    return still ? playFor(s, LS.stillSec, seed, true) : s;
  });
  const shared = useShared(game, setGame, LEAF_SEARCH_RULES, speedOf(settings));
  const move = useHeldAct(shared);
  const online = useOnlinePlay();
  /** Online: this player's pointer, so their piece never waits for the others. */
  const [pointer, setPointer] = useFed<{ x: number; y: number } | null>('pointer', null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  const skin = game.skin;
  const words = WORDS[skin];
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  useClockTicks(still ? null : game.timeLeft, running);
  // A rustle as a leaf (stone) comes up, the found chime, a wave or a falling leaf.
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    const brush = skin === 'beachGlass' ? 'scav.brush.river' : 'scav.brush.forest';
    if (handsOf(b).length > handsOf(a).length) out.push([brush, { volume: 0.5 }]);
    if (b.lastFound && b.lastFound !== a.lastFound) out.push('ghost.mitten');
    if (b.lastFall !== a.lastFall)
      out.push(skin === 'beachGlass' ? 'leafSearch.wave' : [brush, { volume: 0.25 }]);
    return out;
  });
  useDemoBot(demo && running, game, leafSearchBot, shared.act);
  useSeatBots(shared, game, game.over, leafSearchSeatBot);

  const at = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  const byId = (id: string) => hikers.find((h) => h.id === id);

  const mine = handOf(game, shared.me);
  const view = mine && pointer ? carried(game, pointer.x, pointer.y, shared.me) : game;
  const inHand = handOf(view, shared.me);
  const held = inHand ? view.cover.find((c) => c.id === inHand.id) : undefined;
  // Everyone's pieces in hand lie over the rest, and this player's over theirs.
  const hands = handsOf(view).map((h) => h.id);
  const lying = hands.length ? view.cover.filter((c) => !hands.includes(c.id)) : view.cover;
  const others = view.cover.filter((c) => hands.includes(c.id) && c !== held);
  const things = game.things.map((t, k) => ({ t, key: `t${k}` }));
  const hidden = things.filter(({ t }) => t.foundAt === null);
  const found = things.filter(({ t }) => t.foundAt !== null);
  const hop = (t: Thing) => {
    if (reduced || t.foundAt === null) return 0;
    const k = (game.time - t.foundAt) / LS.hopSec;
    return k >= 0 && k < 1 ? -Math.round(Math.sin(Math.PI * k) * 6) : 0;
  };
  const drift = (c: Cover) => {
    if (reduced || c.born < 0) return null;
    const k = (game.time - c.born) / LS.driftSec;
    if (k >= 1) return null;
    return { dx: Math.round(Math.sin(k * Math.PI * 2) * 3), dy: -Math.round((1 - k) * 24) };
  };
  const waveK = game.lastFall === null ? 1 : (game.time - game.lastFall) / LS.waveSec;
  const surge = reduced || waveK >= 1 ? 0 : Math.round(Math.sin(Math.PI * waveK) * 10);
  const lastFound = game.lastFound;
  const foundWord =
    lastFound && game.time - lastFound.at < LS.foundWordSec
      ? `${(byId(lastFound.owner)?.name ?? '').toUpperCase()}’S ${words.found}!`
      : '';
  /** Online: the color of whoever found a thing (none for their own hiker's, already in it). */
  const finder = (t: Thing | undefined) => {
    const color = online?.players.find((p) => p.seat === t?.foundBy)?.color;
    return t?.owner && byId(t.owner)?.color === color ? undefined : color;
  };
  const foundColor = finder(game.things.find((t) => t.owner && t.owner === lastFound?.owner));
  // The hand: where the piece in hand was grabbed; a few dots trail behind it.
  const hand = held && inHand ? { x: held.x + inHand.dx, y: held.y + inHand.dy } : null;
  const trail = (() => {
    if (!hand || !inHand || reduced || inHand.moved < LS.tapMove) return [];
    const vx = hand.x - inHand.from.x;
    const vy = hand.y - inHand.from.y;
    const len = Math.hypot(vx, vy) || 1;
    const cx = held!.x + held!.w / 2;
    const cy = held!.y + held!.h / 2;
    // From just past the piece's edge.
    const from = Math.max(held!.w, held!.h) / 2 + 2;
    return [0, 1, 2, 3].map((k) => ({
      x: Math.round(cx - (vx / len) * (from + k * 5)),
      y: Math.round(cy - (vy / len) * (from + k * 5)),
    }));
  })();

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name={words.name}
      tier={tier}
      meter={{ label: 'TIME', value: game.timeLeft / game.sec, live: running }}
      hint={words.hint}
      hikers={hikers}
      word={(id) =>
        game.over
          ? isFound(game, id)
            ? 'PASSED'
            : 'FAILED'
          : isFound(game, id)
            ? 'FOUND'
            : 'HIDDEN'
      }
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        // On the scene, not the leaf: the leaf is drawn again as it comes up.
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        const p = at(e);
        if (shared.on) setPointer(p);
        shared.act({ kind: 'grab', ...p });
      }}
      onPointerMove={(e) => {
        if (!running || demo || !mine) return;
        const p = at(e);
        if (!shared.on) {
          shared.act({ kind: 'move', ...p });
          return;
        }
        setPointer(p);
        move({ kind: 'move', ...p, id: mine.id });
      }}
      onPointerUp={(e) => {
        setPointer(null);
        if (demo || !mine) return;
        shared.act({ kind: 'drop', ...at(e), id: mine.id });
      }}
    >
      <Scene>
        <Floor skin={skin} seed={seed} />
        {skin === 'beachGlass' && <Foam surge={surge} />}
        <g shapeRendering="crispEdges">
          {hidden.map(({ t, key }) => (
            <ThingSprite
              key={key}
              skin={skin}
              t={t}
              color={t.owner ? (byId(t.owner)?.color ?? g(5)) : null}
            />
          ))}
          {lying.map((c) => {
            const d = drift(c);
            return d ? <Piece key={c.id} c={c} dx={d.dx} dy={d.dy} /> : <Piece key={c.id} c={c} />;
          })}
          {trail.map((p, k) => (
            <rect key={k} x={p.x} y={p.y} width={1} height={1} fill={g(9)} />
          ))}
          {others.map((c) => (
            <Piece key={c.id} c={c} />
          ))}
          {held && <Piece c={held} />}
          {/* Found things stay on top, over the piece in hand too. */}
          {found.map(({ t, key }) => (
            <ThingSprite
              key={key}
              skin={skin}
              t={t}
              color={t.owner ? (byId(t.owner)?.color ?? g(5)) : null}
              edge={finder(t)}
              dy={hop(t)}
            />
          ))}
          {hand && (
            <PixelSprite
              art={HAND}
              colors={{ a: g(0), b: g(9) }}
              x={Math.round(hand.x) - 4}
              y={Math.round(hand.y) - 3}
            />
          )}
          <FoundStrip skin={skin} game={game} hikers={hikers} />
        </g>
        {foundWord && (
          <text
            x={160}
            y={50}
            fontSize={7}
            textAnchor="middle"
            fill={foundColor ?? g(9)}
            stroke={g(1)}
            strokeWidth={2}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            {foundWord}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
