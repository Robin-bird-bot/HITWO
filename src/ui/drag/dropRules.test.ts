import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  applyAction,
  resourceLimit,
  validateAction,
  type Action,
  type GameState,
  type ItemInstance,
} from '../../engine';
import { makeItem } from '../../engine/items/make';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import { bringChoices, popupAction } from '../game/movePlan';
import { DRAG_HINT, stackBadge, withShift, type DragPayload } from './drag';
import {
  buyDrop,
  canDragHiker,
  canPickUpOffer,
  hikerDropTiles,
  dragCount,
  mapDrop,
  mapDropOptions,
  packCount,
  portraitDrop,
  sellDrop,
  slotDrop,
  tileDrop,
} from './dropRules';

/** Ash and Birch on L, Cedar on M; Ash carries a few things. */
function trail(): { s: GameState; give(itemId: string): ItemInstance } {
  const s = fixtureGame();
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  place(s, 'cedar', 'M');
  hiker(s, 'ash').inventory.resources = { wood: 2 };
  const give = (itemId: string) => {
    const item = makeItem(s, itemId, { quality: 3 });
    hiker(s, 'ash').inventory.bag.push(item);
    return item;
  };
  return { s, give };
}
const itemFrom = (itemUid: string): DragPayload => ({ kind: 'item', hikerId: 'ash', itemUid });
const wood: DragPayload = { kind: 'resource', hikerId: 'ash', resource: 'wood' };
/** Ash's wood with Shift held as the drag started. */
const woodStack: DragPayload = { ...wood, stack: 2, all: true };

describe('dragging a hiker (Nov 14 update)', () => {
  it('lights up only the connected tiles the hiker can move to', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    // L connects to T, M and the checkpoint C; R isn't connected.
    expect([...hikerDropTiles(s, 'ash')].sort()).toEqual(['C', 'M', 'T']);
  });

  it('lights up nothing once the hiker has acted, or when they can’t be picked up', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    hiker(s, 'ash').acted = true;
    expect(hikerDropTiles(s, 'ash').size).toBe(0);
    hiker(s, 'birch').status = 'passedOut';
    expect(canDragHiker(hiker(s, 'birch'))).toBe(false);
    expect(hikerDropTiles(s, 'birch').size).toBe(0);
    expect(canDragHiker(hiker(s, 'cedar'))).toBe(true);
  });

  it('an Exhausted hiker (who can only sleep) lights up nothing', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 1 });
    expect(hikerDropTiles(s, 'ash').size).toBe(0);
  });
});

describe('the move pop-up', () => {
  it('lists the others on the tile, and why one can’t come', () => {
    const s = fixtureGame();
    for (const id of ['ash', 'birch', 'cedar']) place(s, id, 'L');
    hiker(s, 'cedar').acted = true;
    const choices = bringChoices(s, hiker(s, 'ash'), 'M');
    expect(choices.map((c) => [c.hiker.id, c.reason === null])).toEqual([
      ['birch', true],
      ['cedar', false],
    ]);
    expect(choices[1]?.reason).toMatch(/already acted/);
  });

  it('Move all moves only the checked hikers', () => {
    let s = fixtureGame();
    for (const id of ['ash', 'birch', 'cedar']) place(s, id, 'L');
    s = applyAction(s, popupAction(hiker(s, 'ash'), 'M', ['birch']));
    expect(hiker(s, 'ash').tileId).toBe('M');
    expect(hiker(s, 'birch').tileId).toBe('M');
    expect(hiker(s, 'cedar').tileId).toBe('L');
    expect(hiker(s, 'cedar').acted).toBe(false);
  });

  it('Move moves the hiker alone', () => {
    let s = fixtureGame();
    for (const id of ['ash', 'birch']) place(s, id, 'L');
    s = applyAction(s, popupAction(hiker(s, 'ash'), 'M', null));
    expect(hiker(s, 'ash').tileId).toBe('M');
    expect(hiker(s, 'birch').tileId).toBe('L');
  });
});

