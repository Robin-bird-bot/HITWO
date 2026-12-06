/**
 * Campfire Sing-Along (docs/design/48-hikers-games-and-gallery.md, section
 * 9.4): an opportunity, a rhythm game round the fire.
 *
 * - **Three lanes** of notes fall toward the line over the fire. Press the
 *   lane's key (← ↓ →, or A S D, or tap the lane) as a note reaches the
 *   line: a Perfect, a Good, or a miss. Each hit plays the next note of
 *   the tune.
 * - **Each hiker sings a verse** ([32–40] beats; faster, with eighth notes
 *   and two-lane chords at higher tiers).
 * - **Morale** by the verse's accuracy (a Good counts half): [50%] +1,
 *   [70%] +2, [90%] +3. If the whole party averages [85%] or better,
 *   everyone is Happy for a phase as well.
 * - **An instrument for each hiker** (50-gallery-mode-fixes-and-new-looks.md,
 *   section 7): the GPS beeps, acoustic guitar, sansula, keys or clean
 *   electric guitar, a different one each, picked at random for the game.
 *   A hit plays note lane × 2 + (hits mod 2) + 1 on the hiker's instrument.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { winsResult } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier, Win } from '../types';

const CF = BALANCE.minigames.campfireSingAlong;

export type Instrument = (typeof CF.instruments)[number];

/** The strip's word for each instrument (`game:campfire:instruments`). */
export const INSTRUMENT_WORDS: Readonly<Record<Instrument, string>> = {
  beeps: 'ON BEEPS',
  guitar: 'ON GUITAR',
  sansula: 'ON SANSULA',
  keys: 'ON KEYS',
  electric: 'ON ELECTRIC',
};

/** Mixed into the seed for the instruments' own draw, so the charts stay as they were. */
const INSTRUMENT_SALT = 0x5196;

/**
 * Each hiker in the order gets a different instrument, shuffled for the game
 * by its own rng (more hikers than instruments go round again).
 */
export function dealInstruments(
  order: readonly string[],
  seed: number,
): Record<string, Instrument> {
  const pool = shuffle(seedRng(seed ^ INSTRUMENT_SALT), CF.instruments);
  return Object.fromEntries(order.map((id, k) => [id, pool[k % pool.length]!]));
}

/** The sound a hit plays: the hiker's instrument, note lane × 2 + (hits mod 2) + 1. */
export function noteSound(instrument: Instrument, lane: number, hits: number): string {
  const n = lane * 2 + (hits % 2) + 1;
  return instrument === 'beeps' ? `mg.note${n}` : `mg.sing.${instrument}${n}`;
}

export type Judge = 'perfect' | 'good' | 'miss';
export interface Note {
  t: number;
  lane: number;
  judged?: Judge;
}

