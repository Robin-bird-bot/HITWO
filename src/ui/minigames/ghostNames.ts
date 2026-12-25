/** The names over the ghosts (96, section 1): side by side at the start, one goes over another. */
export interface GhostSpot {
  x: number;
  y: number;
}

/** A name's room, in scene units: closer than this across and down, the later one moves up a row. */
const ROOM = { x: 26, y: 5.5 };

/** Each name's y: its own spot, or higher until it's clear of the ones before it. */
export function ghostRows(spots: readonly GhostSpot[]): number[] {
  const put: GhostSpot[] = [];
  return spots.map(({ x, y }) => {
    let at = Math.round(y);
    while (put.some((p) => Math.abs(p.x - x) < ROOM.x && Math.abs(p.y - at) < ROOM.y)) at -= ROOM.y;
    put.push({ x, y: at });
    return at;
  });
}
