/** The bugs the bot found (91-final-clean-up.md, section 7), each with a test of its own. */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../content';
import { STATION_THEMES } from '../content/stations';
import { deserialize, SAVE_VERSION, serialize, validateAction } from '../engine';
import { makeItem } from '../engine/items/make';
import { applyAs, validateAs } from '../engine/online/apply';
import { partyWindow } from '../engine/online/party';
import { done, game, play, type By } from '../engine/online/testing';
import { makeBundle } from '../engine/station/stock';
import { fixtureGame, hiker, place, run, toNight } from '../engine/test/fixtures';
import type { Action, GameState } from '../engine/types';
import { describeLog } from '../ui/log/describeLog';
import { shared } from './rules';

describe('Rocco’s bundles', () => {
  const theme = STATION_THEMES.find((t) => t.bundles?.packs)!;

  it('sell only packs that exist: the Resource Pack, with its node', () => {
    const packs = [];
    for (let seed = 1; seed <= 60; seed++) {
      const b = makeBundle(fixtureGame({ seed }), theme, 'b', 'wood');
      if (b.item) packs.push(b.item);
    }
    expect(packs.length).toBeGreaterThan(5);
    for (const p of packs) {
      expect(ITEMS[p.itemId]?.name).toBe('Resource Pack');
      expect(p.node ?? p.everyNode).toBeTruthy();
    }
  });

  it('a save with an old one gets a Resource Pack of its node', () => {
    const s = fixtureGame();
    const pack = { ...makeItem(s, 'resourcePack'), itemId: 'riverPack' };
    delete pack.node;
    delete pack.everyNode;
    hiker(s, 'ash').inventory.bag.push(pack);
    const old = JSON.stringify({ ...JSON.parse(serialize(s)), saveVersion: 78 });
    const back = deserialize(old);
    if (!back.ok) throw new Error(back.reason);
    expect(back.state.saveVersion).toBe(SAVE_VERSION);
    expect(hiker(back.state, 'ash').inventory.bag.at(-1)).toMatchObject({
      uid: pack.uid,
      itemId: 'resourcePack',
      node: 'river',
    });
  });
});

describe('a night’s condition that doesn’t land', () => {
  it('leaves no blanks in the log', () => {
    let kept = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const s = toNight(fixtureGame({ seed, nightEvents: true }));
      // A Rain Jacket keeps Wet off.
      hiker(s, 'ash').inventory.equipped.body = makeItem(s, 'rainJacket');
      s.debugNight = { tier: 1, hit: 'ash' };
      const after = run(s, { type: 'endPhase' });
      const night = after.log.findLast((e) => e.kind === 'nightEvent');
      if (night?.kind !== 'nightEvent') throw new Error('No night event');
      for (const hit of night.hits) {
        expect(`${hit.text} ${hit.chip}`).not.toContain('{');
        if (hit.outcomeId !== 'condition' || hit.hikerId !== 'ash') continue;
        if (hit.text.includes('They’re') || hit.text.includes('Wet')) continue;
        kept += 1;
        expect(hit.chip).toBe('Nothing lost');
      }
      for (const l of describeLog(after, 20)) expect(l.text).not.toMatch(/\{\w+\}/);
    }
    expect(kept).toBeGreaterThan(0);
  });
});

describe('what’s bought', () => {
  it('is the hiker’s own: the trader’s card keeps a copy', () => {
    const s = fixtureGame();
    const tile = s.section.tiles[hiker(s, 'ash').tileId]!;
    const theirs = makeItem(s, 'trailMix', { quality: 3 });
    const mine = makeItem(s, 'shovel', { quality: 3 });
    tile.shop = { kind: 'trader', trades: [{ wants: 'tool', item: theirs }] };
    hiker(s, 'ash').inventory.bag = [mine];
    const trade: Action = { type: 'trade', hikerId: 'ash', itemUid: mine.uid, tradeIndex: 0 };
    expect(validateAction(s, trade)).toBeNull();
    const after = run(s, trade);
    expect(hiker(after, 'ash').inventory.bag[0]).toEqual(theirs);
    expect(shared(after)).toBeUndefined();
  });
});

describe('online: an opportunity somebody has pressed CONTINUE on', () => {
  /** Everyone on L, with an opportunity open for them. */
  const open = (cardId: string): GameState => {
    const s = game([0, 0, 1, 1], { challenges: true });
    for (const h of s.hikers) place(s, h.id, 'L');
    return applyAs(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L' } }, 0);
  };

  it('closing another way (its last button) doesn’t leave everyone waiting', () => {
    let s = open('hot-springs');
    expect(partyWindow(s)).toBe('opportunity:L:hot-springs');
    // Bo is ready. Then the card goes without everyone's CONTINUE.
    s = play(s, [1, { type: 'partyContinue', player: 1 }]);
    expect(s.coop!.readyFor).toBe('opportunity:L:hot-springs');
    const gone = structuredClone(s);
    delete gone.challenge;
    const after = play(gone, [0, { type: 'sitByFire', hikerId: 'ash' }]);
    expect(after.coop!.readyFor).toBeUndefined();
    // So both can be done with the round again.
    const steps: By[] = [done(0), done(1)];
    for (const [by, a] of steps) expect(validateAs(after, a, by)).toBeNull();
    expect(play(after, ...steps).coop!.done ?? []).toEqual([]);
  });

  it('opening again the same day takes CONTINUE again', () => {
    let s = open('hot-springs');
    s = play(
      s,
      [0, { type: 'partyContinue', player: 0 }],
      [1, { type: 'partyContinue', player: 1 }],
    );
    expect(s.challenge).toBeUndefined();
    expect(s.coop!.closed).toBe('opportunity:L:hot-springs');
    // Another hiker lands there after the next moves.
    const op = { kind: 'openChallenge', cardId: 'hot-springs', tileId: 'L' } as const;
    s = applyAs(s, { type: 'debug', op }, 0);
    expect(partyWindow(s)).toBe('opportunity:L:hot-springs');
    expect(validateAs(s, { type: 'partyContinue', player: 1 }, 1)).toBeNull();
  });
});
