/**
 * A bear from above and the way it's looking (55-medium-fixes-caps-and-the-shop.md,
 * section 2), red while it's after someone: in the hiker's light, or on the
 * cameras (88-minigames-online.md, section 3).
 */
import { BALANCE } from '../../../config/balance';
import type { Bear } from '../../../minigames/creepyStation/logic';
import { g, RED } from '../../../minigames/greens';
import { sx, sy } from '../station/coords';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;

/** `sight`: how far it sees (cells). `day`: over a lit floor (the cameras), so its look is drawn dark. */
export function BearMark({ bear: b, sight, day }: { bear: Bear; sight: number; day?: boolean }) {
  const half = (CS.bear.coneDeg * Math.PI) / 360;
  const r = sight * ST.cell;
  const x = sx(b.pos.x);
  const y = sy(b.pos.y);
  return (
    <g>
      <path
        d={`M${x} ${y} L${x + Math.cos(b.facing - half) * r} ${y + Math.sin(b.facing - half) * r} A${r} ${r} 0 0 1 ${x + Math.cos(b.facing + half) * r} ${y + Math.sin(b.facing + half) * r}z`}
        fill={b.mode === 'chase' ? RED : g(day ? 0 : 9)}
        opacity={day ? 0.3 : 0.14}
      />
      <ellipse cx={x} cy={y} rx={4.5} ry={4} fill={g(0)} />
      <circle
        cx={x + Math.cos(b.facing) * 3.5}
        cy={y + Math.sin(b.facing) * 3.5}
        r={2.4}
        fill={g(0)}
      />
      <circle
        cx={x + Math.cos(b.facing - 0.9) * 3}
        cy={y + Math.sin(b.facing - 0.9) * 3}
        r={1.2}
        fill={g(1)}
      />
      <circle
        cx={x + Math.cos(b.facing + 0.9) * 3}
        cy={y + Math.sin(b.facing + 0.9) * 3}
        r={1.2}
        fill={g(1)}
      />
      {b.mode === 'chase' && (
        <text
          x={x}
          y={y - 6}
          fontSize={7}
          textAnchor="middle"
          fill={RED}
          fontFamily="var(--font-pixel)"
        >
          !
        </text>
      )}
    </g>
  );
}
