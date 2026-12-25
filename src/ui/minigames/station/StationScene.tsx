/**
 * The station engine's picture (47-opportunities-and-new-challenges.md,
 * section 6.6), shared by Bountiful Ranger Station and Abandoned Ranger
 * Station: the floor plan in the greens, the furniture, the hiker, and the
 * dark laid over it all except the headlamp's cone and the ring around the
 * hiker (both cut by walls). Games draw their own things in `lit`
 * (shown only where it's light) and `over` (always on top).
 *
 * A station bigger than the screen scrolls (48-hikers-games-and-gallery.md,
 * section 6.4): with a `camera`, that spot sits in the middle of the view
 * and the rest is cut off at its edges. Hiding spots look like what they
 * are (a locker's door, a barrel's lid); `highlight` gives pieces a soft
 * outline (furniture not searched yet).
 *
 * Other lights (a ranger's flashlight, 53 section 10) are cut out of the
 * dark as brightly as the headlamp, but only inside the hiker's line of
 * sight, so they never show through a wall. `shaking` pieces (haunted ones)
 * rattle, their doors open a crack.
 *
 * In pixel art (57-minigame-changes.md, section 2) once the sprite sheet has
 * loaded: the floor, walls, rugs and what lies about baked into one picture
 * a plan, and each piece of furniture its own sprite (a searched one
 * fainter). `look` is Abandoned's `torn` or Bountiful's `dusty`. Until the
 * sheet loads, the flat drawing.
 */
import { useId, type ReactNode } from 'react';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import { pieceSprite, type StationLook } from '../../../minigames/station/art';
import type { Furniture, Plan } from '../../../minigames/station/plan';
import { lampPolygon, ringPolygon, sightPolygon } from '../../../minigames/station/sight';
import type { MinigameHiker } from '../../../minigames/types';
import { HikerFigure } from '../shell/HikerFigure';

import { cameraShift, sx, sy, VIEW } from './coords';
import { DARK, DARKNESS } from './Flashlight';
import { holes } from './holes';
import { FloorLayer, Sprite } from './SpriteArt';
import { bakedFloor, useStationSprites, type StationSprites } from './stationSprites';

const ST = BALANCE.minigames.station;
const ART = ST.art;

type Pt = { x: number; y: number };

/** Another light in the station: its area (cells), and a faint tint over it. */
export interface Light {
  points: readonly Pt[];
  tint: string;
  opacity: number;
}

const NO_LIGHTS: readonly Light[] = [];

/** A shaking piece's rattle (scene units and degrees) at time `t`: small and quick. */
const rattle = (t: number, id: number) => ({
  dx: Math.sin(t * 53 + id) * 0.45,
  deg: Math.sin(t * 37 + id * 2) * 3,
});

/** A door (or lid) open a crack: a dark gap along the front with a faint glow inside. */
function Crack({ f }: { f: Furniture }) {
  const x = sx(f.x) + 0.6;
  const y = sy(f.y) + 0.6;
  const w = f.w * ST.cell - 1.2;
  const h = ST.cell - 1.2;
  if (f.kind === 'barrel') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    return (
      <path
        d={`M${cx - h / 2 + 0.6} ${cy + 1} A${h / 2 - 0.6} ${h / 2 - 0.6} 0 0 0 ${cx + h / 2 - 0.6} ${cy + 1}`}
        fill="none"
        stroke={g(0)}
        strokeWidth={1}
      />
    );
  }
  return (
    <g>
      <rect x={x + 0.8} y={y + h - 1.9} width={w - 1.6} height={1.1} fill={g(0)} />
      <rect x={x + 1.4} y={y + h - 1.5} width={w - 2.8} height={0.35} fill={g(8)} opacity={0.7} />
    </g>
  );
}

