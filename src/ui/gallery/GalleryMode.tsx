/**
 * The Minigame Gallery as its own mode (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.1), like a party game's minigame mode. The menu is gone while
 * it's up (no map, wildlife or menu song).
 *
 * 1. **Who's Playing?:** Hiker Select's list and spots with the pass's open
 *    hikers (everyone in dev mode), no Team Builder or keys; PLAY with 1 to 4.
 *    The picks are remembered on the pass.
 * 2. **The minigames window:** BACK returns to the pick; EXIT goes to the menu.
 *
 * Each change goes through the spotlight, as every full-screen change does.
 */
import { useState } from 'react';
import type { TrailPass } from '../../store/passes';
import { HikerSelect } from '../select/HikerSelect';
import { spotlight } from '../transition/transition';
import { MinigamesWindow } from './MinigamesWindow';

const noop = () => undefined;

export function GalleryMode({
  pass,
  dev,
  start = 'pick',
  onPicks,
  onExit,
}: {
  pass: TrailPass;
  dev: boolean;
  /** Where it opens (tests: the window). */
  start?: 'pick' | 'games';
  /** PLAY on Who's Playing?: remember the picks on the pass. */
  onPicks(ids: string[]): void;
  /** EXIT, or BACK on Who's Playing?: to the menu. */
  onExit(): void;
}) {
  const [stage, setStage] = useState<'pick' | 'games'>(start);
  const [ids, setIds] = useState<readonly string[]>(pass.record.galleryHikers);
  const to = (next: 'pick' | 'games') => spotlight({ change: () => setStage(next) });

  if (stage === 'pick') {
    return (
      <HikerSelect
        keys={{ unlocked: pass.record.unlocked, dev, onUnlock: noop }}
        gallery={{
          picked: ids,
          onPlay: (picked) => {
            setIds(picked);
            onPicks(picked);
            to('games');
          },
        }}
        onStart={noop}
        onBack={onExit}
      />
    );
  }
  return (
    <MinigamesWindow
      pass={pass}
      dev={dev}
      hikerIds={ids}
      onBack={() => to('pick')}
      onExit={onExit}
    />
  );
}
