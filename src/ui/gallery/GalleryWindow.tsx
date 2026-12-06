/**
 * The Gallery (48-hikers-games-and-gallery.md, section 10), from the menu's
 * Gallery button: a parchment window with three tabs along the top.
 *
 * - **Minigames:** the grid of stills, the type chips and the tier mode; a
 *   game opens its page, and PLAY plays it over everything (test mode:
 *   nothing is saved).
 * - **Patches:** the pass's patches, earned ones sewn on.
 * - **Art:** the poster wall (49-tutorial-gallery-and-rewards.md, section 1.2).
 *
 * It opens from the chooser on the tab picked there (49, section 1.1). BACK
 * in its corner, or Esc, goes back to the chooser; × closes everything. In a
 * game, the TrailMate's side buttons STOP it (49, section 2).
 */
import { useRef, useState } from 'react';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import type { MinigameHiker, MinigameSettings, Tier } from '../../minigames/types';
import type { TrailPass } from '../../store/passes';
import { MinigameFlow } from '../minigames/MinigameFlow';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import type { ArtPoster } from './art';
import { ArtTab } from './ArtTab';
import { GALLERY_TABS, TIER_MODE_START, type Chip, type GalleryTab } from './gallery';
import { GamePage } from './GamePage';
import { MinigamesTab, TierMode } from './MinigamesTab';
import { PatchesTab } from './PatchesTab';
import styles from './Gallery.module.css';

/** Where the window sits on the stage. */
const BOX = { left: 120, top: 40, width: 1360, height: 920 } as const;

export interface Playing {
  challenge: MinigameChallenge;
  hikers: readonly MinigameHiker[];
  settings: MinigameSettings;
}

export function GalleryWindow({
  pass,
  dev,
  initialTab = 'minigames',
  onBack,
  onClose,
}: {
  pass: TrailPass;
  /** Dev mode (`?debug`): every game and poster unlocked, and MORE SETTINGS on a game's page. */
  dev: boolean;
  /** The tab picked in the chooser. */
  initialTab?: GalleryTab;
  /** BACK (or Esc): back to the chooser. Without it, Esc closes. */
  onBack?(): void;
  onClose(): void;
}) {
  const [tab, setTab] = useState<GalleryTab>(initialTab);
  const [poster, setPoster] = useState<ArtPoster | null>(null);
  const [chip, setChip] = useState<Chip>('all');
  const [tierMode, setTierMode] = useState<Tier>(TIER_MODE_START);
  const [gameId, setGameId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [shake, setShake] = useState(0);
  const [soon, setSoon] = useState<string | null>(null);
  const soonTimer = useRef(0);
  const game = gameId ? MINIGAME_BY_ID.get(gameId) : undefined;

  const pickTab = (id: GalleryTab) => {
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
    <>
      <ParchWindow
        kicker={`GALLERY · ${pass.name.toUpperCase()}`}
        kickerColor="#2F6FA8"
        title="Gallery"
        box={BOX}
        className={styles.window}
        holdEscape={!!playing || !!poster}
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
            ◀ BACK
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
          {tab === 'minigames' && !game && <TierMode tier={tierMode} onTier={setTierMode} />}
        </div>

        {tab === 'minigames' &&
          (game ? (
            <GamePage
              key={game.id}
              info={game}
              pass={pass}
              dev={dev}
              tier={tierMode}
              onBack={() => setGameId(null)}
              onPlay={setPlaying}
            />
          ) : (
            <MinigamesTab
              pass={pass}
              dev={dev}
              chip={chip}
              tier={tierMode}
              onChip={setChip}
              onPick={setGameId}
            />
          ))}
        {tab === 'patches' && <PatchesTab pass={pass} />}
        {tab === 'art' && <ArtTab pass={pass} dev={dev} open={poster} onOpen={setPoster} />}
      </ParchWindow>
      {playing && (
        <MinigameFlow
          challenge={playing.challenge}
          hikers={playing.hikers}
          settings={playing.settings}
          testMode
          backLabel="BACK TO GALLERY"
          onBack={() => setPlaying(null)}
          onStop={() => setPlaying(null)}
        />
      )}
    </>
  );
}
