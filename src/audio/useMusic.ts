/**
 * Tells the music where the game is (32-audio-system.md, section 5). Several
 * parts of the screen can claim it at once: the screen (title, packing…),
 * the hike (the trail, the station, the end), and a window over it (a
 * Wonder, a night event, a challenge). The highest layer wins, and the
 * newest claim within a layer. Null claims nothing.
 */
import { useEffect, useState } from 'react';
import type { MusicScene } from './music';
import { music } from './musicPlayer';

export const MUSIC_LAYER = { screen: 0, hike: 1, window: 2 } as const;

interface Claim {
  layer: number;
  scene: MusicScene;
  at: number;
}

const claims = new Map<number, Claim>();
let nextId = 1;
let clock = 0;

/** The claim that wins: the highest layer, then the newest. */
export function topClaim(all: Iterable<Claim>): MusicScene {
  let best: Claim | null = null;
  for (const c of all) {
    if (!best || c.layer > best.layer || (c.layer === best.layer && c.at > best.at)) best = c;
  }
  return best?.scene ?? { place: 'none' };
}

let settling = false;

/**
 * Tells the player once every claim of a render has changed. A claim swapped
 * for another (Hiker Select's for the packing slots') drops the old one
 * before the new one lands; settling at once would play a stop in between
 * and start the same song over (53-dec-7, section 1.7).
 */
function settle(): void {
  if (settling) return;
  settling = true;
  queueMicrotask(() => {
    settling = false;
    music.set(topClaim(claims.values()));
  });
}

/** A part of the screen claims the music (the hook's effect; exported for tests). */
export function claimMusic(id: number, layer: number, scene: MusicScene): void {
  claims.set(id, { layer, scene, at: ++clock });
  settle();
}

/** The claim is let go (the hook's cleanup; exported for tests). */
export function releaseMusic(id: number): void {
  claims.delete(id);
  settle();
}

export function useMusic(scene: MusicScene | null, layer: number = MUSIC_LAYER.screen): void {
  const [id] = useState(() => nextId++);
  // The scene's parts as one key, so it changes only when one of them does.
  const key = scene ? JSON.stringify(scene) : null;
  useEffect(() => {
    if (!key) return;
    claimMusic(id, layer, JSON.parse(key) as MusicScene);
    return () => releaseMusic(id);
  }, [id, key, layer]);
}
