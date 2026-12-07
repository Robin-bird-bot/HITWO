/**
 * Types a ranger's line out (36-phase-12b.md, section 15): a letter at a
 * time at the ranger's speed, with their voice blip every second letter.
 * `finish` shows the rest at once. Reduced motion shows the whole line with
 * one blip.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import type { StationTheme } from '../../engine';
import { useReducedMotion } from '../app/useReducedMotion';
import { blipRate, typeLine } from './typewriter';

const S = BALANCE.ui.overhaul.station;

export interface Typed {
  /** What has typed out so far, and the rest (kept in place, unseen, so nothing reflows). */
  shown: string;
  rest: string;
  done: boolean;
  finish(): void;
}

export function useTypewriter(
  text: string,
  keeper: Pick<StationTheme['shopkeeper'], 'voice' | 'voiceRate' | 'letterMs'>,
): Typed {
  const reduced = useReducedMotion();
  const { voice, voiceRate = 1, letterMs } = keeper;
  const [typed, setTyped] = useState({ text, n: 0, done: false });
  const timer = useRef(0);
  const chars = Array.from(text);
  // Reduced motion: the whole line at once.
  const instant = reduced || chars.length === 0;

  useEffect(() => {
    // No voice (the Traveling Trader, until theirs is made): the line types out quietly.
    const blip = () =>
      voice &&
      sfx(`talk.${voice}`, { volume: S.blipVolume, rate: blipRate(voiceRate, Math.random()) });
    if (instant) {
      if (text) blip();
      return;
    }
    const { letters, ms } = typeLine(text, letterMs);
    const start = performance.now();
    let i = 0;
    const tick = () => {
      const t = performance.now() - start;
      // Timers can come late: everything due shows, with at most one blip.
      let sound = false;
      while (i < letters.length && letters[i]!.at <= t) {
        sound ||= letters[i]!.blip;
        i += 1;
      }
      if (sound) blip();
      const done = i >= letters.length && t >= ms;
      setTyped({ text, n: i, done });
      if (!done) {
        const next = i < letters.length ? letters[i]!.at : ms;
        timer.current = window.setTimeout(tick, Math.max(0, next - t));
      }
    };
    timer.current = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer.current);
  }, [text, voice, voiceRate, letterMs, instant]);

  const finish = useCallback(() => {
    window.clearTimeout(timer.current);
    setTyped({ text, n: Array.from(text).length, done: true });
  }, [text]);

  // A new line starts from nothing until its first letter is due.
  const n = instant ? chars.length : typed.text === text ? typed.n : 0;
  return {
    shown: chars.slice(0, n).join(''),
    rest: chars.slice(n).join(''),
    done: instant || (typed.text === text && typed.done),
    finish,
  };
}
