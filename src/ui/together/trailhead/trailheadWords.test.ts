/**
 * The Trailhead's words (87-online-co-op.md, section 2.3): every one from
 * 87-89-game-text.md ("The Trailhead", "Your tent", "The settings board" and
 * "The co-op panel"), used exactly.
 */
import { describe, expect, it } from 'vitest';
import gameText from '../../../../docs/design/87-89-game-text.md?raw';
import continueText from '../../../../docs/design/93-game-text.md?raw';
import { DEFAULT_SETUP, newSettings, type RoomSettings } from '../../../net/roomSettings';
import { SPOTS } from '../../../content/trailheadMap';
import type { Near } from '../../../net/trailhead';
import {
  atTheArch,
  bestSkip,
  boardKicker,
  boardLines,
  boxOwner,
  bubbleFor,
  CAMP_WORDS as W,
  countLine,
  customLine,
  goalsLine,
  handsOut,
  hasThatColor,
  HELP_LINES,
  hikerN,
  hintFor,
  joinedLine,
  leftLine,
  madeCount,
  needsHiker,
  onlyTheHost,
  PHONE_HELP,
  phoneHint,
  roomKicker,
  setBox,
  setLength,
  setLevel,
  setPreset,
  startingIn,
  startsTheHike,
  tentTitle,
} from './trailheadWords';

