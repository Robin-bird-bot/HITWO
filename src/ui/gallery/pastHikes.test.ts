/**
 * Past Hikes, drawn (51-past-hikes-pop-up-shops-and-trail-signs.md, section
 * 1.3): the words, the end screen built from a record matching the one built
 * from the hike, and the window's list, board and WATCH button.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import { fixtureGame } from '../../engine/test/fixtures';
import { pastHikeOf, type PastHike } from '../../store/pastHikes';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { SummitScreen } from '../summit/SummitScreen';
import { summitViewOf, summitViewOfHike, summitWords } from '../summit/summitParty';
import { PastHikesWindow } from './PastHikesWindow';
import { canWatch, cardOf, pastDate, pastLine, pastSub, watchLabel } from './pastHikesWords';
import { triMarks } from '../../test/tri';

const NOW = '2026-12-06T21:30:00.000Z';
const noop = () => undefined;

function over(state: GameState, summit = false): GameState {
  const s = structuredClone(state);
  if (summit) s.summit = true;
  else for (const h of s.hikers) h.status = 'abandoned';
  return s;
}

function passWith(hikes: PastHike[]): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, record: { ...made.pass.record, pastHikes: hikes } };
}

const summitState = () => {
  const s = over(fixtureGame({ seed: 5 }), true);
  s.day = 19;
  return s;
};

describe('51 §1.3: the words', () => {
  it('a row’s date, line and the board’s subtitle', () => {
    const h = pastHikeOf(summitState(), '2026-12-06T12:00:00.000Z');
    expect(pastDate(h)).toEqual({ month: 'DEC', day: 6 });
    // A hike made without a level counts as Medium at full length (54, section 3.2).
    expect(pastLine(h)).toMatch(new RegExp(`^${h.difficulty.toUpperCase()} · FULL · 19 DAYS · `));
    expect(pastSub(h)).toBe(`${h.peak.toUpperCase()} · DAY 19 · DEC 6`);
    expect(watchLabel(h)).toBe('WATCH THE SUMMIT AGAIN');
    expect(canWatch(h)).toBe(true);
  });

  it('an abandoned hike watches THE END; an older record has no button or days', () => {
    const lost = pastHikeOf(over(fixtureGame()), NOW);
    expect(watchLabel(lost)).toBe('WATCH THE END AGAIN');
    const older: PastHike = { ...lost, older: true, party: [], day: 0 };
    expect(canWatch(older)).toBe(false);
    expect(pastLine(older)).not.toMatch(/DAYS?/);
    expect(pastSub(older)).toMatch(/^[A-Z]{3} \d+$/);
  });

  it('the record plays the same end screen as the hike', () => {
    const state = summitState();
    const h = pastHikeOf(state, NOW);
    expect(summitViewOfHike(h)).toEqual(summitViewOf(state));
    const score = hikeScore(state);
    const card = cardOf(h);
    expect(card.overall).toBe(score.overall);
    expect(card.rows.map((r) => [r.name, r.shown, r.letter])).toEqual(
      score.rows.map((r) => [r.name, r.shown, r.letter]),
    );
    const props = { abandoned: false, partial: false, onTitle: noop };
    const fromHike = renderToStaticMarkup(
      createElement(SummitScreen, { ...props, view: summitViewOf(state), card: score }),
    );
    const fromRecord = renderToStaticMarkup(
      createElement(SummitScreen, { ...props, view: summitViewOfHike(h), card }),
    );
    expect(fromRecord).toBe(fromHike);
    expect(summitWords(summitViewOfHike(h), false).sub).toBe(`${h.peak.toUpperCase()} · DAY 19`);
  });
});

describe('51 §1.3: the window', () => {
  it('lists the hikes newest first, with the first one’s board and WATCH', () => {
    const a = pastHikeOf(summitState(), '2026-12-06T12:00:00.000Z');
    const b = { ...pastHikeOf(over(fixtureGame({ seed: 6 })), '2026-12-04T12:00:00.000Z') };
    const pass = passWith([a, b]);
    const html = triMarks(
      renderToStaticMarkup(
        createElement(PastHikesWindow, { pass, passes: [pass], onBack: noop, onClose: noop }),
      ),
    );
    expect(html).toContain('Past Hikes');
    expect(html).toContain('GALLERY · CLAUDE');
    expect(html.indexOf('data-past-row="5"')).toBeLessThan(html.indexOf('data-past-row="6"'));
    expect(html).toContain('SUMMIT REACHED');
    expect(html).toContain('HIKE ABANDONED');
    expect(html).toContain('data-past-board="5"');
    expect(html).toContain('Saved the moment the hike ended.');
    // The button's words after the game's triangle (63, section 5.1).
    expect(html).toContain('▶ WATCH THE SUMMIT AGAIN');
    for (const r of a.card.rows) expect(html).toContain(r.name.toUpperCase());
    // Every hiker's portrait sits in their color.
    for (const p of a.party) expect(html).toContain(`--c:${p.color}`);
  });

  it('says so when there are none', () => {
    const pass = passWith([]);
    const html = renderToStaticMarkup(
      createElement(PastHikesWindow, { pass, passes: [pass], onBack: noop, onClose: noop }),
    );
    expect(html).toContain('No finished hikes yet. Reach the summit, and it’ll be here.');
    expect(html).not.toContain('WATCH');
  });
});
