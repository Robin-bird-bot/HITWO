/**
 * Minigame sounds (32-audio-system.md, section 6), on the game's audio
 * engine. While the pop-up's demo plays, nothing makes a sound
 * (20-challenge-popup.md, section 2): every minigame sound goes through here
 * so the demo can mute them all.
 *
 * - **Hooks:** `playSound('pop')` and the rest map to the shared `mg.` sounds;
 *   `tick` gets the seconds left (5 to 1) and `note` the Birdsong note (1 to 8).
 * - **A game's own sounds:** `mgSfx('saw.stroke')`, and `useMgLoop` for the
 *   loops that play while their thing is on screen (`fly.buzz`, `bear.snore` …).
 * - **Shared moments:** `useClockTicks` (the last five seconds of a clock,
 *   then time up) and `useTurnSound` (the next hiker's turn).
 */
import { useEffect, useRef } from 'react';
import { loop, sfx, type LoopHandle, type SfxOptions, type SoundHandle } from '../../audio/engine';
import { useDemoMode } from './demo';
import { playVoice, voiceId, type VoiceMoment } from '../../audio/hikerVoices';
import type { VoiceKind } from '../../content/roster';
import { hurryRate } from '../../audio/music';
import { music } from '../../audio/musicPlayer';

/** `note`: a Birdsong note (one per color). */
export type MinigameSound = 'place' | 'ready' | 'bearUp' | 'tick' | 'pop' | 'hit' | 'miss' | 'note';

export const MINIGAME_SOUNDS: readonly MinigameSound[] = [
  'place',
  'ready',
  'bearUp',
  'tick',
  'pop',
  'hit',
  'miss',
  'note',
];

const listeners = new Set<(sound: MinigameSound) => void>();

/** While a demo plays in the pop-up, nothing makes a sound. */
let mutedBy = 0;

/** Mutes minigame sounds while something (the pop-up's demo) is up; returns a function that unmutes. */
export function muteSounds(): () => void {
  mutedBy += 1;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    mutedBy -= 1;
  };
}

/** True while a demo has the sound off. */
export const soundsMuted = (): boolean => mutedBy > 0;

/**
 * The sound a hook plays: its id, and for `tick` the version for the seconds
 * left (5 seconds left is the first, 1 the fifth, each higher).
 */
export function hookSound(sound: MinigameSound, n?: number): { id: string; version?: number } {
  switch (sound) {
    case 'tick':
      return { id: 'mg.tick', version: Math.min(4, Math.max(0, 5 - Math.round(n ?? 5))) };
    case 'note':
      // Eight notes (57-minigame-changes.md, section 10.2): one for each of Tier V's colors.
      return { id: `mg.note${Math.min(8, Math.max(1, Math.round(n ?? 1)))}` };
    default:
      return { id: `mg.${sound}` };
  }
}

/** Plays a minigame hook: `tick` with the seconds left, `note` with the note (1 to 8). */
export function playSound(sound: MinigameSound, n?: number): void {
  if (mutedBy > 0) return;
  for (const l of listeners) l(sound);
  const { id, version } = hookSound(sound, n);
  sfx(id, version !== undefined ? { version } : {});
}

/** Listen to minigame hooks (tests). Returns a function that stops listening. */
export function onSound(listener: (sound: MinigameSound) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const SILENT: SoundHandle = { stop() {} };

/** A game's own sound (`saw.stroke`, `bike.bell` …), silent during the demo. */
export function mgSfx(id: string, options?: SfxOptions): SoundHandle {
  if (mutedBy > 0) return SILENT;
  return sfx(id, options);
}

/** A hiker's voice in a minigame (36-phase-12b.md, section 10): silent in the demo. */
export function mgVoice(voice: VoiceKind | undefined, moment: VoiceMoment): void {
  if (mutedBy > 0 || !voice) return;
  playVoice(voiceId(voice, moment));
}

/**
 * A game's loop while `on` (and the game is on screen), fading in and out. A
 * new `volume` glides the playing loop there; it doesn't start it over.
 * Silent in a demo, from its first frame (59-injuries-slots-and-black-diamond.md,
 * section 5).
 */
export function useMgLoop(id: string, on: boolean, volume = 1): void {
  const handle = useRef<LoopHandle | null>(null);
  const level = useRef(volume);
  const demo = useDemoMode();
  // First, so a loop that starts on the same render starts at the new level.
  useEffect(() => {
    level.current = volume;
    handle.current?.setVolume(volume, 0.2);
  }, [volume]);
  useEffect(() => {
    if (!on || demo || mutedBy > 0) return;
    const h = loop(id, { fadeIn: 0.2, volume: level.current });
    handle.current = h;
    return () => {
      h.fadeOut(0.3);
      if (handle.current === h) handle.current = null;
    };
  }, [id, on, demo]);
}

/**
 * A clock's last seconds (32-audio-system.md, section 6): a tick for each of
 * the last 5 whole seconds, each higher, then `mg.timeUp` when it runs out.
 * `left` is seconds left (null: no clock).
 */
export function useClockTicks(left: number | null, running = true): void {
  const was = useRef<number | null>(null);
  // The music hurries in the clock's last seconds (32-audio-system.md, section 5).
  useEffect(() => {
    music.hurry(running ? hurryRate(left) : 1);
  }, [left, running]);
  useEffect(() => () => music.hurry(1), []);
  useEffect(() => {
    const before = was.current;
    was.current = left;
    if (left === null || before === null || !running) return;
    const now = Math.ceil(left);
    if (now < Math.ceil(before) && now >= 1 && now <= 5) playSound('tick', now);
    if (left <= 0 && before > 0) mgSfx('mg.timeUp');
  }, [left, running]);
}

/** A sound to play: its id, or its id and how. */
export type FrameSound = string | readonly [string, SfxOptions];

/**
 * A game's own sounds from its state: `detect(before, after)` names the
 * sounds for what changed since the last frame (a bike appeared, a rock
 * landed). Runs on every change of `game`.
 */
export function useFrameSounds<T>(
  game: T,
  detect: (before: T, after: T) => readonly FrameSound[],
): void {
  const was = useRef(game);
  // Every render: `detect` is usually a new function each time, and a frame that
  // didn't change the game returns at once.
  useEffect(() => {
    const before = was.current;
    was.current = game;
    if (before === game) return;
    for (const s of detect(before, game)) {
      if (typeof s === 'string') mgSfx(s);
      else mgSfx(s[0], s[1]);
    }
  });
}

/** `mg.turn` when `key` (the hiker playing now) changes, not for the first. */
export function useTurnSound(key: string | number | null | undefined): void {
  const was = useRef(key);
  useEffect(() => {
    if (was.current !== key && key !== null && key !== undefined) mgSfx('mg.turn');
    was.current = key;
  }, [key]);
}

/** `mg.hikerPassed` or `mg.hikerFailed` as each hiker's part ends. */
export function useHikerResults(
  results: Readonly<Record<string, 'passed' | 'failed' | null>>,
  voices: Readonly<Record<string, VoiceKind | undefined>> = {},
) {
  const was = useRef(results);
  useEffect(() => {
    for (const [id, r] of Object.entries(results)) {
      if (!r || was.current[id] === r) continue;
      mgSfx(r === 'passed' ? 'mg.hikerPassed' : 'mg.hikerFailed');
      // A failed part: their "oof".
      if (r === 'failed') mgVoice(voices[id], 'oof');
    }
    was.current = results;
  });
}
