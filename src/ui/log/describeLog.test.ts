import { describe, expect, it } from 'vitest';
import { ENABLE_WONDERS } from '../../content/wonders';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { applyAction, createGame, type Action, type GameState } from '../../engine';
import { fixtureGame, fixtureHiker, place, run, toNight } from '../../engine/test/fixtures';
import { gainResources } from '../../engine/effects';
import { enterTile } from '../../engine/actions/common';
import { pushEvent } from '../../engine/log';
import type { TradeSide } from '../../engine/types';
import { stormMorning } from '../../engine/storm';
import { describeLog, signed } from './describeLog';
import { withRetiredCards } from '../../engine/test/retiredChallenges';

// The engine's mechanics are tested on the cards they were written for (retired Nov 26).
withRetiredCards();

const texts = (s: GameState) => describeLog(s, 50).map((l) => l.text);

describe('trail log sentences', () => {
  it('count stats down with a real minus sign', () => {
    expect(signed(-1, 'appetite')).toBe('−1 Appetite');
    expect(signed(2, 'energy')).toBe('+2 Energy');
  });

  it('say what a scavenge found, with its cost', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    const open = run(s, { type: 'scavenge', hikerId: 'ash' });
    if (!open.scavenge) throw new Error('no deal');
    open.scavenge.cards[0] = {
      type: 'x2',
      rarity: 'uncommon',
      node: 'forest',
      resources: ['wood', 'wood'],
      flipped: true,
    };
    const after = run(open, { type: 'scavengeTake', card: 0 });
    // An uncommon card is a lucky draw: XP too.
    expect(texts(after)).toEqual([
      'Ash scavenged Wood ×2 (−1 Energy).',
      `Ash gained ${BALANCE.xp.luckyDraw} XP (A lucky draw).`,
    ]);
  });

  it('describe tending, giving and returning', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    s.abundance = 3;
    s.hikers[0]!.inventory.resources = { wood: 2 };
    const after = run(
      s,
      { type: 'tend', hikerId: 'ash' },
      { type: 'give', fromId: 'ash', toId: 'birch', resource: 'wood' },
      { type: 'returnToNature', hikerId: 'ash', resource: 'wood' },
    );
    expect(texts(after)).toEqual([
      'Ash tended the land (Abundance 3 → 5, −1 Energy).',
      'Ash gave Wood to Birch.',
      'Ash returned Wood to nature (+1 Abundance).',
    ]);
  });

  it('describe a trade in one line, whichever way it goes', () => {
    const s = fixtureGame({ coop: { order: 'normal', owners: [0, 1, 0, 0] } });
    s.hikers[0]!.inventory.resources = { wood: 3 };
    s.hikers[1]!.inventory.bag = [{ uid: 'b', itemId: 'bandages' }];
    const swap = (gives: TradeSide, gets: TradeSide): Action => ({
      type: 'swap',
      hikerId: 'ash',
      withId: 'birch',
      gives,
      gets,
    });
    const none = { items: [], resources: {} };
    const after = run(
      s,
      swap({ items: [], resources: { wood: 2 } }, { items: ['b'], resources: {} }),
      swap({ items: ['b'], resources: { wood: 1 } }, none),
      swap(none, { items: ['b'], resources: {} }),
    );
    expect(texts(after)).toEqual([
      'Ash traded 2 Wood to Birch for Bandages.',
      'Ash gave Bandages and 1 Wood to Birch.',
      'Birch gave Bandages to Ash.',
    ]);
  });

  it('fold a move and its costs into one line', () => {
    const s = run(fixtureGame(), { type: 'move', hikerId: 'ash', toTileId: 'M' });
    expect(texts(s)).toEqual(['Ash moved to Trail tile (−1 Appetite, −1 Energy).']);
  });

  it('describe leading the group', () => {
    const s = run(fixtureGame(), {
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'L',
      bring: ['birch', 'cedar'],
    });
    expect(texts(s)).toEqual(['Ash led Birch and Cedar to Trail tile (−3 Appetite).']);
  });

  it('give each hiker one line for the night’s drains, then the new day', () => {
    let s = fixtureGame();
    for (const a of [
      { type: 'endPhase' },
      { type: 'endPhase' },
      { type: 'sleep', hikerId: 'ash' },
      { type: 'endPhase' },
    ] as Action[]) {
      s = applyAction(s, a);
    }
    const lines = texts(s);
    expect(lines).toContain('Ash slept.');
    // No Appetite is lost overnight (Nov 14 update): only Birch's no-sleep drain.
    expect(lines).toContain('Birch: −2 Energy (no sleep).');
    expect(lines.some((l) => l.includes('end of day'))).toBe(false);
    expect(lines.at(-1)).toBe('Day 2 · Morning');
  });

  it('explain injuries', () => {
    // Ash goes without sleep at Energy 1: −2 takes Energy to 0.
    const s0 = fixtureGame();
    place(s0, 'ash', 'L', { energy: 1 });
    const s = run(toNight(s0), { type: 'endPhase' });
    expect(texts(s)).toContain(
      'Ash took an injury (energy hit 0): 1 of 2. Stats below 6 rise to 6.',
    );
    // The hike's own limit (Medium's: 2), in both lines.
    pushEvent(s, { kind: 'healed', hikerId: 'ash', healed: 1, injuries: 0, cause: 'Bandages' });
    expect(texts(s)).toContain('Ash healed an injury (Bandages): 0 of 2 left.');
  });

  it('describe abilities with their effect', () => {
    const game = createGame({ seed: 1, hikers: STARTING_PARTY });
    const s = applyAction(game, {
      type: 'useAbility',
      hikerId: 'hiker-2',
      abilityId: 'stoic',
      choice: 'energy',
    });
    // The biome's Merchant popped up as the hike began (51, section 2.3).
    expect(texts(s).filter((t) => !t.endsWith('popped up on the trail!'))).toEqual([
      'Hiker 2 used Stoic (−2 Morale).',
    ]);
  });

  it('describe a challenge, folding in what was paid, then its penalties (Phase 5)', () => {
    const s = fixtureGame({ challenges: true });
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    let g = run(s, {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'steep-trail', tileId: 'L' },
    });
    // Birch fails; find a seed where the 60% chance makes Birch Strained.
    for (let seed = 1; seed < 50; seed++) {
      const tryIt = run(
        { ...g, rng: fixtureGame({ seed }).rng },
        {
          type: 'resolveChallenge',
          sections: [
            {
              hikerId: 'ash',
              pay: true,
              option: 0,
              gifts: [{ kind: 'stat', req: 0, from: 'ash', stat: 'energy', count: 2 }],
            },
            { hikerId: 'birch', pay: false, gifts: [] },
          ],
        },
      );
      if (tryIt.hikers.some((h) => h.conditions.length)) {
        g = tryIt;
        break;
      }
    }
    const days = g.log.find((e) => e.kind === 'condition');
    expect(texts(g).slice(-3)).toEqual([
      'Steep Trail: Ash paid 2 Energy · Birch failed.',
      `Ash gained ${BALANCE.challenges.passXpPerTier} XP (Steep Trail).`,
      `Birch is Strained for ${days?.kind === 'condition' ? days.remaining : '?'} day${days?.kind === 'condition' && days.remaining === 1 ? '' : 's'} (Steep Trail).`,
    ]);
  });

  it('describe a Risk roll and a hiker swept away (Phase 5)', () => {
    const s = fixtureGame({ challenges: true });
    place(s, 'ash', 'L');
    s.hikers.find((h) => h.id === 'ash')!.inventory.resources = { wood: 10, stone: 2 };
    const open = run(s, {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'dangerous-current', tileId: 'L' },
    });
    const g = run(open, {
      type: 'resolveChallenge',
      sections: [{ hikerId: 'ash', pay: true, gifts: [] }],
    });
    const lines = texts(g);
    expect(lines).toContain('Dangerous Current: Ash was over the line.');
    expect(lines.some((l) => /^Ash was swept to .+ \(Dangerous Current\)\.$/.test(l))).toBe(true);
  });

  it('describe what an opportunity gave', () => {
    const s = fixtureGame({ challenges: true });
    place(s, 'ash', 'L');
    s.hikers.find((h) => h.id === 'ash')!.inventory.resources = { wood: 2 };
    const g = run(
      s,
      { type: 'debug', op: { kind: 'openChallenge', cardId: 'hikers-exchange', tileId: 'L' } },
      {
        type: 'resolveChallenge',
        sections: [
          {
            pay: true,
            gifts: [{ kind: 'resource', req: 0, from: 'ash', resource: 'wood', count: 2 }],
          },
        ],
      },
    );
    const lines = texts(g);
    expect(lines).toContain('Hikers Exchange: the party spent Wood ×2.');
    // "Ash · Hikers Exchange: +1 Stone." (42-phase-12e.md, section 1).
    expect(lines.filter((l) => /^Ash · Hikers Exchange: \+\d .+\.$/.test(l))).toHaveLength(2);
  });

  it('describe a Trial starting and running out (Phase 5)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    const g = run(
      s,
      { type: 'debug', op: { kind: 'openChallenge', cardId: 'train-trial', tileId: 'L' } },
      { type: 'acceptTrial' },
      { type: 'endPhase' },
      { type: 'endPhase' },
    );
    const lines = texts(g);
    expect(lines).toContain(
      'Trial: Train!! Every hiker leaves this tile by the end of the next phase.',
    );
    expect(lines).toContain('Train!!: time’s up for Ash.');
  });

  it('describe button presses and early reveals', () => {
    const s = fixtureGame({ challenges: true });
    place(s, 'ash', 'L');
    const g = run(
      s,
      { type: 'debug', op: { kind: 'openChallenge', cardId: 'old-firewatch-tower', tileId: 'L' } },
      { type: 'pressButton', button: 'climb', hikerId: 'ash', choice: 'M' },
    );
    const lines = texts(g);
    expect(
      lines.some((l) => /^M?.+’s card is known now: .+ \(Old Firewatch Tower\)\.$/.test(l)),
    ).toBe(true);
    expect(lines.some((l) => /^Old Firewatch Tower: Ash revealed a tile/.test(l))).toBe(true);
  });

  it('say who took an opportunity, who soaked, and what didn’t fit in a full pack', () => {
    // 47, section 7: each hiker presses for themselves.
    const berries = run(fixtureGame({ challenges: true }), {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'mysterious-berries', tileId: 'T' },
    });
    const done = run(berries, { type: 'pressButton', button: 'take', hikerId: 'ash' });
    expect(texts(done)).toContain('Mysterious Berries: Ash took it.');
    const springs = run(fixtureGame({ challenges: true }), {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'hot-springs', tileId: 'T' },
    });
    expect(texts(run(springs, { type: 'soak', hikerId: 'ash' }))).toContain(
      'Ash soaked in the hot springs: +2 Energy, +3 Morale, Refreshed.',
    );

    // A gain with no room left says so.
    const full = fixtureGame();
    const ash = full.hikers.find((h) => h.id === 'ash')!;
    ash.inventory.resources = { wood: 10 };
    gainResources(full, ash, ['stone', 'clay'], 'Snake Slots');
    expect(texts(full)).toContain('Ash · Snake Slots: 1 Stone (no room), 1 Clay (no room).');
    ash.inventory.resources = { wood: 9 };
    gainResources(full, ash, ['stone', 'clay'], 'Snake Slots');
    expect(texts(full)).toContain('Ash · Snake Slots: +1 Stone, 1 Clay (no room).');
  });

  it.skipIf(!ENABLE_WONDERS)('describe finding and accomplishing a Wonder', () => {
    const s = fixtureGame();
    s.section.tiles.M!.nodes = [];
    s.section.tiles.M!.wonder = { id: 'swiss-alps', decoys: 2 };
    let g = run(s, { type: 'move', hikerId: 'ash', toTileId: 'M' });
    expect(texts(g)).toContain('Found a Wonder: Swiss Alps!');
    g.section.tiles.M!.wonder!.goals = [{ index: 3, x: 1 }];
    g = run(g, { type: 'accomplishWonder', tileId: 'M', picks: { ash: { reward: 2 } } });
    expect(texts(g)).toContain('Swiss Alps accomplished! Ash took Lots of XP.');
  });

  it('keep only the most recent lines', () => {
    let s = fixtureGame();
    for (let i = 0; i < 9; i++) s = applyAction(s, { type: 'endPhase' });
    expect(describeLog(s, 3)).toHaveLength(3);
  });
});

