/**
 * Hiker Dice (docs/design/49-tutorial-gallery-and-rewards.md, sections 5 and
 * 11): the faces in order, a red face every 2 rolls, purple from the third
 * hiker, ×2 and ×4, red losing that hiker's pot, purple losing every pot and
 * ending the game, STOP banking, at least one roll, sitting out, and the bot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { canGo, playersOf, toggleSitOut } from '../lineup';
import { playing } from '../quick/turns';
import { botStops, hikerDiceBot } from './bot';
import {
  canRoll,
  canStop,
  FACES,
  freshDie,
  hasPurple,
  newHikerDice,
  potIcons,
  prizesOf,
  redFaces,
  redsIn,
  result,
  roll,
  rollsPerRedIn,
  stop,
  tick,
  type Face,
  type HikerDiceState,
} from './logic';

const HD = BALANCE.minigames.hikerDice;
const POOL = ['wood'];

const start = (order: string[], tier: 1 | 2 | 3 | 4 | 5 = 1, more = {}) =>
  newHikerDice({ tier, ...more }, order, POOL, 5);

/** Rolls the die and lands it on this face. */
function land(s: HikerDiceState, face: Face): HikerDiceState {
  const rolled = roll(s);
  expect(rolled.phase).toBe('rolling');
  let out: HikerDiceState = { ...rolled, face: FACES.indexOf(face) };
  for (let i = 0; i < 100 && out.phase === 'rolling'; i++) out = tick(out, 0.05);
  return out;
}

/** On to the next hiker's turn (past the pause and the hand-off), or the end. */
function next(s: HikerDiceState): HikerDiceState {
  let out = s;
  for (let i = 0; i < 400 && !out.over && !(out.phase === 'ready' && playing(out.turns)); i++) {
    out = tick(out, 0.05);
  }
  return out;
}

describe('Hiker Dice: the die', () => {
  it('has six faces, luckiest first: Item, ×2, Energy, Appetite, Resource, Morale', () => {
    expect(FACES).toEqual(['item', 'double', 'energy', 'appetite', 'resource', 'morale']);
    // Each hiker starts with the rightmost face red.
    expect(freshDie(1, false)).toEqual(['prize', 'prize', 'prize', 'prize', 'prize', 'red']);
    expect(start(['a']).faces).toEqual(freshDie(HD.redsToStart, false));
  });

  it('turns the rightmost prize face red every 2 rolls: only Item after 8, all red after 10', () => {
    let s = start(['a']);
    const reds: number[] = [];
    for (let k = 0; k < 10; k++) {
      s = land(s, 'item');
      reds.push(redFaces(s));
    }
    expect(reds).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 5, 6]);
    // The red ones are always on the right.
    let eight = start(['a']);
    for (let k = 0; k < 8; k++) eight = land(eight, 'item');
    expect(eight.faces).toEqual(['prize', 'red', 'red', 'red', 'red', 'red']);
    // With every face red, a roll can only lose: only STOP is left.
    expect(canRoll(s)).toBe(false);
    expect(canStop(s)).toBe(true);
  });

  it('Prepare adds a roll before each red; the bars set the reds and the rolls', () => {
    expect(rollsPerRedIn({})).toBe(HD.rollsPerRed);
    expect(rollsPerRedIn({ 'prep.rolls': HD.prepareRollsPerRed })).toBe(
      HD.rollsPerRed + HD.prepareRollsPerRed,
    );
    expect(redsIn({ reds: 2 })).toBe(2);
    let s = start(['a'], 1, { rollsPerRed: 3 });
    s = land(land(s, 'item'), 'item');
    expect(redFaces(s)).toBe(1);
    s = land(s, 'item');
    expect(redFaces(s)).toBe(2);
    expect(start(['a'], 1, { reds: 2 }).faces.slice(4)).toEqual(['red', 'red']);
  });

  it('gives the tier’s amount: 1, 1, 2, 2 or 3', () => {
    expect([1, 2, 3, 4, 5].map((t) => HD.amounts[t as 1])).toEqual([1, 1, 2, 2, 3]);
    const rng = seedRng(1);
    expect(prizesOf('energy', 5, 1, rng, POOL)).toEqual([{ kind: 'stat', stat: 'energy', n: 3 }]);
    expect(prizesOf('resource', 3, 1, rng, ['fish'])).toEqual([
      { kind: 'resources', ids: ['fish', 'fish'] },
    ]);
    // A resource is that many of one random resource.
    const many = prizesOf('resource', 5, 2, seedRng(3), ['wood', 'fish', 'stone']);
    expect(many[0]?.kind === 'resources' && new Set(many[0].ids).size).toBe(1);
    // An item is one of the card's tier, rolled by the engine.
    expect(prizesOf('item', 2, 1, rng, POOL)).toEqual([{ kind: 'item', item: 'ofTier' }]);
  });
});

