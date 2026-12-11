/**
 * A card's poster, or its placeholder (47-opportunities-and-new-challenges.md,
 * section 10): for a card with no poster yet, the card back's color with its
 * topo lines faint, the name big in the poster font, and POSTER COMING SOON
 * small. The card reveal, the challenge pop-up and the Gallery's tiles draw
 * it. A poster not in yet when it shows fades in once it is, rather than
 * popping (fade.ts, ART_FADE; 63-phone-patch.md, section 8).
 */
import { useState } from 'react';
import { ART_FADE, imgFadeRef } from '../loading/fade';
import { backColors, type RevealKind } from './revealTimeline';
import { topoPaths } from './posterPath';
import styles from './Poster.module.css';

/** Light backgrounds take dark words. */
function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

export function Poster({
  src,
  id,
  name,
  kind,
  tier,
}: {
  /** Undefined: the placeholder at once. */
  src?: string | undefined;
  /** The card's id (seeds the topo lines). */
  id: string;
  name: string;
  kind: RevealKind;
  tier: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (src && failed !== src) {
    return (
      <img
        ref={imgFadeRef}
        className={`${styles.img} ${ART_FADE}`}
        src={src}
        alt=""
        draggable={false}
        onError={() => setFailed(src)}
      />
    );
  }
  const c = backColors(kind, tier);
  return (
    <div
      className={styles.placeholder}
      style={{ background: c.bg, color: isLight(c.bg) ? c.line : '#FBF4E2' }}
      data-placeholder=""
    >
      <svg
        className={styles.topo}
        viewBox="0 0 200 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        {topoPaths(id).map((d, i) => (
          <path key={i} d={d} fill="none" stroke={c.line} strokeWidth={1.6} />
        ))}
      </svg>
      <span className={styles.name}>{name}</span>
      <span className={styles.soon}>POSTER COMING SOON</span>
    </div>
  );
}
