/** The online hike's pieces on the game screen (87-online-co-op.md, section 6), as they're drawn. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../engine';
import { viewFor } from '../../../engine/online';
import { done, game, play, sit } from '../../../engine/online/testing';
import { OnlineHikeContext, type OnlineHikeView } from './context';
import { DoneButtons } from './DoneButtons';
import { ReadyStrip, type ReadyChip } from './ReadyStrip';
import { TrailPlayers } from './TrailPlayers';

const view = (more: Partial<OnlineHikeView> = {}): OnlineHikeView => ({
  away: [],
  onEnd() {},
  secs: null,
  ...more,
});
const words = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const draw = (node: React.ReactElement, online = view()) =>
  renderToStaticMarkup(
    <OnlineHikeContext.Provider value={online}>{node}</OnlineHikeContext.Provider>,
  );

describe('the players bar', () => {
  const bar = (s: GameState, me: 0 | 1, online = view()) =>
    draw(<TrailPlayers state={viewFor(s, me)} />, online);

  it('names each player with what they’re doing, and marks END', () => {
    const s = play(game(), done(0));
    expect(words(bar(s, 0))).toBe('|ANA|DONE|BO|PLANNING|');
    const ended = play(game(), [0, { type: 'endPhase' }]);
    expect(words(bar(ended, 1))).toBe('|ANA|DONE|END|BO|PLANNING|');
    expect(words(bar(s, 0, view({ away: [1] })))).toContain('BO|AWAY');
  });

  it('only the host’s are buttons, and only for a player it waits for', () => {
    const s = game();
    expect(bar(s, 1)).not.toContain('<button');
    const host = view({ onChip() {} });
    expect(bar(s, 0, host).match(/<button/g)).toHaveLength(1);
    expect(bar(play(s, done(1)), 0, host)).not.toContain('<button');
  });

  it('shows the turn timer, red for its last seconds', () => {
    expect(bar(game(), 0)).not.toContain(' S<');
    expect(bar(game(), 0, view({ secs: 42 }))).toContain('42 S');
    expect(bar(game(), 0, view({ secs: 42 }))).not.toContain('data-low');
    expect(bar(game(), 0, view({ secs: 9 }))).toContain('data-low');
  });
});

describe('DONE and END', () => {
  const buttons = (s: GameState, me: 0 | 1) =>
    draw(<DoneButtons state={viewFor(s, me)} onDone={() => {}} />);

  it('says who hasn’t acted, then who it waits for', () => {
    expect(words(buttons(game(), 0))).toBe('|END MORNING|DONE|2 hikers haven’t acted|');
    const one = play(game(), [0, sit('ash')]);
    expect(words(buttons(one, 0))).toContain('Birch hasn’t acted');
    const set = play(one, [0, sit('birch')]);
    expect(words(buttons(set, 0))).toContain('Everyone is set');
    expect(words(buttons(play(set, done(0)), 0))).toBe('|END MORNING|DONE · WAITING FOR BO|');
  });
});

describe('the CONTINUE strip', () => {
  const chip = (name: string, ready: boolean, me: boolean): ReadyChip => ({
    name,
    colorId: 'orange',
    ready,
    me,
  });

  it('says who it waits for once this player has pressed', () => {
    const [ana, bo] = [chip('Ana', true, true), chip('Bo', false, false)];
    expect(words(draw(<ReadyStrip chips={[ana, bo]} />))).toContain('Waiting for Bo.');
    expect(words(draw(<ReadyStrip chips={[{ ...ana, ready: false }, bo]} />))).not.toContain(
      'Waiting',
    );
  });

  it('says who’s practicing first, in place of waiting for them (94, section 2.5)', () => {
    const off = (name: string) => ({ ...chip(name, false, false), practicing: true });
    const ana = chip('Ana', true, true);
    const one = words(draw(<ReadyStrip chips={[ana, off('Bo')]} />));
    expect(one).toContain('BO IS PRACTICING');
    expect(one).not.toContain('Waiting');
    const two = words(draw(<ReadyStrip chips={[ana, off('Bo'), off('Cy')]} />));
    expect(two).toContain('BO IS PRACTICING');
    expect(two).toContain('CY IS PRACTICING');
    // Not to the one who is.
    expect(
      words(draw(<ReadyStrip chips={[{ ...off('Ana'), me: true }, chip('Bo', true, false)]} />)),
    ).not.toContain('PRACTICING');
  });

  it('has WATCH beside each one who’s practicing (97, section 4.1)', () => {
    const off = (name: string) => ({ ...chip(name, false, false), practicing: true });
    const ana = chip('Ana', true, true);
    const html = draw(<ReadyStrip chips={[ana, { ...off('Bo'), onWatch: () => {} }]} />);
    expect(words(html)).toContain('BO IS PRACTICING|WATCH|');
    expect(html).toContain('aria-label="WATCH Bo"');
    // Nobody practicing, or the Gallery (nothing to watch): no button.
    expect(words(draw(<ReadyStrip chips={[ana, off('Bo')]} />))).not.toContain('WATCH');
    expect(words(draw(<ReadyStrip chips={[ana, chip('Bo', false, false)]} />))).not.toContain(
      'WATCH',
    );
  });

  it('sits clear of the map tools on the trail, and of the packs at a station', () => {
    const chips = [chip('Ana', true, true), chip('Bo', false, false)];
    expect(draw(<ReadyStrip chips={chips} />)).toContain('data-raised');
    expect(draw(<ReadyStrip chips={chips} inGame />)).not.toContain('data-raised');
    const station = draw(<ReadyStrip chips={chips} station />);
    expect(station).toContain('data-station');
    expect(station).not.toContain('data-raised');
  });
});
