/**
 * The Repair Manual (docs/design/98-game-text.md, section 6): its words, and
 * the rules they give, side by side. The words are the game text's, and a
 * test reads them there, so the two can't drift apart. Pure.
 *
 * - **Lower tiers** print only their tier's parts and lines (`from`), and the
 *   first line printed of a list starts with `If`.
 * - **A line marked with a cog** (`from: 4`) looks at another part.
 */
import type { Tier } from '../types';
import {
  COLUMNS,
  DIAL,
  firstDigit,
  HEADINGS,
  lastDigit,
  partOf,
  partsFor,
  SQUIGGLES,
  WORDS,
  type Dial,
  type Keys,
  type Light,
  type North,
  type PartId,
  type Power,
  type Sign,
  type TrailMate,
  type Wire,
  type Wires,
} from './parts';

/** A line of the manual. `from`: the first tier that prints it (all of them without it). */
export interface ManualLine {
  text: string;
  from?: 3 | 4;
  /** Printed up to this tier only: the line above it takes its place. */
  upTo?: 2;
}

// ── Wires ──────────────────────────────────────────────────────────────────

/** A wire counted from 0, from the top (or the bottom: `counted`). */
type Cut = (wires: readonly Wire[]) => number;
interface WireRule extends ManualLine {
  when(wires: readonly Wire[], serial: string): boolean;
  cut: Cut;
}

const how = (wires: readonly Wire[], color: Wire) => wires.filter((w) => w === color).length;
const last = (wires: readonly Wire[]) => wires[wires.length - 1];
const odd = (serial: string) => lastDigit(serial) % 2 === 1;
const nth =
  (n: number): Cut =>
  () =>
    n - 1;
const theLast: Cut = (w) => w.length - 1;
const lastRed: Cut = (w) => w.lastIndexOf('red');
const always = () => true;

export type WireCount = 3 | 4 | 5 | 6;
export const WIRE_RULES: Readonly<Record<WireCount, readonly WireRule[]>> = {
  3: [
    {
      text: 'If there’s no red wire, cut the second wire.',
      when: (w) => how(w, 'red') === 0,
      cut: nth(2),
    },
    {
      text: 'Otherwise, if the last wire is pale, cut the last wire.',
      when: (w) => last(w) === 'pale',
      cut: theLast,
    },
    {
      text: 'Otherwise, if there’s more than one red wire, cut the last red wire.',
      when: (w) => how(w, 'red') > 1,
      cut: lastRed,
    },
    { text: 'Otherwise, cut the last wire.', when: always, cut: theLast },
  ],
  4: [
    {
      text: 'If there’s more than one red wire and the serial number’s last digit is odd, cut the last red wire.',
      from: 3,
      when: (w, sn) => how(w, 'red') > 1 && odd(sn),
      cut: lastRed,
    },
    {
      text: 'Otherwise, if the last wire is striped and there’s no red wire, cut the first wire.',
      when: (w) => last(w) === 'striped' && how(w, 'red') === 0,
      cut: nth(1),
    },
    {
      text: 'Otherwise, if there’s exactly one pale wire, cut the first wire.',
      when: (w) => how(w, 'pale') === 1,
      cut: nth(1),
    },
    {
      text: 'Otherwise, if there’s more than one striped wire, cut the last wire.',
      when: (w) => how(w, 'striped') > 1,
      cut: theLast,
    },
    { text: 'Otherwise, cut the second wire.', when: always, cut: nth(2) },
  ],
  5: [
    {
      text: 'If the last wire is dark and the serial number’s last digit is odd, cut the fourth wire.',
      from: 3,
      when: (w, sn) => last(w) === 'dark' && odd(sn),
      cut: nth(4),
    },
    {
      text: 'Otherwise, if there’s exactly one red wire and more than one pale wire, cut the first wire.',
      when: (w) => how(w, 'red') === 1 && how(w, 'pale') > 1,
      cut: nth(1),
    },
    {
      text: 'Otherwise, if there’s no dark wire, cut the second wire.',
      when: (w) => how(w, 'dark') === 0,
      cut: nth(2),
    },
    { text: 'Otherwise, cut the first wire.', when: always, cut: nth(1) },
  ],
  6: [
    {
      text: 'If there’s no striped wire and the serial number’s last digit is odd, cut the third wire.',
      when: (w, sn) => how(w, 'striped') === 0 && odd(sn),
      cut: nth(3),
    },
    {
      text: 'Otherwise, if there’s exactly one striped wire and more than one pale wire, cut the fourth wire.',
      when: (w) => how(w, 'striped') === 1 && how(w, 'pale') > 1,
      cut: nth(4),
    },
    {
      text: 'Otherwise, if there’s no red wire, cut the last wire.',
      when: (w) => how(w, 'red') === 0,
      cut: theLast,
    },
    { text: 'Otherwise, cut the fourth wire.', when: always, cut: nth(4) },
  ],
};
export const WIRE_COUNTS: readonly WireCount[] = [3, 4, 5, 6];
/** The counts a tier's wires can have, and so its manual prints. */
export const wireCountsFor = (tier: Tier): readonly WireCount[] =>
  tier === 1 ? [3, 4] : tier === 2 ? [3, 4, 5] : WIRE_COUNTS;