function Piece({ f, done }: { f: Furniture; done: boolean }) {
  const x = sx(f.x) + 0.6;
  const y = sy(f.y) + 0.6;
  const w = f.w * ST.cell - 1.2;
  const h = ST.cell - 1.2;
  const fill = done
    ? g(5)
    : f.kind === 'footlocker'
      ? g(0)
      : f.kind === 'locker' || f.kind === 'barrel'
        ? g(4)
        : g(3);
  // A barrel from above: its lid, a rim and two staves across.
  if (f.kind === 'barrel') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = h / 2;
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill={fill} stroke={g(1)} strokeWidth={0.5} />
        <circle cx={cx} cy={cy} r={r - 1.2} fill="none" stroke={g(2)} strokeWidth={0.5} />
        <path
          d={`M${cx - r + 1.6} ${cy - 0.9} h${2 * r - 3.2} M${cx - r + 1.6} ${cy + 0.9} h${2 * r - 3.2}`}
          stroke={g(2)}
          strokeWidth={0.4}
        />
      </g>
    );
  }
  // A locker: a door with vents at the top and a handle.
  if (f.kind === 'locker')
    return (
      <g>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={0.6}
          fill={fill}
          stroke={g(1)}
          strokeWidth={0.5}
        />
        <path
          d={`M${x + 1.2} ${y + 1.2} h${w - 2.4} M${x + 1.2} ${y + 2.1} h${w - 2.4} M${x + 1.2} ${y + 3} h${w - 2.4}`}
          stroke={g(2)}
          strokeWidth={0.4}
        />
        <rect x={x + w - 2} y={y + h / 2 + 0.4} width={0.9} height={1.6} fill={g(8)} />
      </g>
    );
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={1} fill={fill} stroke={g(1)} strokeWidth={0.5} />
      {f.kind === 'shelf' && (
        <path d={`M${x + 1} ${y + h / 2} h${w - 2}`} stroke={g(5)} strokeWidth={0.5} />
      )}
      {f.kind === 'footlocker' && (
        <rect x={x + w / 2 - 1} y={y + h / 2 - 1} width={2} height={2} fill={g(6)} />
      )}
    </g>
  );
}

/** A piece in pixel art: its sprite, fainter once searched. */
function PieceArt({
  sprites,
  plan,
  f,
  look,
  done,
}: {
  sprites: StationSprites;
  plan: Plan;
  f: Furniture;
  look: StationLook;
  done: boolean;
}) {
  return (
    <Sprite
      sprites={sprites}
      name={pieceSprite(plan, f, look)}
      x={sx(f.x)}
      y={sy(f.y)}
      {...(done ? { opacity: ART.searched } : {})}
    />
  );
}