describe('dragging items and resources (Nov 14 update)', () => {
  it('giving: only hikers on the same tile light up, or anyone with a Walkie-Talkie', () => {
    const { s, give } = trail();
    expect(portraitDrop(s, wood, 'birch')?.kind).toBe('give');
    // Another tile: it snaps back, and the frame says why (42-phase-12e.md, section 7).
    expect(portraitDrop(s, wood, 'cedar')).toEqual({ kind: 'no', why: 'Not on the same tile' });
    expect(portraitDrop(s, wood, 'ash')).toBeNull();
    const radio = give('walkieTalkie');
    const tuned = run(s, {
      type: 'useItem',
      hikerId: 'ash',
      itemUid: radio.uid,
      targetId: 'ash',
    });
    expect(portraitDrop(tuned, wood, 'cedar')?.kind).toBe('give');
  });

  it('equipping: clothes light up only their own slot', () => {
    const { s, give } = trail();
    const shirt = give('plainShirt');
    expect(slotDrop(s, itemFrom(shirt.uid), 'body')).toEqual({
      type: 'putOn',
      hikerId: 'ash',
      itemUid: shirt.uid,
    });
    expect(slotDrop(s, itemFrom(shirt.uid), 'feet')).toBeNull();
    expect(slotDrop(s, itemFrom(give('shovel').uid), 'gear')).toBeNull();
    expect(slotDrop(s, wood, 'body')).toBeNull();
  });

  it('food: their own frame eats it; on someone else’s it’s just given (no questions)', () => {
    const { s, give } = trail();
    const mix = give('trailMix');
    expect(portraitDrop(s, itemFrom(mix.uid), 'ash')).toEqual({
      kind: 'eat',
      action: { type: 'eat', hikerId: 'ash', itemUid: mix.uid },
    });
    expect(portraitDrop(s, itemFrom(mix.uid), 'birch')).toEqual({
      kind: 'give',
      action: { type: 'give', fromId: 'ash', toId: 'birch', itemUid: mix.uid },
    });
    expect(portraitDrop(s, itemFrom(mix.uid), 'cedar')?.kind).toBe('no');
    // Not food: their own frame does nothing; someone here is given it.
    const shovel = give('shovel');
    expect(portraitDrop(s, itemFrom(shovel.uid), 'ash')).toBeNull();
    expect(portraitDrop(s, itemFrom(shovel.uid), 'birch')?.kind).toBe('give');
  });

  it('a map tool lights up only the tiles it can be used on', () => {
    const { s, give } = trail();
    const scanner = give('scanner');
    // L connects to T, M and the checkpoint C; R isn't next to it.
    expect(tileDrop(s, itemFrom(scanner.uid), 'M')?.kind).toBe('tool');
    expect(tileDrop(s, itemFrom(scanner.uid), 'R')).toBeNull();
  });

  it('let go over the map: an item offers its use and DROP; a resource RETURN TO NATURE', () => {
    const { s, give } = trail();
    const mix = give('trailMix');
    const labels = (p: DragPayload) => mapDropOptions(s, p).map((o) => o.label);
    expect(labels(itemFrom(mix.uid))).toEqual(['EAT', 'DROP']);
    expect(labels(itemFrom(give('plainShirt').uid))).toEqual(['PUT ON', 'DROP']);
    expect(labels(itemFrom(give('walkieTalkie').uid))).toEqual(['USE', 'DROP']);
    expect(labels(wood)).toEqual(['RETURN TO NATURE (+1 Abundance)']);
    expect(mapDrop(s, wood)).toBe(true);
    // Choosing DROP drops it, with no second question.
    const drop = mapDropOptions(s, itemFrom(mix.uid)).find((o) => o.kind === 'drop');
    const after = drop && drop.kind === 'drop' ? applyAction(s, drop.action) : s;
    expect(hiker(after, 'ash').inventory.bag.some((i) => i.uid === mix.uid)).toBe(false);
  });

  it('a shelter lights up only its hiker’s own tile', () => {
    const { s, give } = trail();
    const tent = give('tent');
    expect(tileDrop(s, itemFrom(tent.uid), 'L')?.kind).toBe('place');
    expect(tileDrop(s, itemFrom(tent.uid), 'M')).toBeNull();
  });
});

