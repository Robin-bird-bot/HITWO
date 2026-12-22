/**
 * The stamps, drawn (74-stamps-daily-and-pass-and-play.md, sections 3.8–3.10;
 * words in 74-game-text.md): the tile and tier-row words, New stamps! (the
 * best new tier of each stamp, three shown, then AND n MORE; the player's
 * name in pass and play), and the pass's STAMPS row.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { TrailPassCard } from '../who/TrailPassCard';
import { NewStampsWindow } from './NewStampsWindow';
import { freshCards, freshTitle, tierKicker, tierRows } from './stampWords';

const S = BALANCE.stamps;
const NOW = '2026-12-20T15:00:00.000Z';
const noop = () => undefined;

function pass(stamps: Partial<TrailPass['stamps']> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, stamps: { ...made.pass.stamps, ...stamps } };
}

describe('the tier rows (section 3.8)', () => {
  it('earned, waiting caps, waiting on a lower tier, and what’s left', () => {
    const p = pass({
      tier: { mixedBag: 2 },
      met: { ...pass({}).stamps.met, mixedBag: [true, true, false, false, true] },
      uncollected: ['mixedBag:2'],
    });
    const ends = tierRows(p, 'mixedBag').map((r) => r.end.kind);
    expect(ends).toEqual(['earned', 'collect', 'reward', 'reward', 'waits']);
    expect(tierKicker(3)).toBe('SILVER · TIER III');
  });
});

describe('New stamps! (section 3.10)', () => {
  const fresh = pass({
    tier: { challenger: 2, crafter: 1, overcome: 1, builder: 1 },
    uncollected: ['challenger:1', 'challenger:2', 'crafter:1', 'overcome:1', 'builder:1'],
    fresh: [
      { id: 'challenger', tier: 1 },
      { id: 'challenger', tier: 2 },
      { id: 'crafter', tier: 1 },
      { id: 'overcome', tier: 1 },
      { id: 'builder', tier: 1 },
    ],
    counts: { opportunist: 3 },
    closer: [{ id: 'opportunist', from: 0, to: 3 }],
  });

  it('each stamp once at its best new tier, three, then AND n MORE', () => {
    const { shown, more } = freshCards(fresh);
    expect(shown.map((c) => [c.id, c.tier])).toEqual([
      ['challenger', 2],
      ['overcome', 1],
      ['crafter', 1],
    ]);
    expect(more).toBe(1);
    // Its caps: tiers I and II waiting.
    expect(shown[0]!.gold).toBe(S.rewards[0]!.gold + S.rewards[1]!.gold);
    expect(freshTitle(fresh)).toBe('New stamps!');
    expect(freshTitle(pass({ fresh: [{ id: 'crafter', tier: 1 }] }))).toBe('New stamp!');
  });

  it('draws the summit kicker, the stamps, the caps, and ALSO GOT CLOSER', () => {
    const html = renderToStaticMarkup(
      createElement(NewStampsWindow, { pass: fresh, summit: true, onSee: noop, onContinue: noop }),
    );
    expect(html).toContain('SUMMIT REACHED · STAMPS');
    expect(html.split('data-fresh=').length - 1).toBe(3);
    expect(html).toContain('AND 1 MORE');
    expect(html).toContain('waiting in the Gallery');
    expect(html).toContain('ALSO GOT CLOSER');
    expect(html).toContain('TO I · 3 / ');
    expect(html).toContain('See stamps');
    expect(html).toContain('Continue ▸');
  });

  it('says HIKE OVER without the summit, and the player’s name in pass and play', () => {
    const over = renderToStaticMarkup(
      createElement(NewStampsWindow, { pass: fresh, summit: false, onSee: noop, onContinue: noop }),
    );
    expect(over).toContain('HIKE OVER · STAMPS');
    const coop = renderToStaticMarkup(
      createElement(NewStampsWindow, {
        pass: fresh,
        summit: true,
        player: { name: 'Mom', color: '#7a5aa6' },
        onSee: noop,
        onContinue: noop,
      }),
    );
    expect(coop).toContain('MOM’S STAMPS');
    expect(coop).toContain('--pc:#7a5aa6');
  });
});

describe('the pass’s STAMPS row (section 3.9)', () => {
  const card = (p: TrailPass) =>
    renderToStaticMarkup(
      createElement(TrailPassCard, { pass: p, now: new Date(NOW), inkDate: '12.20.26' }),
    );

  it('NONE YET on a new pass; up to 6 stamps after', () => {
    expect(card(pass())).toMatch(/STAMPS<div[^>]*><span[^>]*>NONE YET/);
    const html = card(
      pass({
        tier: {
          challenger: 1,
          crafter: 2,
          overcome: 1,
          builder: 1,
          tailor: 1,
          toolmaker: 1,
          campCook: 1,
        },
      }),
    );
    expect(html).not.toContain('NONE YET');
    expect(html.split('data-stamp=').length - 1).toBe(S.onPass);
    expect(html).not.toContain('PATCHES');
  });
});
