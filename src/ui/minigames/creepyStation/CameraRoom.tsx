/**
 * Abandoned Ranger Station's cameras (88-minigames-online.md, section 3): an
 * area of the station in night vision, a camera in every room. A room shows
 * who's in it, hikers and bears; the walls and doorways between them don't.
 * One that's out is all snow until someone holds on it.
 */
import { BALANCE } from '../../../config/balance';
import { areaOf } from '../../../minigames/creepyStation/areas';
import { bearFor } from '../../../minigames/creepyStation/logic';
import {
  cameraOut,
  honeyWait,
  onCameras,
  type CreepyTogether,
} from '../../../minigames/creepyStation/together';
import { g, RED } from '../../../minigames/greens';
import { roomAt, cellOf } from '../../../minigames/station/plan';
import type { MinigameHiker } from '../../../minigames/types';
import { HikerFigure } from '../shell/HikerFigure';
import { sx, sy } from '../station/coords';
import { StationScene } from '../station/StationScene';
import { BearMark } from './BearMark';
import { CAMERA_WORDS, honeyBox, roomBox, roomsIn, snow } from './cameraSpots';

const ST = BALANCE.minigames.station;
const N = BALANCE.online.minigames.creepyStation;
/** How often the snow and a hiker's steps change (a second). */
const SNOW_HZ = 12;

