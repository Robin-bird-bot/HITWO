/**
 * Dodge's floor, under everything else in the box (scene units; it
 * stretches with the box):
 *
 * - **Patches** (52-gallery-dodge-biome-games-and-muffin.md, section 2;
 *   53-dec-7-fixes-games-and-dodge-weather.md, sections 8 and 9.3): the
 *   sand, and snow's ice and snow, each as one smooth shape with no cell
 *   edges or outline. The cells of a clump join and their outer corners are
 *   rounded (`patchPath`); sand and snow show their spotted tiles at one
 *   tile pixel to a scene unit, one sheet under the box, and ice its
 *   bluish stripes.
 * - **Rain** (9.1): a faint diagonal sheen and a few puddles (under the
 *   sand: sand isn't slick).
 * - **Wind** (9.2): faint streaks drifting the wind's way while a gust
 *   blows (still under reduced motion).
 * - **Heat wave** (9.4): the sun spots, soft golden circles with a little
 *   sun inside. They glow gently (a still glow under reduced motion), never
 *   move, and fade in and out; a taken one flashes as it goes.
 */
import { useId, useMemo } from 'react';
import { BALANCE } from '../../../config/balance';
import type { Box, DodgeState } from '../../../minigames/dodge/logic';
import { patchPath } from '../../../minigames/dodge/sand';
import {
  rainPuddles,
  spotAt,
  spotShow,
  streakAt,
  windStreaks,
} from '../../../minigames/dodge/weather';
import { art } from './parts/drawTypes';
import styles from './Dodge.module.css';

const W = BALANCE.minigames.dodge.weather;

/**
 * The sand and the snow: seamless 32 × 32 tiles (`tools/art/dec7/floors.py`),
 * spotted like Stardew Valley's, in real color like the hot floor.
 * TODO(wyatt): greens versions if they look out of place.
 */
const SAND_TILE = art('sand.png');
const SNOW_TILE = art('snow.png');
const TILE_PX = 32;

/** Ice patches: the mock-up's blue-gray, with lighter stripes (one every `ICE_STRIPE` units). */
const ICE = { base: '#537275', stripe: '#628386' } as const;
const ICE_STRIPE = 7;

/** A taken sun spot flashes for this long as it goes. */
const FLASH_SEC = 0.35;

