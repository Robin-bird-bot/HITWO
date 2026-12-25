/**
 * Build-a-Tent (89-co-op-games.md, section 4; mock-ups 89-tent-t2.png and
 * 89-tent-dark.png), Wyatt's design. The maze is the same for everyone; each
 * screen follows its own player's hiker, and draws its own dark.
 *
 * - **Walk** with WASD or the arrows, or a phone's stick.
 * - **Drop or hand over** with Space or E, or DROP.
 * - **The flashlight** points at the mouse, or at a finger on the maze.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { tentBot } from '../../../../minigames/coopGames/buildTent/bot';
import {
  gateOpen,
  isLight,
  newTent,
  passed,
  piecesOf,
  placeNow,
  TENT_RULES,
  type TentAct,
  type TentThing,
  type Way,
} from '../../../../minigames/coopGames/buildTent/logic';
import { useReducedMotion } from '../../../app/useReducedMotion';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useKeys } from '../../quick/useQuick';
import { toScene } from '../../sceneCoords';
import { PixelSprite } from '../../shell/PixelSprite';
import { useClockTicks, useFrameSounds } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import ui from '../../gpsUi.module.css';
import { CoopShell } from '../CoopShell';
import { layer, type Paint } from '../pixelCanvas';
import { useCoopGame } from '../useCoopGame';
import styles from './BuildTent.module.css';
import { TENT_PHONE } from './phoneTent';
import { mazeLayer, THING_ART, THING_COLORS, TILE } from './tentArt';
import { cameraOn, drawTentScene, tileAt, VIEW, type Seen } from './tentScene';
import { press, release, waysNow, type HeldWay } from './ways';

const TOAST_SEC = 2.6;

const NAME: Readonly<Record<TentThing['kind'], string>> = {
  groundcloth: 'GROUND CLOTH',
  poles: 'POLES',
  tarp: 'TARP',
  stakes: 'STAKES',
  mallet: 'MALLET',
  rope: 'ROPE',
  rainfly: 'RAIN FLY',
  flashlight: 'FLASHLIGHT',
};

const KEY_WAY: Readonly<Record<string, Way>> = {
  ArrowUp: 0,
  w: 0,
  ArrowRight: 1,
  d: 1,
  ArrowDown: 2,
  s: 2,
  ArrowLeft: 3,
  a: 3,
};
const VECTOR: readonly { x: number; y: number }[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/** `Poles, rope and rain fly` */
const listOf = (things: readonly TentThing[]): string => {
  const names = things.map((t) => NAME[t.kind].toLowerCase());
  const last = names.pop() ?? '';
  return names.length ? `${names.join(', ')} and ${last}` : last;
};

