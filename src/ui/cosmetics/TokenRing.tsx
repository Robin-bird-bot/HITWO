/**
 * A token ring (55-medium-fixes-caps-and-the-shop.md, section 16.1), drawn
 * round a token of `size` px from just outside the hiker's color ring. It
 * sits inside the token, so it walks with it, and never takes a click.
 * Campfire flickers and Aurora's colors drift round, slowly; both are still
 * under reduced motion.
 */
import { memo, useMemo, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import type { TokenRing as Ring } from '../../content/tokenRings';
import { auroraArcs, campfireFlames, ringGeometry, ropeTwists, wreathParts } from './ringLook';
import styles from './TokenRing.module.css';

export function TokenRing({ ring, size, gap }: { ring: Ring; size: number; gap: number }) {
  // The ring's paths are worked out once per look and size, not on every move of the token.
  const g = useMemo(() => ringGeometry(size, gap), [size, gap]);
  const L = BALANCE.cosmetics.rings.look;
  const motion = 'motion' in ring ? ring.motion : undefined;
  const style = {
    left: -g.offset,
    top: -g.offset,
    '--flicker': `${L.flickerSec}s`,
    '--shift': `${L.shiftSec}s`,
    ...('glow' in ring.colors ? { '--glow': ring.colors.glow } : {}),
  } as CSSProperties;
  return (
    <svg
      className={styles.ring}
      data-ring-look={ring.id}
      data-motion={motion}
      width={g.box}
      height={g.box}
      viewBox={`0 0 ${g.box} ${g.box}`}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <RingBody ring={ring} g={g} />
    </svg>
  );
}

const RingBody = memo(function RingBody({
  ring,
  g,
}: {
  ring: Ring;
  g: ReturnType<typeof ringGeometry>;
}) {
  const c = g.center;
  if (ring.id === 'trailRope') {
    const { twists, shine } = ropeTwists(g);
    const k = ring.colors;
    return (
      <>
        <circle cx={c} cy={c} r={g.mid} fill="none" stroke={k.edge} strokeWidth={g.width + 1.6} />
        <circle cx={c} cy={c} r={g.mid} fill="none" stroke={k.rope} strokeWidth={g.width} />
        <path d={twists} stroke={k.twist} strokeWidth={Math.max(1, g.width * 0.24)} />
        <path
          d={shine}
          stroke={k.shine}
          strokeWidth={Math.max(0.8, g.width * 0.14)}
          strokeLinecap="round"
        />
      </>
    );
  }
  if (ring.id === 'pineWreath') {
    const k = ring.colors;
    const { needles, berries } = wreathParts(g, k.needles.length);
    return (
      <>
        <circle cx={c} cy={c} r={g.mid} fill="none" stroke={k.bough} strokeWidth={g.width * 0.8} />
        {needles.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke={k.needles[i]}
            strokeWidth={Math.max(0.9, g.width * 0.16)}
            strokeLinecap="round"
          />
        ))}
        {berries.map((b, i) => (
          <g key={i}>
            <circle cx={b.cx} cy={b.cy} r={b.r} fill={k.berry} />
            <circle
              cx={b.cx - b.r * 0.35}
              cy={b.cy - b.r * 0.35}
              r={b.r * 0.35}
              fill={k.berryShine}
            />
          </g>
        ))}
      </>
    );
  }
  if (ring.id === 'campfire') {
    const k = ring.colors;
    const sets = campfireFlames(g);
    return (
      <>
        <circle
          cx={c}
          cy={c}
          r={g.inner + g.width * 0.3}
          fill="none"
          stroke={k.ember}
          strokeWidth={g.width * 0.6}
        />
        {(['a', 'b'] as const).map((s) => (
          <g key={s} className={styles[s]}>
            <path d={sets[s].flame} fill={k.flame} />
            <path d={sets[s].heart} fill={k.heart} />
          </g>
        ))}
      </>
    );
  }
  return (
    <g className={styles.spin}>
      {auroraArcs(g, ring.colors.bands).map((a, i) => (
        <path key={i} d={a.d} fill="none" stroke={a.color} strokeWidth={g.width} />
      ))}
    </g>
  );
});
