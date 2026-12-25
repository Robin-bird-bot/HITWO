/**
 * The Minigame Gallery as its own mode (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.1), like a party game's minigame mode. The menu is gone while
 * it's up (no map, wildlife or menu song).
 *
 * 1. **Who's Playing?** (52-gallery-dodge-biome-games-and-muffin.md,
 *    section 1.1): round portraits of the pass's open hikers (everyone in dev
 *    mode); PLAY with 1 to 4. The picks are remembered on the pass.
 * 2. **The minigames window:** BACK returns to the pick; EXIT goes to the menu.
 *    Where its grid was (the chip, the scroll, the tile last opened, the tier
 *    mode and Dodge's creature) is kept here for the session (52, section 1.2),
 *    so coming back to it puts it back; EXIT forgets it.
 *
 * Each change goes through the spotlight, as every full-screen change does.
 * While it's up there's no ambience, and the night, ambience and weather
 * sounds are kept out (59-injuries-slots-and-black-diamond.md, section 5).
 */
import { useEffect, useState } from 'react';
import { quietForGallery } from '../../audio/ambience';
import type { TrailPass } from '../../store/passes';
import { onlineStore } from '../online/onlineStore';
import { spotlight } from '../transition/transition';
import { START_PLACE, type GridPlace } from './gallery';
import { FriendsGame } from './FriendsGame';
import { GalleryHikerPick } from './GalleryHikerPick';
import { MinigamesWindow } from './MinigamesWindow';

export function GalleryMode({
  pass,
  dev,
  start = 'pick',
  onPicks,
  onExit,
}: {
  pass: TrailPass;
  dev: boolean;
  /** Where it opens: the window, when a friend's game brings a device with hikers picked here. */
  start?: 'pick' | 'games';
  /** PLAY on Who's Playing?: remember the picks on the pass. */
  onPicks(ids: string[]): void;
  /** EXIT, or BACK on Who's Playing?: to the menu. */
  onExit(): void;
}) {
  const [ids, setIds] = useState<readonly string[]>(pass.record.galleryHikers);
  // Nobody picked yet: the list's games have no one to draw, so it's the picking first.
  const [stage, setStage] = useState<'pick' | 'games'>(ids.length ? start : 'pick');
  const [place, setPlace] = useState<GridPlace>(START_PLACE);
  const to = (next: 'pick' | 'games') => spotlight({ change: () => setStage(next) });
  // No night, ambience or weather sounds in the Gallery.
  useEffect(() => quietForGallery(), []);

  // A game someone in the room starts opens over either (88, section 8).
  if (stage === 'pick') {
    return (
      <>
        <GalleryHikerPick
          pass={pass}
          dev={dev}
          picked={ids}
          onPlay={(picked) => {
            setIds(picked);
            onPicks(picked);
            onlineStore.gallery.picks(picked);
            to('games');
          }}
          onBack={onExit}
        />
        <FriendsGame />
      </>
    );
  }
  return (
    <>
      <MinigamesWindow
        pass={pass}
        dev={dev}
        hikerIds={ids}
        place={place}
        onPlace={setPlace}
        onBack={() => to('pick')}
        onExit={onExit}
      />
      <FriendsGame />
    </>
  );
}
