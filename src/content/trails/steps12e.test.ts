/** Phase 12e, section 15 (42-phase-12e.md): Trespasser, Alpha Dog II, Prepper II and Red Pack II. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { moveAllCost, moveCost } from '../../engine/costs';
import { fireRevealChallenge } from '../../engine/effects';
import { makeItem } from '../../engine/items/make';
import { offTrailTargets } from '../../engine/offTrail';
import { seedRng } from '../../engine/rng';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameState } from '../../engine/types';
import { CHALLENGES } from '../challenges';

const B = BALANCE.trails;
const L = BALANCE.lines;

function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

/** A plain cost-card challenge (no minigame), placed face down on a tile. */
const plain = CHALLENGES.find((c) => !c.minigame && c.tier === 1 && !c.gates?.length && !c.who)!;
function placeCard(s: GameState, tileId: string): void {
  delete s.noChallenges;
  s.section.tiles[tileId]!.revealedCard = { cardId: plain.id, tier: 1, scale: 1, hidden: true };
}

describe('Trespasser (Sherman)', () => {
  it('crosses to a tile beside his with no line, alone, for 3 more Appetite', () => {
    // In the fixture, L and R sit 2 columns apart in the same row with no line between.
    const s = trailGame([['grandpaSherman', 'sherman-trekker'], 'finn']);
    place(s, 'grandpaSherman', 'L', { appetite: 10 });
    expect(offTrailTargets(s, hiker(s, 'grandpaSherman'), 'move')).toEqual(['R']);
    expect(moveCost(s, 'grandpaSherman', 'R')?.appetite).toBe(
      L.baseAppetite.normal + B.trespasser.appetite[0]!,
    );
    const after = run(s, { type: 'move', hikerId: 'grandpaSherman', toTileId: 'R' });
    expect(hiker(after, 'grandpaSherman').tileId).toBe('R');
    expect(hiker(after, 'grandpaSherman').stats.appetite).toBe(
      10 - L.baseAppetite.normal - B.trespasser.appetite[0]!,
    );
    // Nobody else can, and his Move All can't until Trespasser III.
    place(s, 'finn', 'L');
    expect(validateAction(s, { type: 'move', hikerId: 'finn', toTileId: 'R' })).toMatch(
      /connected/,
    );
    expect(
      validateAction(s, {
        type: 'moveAll',
        hikerId: 'grandpaSherman',
        toTileId: 'R',
        bring: ['finn'],
      }),
    ).toMatch(/connected/);
  });

  it('Trespasser III: his Move All crosses too, and each hiker brought pays their own +3', () => {
    const s = trailGame([['grandpaSherman', 'sherman-trekker'], 'finn', 'ellie']);
    learn(s, 'grandpaSherman', 'sherman-trekker-t2', 'sherman-trekker-t3');
    for (const id of ['grandpaSherman', 'finn', 'ellie']) place(s, id, 'L', { appetite: 10 });
    const costs = moveAllCost(s, 'grandpaSherman', 'R', ['finn', 'ellie'])!;
    const extra = B.trespasser.appetite[0]!;
    expect(costs.find((c) => c.hikerId === 'finn')?.cost.appetite).toBe(extra);
    expect(costs.find((c) => c.hikerId === 'ellie')?.cost.appetite).toBe(extra);
    const after = run(s, {
      type: 'moveAll',
      hikerId: 'grandpaSherman',
      toTileId: 'R',
      bring: ['finn', 'ellie'],
    });
    for (const id of ['grandpaSherman', 'finn', 'ellie']) expect(hiker(after, id).tileId).toBe('R');
    expect(hiker(after, 'finn').stats.appetite).toBe(10 - extra);
  });

  it('Trespasser II: moving alone, he can slip past the challenge where he lands; it waits there', () => {
    let slipped = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = trailGame([['grandpaSherman', 'sherman-trekker']], { seed });
      learn(s, 'grandpaSherman', 'sherman-trekker-t2');
      s.rng = seedRng(seed);
      place(s, 'grandpaSherman', 'L', { appetite: 10 });
      placeCard(s, 'R');
      s = run(s, { type: 'move', hikerId: 'grandpaSherman', toTileId: 'R' });
      if (s.challenge) continue;
      slipped += 1;
      expect(s.section.tiles.R!.revealedCard?.cardId).toBe(plain.id);
      expect(s.section.tiles.R!.revealedCard?.hidden).toBeUndefined();
    }
    expect(slipped).toBeGreaterThan(0);
    expect(slipped).toBeLessThan(60);
  });
});

