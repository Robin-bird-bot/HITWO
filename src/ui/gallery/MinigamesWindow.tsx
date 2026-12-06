/**
 * The Minigame Gallery's window (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.1): full screen, the chips, the tier mode and the grid of tiles,
 * with no Art or Patches tabs. A tile opens its page; PLAY plays it over
 * everything with the picked hikers (test mode: nothing is saved).
 *
 * - **BACK** returns to Who's Playing?; **EXIT** (or Esc on the grid, or ✕)
 *   goes back to the menu. Esc on a page goes back to the grid.
 * - In a game, the TrailMate's side buttons STOP it (49, section 2).
 */
import { useMemo, useState } from 'react';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import type { GalleryTile } from '../../minigames/galleryTiles';
import type { MinigameHiker, MinigameSettings, Tier } from '../../minigames/types';
import type { TrailPass } from '../../store/passes';
import { MinigameFlow } from '../minigames/MinigameFlow';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { galleryHikers, TIER_MODE_START, type Chip } from './gallery';
import { GamePage } from './GamePage';
import { MinigameGrid, TierMode } from './MinigameGrid';
import styles from './Gallery.module.css';

/** Where the window sits on the stage: nearly all of it. */
const BOX = { left: 30, top: 24, width: 1540, height: 952 } as const;
/** The grid's width inside it, less its scrollbar. */
const GRID_PX = 1440;

export interface Playing {
  challenge: MinigameChallenge;
  hikers: readonly MinigameHiker[];
  settings: MinigameSettings;
}

export function MinigamesWindow({
  pass,
  dev,
  hikerIds,
  onBack,
  onExit,
}: {
  pass: TrailPass;
  /** Dev mode (`?debug`): every tile open, and the developer settings. */
  dev: boolean;
  /** Who's Playing?'s picks. */
  hikerIds: readonly string[];
  /** BACK: to Who's Playing?. */
  onBack(): void;
  /** EXIT: to the menu. */
  onExit(): void;
}) {
  const [chip, setChip] = useState<Chip>('all');
  const [tierMode, setTierMode] = useState<Tier>(TIER_MODE_START);
  const [tile, setTile] = useState<GalleryTile | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const stills = useMemo(() => galleryHikers(hikerIds), [hikerIds]);

  return (
    <>
      <ParchWindow
        kicker={`MINIGAME GALLERY · ${pass.name.toUpperCase()}`}
        kickerColor="#2E7D6B"
        title="Minigames"
        box={BOX}
        className={styles.window}
        dimCloses={false}
        holdEscape={!!playing}
        onEscape={tile ? () => setTile(null) : onExit}
        onClose={onExit}
      >
        <div className={styles.cornerButtons}>
          <button type="button" className={parch.btn} data-gallery-back onClick={onBack}>
            ◀ BACK
          </button>
          <button type="button" className={parch.btn} data-gallery-exit onClick={onExit}>
            EXIT
          </button>
        </div>
        {tile ? (
          <GamePage
            key={tile.key}
            tile={tile}
            hikerIds={hikerIds}
            dev={dev}
            tier={tierMode}
            onBack={() => setTile(null)}
            onPlay={setPlaying}
          />
        ) : (
          <MinigameGrid
            record={pass.record}
            dev={dev}
            chip={chip}
            tier={tierMode}
            hikers={stills}
            gridPx={GRID_PX}
            onChip={setChip}
            onPick={setTile}
            aside={<TierMode tier={tierMode} onTier={setTierMode} />}
          />
        )}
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
