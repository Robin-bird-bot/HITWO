/**
 * The rebuilt opportunities (47-opportunities-and-new-challenges.md,
 * sections 5–7 and 12): which are on, everyone plays, each hiker keeps
 * their own winnings, one use each, the one-button ones, and Hot Springs.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { OPPORTUNITIES } from '../../content/challenges';
import { validateAction } from '../applyAction';
import { changesBetween } from '../changes';
import { seedRng } from '../rng';
import { END, fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { notPlayableYet } from './pick';
import { revealTile, rollSoaks } from './reveal';

/** Ash and Birch on a tile (L by default), with an opportunity open there. */
function opened(cardId: string, tileId = 'L', seed = 6): GameState {
  const s = fixtureGame({ seed, challenges: true });
  place(s, 'ash', tileId, { energy: 5, appetite: 5, morale: 5 });
  place(s, 'birch', tileId, { energy: 5, appetite: 5, morale: 5 });
  const open = run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId } });
  expect(open.challenge?.cardId).toBe(cardId);
  return open;
}

const press = (hikerId: string, button = 'take'): Action => ({
  type: 'pressButton',
  button,
  hikerId,
});
const CLOSE: Action = { type: 'closeOpportunity' };

describe('47 section 5.1: which are on', () => {
  it('only the minigame ones, the six one-button ones and Hot Springs can be drawn', () => {
    const on = OPPORTUNITIES.filter((o) => !notPlayableYet(o)).map((o) => o.id);
    expect(on.sort()).toEqual(
      [
        'roccos-shell-game',
        'resource-memory',
        'snake-slots',
        'pinecone-plinko',
        'bountiful-ranger-station',
        'secret-tunnel',
        'airlift',
        'nap-time',
        'mysterious-berries',
        'predators-den',
        'mysterious-pill',
        'hot-springs',
        // December 5 (48-hikers-games-and-gallery.md, sections 6.12 and 6.13); Citro Tub
        // plays Gone Fishin's game since Dec 21 (77, section 6).
        'citro-tub',
        'firefly-catch',
        // The four new opportunity games (48, section 9).
        'cairn-stacker',
        'raccoon-cards',
        'cocoa-counter',
        'campfire-sing-along',
        // Hiker Dice (49-tutorial-gallery-and-rewards.md, section 5).
        'hiker-dice',
      ].sort(),
    );
    const games = OPPORTUNITIES.filter((o) => o.minigame).map((o) => o.minigame!.game);
    expect(games.sort()).toEqual(
      [
        'abandonedStation',
        'goneFishin',
        'pineconePlinko',
        'resourceMemory',
        'roccoShellGame',
        'snakeSlots',
        'fireflyCatch',
        'cairnStacker',
        'raccoonCards',
        'cocoaCounter',
        'campfireSingAlong',
        'hikerDice',
      ].sort(),
    );
  });
});

