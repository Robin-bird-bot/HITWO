/**
 * Small helpers the games' pop-up content shares (20-challenge-popup.md,
 * version 3): bars, Prepare options, rule lines, controls, the usual If
 * you fail lines, and reading settings.
 */
import { BALANCE } from '../../config/balance';
import { FOOD, prepNumber, type CardColor, type Option, type Thing, category } from '../prepare';
import { isTier, TIER_LABELS, TIERS, type MinigameSettings, type Tier } from '../types';
import type {
  Bar,
  ControlRow,
  IfFail,
  Input,
  PhoneRow,
  PhoneSwitch,
  Phrase,
  RuleLine,
} from './types';

const P = BALANCE.minigames.prepare;

export const tierIn = (s: MinigameSettings): Tier => (isTier(s.tier) ? s.tier : 1);
/** Online, how many players have hikers in it (`withPlayers` says); 1 on one device. */
export const playersOf = (s: MinigameSettings): number =>
  typeof s.players === 'number' ? s.players : 1;

/** A number setting, or the tier's value when it's Auto. */
export const numOr = (s: MinigameSettings, id: string, auto: number): number =>
  typeof s[id] === 'number' ? (s[id] as number) : auto;

/** A Prepare setting's total (0 when nothing is in its slots). */
export const prep = prepNumber;

/** The most of something at any tier (a bar's full length, section 3). */
export const mostOver = (f: (t: Tier) => number): number => Math.max(...TIERS.map(f));

/** A level bar (section 3): to 10, the tier setting the start ([tier + 3], TODO(wyatt)). */
export function levelBar(id: string, label: string, s: MinigameSettings, change: number): Bar {
  const base = Math.min(P.levels, tierIn(s) + P.levelFromTier);
  return {
    id,
    label,
    kind: 'level',
    base,
    value: Math.max(1, Math.min(P.levels, base + change)),
    max: P.levels,
  };
}

/** A count bar: as long as the most it can be at any tier (`most`). */
export const countBar = (
  id: string,
  label: string,
  base: number,
  value: number,
  most: number,
): Bar => ({ id, label, kind: 'count', base, value, max: Math.max(most, base, value) });

/** A time bar: as long as the longest time at any tier (`most`), the value in seconds. */
export const timeBar = (
  id: string,
  label: string,
  base: number,
  value: number,
  most: number,
): Bar => ({
  id,
  label,
  kind: 'time',
  base,
  value,
  max: Math.max(most, base, value),
});

/** The share an engine's speed is cut by `levels` SLOWER uses (each [10%], TODO(wyatt)). */
export const slowerShare = (levels: number): number =>
  Math.min(0.6, Math.max(0, levels) * P.levelStep);

/** Prepare settings are kept apart from the testing tab's own: "prep.slower". */
export const P_ = (name: string) => `prep.${name}`;

/**
 * A Prepare option (section 4.7). `label` is its name, `short` its badge,
 * `note` the line under it; `max` its uses (each hiker's, when per-hiker).
 */
export function opt(
  id: string,
  color: CardColor,
  accepts: readonly Thing[],
  label: string,
  short: string,
  note: string,
  effect: { param: string; step: number },
  more: Partial<
    Omit<Option, 'id' | 'color' | 'accepts' | 'label' | 'short' | 'note' | 'param' | 'step'>
  > = {},
): Option {
  return {
    id,
    title: label,
    color,
    accepts,
    need: 1,
    label,
    short,
    note,
    max: 1,
    param: effect.param,
    step: effect.step,
    ...more,
  };
}

/** +1 heart, life, try or bar for one hiker: Food, once each (section 7). */
export const plusFor = (
  word: string,
  short = `+1`,
  param = 'lives',
  note = 'pick a hiker',
): Option =>
  opt(
    param,
    'green',
    FOOD,
    `+1 ${word}`,
    short,
    note,
    { param: P_(param), step: 1 },
    { perHiker: true },
  );

/**
 * BANDAGES: +1 heart or life for a hiker you pick, for ×2 Fiber
 * (24-challenges-reset.md, section 5: Fiber is padding and rope).
 */
export const bandages = (word: string, short = '+1', param = 'lives'): Option =>
  opt(
    param,
    'green',
    category('fiber'),
    `+1 ${word}`,
    short,
    'pick a hiker',
    { param: P_(param), step: 1 },
    { perHiker: true, need: 2, title: 'BANDAGES' },
  );

/** Slower: Food, [2] at most. */
export const slowerOpt = (label: string, color: CardColor = 'red', note = '−1 speed'): Option =>
  opt('slower', color, FOOD, label, 'SLOW', note, { param: P_('slower'), step: 1 }, { max: 2 });