/** An id for this game's patterns, safe in `url(#…)`. */
const useSafeId = (): string => `dodge${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

/** Two decimals are plenty in scene units. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The sun drawn inside a spot: a disc and eight short rays, from 38 % to 54 % of the way out. */
const SPOT_R = W.heat.spotR;
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const at = (k: number) => ({ x: r2(Math.cos(a) * SPOT_R * k), y: r2(Math.sin(a) * SPOT_R * k) });
  return { from: at(0.38), to: at(0.54) };
});

export function Floor({
  game,
  box,
  seed,
  reduced,
}: {
  game: DodgeState;
  box: Box;
  seed: number;
  reduced: boolean;
}) {
  const id = useSafeId();
  const puddles = useMemo(() => rainPuddles(seed), [seed]);
  const streaks = useMemo(() => windStreaks(seed), [seed]);
  const left = box.cx - box.w / 2;
  const top = box.cy - box.h / 2;
  const patches = [
    { kind: 'sand', cells: game.sand ?? [], fill: `url(#${id}-sand)` },
    { kind: 'ice', cells: game.iceCells ?? [], fill: `url(#${id}-ice)` },
    { kind: 'snow', cells: game.snowCells ?? [], fill: `url(#${id}-snow)` },
  ].filter((p) => p.cells.length);
  const rain = game.weather === 'rain';
  const gust = game.wind?.phase === 'gust' ? game.wind : undefined;
  const sun = game.sun;
  const flash = sun?.last && game.time - sun.last.at < FLASH_SEC ? sun.last : undefined;
  if (!patches.length && !rain && !gust && !sun?.spots.length && !flash) return null;
  // The tiles, as one sheet under the box.
  const tile = (name: string, href: string) => (
    <pattern
      id={`${id}-${name}`}
      patternUnits="userSpaceOnUse"
      x={left}
      y={top}
      width={TILE_PX}
      height={TILE_PX}
    >
      <image href={href} width={TILE_PX} height={TILE_PX} className={styles.tile} />
    </pattern>
  );
  return (
    <>
      {rain && (
        <span
          className={styles.sheen}
          data-rain
          style={{ left, top, width: box.w, height: box.h }}
        />
      )}
      <svg className={styles.svg} viewBox="0 0 320 240" aria-hidden="true">
        <defs>
          {game.sand?.length ? tile('sand', SAND_TILE) : null}
          {game.snowCells?.length ? tile('snow', SNOW_TILE) : null}
          {game.iceCells?.length ? (
            <pattern
              id={`${id}-ice`}
              patternUnits="userSpaceOnUse"
              width={ICE_STRIPE}
              height={ICE_STRIPE}
              patternTransform="rotate(-30)"
            >
              <rect width={ICE_STRIPE} height={ICE_STRIPE} fill={ICE.base} />
              <rect width={ICE_STRIPE} height={ICE_STRIPE / 3} fill={ICE.stripe} />
            </pattern>
          ) : null}
          {sun ? (
            <radialGradient id={`${id}-glow`}>
              <stop offset="55%" stopColor="#e9b44c" stopOpacity={1} />
              <stop offset="100%" stopColor="#e9b44c" stopOpacity={0} />
            </radialGradient>
          ) : null}
        </defs>
        {/* Rain's puddles, under the sand. */}
        {rain &&
          puddles.map((p, i) => {
            const cx = left + p.x * box.w;
            const cy = top + p.y * box.h;
            const rx = p.w / 2;
            const ry = (p.w * W.rain.puddleTall) / 2;
            return (
              <g key={i} data-puddle>
                <ellipse cx={cx} cy={cy} rx={rx} ry={ry} className={styles.puddle} />
                <ellipse
                  cx={cx - rx * 0.08}
                  cy={cy - ry * 0.2}
                  rx={rx * 0.86}
                  ry={ry * 0.7}
                  className={styles.puddleShine}
                />
              </g>
            );
          })}
        {patches.map((p) => (
          <path
            key={p.kind}
            d={patchPath(box, p.cells)}
            fill={p.fill}
            data-patch={p.kind}
            data-cells={p.cells.length}
          />
        ))}
        {/* The wind's streaks, while a gust blows. */}
        {gust &&
          streaks.map((st, i) => {
            const { head, tail } = streakAt(box, st, gust.dir, reduced ? 0 : game.time);
            return (
              <line
                key={i}
                x1={tail.x}
                y1={tail.y}
                x2={head.x}
                y2={head.y}
                className={styles.streak}
                data-streak
              />
            );
          })}
        {/* The sun spots: soft and golden, on the floor, under everything. */}
        {sun?.spots.map((sp) => {
          const c = spotAt(sp);
          return (
            <g
              key={sp.id}
              transform={`translate(${r2(c.x)} ${r2(c.y)})`}
              opacity={r2(spotShow(sp, game.time))}
              data-sun-spot
            >
              {/* Faint (54, section 8): the glow and the spot each at their own opacity. */}
              <g opacity={W.heat.glowOpacity}>
                <circle
                  r={r2(SPOT_R * 1.3)}
                  fill={`url(#${id}-glow)`}
                  className={reduced ? undefined : styles.sunGlow}
                />
              </g>
              <g opacity={W.heat.spotOpacity}>
                <circle r={SPOT_R} className={styles.sunSpot} />
                <circle r={r2(SPOT_R * 0.26)} className={styles.sun} />
                {RAYS.map((ray, i) => (
                  <line
                    key={i}
                    x1={ray.from.x}
                    y1={ray.from.y}
                    x2={ray.to.x}
                    y2={ray.to.y}
                    className={styles.ray}
                  />
                ))}
              </g>
            </g>
          );
        })}
        {/* A taken spot flashes as it goes. */}
        {flash && (
          <circle
            cx={flash.x}
            cy={flash.y}
            r={r2(SPOT_R * (reduced ? 1 : 1 + (game.time - flash.at) / FLASH_SEC))}
            opacity={r2(1 - (game.time - flash.at) / FLASH_SEC)}
            className={styles.sunFlash}
            data-sun-flash
          />
        )}
      </svg>
    </>
  );
}
