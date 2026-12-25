/**
 * Dodge with a player on each device (88-minigames-online.md, section 2): this
 * device says where its sprite is a few times a second, and hears where the
 * others' are. They're drawn a little behind, sliding between the places that
 * came (`src/net/smooth.ts`, as the Play Together test does).
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { FIXED } from '../../../minigames/dodge/clock';
import { result } from '../../../minigames/dodge/logic';
import { parseDodgePlace, placeOf, type DodgePlace } from '../../../minigames/dodge/together';
import type { DodgeState, OtherSprite } from '../../../minigames/dodge/types';
import { addPlace, emptySmooth, placeAt, type Smooth } from '../../../net/smooth';
import { useGameMarks, useOnlinePlay, type OnlinePlayContext } from '../onlinePlay';

const N = BALANCE.online.minigames;

export interface DodgeOnline {
  play: OnlinePlayContext;
  /** Where the others are now, or undefined before any place has come. */
  others(before: readonly OtherSprite[]): OtherSprite[];
  /** The fixed steps the game should have made by now, at the clock's speed. */
  stepsBy(speed: number): number;
}

/** The game online, or null on one device. */
export function useDodgeOnline(game: DodgeState): DodgeOnline | null {
  const context = useOnlinePlay();
  const play = game.together && context ? context : null;
  useGameMarks(game, result);
  const heard = useRef(new Map<number, { smooth: Smooth; last: DodgePlace }>());
  const now = useRef(game);
  useEffect(() => {
    now.current = game;
  });

  const hear = play?.hear;
  useEffect(() => {
    if (!hear) return;
    return hear((kind, data, seat, at) => {
      if (kind !== 'pos') return;
      const place = parseDodgePlace(data);
      if (!place) return;
      const was = heard.current.get(seat);
      // Someone just back starts from where they are now.
      const smooth = addPlace(was?.smooth ?? emptySmooth(), place, at);
      if (smooth === was?.smooth) return;
      heard.current.set(seat, { smooth, last: place });
    });
  }, [hear]);

  const send = play?.send;
  useEffect(() => {
    if (!send) return;
    // real time: from the time, so a device that comes back carries on after its last.
    let seq = Date.now();
    let last = '';
    let quiet = 0;
    const tell = () => {
      const { seq: _seq, ...where } = placeOf(now.current, 0);
      void _seq;
      const key = JSON.stringify(where);
      quiet = key === last ? quiet + 1 : 0;
      // Standing still: twice a second is enough.
      if (key === last && quiet < N.posPerSec / 2) return;
      quiet = 0;
      last = key;
      send('pos', { ...where, seq: ++seq } satisfies DodgePlace);
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / N.posPerSec);
    return () => window.clearInterval(t);
  }, [send]);

  const others = useCallback(
    (before: readonly OtherSprite[]): OtherSprite[] => {
      const at = Date.now();
      return before.map((o) => {
        const h = heard.current.get(o.seat);
        const place = h && placeAt(h.smooth, at);
        const out = !!play?.gone.includes(o.seat) || !!h?.last.out;
        return {
          seat: o.seat,
          pos: place ? { x: place.x, y: place.y } : o.pos,
          out,
          ...(h?.last.safe && !out ? { safe: true as const } : {}),
        };
      });
    },
    [play?.gone],
  );
  const runsAt = play?.runsAt ?? 0;
  const stepsBy = useCallback(
    // real time: every device counts its steps from the one moment it all started.
    (speed: number) => Math.max(0, Math.floor((((Date.now() - runsAt) / 1000) * speed) / FIXED)),
    [runsAt],
  );
  return useMemo(() => (play ? { play, others, stepsBy } : null), [play, others, stepsBy]);
}
