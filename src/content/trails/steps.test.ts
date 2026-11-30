/**
 * Every Skill Trails step (Phase 10.7, 09-hikers.md "The first 6 hikers" and
 * "Rules that need care"), with the stacking cases: two Move All cost cuts,
 * Copydog alone, Prepper with and without others, and Wyatt's levels
 * (Nov 26 evening). Chances are set to 1 or 0 where a test needs a sure result.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, CHALLENGES } from '../challenges';
import { validateAction } from '../../engine/applyAction';
import { abilitiesFor, freePrepareSlots, queryContext } from '../../engine/effects';
import { seedRng } from '../../engine/rng';
import { dealCard } from '../../engine/scavenge/deal';
import { scavengeCost, scavengeSetup } from '../../engine/scavenge/setup';
import { END, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import { withRetiredCards } from '../../engine/test/retiredChallenges';

// The engine's mechanics are tested on the cards they were written for (retired Nov 26).
withRetiredCards();

const B = BALANCE.trails;

/** Learns steps straight away (test setup: no points or night needed). */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

/** Runs `fn` with a balance number set, then puts it back. */
function withValue<T extends object, K extends keyof T>(
  obj: T,
  key: K,
  value: T[K],
  fn: () => void,
) {
  const before = obj[key];
  obj[key] = value;
  try {
    fn();
  } finally {
    obj[key] = before;
  }
}

const moveAll = (hikerId: string, toTileId: string, ...bring: string[]): Action => ({
  type: 'moveAll',
  hikerId,
  toTileId,
  bring,
});
const move = (hikerId: string, toTileId: string): Action => ({ type: 'move', hikerId, toTileId });
const toggle = (hikerId: string, traitId: string): Action => ({
  type: 'toggleTrait',
  hikerId,
  traitId,
});
const use = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice === undefined ? {} : { choice }),
});
const stat = (s: GameState, id: string, which: 'energy' | 'appetite' | 'morale') =>
  hiker(s, id).stats[which];

/** Scavenge, flip and take the first card (forced to `type`). */
function scavengeTake(s: GameState, id: string, type: GameState['debugDeal'] = ['resource']) {
  s.debugDeal = type;
  const open = run(s, { type: 'scavenge', hikerId: id });
  return run(open, { type: 'scavengeFlip', cards: [0] }, { type: 'scavengeTake', card: 0 });
}

// ── Finn ───────────────────────────────────────────────────────────────────

describe('Finn: Follower Trail', () => {
  it('Whatcha Up To?: being brought along costs Finn no Appetite (the leader’s part or his own)', () => {
    let s = toNight(trailGame([['finn', 'finn-follower'], 'ellie']));
    s = run(s, moveAll('ellie', 'L', 'finn'));
    // Ellie: her own crossing and the night; nothing for Finn.
    expect(stat(s, 'ellie', 'appetite')).toBe(10 - 2);
    expect(stat(s, 'finn', 'appetite')).toBe(10);
    expect(hiker(s, 'finn').acted).toBe(true);
  });

  it('Whatcha Up To? II: …and doesn’t use his action', () => {
    let s = learn(trailGame([['finn', 'finn-follower'], 'ellie']), 'finn', 'finn-follower-t2');
    s = run(s, moveAll('ellie', 'L', 'finn'));
    expect(hiker(s, 'finn').acted).toBe(false);
    expect(stat(s, 'finn', 'appetite')).toBe(10);
  });

  it('Never Alone: onto a tile with a hiker, no action and no Appetite; an empty tile as usual', () => {
    let s = learn(
      trailGame([['finn', 'finn-follower'], 'ellie']),
      'finn',
      'finn-follower-t2',
      'finn-follower-t3',
    );
    s = run(s, move('ellie', 'L'), move('finn', 'L'));
    expect(stat(s, 'finn', 'appetite')).toBe(10);
    expect(hiker(s, 'finn').acted).toBe(false);
    s = run(s, move('finn', 'M'));
    expect(stat(s, 'finn', 'appetite')).toBeLessThan(10);
    expect(hiker(s, 'finn').acted).toBe(true);
  });
});