export const WIRES_BOTTOM: ManualLine = {
  text: 'If the TrailMate has a batteries part with more than two cells, count the wires from the bottom instead.',
  from: 4,
};

/** Which wire to cut, counted from 0 from the top of the bay. */
export function wireToCut(part: Pick<Wires, 'wires'>, tm: TrailMate, tier: Tier): number {
  // From the bottom, every word of the page counts that way: "last" and "last red" too.
  const flip = tier >= 4 && (partOf(tm, 'power')?.cells.length ?? 0) > 2;
  const wires = flip ? [...part.wires].reverse() : part.wires;
  const rules = WIRE_RULES[wires.length as WireCount].filter((r) => (r.from ?? 1) <= tier);
  const at = rules.find((r) => r.when(wires, tm.serial))!.cut(wires);
  return flip ? wires.length - 1 - at : at;
}

// ── Keys ───────────────────────────────────────────────────────────────────

/** The keys to press, in order (their places on the keypad). */
export function keysToPress(part: Pick<Keys, 'signs'>, tm: TrailMate, tier: Tier): number[] {
  const column = COLUMNS.find((c) => part.signs.every((s) => (c as readonly Sign[]).includes(s)))!;
  const order = (column as readonly Sign[]).filter((s) => part.signs.includes(s));
  const light = partOf(tm, 'light');
  if (tier >= 4 && light && WORDS[light.word]!.includes('R')) order.reverse();
  return order.map((s) => part.signs.indexOf(s));
}

// ── Power ──────────────────────────────────────────────────────────────────

/** Which way each cell goes: + end up or not. */
export function cellsUp(part: Pick<Power, 'cells'>, tm: TrailMate, tier: Tier): boolean[] {
  const paw = tier >= 4 && !!partOf(tm, 'keys')?.signs.includes('paw');
  return part.cells.map(({ letter }, i) => {
    const down = 'AEIOU'.includes(letter) || (tier >= 3 && tm.serial.includes(letter));
    return paw && i === 0 ? down : !down;
  });
}

// ── North ──────────────────────────────────────────────────────────────────

/** Where to turn the bezel (degrees). */
export function headingOf(part: Pick<North, 'sign'>, tm: TrailMate, tier: Tier): number {
  const dial = partOf(tm, 'dial');
  const more = tier >= 3 ? firstDigit(tm.serial) * 10 : 0;
  // The dial's own number: tuning it 0.05 lower never takes one across 3.50.
  const over = tier >= 4 && dial && SQUIGGLES[dial.squiggle]! > 350 ? 90 : 0;
  return (HEADINGS[part.sign] + more + over) % 360;
}

// ── Dial ───────────────────────────────────────────────────────────────────

/** Where to turn the dial (steps from 3.00). */
export function stepOf(part: Pick<Dial, 'squiggle'>, tm: TrailMate, tier: Tier): number {
  const wires = partOf(tm, 'wires');
  const lower = tier >= 4 && wires && how(wires.wires, 'red') > 1 ? DIAL.step : 0;
  return (SQUIGGLES[part.squiggle]! - lower - DIAL.from) / DIAL.step;
}
/** `3.45` */
export const freqText = (step: number): string => ((DIAL.from + step * DIAL.step) / 100).toFixed(2);

// ── Light ──────────────────────────────────────────────────────────────────

/** The number to send (1 to 16). */
export function numberOf(part: Pick<Light, 'word'>, tm: TrailMate, tier: Tier): number {
  const north = partOf(tm, 'north');
  const more = tier >= 4 && north?.sign.length === 1 ? 1 : 0;
  return ((part.word + more) % WORDS.length) + 1;
}

/** Trail code: Morse, `.` short and `-` long. */
export const CODE: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
};

// ── The pages ──────────────────────────────────────────────────────────────

export type Tab = PartId | 'crank';
export type PageId = 'front' | Tab;

