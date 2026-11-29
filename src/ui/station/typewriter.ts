/**
 * Rangers talk like Undertale (36-phase-12b.md, section 15): the line types
 * out a letter at a time, pausing after punctuation, and every second
 * letter (not spaces or punctuation) plays the ranger's voice blip.
 */
import { BALANCE } from '../../config/balance';

const S = BALANCE.ui.overhaul.station;

/** A long pause after these. */
const STOPS = /[.!?…]/;
/** Letters and numbers make a sound; spaces and punctuation don't. */
const VOICED = /[\p{L}\p{N}]/u;

export interface TypedLetter {
  /** When it shows (ms from the start). */
  at: number;
  /** Plays the ranger's blip. */
  blip: boolean;
}

/** When each letter of a line shows, which ones blip, and when the line is done (ms). */
export function typeLine(text: string, letterMs: number): { letters: TypedLetter[]; ms: number } {
  const letters: TypedLetter[] = [];
  let at = 0;
  let voiced = 0;
  for (const ch of Array.from(text)) {
    const blip = VOICED.test(ch) && voiced++ % S.blipEvery === 0;
    letters.push({ at, blip });
    at += letterMs + (STOPS.test(ch) ? S.stopMs : ch === ',' ? S.commaMs : 0);
  }
  return { letters, ms: at };
}

/** A blip's rate: the ranger's own, jittered ±[4%] (`r` from 0 to 1). */
export const blipRate = (base: number, r: number): number =>
  base * (1 + (2 * r - 1) * S.blipJitter);