describe('night events in the log', () => {
  it('say what happened in their own words, not as separate losses', () => {
    for (let seed = 1; seed < 400; seed++) {
      const s = toNight(fixtureGame({ seed, nightEvents: true }));
      place(s, 'ash', 'L');
      s.caps = 0;
      for (const h of s.hikers) h.inventory.bag = [];
      s.hikers[0]!.inventory.resources = { wood: 2 };
      s.hikers[0]!.xp = 0;
      const after = run(
        s,
        { type: 'debug', op: { kind: 'forceNight', creatureId: 'raccoons', hit: 'ash' } },
        { type: 'debug', op: { kind: 'runNight' } },
      );
      const e = after.log.findLast((x) => x.kind === 'nightEvent');
      const hit = e?.kind === 'nightEvent' ? e.hits.find((h) => h.hikerId === 'ash') : undefined;
      if (hit?.outcomeId !== 'stealResources') continue;
      const lines = texts(after);
      expect(lines).toContain('Night event: The raccoons came to camp.');
      expect(lines).toContain(`${hit.text} (${hit.chip})`);
      expect(lines.some((l) => /^Ash lost/.test(l))).toBe(false);
      return;
    }
    throw new Error('No seed stole resources');
  });

  it('56: say the storm caught up to the Embers’ edge, then the Blaze’s', () => {
    const s = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    const reach = (row: number) => {
      const tile = Object.values(s.section.tiles).find(
        (t) => t.row === row && t.kind === 'normal',
      )!;
      s.hikers[0]!.tileId = tile.id;
      enterTile(s, tile.id);
    };
    s.storm = { row: 3 };
    reach(8);
    stormMorning(s);
    expect(texts(s)).toContain('The storm caught up to the Embers’ edge. It will wait a day.');
    s.storm = { row: 10 };
    reach(15);
    stormMorning(s);
    expect(texts(s)).toContain('The storm caught up to the Blaze’s edge. It will wait a day.');
  });

  it('says who kept watch', () => {
    const s = run(toNight(fixtureGame()), { type: 'keepWatch', hikerId: 'ash' });
    expect(texts(s).at(-1)).toBe('Ash kept watch.');
  });
});