describe('dragging at the ranger station', () => {
  function open(caps: number): GameState {
    const s = run(fixtureGame({ seed: 5 }), {
      type: 'debug',
      op: { kind: 'openStation', themeId: 'finn' },
    });
    s.caps = caps;
    return s;
  }

  it('buying: packs with room light up, only while the party can afford it', () => {
    const s = open(100);
    const offer = s.station!.items[0]!;
    const card: DragPayload = { kind: 'offer', offerId: offer.id };
    expect(canPickUpOffer(s, offer.id)).toBe(true);
    expect(buyDrop(s, card, 'ash')).toEqual({ type: 'buy', offerId: offer.id, hikerId: 'ash' });
    // A full bag can't take it.
    const bag = hiker(s, 'birch').inventory.bag;
    while (bag.length < 4) bag.push(makeItem(s, 'tent'));
    expect(buyDrop(s, card, 'birch')).toBeNull();
    // Too few caps: it can't even be picked up.
    s.caps = offer.price - 1;
    expect(canPickUpOffer(s, offer.id)).toBe(false);
    expect(buyDrop(s, card, 'ash')).toBeNull();
  });

  it('a sold card and the specials can’t be dragged', () => {
    const s = open(100);
    const offer = s.station!.items[0]!;
    offer.sold = true;
    expect(canPickUpOffer(s, offer.id)).toBe(false);
    expect(canPickUpOffer(s, 'special')).toBe(false);
  });

  it('selling: a bag item, 1 of a resource, or the whole stack with Shift (53, section 4)', () => {
    const s = open(0);
    const mix = makeItem(s, 'trailMix', { quality: 3 });
    hiker(s, 'ash').inventory.bag.push(mix);
    hiker(s, 'ash').inventory.resources = { wood: 3 };
    expect(sellDrop(s, itemFrom(mix.uid))).toEqual({ hikerId: 'ash', itemUid: mix.uid });
    // 1 Wood isn't worth a cap: a plain drop starts at the fewest that is.
    const fewest = [1, 2, 3].find(
      (n) =>
        validateAction(s, { type: 'sell', hikerId: 'ash', resource: 'wood', count: n }) === null,
    );
    expect(sellDrop(s, wood)).toEqual({ hikerId: 'ash', resource: 'wood', count: fewest });
    hiker(s, 'ash').inventory.resources = { wood: 3, metal: 3 };
    expect(sellDrop(s, { ...wood, resource: 'metal' })).toEqual({
      hikerId: 'ash',
      resource: 'metal',
      count: 1,
    });
    expect(sellDrop(s, woodStack)).toEqual({ hikerId: 'ash', resource: 'wood', count: 3 });
    expect(sellDrop(fixtureGame(), wood)).toBeNull();
  });
});

describe('Presents on portraits (holiday hikers)', () => {
  it('a Present dropped on its owner’s own portrait opens it', () => {
    const { s } = trail();
    const p = run(s, {
      type: 'debug',
      op: { kind: 'givePresent', hikerId: 'ash', color: 'red', tier: 1, quality: 3 },
    });
    const uid = hiker(p, 'ash').inventory.bag.at(-1)!.uid;
    expect(portraitDrop(p, itemFrom(uid), 'ash')).toEqual({
      kind: 'open',
      action: { type: 'openPresent', hikerId: 'ash', itemUid: uid },
    });
    // On someone else's portrait it's given, like any item.
    expect(portraitDrop(p, itemFrom(uid), 'birch')?.kind).toBe('give');
    // Without an action left, there's nothing to light up on their own portrait.
    hiker(p, 'ash').acted = true;
    expect(portraitDrop(p, itemFrom(uid), 'ash')).toBeNull();
  });

  it('Two Sizes Too Small: her items don’t light up other portraits', () => {
    const { s } = trail();
    hiker(s, 'ash').slots.push({ type: 'U', traitId: 'twoSizesTooSmall' });
    const p = run(s, {
      type: 'debug',
      op: { kind: 'givePresent', hikerId: 'ash', color: 'red', tier: 3, quality: 3 },
    });
    const uid = hiker(p, 'ash').inventory.bag.at(-1)!.uid;
    expect(portraitDrop(p, itemFrom(uid), 'birch')?.kind).toBe('no');
    // A Black Present does (85, section 6.1).
    const b = run(p, {
      type: 'debug',
      op: { kind: 'givePresent', hikerId: 'ash', color: 'black', tier: 1, quality: 3 },
    });
    const black = hiker(b, 'ash').inventory.bag.at(-1)!.uid;
    expect(portraitDrop(b, itemFrom(black), 'birch')?.kind).toBe('give');
    // Her resources still go.
    expect(portraitDrop(p, wood, 'birch')?.kind).toBe('give');
  });
});

