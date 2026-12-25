/**
 * The Minigame Gallery's window (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.1): full screen, the chips, the tier mode and the grid of tiles,
 * with no Art or Patches tabs. A tile opens its page; PLAY plays it over
 * everything with the picked hikers (test mode: nothing is saved).
 *
 * - **BACK** returns to Who's Playing?; **EXIT** (or Esc on the grid, or ✕)
 *   goes back to the menu. Esc on a page goes back to the grid.
 * - **With friends** (88-minigames-online.md, section 8): while a Play Together
 *   link is up there's a PLAY TOGETHER toggle, and with it on, PLAY starts the
 *   game on every device in the room (`FriendsGame`).
 * - In a game, the TrailMate's side buttons STOP it (49, section 2).
 */
import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { DODGE_KEY, type GalleryTile } from '../../minigames/galleryTiles';
import type { MinigameHiker, MinigameSettings } from '../../minigames/types';
import { pretendHikers, pretendTeams } from '../../minigames/coopTest';
import type { TrailPass } from '../../store/passes';
import { MinigameFlow } from '../minigames/MinigameFlow';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { DodgePage } from './DodgePage';
import { galleryHikers, type GridPlace } from './gallery';
import { GamePage } from './GamePage';
import { MinigameGrid, TierMode } from './MinigameGrid';
import styles from './Gallery.module.css';
import { passColors } from '../../store/playerColors';
import { onlineStore, useGalGame, useLinked } from '../online/onlineStore';
import { TogetherToggle } from './TogetherToggle';
import { useFriends } from './useFriends';

/** Where the window sits on the stage: nearly all of it. */
const BOX = { left: 30, top: 24, width: 1540, height: 952 } as const;
/** The grid's width inside it, less its scrollbar. */
const GRID_PX = 1440;

export interface Playing {
  /** The Gallery's tile (its key). */
  tile: string;
  challenge: MinigameChallenge;
  hikers: readonly MinigameHiker[];
  settings: MinigameSettings;
}

export function MinigamesWindow({
  pass,
  dev,
  hikerIds,
  place,
  onPlace,
  onBack,
  onExit,
}: {
  pass: TrailPass;
  /** Dev mode (`?debug`): every tile open, and the developer settings. */
  dev: boolean;
  /** Who's Playing?'s picks. */
  hikerIds: readonly string[];
  /** Where the grid was (52, section 1.2), kept by the Gallery mode. */
  place: GridPlace;
  onPlace: Dispatch<SetStateAction<GridPlace>>;
  /** BACK: to Who's Playing?. */
  onBack(): void;
  /** EXIT: to the menu. */
  onExit(): void;
}) {
  const [tile, setTile] = useState<GalleryTile | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  // MORE SETTINGS' PASS AND PLAY (72, section 7.4): two pretend players.
  const coop = useMemo(() => playing && pretendTeams(playing.hikers, playing.settings), [playing]);
  const coopHikers = useMemo(
    () => (playing ? pretendHikers(playing.hikers, coop ?? undefined) : []),
    [playing, coop],
  );
  // The pass's spot colors, as in a run (56, section 19.5; 58, section 19: animated ones move).
  const colors = useMemo(() => passColors(pass), [pass]);
  const stills = useMemo(() => galleryHikers(hikerIds, colors), [hikerIds, colors]);
  // The grid's scroll as it moves: kept when it's left (a page, or BACK).
  const scrollTop = useRef(place.scrollTop);
  const open = (t: GalleryTile) => {
    onPlace((p) => ({ ...p, scrollTop: scrollTop.current, focusKey: t.key }));
    setTile(t);
  };
  const back = () => {
    if (!tile) onPlace((p) => ({ ...p, scrollTop: scrollTop.current }));
    onBack();
  };
  // The Gallery with friends (88, section 8): PLAY starts it on every device in the room.
  const linked = useLinked();
  const friends = useFriends(linked && place.together);
  const friendsGame = !!useGalGame();
  const page = tile && {
    hikerIds,
    colors,
    dev,
    tier: place.tier,
    onBack: () => setTile(null),
    onPlay: (play: Playing) =>
      friends
        ? onlineStore.gallery.play({ tile: play.tile, settings: play.settings })
        : setPlaying(play),
    ...(friends ? { friends } : {}),
    // Its still is muted while up, so it comes down while the game plays over it (76, section 6).
    playing: !!playing || friendsGame,
  };

  return (
    <>
      <ParchWindow
        kicker={`MINIGAME GALLERY · ${pass.name.toUpperCase()}`}
        kickerColor="#2E7D6B"
        title="Minigames"
        box={BOX}
        className={styles.window}
        dimCloses={false}
        holdEscape={!!playing || friendsGame}
        onEscape={tile ? () => setTile(null) : onExit}
        onClose={onExit}
      >
        <div className={styles.cornerButtons}>
          <button type="button" className={parch.btn} data-gallery-back onClick={back}>
            <Tri dir="left" /> BACK
          </button>
          <button type="button" className={parch.btn} data-gallery-exit onClick={onExit}>
            EXIT
          </button>
        </div>
        {tile && page ? (
          tile.key === DODGE_KEY ? (
            <DodgePage
              record={pass.record}
              creature={place.creature}
              onCreature={(creature) => onPlace((p) => ({ ...p, creature }))}
              {...page}
            />
          ) : (
            <GamePage key={tile.key} tile={tile} {...page} />
          )
        ) : (
          <MinigameGrid
            record={pass.record}
            dev={dev}
            chip={place.chip}
            tier={place.tier}
            hikers={stills}
            gridPx={GRID_PX}
            creature={place.creature}
            scrollTop={place.scrollTop}
            focusKey={place.focusKey}
            onScroll={(top) => {
              scrollTop.current = top;
            }}
            onChip={(chip) => {
              scrollTop.current = 0;
              onPlace((p) => ({ ...p, chip, scrollTop: 0, focusKey: null }));
            }}
            onPick={open}
            together={!!friends}
            aside={
              <span className={styles.aside}>
                {linked && (
                  <TogetherToggle
                    on={place.together}
                    onChange={(together) => onPlace((p) => ({ ...p, together }))}
                  />
                )}
                <TierMode tier={place.tier} onTier={(tier) => onPlace((p) => ({ ...p, tier }))} />
              </span>
            }
          />
        )}
      </ParchWindow>
      {playing && (
        <MinigameFlow
          challenge={playing.challenge}
          hikers={coopHikers}
          {...(coop ? { coop } : {})}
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