describe('a plush’s traits off and on (56-game-text.md, Part D)', () => {
  it('went floppy, then perked back up', () => {
    let s = fixtureGame({
      hikers: [{ ...fixtureHiker('ash', ['stoic']), family: 'plush' }, fixtureHiker('birch')],
    });
    const set = (n: number): Action => ({
      type: 'debug',
      op: { kind: 'setStats', hikerId: 'ash', stats: { energy: n, appetite: n } },
    });
    s = run(s, set(BALANCE.plush.veryLow), set(BALANCE.plush.veryLow + 1));
    expect(texts(s)).toEqual(
      expect.arrayContaining([
        'Ash went floppy: their traits are off until their Stuffing is above 5.',
        'Ash perked back up: their traits are on again.',
      ]),
    );
  });
});

describe('59 §20: XP for a challenge that went unplayed', () => {
  it('one line for the party, in the game’s words', async () => {
    const s = fixtureGame();
    const ash = s.hikers.find((h) => h.id === 'ash')!;
    pushEvent(s, { kind: 'partyXp', how: 'burned', xp: 4, hikerId: 'ash' });
    pushEvent(s, { kind: 'partyXp', how: 'skipped', xp: 4 });
    pushEvent(s, { kind: 'partyXp', how: 'mastered', xp: 4 });
    expect(texts(s)).toEqual(
      expect.arrayContaining([
        `${ash.name} burned away the challenge: everyone gains 4 XP.`,
        'Skipped it: everyone gains 4 XP.',
        'Minigame Master: everyone gains 4 XP.',
      ]),
    );
  });
});

describe('87 section 4.3: a planned move that was called off', () => {
  it('says why, and that they can still act (unless they had already)', () => {
    const s = fixtureGame();
    const why = 'That tile isn’t connected to this one.';
    pushEvent(s, { kind: 'calledOff', hikerId: 'ash', why });
    expect(texts(s)).toContain(`Ash’s move was called off: ${why} They can still act.`);
    pushEvent(s, { kind: 'calledOff', hikerId: 'birch', why, acted: true });
    expect(texts(s)).toContain(`Birch’s move was called off: ${why}`);
  });
});
