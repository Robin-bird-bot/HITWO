/**
 * The watched games (88-minigames-online.md, section 5): the whole state goes
 * from the device that plays it to the others, a few times a second. So it
 * has to come through JSON the same, and fit in one message (PeerJS drops
 * one over about 16,300 bytes).
 */
import { describe, expect, it } from 'vitest';
import * as crossroads from './crossroads/logic';
import * as findPath from './findPath/logic';
import * as thinIce from './thinIce/logic';
import type { Tier } from './types';

const PARTY = ['wyattWilliams', 'grandpaSherman', 'modernArtErin', 'showqueenGdog'];
const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];
const MOST = 15000;

/** Every state on the way is the same after the trip, and the biggest fits. */
function travels(states: Iterable<unknown>): void {
  let most = 0;
  let n = 0;
  for (const s of states) {
    const text = JSON.stringify({ n: 1234, game: s });
    most = Math.max(most, new TextEncoder().encode(text).length);
    expect(JSON.parse(text).game).toEqual(s);
    n++;
  }
  expect(n).toBeGreaterThan(5);
  expect(most).toBeLessThan(MOST);
}

function* ice(tier: Tier) {
  let s = thinIce.newThinIce({ tier, timeSec: 60, marked: 2 }, PARTY, 11);
  yield s;
  for (let i = 0; i < 200 && !s.over; i++) {
    const { routes, turns } = s;
    const route = routes[turns.at] ?? [];
    if (s.at === null) s = thinIce.stand(s, thinIce.posOf(s, route[0]!).col);
    else {
      const next = route[s.path.length];
      s = next === undefined ? thinIce.cross(s) : thinIce.step(s, next);
    }
    s = thinIce.tick(s, 0.4);
    yield s;
  }
}

function* path(tier: Tier) {
  let s = findPath.newFindPath({ tier, fog: 'auto' }, PARTY, 11);
  yield s;
  for (let i = 0; i < 200 && !s.over; i++) {
    const right = s.nextOf[findPath.key(s.at)];
    const wrong = findPath
      .choices(s)
      .find((t) => findPath.key(t) !== (right && findPath.key(right)));
    s = findPath.pick(s, i % 5 === 3 && wrong ? wrong : right!).state;
    yield s;
  }
}

function* roads(tier: Tier) {
  let s = crossroads.newCrossroads({ tier, studySec: 1, turnSec: 5 }, PARTY, 11);
  yield s;
  for (let i = 0; i < 600 && !s.over; i++) {
    if (s.phase === 'study') s = crossroads.ready(s);
    else if (s.moving === null) s = crossroads.choose(s, s.arrows[s.step] ?? 'up');
    s = crossroads.tick(s, 0.2);
    yield s;
  }
}

describe('88 section 5: a watched game’s state', () => {
  it.each(TIERS)('Thin Ice, Tier %i', (tier) => travels(ice(tier)));
  it.each(TIERS)('Find the Path, Tier %i', (tier) => travels(path(tier)));
  it.each(TIERS)('Crossroads, Tier %i', (tier) => travels(roads(tier)));
});
