/**
 * Players' own windows, challenges after the moves, shops, votes and the
 * party's windows online (87-online-co-op.md, sections 4.2, 4.4 and 4.7),
 * and playing for someone who's gone (section 5.3).
 */
import { describe, expect, it } from 'vitest';
import { validateAction } from '../applyAction';
import type { MinigameOutcome } from '../challenges/minigame';
import { somethingOpenFor } from '../coop';
import { deserialize, serialize } from '../save';
import { addRoll, rollsOf } from '../points';
import { hiker, place, run } from '../test/fixtures';
import type { Action, GameState, SpecialSpace } from '../types';
import { validateAs } from './apply';
import { giftTaken, partyWindow } from './party';
import { done, end, finishScavenge, game, plan, play, type By } from './testing';
import { cratesOf, scavengeOf, viewFor } from './windows';

const scavenge = (hikerId: string): Action => ({ type: 'scavenge', hikerId });
const finish = (outcome: MinigameOutcome): Action => ({
  type: 'resolveMinigameChallenge',
  outcome,
  spent: [],
});

describe('87 section 4.2: a player’s own windows', () => {
  /** Ash and Cedar on L, both scavenging it. */
  const both = () => {
    const s = game();
    place(s, 'ash', 'L');
    place(s, 'cedar', 'L');
    return play(s, [0, scavenge('ash')], [1, scavenge('cedar')]);
  };

  it('two players scavenge one tile at once, and their windows never mix', () => {
    const s = both();
    expect(scavengeOf(s, 0)!.hikerId).toBe('ash');
    expect(scavengeOf(s, 1)!.hikerId).toBe('cedar');
    expect(s.scavenge).toBeUndefined();
    // Each sees only their own, where today's screens look for it.
    expect(viewFor(s, 1).scavenge!.hikerId).toBe('cedar');
    const flipped = play(s, [1, { type: 'scavengeFlip', cards: [0] }]);
    expect(scavengeOf(flipped, 0)).toEqual(scavengeOf(s, 0));
    expect(scavengeOf(flipped, 1)).not.toEqual(scavengeOf(s, 1));
    // Ana's is over: Bo's is still there.
    const over = finishScavenge(s, 0);
    expect(somethingOpenFor(over, 0)).toBe(false);
    expect(scavengeOf(over, 1)).toEqual(scavengeOf(s, 1));
  });

  it('the second sees the first’s Abundance', () => {
    const s = both();
    const after = finishScavenge(s, 0);
    expect(after.abundance).toBeLessThan(s.abundance);
    expect(viewFor(after, 1).abundance).toBe(after.abundance);
    expect(scavengeOf(after, 1)).toEqual(scavengeOf(s, 1));
  });

  it('a window waits for its own player, not for the other’s', () => {
    const s = both();
    expect(validateAs(s, scavenge('birch'), 0)).toBe('Finish scavenging first.');
    // Dot can still plan; the other window is Bo's business.
    const one = finishScavenge(s, 1);
    expect(validateAs(one, plan('dot', 'L'), 1)).toBeNull();
    expect(validateAs(one, { type: 'scavengeFlip', cards: [0] }, 1)).toMatch(/scaveng/i);
  });

  it('survives a save with both open', () => {
    const s = both();
    const back = deserialize(serialize(s));
    expect(back.ok && back.state).toEqual(s);
  });
});

/** Cards on these tiles, face down, for whoever lands there. */
function cards(at: Record<string, string>, special: SpecialSpace | null = null): GameState {
  const s = game([0, 0, 1, 1], { seed: 3, challenges: true });
  for (const [tileId, cardId] of Object.entries(at)) {
    const t = s.section.tiles[tileId]!;
    t.revealedCard = { cardId, tier: 1, scale: 1, shownTier: 1, hidden: true };
    t.special = special;
  }
  return s;
}

