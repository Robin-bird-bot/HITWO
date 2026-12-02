/** Fatigued and Hungry (42-phase-12e.md, section 13). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { validateAction } from './applyAction';
import { END, fixtureGame, fixtureHiker, hiker, place, run } from './test/fixtures';
import type { Action, GameState } from './types';

const TE = BALANCE.thresholdEffects;
const T = BALANCE.thresholds;

/** Ash on tile L (one Forest node) in the morning. */
function onForest(energy = 10, appetite = 10): GameState {
  const s = fixtureGame({ seed: 5 });
  place(s, 'ash', 'L', { energy, appetite });
  return s;
}

const craftTool = (s: GameState): GameState => {
  hiker(s, 'ash').inventory.resources = { wood: 2, stone: 2, moss: 1 };
  return run(s, { type: 'craft', hikerId: 'ash', itemType: 'tool' } as Action);
};

describe('Fatigued', () => {
  it('its scavenge shows every card, with exactly 2 greyed that can’t be flipped or taken', () => {
    const s = run(onForest(T.fatigued), { type: 'scavenge', hikerId: 'ash' });
    const cards = s.scavenge!.cards;
    const tired = cards.flatMap((c, i) => (c.tired ? [i] : []));
    expect(tired).toHaveLength(TE.fatigued.scavengeGreyed);
    const i = tired[0]!;
    expect(validateAction(s, { type: 'scavengeFlip', cards: [i] })).toMatch(/Fatigued/);
    expect(validateAction(s, { type: 'scavengeTake', card: i })).toMatch(/Fatigued/);
    // Flip all leaves them face down.
    const all = run(s, { type: 'scavengeFlip', cards: cards.map((_, k) => k) });
    expect(all.scavenge!.cards.filter((c) => c.flipped)).toHaveLength(
      cards.length - TE.fatigued.scavengeGreyed,
    );
  });

  it('a rested hiker’s scavenge greys nothing', () => {
    const s = run(onForest(), { type: 'scavenge', hikerId: 'ash' });
    expect(s.scavenge!.cards.some((c) => c.tired)).toBe(false);
  });

  it('its craft greys 6 of the 9 cards, and the rest are 1 Quality lower', () => {
    const rested = craftTool(onForest(10));
    const tired = craftTool(onForest(T.fatigued));
    const open = tired.crafting!;
    expect(open.tired).toHaveLength(TE.fatigued.craftGreyed);
    expect(rested.crafting!.tired).toBeUndefined();
    for (let i = 0; i < open.options.length; i++) {
      const before = rested.crafting!.options[i]!;
      const after = open.options[i]!;
      expect(after.itemId).toBe(before.itemId);
      if (before.quality) expect(after.quality).toBe(Math.max(1, before.quality - 1));
    }
    const grey = open.tired![0]!;
    expect(validateAction(tired, { type: 'craftFlip', index: grey })).toMatch(/Fatigued/);
    expect(validateAction(tired, { type: 'craftTake', index: grey })).toMatch(/Fatigued/);
  });

  it('its Tend raises Abundance by 1', () => {
    const rested = onForest();
    rested.abundance = 10;
    const tired = onForest(T.fatigued);
    tired.abundance = 10;
    expect(run(rested, { type: 'tend', hikerId: 'ash' }).abundance).toBe(
      10 + BALANCE.abundance.tend,
    );
    expect(run(tired, { type: 'tend', hikerId: 'ash' }).abundance).toBe(
      10 + TE.fatigued.tendAbundance,
    );
  });
});

describe('Hungry', () => {
  it('can scavenge, with 1 less Luck, but can’t move the group', () => {
    const fed = run(onForest(), { type: 'scavenge', hikerId: 'ash' });
    const s = onForest(10, T.hungry);
    expect(validateAction(s, { type: 'scavenge', hikerId: 'ash' })).toBeNull();
    const hungry = run(s, { type: 'scavenge', hikerId: 'ash' });
    expect(hungry.scavenge!.luck).toBe(fed.scavenge!.luck - TE.hungry.luck);
    place(s, 'birch', 'L');
    expect(
      validateAction(s, { type: 'moveAll', hikerId: 'ash', toTileId: 'M', bring: ['birch'] }),
    ).toMatch(/Hungry/);
  });
});

describe('Sleep All (42-phase-12e.md, section 6)', () => {
  it('puts the hikers who haven’t acted to sleep, skips one who can’t, and leaves one who kept watch', () => {
    let s = fixtureGame({
      hikers: ['ash', 'birch', 'cedar', 'dot', 'elm'].map((id) => fixtureHiker(id)),
    });
    while (s.phase !== 'night') s = run(s, END);
    // Elm kept watch already; Dot is passed out and can't sleep.
    s = run(s, { type: 'keepWatch', hikerId: 'elm' });
    hiker(s, 'dot').status = 'passedOut';
    for (const id of ['ash', 'birch', 'cedar']) place(s, id, 'T', { energy: 5 });
    const after = run(s, { type: 'sleepAll' });
    for (const id of ['ash', 'birch', 'cedar']) {
      expect(hiker(after, id).acted).toBe(true);
      expect(hiker(after, id).slept).toBe(true);
    }
    expect(hiker(after, 'dot').slept).toBeFalsy();
    expect(hiker(after, 'elm').slept).toBeFalsy();
    expect(after.log.filter((e) => e.kind === 'sleep')).toHaveLength(3);
  });

  it('only at night', () => {
    expect(validateAction(fixtureGame(), { type: 'sleepAll' })).toMatch(/night/);
  });
});