describe('Finn: Scavenger Path (Copydog)', () => {
  const onL = (s: GameState) => {
    for (const h of s.hikers) place(s, h.id, 'L');
    return s;
  };

  it('Copydog: 1 more of what he keeps for each hiker who scavenged his tile earlier this phase', () => {
    let s = onL(trailGame([['finn', 'finn-scavenger'], 'ellie']));
    s = scavengeTake(s, 'ellie');
    s = scavengeTake(s, 'finn');
    const got = s.log.filter((e) => e.kind === 'scavenge' && e.hikerId === 'finn').at(-1);
    expect(got).toMatchObject({ bonus: 1 });
    // Next phase, nobody has scavenged it yet.
    s = run(s, END);
    expect(scavengeSetup(s, hiker(s, 'finn')).bonusOffers).toEqual([]);
  });

  it('Copydog II: first to scavenge his tile, he sees 2 more cards', () => {
    const s = onL(trailGame([['finn', 'finn-scavenger'], 'ellie']));
    const base = scavengeSetup(s, hiker(s, 'finn')).count;
    learn(s, 'finn', 'finn-scavenger-t2');
    expect(scavengeSetup(s, hiker(s, 'finn')).count).toBe(base + B.copydog.cards);
    const after = scavengeTake(s, 'ellie');
    expect(scavengeSetup(after, hiker(after, 'finn')).count).toBe(base);
  });

  it('Copydog III alone: both first and last, so no Appetite and 2 more cards', () => {
    const s = onL(trailGame([['finn', 'finn-scavenger']]));
    const base = scavengeSetup(s, hiker(s, 'finn')).count;
    learn(s, 'finn', 'finn-scavenger-t2', 'finn-scavenger-t3');
    expect(scavengeCost(s, hiker(s, 'finn'))).toBe(0);
    expect(scavengeSetup(s, hiker(s, 'finn')).count).toBe(base + B.copydog.cards);
  });

  it('Copydog III with others: first is free, last sees 2 more cards', () => {
    let s = onL(trailGame([['finn', 'finn-scavenger'], 'ellie']));
    const base = scavengeSetup(s, hiker(s, 'finn')).count;
    learn(s, 'finn', 'finn-scavenger-t2', 'finn-scavenger-t3');
    // First, but Ellie can still act: not last.
    expect(scavengeCost(s, hiker(s, 'finn'))).toBe(0);
    expect(scavengeSetup(s, hiker(s, 'finn')).count).toBe(base);
    // Ellie scavenged: he's last, not first.
    s = scavengeTake(s, 'ellie');
    expect(scavengeCost(s, hiker(s, 'finn'))).toBe(BALANCE.scavenge.energy);
    expect(scavengeSetup(s, hiker(s, 'finn')).count).toBe(base + B.copydog.cards);
  });
});

// ── Ellie ──────────────────────────────────────────────────────────────────

describe('Mom: Support Loop', () => {
  it('Dog Mom: a Dog scavenging on her tile gives her a resource from one of its nodes', () => {
    let s = trailGame(['mom', 'finn']);
    place(s, 'mom', 'L');
    place(s, 'finn', 'L');
    s = scavengeTake(s, 'finn');
    const forest = ['wood', 'moss', 'mushroom', 'grass'];
    const mine = Object.keys(hiker(s, 'mom').inventory.resources);
    expect(mine).toHaveLength(1);
    expect(forest).toContain(mine[0]);
  });

  it('Agility Class: for 1 Energy, a Dog on her tile who acted gets another action', () => {
    let s = learn(trailGame(['mom', 'finn']), 'mom', 'mom-support-t2');
    expect(
      abilitiesFor(s, hiker(s, 'mom')).find((a) => a.ability.id === 'agilityClass')?.choices,
    ).toEqual([]);
    hiker(s, 'finn').acted = true;
    s = run(s, use('mom', 'agilityClass', 'finn'));
    expect(hiker(s, 'finn').acted).toBe(false);
    expect(stat(s, 'mom', 'energy')).toBe(10 - B.agilityClass.energy);
    expect(hiker(s, 'mom').acted).toBe(false);
  });

  it('Agility Class II: no Energy', () => {
    let s = learn(trailGame(['mom', 'finn']), 'mom', 'mom-support-t2', 'mom-support-t3');
    hiker(s, 'finn').acted = true;
    s = run(s, use('mom', 'agilityClass', 'finn'));
    expect(stat(s, 'mom', 'energy')).toBe(10);
    expect(hiker(s, 'finn').acted).toBe(false);
  });
});

