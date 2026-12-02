/** A click in the pack (42-phase-12e.md, section 7; tests, 5). */
import { describe, expect, it } from 'vitest';
import { makeItem } from '../../engine/items/make';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import { packClick } from './packClick';

function withItem(itemId: string) {
  const s = fixtureGame();
  place(s, 'ash', 'L');
  place(s, 'birch', 'M');
  const item = makeItem(s, itemId, { quality: 3 });
  hiker(s, 'ash').inventory.bag.push(item);
  return { s, item };
}

describe('a click in the pack', () => {
  it('eating takes one bite at once, with no dialog, and says so', () => {
    const { s, item } = withItem('trailMix');
    hiker(s, 'ash').stats.appetite = 4;
    const click = packClick(s, hiker(s, 'ash'), item.uid);
    expect(click).toEqual({
      kind: 'do',
      action: { type: 'eat', hikerId: 'ash', itemUid: item.uid },
      line: 'Ate a bite of Trail Mix.',
    });
    const before = item.bitesLeft ?? 1;
    const after = click.kind === 'do' ? run(s, click.action) : s;
    const left = hiker(after, 'ash').inventory.bag.find((i) => i.uid === item.uid);
    expect(left?.bitesLeft ?? 0).toBe(before - 1);
  });

  it('clothes go on at once', () => {
    const { s, item } = withItem('plainShirt');
    expect(packClick(s, hiker(s, 'ash'), item.uid)).toMatchObject({
      kind: 'do',
      line: 'Put on the Plain Shirt.',
    });
  });

  it('a map tool waits for its tile on the map', () => {
    const { s, item } = withItem('scanner');
    expect(packClick(s, hiker(s, 'ash'), item.uid)).toEqual({ kind: 'tool' });
  });

  it('a use with a choice in it opens the menu on that choice', () => {
    const { s, item } = withItem('walkieTalkie');
    // Alone on the tile, a tool used on yourself just goes.
    expect(packClick(s, hiker(s, 'ash'), item.uid).kind).toBe('do');
    place(s, 'birch', 'L');
    const first = withItem('bandages');
    place(first.s, 'birch', 'L');
    expect(packClick(first.s, hiker(first.s, 'ash'), first.item.uid).kind).toBe('menu');
  });
});
