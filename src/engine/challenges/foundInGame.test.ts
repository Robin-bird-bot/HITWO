/**
 * What hikers pick up in a challenge game and keep (48-hikers-games-and-gallery.md,
 * section 6.4): Abandoned Ranger Station's resources lying about.
 */
import { describe, expect, it } from 'vitest';
import { validateAction } from '../applyAction';
import { changesBetween } from '../changes';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState } from '../types';

/** Ash and Birch on L, with Abandoned Ranger Station open there. */
function opened(): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
    hiker(s, id).inventory.resources = { fish: 2 };
  }
  return run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId: 'abandoned-ranger-station', tileId: 'L', tier: 2 },
  });
}

describe('resources found in a challenge game', () => {
  it('go into the pack of each hiker who keeps them, and show as gains', () => {
    const s = opened();
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'], found: { ash: ['wood', 'wood', 'metal'] } },
      spent: [],
    });
    expect(hiker(after, 'ash').inventory.resources).toMatchObject({ fish: 2, wood: 2, metal: 1 });
    expect(hiker(after, 'birch').inventory.resources).toEqual({ fish: 2 });
    const ash = changesBetween(s, after, ['ash']).ash!;
    expect(ash.filter((c) => c.kind === 'resource' && c.gain).map((c) => c.key)).toEqual(
      expect.arrayContaining(['r:wood', 'r:metal']),
    );
  });

  it('only for hikers on the tile, only resources; none when skipped', () => {
    const s = opened();
    const bad = (found: Record<string, string[]>) =>
      validateAction(s, {
        type: 'resolveMinigameChallenge',
        outcome: { passed: ['ash'], found },
        spent: [],
      });
    expect(bad({ nobody: ['wood'] })).toBeTruthy();
    expect(bad({ ash: ['notAResource'] })).toBeTruthy();
    expect(bad({ ash: ['wood'] })).toBeFalsy();
    const skipped = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: [], skipped: true, found: { ash: ['wood'] } },
      spent: [],
    });
    expect(hiker(skipped, 'ash').inventory.resources.wood).toBeUndefined();
  });
});
