/**
 * What the Trailhead sounds like (87-online-co-op.md, section 2.3): the
 * fire's crackle by how near it is, and a sound for each thing someone does.
 * They're sounds the game already has (docs/design/33-sound-list.md).
 */
import { useEffect } from 'react';
import { loop, sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { ITEMS } from '../../../content/items';
import { CLEARING, FIRE, SPOT_BY_ID, type SpotId } from '../../../content/trailheadMap';
import type { Camp, CampHeard } from '../../../net/campRoom';

const A = BALANCE.online.trailhead.audio;

/** Which find makes which sound. */
const FIND_SOUND: Readonly<Record<SpotId, string>> = {
  fish: 'act.scavenge.river',
  bush: 'scav.brush.forest',
  tree: 'act.scavenge.forest',
  rock: 'act.scavenge.mountain',
  ore: 'rocks.impact',
  tracks: 'foot.dirt',
  cooler: 'act.scavenge.wildlife',
};

export interface Heard {
  id: string;
  /** Times the sound's own level. */
  volume: number;
  delay?: number;
}

/** The sounds for something that happened (none for a saying). */
export function soundsFor(h: CampHeard): Heard[] {
  const one = (id: string, volume = 1): Heard[] => [{ id, volume }];
  switch (h.k) {
    case 'kick':
      return one('crossing.hop', 0.7);
    case 'cast':
      return one('act.scavenge.river', 0.6);
    case 'plop':
    case 'bite':
      return one('crossing.splash', 0.7);
    case 'chop':
      return one(h.spot === 'tree' ? 'saw.stroke' : 'rocks.impact', 0.6);
    case 'event':
      switch (h.e.k) {
        case 'find': {
          const spot = Object.values(SPOT_BY_ID).find((s) =>
            s.gives.some(([res]) => h.e.k === 'find' && res === h.e.res),
          );
          return spot ? one(FIND_SOUND[spot.id]) : [];
        }
        case 'skip':
          return Array.from({ length: h.e.n }, (_, i) => ({
            id: 'crossing.splash',
            volume: 0.8 - i * 0.08,
            delay: i * 0.16,
          }));
        case 'goal':
          return one('mg.point');
        case 'made':
          return one(ITEMS[h.e.id]?.type === 'food' ? 'act.craft.food' : 'act.craft.tool');
        case 'eat':
          return one('item.eat');
        case 'give':
          return one('item.give');
        case 'roast':
          return one('mg.pop', 0.6);
        default:
          return [];
      }
  }
}

/** Left to right across the clearing, and quieter for what the others do. */
export function playCamp(h: CampHeard, camp: Camp, seat: number): void {
  const by = h.k === 'event' ? camp.hikers[h.seat] : undefined;
  const x = h.k === 'event' ? (by?.x ?? CLEARING.w / 2) : h.at.x;
  const theirs = h.k === 'event' && h.seat >= 0 && h.seat !== seat;
  for (const s of soundsFor(h)) {
    sfx(s.id, {
      volume: s.volume * (theirs ? A.others : 1),
      pan: ((x - CLEARING.w / 2) / (CLEARING.w / 2)) * A.pan,
      ...(s.delay ? { delay: s.delay } : {}),
    });
  }
}

/** Plays it all while the Trailhead shows. */
export function useCampSounds(camp: Camp, seat: number): void {
  useEffect(() => camp.onHeard((h) => playCamp(h, camp, seat)), [camp, seat]);
  useEffect(() => {
    const fire = loop('amb.fire', { fadeIn: 1, volume: 0 });
    let steps = 0;
    const tick = setInterval(() => {
      const me = camp.hikers[seat];
      if (!me) return;
      const far = Math.hypot(me.x - FIRE.x, me.y - FIRE.y);
      fire.setVolume(A.fire * Math.max(0, 1 - far / A.fireReach), 0.25);
      // A step every other beat while you walk.
      if (me.walking && steps++ % 2 === 0) sfx('foot.dirt', { volume: A.steps });
      if (!me.walking) steps = 0;
    }, 170);
    return () => {
      clearInterval(tick);
      fire.fadeOut(0.6);
    };
  }, [camp, seat]);
}
