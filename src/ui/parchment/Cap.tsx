/**
 * A bottle cap: golden or prismatic (46-menu-and-trail-passes.md, section
 * 2.3; the prototype's `cap()` in docs/mockups/menu/prototype/ui.js).
 */
import { useId } from 'react';

const TEETH = Array.from({ length: 42 }, (_, i) => {
  const r = i % 2 ? 16.6 : 19;
  const a = (i / 42) * Math.PI * 2;
  return `${(20 + r * Math.cos(a)).toFixed(2)},${(20 + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

const GOLD = [
  ['0', '#FFF1A8'],
  ['.45', '#E7B53A'],
  ['1', '#8E5E12'],
] as const;
const PRISM = [
  ['0', '#FF9BD2'],
  ['.2', '#FFE38A'],
  ['.4', '#9BF2C0'],
  ['.6', '#8FD3FF'],
  ['.8', '#C6A2FF'],
  ['1', '#FF9BD2'],
] as const;

export function Cap({ kind, size = 34 }: { kind: 'gold' | 'prism'; size?: number }) {
  const id = `cap-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {(kind === 'gold' ? GOLD : PRISM).map(([at, c]) => (
            <stop key={at} offset={at} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <polygon points={TEETH} fill={`url(#${id})`} stroke="rgba(60,35,5,.45)" strokeWidth={0.6} />
      <circle
        cx={20}
        cy={20}
        r={13.2}
        fill={`url(#${id})`}
        stroke="rgba(255,255,255,.55)"
        strokeWidth={1.2}
      />
      <circle cx={20} cy={20} r={10.5} fill="none" stroke="rgba(80,50,10,.28)" strokeWidth={0.8} />
      <path
        d="M20 12.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z"
        fill={kind === 'gold' ? '#FFF4C2' : '#FFFFFF'}
        opacity={0.85}
      />
      <ellipse
        cx={14}
        cy={12}
        rx={6}
        ry={2.6}
        fill="#fff"
        opacity={0.45}
        transform="rotate(-35 14 12)"
      />
    </svg>
  );
}
