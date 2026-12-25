/**
 * Abandoned Ranger Station's cameras on the screen (88-minigames-online.md,
 * section 3): where they are, what a tap picks, and their words. Plain.
 */
import { BALANCE } from '../../../config/balance';
import { areaAtX } from '../../../minigames/creepyStation/areas';
import type { AreaDoor } from '../../../minigames/creepyStation/logic';
import { roomAt, type Plan, type Room } from '../../../minigames/station/plan';
import { sx, sy } from '../station/coords';

const ST = BALANCE.minigames.station;
type Pt = { x: number; y: number };

/** Player-facing words (87-89-game-text.md; Claude's until Wyatt says). TODO(wyatt) */
export const CAMERA_WORDS = {
  banner: 'YOU’RE ON THE CAMERAS',
  hint: 'CLICK A ROOM TO LOOK. HOLD ON A CAMERA THAT’S OUT TO FIX IT. HONEY DRAWS THE BEARS THERE.',
  phone: 'TAP A ROOM TO LOOK · HOLD FIX WHEN ITS CAMERA IS OUT · HONEY DRAWS THE BEARS THERE',
  watching: 'WATCHING THE CAMERAS',
  camera: (n: number) => `CAM ${n}`,
  out: 'OUT',
  hold: 'HOLD TO FIX',
  honey: 'HONEY',
  wait: (sec: number) => `HONEY ${Math.ceil(sec)}`,
  area: (n: number) => `AREA ${n}`,
} as const;

/** The rooms in an area (their numbers in the station: camera 1 is room 0's). */
export const roomsIn = (p: Plan, area: number): { k: number; room: Room }[] =>
  p.rooms.flatMap((room, k) => (areaAtX(room.x0) === area ? [{ k, room }] : []));

/** A room on the screen. */
export const roomBox = (r: Room) => ({
  x: sx(r.x0),
  y: sy(r.y0),
  w: (r.x1 - r.x0 + 1) * ST.cell,
  h: (r.y1 - r.y0 + 1) * ST.cell,
});

/** The honey's button in the room being looked at (a computer's; a phone has HONEY in its strip). */
export const honeyBox = (r: Room) => {
  const b = roomBox(r);
  const w = Math.min(34, b.w - 2);
  return { x: b.x + (b.w - w) / 2, y: b.y + b.h - 11, w, h: 9 };
};

const off = (p: Pt, b: { x: number; y: number; w: number; h: number }) =>
  Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));

/** Whether a point (as `roomBox`) is on the honey's button. */
export const onHoney = (p: Pt, r: Room): boolean => off(p, honeyBox(r)) <= 1;

/** How far from a room or a door a tap still picks it (screen units). */
const REACH = 1.5 * ST.cell;

/**
 * The room a tap at `p` (as `roomBox`) picks: through a door or stairs, the
 * room on the other side; else the room there, or the nearest one.
 */
export function cameraTarget(
  s: { plan: Plan; doors: readonly AreaDoor[] },
  area: number,
  p: Pt,
): number | null {
  const door = s.doors.find(
    (d) => d.area === area && Math.hypot(sx(d.x + 0.5) - p.x, sy(d.y + 0.5) - p.y) <= ST.cell * 0.9,
  );
  const there = door ? s.doors[door.to] : undefined;
  if (there) {
    const room = roomAt(s.plan, there.inside);
    if (room >= 0) return room;
  }
  const near = roomsIn(s.plan, area)
    .map(({ k, room }) => ({ k, gap: off(p, roomBox(room)) }))
    .sort((a, b) => a.gap - b.gap)[0];
  return near && near.gap <= REACH ? near.k : null;
}

/** A camera that's out: its snow, a few flecks that move `frame` by `frame`. */
export function snow(b: { x: number; y: number; w: number; h: number }, frame: number): string {
  let d = '';
  let n = (frame * 7919 + Math.round(b.x * 31 + b.y * 17)) >>> 0;
  const next = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  const count = Math.round((b.w * b.h) / 45);
  for (let k = 0; k < count; k++) {
    const w = 1 + Math.floor(next() * 4);
    d += `M${Math.floor(b.x + next() * (b.w - w))} ${Math.floor(b.y + next() * (b.h - 1))}h${w}v1h-${w}z`;
  }
  return d;
}
