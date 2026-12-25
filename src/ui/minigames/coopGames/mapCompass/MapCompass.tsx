/**
 * Map & Compass (89-co-op-games.md, section 8; mock-up 89-map.png): a walker
 * sees the forest round their own hiker, a map reader sees the whole of it
 * on paper, and neither sees the other's.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { mapBot } from '../../../../minigames/coopGames/mapCompass/bot';
import {
  halfOf,
  MAP_RULES,
  newMap,
  passed,
  walkerAt,
  type MapAct,
  type MapState,
} from '../../../../minigames/coopGames/mapCompass/logic';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import type { Paint } from '../pixelCanvas';
import { useCoopGame } from '../useCoopGame';
import { useWays } from '../useWays';
import { stickFor } from '../useWalk';
import styles from './MapCompass.module.css';
import {
  drawHanded,
  drawMap,
  drawWalk,
  layersOf,
  sheetOf,
  startsOf,
  VIEW,
  type MapLayers,
} from './mapScene';
import { MAP_PHONE, READ_PHONE } from './phoneMap';

const TOAST_SEC = 2.2;

export function MapCompass({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, onBot } = useCoopGame<MapState, MapAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newMap(tier, players, s, settings),
    rules: MAP_RULES,
    bot: mapBot,
    passed,
  });
  const mine = walkerAt(me);
  const playing = live && !game.end;
  const phone = usePhoneInput(mine === null ? READ_PHONE : MAP_PHONE, {
    active: places[me]!.hiker,
  });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;

  useWays({
    playing: playing && mine !== null,
    tell: (ways) => act({ k: 'hold', ways }),
  });
  useEffect(() => {
    onBot((a: MapAct) => {
      if (a.k === 'hold') phone.mirror('walk', stickFor(a.ways));
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    const [was, now] = mine === null ? [] : [a.walkers[mine], b.walkers[mine]];
    if (was && now) {
      if (now.lostAt !== was.lostAt) out.push('mg.wrong');
      if (now.safe > was.safe) out.push('mg.place');
      if (now.there && !was.there) out.push('mg.point');
    }
    if (b.end?.won && !a.end) out.push('blocks.clear');
    return out;
  });

  // Everyone sees the whole map once it's over.
  const map = mine === null || !!game.end;
  const half = halfOf(places.length, me);
  const ended = !!game.end;
  /** The map, drawn once for these colors (and again, whole, at the end). */
  const sheet = useRef<{ of: string; c: Paint } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<MapLayers | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (map) {
      const of = `${seed} ${ended} ${places.map((_, i) => colorOf(i)).join()}`;
      if (sheet.current?.of !== of)
        sheet.current = { of, c: sheetOf(game, places.length, me, colorOf) };
      drawMap(c, game, sheet.current.c, colorOf);
      return;
    }
    if (layers.current?.of !== game.forest) layers.current = layersOf(game);
    drawWalk(c, { game, me, colorOf, layers: layers.current });
    if (game.handed) drawHanded(c, game, me, colorOf(me));
  });

  const lostAt = mine === null ? null : (game.walkers[mine]?.lostAt ?? null);
  const starts = startsOf(game);
  const shows = (x: number) => half === null || ended || (half === 0) === x < VIEW.w / 2;
  return (
    <CoopShell
      still={still}
      name="MAP & COMPASS"
      tier={tier}
      hikers={hikers}
      hint={(mine === null ? READ_PHONE : MAP_PHONE).hint!}
      meter={{ label: 'TIME', value: game.left / game.total, live: true }}
      toast={
        lostAt !== null && !game.end && game.time - lostAt < TOAST_SEC
          ? 'LOST! BACK TO THE LAST LANDMARK'
          : null
      }
      toastAt={{ x: 160, y: 60 }}
      end={game.end ? (passed(game) ? 'MADE IT!' : 'TIME’S UP') : null}
      endAt={28}
    >
      <canvas ref={canvas} className={styles.wood} width={VIEW.w} height={VIEW.h} />
      {map &&
        starts.map((p, i) =>
          shows(p.x) ? (
            <div key={i} className={styles.start} style={{ left: p.x, top: p.y }}>
              START
            </div>
          ) : null,
        )}
      <ul className={styles.names}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {i === me
              ? `${p.hiker.name}’S SCREEN · ${mine === null ? 'THE MAP' : 'WALKING'}`
              : p.hiker.name}
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