export function StationScene({
  plan,
  look,
  pos,
  facing,
  hiker,
  searched,
  lit,
  over,
  hidden = false,
  pose = 'stand',
  darkness = DARKNESS,
  camera,
  highlight = [],
  lights: own = NO_LIGHTS,
  lamps = NO_LIGHTS,
  ring: ringCells,
  shaking,
}: {
  plan: Plan;
  /** The pixel art's look: Abandoned's `torn`, Bountiful's `dusty`. */
  look: StationLook;
  pos: { x: number; y: number };
  facing: number;
  hiker: MinigameHiker | undefined;
  searched: readonly number[];
  lit?: ReactNode;
  over?: ReactNode;
  hidden?: boolean;
  pose?: 'stand' | 'walk1' | 'walk2';
  darkness?: number;
  /** A big station: the spot (cells) in the middle of the view; the station scrolls. */
  camera?: { x: number; y: number };
  /** Pieces with a soft outline (seen only in the light). */
  highlight?: readonly number[];
  /** Other lights, shown only where the hiker could see. */
  lights?: readonly Light[];
  /** Online: the other hikers' headlamps, shown the same way (88, section 3). */
  lamps?: readonly Light[];
  /** Only a ring of light this wide (cells), and no headlamp (online, with someone on the cameras). */
  ring?: number;
  /** Pieces that rattle with their doors open a crack, and the time that shakes them (fixed: still). */
  shaking?: { ids: readonly number[]; t: number };
}) {
  const lights = lamps.length ? [...own, ...lamps] : own;
  const id = useId().replace(/:/g, '');
  const lightClip = `${id}l`;
  const lightsClip = `${id}o`;
  const clip = `${id}c`;
  const sightClip = `${id}s`;
  const lamp = ringCells === undefined ? lampPolygon(plan, pos, facing) : [];
  const ring = ringPolygon(plan, pos, ringCells);
  const pts = (ps: readonly Pt[]) => ps.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
  // Other lights show only in the hiker's line of sight.
  const sight = lights.length ? sightPolygon(plan, pos) : null;
  const inSight = (children: ReactNode) =>
    sight ? <g clipPath={`url(#${sightClip})`}>{children}</g> : null;
  // The dark covers the whole screen wherever the station is drawn.
  const shift = camera ? cameraShift(camera) : { x: 0, y: 0 };
  const screen = { x: -shift.x, y: -shift.y, width: 320, height: 240 };
  const outlined = plan.furniture.filter((f) => highlight.includes(f.id));
  // The pixel art, once the sheet is in (57, 2.4); the flat drawing till then.
  const sprites = useStationSprites();
  const floor = sprites ? bakedFloor(plan, look, sprites) : null;
  const art = sprites && floor ? sprites : null;
  const piece = (f: Furniture, done: boolean) =>
    art ? (
      <PieceArt sprites={art} plan={plan} f={f} look={look} done={done} />
    ) : (
      <Piece f={f} done={done} />
    );
  const below = (
    <>
      {/* The floor and the walls. */}
      {floor ? (
        <FloorLayer plan={plan} href={floor} x={sx(0)} y={sy(0)} />
      ) : (
        <>
          <rect
            x={sx(0)}
            y={sy(0)}
            width={plan.cols * ST.cell}
            height={plan.rows * ST.cell}
            fill={g(6)}
          />
          {plan.walls.map((w, k) =>
            w ? (
              <rect
                key={k}
                x={sx(k % plan.cols)}
                y={sy(Math.floor(k / plan.cols))}
                width={ST.cell}
                height={ST.cell}
                fill={g(1)}
              />
            ) : null,
          )}
        </>
      )}
      {plan.furniture.map((f) => {
        if (!shaking?.ids.includes(f.id))
          return <g key={f.id}>{piece(f, searched.includes(f.id))}</g>;
        const r = rattle(shaking.t, f.id);
        const cx = sx(f.x + f.w / 2);
        const cy = sy(f.y + 0.5);
        return (
          <g key={f.id} transform={`translate(${r.dx} 0) rotate(${r.deg} ${cx} ${cy})`}>
            {piece(f, false)}
            <Crack f={f} />
          </g>
        );
      })}
      {outlined.map((f) => (
        <rect
          key={`h${f.id}`}
          x={sx(f.x) - 0.6}
          y={sy(f.y) - 0.6}
          width={f.w * ST.cell + 1.2}
          height={ST.cell + 1.2}
          rx={1.6}
          fill="none"
          stroke={g(8)}
          strokeWidth={0.7}
          opacity={0.6}
        />
      ))}
      {lit}
    </>
  );
  const station = (
    <g>
      {below}
      {/* The dark over it all, then what the light falls on drawn again on top,
          cut to the light: clip paths, not a mask (86, section 3). */}
      <defs>
        {sight && (
          <clipPath id={sightClip}>
            <polygon points={pts(sight)} />
          </clipPath>
        )}
        <clipPath id={lightClip}>
          <path d={holes([lamp, ring])} />
        </clipPath>
        {lights.length > 0 && (
          <clipPath id={lightsClip}>
            <path d={holes(lights.map((l) => l.points))} />
          </clipPath>
        )}
      </defs>
      <rect {...screen} fill={DARK} opacity={darkness} />
      <g clipPath={`url(#${lightClip})`}>{below}</g>
      {lights.length > 0 && inSight(<g clipPath={`url(#${lightsClip})`}>{below}</g>)}
      {inSight(
        lights.map((l, k) => (
          <polygon key={k} points={pts(l.points)} fill={l.tint} opacity={l.opacity} />
        )),
      )}
      {/* The hiker, always seen. */}
      {hiker && !hidden && (
        <HikerFigure hiker={hiker} x={sx(pos.x)} y={sy(pos.y) + 4} scale={0.9} pose={pose} />
      )}
      {over}
    </g>
  );
  if (!camera) return station;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <g transform={`translate(${shift.x} ${shift.y})`}>{station}</g>
      </g>
    </g>
  );
}