describe('Hiker Dice: a turn', () => {
  it('everyone who plays rolls at least once: no STOP before the first roll', () => {
    const s = start(['a', 'b']);
    expect(canStop(s)).toBe(false);
    expect(stop(s)).toBe(s);
    expect(canRoll(s)).toBe(true);
  });

  it('STOP banks the pot, and the winnings are handed out at the end', () => {
    let s = land(start(['a', 'b'], 3), 'energy');
    expect(s.pot).toEqual({ energy: 2 });
    s = stop(s);
    expect(s.phase).toBe('kept');
    expect(s.wins.a).toEqual({ energy: 2 });
    s = next(s);
    expect(s.turns.at).toBe(1);
    s = next(stop(land(s, 'appetite')));
    expect(s.over).toBe(true);
    expect(result(s).wins).toEqual({ a: { energy: 2 }, b: { appetite: 2 } });
  });

  it('×2 doubles the next prize; two in a row make ×4, the most', () => {
    let s = start(['a'], 3);
    s = land(s, 'double');
    expect(s.multiplier).toBe(2);
    s = land(s, 'energy');
    expect(s.pot.energy).toBe(4);
    expect(s.multiplier).toBe(1);
    s = land(land(s, 'double'), 'double');
    expect(s.multiplier).toBe(4);
    s = land(s, 'double');
    expect(s.multiplier).toBe(HD.maxMultiplier);
    s = land(s, 'item');
    expect(s.pot.items).toEqual(['ofTier', 'ofTier', 'ofTier', 'ofTier']);
    // ×2 isn't a prize.
    expect(s.prizes).toBe(2);
  });

  it('a red face loses that hiker’s pot and ends their turn; others keep theirs', () => {
    let s = next(stop(land(start(['a', 'b']), 'energy')));
    s = land(land(s, 'appetite'), 'morale');
    expect(s.phase).toBe('bust');
    expect(s.pot).toEqual({});
    expect(s.bust).toEqual(['b']);
    s = next(s);
    expect(s.over).toBe(true);
    expect(result(s).wins).toEqual({ a: { energy: 1 }, b: {} });
  });
});

describe('Hiker Dice: the purple face', () => {
  it('comes from the third hiker on, with 3 or more playing', () => {
    expect([0, 1, 2, 3].map(hasPurple)).toEqual([false, false, true, true]);
    let s = start(['a', 'b', 'c', 'd']);
    expect(s.faces).not.toContain('purple');
    s = next(stop(land(s, 'item')));
    expect(s.faces).not.toContain('purple');
    s = next(stop(land(s, 'item')));
    expect(s.turns.at).toBe(2);
    // The rightmost prize face: Resource, next to the red Morale.
    expect(s.faces).toEqual(['prize', 'prize', 'prize', 'prize', 'purple', 'red']);
    // Two hikers: never.
    const two = next(stop(land(start(['a', 'b']), 'item')));
    expect(two.faces).not.toContain('purple');
  });

  it('takes every hiker’s winnings, banked or not, and ends the game for everyone', () => {
    let s = start(['a', 'b', 'c', 'd'], 2);
    s = next(stop(land(s, 'energy')));
    s = next(stop(land(s, 'item')));
    s = land(s, 'appetite');
    expect(s.pot.appetite).toBe(1);
    s = land(s, 'resource');
    expect(s.phase).toBe('wipe');
    expect(s.wiped).toBe(true);
    s = next(s);
    expect(s.over).toBe(true);
    // Hiker d never plays.
    expect(result(s).wins).toEqual({ a: {}, b: {}, c: {}, d: {} });
  });
});

