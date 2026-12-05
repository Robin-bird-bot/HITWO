/**
 * The Gallery's Patches tab (48-hikers-games-and-gallery.md, section 10.1;
 * 46, section 3.7): every patch, the pass's earned ones sewn on, the rest as
 * stitched outlines with how to earn them.
 */
import type { CSSProperties } from 'react';
import { PATCHES } from '../../content/patches';
import type { TrailPass } from '../../store/passes';
import { MenuIcon } from '../menu/menuIcons';
import styles from './Gallery.module.css';

const PATCH_ICON = { boot: 'boot', peak: 'standard', compass: 'compass', map: 'map' } as const;

export function PatchesTab({ pass }: { pass: Pick<TrailPass, 'patches'> }) {
  const earned = PATCHES.filter((p) => pass.patches.includes(p.id)).length;
  return (
    <>
      <div className={styles.patches}>
        {PATCHES.map((p) => {
          const has = pass.patches.includes(p.id);
          return (
            <div
              key={p.id}
              className={styles.patchCard}
              aria-label={has ? `${p.name}: earned` : `${p.name}: ${p.how}`}
            >
              <span
                className={styles.patch}
                data-outline={!has || undefined}
                style={{ '--pc': p.color } as CSSProperties}
              >
                <MenuIcon name={PATCH_ICON[p.icon]} size={64} />
              </span>
              <span className={styles.patchName}>{p.name}</span>
              {has ? (
                <span className={`${styles.pix} ${styles.patchEarned}`}>✓ EARNED</span>
              ) : (
                <p className={styles.patchHow}>{p.how}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className={`${styles.pix} ${styles.patchesNote}`}>
        {earned} OF {PATCHES.length} PATCHES EARNED
      </p>
    </>
  );
}
