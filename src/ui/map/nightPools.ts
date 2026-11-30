/**
 * Night on the map (36-phase-12b.md, section 4): darkness away from the
 * campers, with lanterns. Each hiker on the map carries one, a soft pool of
 * light just beside their token; the party's tile has a campfire. In world
 * space, so the pools pan and zoom with the map. Pure: `NightLights.tsx`
 * draws them.
 */
import { BALANCE } from '../../config/balance';
import type { Hiker, TileId } from '../../engine';
import { spreadAt } from './tokenSpread';

const N = BALANCE.ui.overhaul.night;

/** Where a lantern hangs from its token: its lower right (world px). */
const LANTERN_AT = { x: 14, y: 8 };

export interface LightPool {
  key: string;
  x: number;
  y: number;
  r: number;
  /** How strongly it lights (a sleeping hiker's lantern is dimmer). */
  strength: number;
  kind: 'lantern' | 'fire';
}

/** The tile with the most hikers on the map (the first such, on a tie). */
export function campTile(hikers: readonly Hiker[]): TileId | undefined {
  const counts = new Map<TileId, number>();
  for (const h of hikers) {
    if (h.status === 'active' || h.status === 'passedOut') {
      counts.set(h.tileId, (counts.get(h.tileId) ?? 0) + 1);
    }
  }
  let best: TileId | undefined;
  let most = 0;
  for (const [tile, n] of counts) {
    if (n > most) [best, most] = [tile, n];
  }
  return best;
}

/** The night's pools of light: a lantern for each hiker on the map, and the campfire. */
export function nightPools(
  hikers: readonly Hiker[],
  centerOf: (tileId: TileId) => { x: number; y: number } | undefined,
): LightPool[] {
  const onMap = hikers.filter((h) => h.status === 'active' || h.status === 'passedOut');
  const byTile = new Map<TileId, Hiker[]>();
  for (const h of onMap) byTile.set(h.tileId, [...(byTile.get(h.tileId) ?? []), h]);
  const pools: LightPool[] = [];
  const camp = campTile(onMap);
  // The camp's fire, and a fire wherever someone sits by it (39-phase-12c.md, section 22).
  const fireTiles = new Set<TileId>([
    ...(camp ? [camp] : []),
    ...onMap.filter((h) => h.byFire).map((h) => h.tileId),
  ]);
  for (const tile of fireTiles) {
    const fire = centerOf(tile);
    if (!fire) continue;
    pools.push({
      key: tile === camp ? 'fire' : `fire:${tile}`,
      x: fire.x,
      y: fire.y,
      r: N.firePx,
      strength: 1,
      kind: 'fire',
    });
  }
  for (const [tile, group] of byTile) {
    const c = centerOf(tile);
    if (!c) continue;
    group.forEach((h, i) => {
      const [dx, dy] = spreadAt(group.length, i);
      pools.push({
        key: h.id,
        x: c.x + dx + LANTERN_AT.x,
        y: c.y + dy + LANTERN_AT.y,
        r: N.lanternPx,
        strength: h.slept ? N.sleepingDim : 1,
        kind: 'lantern',
      });
    });
  }
  return pools;
}

/** A pool's flicker at time `t` (s): a slow wobble within ±[4 px]. */
export function flicker(t: number, i: number): number {
  return N.flickerPx * (0.6 * Math.sin(t * 1.9 + i * 2.1) + 0.4 * Math.sin(t * 4.7 + i * 1.3));
}
