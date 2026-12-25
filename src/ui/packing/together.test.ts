/**
 * What the packing machine says to the players online (87-online-co-op.md,
 * section 3.2; 87-89-game-text.md, "Packing").
 */
import { describe, expect, it } from 'vitest';
import gameText from '../../../docs/design/87-89-game-text.md?raw';
import { bundlesDone, itemsDone, type PackingState, type Seat } from '../../packing/logic';
import { newOnlinePacking, packApply, seenBy, type PackAction } from '../../packing/online';
import {
  gotItFirst,
  helpOnline,
  isTheirs,
  myPicksLeft,
  PICKS_IN,
  plateWords,
  scanLine,
  scanWaits,
  startsTheHike,
  statusLine,
  statusTicker,
  stripChips,
  stripLine,
  type Together,
} from './together';

const PACKING = gameText.slice(gameText.indexOf('### Packing'), gameText.indexOf('### Planning'));
/** The specs' straight quotes, as the game writes them. */
const curly = (s: string) => s.replaceAll('’', "'");

const seat = (name: string): Seat => ({
  id: name.toLowerCase(),
  name,
  color: '#E2683C',
  start: [],
  bagSlots: 4,
  resourceRoom: 10,
});
const PEOPLE = [
  { name: 'Wyatt', colorId: 'orange' },
  { name: 'Mom', colorId: 'blue' },
  { name: 'Ellie', colorId: 'yellow' },
] as const;
const at = (me: number, players = 2): Together => ({ me, players: PEOPLE.slice(0, players) });

const HIKERS = ['Gdog', 'Coco', 'Finn', 'Duke'];
const start = (playerOf: number[], kit?: Parameters<typeof newOnlinePacking>[0]['kit']) =>
  newOnlinePacking({
    seed: 7,
    seats: playerOf.map((_, i) => seat(HIKERS[i]!)),
    playerOf,
    players: Math.max(...playerOf) + 1,
    ...(kit ? { kit } : {}),
  });
/** Plays these on the whole packing, in order. */
const after = (s: PackingState, ...acts: [PackAction, number][]) =>
  acts.reduce((x, [a, by]) => packApply(x, a, by), s);
const vote: PackAction = { do: 'vote' };
/** Everyone presses until there's something to take, and takes it: every item in. */
function packed(s0: PackingState): PackingState {
  let s = s0;
  for (let guard = 0; guard < 200 && !itemsDone(s); guard++) {
    for (const p of [0, 1]) {
      const reel = s.reels.findIndex((r) => r.lit && r.value);
      const hiker = s.online!.playerOf.indexOf(p);
      if (reel >= 0 && !s.freeSpin) s = packApply(s, { do: 'take', reel, hiker }, p);
      s = packApply(s, vote, p);
    }
  }
  return s;
}

const note = { picked: null, full: null };
const plate = (s: PackingState, t: Together, n = note) =>
  plateWords(seenBy(s, t.me), t, n, 'SCREEN');
/** The no-break spaces inside a player's count, as plain ones. */
const plain = (s: string) => s.replaceAll('\u00a0', ' ');

describe('the items', () => {
  it('the plate has your picks, and everyone’s under them', () => {
    const p = plate(start([0, 0, 1, 1]), at(0));
    expect(p.big).toBe('YOUR PICKS: 3 LEFT');
    expect(plain(p.small)).toBe('WYATT 3 LEFT · MOM 3 LEFT');
    // Each count stays on one line.
    expect(p.small.split(' · ').every((x) => !x.includes(' '))).toBe(true);
  });

  it('SCAN waits for everyone with picks left, and says for whom', () => {
    const s = start([0, 0, 1, 2]);
    const mine = seenBy(s, 1);
    expect(scanWaits(mine)).toBe(false);
    expect(statusLine(mine)).toBeNull();
    const one = seenBy(after(s, [vote, 0]), 1);
    expect(scanWaits(one)).toBe(true);
    expect(scanLine(one)).toBe('SCAN · 1 OF 3');
    expect(statusLine(one)).toBe('SCAN · 1 OF 3');
    expect(stripLine(one, at(1, 3), 'SCREEN')).toBe('SCAN · WAITING FOR 2 PLAYERS');
    expect(stripChips(one, at(1, 3)).map((c) => [c.name, c.pressed])).toEqual([
      ['Wyatt', true],
      ['Mom', false],
      ['Ellie', false],
    ]);
    const two = seenBy(after(s, [vote, 0], [vote, 2]), 1);
    expect(stripLine(two, at(1, 3), 'SCREEN')).toBe('SCAN · WAITING FOR MOM');
    expect(statusTicker(two, at(1, 3))).toBe(
      'WAITING FOR MOM · IT SPINS WHEN EVERYONE WITH PICKS LEFT PRESSES SCAN',
    );
    // Another spin is a rescan, or a respin in the cabinet.
    const again = seenBy(after(s, [vote, 0], [vote, 1], [vote, 2], [vote, 0]), 1);
    expect(scanLine(again)).toBe('RESCAN · 1 OF 3');
    expect(scanLine(again, 'REEL')).toBe('RESPIN · 1 OF 3');
  });

  it('only your own hikers are yours to pack', () => {
    const s = seenBy(start([0, 1, 1]), 1);
    expect(s.seats.map((_, i) => isTheirs(s, i))).toEqual([true, false, false]);
    expect(myPicksLeft(s)).toBe(s.online!.share[1]);
  });

  it('Black Diamond’s 3 between 4: the last player has none', () => {
    const kit = { add: 0, max: 3, level: 'Black Diamond' };
    const four: Together = {
      me: 3,
      players: [...PEOPLE, { name: 'Finn', colorId: 'purple' }],
    };
    const s = start([0, 1, 2, 3], kit);
    expect(s.online!.share).toEqual([1, 1, 1, 0]);
    expect(plate(s, four).big).toBe('NO PICKS ON BLACK DIAMOND');
    expect(plate(s, { ...four, me: 0 }).big).toBe('YOUR PICKS: 1 LEFT');
  });

  it('says when yours are in, and when they all are', () => {
    const s = packed(start([0, 0, 1, 1]));
    expect(itemsDone(s)).toBe(true);
    expect(plate(s, at(0)).big).toBe('ALL PACKED');
    expect(statusLine(seenBy(s, 0))).toBeNull();
  });
});