export const TAB_NAMES: Readonly<Record<Tab, string>> = {
  wires: 'WIRES',
  keys: 'KEYS',
  power: 'POWER',
  north: 'NORTH',
  dial: 'DIAL',
  light: 'LIGHT',
  crank: 'CRANK',
};

export interface ManualPage {
  title: string;
  /** The rules, on the left page. */
  lines: readonly ManualLine[];
  /** Beside the pictures, on the right page. */
  side: readonly ManualLine[];
}

export const MANUAL: Readonly<Record<PageId, ManualPage>> = {
  front: {
    title: 'REPAIR MANUAL · TRAILMATE 2',
    lines: [
      { text: 'Find the part. Read its page. Fix it.' },
      { text: 'Count wires from the top, cells and signs from the left.' },
    ],
    side: [],
  },
  wires: {
    title: 'LOOSE WIRES',
    // Then the list for as many wires as there are (`WIRE_RULES`).
    lines: [{ text: 'Cut exactly one wire. Count from the top.' }],
    side: [WIRES_BOTTOM, { text: 'COUNT FROM THE TOP.' }],
  },
  keys: {
    title: 'TRAIL-SIGN KEYPAD',
    lines: [
      {
        text: 'Find the one column below that has all four of the keypad’s signs. Press them in the order they come down that column.',
      },
      {
        text: 'If the blinking light’s word has an R in it, press them from the bottom of the column up.',
        from: 4,
      },
    ],
    side: [],
  },
  power: {
    title: 'BATTERIES',
    lines: [
      { text: 'Turn each cell the right way, then press CHECK.' },
      {
        text: 'A cell with a vowel on it (A, E, I, O or U) goes + end down. Every other cell goes + end up.',
        upTo: 2,
      },
      {
        text: 'A cell goes + end down if its letter is a vowel or is in the serial number. Every other cell goes + end up.',
        from: 3,
      },
      { text: 'If the keypad has the paw sign, turn the leftmost cell the other way.', from: 4 },
    ],
    side: [],
  },
  north: {
    title: 'COMPASS',
    lines: [
      { text: 'Turn the bezel to the heading, then press SET.' },
      {
        text: 'The little sign gives the start: N 0°, NE 45°, E 90°, SE 135°, S 180°, SW 225°, W 270°, NW 315°.',
      },
      { text: 'Add the serial number’s first digit times 10°.', from: 3 },
      {
        text: 'If the TrailMate has a tuning dial whose frequency is over 3.50, add 90°.',
        from: 4,
      },
      { text: 'Past 360°, take 360° away.' },
    ],
    side: [],
  },
  dial: {
    title: 'TUNING DIAL',
    lines: [
      {
        text: 'Find the squiggle on the dial’s screen. Turn the dial to its number, then press TUNE.',
      },
      {
        text: 'If the TrailMate’s wires part has more than one red wire, tune 0.05 lower.',
        from: 4,
      },
    ],
    side: [],
  },
  light: {
    title: 'BLINKING LIGHT',
    lines: [
      {
        text: 'The light blinks a word in trail code, then waits, then blinks it again. Find the word below and send its number.',
      },
      {
        text: 'If the compass’s little sign has one letter (N, E, S or W), send the number one higher. After 16 comes 1.',
        from: 4,
      },
    ],
    side: [
      {
        text: 'SHORT BLINK · LONG BLINK · A PAUSE BETWEEN LETTERS · A LONG PAUSE BEFORE IT STARTS AGAIN',
      },
    ],
  },
  crank: {
    title: 'CRANK',
    lines: [
      {
        text: 'Keep the signal up. Hold the crank until the meter’s full. When it’s empty, the battery runs down twice as fast.',
      },
    ],
    side: [],
  },
};

/**
 * The lines this tier prints. A list's first line starts with `If`, whatever
 * was above it in the full manual.
 */
export function printed<L extends ManualLine>(lines: readonly L[], tier: Tier): L[] {
  const kept = lines.filter((l) => (l.from ?? 1) <= tier && tier <= (l.upTo ?? 5));
  return kept.map((l, i) =>
    i ? l : { ...l, text: l.text.replace(/^Otherwise, (cut|if)/, (_, w: string) => up(w)) },
  );
}
const up = (word: string) => `${word[0]!.toUpperCase()}${word.slice(1)}`;

/** The tabs this tier's manual has, in order. */
export const tabsFor = (tier: Tier): Tab[] => [
  ...(Object.keys(TAB_NAMES) as Tab[]).filter((t) =>
    t === 'crank' ? tier >= 5 : partsFor(tier).includes(t),
  ),
];