describe('Hiker Dice: sitting out', () => {
  it('a hiker who sits out doesn’t play; at least one has to', () => {
    const order = ['a', 'b', 'c'];
    let sitting = toggleSitOut([], 'b');
    expect(sitting).toEqual(['b']);
    expect(playersOf(order, sitting)).toEqual(['a', 'c']);
    expect(canGo(order, sitting)).toBe(true);
    expect(toggleSitOut(sitting, 'b')).toEqual([]);
    sitting = ['a', 'b', 'c'];
    expect(canGo(order, sitting)).toBe(false);
    // Only the players play: c is second now, so no purple face, and b can't lose anything.
    let s = start(playersOf(order, ['b']));
    s = next(stop(land(s, 'energy')));
    expect(s.faces).not.toContain('purple');
    s = next(stop(land(s, 'energy')));
    expect(Object.keys(result(s).wins ?? {})).toEqual(['a', 'c']);
    expect(result(s).safe).toEqual(['a', 'c']);
  });
});

describe('Hiker Dice: the bot', () => {
  const ready = (s: HikerDiceState): HikerDiceState => ({ ...s, phaseTime: 5 });

  it('always rolls first, then stops at 3 prizes or 3 red faces', () => {
    // Three reds to start: it still rolls once.
    let s = start(['a'], 1, { reds: 3 });
    expect(hikerDiceBot(ready(s))).toBe('roll');
    s = land(s, 'item');
    expect(botStops(s)).toBe(true);
    expect(hikerDiceBot(ready(s))).toBe('stop');
    // Three prizes in the pot, with only one red face.
    let p = start(['a'], 1, { rollsPerRed: 5 });
    p = land(land(p, 'energy'), 'item');
    expect(hikerDiceBot(ready(p))).toBe('roll');
    p = land(p, 'item');
    expect(p.prizes).toBe(HD.bot.stopAtPrizes);
    expect(hikerDiceBot(ready(p))).toBe('stop');
    // It takes its time.
    expect(hikerDiceBot({ ...p, phaseTime: 0 })).toBeNull();
  });

  it('plays every hiker through to the end', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let s = newHikerDice({ tier: 3 }, ['a', 'b', 'c', 'd'], POOL, seed);
      let rolled = 0;
      for (let i = 0; i < 20000 && !s.over; i++) {
        const a = hikerDiceBot(s);
        if (a === 'roll') {
          s = roll(s);
          rolled++;
        } else if (a === 'stop') s = stop(s);
        s = tick(s, 1 / 30);
      }
      expect(s.over).toBe(true);
      expect(rolled).toBeGreaterThan(0);
      expect(Object.keys(result(s).wins ?? {})).toEqual(['a', 'b', 'c', 'd']);
    }
  });
});

describe('Hiker Dice: the pots on screen', () => {
  it('shows a pot as icons with counts, in the faces’ order', () => {
    expect(
      potIcons({ morale: 2, resources: ['wood', 'wood', 'fish'], items: ['ofTier'], energy: 1 }),
    ).toEqual([
      { face: 'item', n: 1 },
      { face: 'energy', n: 1 },
      { face: 'resource', n: 2, resource: 'wood' },
      { face: 'resource', n: 1, resource: 'fish' },
      { face: 'morale', n: 2 },
    ]);
  });
});
