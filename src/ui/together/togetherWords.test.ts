/**
 * Play Together's words (61-play-together-test.md, section 7): every one
 * from 61-62-game-text.md, "Play Together", used exactly; and
 * 65-game-text.md's and 87-89-game-text.md's ("The lobby"), which win
 * where they disagree.
 */
import { describe, expect, it } from 'vitest';
import gameText from '../../../docs/design/61-62-game-text.md?raw';
import fixText from '../../../docs/design/65-game-text.md?raw';
import onlineText from '../../../docs/design/87-89-game-text.md?raw';
import { PRETEND_NAME } from '../../net/pretend';
import { computerWords } from '../app/device';
import {
  hostLeftWhy,
  joinErrorLine,
  joiningHeading,
  KIND_WORDS,
  linkLine,
  lostWhy,
  moveLine,
  noPassName,
  numbersLines,
  openLine,
  playerName,
  ribbonWords,
  ROOM_LINES,
  roomLine,
  STEP_LINES,
  TOGETHER_WORDS,
  waitingFor,
  youChip,
} from './togetherWords';

/** The words 65-game-text.md changed: what each was, and is now. */
const CHANGED: readonly (readonly [string, string])[] = [
  ['· Test the connection between two computers.', '· Test the connection between two devices.'],
  [
    'Couldn’t reach the room. Check that this computer is online.',
    'Couldn’t reach the room. Check that this device is online.',
  ],
];

/** Out of debug, into Multiplayer (87-online-co-op.md): where it says it is. */
const MOVED: readonly (readonly [string, string])[] = [
  ['PLAY TOGETHER · TEST', 'PLAY TOGETHER'],
  ['SETTINGS → TESTING → PLAY TOGETHER → JOIN', 'MULTIPLAYER → PLAY TOGETHER → JOIN'],
];