describe('Mom: Merchant Path (MBA)', () => {
  const capsTile = {
    nodes: [{ type: 'caps' as const, revealed: true }],
    abundance: 20,
    luck: 0,
    count: 1,
  };

  it('MBA: Caps are more likely', () => {
    const s = trailGame([['mom', 'mom-merchant']]);
    expect(scavengeSetup(s, hiker(s, 'mom')).typeWeight?.caps).toBe(B.mba.capsWeight);
  });

  it('MBA II: Caps cards give 2 more', () => {
    const s = learn(trailGame([['mom', 'mom-merchant']]), 'mom', 'mom-merchant-t2');
    expect(scavengeSetup(s, hiker(s, 'mom')).capsBonus).toBe(B.mba.capsBonus);
    const card = dealCard(seedRng(4), { ...capsTile, capsBonus: B.mba.capsBonus });
    expect(card.caps).toBeGreaterThanOrEqual(BALANCE.scavenge.caps.min + B.mba.capsBonus);
  });

  it('MBA III: Caps cards are kept at once, and she still picks another card', () => {
    let s = learn(
      trailGame([['mom', 'mom-merchant']]),
      'mom',
      'mom-merchant-t2',
      'mom-merchant-t3',
    );
    place(s, 'mom', 'L');
    s.debugDeal = ['caps'];
    s = run(s, { type: 'scavenge', hikerId: 'mom' });
    expect(s.caps).toBeGreaterThan(0);
    expect(s.scavenge?.cards[0]).toMatchObject({ taken: true, flipped: true });
    expect(s.scavenge?.cards.some((c) => !c.taken)).toBe(true);
    expect(hiker(s, 'mom').acted).toBe(false);
  });
});

describe('Mom: Trekker Trail (Experienced Traveler)', () => {
  it('Experienced Traveler: moving alone may cost no Appetite', () => {
    withValue(B.experiencedTraveler.alone, 1, 1, () => {
      const s = run(trailGame([['mom', 'mom-trekker']]), move('mom', 'L'));
      expect(stat(s, 'mom', 'appetite')).toBe(10);
    });
    withValue(B.experiencedTraveler.alone, 1, 0, () => {
      const s = run(trailGame([['mom', 'mom-trekker']]), move('mom', 'L'));
      expect(stat(s, 'mom', 'appetite')).toBe(9);
    });
  });

  it('Experienced Traveler II: brought along, a chance it costs no Appetite', () => {
    withValue(B.experiencedTraveler.brought, 2, 1, () => {
      const s = run(
        learn(trailGame([['mom', 'mom-trekker'], 'ellie']), 'mom', 'mom-trekker-t2'),
        moveAll('ellie', 'L', 'mom'),
      );
      expect(stat(s, 'ellie', 'appetite')).toBe(9);
      expect(stat(s, 'mom', 'appetite')).toBe(10);
    });
  });

  it('Experienced Traveler III: brought along never costs Appetite, +1 Morale each move', () => {
    let s = learn(
      trailGame([['mom', 'mom-trekker'], 'ellie']),
      'mom',
      'mom-trekker-t2',
      'mom-trekker-t3',
    );
    s = toNight(s);
    place(s, 'mom', 'T', { morale: 5 });
    s = run(s, moveAll('ellie', 'L', 'mom'));
    expect(stat(s, 'mom', 'appetite')).toBe(10);
    expect(stat(s, 'ellie', 'appetite')).toBe(10 - 2);
    expect(stat(s, 'mom', 'morale')).toBe(6);
  });
});

// ── Gdog ───────────────────────────────────────────────────────────────────

