/**
 * The station engine's picture (47-opportunities-and-new-challenges.md,
 * section 6.6), shared by Abandoned Ranger Station and Creepy Ranger
 * Station: the floor plan in the greens, the furniture, the hiker, and the
 * dark laid over it all except the headlamp's cone and the ring around the
 * hiker (both cut by walls). Games draw their own things in `lit`
 * (shown only where it's light) and `over` (always on top).
 */
import { useId, type ReactNode } from 'react';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import type { Furniture, Plan } from '../../../minigames/station/plan';
import { lampPolygon, ringPolygon } from '../../../minigames/station/sight';
import type { MinigameHiker } from '../../../minigames/types';
import { HikerFigure } from '../shell/HikerFigure';

import { sx, sy } from './coords';

const ST = BALANCE.minigames.station;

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
        ? g(2)
        : g(3);
  if (f.kind === 'barrel')
    return (
      <circle cx={x + w / 2} cy={y + h / 2} r={h / 2} fill={fill} stroke={g(1)} strokeWidth={0.5} />
    );
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={1} fill={fill} stroke={g(1)} strokeWidth={0.5} />
      {f.kind === 'locker' && (
        <path d={`M${x + w / 2} ${y + 1} v${h - 2}`} stroke={g(5)} strokeWidth={0.5} />
      )}
      {f.kind === 'shelf' && (
        <path d={`M${x + 1} ${y + h / 2} h${w - 2}`} stroke={g(5)} strokeWidth={0.5} />
      )}
      {f.kind === 'footlocker' && (
        <rect x={x + w / 2 - 1} y={y + h / 2 - 1} width={2} height={2} fill={g(6)} />
      )}
    </g>
  );
}

export function StationScene({
  plan,
  pos,
  facing,
  hiker,
  searched,
  lit,
  over,
  hidden = false,
  pose = 'stand',
  darkness = 0.94,
}: {
  plan: Plan;
  pos: { x: number; y: number };
  facing: number;
  hiker: MinigameHiker | undefined;
  searched: readonly number[];
  lit?: ReactNode;
  over?: ReactNode;
  hidden?: boolean;
  pose?: 'stand' | 'walk1' | 'walk2';
  darkness?: number;
}) {
  const mask = useId().replace(/:/g, '');
  const lamp = lampPolygon(plan, pos, facing);
  const ring = ringPolygon(plan, pos);
  const pts = (ps: { x: number; y: number }[]) => ps.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
  return (
    <g>
      {/* The floor and the walls. */}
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
      {plan.furniture.map((f) => (
        <Piece key={f.id} f={f} done={searched.includes(f.id)} />
      ))}
      {lit}
      {/* The dark, with the light cut out of it. */}
      <defs>
        <mask id={mask}>
          <rect x={0} y={0} width={320} height={240} fill="#fff" />
          <polygon points={pts(lamp)} fill="#000" />
          <polygon points={pts(ring)} fill="#000" />
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={320}
        height={240}
        fill="#0b1209"
        opacity={darkness}
        mask={`url(#${mask})`}
      />
      {/* The hiker, always seen. */}
      {hiker && !hidden && (
        <HikerFigure hiker={hiker} x={sx(pos.x)} y={sy(pos.y) + 4} scale={0.9} pose={pose} />
      )}
      {over}
    </g>
  );
}
