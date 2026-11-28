/**
 * Hiker voices (36-phase-12b.md, section 10): an "oof" on an injury, a failed
 * challenge or part, and passing out; a yawn on Sleep; a cheer on a level up,
 * a passed challenge and a Wonder. Each hiker uses their voice (`voiceOf`):
 * a man's or woman's recordings, or their family's. Sounds still waiting for
 * a recording play nothing.
 */
import { BALANCE } from '../config/balance';
import { voiceOf, type VoiceKind } from '../content/roster';
import type { GameState } from '../engine';
import { sfx } from './engine';

const V = BALANCE.audio.voices;

export type VoiceMoment = 'oof' | 'yawn' | 'cheer';

export const voiceId = (kind: VoiceKind, moment: VoiceMoment): string => `voice.${kind}.${moment}`;

/** A hiker's voice for this moment, or none. */
export function voiceFor(state: GameState, hikerId: string, moment: VoiceMoment): string | null {
  const h = state.hikers.find((x) => x.id === hikerId);
  const kind = h && voiceOf(h);
  return kind ? voiceId(kind, moment) : null;
}

/** May a voice play now, the last one having played at `last` (ms)? */
export const voiceAllowed = (now: number, last: number): boolean => now - last >= V.gapSec * 1000;

let lastVoice = -Infinity;

/** Plays a voice, unless another played less than [1.5 s] ago. */
export function playVoice(id: string | null, delay = 0): void {
  if (!id) return;
  const now = performance.now() + delay * 1000;
  if (!voiceAllowed(now, lastVoice)) return;
  lastVoice = now;
  sfx(id, { volume: V.volume, ...(delay ? { delay } : {}) });
}