/** The four tables, and Continue a Hike's, their apostrophes as the game writes them (’). */
const TABLES = (
  gameText.slice(
    gameText.indexOf('### The Trailhead (the lobby)'),
    gameText.indexOf('### Hiker Select'),
  ) + continueText
).replace(/'/g, '’');

const flat = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : typeof v === 'object' && v ? Object.values(v).flatMap(flat) : [];

/** Not in the tables. TODO(wyatt): the phone's CONTROLS and the shorter kinds are Claude's calls. */
const OURS = new Set(['CONTROLS', 'FOOD', 'TOOL', 'SHELTER', 'GIVE']);

describe('The Trailhead’s words (87-89-game-text.md)', () => {
  it('every fixed word is in the game text', () => {
    for (const words of flat(W).filter((w) => !OURS.has(w))) {
      expect(TABLES, words).toContain(words);
    }
  });

  it('the panel’s help, on a computer and on a phone', () => {
    for (const line of [...HELP_LINES, ...PHONE_HELP]) expect(TABLES, line).toContain(line);
  });

  it('the lines with names and numbers in them', () => {
    const lines = [
      startsTheHike('{NAME}'),
      goalsLine('{L}' as unknown as number, '{R}' as unknown as number),
      bestSkip('{N}' as unknown as number),
      madeCount('{N}' as unknown as number),
      atTheArch('{N}' as unknown as number, '{M}' as unknown as number),
      joinedLine('{NAME}'),
      leftLine('{NAME}'),
      startingIn('{N}' as unknown as number),
      tentTitle('{NAME}'),
      hasThatColor('{NAME}'),
      roomKicker('{CODE}'),
      boardKicker('{CODE}', '', null),
      onlyTheHost('{NAME}'),
      handsOut('{HOST}'),
      customLine(null),
      customLine('{NAME}'),
      needsHiker(['{NAME}'])!,
    ];
    for (const line of lines) expect(TABLES, line).toContain(line);
    expect(boardKicker('MAPLE 42', 'Wyatt', 1)).toBe('ONLINE · ROOM MAPLE 42 · WYATT’S SLOT 2');
    expect(needsHiker([])).toBeNull();
    expect(needsHiker(['Mom', 'Finn'])).toBe('EVERY PLAYER NEEDS A HIKER: MOM AND FINN HAVE NONE');
    expect(needsHiker(['A', 'B', 'C'])).toBe('EVERY PLAYER NEEDS A HIKER: A, B AND C HAVE NONE');
  });

  it('the hints near things, for the host and a joiner, on a computer and a phone', () => {
    const now = { host: true, sitting: false, line: null, left: () => 3, name: () => '{NAME}' };
    const near: Near[] = [
      { at: 'tent' },
      { at: 'theirTent', seat: 1 },
      { at: 'board' },
      { at: 'stump', stump: 0 },
      { at: 'fire' },
      { at: 'dock' },
      { at: 'kitchen' },
      { at: 'bench' },
      ...SPOTS.map((s) => ({ at: 'spot', spot: s.id }) as Near),
    ];
    const hints = [
      ...near.map((n) => hintFor(n, now)),
      ...near.map((n) => hintFor(n, { ...now, host: false, sitting: true })),
      hintFor({ at: 'spot', spot: 'bush' } as Near, { ...now, left: () => 0 }),
      hintFor({ at: 'spot', spot: 'fish' } as Near, { ...now, line: 'wait' }),
      hintFor({ at: 'spot', spot: 'fish' } as Near, { ...now, line: 'bite' }),
    ];
    for (const h of hints) expect(TABLES, h).toContain(`\`${h}\``);
    expect(phoneHint('HOLD E: CHOP WOOD')).toBe('HOLD USE: CHOP WOOD');
    expect(phoneHint('E: CAMP KITCHEN')).toBe('USE: CAMP KITCHEN');
    expect(phoneHint('E WHEN IT BITES')).toBe('USE WHEN IT BITES');
  });

  it('the bubbles', () => {
    const name = () => 'Mom';
    expect(bubbleFor({ k: 'say', i: 1 } as never, name)).toBe('LET’S GO!');
    expect(bubbleFor({ k: 'skip', n: 1 } as never, name)).toBe('1 SKIP!');
    expect(bubbleFor({ k: 'skip', n: 4 } as never, name)).toBe('4 SKIPS!');
    expect(bubbleFor({ k: 'full', res: 'mushroom' } as never, name)).toBe(
      'NO ROOM FOR MORE MUSHROOM',
    );
    for (const k of ['none', 'tooSoon', 'gotAway', 'eat'] as const) {
      expect(TABLES).toContain(`\`${bubbleFor({ k } as never, name)}\``);
    }
    expect(bubbleFor({ k: 'give', to: 1 } as never, name)).toBe('FOR YOU, MOM!');
    expect(bubbleFor({ k: 'made', id: 'pickaxe' } as never, name)).toBe('MADE A PICKAXE!');
  });

  it('how many bites, uses or durability', () => {
    expect(countLine({ bitesLeft: 1 })).toBe('1 BITE');
    expect(countLine({ bitesLeft: 2 })).toBe('2 BITES');
    expect(countLine({ usesLeft: 1 })).toBe('1 USE');
    expect(countLine({ durability: 1 })).toBe('1 DURABILITY');
    expect(countLine({ deploymentsLeft: 3 })).toBe('3 DEPLOYMENTS');
  });
});

describe('The label under the board', () => {
  const board = (change: Partial<RoomSettings>): RoomSettings => ({
    ...newSettings(DEFAULT_SETUP, 2),
    ...change,
  });
  it('the level and length, then each player’s hikers', () => {
    const s = board({ level: 'medium', length: 'normal', boxes: [0, 0, 1, 1] });
    expect(boardLines(s, ['Wyatt', 'Mom'])).toEqual(['MEDIUM · NORMAL', 'WYATT 2 · MOM 2']);
    expect(boardLines(s, ['Wyatt'])[1]).toBe('WAITING FOR PLAYERS');
    expect(boardLines({ ...s, boxes: [0, 0, 0, null] }, ['Wyatt', 'Mom'])[1]).toBe(
      'MOM HAS NO HIKER',
    );
  });
  it('Hard is always three biomes; Black Diamond has no length; Custom says its preset', () => {
    expect(boardLines(board({ level: 'hard' }), [])[0]).toBe('HARD · FULL');
    expect(boardLines(board({ level: 'blackDiamond' }), [])[0]).toBe('BLACK DIAMOND');
    expect(boardLines(board({ level: 'custom', preset: null }), [])[0]).toBe('CUSTOM · LAST RULES');
    expect(boardLines(board({ level: 'custom', preset: 0, presets: ['Speedy'] }), [])[0]).toBe(
      'CUSTOM · SPEEDY',
    );
  });
});

describe('What the host changed (toasts)', () => {
  it('reads as the game text has it', () => {
    for (const [ours, theirs] of [
      [
        setLevel('{NAME}', 'custom').replace('CUSTOM', '{LEVEL}'),
        '{NAME} SET THE LEVEL TO {LEVEL}',
      ],
      [
        setLength('{NAME}', 'full').replace('FULL', '{NORMAL/FULL}'),
        '{NAME} SET THE LENGTH TO {NORMAL/FULL}',
      ],
      [setPreset('{NAME}', '{PRESET}'), '{NAME} SET THE PRESET TO {PRESET}'],
      [setBox('{HOST}', 2, '{NAME}').replace('3', '{N}'), '{HOST} GAVE HIKER {N} TO {NAME}'],
      [setBox('{HOST}', 2, null).replace('3', '{N}'), '{HOST} LEFT HIKER {N} EMPTY'],
    ] as const) {
      expect(ours).toBe(theirs);
      expect(TABLES).toContain(`\`${theirs}\``);
    }
    expect(setPreset('Wyatt', null)).toBe('WYATT SET THE PRESET TO LAST RULES');
  });
  it('a box says whose it is', () => {
    expect(boxOwner(1, ['Wyatt', 'Mom'])).toBe('MOM');
    expect(boxOwner(null, ['Wyatt', 'Mom'])).toBe('NO HIKER');
    expect(hikerN(0)).toBe('HIKER 1');
  });
});