/** +N seconds: Food, [2] at most. */
export const plusSecOpt = (sec: number): Option =>
  opt(
    'extraSec',
    'green',
    FOOD,
    `+${sec} S`,
    `+${sec}S`,
    `+${sec} seconds`,
    { param: P_('extraSec'), step: sec },
    { max: 2 },
  );

// ── How to play ────────────────────────────────────────────────────────────

/** "FROM TIER II", "TIER III AND UP" for a line the tier brings. */
export const fromTier = (t: Tier): string => `TIER ${TIER_LABELS[t]} AND UP`;

/** A rule line: plain text, with a red phrase where it's wrapped in **…**. */
export function line(text: string, when?: string): RuleLine {
  return { text: phrases(text), ...(when ? { when } : {}) };
}

/** "Text with **the red part** in it." as phrases. */
export function phrases(text: string): Phrase[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((p) => (p.startsWith('**') ? { text: p.slice(2, -2), red: true as const } : { text: p }));
}

/** Rule lines that apply: each a line, or null when it doesn't (at most [4]). */
export const rulesOf = (...lines: (RuleLine | null | false | undefined)[]): RuleLine[] =>
  lines.filter((l): l is RuleLine => !!l).slice(0, P.ruleLines);

/**
 * Rule lines for a game with more than fit: the ones at `spare` (places in the
 * list) go, the first of them first, until at most `most` are left (with three
 * rows of Controls, three are what fits without scrolling).
 */
export function rulesThatFit(
  lines: readonly (RuleLine | false)[],
  spare: readonly number[],
  most: number = P.ruleLines,
): RuleLine[] {
  const kept = lines.map((l, i) => ({ l, i })).filter((x) => x.l);
  for (const i of spare) {
    if (kept.length <= most) break;
    const at = kept.findIndex((x) => x.i === i);
    if (at >= 0) kept.splice(at, 1);
  }
  return rulesOf(...kept.map((x) => x.l));
}

/** "1 hiker", "3 hikers". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How many hikers take part (the testing tab's or the party's). */
export const hikerCount = (s: MinigameSettings): number =>
  Array.isArray(s.hikers) ? s.hikers.length : 3;

// ── Controls ───────────────────────────────────────────────────────────────

export const key = (...k: string[]): Input[] => k.map((x) => ({ key: x }));
export const mouse = (word: string): Input => ({ mouse: word });
export const finger = (word: string): Input => ({ finger: word });
export const OR: Input = 'or';

export const WASD = key('W', 'A', 'S', 'D');
export const ARROWS = key('↑', '←', '↓', '→');

/** Tap or click, or a key. */
export const tapRow = (action: string, ...keys: string[]): ControlRow => ({
  action,
  inputs: [mouse('Click'), OR, finger('Tap'), ...(keys.length ? [OR, ...key(...keys)] : [])],
});

// ── If you fail ────────────────────────────────────────────────────────────

/** A quick game's: those who fail lose [1] energy. */
export const FAIL_ENERGY: readonly IfFail[] = [
  { who: 'each', label: 'Each hiker who fails:', value: '−1 Energy' },
];

/** A passing challenge's (14-minigames-trail-blocks.md): everyone pays when it isn't cleared. */
export const FAIL_PASSING: readonly IfFail[] = [
  { who: 'everyone', label: 'Not cleared:', value: 'everyone −1 Energy' },
];

