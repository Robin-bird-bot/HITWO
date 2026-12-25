/**
 * Summit Reached and Hike Abandoned (43-phase-12f.md, tests 12 and 13). The
 * screen's clock runs in the browser; here are its timeline, what it shows,
 * its reduced-motion rules and TRY AGAIN's party.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { scoreHike } from '../../engine/score';
import { fixtureGame } from '../../engine/test/fixtures';
import { pastHikeOf } from '../../store/pastHikes';
import { selectionOf } from '../select/selection';
import {
  countUp,
  gradeKey,
  spriteOf,
  summitLookOf,
  summitViewOf,
  summitViewOfHike,
  summitWords,
} from './summitParty';
import css from './SummitScreen.module.css?raw';
import { SummitScreen } from './SummitScreen';
import { previewCard } from './summitPreview';
import { timelineFor } from './summitScene';

const MEDIUM = { trailRows: 15, challengeShare: 0.5, partySize: 4, reachedSummit: true };
const strong = {
  attempts: 48,
  passes: 41,
  faced: 14,
  capsGained: 24,
  crafted: 14,
  partyLevel: 11,
  days: 19,
  injuries: 2,
  abandoned: 0,
};

describe('43 test 12: Summit Reached', () => {
  it('runs its timeline in order: climb, flag, title, board, rows, overall, party, buttons', () => {
    const tl = timelineFor(false, 7);
    const T = BALANCE.ui.summit;
    expect(tl.top).toBe(3.4);
    expect(tl.title).toBe(3.8);
    expect(tl.sub).toBe(5.0);
    expect(tl.board).toBe(5.2);
    expect(tl.rows).toBe(5.8);
    expect(tl.overall).toBeCloseTo(5.8 + 7 * 1.15 + T.overallAfter);
    expect(tl.party).toBeCloseTo(tl.overall + 1.0);
    expect(tl.end).toBeCloseTo(tl.overall + 1.6);
    const order = [tl.top, tl.title, tl.sub, tl.board, tl.rows, tl.overall, tl.party, tl.end];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('counts every number in a row up from 0', () => {
    expect(countUp('41/48 ×1.9', 0)).toBe('0/0 ×0.0');
    expect(countUp('41/48 ×1.9', 1)).toBe('41/48 ×1.9');
    expect(countUp('96 / 75', 0.5)).toBe('48 / 38');
    expect(countUp('−2', 1)).toBe('−2');
  });

  it('shows every row, the overall on its difficulty, and the buttons', () => {
    const state = { ...fixtureGame(), summit: true as const, day: 19 };
    const card = scoreHike(strong, MEDIUM);
    const out = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(state),
        card,
        abandoned: false,
        onNewHike: () => {},
        onTitle: () => {},
      }),
    );
    expect(out).toContain('aria-label="SUMMIT REACHED"');
    for (const r of card.rows) expect(out).toContain(r.name);
    expect(out).toContain('OVERALL');
    expect(out).toContain('ON MEDIUM');
    expect(out).toContain('NEW HIKE');
    expect(out).toContain('MAIN MENU');
    expect(out).toContain('CLICK TO SKIP');
    expect(out).toContain('data-letter="Ap"');
    expect(gradeKey('P+')).toBe('Pp');
    expect(gradeKey('F−')).toBe('Fm');
  });

  it('under reduced motion: no drops, no shake, no fireworks (the end shows at once)', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('.screen[data-shake]');
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });

  it('draws the summit by the run’s Biome 3, and the party as the title’s sprites', () => {
    const s = fixtureGame();
    expect(summitLookOf({ ...s, runBiomes: ['meadow', 'borealForest', 'alpine'] })).toBe('alpine');
    expect(summitLookOf({ ...s, runBiomes: ['meadow', 'borealForest', 'lavaLands'] })).toBe('lava');
    expect(summitLookOf({ ...s, runBiomes: ['meadow', 'marshland', 'glacierFields'] })).toBe(
      'glacier',
    );
    const person = spriteOf({ ...s.hikers[0]!, family: 'human' });
    expect(person.kind).toBe('human');
    expect(person.colors.j).toBe(person.color);
    const dog = spriteOf({ ...s.hikers[0]!, id: 'scarlet', family: 'dog' });
    expect(dog.kind).toBe('dog');
    expect(dog.colors.d).toBe('#d8a85a');
  });

  it('the debug samples score as the prototype’s', () => {
    const s = fixtureGame();
    expect(previewCard(s, { abandoned: false, sample: 'strong' }).card.overall).toBe('A+');
    expect(previewCard(s, { abandoned: false, sample: 'perfect' }).card.overall).toBe('P');
    expect(previewCard(s, { abandoned: false, sample: 'plus' }).card.overall).toBe('P+');
    expect(previewCard(s, { abandoned: false, sample: 'typical' }).card.overall).toBe('B');
    expect(previewCard(s, { abandoned: false, sample: 'strong' }).day).toBe(19);
  });
});

describe('43 test 13: Hike Abandoned', () => {
  it('shows F− to F++ and "Days on the trail" with no letter', () => {
    const s = fixtureGame();
    const { card } = previewCard(s, { abandoned: true, sample: 'typical' });
    expect(['F++', 'F+', 'F', 'F−']).toContain(card.overall);
    const days = card.rows.find((r) => r.id === 'days')!;
    expect(days.name).toBe('Days on the trail');
    expect(days.letter).toBeNull();
    const out = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(s),
        card,
        abandoned: true,
        onNewHike: () => {},
        onTitle: () => {},
      }),
    );
    expect(out).toContain('aria-label="HIKE ABANDONED"');
    expect(out).toContain('FINAL GRADE');
    expect(out).toContain('TRY AGAIN');
    expect(out).toContain('NO ONE IS LEFT WHO CAN KEEP HIKING');
    expect(out).toContain('data-look="abandoned"');
  });

  it('a cashed out hike says so, on the screen and in Past Hikes (95, section 3)', () => {
    const s = { ...fixtureGame(), cashedOut: true as const };
    const kept = summitViewOfHike(pastHikeOf(s, '2026-12-25T10:00:00.000Z'));
    for (const view of [summitViewOf(s), kept]) {
      expect(summitWords(view, true)).toMatchObject({
        title: 'HIKE ABANDONED',
        sub: `CASHED OUT · DAY ${s.day}`,
      });
    }
  });

  it('TRY AGAIN keeps the party, their spots and their starting trees', () => {
    const sel = selectionOf([
      { id: 'finn', trails: { learned: ['finn-follower-t1', 'finn-leader-t1'] } },
      { id: 'mom', trails: { learned: ['mom-packer-t1'] } },
      { id: 'testHiker' },
    ]);
    expect(sel.party).toEqual(['finn', 'mom', null, null]);
    expect(sel.starts).toEqual({ finn: 'finn-follower', mom: 'mom-packer' });
  });
});