export function BuildTent({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coop = useCoopGame({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newTent(tier, players, s, settings),
    rules: TENT_RULES,
    bot: tentBot,
    passed,
  });
  const { game, places, me, live, act, hold, onBot } = coop;
  const mine = places[me]!;
  const walker = game.walkers[me]!;
  const playing = live && !game.end;
  const calm = useReducedMotion();
  const phone = usePhoneInput(TENT_PHONE, { active: mine.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;

  // ── Walking: the ways held, told to the game only as they change ──
  const held = useRef<HeldWay[]>([]);
  const told = useRef('');
  useEffect(() => {
    if (!playing) return;
    const ways = waysNow(held.current, walker, game.time, phone.on);
    if (ways.join() === told.current) return;
    told.current = ways.join();
    act({ k: 'go', ways });
  });
  const go = (next: HeldWay[]) => {
    held.current = next;
    const ways = waysNow(next, walker, game.time, phone.on);
    if (ways.join() === told.current) return;
    told.current = ways.join();
    act({ k: 'go', ways });
  };
  useKeys(
    playing,
    (k) => {
      const way = KEY_WAY[k];
      if (way !== undefined) go(press(held.current, way, walker));
      else if (k === 'e' || k === ' ') act({ k: 'drop' });
      else return false;
      return true;
    },
    (k) => {
      const way = KEY_WAY[k];
      if (way !== undefined) go(release(held.current, way, game.time));
    },
  );
  // A key held while the window loses focus never comes up: forget them all.
  useEffect(() => {
    const blur = () => {
      held.current = [];
    };
    window.addEventListener('blur', blur);
    return () => window.removeEventListener('blur', blur);
  }, []);

  // ── The flashlight: at the mouse, wherever the maze has moved to under it ──
  const sceneRef = useRef<HTMLDivElement>(null);
  const [mouse, setMouse] = useState<{ x: number; y: number } | null>(null);
  const cam = cameraOn(game.map, placeNow(walker));
  const light = isLight(game, walker.holds);
  const at = mouse && tileAt(cam, mouse);
  // A tenth of a tile is as fine as it needs to be.
  const aimX = at && Math.round(at.x * 10) / 10;
  const aimY = at && Math.round(at.y * 10) / 10;
  useEffect(() => {
    if (playing && light && aimX !== null && aimY !== null) hold({ k: 'aim', x: aimX, y: aimY });
  }, [playing, light, aimX, aimY, hold]);
  const point = (e: PointerEvent) => setMouse(toScene(sceneRef.current, e.clientX, e.clientY));

  // The phone's DROP lights while there's something to put down; the demo moves its stick.
  const full = walker.holds !== null;
  useEffect(() => {
    phone.show('drop', { lit: full && !game.end });
  }, [phone, full, game.end]);
  useEffect(() => {
    onBot((a: TentAct) => {
      if (a.k === 'go') phone.mirror('walk', VECTOR[a.ways[0] ?? -1] ?? { x: 0, y: 0 });
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const up = (s: typeof a) => piecesOf(s).filter((t) => t.at === 'tent').length;
    const open = (s: typeof a) => s.map.gates.filter((g) => gateOpen(s, g)).length;
    return [
      ...(up(b) > up(a) ? ['mg.point'] : []),
      ...(b.walkers[me]!.holds !== null && a.walkers[me]!.holds === null ? ['mg.pop'] : []),
      ...(open(b) > open(a) ? ['mg.place'] : []),
      ...(b.robbed !== a.robbed && b.robbed?.place === me ? ['mg.wrong'] : []),
    ];
  });

  // ── The picture ──
  const lost = !!game.end && !passed(game);
  const { map } = game;
  // Out of time, the whole maze shows, made to fit.
  const w = lost ? Math.max(VIEW.w, map.w * TILE) : VIEW.w;
  const h = lost ? Math.max(VIEW.h, map.h * TILE) : VIEW.h;
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<{ of: object; maze: Paint; dark: Paint } | null>(null);
  const seen = useRef<Seen>(new Map());
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== map)
      layers.current = { of: map, maze: mazeLayer(map), dark: layer(VIEW.w, VIEW.h) };
    drawTentScene(c, {
      game,
      cam: lost ? { x: (map.w * TILE - w) / 2, y: (map.h * TILE - h) / 2 } : cam,
      me,
      colorOf,
      seen: seen.current,
      maze: layers.current.maze,
      dark: layers.current.dark,
      calm,
      answer: lost,
    });
  });

  const pieces = piecesOf(game);
  const carrier = (t: TentThing) =>
    game.walkers.findIndex((x) => x.holds !== null && game.things[x.holds] === t);
  const { robbed } = game;
  return (
    <CoopShell
      ref={sceneRef}
      still={still}
      name="BUILD-A-TENT"
      tier={tier}
      hikers={hikers}
      hint={TENT_PHONE.hint!}
      meter={{
        label: `${pieces.filter((t) => t.at === 'tent').length} OF ${pieces.length}`,
        value: game.left / game.total,
        live: true,
      }}
      toast={
        robbed?.place === me && game.time - robbed.at < TOAST_SEC
          ? 'A RACCOON MADE YOU DROP IT!'
          : null
      }
      end={passed(game) ? 'TENT’S UP!' : null}
      endAt={34}
      onPointerDown={point}
      onPointerMove={point}
    >
      <canvas
        ref={canvas}
        className={styles.maze}
        width={w}
        height={h}
        style={{ left: VIEW.x, top: VIEW.y, width: VIEW.w, height: VIEW.h }}
      />
      <ul className={styles.pieces}>
        {pieces.map((t, i) => {
          const by = carrier(t);
          return (
            <li
              key={i}
              data-at={t.at}
              style={by >= 0 ? ({ '--c': colorOf(by) } as CSSProperties) : undefined}
            >
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <PixelSprite art={THING_ART[t.kind]} colors={THING_COLORS} x={0} y={0} />
              </svg>
              <span>{NAME[t.kind]}</span>
            </li>
          );
        })}
      </ul>
      {lost ? (
        <div className={styles.lost} role="status">
          <b>TIME’S UP</b>
          <span>Still out in the maze: {listOf(pieces.filter((t) => t.at !== 'tent'))}.</span>
        </div>
      ) : (
        <ul className={styles.hands}>
          {places.map((p, i) => {
            const { holds } = game.walkers[i]!;
            return (
              <li
                key={p.hiker.id}
                className={ui.box}
                data-you={i === me || undefined}
                style={{ '--c': colorOf(i) } as CSSProperties}
              >
                <i />
                {p.hiker.name}
                <span>{holds === null ? 'EMPTY HANDS' : NAME[game.things[holds]!.kind]}</span>
              </li>
            );
          })}
        </ul>
      )}
    </CoopShell>
  );
}
