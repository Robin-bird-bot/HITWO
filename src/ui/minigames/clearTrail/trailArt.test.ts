/** Clear the Trail's picture (98-new-games.md, section 5): it's all on the screen, and where the dashes go. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { parseTrail } from '../../../minigames/clearTrail/trail';
import { TIERS } from '../../../minigames/types';
import { cornerOf, crossingOf, pieceNow, T } from './trailArt';

const CT = BALANCE.minigames.clearTrail;

describe('where the trail is', () => {
  it.each(TIERS)('Tier %i’s ground is between the bar along the top and the foot', (tier) => {
    const { w, h } = { w: CT.tiers[tier].w + 2, h: CT.tiers[tier].h + 2 };
    const at = cornerOf({ w, h });
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.x + w * T).toBeLessThanOrEqual(320);
    // The wall round it can go under either.
    expect(at.y + T).toBeGreaterThanOrEqual(22);
    expect(at.y + (h - 1) * T).toBeLessThanOrEqual(224);
  });
});

describe('a log’s crossing', () => {
  const of = (rows: string[]) => parseTrail({ rows, exit: 0, moves: 0, answer: '' }, true);
  it('is the next creek along its row, till it’s a bridge', () => {
    const { trail, pieces } = of(['.....~~..~~.', '.==..~~..~~.', '....@~~..~~.']);
    const [log] = pieces;
    expect(crossingOf({ trail, pieces }, log!)).toEqual({ x: 6, y: 2 });
    // The first is bridged there already.
    const bridge = { ...log!, x: 6, done: true };
    expect(crossingOf({ trail, pieces: [bridge, log!] }, log!)).toEqual({ x: 10, y: 2 });
    expect(crossingOf({ trail, pieces: [bridge] }, bridge)).toBeNull();
  });
  it('is behind it when there’s none ahead', () => {
    const { trail, pieces } = of(['@..~~....', '...~~.==.']);
    expect(crossingOf({ trail, pieces }, pieces[0]!)).toEqual({ x: 4, y: 2 });
  });
});

it('a piece slides from where it was as long as a step takes', () => {
  const p = { kind: 'boulder', x: 4, y: 2, fx: 3, fy: 2, at: 10, done: false } as const;
  expect(pieceNow(p, 10)).toEqual({ x: 3, y: 2 });
  expect(pieceNow(p, 10 + 0.5 / CT.perSec).x).toBeCloseTo(3.5);
  expect(pieceNow(p, 12)).toEqual({ x: 4, y: 2 });
});
