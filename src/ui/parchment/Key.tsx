/**
 * A key: golden or prismatic (55-medium-fixes-caps-and-the-shop.md, section
 * 12), in the caps' colors, for the Trading Post's wallet and Hiker Select's
 * KEYS.
 */
import { useId } from 'react';

const GOLD = [
  ['0', '#FFF1A8'],
  ['.45', '#E7B53A'],
  ['1', '#8E5E12'],
] as const;
const PRISM = [
  ['0', '#FF9BD2'],
  ['.25', '#FFE38A'],
  ['.5', '#9BF2C0'],
  ['.75', '#8FD3FF'],
  ['1', '#C6A2FF'],
] as const;

export function Key({ kind, size = 30 }: { kind: 'gold' | 'prism'; size?: number }) {
  const id = `key-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {(kind === 'gold' ? GOLD : PRISM).map(([at, c]) => (
            <stop key={at} offset={at} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <g
        transform="rotate(-35 20 20)"
        fill={`url(#${id})`}
        stroke="rgba(60,35,5,.7)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      >
        {/* The bow, the shaft and two teeth. */}
        <path
          d="M4 20a7 7 0 1 1 14 0 7 7 0 1 1-14 0zM8 20a3 3 0 1 0 6 0 3 3 0 1 0-6 0z"
          fillRule="evenodd"
        />
        <path d="M17.5 17.8h18.5v4.4h-2.4v4.6h-3.8v-4.6h-2.2v3.2h-3.6v-3.2h-6.5z" />
      </g>
    </svg>
  );
}
