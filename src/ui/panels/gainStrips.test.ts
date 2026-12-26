/** Gains and losses by the party frames (42-phase-12e.md, section 1; tests, 1). */
import type { Action } from '../../engine/types';
import { describe, expect, it } from 'vitest';
import { gainResources } from '../../engine/effects';
import { makeItem } from '../../engine/items/make';
import { pushEvent } from '../../engine/log';
import { fixtureGame, hiker, place, run, trailGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { describeLog } from '../log/describeLog';
import { stripLine, stripsFrom } from './gainStrips';

const since = (s: GameState, from: number) => s.log.filter((e) => e.id >= from);

describe('strips', () => {
  it('a Resource Pack opened makes a gain strip, with a Trail Log line', () => {
    const s = fixtureGame();
    const pack = makeItem(s, 'resourcePack', { quality: 3, node: 'forest' });
    hiker(s, 'ash').inventory.bag.push(pack);
    const from = s.nextEventId;
    const after = run(s, {
      type: 'useItem',
      hikerId: 'ash',
      itemUid: pack.uid,
      targetId: 'ash',
    });
    const strips = stripsFrom(after, since(after, from));
    const strip = strips.find((x) => x.source === 'RESOURCE PACK');
    expect(strip?.hikerId).toBe('ash');
    expect(strip?.loss).toBe(false);
    expect(strip?.chips.every((c) => c.count > 0 && !c.noRoom)).toBe(true);
    expect(
      describeLog(after)
        .map((l) => l.text)
        .some((t) => t.startsWith('Ash · Resource Pack: +')),
    ).toBe(true);
  });

  it('Dog Mom firing makes Mom a strip', () => {
    let s = trailGame(['mom', 'finn']);
    place(s, 'mom', 'L');
    place(s, 'finn', 'L');
    const from = s.nextEventId;
    s.debugDeal = ['resource'];
    s = run(
      s,
      { type: 'scavenge', hikerId: 'finn' },
      { type: 'scavengeFlip', cards: [0] },
      { type: 'scavengeTake', card: 0 },
    );
    const strip = stripsFrom(s, since(s, from)).find((x) => x.hikerId === 'mom');
    expect(strip?.source).toBe('DOG MOM');
    expect(strip?.chips).toHaveLength(1);
    expect(strip?.chips[0]?.count).toBe(1);
  });

  it('a punishment that takes 2 resources makes a loss strip, −2 on one chip', () => {
    const s = fixtureGame();
    const from = s.nextEventId;
    pushEvent(s, {
      kind: 'lost',
      hikerId: 'ash',
      resources: ['wood', 'wood'],
      items: [],
      cause: 'Bear Encounter',
    });
    const [strip] = stripsFrom(s, since(s, from));
    expect(strip).toMatchObject({ hikerId: 'ash', source: 'BEAR ENCOUNTER', loss: true });
    expect(strip?.chips).toEqual([expect.objectContaining({ name: 'Wood', count: -2 })]);
    expect(describeLog(s).map((l) => l.text)).toContain('Ash · Bear Encounter: −2 Wood.');
  });

  it('a resource that doesn’t fit shows greyed, "No room"', () => {
    const s = fixtureGame();
    hiker(s, 'ash').inventory.resources = { wood: 9 };
    const from = s.nextEventId;
    gainResources(s, hiker(s, 'ash'), ['stone', 'clay'], 'Dog Mom');
    const [strip] = stripsFrom(s, since(s, from));
    expect(strip?.chips).toEqual([
      expect.objectContaining({ name: 'Stone', count: 1 }),
      expect.objectContaining({ name: 'Clay', noRoom: true }),
    ]);
    expect(stripLine('Ash', 'Dog Mom', strip!.chips)).toBe(
      'Ash · Dog Mom: +1 Stone, 1 Clay (no room).',
    );
  });

  it('a hiker giving to another: a strip on both frames', () => {
    const s = fixtureGame();
    hiker(s, 'ash').inventory.resources = { wood: 1 };
    const from = s.nextEventId;
    const after = run(s, { type: 'give', fromId: 'ash', toId: 'birch', resource: 'wood' });
    const strips = stripsFrom(after, since(after, from));
    expect(strips.map((x) => [x.hikerId, x.source, x.chips[0]?.count])).toEqual([
      ['ash', 'TO BIRCH', -1],
      ['birch', 'FROM ASH', 1],
    ]);
  });
});

describe('a trade (97, section 5)', () => {
  it('a strip each way on both frames, and none for a side that gave nothing', () => {
    const s = fixtureGame({ coop: { order: 'normal', owners: [0, 1, 0, 0] } });
    hiker(s, 'ash').inventory.resources = { wood: 3 };
    hiker(s, 'birch').inventory.bag = [{ uid: 'b', itemId: 'bandages' }];
    const from = s.nextEventId;
    const swap = {
      type: 'swap' as const,
      hikerId: 'ash',
      withId: 'birch',
      gives: { items: [], resources: { wood: 2 } },
    } satisfies Partial<Action>;
    const both = run(s, { ...swap, gets: { items: ['b'], resources: {} } });
    const strips = (after: typeof s) =>
      stripsFrom(after, since(after, from)).map((x) => [
        x.hikerId,
        x.source,
        x.chips[0]?.name,
        x.chips[0]?.count,
      ]);
    expect(strips(both)).toEqual([
      ['ash', 'TO BIRCH', 'Wood', -2],
      ['birch', 'FROM ASH', 'Wood', 2],
      ['birch', 'TO ASH', 'Bandages', -1],
      ['ash', 'FROM BIRCH', 'Bandages', 1],
    ]);
    expect(strips(run(s, { ...swap, gets: { items: [], resources: {} } }))).toHaveLength(2);
  });
});

describe('a stat a game stole', () => {
  it('shows as a chip, and in the Trail Log', () => {
    const s = fixtureGame();
    const from = s.nextEventId;
    pushEvent(s, {
      kind: 'lost',
      hikerId: 'ash',
      resources: [],
      items: [],
      stats: { morale: 2 },
      cause: 'Raccoon Shuffle',
    });
    const [strip] = stripsFrom(s, since(s, from));
    expect(strip?.chips).toEqual([
      expect.objectContaining({ key: 's:morale', name: 'Morale', icon: 'heart', count: -2 }),
    ]);
    expect(describeLog(s).map((l) => l.text)).toContain('Ash · Raccoon Shuffle: −2 Morale.');
  });
});
