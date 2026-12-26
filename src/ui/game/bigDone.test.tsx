/** The big DONE (97-co-op-changes.md, section 3.1): when it comes, what it says, and its corner. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../engine';
import { viewFor } from '../../engine/online';
import { done, game, play, sit } from '../../engine/online/testing';
import { fixtureGame } from '../../engine/test/fixtures';
import { EndButton } from '../panels/TurnPanel';
import { bigDone } from './bigDone';
import { BigDoneFace } from './BigDoneButton';

const words = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

describe('online', () => {
  const at = (s: GameState, me: 0 | 1) => bigDone(viewFor(s, me));

  it('comes once every one of this player’s hikers has acted or planned', () => {
    const one = play(game(), [0, sit('ash')]);
    expect(at(game(), 0)).toBeNull();
    expect(at(one, 0)).toBeNull();
    const set = play(one, [0, sit('birch')]);
    expect(at(set, 0)).toEqual({ label: 'DONE', sub: 'Everyone is set' });
    // The other player's screen has nothing to do with it.
    expect(at(set, 1)).toBeNull();
  });

  it('goes back to its corner once pressed, and comes back if it’s taken back', () => {
    const set = play(game(), [0, sit('ash')], [0, sit('birch')]);
    const pressed = play(set, done(0));
    expect(at(pressed, 0)).toBeNull();
    expect(at(play(pressed, [0, { type: 'undone', player: 0 }]), 0)).not.toBeNull();
  });

  it('leaves its corner marked, so only one of them shows', () => {
    const html = (s: GameState) =>
      renderToStaticMarkup(<EndButton state={viewFor(s, 0)} onEndPhase={() => {}} />);
    expect(html(game())).not.toContain('data-ready');
    expect(html(play(game(), [0, sit('ash')], [0, sit('birch')]))).toContain('data-ready');
  });
});

describe('pass and play', () => {
  // ash, birch and cedar are Ana’s, dot is Bo’s.
  const turns = () => fixtureGame({ coop: { order: 'normal', owners: [0, 0, 0, 1] } });
  const acted = (s: GameState, p: number): GameState => ({
    ...s,
    hikers: s.hikers.map((h) => (s.coop!.owner[h.id] === p ? { ...h, acted: true } : h)),
  });

  it('is DONE · {next}’S TURN when the player whose turn it is has nothing left', () => {
    const s = turns();
    expect(bigDone(s)).toBeNull();
    expect(bigDone(acted(s, 0))).toEqual({
      label: 'DONE · BO’S TURN',
      sub: 'Everyone has acted',
    });
  });

  it('never on your own', () => {
    const s = acted(turns(), 0);
    delete s.coop;
    expect(bigDone(s)).toBeNull();
  });
});

describe('the button', () => {
  it('says DONE over its line, and draws a long label smaller', () => {
    const face = (label: string) =>
      renderToStaticMarkup(
        <BigDoneFace done={{ label, sub: 'Everyone is set' }} onPress={() => {}} />,
      );
    expect(words(face('DONE'))).toBe('|DONE|Everyone is set|');
    expect(face('DONE')).not.toContain('data-long');
    expect(face('DONE · MOM’S TURN')).toContain('data-long');
  });
});
