/**
 * The Gallery (48-hikers-games-and-gallery.md, section 10), from the menu's
 * Gallery button: a parchment window with its tabs along the top.
 *
 * - **Stamps:** the pass's stamps in five tiers, their caps to collect, and
 *   the 6 on the pass (74-stamps-daily-and-pass-and-play.md, section 3.8).
 * - **Art:** the poster wall (49-tutorial-gallery-and-rewards.md, section 1.2),
 *   and the hikers, items, rangers, traits and biomes (76, section 5).
 *
 * The Minigames have their own mode since Dec 6 (`GalleryMode`,
 * 50-gallery-mode-fixes-and-new-looks.md, section 1). It opens from the
 * chooser on the tab picked there (49, section 1.1). BACK in its corner, or
 * Esc, goes back to the chooser; × closes everything.
 */
import { useRef, useState } from 'react';
import type { TrailPass } from '../../store/passes';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import type { ArtOpen } from './ArtBig';
import { ArtTab } from './ArtTab';
import { GALLERY_TABS, type GalleryWindowTab } from './gallery';
import { PassStrip, StampsTab } from '../stamps/StampsPage';
import { slotTapped, useStampsPage } from '../stamps/stampsPageState';
import styles from './Gallery.module.css';

/** Where the window sits on the stage. */
const BOX = { left: 120, top: 40, width: 1360, height: 920 } as const;

export function GalleryWindow({
  pass,
  dev,
  initialTab = 'stamps',
  onBack,
  onClose,
}: {
  pass: TrailPass;
  /** Dev mode (`?debug`): every poster unlocked. */
  dev: boolean;
  /** The tab picked in the chooser. */
  initialTab?: GalleryWindowTab;
  /** BACK (or Esc): back to the chooser. Without it, Esc closes. */
  onBack?(): void;
  onClose(): void;
}) {
  const [tab, setTab] = useState<GalleryWindowTab>(initialTab);
  const [artOpen, setArtOpen] = useState<ArtOpen | null>(null);
  const [shake, setShake] = useState(0);
  const [soon, setSoon] = useState<string | null>(null);
  const soonTimer = useRef(0);
  const stamps = useStampsPage();

  const pickTab = (id: GalleryWindowTab) => {
    const t = GALLERY_TABS.find((x) => x.id === id);
    if (t?.soon) {
      setShake((n) => n + 1);
      setSoon(`${t.label}: COMING SOON`);
      window.clearTimeout(soonTimer.current);
      soonTimer.current = window.setTimeout(() => setSoon(null), 1300);
      return;
    }
    setTab(id);
  };

  return (
    <ParchWindow
      kicker={`GALLERY · ${pass.name.toUpperCase()}`}
      kickerColor="#2F6FA8"
      title="Gallery"
      box={BOX}
      className={styles.window}
      holdEscape={!!artOpen}
      {...(onBack ? { onEscape: onBack } : {})}
      onClose={onClose}
    >
      {onBack && (
        <button
          type="button"
          className={`${parch.btn} ${styles.cornerBack}`}
          data-gallery-back
          onClick={onBack}
        >
          <Tri dir="left" /> BACK
        </button>
      )}
      <div className={styles.bar} role="tablist" aria-label="Gallery">
        {GALLERY_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === t.id}
            data-soon={t.soon || undefined}
            data-shake={t.soon && shake > 0 ? shake % 2 : undefined}
            data-sound={t.soon ? 'ui.error' : undefined}
            aria-label={t.soon ? `${t.label}: coming soon` : t.label}
            onClick={() => pickTab(t.id)}
          >
            {t.label}
            {t.soon && <span className={`${styles.pix} ${styles.soonTag}`}>SOON</span>}
          </button>
        ))}
        {soon && (
          <span className={`${styles.pix} ${styles.soonNote}`} role="status">
            {soon}
          </span>
        )}
        {tab === 'stamps' && (
          <PassStrip
            pass={pass}
            asking={stamps.asking}
            onSlot={(id) => slotTapped(pass, stamps, id)}
          />
        )}
      </div>
      {tab === 'stamps' && <StampsTab pass={pass} page={stamps} />}
      {tab === 'art' && <ArtTab pass={pass} dev={dev} open={artOpen} onOpen={setArtOpen} />}
    </ParchWindow>
  );
}