describe('47 section 5.2 and 5.4: everyone plays and keeps their own winnings', () => {
  it('wins go to the right hiker: resources, stats, caps to the purse, conditions', () => {
    const s = opened('snake-slots');
    hiker(s, 'ash').inventory.resources = { fish: 2 };
    hiker(s, 'birch').inventory.resources = {};
    const caps = s.caps;
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: {
        ash: { resources: ['wood', 'wood', 'stone'], energy: 2, caps: 3, paid: ['fish'] },
        birch: { morale: 2, conditions: [{ id: 'energized', length: 1, unit: 'days' }] },
      },
    });
    const ash = hiker(after, 'ash');
    expect(ash.inventory.resources).toMatchObject({ fish: 1, wood: 2, stone: 1 });
    expect(ash.stats.energy).toBe(7);
    expect(after.caps).toBe(caps + 3);
    const birch = hiker(after, 'birch');
    expect(birch.inventory.resources).toEqual({});
    expect(birch.stats.morale).toBe(7);
    expect(birch.conditions.some((c) => c.id === 'energized')).toBe(true);
    expect(after.challenge).toBeUndefined();
    // No pass or fail: no challenge line, no XP, no counts.
    expect(after.log.some((e) => e.kind === 'challenge')).toBe(false);
    expect(ash.xp).toBe(hiker(s, 'ash').xp);
    expect(after.log.filter((e) => e.kind === 'gained').map((e) => e.hikerId)).toContain('ash');
    // The end screen's chips (5.5): what each won, the stake as a loss, and the caps.
    const changes = changesBetween(s, after, ['ash', 'birch']);
    expect(changes.ash).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'r:wood', count: 2, gain: true }),
        expect.objectContaining({ key: 'r:fish', count: -1, gain: false }),
        expect.objectContaining({ kind: 'caps', count: 3, gain: true }),
        expect.objectContaining({ key: 's:energy', count: 2, gain: true }),
      ]),
    );
    expect(changes.birch?.map((c) => c.key)).toEqual(
      expect.arrayContaining(['c:energized', 's:morale']),
    );
  });

  it('only hikers on the tile win, and a stake they don’t have is refused', () => {
    const s = opened('snake-slots');
    hiker(s, 'ash').inventory.resources = {};
    expect(
      validateAction(s, { type: 'resolveMinigameOpportunity', wins: { cedar: { energy: 1 } } }),
    ).toBe('Only hikers on this tile can win here.');
    expect(
      validateAction(s, { type: 'resolveMinigameOpportunity', wins: { ash: { paid: ['wood'] } } }),
    ).toMatch(/doesn’t have 1 Wood/);
  });

  it('winnings past a full pack are lost, and the log says so', () => {
    const s = opened('resource-memory');
    const ash = hiker(s, 'ash');
    ash.inventory.resources = { wood: 9 };
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { resources: ['stone', 'stone', 'stone'] } },
    });
    const gained = after.log.find((e) => e.kind === 'gained' && e.hikerId === 'ash');
    expect(gained).toMatchObject({ resources: ['stone'], noRoom: 2 });
  });
});

describe('47 section 5.2: one use each', () => {
  it('the card stays face up for the others; a later hiker gets it, one who used it passes through', () => {
    const s = opened('citro-tub');
    const done = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 2 }, birch: {} },
    });
    const placed = done.section.tiles.L!.revealedCard;
    expect(placed).toMatchObject({ cardId: 'citro-tub' });
    expect(placed?.usedBy?.sort()).toEqual(['ash', 'birch']);

    // Ash lands again: nothing opens.
    const again = structuredClone(done);
    revealTile(again, 'L', ['ash']);
    expect(again.challenge).toBeUndefined();

    // Cedar lands: it opens for Cedar alone, face up.
    place(done, 'cedar', 'L');
    revealTile(done, 'L', ['cedar']);
    expect(done.challenge).toMatchObject({
      cardId: 'citro-tub',
      hikerIds: ['cedar'],
      faceUp: true,
    });
    const third = run(done, { type: 'resolveMinigameOpportunity', wins: { cedar: {} } });
    expect(third.section.tiles.L!.revealedCard?.usedBy?.sort()).toEqual(['ash', 'birch', 'cedar']);

    // Dot uses it too: everyone has, so it's gone.
    place(third, 'dot', 'L');
    revealTile(third, 'L', ['dot']);
    const last = run(third, { type: 'resolveMinigameOpportunity', wins: { dot: {} } });
    expect(last.section.tiles.L!.revealedCard).toBeUndefined();
  });
});

