/**
 * Dodge's page in the Minigame Gallery (52-gallery-dodge-biome-games-and-muffin.md,
 * section 1.3): a game page with a CREATURE picker over the tier. Each chip
 * is a creature's head and name; picking one plays that creature (its card's
 * settings, and the Eagle's version), and the page's poster and still follow.
 *
 * - A creature whose card hasn't been seen on the pass is greyed with a lock
 *   and "Meet it on the trail to play it here." (all open in dev mode). The
 *   Woods Monster is open once any Dodge card is.
 * - The tier stays when another creature is picked.
 */
import { useState } from 'react';
import type { PlayerColorId } from '../../content/playerColors';
import {
  creatureTile,
  DODGE_CREATURES,
  firstCreature,
  tileOpen,
  type TileRecord,
} from '../../minigames/galleryTiles';
import type { Tier } from '../../minigames/types';
import { Icon } from '../icons/Icon';
import { CreatureHead } from './CreatureHead';
import { CREATURE_LOCKED } from './gallery';
import { GamePage } from './GamePage';
import type { Playing } from './MinigamesWindow';
import styles from './Gallery.module.css';

export function DodgePage({
  record,
  creature,
  onCreature,
  hikerIds,
  colors,
  dev,
  tier,
  onBack,
  onPlay,
  friends,
  playing,
}: {
  record: TileRecord;
  /** The creature picked last (a `DODGE_CREATURES` id), or none yet. */
  creature: string | null;
  onCreature(id: string): void;
  hikerIds: readonly string[];
  /** Each spot's player color (the pass's). */
  colors?: readonly PlayerColorId[];
  dev: boolean;
  /** The tier mode's: the page starts at it. */
  tier: Tier;
  onBack(): void;
  onPlay(play: Playing): void;
  /** Playing with friends: everyone's names. */
  friends?: readonly string[];
  /** The game is being played over the page: its still comes down. */
  playing?: boolean;
}) {
  const picked = DODGE_CREATURES.find((c) => c.id === creature) ?? firstCreature(record, dev);
  const [pageTier, setPageTier] = useState<Tier>(tier);
  const face = creatureTile(picked);

  const picker = (
    <div className={styles.creatures}>
      <span className={styles.pix}>CREATURE</span>
      <div className={styles.creatureRow} role="radiogroup" aria-label="Creature">
        {DODGE_CREATURES.map((c) => {
          const open = tileOpen(creatureTile(c), record, dev);
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              className={styles.creature}
              aria-checked={c.id === picked.id}
              aria-disabled={!open || undefined}
              data-creature={c.id}
              data-locked={!open || undefined}
              title={open ? c.name : CREATURE_LOCKED}
              data-sound={open ? undefined : 'ui.error'}
              onClick={() => open && onCreature(c.id)}
            >
              <span className={styles.creatureHead}>
                <CreatureHead head={c.head} />
                {!open && (
                  <span className={styles.creatureLock} aria-hidden="true">
                    <Icon name="lock" size={14} strokeWidth={2.4} />
                  </span>
                )}
              </span>
              <span className={styles.pix}>{c.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    // A new creature is a new page (its own settings), at the page's tier.
    <GamePage
      key={face.key}
      tile={face}
      hikerIds={hikerIds}
      {...(colors ? { colors } : {})}
      dev={dev}
      tier={pageTier}
      picker={picker}
      onTier={setPageTier}
      onBack={onBack}
      onPlay={onPlay}
      {...(friends ? { friends } : {})}
      {...(playing ? { playing } : {})}
    />
  );
}