describe('Wyatt: Daredevil Loop (26-fixes-and-wyatt-trees.md, section 5.2)', () => {
  /** Minigame challenges and cost cards that fit the fixture's forest tiles at Tier I. */
  const fits = (minigame: boolean) =>
    CHALLENGES.filter(
      (c) => !!c.minigame === minigame && c.tier === 1 && c.nodes === 'any' && !c.gates?.length,
    );
  const game = (...steps: string[]) => {
    const s = learn(
      trailGame([['wyatt', 'wyatt-daredevil']], { challenges: true }),
      'wyatt',
      ...steps,
    );
    s.section.tiles.L!.revealedCard = {
      cardId: fits(true)[0]!.id,
      tier: 1,
      scale: 1,
      shownTier: 1,
    };
    return s;
  };
  const rc = (s: GameState) =>
    abilitiesFor(s, hiker(s, 'wyatt')).find((a) => a.ability.id === 'ruleChanger');
  const level = (s: GameState, stepId: string, to: number) => {
    hiker(s, 'wyatt').trails!.levels = { ...hiker(s, 'wyatt').trails!.levels, [stepId]: to };
    return s;
  };

  it('Rule Changer: switches a revealed minigame challenge next to him for a random one of its tier; once a section', () => {
    let s = game();
    expect(rc(s)?.choices?.map((c) => c.id)).toEqual(['L']);
    // Not a cost card, and not a tile two steps away.
    s.section.tiles.M!.revealedCard = { cardId: fits(false)[0]!.id, tier: 1, scale: 1 };
    expect(rc(s)?.choices?.map((c) => c.id)).toEqual(['L']);
    place(s, 'wyatt', 'R');
    expect(rc(s)?.choices?.map((c) => c.id)).not.toContain('L');
    place(s, 'wyatt', 'T');
    expect(rc(s)?.ability.optionsFor?.(queryContext(s, hiker(s, 'wyatt')), 'L')).toEqual([]);
    s = run(s, use('wyatt', 'ruleChanger', 'L'));
    const card = s.section.tiles.L?.revealedCard;
    expect(card?.cardId).not.toBe(fits(true)[0]!.id);
    expect(CHALLENGES.find((c) => c.id === card?.cardId)?.minigame).toBeDefined();
    expect(card?.tier).toBe(1);
    expect(card?.hidden).toBeUndefined();
    expect(() => run(s, use('wyatt', 'ruleChanger', 'L'))).toThrow();
  });

  it.each([
    [2, B.ruleChanger.picks[1]!],
    [3, B.ruleChanger.picks[2]!],
  ])('Rule Changer at level %i: pick 1 of %i', (lv, picks) => {
    const s = level(game(), 'wyatt-daredevil-t1', lv);
    const ctx = queryContext(s, hiker(s, 'wyatt'));
    const options = rc(s)!.ability.optionsFor!(ctx, 'L');
    expect(options).toHaveLength(picks);
    // The same options for the panel, the check and the switch.
    expect(rc(s)!.ability.optionsFor!(ctx, 'L')).toEqual(options);
    expect(validateAction(s, use('wyatt', 'ruleChanger', 'L'))).toMatch(/Pick/);
    const outside = CHALLENGES.find(
      (c) => !!c.minigame && !options.some((o) => o.id === c.id) && c.id !== fits(true)[0]!.id,
    )!;
    expect(validateAction(s, use('wyatt', 'ruleChanger', `L|${outside.id}`))).toMatch(/Pick/);
    const pick = options.at(-1)!.id;
    const after = run(s, use('wyatt', 'ruleChanger', `L|${pick}`));
    expect(after.section.tiles.L?.revealedCard?.cardId).toBe(pick);
  });

  it('Rule Changer II: as Rule Changer, and the first Prepare slot is free (two at level 2)', () => {
    const s = game('wyatt-daredevil-t2');
    expect(rc(s)?.ability.label).toBe('Rule Changer II');
    expect(freePrepareSlots(s, [hiker(s, 'wyatt')])).toEqual({
      count: B.ruleChanger.freeSlots[0],
      who: 'Wyatt',
    });
    level(s, 'wyatt-daredevil-t2', 2);
    expect(freePrepareSlots(s, [hiker(s, 'wyatt')])?.count).toBe(B.ruleChanger.freeSlots[1]);
    // Rule Changer's own level still sets the picks.
    level(s, 'wyatt-daredevil-t1', 3);
    const ctx = queryContext(s, hiker(s, 'wyatt'));
    expect(rc(s)!.ability.optionsFor!(ctx, 'L')).toHaveLength(B.ruleChanger.picks[2]!);
    expect(freePrepareSlots(game(), [hiker(game(), 'wyatt')])).toBeUndefined();
  });

  describe('Minigame Master', () => {
    const MM = B.minigameMaster;
    const master = (...extra: string[]) => {
      const s = game('wyatt-daredevil-t2', 'wyatt-daredevil-t3', ...extra);
      hiker(s, 'wyatt').stats.energy = 10;
      return s;
    };
    const land = (s: GameState) =>
      run(s, {
        type: 'debug',
        op: { kind: 'openChallenge', cardId: fits(true)[0]!.id, tileId: hiker(s, 'wyatt').tileId },
      });

    it('starts off: a minigame challenge opens as usual', () => {
      const s = land(master());
      expect(s.challenge?.cardId).toBe(fits(true)[0]!.id);
    });

    it('on: the next minigame challenge passes for everyone without playing, for Energy, then turns off', () => {
      let s = run(master(), toggle('wyatt', 'wyatt-daredevil-t3'));
      const xp = hiker(s, 'wyatt').xp ?? 0;
      s = land(s);
      expect(s.challenge).toBeUndefined();
      expect(hiker(s, 'wyatt').stats.energy).toBe(10 - MM.energy[0]!);
      expect((hiker(s, 'wyatt').xp ?? 0) - xp).toBe(BALANCE.challenges.passXpPerTier);
      // Off now: the next one opens.
      expect(land(s).challenge).toBeDefined();
    });

    it('not enough Energy: it waits, still on', () => {
      let s = run(master(), toggle('wyatt', 'wyatt-daredevil-t3'));
      hiker(s, 'wyatt').stats.energy = MM.energy[0]! - 1;
      s = land(s);
      expect(s.challenge).toBeDefined();
      expect(hiker(s, 'wyatt').stats.energy).toBe(MM.energy[0]! - 1);
      expect(hiker(s, 'wyatt').trails?.off ?? []).not.toContain('wyatt-daredevil-t3');
    });

    it('once a section; level 3 costs less and works twice', () => {
      let s = run(master(), toggle('wyatt', 'wyatt-daredevil-t3'));
      s = land(s);
      s = run(s, toggle('wyatt', 'wyatt-daredevil-t3'));
      expect(land(s).challenge).toBeDefined();

      let t = level(master(), 'wyatt-daredevil-t3', 3);
      for (let k = 0; k < MM.uses[2]!; k++) {
        t = run(t, toggle('wyatt', 'wyatt-daredevil-t3'));
        t = land(t);
        expect(t.challenge).toBeUndefined();
      }
      expect(hiker(t, 'wyatt').stats.energy).toBe(10 - MM.energy[2]! * MM.uses[2]!);
      t = run(t, toggle('wyatt', 'wyatt-daredevil-t3'));
      expect(land(t).challenge).toBeDefined();
    });
  });
});