describe('47 section 7: the one-button opportunities', () => {
  it('Nap Time: each hiker presses for themselves, once; the others keep their use', () => {
    const s = opened('nap-time');
    const one = run(s, press('ash'));
    expect(hiker(one, 'ash').stats.energy).toBe(7);
    expect(hiker(one, 'ash').conditions.some((c) => c.id === 'napping')).toBe(true);
    expect(validateAction(one, press('ash'))).toMatch(/No presses left|already used/);
    const done = run(one, CLOSE);
    expect(done.section.tiles.L!.revealedCard?.usedBy).toEqual(['ash']);
    expect(hiker(done, 'birch').stats.energy).toBe(5);
  });

  it('Predator’s Den: 1–4 Appetite each press, up to 3 presses a hiker', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 25; seed++) {
      let s = opened('predators-den', 'L', seed);
      for (let i = 0; i < BALANCE.opportunities.predatorsDen.presses; i++) {
        hiker(s, 'ash').stats.appetite = 0;
        s = run(s, press('ash', 'den'));
        const got = hiker(s, 'ash').stats.appetite;
        expect(got).toBeGreaterThanOrEqual(1);
        expect(got).toBeLessThanOrEqual(4);
        seen.add(got);
      }
      expect(validateAction(s, press('ash', 'den'))).toBe('No presses left.');
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  it('Airlift reaches hikers on any tile', () => {
    const s = opened('airlift');
    place(s, 'cedar', 'M');
    const after = run(s, press('cedar'));
    expect(hiker(after, 'cedar').tileId).toBe(after.section.trailheadId);
  });

  it('Secret Tunnel: those who press go through together when it closes', () => {
    const s = opened('secret-tunnel', 'T');
    const pressed = run(s, press('ash', 'go'));
    expect(hiker(pressed, 'ash').tileId).toBe('T');
    const done = run(pressed, CLOSE);
    const to = hiker(done, 'ash').tileId;
    expect(['L', 'M', 'R']).toContain(to);
    expect(hiker(done, 'birch').tileId).toBe('T');
  });
});

describe('47 section 7.8: Hot Springs', () => {
  it('3–8 soaks, 4 the most likely and 8 rare', () => {
    const rng = seedRng(42);
    const counts = new Map<number, number>();
    for (let i = 0; i < 2000; i++) {
      const n = rollSoaks(rng);
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([3, 4, 5, 6, 7, 8]);
    const most = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
    expect(most).toBe(4);
    expect(counts.get(8)!).toBeLessThan(counts.get(4)! / 4);
  });

  it('a soak takes the hiker’s action, gives 2 Energy, 3 Morale and Refreshed, and uses one up', () => {
    const s = opened('hot-springs');
    const soaks = s.challenge!.soaks!;
    expect(soaks).toBeGreaterThanOrEqual(3);
    expect(s.challenge!.rolls.x.soaks).toBe(soaks);
    const after = run(s, { type: 'soak', hikerId: 'ash' });
    const ash = hiker(after, 'ash');
    expect(ash.stats.energy).toBe(7);
    expect(ash.stats.morale).toBe(8);
    expect(ash.conditions.some((c) => c.id === 'refreshed')).toBe(true);
    expect(ash.acted).toBe(true);
    expect(after.challenge!.soaks).toBe(soaks - 1);
    expect(validateAction(after, { type: 'soak', hikerId: 'ash' })).toMatch(/already acted/);
    // Closed, it stays on the tile with its soaks, and doesn't open again on a landing.
    const closed = run(after, CLOSE);
    expect(closed.section.tiles.L!.revealedCard).toMatchObject({
      cardId: 'hot-springs',
      soaks: soaks - 1,
    });
    revealTile(closed, 'L', ['birch']);
    expect(closed.challenge).toBeUndefined();
  });

  it('a later phase can soak again (from the tile), and the spring is gone at none', () => {
    let s = opened('hot-springs');
    s.challenge!.soaks = 2;
    s = run(s, { type: 'soak', hikerId: 'ash' }, CLOSE);
    expect(s.section.tiles.L!.revealedCard?.soaks).toBe(1);
    s = run(s, END);
    s = run(s, { type: 'soak', hikerId: 'ash' });
    expect(s.section.tiles.L!.revealedCard).toBeUndefined();
    expect(validateAction(s, { type: 'soak', hikerId: 'birch' })).toBe(
      'There’s no hot spring here.',
    );
  });

  it('only in the Alpine, the Glacier Fields and the Lava Lands', () => {
    const springs = OPPORTUNITIES.find((o) => o.id === 'hot-springs')!;
    expect(springs.biomes).toEqual(['alpine', 'glacierFields', 'lavaLands']);
  });
});
