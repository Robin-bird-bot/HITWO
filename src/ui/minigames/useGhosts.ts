/**
 * The other players' hikers on this device's map
 * (96-online-movement-games.md, section 1). This device says where its own
 * hiker is a few times a second, and hears where the others' are, drawn a
 * little behind (`src/net/ghosts.ts`). It only reads the game: nothing that
 * comes changes it.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { parseGhost, type Ghost, type GhostMsg } from '../../minigames/ghosts';
import { followGhost, ghostNow, type GhostTrail } from '../../net/ghosts';
import { useOnlinePlay } from './onlinePlay';

const N = BALANCE.online.minigames;

/** The others' hikers by their players' seats. `mine`: where this player's is now, if they're playing. */
export function useGhosts(mine: Ghost | null): Readonly<Record<number, Ghost>> {
  const play = useOnlinePlay();
  const send = play?.oneMap ? play.send : undefined;
  const hear = play?.oneMap ? play.hear : undefined;
  const [seen, setSeen] = useState<Readonly<Record<number, Ghost>>>({});
  const now = useRef(mine);
  useEffect(() => {
    now.current = mine;
  });

  // This player's.
  useEffect(() => {
    if (!send) return;
    // real time: from the time, so a device that comes back carries on after its last.
    let seq = Date.now();
    let told = '';
    let quiet = 0;
    const tell = () => {
      const key = JSON.stringify(now.current);
      quiet = key === told ? quiet + 1 : 0;
      // Standing still: twice a second is enough.
      if (key === told && quiet < N.posPerSec / 2) return;
      quiet = 0;
      told = key;
      send('pos', { ...(now.current ?? { off: true }), seq: ++seq } as GhostMsg);
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / N.posPerSec);
    return () => {
      window.clearInterval(t);
      // Done, or off the game: nobody's there.
      send('pos', { off: true, seq: ++seq } satisfies GhostMsg);
    };
  }, [send]);

  // The others'.
  useEffect(() => {
    if (!hear) return;
    const trails = new Map<number, GhostTrail>();
    const off = hear((kind, data, seat, at) => {
      if (kind !== 'pos') return;
      const msg = parseGhost(data);
      if (!msg) return;
      const trail = followGhost(trails.get(seat), msg, at);
      if (trail) trails.set(seat, trail);
      else trails.delete(seat);
    });
    let shown = '{}';
    // real time: other people's hikers.
    let frame = requestAnimationFrame(function loop() {
      const next: Record<number, Ghost> = {};
      for (const [seat, trail] of trails) {
        const g = ghostNow(trail, Date.now());
        if (g) next[seat] = g;
      }
      const key = JSON.stringify(next);
      if (key !== shown) {
        shown = key;
        setSeen(next);
      }
      // real time: as above.
      frame = requestAnimationFrame(loop);
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [hear]);

  return seen;
}