/** The lobby's words 87 changed, or added: four players, and START HIKE. */
const LOBBY = (() => {
  const from = onlineText.indexOf('### The Trailhead (the lobby)');
  return onlineText.slice(from, onlineText.indexOf('###', from + 5)).replace(/'/g, '’');
})();
const FOR_FOUR: readonly (readonly [string, string])[] = [
  // Only the lobby's: the host still waits for Player 2 before it.
  [
    'An empty spot (the joiner left) | `WAITING FOR PLAYER 2...`',
    'An empty spot | `WAITING FOR A PLAYER…`',
  ],
  ['`LEAVE` · `START TEST`', '`LEAVE` · `START HIKE` · `START TEST`'],
  ['That room already has two players.', 'This room already has four players.'],
  ['Player 1` · `Player 2` |', 'Player 1` · `Player 2` | Needs at least one more player.'],
];

/** The game text's Play Together section, its apostrophes as the game writes them (’). */
const SECTION = (() => {
  const from = gameText.indexOf('## Play Together');
  const to = gameText.indexOf('\n---', from);
  return [...CHANGED, ...MOVED, ...FOR_FOUR].reduce(
    (text, [was, now]) => text.replace(was, now),
    gameText.slice(from, to).replace(/'/g, '’'),
  );
})();

/** Every string in the word list. */
const flat = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : typeof v === 'object' && v ? Object.values(v).flatMap(flat) : [];

const OURS = [
  ...flat(TOGETHER_WORDS),
  ...Object.values(KIND_WORDS),
  ...[1, 2].flatMap((n) => [...Object.values(ribbonWords(n)), noPassName(n), youChip(n)]),
  PRETEND_NAME,
  moveLine(true),
  moveLine(false),
  `${TOGETHER_WORDS.hosting.waiting}${TOGETHER_WORDS.hosting.dots}`,
];

describe('Play Together’s words (61-62-game-text.md)', () => {
  it('every word in the list is in the game text', () => {
    // The lobby's way to the Gallery is with the Gallery's words (88).
    const { gallery } = TOGETHER_WORDS.lobby;
    expect(onlineText).toContain(`\`${gallery}\``);
    for (const words of OURS.filter((w) => w !== gallery)) {
      expect(SECTION, words).toContain(words);
    }
  });

  it('every fixed word in the game text is in the list', () => {
    const chunks = [...SECTION.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
    // Not the button in Settings → TESTING, which is gone.
    const gone = ['Play Together', '· Test the connection between two devices.'];
    const fixed = chunks.filter((c) => !c.includes('{') && c !== 'N' && !gone.includes(c));
    expect(fixed.length).toBeGreaterThan(30);
    expect(fixed.filter((c) => !OURS.includes(c))).toEqual([]);
  });

  it('fills in the names, codes and numbers as the game text has them', () => {
    expect(SECTION).toContain(`\`${openLine('{address}')}\``);
    expect(SECTION).toContain(`**${joiningHeading('{CODE}')}**`);
    expect(SECTION).toContain(`\`${roomLine('{CODE}')}\``);
    expect(waitingFor('Wyatt')).toBe('WAITING FOR WYATT TO START');
    expect(SECTION).toContain('`WAITING FOR {HOST} TO START`');
    for (const why of ['noRoom', 'unreachable', 'full', 'version'] as const) {
      expect(SECTION).toContain(joinErrorLine(why, '{CODE}'));
    }
    expect(joinErrorLine('noRoom', 'MAPLE 24')).toBe(
      'No room called MAPLE 24. Check the code on the host’s screen, and that the host is still waiting.',
    );
    expect(SECTION).toContain(lostWhy('{Name}'));
    expect(SECTION).toContain(hostLeftWhy('{Name}'));
    // The steps: DM Sans around the path in Edit Undo.
    const H = TOGETHER_WORDS.hosting;
    expect(SECTION).toContain(`${H.stepsBefore}**${H.stepsPath}**${H.stepsAfter}`);
  });

  it('the link chip: the kind, then the ping', () => {
    expect(linkLine('lan', 9)).toBe('DIRECT ON YOUR WI-FI · 9 MS');
    expect(linkLine('relay', 120)).toBe('THROUGH A RELAY · 120 MS');
    expect(linkLine('local', null)).toBe('SAME COMPUTER');
    expect(linkLine(null, null)).toBe('');
  });

  it('the D box’s lines', () => {
    expect(
      numbersLines({
        sentPerSec: 30,
        gotPerSec: 29,
        lastAgoMs: 12,
        pingLow: 6,
        pingAvg: 9,
        pingHigh: 14,
        kind: 'internet',
      }),
    ).toEqual([
      'SENT 30/S',
      'GOT 29/S',
      'LAST 12 MS AGO',
      'PING 6–14 MS, 9 AVERAGE',
      'DIRECT OVER THE INTERNET',
    ]);
    expect(SECTION).toContain(
      '`SENT {n}/S` · `GOT {n}/S` · `LAST {n} MS AGO` · `PING {low}–{high} MS, {avg} AVERAGE` · the kind',
    );
  });

  it('the lobby for four, as 87-89-game-text.md has it', () => {
    const L = TOGETHER_WORDS.lobby;
    expect(LOBBY).toContain(`\`${L.empty}\``);
    expect(LOBBY).toContain(`\`${L.hike}\` · \`${L.start}\``);
    expect(LOBBY).toContain(L.alone);
    expect(LOBBY).toContain(joinErrorLine('full', 'MAPLE 42'));
  });

  it('Players 3 and 4 read like Player 2', () => {
    expect(ribbonWords(4)).toEqual({ left: 'PLAYER 4', right: 'P4' });
    expect(noPassName(3)).toBe('Player 3');
    expect(youChip(3)).toBe('YOU: P3');
  });

  it('no pass: Player 1 or Player 2', () => {
    expect(playerName({ name: '' }, 1)).toBe('Player 1');
    expect(playerName({ name: '' }, 2)).toBe('Player 2');
    expect(playerName({ name: 'Mom' }, 2)).toBe('Mom');
  });

  it('on a phone, the test’s bottom line has no keys', () => {
    expect(computerWords(moveLine(true))).toEqual([]);
    expect(moveLine(false)).toBe('MOVE WITH WASD OR THE ARROWS · ESC TO LEAVE');
  });
});

describe('Play Together across devices (65-game-text.md)', () => {
  it('the room server’s line, and how far joining is', () => {
    for (const line of [...Object.values(ROOM_LINES), ...Object.values(STEP_LINES)]) {
      expect(fixText).toContain(`| \`${line}\` |`);
    }
  });

  it('why joining failed, with the relay and without', () => {
    for (const line of [
      joinErrorLine('serverDown', 'MAPLE 42'),
      joinErrorLine('noPath', 'MAPLE 42', true),
      joinErrorLine('noPath', 'MAPLE 42', false),
      joinErrorLine('unreachable', 'MAPLE 42'),
    ]) {
      expect(fixText).toContain(`| ${line} |`);
    }
    expect(joinErrorLine('noPath', 'MAPLE 42', true)).not.toContain('relay');
    expect(joinErrorLine('noPath', 'MAPLE 42', false)).toContain('the relay isn’t set up yet');
  });

  it('the changed words', () => {
    for (const [was, now] of CHANGED) {
      expect(gameText.replace(/'/g, '’')).toContain(was);
      expect(fixText.replace(/'/g, '’')).toContain(now);
    }
  });
});
