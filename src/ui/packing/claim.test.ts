/**
 * Claiming by clicking (59-injuries-slots-and-black-diamond.md, section 8):
 * a click on a bundle takes it for the hiker whose turn it is; items go
 * item first or hiker first; a hiker with no room can't be picked; and the
 * plate's words (59-60-game-text.md, "Packing").
 */
import { describe, expect, it } from 'vitest';
import {
  canTake,
  itemsDone,
  newPacking,
  spin,
  take,
  targets,
  toResources,
  type PackingState,
  type Seat,
} from '../../packing/logic';
import { clickHiker, clickReel, dropRefused, pickedHiker } from './claim';
import { owedWords } from './words';

const seat = (name: string, start: string[] = [], slots = 4): Seat => ({
  id: name.toLowerCase(),
  name,
  color: '#E2683C',
  start,
  bagSlots: slots,
  resourceRoom: 10,
});
const none = { reel: null, hiker: null };

/** Mom (room for 1) and Dad (room for 4) owe 4 items, spun once. */
function spun(): PackingState {
  return spin(
    newPacking({
      seed: 3,
      seats: [seat('Mom', ['trailMix', 'trailMix', 'trailMix']), seat('Dad')],
    }),
  );
}

/** Every item taken (to Dad), then on to the resources and their first spin. */
function resources(): PackingState {
  let s = spun();
  for (let guard = 0; guard < 50 && !itemsDone(s); guard++) {
    const reel = s.reels.findIndex((_, i) => canTake(s, i));
    s = reel >= 0 ? take(s, reel, targets(s).at(-1) ?? 0) : spin(s);
  }
  return spin(toResources(s));
}

describe('claiming by clicking (59, section 8)', () => {
  it('resources: a click on a lit reel takes it for the hiker whose turn it is', () => {
    const s = resources();
    expect(s.step).toBe('resources');
    expect(clickReel(s, 1, none)).toEqual({ kind: 'take', reel: 1, hiker: s.turn });
    // Even with someone else picked: it's always this turn's hiker.
    expect(clickReel(s, 0, { reel: null, hiker: 1 - s.turn })).toEqual({
      kind: 'take',
      reel: 0,
      hiker: s.turn,
    });
    // Nothing on a dark reel.
    const after = take(s, 1, s.turn);
    expect(clickReel(after, 1, none)).toEqual({ kind: 'none' });
    // A hiker's card does nothing in the resource step.
    expect(clickHiker(s, 0, none)).toEqual({ kind: 'none' });
  });

  it('items, hiker first: the click picks them, again puts them back, another changes it', () => {
    const s = spun();
    expect(clickHiker(s, 1, none)).toEqual({ kind: 'pickHiker', hiker: 1 });
    expect(clickHiker(s, 1, { reel: null, hiker: 1 })).toEqual({ kind: 'pickHiker', hiker: null });
    expect(clickHiker(s, 0, { reel: null, hiker: 1 })).toEqual({ kind: 'pickHiker', hiker: 0 });
    // Then a lit reel goes to them.
    expect(clickReel(s, 3, { reel: null, hiker: 1 })).toEqual({ kind: 'take', reel: 3, hiker: 1 });
  });

  it('items, item first: click a reel (again to put it back), then a hiker', () => {
    const s = spun();
    expect(clickReel(s, 2, none)).toEqual({ kind: 'pickReel', reel: 2 });
    expect(clickReel(s, 2, { reel: 2, hiker: null })).toEqual({ kind: 'pickReel', reel: null });
    expect(clickReel(s, 4, { reel: 2, hiker: null })).toEqual({ kind: 'pickReel', reel: 4 });
    expect(clickHiker(s, 0, { reel: 2, hiker: null })).toEqual({ kind: 'take', reel: 2, hiker: 0 });
  });

  it('a hiker with no room can’t be picked or given to, either way', () => {
    let s = spun();
    s = take(s, 0, 0);
    expect(targets(s)).toEqual([1]);
    expect(clickHiker(s, 0, none)).toEqual({ kind: 'full', hiker: 0 });
    expect(clickHiker(s, 0, { reel: 1, hiker: null })).toEqual({ kind: 'full', hiker: 0 });
    expect(dropRefused(s, 0)).toBe(true);
    expect(dropRefused(s, 1)).toBe(false);
    // A pick that's full now counts as no pick.
    expect(pickedHiker(s, 0)).toBeNull();
    expect(clickReel(s, 1, { reel: null, hiker: 0 })).toEqual({ kind: 'pickReel', reel: 1 });
  });

  it('nothing can be claimed before the free spin', () => {
    const s = newPacking({ seed: 3, seats: [seat('Mom'), seat('Dad')] });
    expect(clickReel(s, 0, { reel: null, hiker: 0 })).toEqual({ kind: 'none' });
  });
});

describe('the plate (59-60-game-text.md, "Packing")', () => {
  it('names the hiker picked first, and a full bag', () => {
    const s = spun();
    expect(owedWords(s).small).toBe('2 + 1 PER HIKER = 4 ITEMS');
    expect(owedWords(s, { picked: 1, full: null }).small).toBe('PICK AN ITEM FOR DAD');
    expect(owedWords(s, { picked: 1, full: 0 }).small).toBe("MOM'S BAG IS FULL");
    expect(owedWords(s, { picked: 1, full: null }).big).toBe('TAKE 4 MORE');
  });

  it('says what a tap does in the resource step, in each look’s word', () => {
    const s = resources();
    const name = s.seats[s.turn]?.name.toUpperCase();
    expect(owedWords(s).small).toBe(`TAP A SCREEN TO TAKE IT FOR ${name}`);
    expect(owedWords(s, undefined, 'REEL').small).toBe(`TAP A REEL TO TAKE IT FOR ${name}`);
  });
});