describe('Alpha Dog II (Cody)', () => {
  it('a hiker who skips stays on the tile but sits the challenge out', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40 && !seen; seed++) {
      let s = trailGame([['cody', 'cody-leader'], 'finn', 'ellie', 'pearl'], { seed });
      learn(s, 'cody', 'cody-leader-t2', 'cody-leader-t2', 'cody-leader-t2');
      s.rng = seedRng(seed);
      placeCard(s, 'L');
      s = run(s, {
        type: 'moveAll',
        hikerId: 'cody',
        toTileId: 'L',
        bring: ['finn', 'ellie', 'pearl'],
      });
      const open = s.challenge!;
      expect(open).toBeTruthy();
      expect(open.hikerIds).toContain('cody');
      for (const out of open.sitOut ?? []) {
        seen += 1;
        expect(out.source).toBe('Alpha Dog');
        expect(open.hikerIds).not.toContain(out.hikerId);
        expect(hiker(s, out.hikerId).tileId).toBe('L');
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('switched off, nobody sits out', () => {
    let s = trailGame([['cody', 'cody-leader'], 'finn', 'ellie', 'pearl']);
    learn(s, 'cody', 'cody-leader-t2', 'cody-leader-t2', 'cody-leader-t2');
    s = run(s, { type: 'toggleTrait', hikerId: 'cody', traitId: 'cody-leader-t2' });
    placeCard(s, 'L');
    s = run(s, {
      type: 'moveAll',
      hikerId: 'cody',
      toTileId: 'L',
      bring: ['finn', 'ellie', 'pearl'],
    });
    expect(s.challenge?.sitOut).toBeUndefined();
    expect(s.challenge?.hikerIds).toHaveLength(4);
  });
});

describe('Prepper II (Wink)', () => {
  it('a challenge Wink reveals with a Telescope can drop a tier, and never twice', () => {
    const s = trailGame([['grandpaWink', 'wink-packer']]);
    // Level 2: always drops.
    learn(s, 'grandpaWink', 'wink-packer-t2', 'wink-packer-t3', 'wink-packer-t3');
    delete s.noChallenges;
    const tile = s.section.tiles.C!;
    tile.kind = 'normal';
    tile.tierBonus = 2;
    placeCard(s, 'C');
    s.section.tiles.C!.revealedCard!.tier = 3;
    const scope = makeItem(s, 'telescope', { quality: 3 });
    hiker(s, 'grandpaWink').inventory.bag.push(scope);
    const after = run(s, {
      type: 'useItem',
      hikerId: 'grandpaWink',
      itemUid: scope.uid,
      targetId: 'grandpaWink',
      choice: 'C',
    });
    const t = after.section.tiles.C!;
    expect(t.lowerRolled).toBe(true);
    expect(t.tierBonus).toBe(1);
    // Revealed again (any way): no second roll.
    fireRevealChallenge(after, hiker(after, 'grandpaWink'), 'C');
    expect(after.section.tiles.C!.tierBonus).toBe(1);
  });
});

describe('Red Pack II (Scarlet)', () => {
  it('Cody brings 3, Scarlet picked last: her action isn’t used', () => {
    let s = trailGame(['cody', ['scarlet', 'scarlet-follower'], 'finn', 'ellie']);
    learn(s, 'scarlet', 'scarlet-follower-t2');
    for (const id of ['cody', 'scarlet', 'finn', 'ellie']) place(s, id, 'T', { appetite: 10 });
    s = run(s, {
      type: 'moveAll',
      hikerId: 'cody',
      toTileId: 'L',
      bring: ['finn', 'ellie', 'scarlet'],
    });
    expect(hiker(s, 'scarlet').acted).toBe(false);
    expect(hiker(s, 'finn').acted).toBe(true);
  });
});