describe('87 section 4.4: challenges after the moves', () => {
  it('wait until everyone has landed, then open one at a time in party order', () => {
    const s = play(
      cards({ L: 'bee-attack', M: 'bee-attack' }),
      [1, plan('cedar', 'L')],
      [0, plan('ash', 'M')],
      end(0),
      end(1),
    );
    // Both have moved, and Ash's tile opened first.
    expect(s.hikers.map((h) => h.tileId).join('')).toBe('MTLT');
    expect(s.challenge).toMatchObject({ tileId: 'M', hikerIds: ['ash'] });
    expect(s.challengeQueue).toMatchObject([{ tileId: 'L', hikerIds: ['cedar'] }]);
    const next = play(s, [0, finish({ passed: ['ash'] })]);
    expect(next.challenge).toMatchObject({ tileId: 'L', hikerIds: ['cedar'] });
    const over = play(next, [0, finish({ passed: [] })]);
    expect(over.challenge).toBeUndefined();
    expect(over.phase).toBe('afternoon');
  });

  it('hikers who land on one tile play it together, whoever plays them', () => {
    const s = play(
      cards({ L: 'bee-attack' }),
      [0, plan('ash', 'L')],
      [1, plan('cedar', 'L')],
      done(0),
      done(1),
    );
    expect(s.challenge!.hikerIds).toEqual(['ash', 'cedar']);
    expect(s.challengeQueue).toBeUndefined();
  });

  it('nobody plans while one is open, and only the host says how it went', () => {
    const s = play(cards({ L: 'bee-attack' }), [0, plan('ash', 'L')], done(0), done(1));
    expect(validateAs(s, plan('cedar', 'M'), 1)).toBe('Finish the challenge first.');
    expect(validateAs(s, finish({ passed: ['ash'] }), 1)).toBe('Only Ana can do that.');
  });

  it('a challenge space gives each player crates of their own, and the next waits for both', () => {
    let s = play(
      cards({ L: 'bee-attack', M: 'bee-attack' }, 'challenge'),
      [0, plan('ash', 'L')],
      [1, plan('cedar', 'L')],
      [1, plan('dot', 'M')],
      end(0),
      end(1),
    );
    s = play(s, [0, finish({ passed: ['ash', 'cedar'] })]);
    expect(cratesOf(s, 0)!.pickers).toEqual(['ash']);
    expect(cratesOf(s, 1)!.pickers).toEqual(['cedar']);
    expect(cratesOf(s, 0)!.crates).toHaveLength(3);
    expect(s.challenge).toBeUndefined();
    s = play(s, [0, { type: 'pickCrate', hikerId: 'ash', index: 0 }], [0, { type: 'claimCrates' }]);
    expect(s.challenge).toBeUndefined();
    // Ana waits for Bo's pick before anything new.
    expect(validateAs(s, scavenge('birch'), 0)).toBe('Wait for Bo.');
    s = play(
      s,
      [1, { type: 'pickCrate', hikerId: 'cedar', index: 1 }],
      [1, { type: 'claimCrates' }],
    );
    expect(s.challenge).toMatchObject({ tileId: 'M' });
  });
});

describe('87 section 4.2: shops', () => {
  const station = () => {
    const s = play(game([0, 0, 1, 1], { seed: 5 }), [
      0,
      { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } },
    ]);
    s.caps = 100;
    return s;
  };
  const buy = (offerId: string, hikerId: string): Action => ({ type: 'buy', offerId, hikerId });

  it('the last one goes to the first who asks, and the second keeps their caps', () => {
    const s = station();
    const offer = s.station!.items[0]!;
    const first = play(s, [1, buy(offer.id, 'cedar')]);
    expect(first.caps).toBeLessThan(100);
    expect(validateAs(first, buy(offer.id, 'ash'), 0)).toBe('That’s already sold.');
    expect(first.caps).toBe(100 - (offer.price ?? 0));
  });

  it('everyone shops for their own hikers', () => {
    const s = station();
    expect(validateAs(s, buy(s.station!.items[0]!.id, 'cedar'), 0)).toBe('That’s Bo’s hiker.');
  });

  it('and a window asks the same of its own player, so another’s hiker is never offered', () => {
    const s = station();
    const id = s.station!.items[0]!.id;
    expect(validateAction(viewFor(s, 0), buy(id, 'cedar'))).toBe('That’s Bo’s hiker.');
    expect(validateAction(viewFor(s, 1), buy(id, 'cedar'))).toBeNull();
    // The springs, and an opportunity's buttons, name the hiker too.
    const trail = game([0, 0, 1, 1]);
    const soak = (hikerId: string): Action => ({ type: 'soak', hikerId });
    expect(validateAction(viewFor(trail, 0), soak('cedar'))).toBe('That’s Bo’s hiker.');
    expect(validateAction(viewFor(trail, 0), soak('ash'))).not.toBe('That’s Bo’s hiker.');
  });

  it('Rest & Go waits for every player’s CONTINUE', () => {
    const s = play(station(), [1, { type: 'restAndGo' }]);
    expect(s.station).toBeDefined();
    expect(s.coop!.ready).toEqual([1]);
    expect(validateAs(s, { type: 'restAndGo' }, 1)).toBe('You’ve pressed that.');
    // Bo can still buy something meanwhile.
    expect(validateAs(s, buy(s.station!.items[0]!.id, 'cedar'), 1)).toBeNull();
    const gone = play(s, [0, { type: 'restAndGo' }]);
    expect(gone.station).toBeUndefined();
    expect(gone.sectionIndex).toBe(s.sectionIndex + 1);
    expect(gone.coop!.ready).toBeUndefined();
    // A CONTINUE that comes late counts for nothing.
    expect(
      validateAs(gone, { type: 'partyContinue', player: 1, window: 'station:0' }, 1),
    ).not.toBeNull();
  });
});