describe('Shift-drag a whole stack (53-dec-7, section 4)', () => {
  it('Shift as the drag starts takes the stack; a stack of 1, or no Shift, takes 1', () => {
    const p: DragPayload = { kind: 'resource', hikerId: 'ash', resource: 'wood', stack: 4 };
    expect(withShift(p, true)).toEqual({ ...p, all: true });
    expect(withShift(p, false)).toBe(p);
    expect(withShift({ ...p, stack: 1 }, true)).toEqual({ ...p, stack: 1 });
    expect(withShift(itemFrom('x'), true)).toEqual(itemFrom('x'));
    expect(stackBadge(withShift(p, true))).toBe('×4');
    expect(stackBadge(p)).toBeNull();
    expect(DRAG_HINT).toBe('Drag to move 1. Hold Shift to move them all.');
  });

  it('given on a frame: the whole stack, or as many as fit', () => {
    const { s } = trail();
    expect(dragCount(s, wood)).toBe(1);
    expect(dragCount(s, woodStack)).toBe(2);
    const d = portraitDrop(s, woodStack, 'birch');
    expect(d).toEqual({
      kind: 'give',
      action: { type: 'give', fromId: 'ash', toId: 'birch', resource: 'wood', count: 2 },
    });
    const after = run(s, d!.kind === 'give' ? d!.action : { type: 'endPhase' });
    expect(hiker(after, 'ash').inventory.resources.wood ?? 0).toBe(0);
    expect(hiker(after, 'birch').inventory.resources.wood).toBe(2);
    // Room for only 1: 1 goes, the rest stays.
    const tight = trail().s;
    const birch = hiker(tight, 'birch');
    const limit = resourceLimit(tight, birch);
    birch.inventory.resources = { stone: limit - 1 };
    const one = portraitDrop(tight, woodStack, 'birch');
    expect(one).toEqual({
      kind: 'give',
      action: { type: 'give', fromId: 'ash', toId: 'birch', resource: 'wood' },
    });
  });

  it('the engine moves a stack in one give, only on the same tile', () => {
    const { s } = trail();
    hiker(s, 'ash').inventory.resources = { wood: 3 };
    const give = {
      type: 'give',
      fromId: 'ash',
      toId: 'birch',
      resource: 'wood',
      count: 3,
    } as const;
    expect(validateAction(s, give)).toBeNull();
    const after = run(s, give);
    expect(hiker(after, 'birch').inventory.resources.wood).toBe(3);
    const e = after.log.findLast((x) => x.kind === 'give');
    expect(e).toMatchObject({ kind: 'give', resource: 'wood', count: 3 });
    expect(validateAction(s, { ...give, count: 4 })).toBe('Ash doesn’t have that.');
    expect(validateAction(s, { ...give, count: 0 })).toBe('Pick how many to give.');
    // Cedar is on another tile: no stack goes there.
    expect(validateAction(s, { ...give, toId: 'cedar' })).toBe('Cedar isn’t on this tile.');
  });

  it('returned to nature: the stack, for that much Abundance', () => {
    const { s } = trail();
    s.abundance = 2;
    const [option] = mapDropOptions(s, woodStack);
    expect(option).toMatchObject({
      kind: 'return',
      label: `RETURN TO NATURE (+${2 * BALANCE.abundance.returnToNature} Abundance)`,
    });
    const after = run(s, (option as { action: Action }).action);
    expect(hiker(after, 'ash').inventory.resources.wood ?? 0).toBe(0);
    expect(after.abundance).toBe(
      Math.min(2 + 2 * BALANCE.abundance.returnToNature, after.abundance),
    );
    expect(after.log.findLast((x) => x.kind === 'returned')).toMatchObject({ count: 2 });
  });
});