describe('Wyatt: Scout Trail, Game Sight (26-fixes-and-wyatt-trees.md, section 5.3)', () => {
  const GS = B.gameSight;
  const minigame = CHALLENGES.find((c) => !!c.minigame && c.nodes === 'any' && c.tier === 1)!;
  const cost = CHALLENGES.find((c) => !c.minigame && c.nodes === 'any' && c.tier === 1)!;
  const game = (...steps: string[]) => {
    const s = learn(trailGame([['wyatt', 'wyatt-scout']], { challenges: true }), 'wyatt', ...steps);
    for (const id of ['L', 'M', 'C'] as const) delete s.section.tiles[id]!.revealedCard;
    return s;
  };
  const hide = (s: GameState, tileId: string, cardId: string) => {
    s.section.tiles[tileId]!.revealedCard = { cardId, tier: 1, scale: 1, hidden: true };
  };
  const shown = (s: GameState, tileId: string) => {
    const card = s.section.tiles[tileId]?.revealedCard;
    return !!card && !card.hidden;
  };
  /** Ends the phase so the next one starts (Game Sight looks then). */
  const nextPhase = (s: GameState) => run(s, END);

  it('at the start of each phase, a minigame challenge next to him may be revealed ([25%] at level 1)', () => {
    let seen = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = game();
      s.rng = seedRng(seed);
      hide(s, 'L', minigame.id);
      if (shown(nextPhase(s), 'L')) seen++;
    }
    expect(seen / 200).toBeGreaterThan(GS.chance[0]! - 0.1);
    expect(seen / 200).toBeLessThan(GS.chance[0]! + 0.1);
  });

  it('level 4 reveals every one next to him; cost cards wait for Game Sight III', () => {
    const s = game();
    hiker(s, 'wyatt').trails!.levels = { 'wyatt-scout-t1': 4 };
    hide(s, 'L', minigame.id);
    hide(s, 'M', cost.id);
    const after = nextPhase(s);
    expect(shown(after, 'L')).toBe(true);
    expect(shown(after, 'M')).toBe(false);
  });

  it('Game Sight II reaches 2 tiles away', () => {
    // From L, R is two steps away (through M or the trailhead).
    const far = (...steps: string[]) => {
      const s = game(...steps);
      hiker(s, 'wyatt').trails!.levels = { 'wyatt-scout-t1': 4 };
      s.section.tiles.R!.special = null;
      place(s, 'wyatt', 'L');
      hide(s, 'R', minigame.id);
      return shown(nextPhase(s), 'R');
    };
    expect(far()).toBe(false);
    expect(far('wyatt-scout-t2')).toBe(true);
  });

  it('Game Sight III shows cost cards; at level 2, opportunities too', () => {
    const s = game('wyatt-scout-t2', 'wyatt-scout-t3');
    hiker(s, 'wyatt').trails!.levels = { 'wyatt-scout-t1': 4 };
    hide(s, 'M', cost.id);
    s.section.tiles.L!.opportunity = true;
    let after = nextPhase(s);
    expect(shown(after, 'M')).toBe(true);
    expect(after.section.tiles.L?.revealedCard).toBeUndefined();
    hiker(s, 'wyatt').trails!.levels = { 'wyatt-scout-t1': 4, 'wyatt-scout-t3': 2 };
    after = nextPhase(s);
    const card = after.section.tiles.L?.revealedCard;
    expect(card && !card.hidden).toBe(true);
    expect(CARDS[card!.cardId]?.kind).toBe('opportunity');
  });
});

