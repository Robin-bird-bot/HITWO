/**
 * Black Diamond's trail line (54-difficulty-storm-and-food.md, sections 5.4
 * and 7.3): a straight bar in a trail's line style, solid from the trailhead
 * to how far the hike climbed, with a flag and the number, dotted for the
 * rest up to a small mountain. Ticks where each biome begins, the biomes'
 * names under it, the best so far, and small ✕ marks where other tries ended.
 */
const INK = '#2B2520';
const MUTED = '#6E5A44';
const CREAM = '#FFF8EA';

interface Props {
  width: number;
  height: number;
  /** Rows climbed (the flag), or none yet. */
  climbed?: number | undefined;
  /** The whole trail, in rows. */
  of: number;
  /** One name for each biome, under its part of the line. */
  labels: readonly string[];
  /** The best so far, marked on the line. */
  best?: number | undefined;
  /** Where other tries ended. */
  tries?: readonly number[];
  /** The walked part's color (gold on a Black Diamond summit). */
  walked?: string;
}

export function TrailLine({
  width: W,
  height: H,
  climbed,
  of,
  labels,
  best,
  tries = [],
  walked = '#1F1F24',
}: Props) {
  const x0 = 26;
  const x1 = W - 54;
  const y = H * 0.5;
  const n = Math.max(1, labels.length);
  const at = (v: number) => x0 + (x1 - x0) * (Math.min(of, Math.max(0, v)) / Math.max(1, of));
  const end = at(climbed ?? 0);
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ display: 'block', overflow: 'visible' }}
    >
      <line x1={x0} x2={x1} y1={y} y2={y} stroke={CREAM} strokeWidth={14} strokeLinecap="round" />
      <line
        x1={end}
        x2={x1}
        y1={y}
        y2={y}
        stroke="#8C7F6C"
        strokeWidth={6}
        strokeDasharray="0.1 11"
        strokeLinecap="round"
      />
      {climbed !== undefined && climbed > 0 && (
        <line
          x1={x0}
          x2={end}
          y1={y}
          y2={y}
          stroke={walked}
          strokeWidth={8}
          strokeLinecap="round"
        />
      )}
      {Array.from({ length: n - 1 }, (_, i) => {
        const x = at((of * (i + 1)) / n);
        return (
          <line
            key={i}
            x1={x}
            x2={x}
            y1={y - 13}
            y2={y + 13}
            stroke={MUTED}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        );
      })}
      {labels.map((t, k) => (
        <text
          key={k}
          x={at((of * (k + 0.5)) / n)}
          y={y + 30}
          textAnchor="middle"
          fill={MUTED}
          style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}
        >
          {t}
        </text>
      ))}
      <circle cx={x0} cy={y} r={7} fill={CREAM} stroke="#1F1F24" strokeWidth={3} />
      <polygon
        points={`${x1 + 12},${y + 10} ${x1 + 30},${y - 18} ${x1 + 48},${y + 10}`}
        fill="#9F978A"
        stroke={MUTED}
        strokeWidth={1.5}
      />
      <polygon
        points={`${x1 + 24},${y - 9} ${x1 + 30},${y - 18} ${x1 + 36},${y - 9}`}
        fill="#FBF8F2"
      />
      {tries.map((v, i) => (
        <path
          key={i}
          d={`M${at(v) - 5},${y - 22} l10,10 M${at(v) + 5},${y - 22} l-10,10`}
          stroke={MUTED}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}
      {best !== undefined && (
        <g>
          <circle cx={at(best)} cy={y} r={7} fill={CREAM} stroke={MUTED} strokeWidth={3} />
          <text
            x={at(best)}
            y={y - 18}
            textAnchor="middle"
            fill={MUTED}
            style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}
          >
            BEST {best}
          </text>
        </g>
      )}
      {climbed !== undefined && (
        <g>
          <path d={`M${end},${y} V${y - 34}`} stroke={INK} strokeWidth={2.5} />
          <path d={`M${end},${y - 34} l20,5 l-20,6 Z`} fill={walked} />
          <circle cx={end} cy={y} r={8} fill={walked} stroke={CREAM} strokeWidth={3} />
          <text
            x={end + 24}
            y={y - 22}
            fill={walked}
            style={{ font: '400 16px var(--font-pixel)' }}
          >
            {climbed}
          </text>
        </g>
      )}
    </svg>
  );
}
