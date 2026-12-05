/** The one-button window's buttons (47-opportunities-and-new-challenges.md, section 7). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { OpportunityWindow } from './OpportunityWindow';
import { opportunityButtons } from './opportunityButtons';

function opened(cardId: string): GameState {
  const s = fixtureGame({ seed: 6, challenges: true });
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L' } });
}
const labels = (s: GameState, view: Parameters<typeof opportunityButtons>[1] = { kind: 'open' }) =>
  opportunityButtons(s, view).map((b) => [b.hiker.id, b.label, b.state]);

describe('47 section 7.1: a button per hiker', () => {
  it('Nap Time: TAKE A NAP for each, USED once pressed', () => {
    const s = opened('nap-time');
    expect(labels(s)).toEqual([
      ['ash', 'TAKE A NAP', 'ready'],
      ['birch', 'TAKE A NAP', 'ready'],
    ]);
    const after = run(s, { type: 'pressButton', button: 'take', hikerId: 'ash' });
    expect(labels(after)[0]).toEqual(['ash', 'USED', 'used']);
  });

  it('Predator’s Den counts its presses down', () => {
    const s = run(opened('predators-den'), { type: 'pressButton', button: 'den', hikerId: 'ash' });
    const ash = opportunityButtons(s, { kind: 'open' })[0]!;
    expect([ash.label, ash.left]).toEqual(['+APPETITE', 2]);
  });

  it('Secret Tunnel: GOING once pressed', () => {
    const s = run(opened('secret-tunnel'), { type: 'pressButton', button: 'go', hikerId: 'birch' });
    expect(labels(s)[1]).toEqual(['birch', 'GOING', 'going']);
  });

  it('Airlift lists every hiker, on any tile', () => {
    expect(opportunityButtons(opened('airlift'), { kind: 'open' }).map((b) => b.hiker.id)).toEqual([
      'ash',
      'birch',
      'cedar',
      'dot',
    ]);
  });

  it('Hot Springs: SOAK, then ALREADY ACTED; from the tile too; GONE at none', () => {
    let s = opened('hot-springs');
    s = run(s, { type: 'soak', hikerId: 'ash' });
    expect(labels(s)).toEqual([
      ['ash', 'ALREADY ACTED', 'acted'],
      ['birch', 'SOAK', 'ready'],
    ]);
    s = run(s, { type: 'closeOpportunity' });
    expect(labels(s, { kind: 'springs', tileId: 'L' })).toEqual([
      ['ash', 'ALREADY ACTED', 'acted'],
      ['birch', 'SOAK', 'ready'],
    ]);
    s.section.tiles.L!.revealedCard!.soaks = 0;
    expect(labels(s, { kind: 'springs', tileId: 'L' })[1]).toEqual(['birch', 'GONE', 'gone']);
  });

  it('the window: its text, the tier, a button each, and DONE', () => {
    const s = opened('mysterious-berries');
    const html = renderToStaticMarkup(
      createElement(OpportunityWindow, {
        state: s,
        view: { kind: 'open' },
        onAct: () => undefined,
        onDone: () => undefined,
      }),
    );
    expect(html).toContain('OPPORTUNITY · TIER I');
    expect(html).toContain('Mysterious Berries');
    expect(html.match(/EAT THE BERRIES/g)).toHaveLength(2);
    expect(html).toContain('DONE');
    expect(html).toContain('data-reveal-target');
    expect(hiker(s, 'ash').name).toBe('Ash');
  });
});