export function CameraRoom({
  team,
  me,
  area,
  hikers,
  reduced,
  phone,
}: {
  team: CreepyTogether;
  /** This player's seat. One with nobody in the game only looks on. */
  me: number;
  area: number;
  hikers: readonly MinigameHiker[];
  reduced: boolean;
  /** HONEY and FIX are in the strips. */
  phone: boolean;
}) {
  const s = team.station;
  const rooms = roomsIn(s.plan, area);
  const seenIn = (p: { x: number; y: number }) => {
    const room = roomAt(s.plan, cellOf(p));
    return room >= 0 && areaOf(s, p) === area && !cameraOut(team, room);
  };
  const frame = reduced ? 0 : Math.floor(s.time * SNOW_HZ);
  const looking = team.cams.at[me];
  const own = rooms.find((r) => r.k === looking);
  const can = onCameras(team, me) && !team.over;
  const wait = honeyWait(team);
  const chip = own && can && !phone ? honeyBox(own.room) : null;
  const out = own && team.cams.out.find((o) => o.room === own.k);
  // Everything that isn't a room.
  const x0 = sx(area * ST.cols);
  const w = ST.cols * ST.cell;
  const h = ST.rows * ST.cell;
  const between = `M${x0} ${sy(0)}h${w}v${h}h-${w}z ${rooms
    .map(({ room }) => {
      const b = roomBox(room);
      return `M${b.x} ${b.y}h${b.w}v${b.h}h-${b.w}z`;
    })
    .join(' ')}`;
  return (
    <StationScene
      plan={s.plan}
      look="torn"
      pos={{ x: area * ST.cols + ST.cols / 2, y: ST.rows / 2 }}
      facing={0}
      hiker={undefined}
      searched={s.searched}
      darkness={0}
      ring={0}
      camera={{ x: area * ST.cols + ST.cols / 2, y: ST.rows / 2 }}
      over={
        <g data-cameras="">
          {s.bears.map((b, k) =>
            seenIn(b.pos) ? (
              <BearMark key={`b${k}`} bear={b} sight={bearFor(s.tier).sight} day />
            ) : null,
          )}
          {team.searchers.map((x) => {
            const hiker = hikers.find((m) => m.id === x.id);
            if (!hiker || x.stage === 'caught' || x.wait > 0 || !seenIn(x.pos)) return null;
            const spot =
              x.hidden !== null ? s.plan.furniture.find((f) => f.id === x.hidden) : undefined;
            if (spot)
              return (
                <rect
                  key={x.id}
                  x={sx(spot.x) - 0.5}
                  y={sy(spot.y) - 0.5}
                  width={spot.w * ST.cell + 1}
                  height={ST.cell + 1}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.8}
                />
              );
            const walking = x.path.length > 0 || x.move.x !== 0 || x.move.y !== 0;
            return (
              <HikerFigure
                key={x.id}
                hiker={hiker}
                x={sx(x.pos.x)}
                y={sy(x.pos.y) + 4}
                scale={0.9}
                pose={walking ? (Math.floor(s.time * 8) % 2 ? 'walk1' : 'walk2') : 'stand'}
              />
            );
          })}
          {team.honey && <HoneyPot cell={team.honey.cell} />}
          <path d={between} fillRule="evenodd" fill="#0b1209" opacity={0.88} />
          {/* The way to the next area's cameras. */}
          {s.doors.map((d) =>
            d.area === area ? (
              <g key={`${d.x},${d.y}`}>
                <rect
                  x={sx(d.x) + 0.5}
                  y={sy(d.y) + 0.5}
                  width={ST.cell - 1}
                  height={ST.cell - 1}
                  fill={g(5)}
                  stroke={g(8)}
                  strokeWidth={0.6}
                />
                <text
                  x={sx(d.x + 0.5) - d.out.x * 7}
                  y={sy(d.y + 0.5) - d.out.y * 8 + 1.5}
                  fontSize={4.5}
                  textAnchor={d.out.x > 0 ? 'end' : d.out.x < 0 ? 'start' : 'middle'}
                  fill={g(9)}
                  stroke={g(0)}
                  strokeWidth={0.8}
                  paintOrder="stroke"
                  fontFamily="var(--font-pixel)"
                >
                  {CAMERA_WORDS.area(s.doors[d.to]!.area + 1)}
                </text>
              </g>
            ) : null,
          )}
          {rooms.map(({ k, room }) => {
            const b = roomBox(room);
            const dark = team.cams.out.find((o) => o.room === k);
            const mine = k === looking;
            const others = Object.entries(team.cams.at).some(
              ([seat, at]) => Number(seat) !== me && at === k && onCameras(team, Number(seat)),
            );
            return (
              <g key={k}>
                {dark && (
                  <>
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={g(1)} />
                    <path d={snow(b, frame)} fill={g(6)} />
                  </>
                )}
                {others && (
                  <rect
                    x={b.x + 1}
                    y={b.y + 1}
                    width={b.w - 2}
                    height={b.h - 2}
                    fill="none"
                    stroke={g(7)}
                    strokeWidth={0.6}
                    strokeDasharray="2 1.5"
                  />
                )}
                {mine && <Corners {...b} />}
                <text
                  x={b.x + 3}
                  y={b.y + 6.5}
                  fontSize={4.5}
                  fill={g(9)}
                  stroke={g(0)}
                  strokeWidth={0.8}
                  paintOrder="stroke"
                  fontFamily="var(--font-pixel)"
                >
                  {CAMERA_WORDS.camera(k + 1)}
                </text>
                {dark && (
                  <text
                    x={b.x + b.w / 2}
                    y={b.y + b.h / 2 + 1}
                    fontSize={6}
                    textAnchor="middle"
                    fill={RED}
                    stroke={g(9)}
                    strokeWidth={1.4}
                    paintOrder="stroke"
                    fontFamily="var(--font-pixel)"
                  >
                    {mine && can && !phone ? CAMERA_WORDS.hold : CAMERA_WORDS.out}
                  </text>
                )}
                {dark && dark.held > 0 && (
                  <g>
                    <rect
                      x={b.x + b.w / 2 - 14}
                      y={b.y + b.h / 2 + 4}
                      width={28}
                      height={3}
                      fill={g(0)}
                    />
                    <rect
                      x={b.x + b.w / 2 - 13.5}
                      y={b.y + b.h / 2 + 4.5}
                      width={27 * Math.min(1, dark.held / N.out.fixSec)}
                      height={2}
                      fill={g(9)}
                    />
                  </g>
                )}
              </g>
            );
          })}
          {chip && !out && (
            <g opacity={wait > 0 ? 0.6 : 1} data-honey-button="">
              <rect
                x={chip.x}
                y={chip.y}
                width={chip.w}
                height={chip.h}
                rx={1}
                fill={wait > 0 ? g(2) : g(9)}
                stroke={g(0)}
                strokeWidth={0.6}
              />
              <text
                x={chip.x + chip.w / 2}
                y={chip.y + 6.3}
                fontSize={5}
                textAnchor="middle"
                fill={wait > 0 ? g(9) : g(0)}
                fontFamily="var(--font-pixel)"
              >
                {wait > 0 ? CAMERA_WORDS.wait(wait) : CAMERA_WORDS.honey}
              </text>
            </g>
          )}
        </g>
      }
    />
  );
}

/** The frame around the camera being looked at. */
function Corners({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const c = 7;
  return (
    <path
      d={`M${x} ${y + c}V${y}H${x + c} M${x + w - c} ${y}H${x + w}V${y + c} M${x + w} ${y + h - c}V${y + h}H${x + w - c} M${x + c} ${y + h}H${x}V${y + h - c}`}
      fill="none"
      stroke={g(9)}
      strokeWidth={1.4}
    />
  );
}

/** The honey, from the side: a pot with a drip down it. */
export function HoneyPot({ cell }: { cell: { x: number; y: number } }) {
  const x = sx(cell.x + 0.5);
  const y = sy(cell.y + 0.5);
  return (
    <g data-honey="">
      <rect
        x={x - 2.6}
        y={y - 1.6}
        width={5.2}
        height={4.8}
        rx={1.2}
        fill={g(7)}
        stroke={g(0)}
        strokeWidth={0.6}
      />
      <rect
        x={x - 3}
        y={y - 3}
        width={6}
        height={1.6}
        fill={g(9)}
        stroke={g(0)}
        strokeWidth={0.5}
      />
      <path d={`M${x - 1.4} ${y - 1.4}v2.4h1.2v-1h1.4v-1.4z`} fill={g(9)} />
    </g>
  );
}
