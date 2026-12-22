/**
 * More sounds in Dodge (36-phase-12b.md, section 11; 33-sound-list.md,
 * "Minigame signatures"): each piece plays its sound when it goes live, at
 * most once a frame per sound. Missiles stay silent: there are too many.
 * Pure, so the table can be tested; `Dodge.tsx` plays what it returns.
 */
import { BALANCE } from '../../../config/balance';

/** The sound for a piece of each kind (`Part['kind']`). */
export const PART_SOUND: Readonly<Record<string, string>> = {
  dash: 'dodge.whoosh',
  swoop: 'dodge.whoosh',
  leap: 'dodge.whoosh',
  pounce: 'dodge.whoosh',
  slash: 'dodge.whoosh',
  claws: 'dodge.whoosh',
  talon: 'dodge.whoosh',
  tail: 'dodge.whoosh',
  jab: 'dodge.whoosh',
  poke: 'dodge.whoosh',
  hand: 'dodge.whoosh',
  hug: 'dodge.whoosh',
  thrown: 'dodge.throw',
  nut: 'dodge.throw',
  pinecone: 'dodge.throw',
  snowball: 'dodge.throw',
  pellet: 'dodge.throw',
  oil: 'dodge.splat',
  puddle: 'dodge.splat',
  drop: 'dodge.splat',
  flame: 'dodge.flame',
  shrapnel: 'dodge.boom',
  icicle: 'dodge.ice',
  flakes: 'dodge.ice',
  wisp: 'dodge.spooky',
  ritual: 'dodge.spooky',
  // A yellow rune circle's stars (76, section 9.2).
  runeStar: 'dodge.throw',
  dark: 'dodge.spooky',
  glare: 'dodge.spooky',
  gust: 'dodge.gust',
  wave: 'dodge.gust',
  shout: 'dodge.gust',
  crumbs: 'dodge.crumbs',
  scurry: 'squirrel.scurry',
};

interface PieceLike {
  kind: string;
  warnAt: number;
  activeAt: number;
  child?: true;
  /** A blue rune circle: its "!" and its fire (76, section 9.2). */
  bangAt?: number;
  flamesAt?: number;
}

interface FrameLike {
  time: number;
  parts: readonly PieceLike[];
  rounds: readonly { no: number }[];
  over: boolean;
  /** A heat wave's sun spots (53-dec-7-fixes-games-and-dodge-weather.md, section 9.4). */
  sun?: { taken: number };
}

/**
 * What a frame of Dodge sounds like, from the frame before: each piece going
 * live (once per sound), a warning showing (no closer than [0.4 s] to the
 * last, `lastWarn`), an attack ending with the party still standing, and a
 * sun spot taken (a bright chime, `mg.dodge.sunSpot`).
 */
export function dodgeFrameSounds(
  a: FrameLike,
  b: FrameLike,
  lastWarn: number,
): { sounds: string[]; warnedAt: number } {
  const crossed = (t: number) => a.time < t && b.time >= t;
  const sounds = new Set<string>();
  let warnedAt = lastWarn;
  for (const p of b.parts) {
    const id = PART_SOUND[p.kind];
    if (id && crossed(p.activeAt)) sounds.add(id);
    // A blue rune circle's fire comes in later than it closes.
    if (p.flamesAt !== undefined && crossed(p.flamesAt)) sounds.add('dodge.flame');
    if (p.bangAt !== undefined && crossed(p.bangAt)) {
      sounds.add('dodge.warn');
      warnedAt = b.time;
    }
    // A danger zone with a warning before it goes live.
    if (
      !p.child &&
      p.kind !== 'missile' &&
      p.warnAt < p.activeAt &&
      crossed(p.warnAt) &&
      b.time - warnedAt >= BALANCE.audio.dodge.warnGapSec
    ) {
      sounds.add('dodge.warn');
      warnedAt = b.time;
    }
  }
  const still = new Set(b.rounds.map((r) => r.no));
  if (!b.over && a.rounds.some((r) => !still.has(r.no))) sounds.add('dodge.roundClear');
  if ((b.sun?.taken ?? 0) > (a.sun?.taken ?? 0)) sounds.add('mg.dodge.sunSpot');
  return { sounds: [...sounds], warnedAt };
}