describe('87 section 4.7: the party’s windows and votes', () => {
  it('a window only the screen knows closes when everyone has pressed CONTINUE', () => {
    const storm = (player: 0 | 1): Action => ({ type: 'partyContinue', player, window: 'storm:2' });
    const s = play(game(), [0, storm(0)]);
    expect(s.stormNoticed).toBeUndefined();
    const over = play(s, [1, storm(1)]);
    expect(over.coop!.closed).toBe('storm:2');
    expect(over.stormNoticed).toBe(true);
    expect(validateAs(over, storm(1), 1)).toBe('Nothing is waiting for you.');
  });

  /** Everyone's done with the first day's three phases. */
  const night = () => play(game(), end(0), end(1), end(0), end(1), end(0), end(1));
  const read = (player: 0 | 1): By => [player, { type: 'partyContinue', player }];

  it('a night ends once everyone has read its recap', () => {
    const s = night();
    expect([s.day, s.phase, s.coop!.camp]).toEqual([1, 'night', 'open']);
    expect(partyWindow(s)).toBe('recap:1');
    // Nobody plans over it, and one player's CONTINUE isn't enough.
    expect(validateAs(s, plan('ash', 'L'), 0)).toBe('The night is over.');
    const one = play(s, read(1));
    expect([one.day, one.phase, one.coop!.ready]).toEqual([1, 'night', [1]]);
    const over = play(one, read(0));
    expect([over.day, over.phase]).toEqual([2, 'morning']);
    expect(over.party?.recap).toBeDefined();
    expect(over.coop!.camp).toBeUndefined();
    // A CONTINUE that comes late counts for nothing.
    expect(
      validateAs(over, { type: 'partyContinue', player: 1, window: 'recap:1' }, 1),
    ).not.toBeNull();
  });

  it('the recap’s level-ups roll and its points are spent before it ends', () => {
    const s = night();
    addRoll(s, 1);
    // Each player stops their own reel (97, section 7).
    expect(validateAs(s, { type: 'rollLevel', player: 0 }, 1)).toBe('That’s Ana’s reel.');
    const rolled = play(s, [1, { type: 'rollLevel', player: 1 }]);
    expect(rolled.log.some((e) => e.kind === 'levelRoll' && e.player === 1)).toBe(true);
    expect([rollsOf(rolled, 0), rollsOf(rolled, 1)]).toEqual([[1], []]);
    expect(rolled.coop!.camp).toBe('open');
  });

  it('a recap doesn’t wait for a player who’s gone', () => {
    const s = play(night(), read(0));
    expect(s.phase).toBe('night');
    expect(play(s, [0, { type: 'playFor', player: 1 }]).day).toBe(2);
  });

  it('an abandon needs everyone: AGREE does it, NOT YET closes the vote', () => {
    const abandon: Action = { type: 'abandon', hikerId: 'dot' };
    const s = play(game(), [1, abandon]);
    expect(hiker(s, 'dot').status).toBe('active');
    expect(s.coop!.vote).toMatchObject({ by: 1, yes: [1] });
    expect(validateAs(game(), abandon, 0)).toBe('That’s Bo’s hiker.');
    const yes = play(s, [0, { type: 'vote', player: 0, yes: true }]);
    expect(hiker(yes, 'dot').status).toBe('abandoned');
    expect(yes.coop!.vote).toBeUndefined();
    const no = play(s, [0, { type: 'vote', player: 0, yes: false }]);
    expect(hiker(no, 'dot').status).toBe('active');
    expect(no.coop!.vote).toBeUndefined();
  });

  it('the phase waits for an open vote', () => {
    const s = play(game(), end(0), [1, { type: 'abandon', hikerId: 'dot' }]);
    expect(validateAs(s, { type: 'endPhase' }, 1)).toBe('Something is still open.');
  });

  it('at the summit, everyone agrees to go on or to stop', () => {
    const s = game();
    s.summitChoice = true;
    const asked = play(s, [0, { type: 'endHike' }]);
    expect(asked.summit).toBeUndefined();
    expect(validateAs(asked, { type: 'keepGoing' }, 1)).toBe('There’s a vote to answer first.');
    expect(play(asked, [1, { type: 'endHike' }]).summit).toBe(true);
  });

  it('the Woods Monster’s gift: the most taps, a tie to the player whose hiker met him', () => {
    const s = game([0, 1, 2, 3], { challenges: true });
    s.challenge = {
      ...run(s, { type: 'debug', op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L' } })
        .challenge!,
      gifts: [{ kind: 'energy' }, { kind: 'morale' }, { kind: 'appetite' }],
      metBy: 'cedar',
    };
    const taps = (...picks: (number | undefined)[]) => {
      const t = structuredClone(s);
      t.coop!.gifts = Object.fromEntries(
        picks.flatMap((x, i) => (x === undefined ? [] : [[i, x]])),
      );
      return giftTaken(t);
    };
    expect(taps(0, 1, 1)).toBeUndefined();
    expect(taps(0, 1, 1, 2)).toBe(1);
    expect(taps(0, 0, 1, 1)).toBe(1);
    expect(taps(1, 0, 0, 1)).toBe(0);
    // Theirs isn't one of the tied: the first of those.
    expect(taps(0, 0, 1, 2)).toBe(0);
  });
});

describe('87 section 5.3: someone is gone', () => {
  it('the host plays their hikers, and nothing waits for them, until they’re back', () => {
    const s = play(game(), [1, plan('cedar', 'L')], [0, { type: 'playFor', player: 1 }]);
    expect(validateAs(s, plan('dot', 'M'), 0)).toBeNull();
    const moved = play(s, end(0));
    expect(hiker(moved, 'cedar').tileId).toBe('L');
    expect(moved.phase).toBe('afternoon');
    const back = play(moved, [0, { type: 'handBack', player: 1 }]);
    expect(back.coop!.owner).toEqual(s.coop!.lent ? game().coop!.owner : {});
    expect(back.coop!.lent).toBeUndefined();
    expect(back.coop!.out).toBeUndefined();
    expect(validateAs(back, plan('cedar', 'M'), 0)).toBe('That’s Bo’s hiker.');
  });

  it('a window they had open is the host’s to finish, and theirs again when they’re back', () => {
    const at = game();
    place(at, 'cedar', 'L');
    const open = play(at, [1, scavenge('cedar')], [0, { type: 'playFor', player: 1 }]);
    expect(viewFor(open, 0).scavenge!.hikerId).toBe('cedar');
    const flipped = play(open, [0, { type: 'scavengeFlip', cards: [0] }]);
    const back = play(flipped, [0, { type: 'handBack', player: 1 }]);
    expect(scavengeOf(back, 0)).toBeUndefined();
    expect(scavengeOf(back, 1)!.hikerId).toBe('cedar');
  });

  it('a hiker the host asked for comes along; leaving is for good', () => {
    const asked = play(
      game(),
      [0, plan('ash', 'L')],
      [0, { type: 'requestMove', hikerId: 'cedar', by: 'ash', path: ['L'] }],
    );
    const left = play(asked, [1, { type: 'leaveHike', player: 1 }]);
    expect(left.coop!.plans!.ash!.bring).toEqual(['cedar']);
    expect(left.coop!.left).toEqual([1]);
    expect(validateAs(left, { type: 'handBack', player: 1 }, 0)).toBe('They have their hikers.');
    expect(validateAs(left, plan('dot', 'M'), 1)).toBe('You’re not on this hike.');
    expect(validateAs(asked, { type: 'leaveHike', player: 0 }, 0)).toBe(
      'The host can’t leave the hike.',
    );
  });
});