/** "25 SECONDS", "1:30". */
export const seconds = (sec: number): string =>
  sec >= 90
    ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`
    : `${Math.round(sec)} SECONDS`;

/**
 * AIM: TAP · STICK on a phone (63-phone-patch.md, section 11; words from
 * 63-game-text.md): Hailstorm, Ember Watch and Squirrel Theft. TAP, today's,
 * first (the default).
 */
export const AIM_SWITCH: PhoneSwitch = {
  action: 'AIM',
  picks: [
    { id: 'tap', word: 'TAP', line: 'Tap where to throw.' },
    { id: 'stick', word: 'STICK', line: 'Move the aim with the stick. Hold THROW to throw.' },
  ],
};

/** Squirrel Theft's AIM switch: its THROW throws once per press (Wyatt, Dec 11), so STICK says Press. */
export const SQUIRREL_AIM_SWITCH: PhoneSwitch = {
  ...AIM_SWITCH,
  picks: AIM_SWITCH.picks.map((p) =>
    p.id === 'stick' ? { ...p, line: 'Move the aim with the stick. Press THROW to throw.' } : p,
  ),
};

/** AIM's Controls rows, one for each pick (the switch sits on them). */
export const AIM_ROWS: readonly PhoneRow[] = [
  { action: 'AIM', inputs: [{ gesture: 'Tap where' }], when: 'tap' },
  { action: 'AIM', inputs: [{ stick: 'LEFT' }, { button: 'THROW' }], when: 'stick' },
];

/**
 * STEER: BUTTONS · STICK on a phone (63-phone-patch.md, section 12; words
 * from 63-game-text.md): Pile Dive and Cliff Dive. BUTTONS first, the
 * default on a phone (Claude's call in the spec). ◀ and ▶ carry the
 * plain-text mark (63, section 5.1); the pop-up draws them as the game's
 * triangle.
 */
export const STEER_SWITCH: PhoneSwitch = {
  action: 'STEER',
  picks: [
    { id: 'buttons', word: 'BUTTONS', line: 'Hold ◀\uFE0E STEER or STEER ▶\uFE0E.' },
    { id: 'stick', word: 'STICK', line: 'Lean the stick left or right.' },
  ],
};

/** STEER's Controls rows, one for each pick. */
export const STEER_ROWS: readonly PhoneRow[] = [
  {
    action: 'STEER',
    inputs: [{ button: '◀\uFE0E STEER' }, { button: 'STEER ▶\uFE0E' }],
    when: 'buttons',
  },
  { action: 'STEER', inputs: [{ stick: 'LEFT' }], when: 'stick' },
];

// ── The touch reworks (64-touch-reworks.md, section 3; words from 64-game-text.md) ──

/**
 * MOVE: TAP · STICK, Cocoa Counter's (section 6). TAP first, the default;
 * STICK is today's scheme, unchanged.
 */
export const COCOA_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    {
      id: 'tap',
      word: 'TAP',
      line: 'Tap a brewer or a counter to go there. Swipe down for a mug, swipe left to slide it.',
    },
    { id: 'stick', word: 'STICK', line: 'The stick walks. MUG pours and slides.' },
  ],
};

/**
 * MOVE: STICK · SWIPE, Berry Patch's and Corral's (section 7). STICK, today's,
 * stays first, the default (Claude's call in the spec), so the smoother
 * stick and the swipe can be compared.
 */
export const BERRY_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    { id: 'stick', word: 'STICK', line: 'The stick walks.' },
    { id: 'swipe', word: 'SWIPE', line: 'Swipe to walk that way. Tap to stop.' },
  ],
};
export const CORRAL_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    { id: 'stick', word: 'STICK', line: 'The stick walks the fence.' },
    { id: 'swipe', word: 'SWIPE', line: 'Swipe to walk that way. Tap to stop.' },
  ],
};

/** RAKE: DRAG · STICKS, Leaf Raker's (section 8). DRAG first, the default. */
export const RAKE_SWITCH: PhoneSwitch = {
  action: 'RAKE',
  picks: [
    {
      id: 'drag',
      word: 'DRAG',
      line: 'Drag the leaves where they go. The rake follows your finger.',
    },
    {
      id: 'sticks',
      word: 'STICKS',
      line: 'The left stick walks, the right stick points the rake.',
    },
  ],
};

/**
 * MOVE: TOUCH · STICK, Floor Is Lava's (section 9). TOUCH first, the default;
 * STICK is today's scheme, unchanged.
 */
export const LAVA_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    {
      id: 'touch',
      word: 'TOUCH',
      line: 'Hold a side to run. Swipe up to jump that way. Tap twice to throw.',
    },
    { id: 'stick', word: 'STICK', line: 'The stick runs. JUMP jumps. Tap to throw.' },
  ],
};

/**
 * STEER: BUTTONS · STICK for Trails (section 10): the same switch, words and
 * rows as Pile Dive's (63, section 12), so it's `STEER_SWITCH` and
 * `STEER_ROWS`. WALK: BUTTONS · STICK, Falling Rocks' (section 10): BUTTONS
 * first, the default; ◀ and ▶ carry the plain-text mark (63, section 5.1).
 */
export const WALK_SWITCH: PhoneSwitch = {
  action: 'WALK',
  picks: [
    {
      id: 'buttons',
      word: 'BUTTONS',
      line: 'Hold WALK ▶︎ to walk, ◀︎ BACK UP to back up.',
    },
    { id: 'stick', word: 'STICK', line: 'Lean the stick to walk or back up.' },
  ],
};

/**
 * MOVE: TAP · STICKS, the ranger stations' (64-touch-reworks.md, sections 3
 * and 5). TAP first, the default; STICKS is today's scheme, unchanged.
 */
export const CREEPY_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    {
      id: 'tap',
      word: 'TAP',
      line: 'Tap where to go. Tap something to search it or hide in it. The right stick points your light.',
    },
    { id: 'sticks', word: 'STICKS', line: 'The left stick walks, the right stick looks.' },
  ],
};
export const BOUNTIFUL_SWITCH: PhoneSwitch = {
  action: 'MOVE',
  picks: [
    {
      id: 'tap',
      word: 'TAP',
      line: 'Tap where to go. Tap something to search it. The right stick points your light.',
    },
    { id: 'sticks', word: 'STICKS', line: 'The left stick walks, the right stick looks.' },
  ],
};
