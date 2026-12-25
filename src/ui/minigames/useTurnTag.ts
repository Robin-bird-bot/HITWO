/**
 * A shared puzzle played in turns (88-minigames-online.md, section 6): on the
 * other players' devices the corner says `MOM IS PLAYING` while `id`, one of
 * her hikers, is up. Nothing on one device.
 */
import { useEffect } from 'react';
import { useOnlinePlay } from './onlinePlay';

export function useTurnTag(id: string | undefined): void {
  const play = useOnlinePlay();
  const tell = play?.mode === 'one' ? play.up : undefined;
  useEffect(() => tell?.(id), [tell, id]);
}