export interface SingAlongState {
  tier: Tier;
  turns: Turns;
  notes: Note[];
  /** Seconds into this hiker's verse. */
  verse: number;
  done: boolean;
  doneAt: number;
  /** The latest judgments, for the screen: lane, what, when. */
  flashes: { lane: number; judge: Judge; at: number }[];
  hits: number;
  /** Each hiker's instrument, for the game. */
  instruments: Record<string, Instrument>;
  accuracy: Record<string, number>;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** A verse's notes: quarter notes on the beat, some eighths and two-lane chords at higher tiers. */
export function chart(rng: RngState, tier: Tier): Note[] {
  const t = CF.tiers[tier];
  const beat = 60 / t.bpm;
  const lead = CF.fallSec + 0.6;
  const notes: Note[] = [];
  let last = 1;
  let run = 0;
  const lane = () => {
    let l = int(rng, 0, 2);
    if (l === last && run >= 2) l = (l + 1 + int(rng, 0, 1)) % 3;
    run = l === last ? run + 1 : 1;
    last = l;
    return l;
  };
  for (let b = 0; b < t.beats; b++) {
    // A breath at the end of every second bar.
    if (b % 8 === 7) continue;
    const at = lead + b * beat;
    const l = lane();
    notes.push({ t: at, lane: l });
    if (nextFloat(rng) < t.doubles) notes.push({ t: at, lane: (l + 1 + int(rng, 0, 1)) % 3 });
    if (b % 8 !== 6 && nextFloat(rng) < t.eighths) notes.push({ t: at + beat / 2, lane: lane() });
  }
  return notes.sort((a, b) => a.t - b.t);
}

export function newSingAlong(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): SingAlongState {
  const rng = seedRng(seed);
  return {
    tier: options.tier,
    turns: newTurns(order),
    notes: chart(rng, options.tier),
    verse: 0,
    done: false,
    doneAt: 0,
    flashes: [],
    hits: 0,
    instruments: dealInstruments(order, seed),
    accuracy: {},
    wins: {},
    time: 0,
    over: order.length === 0,
    rng,
  };
}

export const verseAccuracy = (notes: readonly Note[]): number =>
  notes.length
    ? notes.reduce((n, x) => n + (x.judged === 'perfect' ? 1 : x.judged === 'good' ? 0.5 : 0), 0) /
      notes.length
    : 0;

export function moraleFor(acc: number): number {
  return CF.morale.filter((m) => acc >= m).length;
}

/** A press in a lane. */
export function strum(s: SingAlongState, lane: number): SingAlongState {
  if (s.over || !playing(s.turns) || s.done) return s;
  let best = -1;
  let gap = Infinity;
  s.notes.forEach((n, k) => {
    if (n.judged || n.lane !== lane) return;
    const d = Math.abs(n.t - s.verse);
    if (d <= CF.goodSec && d < gap) {
      best = k;
      gap = d;
    }
  });
  if (best < 0) return s;
  const judge: Judge = gap <= CF.perfectSec ? 'perfect' : 'good';
  const notes = s.notes.map((n, k) => (k === best ? { ...n, judged: judge } : n));
  return {
    ...s,
    notes,
    hits: s.hits + 1,
    flashes: [...s.flashes.slice(-5), { lane, judge, at: s.time }],
  };
}

function finishVerse(s: SingAlongState): SingAlongState {
  const id = current(s.turns)!;
  const acc = verseAccuracy(s.notes);
  const morale = moraleFor(acc);
  return {
    ...s,
    done: true,
    doneAt: s.time,
    accuracy: { ...s.accuracy, [id]: acc },
    wins: { ...s.wins, [id]: morale ? { morale } : {} },
  };
}

function nextTurn(s: SingAlongState): SingAlongState {
  const turns = endTurn(s.turns, true);
  if (!allDone(turns)) {
    const rng: RngState = [...s.rng];
    return { ...s, turns, rng, notes: chart(rng, s.tier), verse: 0, done: false, flashes: [] };
  }
  // The whole party sang well: everyone Happy for a phase.
  const accs = Object.values(s.accuracy);
  const avg = accs.reduce((a, b) => a + b, 0) / Math.max(1, accs.length);
  const wins =
    avg >= CF.happyAt
      ? Object.fromEntries(
          s.turns.order.map((id) => [
            id,
            { ...s.wins[id], conditions: [{ id: 'happy', length: 1, unit: 'phases' as const }] },
          ]),
        )
      : s.wins;
  return { ...s, turns, wins, over: true };
}

export function tick(s0: SingAlongState, dt: number): SingAlongState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.done) return s.time - s.doneAt >= 1.8 ? nextTurn(s) : s;
  const verse = s.verse + dt;
  let flashes = s.flashes;
  const notes = s.notes.map((n) => {
    if (n.judged || verse - n.t <= CF.goodSec) return n;
    flashes = [...flashes.slice(-5), { lane: n.lane, judge: 'miss' as const, at: s.time }];
    return { ...n, judged: 'miss' as const };
  });
  const out = { ...s, verse, notes, flashes };
  const end = (notes[notes.length - 1]?.t ?? 0) + 1;
  return verse >= end ? finishVerse(out) : out;
}

export const result = (s: SingAlongState): MinigameResult => winsResult(s.turns.order, s.wins);