describe('the resources', () => {
  /** Everyone's bundles but Mom's second hiker's last. */
  const nearly = (): PackingState => {
    let s = packApply(packed(start([0, 0, 1, 1])), { do: 'resources' }, 0);
    for (let guard = 0; guard < 200; guard++) {
      const waits = [0, 1].flatMap((p) => {
        const mine = seenBy(s, p);
        return mine.step === 'resources' && s.packs[mine.turn]!.bundles.length < 2 ? [p] : [];
      });
      const last = s.packs.reduce((n, x) => n + x.bundles.length, 0) === 7;
      if (!waits.length || last) break;
      const p = waits[0]!;
      const mine = seenBy(s, p);
      const reel = mine.reels.findIndex((r) => r.lit && r.value);
      s = packApply(
        s,
        mine.freeSpin || reel < 0 ? { do: 'scan' } : { do: 'take', reel, hiker: mine.turn },
        p,
      );
    }
    return s;
  };

  it('whoever’s done first waits, and sees what’s left', () => {
    const s = nearly();
    expect(plate(s, at(0))).toEqual({ big: 'WAITING FOR MOM', small: 'MOM · DUKE 1 OF 2' });
    expect(statusLine(seenBy(s, 0))).toBe('ALL SET');
    expect(plate(s, at(1))).toEqual({
      big: 'TAKE 1 MORE',
      small: 'TAP A SCREEN TO TAKE IT FOR DUKE',
    });
    expect(statusLine(seenBy(s, 1))).toBeNull();
  });

  it('with every bundle in, the others hear who starts the hike', () => {
    let s = nearly();
    const reel = seenBy(s, 1).reels.findIndex((r) => r.lit && r.value);
    s = reel < 0 ? packApply(s, { do: 'scan' }, 1) : s;
    const lit = seenBy(s, 1).reels.findIndex((r) => r.lit && r.value);
    s = packApply(s, { do: 'take', reel: lit, hiker: 3 }, 1);
    expect(bundlesDone(s)).toBe(true);
    expect(plate(s, at(1))).toEqual({ big: 'ALL SET', small: 'WYATT STARTS THE HIKE' });
    expect(plate(s, at(0))).toEqual({ big: 'ALL SET', small: '' });
  });
});

describe('the words are the spec’s', () => {
  it('has each one in its table', () => {
    for (const line of [
      'YOUR PICKS: {N} LEFT',
      'NO PICKS ON BLACK DIAMOND',
      PICKS_IN,
      'ALL PACKED',
      gotItFirst('{NAME}'),
      startsTheHike('{NAME}'),
    ]) {
      expect(PACKING).toContain(`\`${line}\``);
    }
    const t: Together = { me: 0, players: [PEOPLE[0], { name: '{NAME}', colorId: 'blue' }] };
    const s = start([0, 0, 1, 1]);
    const help = (step: PackingState['step']) => helpOnline({ ...s, step }, t, 'SCREEN');
    expect(PACKING).toContain(curly(help('items')!));
    expect(PACKING).toContain(curly(help('resources')!));
    expect(help('done')).toBeNull();
  });

  it('with three players, anyone could get there first', () => {
    const s = start([0, 1, 2, 2]);
    expect(helpOnline(s, at(0, 3), 'SCREEN')).toContain('if another player gets there first');
  });

  it('names only players who still have hikers, and nobody once they’ve all left', () => {
    const two = packApply(start([0, 1, 2, 2]), { do: 'leave' }, 1);
    expect(helpOnline(two, at(0, 3), 'SCREEN')).toContain('if Ellie gets there first');
    const one = packApply(two, { do: 'leave' }, 2);
    expect(helpOnline(one, at(0, 3), 'SCREEN')).toBeNull();
  });
});