describe('pack counts on the party frames while dragging (55, section 4)', () => {
  it('a resource shows resources held of the limit, Fanny Packs included', () => {
    const { s } = trail();
    hiker(s, 'birch').inventory.resources = { stone: 3 };
    const limit = BALANCE.inventory.resourceLimit;
    expect(packCount(s, wood, 'birch')).toEqual({
      kind: 'resource',
      held: 3,
      limit,
      full: false,
    });
    const pack = makeItem(s, 'fannyPack', { quality: 3 });
    hiker(s, 'birch').inventory.equipped.gear = pack;
    expect(packCount(s, wood, 'birch')?.limit).toBe(resourceLimit(s, hiker(s, 'birch')));
    expect(packCount(s, wood, 'birch')!.limit).toBeGreaterThan(limit);
  });

  it('an item shows bag slots used of the hiker’s slots', () => {
    const { s, give } = trail();
    const knife = give('shovel');
    hiker(s, 'birch').inventory.bag.push(makeItem(s, 'walkieTalkie', { quality: 2 }));
    expect(packCount(s, itemFrom(knife.uid), 'birch')).toEqual({
      kind: 'item',
      held: 1,
      limit: BALANCE.inventory.bagSlots,
      full: false,
    });
  });

  it('a full hiker’s badge is red, and a drop on them is refused', () => {
    const { s } = trail();
    hiker(s, 'birch').inventory.resources = { stone: BALANCE.inventory.resourceLimit };
    expect(packCount(s, wood, 'birch')?.full).toBe(true);
    expect(portraitDrop(s, wood, 'birch')).toEqual({ kind: 'no', why: 'No room' });
  });

  it('nothing for other drags', () => {
    const { s } = trail();
    expect(packCount(s, { kind: 'hiker', hikerId: 'ash' }, 'birch')).toBeNull();
  });
});

describe('another player’s things (97-co-op-changes.md, section 5.1)', () => {
  /** Ash and Birch are player 1's; Cedar, on the same tile, and Dot, a tile off, are player 2's. */
  const coop = () => {
    const s = fixtureGame({ coop: { order: 'normal', owners: [0, 0, 1, 1] } });
    place(s, 'dot', 'L');
    hiker(s, 'cedar').inventory.resources = { wood: 4 };
    hiker(s, 'cedar').inventory.bag = [{ uid: 'c', itemId: 'bandages' }];
    hiker(s, 'dot').inventory.resources = { wood: 1 };
    return s;
  };
  const from = (hikerId: string, more: { all?: true } = {}): DragPayload => ({
    kind: 'resource',
    hikerId,
    resource: 'wood',
    stack: 4,
    ...more,
  });

  it('onto one of yours, it’s asked for: one, or the stack with Shift', () => {
    const s = coop();
    expect(portraitDrop(s, from('cedar'), 'ash')).toEqual({
      kind: 'trade',
      thing: { resource: 'wood', n: 1 },
    });
    expect(portraitDrop(s, from('cedar', { all: true }), 'birch')).toEqual({
      kind: 'trade',
      thing: { resource: 'wood', n: 4 },
    });
    expect(portraitDrop(s, { kind: 'item', hikerId: 'cedar', itemUid: 'c' }, 'ash')).toEqual({
      kind: 'trade',
      thing: { item: 'c' },
    });
  });

  it('out of reach, the frame says so', () => {
    expect(portraitDrop(coop(), from('dot'), 'ash')).toEqual({
      kind: 'no',
      why: 'TOO FAR TO TRADE',
    });
  });

  it('giving yours to theirs is a gift, as it was; theirs to theirs is up to them', () => {
    const s = coop();
    hiker(s, 'ash').inventory.resources = { wood: 1 };
    expect(portraitDrop(s, from('ash'), 'cedar')?.kind).toBe('give');
    place(s, 'dot', 'T');
    expect(portraitDrop(s, from('dot'), 'cedar')?.kind).toBe('no');
  });
});
