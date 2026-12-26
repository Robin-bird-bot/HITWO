/**
 * The pop-up's words with several players in the game, each on their own
 * device (88-minigames-online.md): one line says how they play it together,
 * and what's only so on one device ("One hiker at a time.") goes.
 *
 * The lines are Claude's, in 87-89-game-text.md. TODO(wyatt)
 */
import { BALANCE } from '../../config/balance';
import { mostLogs } from '../fallenBranch/logic';
import { longestLine, playersIn, wayOf } from '../online';
import type { MinigameInfo, MinigameSettings } from '../types';
import { line } from './common';
import type { GamePopup, Phrase, RuleLine } from './types';

/** The tag on a line that's only for several players. */
export const TOGETHER_TAG = 'TOGETHER';
const AT_ONCE = 'EVERYONE AT ONCE';
const IN_TURN: ReadonlySet<string> = new Set(['ONE AT A TIME', 'TAKE TURNS', 'IN PAIRS']);

interface OnlineWords {
  /** How they play it together. `players`: how many have hikers in it. */
  line: string | ((players: number) => string);
  /** What How to play says on one device, and what it says instead. */
  swap?: readonly [string, string];
  /** They do go one at a time, or take turns: the chip stays. */
  turns?: true;
  /** A control there isn't one of (Clear the Trail's UNDO). */
  without?: string;
}

const HOLD = 'Anyone can move a piece. One that someone’s holding is theirs until they let go.';

export const TOGETHER_WORDS: Readonly<Record<string, OnlineWords>> = {
  // Live and with a world that reacts (sections 2 and 3).
  dodge: { line: 'Each player has a hiker in the box, all at once.' },
  crossing: { line: 'Each player crosses with a hiker of their own, all at once.' },
  train: { line: 'Each player runs with a hiker of their own, all at once.' },
  rafting: { line: 'Each player paddles on one side of the raft.' },
  campCleanup: {
    line: 'Each player steers a line of their own hikers. Everyone still needs their bags.',
    swap: ['You’re all one long line. Steer', 'Steer your line'],
  },
  lineOff: {
    line: 'Each player steers a line of their own hikers, and theirs has to be longer than the ants’.',
    swap: ['Steer the party’s line', 'Steer your line'],
  },
  trailBlocks: { line: 'Each player clears a way of their own.' },
  whackoon: { line: 'One raccoon, one whack: the first to whack it gets it.' },
  fallenBranch: {
    line: (n) =>
      n === 2
        ? 'You share a saw: one pulls left, one pulls right.'
        : 'Two players share a saw: one pulls left, one pulls right.',
  },
  emberWatch: { line: 'Everyone throws, in every wave.', swap: [' One wave each.', ''] },
  campfireSingAlong: { line: 'Everyone sings at once, each with their own notes.' },
  leafRaker: { line: 'Each player has a rake of their own.' },
  sleepingBear: {
    line: 'Everyone sneaks past at the same time.',
    swap: ['One at a time, sneak', 'Sneak'],
  },
  berryPatch: { line: 'Each player picks with a hiker of their own, all at once.' },
  // The words are 95-96-game-text.md's.
  hailstorm: {
    line: 'Everyone’s in one clearing at once: protect each other. More players, more hail.',
    swap: [' One hiker at a time.', ''],
  },
  corral: { line: 'Each player lays rope with a hiker of their own, all at once.' },
  cocoaCounter: { line: 'Each player has a hiker and a tray of their own.' },
  spookyGhost: {
    line: 'Each player has a smaller light and their own sanity. Anyone can find anyone’s mittens.',
  },
  floorIsLava: {
    line: 'Each player climbs with a hiker of their own, all at once.',
    swap: [' One hiker at a time.', ''],
  },
  abandonedStation: {
    line: 'Each player searches with a hiker of their own, all at once.',
    swap: [' One hiker at a time.', ''],
  },
  creepyStation: {
    line: 'Everyone goes in at once, or one of you watches the cameras and draws the bears off with honey and sounds. Then the others have only a small light.',
  },
  // Shared puzzles (section 6).
  traildle: {
    line: 'Everyone guesses, whoever’s pair it is. The guesses are split between you.',
    turns: true,
  },
  fakeSigns: {
    line: 'Each player has a rule only they can see, and real signs follow all of them.',
  },
  memory: { line: 'The picks go round the players, one card each, so a match takes two of you.' },
  findObject: { line: 'Anyone can find anything.' },
  leafSearch: { line: 'Anyone can find anyone’s mitten.' },
  rememberPath: { line: 'You walk your own hikers’ paths. Everyone can see them.', turns: true },
  trailMap: { line: 'You turn the tiles while your hiker’s up.' },
  picturePuzzle: { line: HOLD, turns: true },
  crackedPots: { line: HOLD, turns: true },
  packItUp: { line: HOLD, turns: true },
  // One board, one result (98-new-games.md, section 8). The line and the swap are Claude's.
  sunSpark: { line: HOLD, swap: [' A new board for each hiker.', ' It’s one board for everyone.'] },
  tumbleBox: {
    line: 'The players take turns to tilt it.',
    swap: [' A new box for each hiker.', ' Everyone’s in one box, and everyone has to get out.'],
    turns: true,
  },
  clearTrail: {
    line: 'There’s no UNDO. Hold RESTART to put the trail back.',
    swap: [
      ' A new trail for each hiker.',
      ' Everyone’s on one trail, and everyone has to walk out.',
    ],
    without: 'UNDO',
  },
  waterFilter: {
    line: 'Anyone can pour. A canteen that someone’s lifted is theirs until it’s down.',
  },
  minefield: { line: 'Turns go round the players, one square each.', turns: true },
  safari: { line: 'The questions go round the players.' },
};