describe('Levels within a step (26-fixes-and-wyatt-trees.md, section 5.1)', () => {
  const night = (stepId?: string) => {
    const s = toNight(trailGame([['wyatt', 'wyatt-scout']]));
    if (stepId) learnStep(s, hiker(s, 'wyatt'), stepId);
    s.party = { xp: 0, level: 0, points: 3 };
    return s;
  };
  const learnIt = (stepId: string): Action => ({ type: 'learnStep', hikerId: 'wyatt', stepId });

  it('a learned step is pressed again for its next level: [1] point, no party level', () => {
    let s = night();
    s = run(s, learnIt('wyatt-scout-t1'));
    expect(hiker(s, 'wyatt').trails?.levels?.['wyatt-scout-t1']).toBe(2);
    expect(s.party?.points).toBe(3 - B.cost.level);
    expect(s.log.at(-1)).toMatchObject({ kind: 'learned', stepId: 'wyatt-scout-t1', level: 2 });
  });

  it('a level needs the one before it, and stops at the last', () => {
    let s = night();
    s.party = { xp: 0, level: 0, points: 10 };
    for (let lv = 2; lv <= 4; lv++) s = run(s, learnIt('wyatt-scout-t1'));
    expect(hiker(s, 'wyatt').trails?.levels?.['wyatt-scout-t1']).toBe(4);
    expect(validateAction(s, learnIt('wyatt-scout-t1'))).toMatch(/last level/);
  });

  it('needs the points, and only at night or a station', () => {
    const s = night();
    s.party = { xp: 0, level: 0, points: 0 };
    expect(validateAction(s, learnIt('wyatt-scout-t1'))).toMatch(/point/);
    const day = trailGame([['wyatt', 'wyatt-scout']]);
    day.party = { xp: 0, level: 0, points: 5 };
    expect(validateAction(day, learnIt('wyatt-scout-t1'))).toMatch(/night/);
  });

  it('a step without levels is just learned', () => {
    const s = night();
    expect(validateAction(s, learnIt('wyatt-scout-t1'))).toBeNull();
    // Whatcha Up To? II has no levels.
    const finn = toNight(trailGame([['finn', 'finn-follower']]));
    finn.party = { xp: 0, level: 5, points: 5 };
    learn(finn, 'finn', 'finn-follower-t2');
    expect(
      validateAction(finn, { type: 'learnStep', hikerId: 'finn', stepId: 'finn-follower-t2' }),
    ).toMatch(/Already learned/);
  });
});
