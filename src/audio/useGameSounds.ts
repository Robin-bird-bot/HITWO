/**
 * Plays the game's sounds after every action (`gameSounds.ts`): the events
 * written since the last look, with the game as it was just before. Nothing
 * plays for what happened before the screen opened (a reload, Continue).
 */
import { useEffect, useRef } from 'react';
import { BALANCE } from '../config/balance';
import type { GameState } from '../engine';
import { sfx } from './engine';
import { cuesFor, type Cue } from './gameSounds';
import { playVoice } from './hikerVoices';
import { useInjuryFlash } from '../ui/app/lookSettings';

export function useGameSounds(state: GameState): void {
  const before = useRef<GameState | null>(null);
  const seen = useRef(state.nextEventId);
  // The injury flash plays the hurt sounds with its strips (59, section 1).
  const injuryFlash = useInjuryFlash();
  useEffect(() => {
    const was = before.current;
    before.current = state;
    const from = seen.current;
    seen.current = state.nextEventId;
    if (!was || state.nextEventId <= from) return;
    const events = state.log.filter((e) => e.id >= from);
    playCues(cuesFor(events, was, state, BALANCE.audio.walkSec, { injuryFlash }));
  }, [state, injuryFlash]);
}

/** Plays cues: a voice one at a time (`playVoice`), the rest as they are. */
export function playCues(cues: readonly Cue[]): void {
  for (const c of cues) {
    if (c.voice) {
      playVoice(c.id, c.delay);
      continue;
    }
    sfx(c.id, {
      ...(c.delay ? { delay: c.delay } : {}),
      ...(c.volume !== undefined ? { volume: c.volume } : {}),
      ...(c.version !== undefined ? { version: c.version } : {}),
    });
  }
}