const SIDE = 'Everyone plays at once, each with their own hikers.';
/** One map, the others faint (96-online-movement-games.md, section 1; the words are 95-96-game-text.md's). */
const GHOST = 'Everyone plays at once on the same map. The others show faintly.';
/** Side by side it's one at a time for each player. */
const yours = (text: string) =>
  text.replace(/\b(one) hiker at a time/i, '$1 of your hikers at a time');
const WATCH = 'You play your own hikers’ turns, and watch the others’.';

/** What a game's pop-up says with these players in it, each with their hikers. */
export function withPlayers(
  popup: GamePopup,
  info: Pick<MinigameInfo, 'id' | 'online' | 'players' | 'pairs'>,
  turns: readonly { seat: number; hikers: readonly string[] }[],
  /** Each player's name, for a co-op game's chip. */
  nameOf?: (seat: number) => string,
): GamePopup {
  // A co-op game is only ever played together: it says so itself, and here who's in it (89, section 1).
  // One that also has a tile of its own is as on one device for a player alone (TLC Needed).
  if (info.pairs && turns.length < 2) return popup;
  if (info.players) {
    const names = nameOf ? [turns.map((t) => nameOf(t.seat).toUpperCase()).join(', ')] : [];
    // Its numbers go by players, whoever's hikers ride along: one hiker for each.
    const each = (s: MinigameSettings): MinigameSettings => ({
      ...s,
      // One that pairs says how it goes on two devices, or on one (TLC Needed).
      players: turns.length,
      hikers: turns.flatMap((t) => t.hikers.slice(0, 1)),
    });
    /** A row that's only for some versions goes by the players too. */
    const rowsOf = <R extends { onlyIf?(s: MinigameSettings): boolean }>(rows: readonly R[]): R[] =>
      rows.map((r) => (r.onlyIf ? { ...r, onlyIf: (s) => r.onlyIf!(each(s)) } : r));
    return {
      ...popup,
      controls: rowsOf(popup.controls),
      ...(popup.phoneControls ? { phoneControls: rowsOf(popup.phoneControls) } : {}),
      howToPlay: (s) => popup.howToPlay(each(s)),
      rules: (s) => popup.rules(each(s)),
      ...(popup.phoneHowToPlay ? { phoneHowToPlay: (s) => popup.phoneHowToPlay!(each(s)) } : {}),
      ...(popup.phoneRules ? { phoneRules: (s) => popup.phoneRules!(each(s)) } : {}),
      bars: (s) => popup.bars(each(s)),
      chips: (s) => {
        const [tag, ...rest] = popup.chips(each(s));
        return [...(tag ? [tag] : []), ...names, ...rest];
      },
    };
  }
  const order = turns.flatMap((t) => t.hikers);
  const seats = Object.fromEntries(turns.flatMap((t) => t.hikers.map((id) => [id, t.seat])));
  const players = playersIn(seats);
  if (players < 2) return popup;
  const way = wayOf(info);
  const each = way === 'side' || way === 'ghost';
  const words = TOGETHER_WORDS[info.id] ?? {
    line: way === 'ghost' ? GHOST : each ? SIDE : WATCH,
  };
  const inTurn = words.turns || way === 'watch';
  const added = line(
    typeof words.line === 'string' ? words.line : words.line(players),
    TOGETHER_TAG,
  );
  const how = (all: Phrase[]): Phrase[] => {
    const [from, to] = words.swap ?? ['', ''];
    const now = (t: string) => (each ? yours(t) : from ? t.replace(from, to) : t);
    return all.map((p) => ({ ...p, text: now(p.text) })).filter((p) => p.text);
  };
  const rules = (all: RuleLine[]): RuleLine[] => {
    const kept = [...all];
    // Room for one more: the last line that isn't the tier's goes.
    if (kept.length >= BALANCE.minigames.prepare.ruleLines) {
      const at = kept.findLastIndex((r) => !r.when);
      kept.splice(at >= 0 ? at : kept.length - 1, 1);
    }
    return [added, ...kept];
  };
  // Everyone's at it at once, so the clock is for whoever has the most to do.
  const most =
    info.id === 'fallenBranch'
      ? mostLogs(order, seats)
      : info.id === 'sleepingBear'
        ? longestLine(order, seats)
        : order.length;
  // Some games' numbers go by how many players are in it (`playersOf`).
  const timed = (s: MinigameSettings): MinigameSettings => ({
    ...s,
    players,
    ...(Array.isArray(s.hikers) ? { hikers: s.hikers.slice(0, most) } : {}),
  });
  const has = (row: { action: string }) => row.action !== words.without;
  return {
    ...popup,
    controls: popup.controls.filter(has),
    ...(popup.phoneControls ? { phoneControls: popup.phoneControls.filter(has) } : {}),
    howToPlay: (s) => how(popup.howToPlay({ ...s, players })),
    rules: (s) => rules(popup.rules({ ...s, players })),
    ...(popup.phoneHowToPlay ? { phoneHowToPlay: (s) => how(popup.phoneHowToPlay!(s)) } : {}),
    ...(popup.phoneRules ? { phoneRules: (s) => rules(popup.phoneRules!({ ...s, players })) } : {}),
    bars: (s) => popup.bars(timed(s)),
    chips: (s) => {
      const chips = popup.chips(timed(s));
      return inTurn ? chips : [...new Set(chips.map((c) => (IN_TURN.has(c) ? AT_ONCE : c)))];
    },
  };
}
