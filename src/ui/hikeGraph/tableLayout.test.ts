/**
 * How the Hike Went's results table and turn by turn
 * (55-medium-fixes-caps-and-the-shop.md, sections 6, 7 and 23): the crowns,
 * the changes and running totals, old snapshots' dashes, and a hiker
 * unticked losing their tooltip row.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { HikerTotals, PhaseSnap, PhaseSnapHiker } from '../../engine/types';
import { freshTotals } from '../../engine/totals';
import { tipHikers, type GraphHiker } from './graphLayout';
import { MAIN_STATS, MORE_STATS, STAT_LABEL, statName, turnTitle } from './graphWords';
import { ResultsTable, TurnByTurn } from './ResultsTable';
import { changeText, crownsOf, resultsOf, statValue, turnByTurn } from './tableLayout';
import { triMarks } from '../../test/tri';

const totals = (over: Partial<HikerTotals> = {}): HikerTotals => ({ ...freshTotals(), ...over });

const row = (over: Partial<PhaseSnapHiker> = {}): PhaseSnapHiker => ({
  energy: 5,
  appetite: 5,
  morale: 5,
  injuries: 0,
  resources: 2,
  passed: 0,
  crafted: 0,
  status: 'active',
  notes: [],
  ...over,
});

const snap = (day: number, phase: PhaseSnap['phase'], hikers: PhaseSnap['hikers']): PhaseSnap => ({
  day,
  phase,
  section: 0,
  caps: 0,
  hikers,
});

/** An old snapshot (no totals), then three with them; Ellie leaves in the last. */
const HISTORY: PhaseSnap[] = [
  snap(1, 'morning', { wyatt: row({ passed: 1 }), mom: row(), ellie: row() }),
  snap(1, 'afternoon', {
    wyatt: row({ passed: 1, totals: totals({ caps: 3, injuries: 1 }) }),
    mom: row({ totals: totals({ caps: 2 }) }),
    ellie: row({ totals: totals() }),
  }),
  snap(1, 'night', {
    wyatt: row({ passed: 2, totals: totals({ caps: 3, injuries: 1 }) }),
    mom: row({ totals: totals({ caps: 6 }), notes: ['Sold a Rope at the Merchant: +4 caps.'] }),
    ellie: row({ status: 'abandoned', totals: totals({ caps: 6 }) }),
  }),
  snap(2, 'morning', {
    wyatt: row({ passed: 3, totals: totals({ caps: 4, injuries: 1, tiles: 2 }) }),
    mom: row({ totals: totals({ caps: 6, tiles: 2 }) }),
  }),
];

const IDS = ['wyatt', 'mom', 'ellie'];
const HIKERS: GraphHiker[] = [
  { id: 'wyatt', name: 'Wyatt', color: '#E5624A', ink: '#C64A33' },
  { id: 'mom', name: 'Mom', color: '#5B8FD8', ink: '#3F73BC' },
  { id: 'ellie', name: 'Ellie', color: '#EBC04A', ink: '#B07F0A' },
];

describe('the results table (55, section 7.1)', () => {
  it('has the words doc’s columns, the more columns behind ▶', () => {
    expect(MAIN_STATS.map((s) => STAT_LABEL[s])).toEqual([
      'CHALLENGES PASSED',
      'CAPS FOUND',
      'RESOURCES GATHERED',
      'ITEMS CRAFTED',
      'FOOD EATEN',
      'TILES WALKED',
      'INJURIES',
    ]);
    expect(MORE_STATS.map((s) => STAT_LABEL[s])).toEqual([
      'ENERGY SPENT',
      'SCAVENGES',
      'NIGHTS ON WATCH',
      'LOST',
    ]);
  });

  it('gives each hiker their numbers from their last row (where they left, for one who left)', () => {
    const r = resultsOf(HISTORY, IDS, ['passed', 'caps', 'tiles', 'injuries']);
    expect(r.passed).toEqual([3, 0, 0]);
    expect(r.caps).toEqual([4, 6, 6]);
    expect(r.tiles).toEqual([2, 2, 0]);
    expect(r.injuries).toEqual([1, 0, 0]);
  });

  it('crowns the most, every tie, the fewest for injuries, and nobody at 0', () => {
    expect(crownsOf([4, 6, 6])).toEqual([false, true, true]);
    expect(crownsOf([1, 0, 2], true)).toEqual([false, true, false]);
    expect(crownsOf([0, 0, 0])).toEqual([false, false, false]);
    expect(crownsOf([0, 0, 0], true)).toEqual([false, false, false]);
    // An old hike's unknowns don't win.
    expect(crownsOf([null, 2, null])).toEqual([false, true, false]);
    expect(crownsOf([null, null])).toEqual([false, false]);
  });

  it('draws the heads, the big numbers, the crowns and the line under it', () => {
    const html = renderToStaticMarkup(
      createElement(ResultsTable, {
        history: HISTORY,
        hikers: HIKERS,
        more: false,
        onMore: () => undefined,
        onOpen: () => undefined,
      }),
    );
    for (const s of MAIN_STATS) expect(html).toContain(`<span>${STAT_LABEL[s]}</span>`);
    expect(html).not.toContain('ENERGY SPENT');
    expect(triMarks(html)).toMatch(/aria-label="More columns"[^>]*>▶</);
    expect(html).toContain(
      'A crown marks the most in each column (the fewest for injuries). Click a number to see it turn by turn.',
    );
    // Caps found: Mom and Ellie tie for the crown.
    const cell = (stat: string, hiker: string) => {
      const at = html.indexOf(`data-stat="${stat}" data-hiker="${hiker}"`);
      return html.slice(at, html.indexOf('</button>', at));
    };
    expect(cell('caps', 'mom')).toContain('<svg');
    expect(cell('caps', 'ellie')).toContain('<svg');
    expect(cell('caps', 'wyatt')).not.toContain('<svg');
    expect(cell('caps', 'wyatt')).toContain('<b>4</b>');
    // Injuries: the fewest (0) win, and nobody's ate any food.
    expect(cell('injuries', 'wyatt')).not.toContain('<svg');
    expect(cell('injuries', 'mom')).toContain('<svg');
    expect(cell('food', 'mom')).not.toContain('<svg');
  });

  it('shows the more columns with ◀ to come back', () => {
    const html = renderToStaticMarkup(
      createElement(ResultsTable, {
        history: HISTORY,
        hikers: HIKERS,
        more: true,
        onMore: () => undefined,
        onOpen: () => undefined,
      }),
    );
    for (const s of MORE_STATS) expect(html).toContain(`<span>${STAT_LABEL[s]}</span>`);
    expect(html).not.toContain('CHALLENGES PASSED');
    expect(triMarks(html)).toMatch(/aria-label="Back to the first columns"[^>]*>◀</);
  });
});

describe('turn by turn (55, section 7.2)', () => {
  it('gives each phase’s change and the running total, from 0', () => {
    const rows = turnByTurn(HISTORY, 'passed', IDS, 'wyatt');
    expect(rows.map((r) => r.title)).toEqual([
      'DAY 1 · MORNING',
      'DAY 1 · AFTERNOON',
      'DAY 1 · NIGHT',
      'DAY 2 · MORNING',
    ]);
    expect(rows.map((r) => r.cells[0])).toEqual([
      { change: 1, total: 1 },
      { change: 0, total: 1 },
      { change: 1, total: 2 },
      { change: 1, total: 3 },
    ]);
    expect(rows.map((r) => r.night)).toEqual([false, false, true, false]);
  });

  it('old snapshots without totals show —, and the first one after counts from 0', () => {
    const rows = turnByTurn(HISTORY, 'caps', IDS, 'mom');
    expect(rows[0]?.cells[1]).toEqual({ change: null, total: null });
    expect(rows.map((r) => r.cells[1]?.change)).toEqual([null, 2, 4, 0]);
    expect(statValue(HISTORY[0]!.hikers.mom, 'caps')).toBeNull();
    expect(statValue(HISTORY[0]!.hikers.mom, 'passed')).toBe(0);
  });

  it('leaves a hiker’s cell empty after they left, and has the clicked hiker’s notes', () => {
    const rows = turnByTurn(HISTORY, 'caps', IDS, 'mom');
    expect(rows[3]?.cells[2]).toBeNull();
    expect(rows[2]?.notes).toEqual(['Sold a Rope at the Merchant: +4 caps.']);
    expect(changeText(3)).toBe('+3');
    expect(changeText(0)).toBe('·');
    expect(changeText(-2)).toBe('−2');
  });

  it('draws its head, its lit column, the dashes and “What {name} did”', () => {
    const html = renderToStaticMarkup(
      createElement(TurnByTurn, {
        history: HISTORY,
        hikers: HIKERS,
        stat: 'caps',
        hikerId: 'mom',
        onBack: () => undefined,
        onPick: () => undefined,
      }),
    );
    expect(statName('caps')).toBe('Caps found');
    expect(triMarks(html)).toContain('◀ All stats');
    expect(html).toContain(`<h3>${turnTitle('Caps found')}</h3>`);
    expect(html).toContain('>TURN</th>');
    expect(html).toContain('WHAT MOM DID');
    expect(html).toContain('<td data-lit=""><b>+4</b><small>6</small></td>');
    expect(html).toContain('<span class="');
    expect(html).toContain('>—</span>');
    expect(html).toContain('Sold a Rope at the Merchant: +4 caps.');
  });
});

describe('unticking a hiker (55, section 6)', () => {
  it('takes their row out of the tooltip', () => {
    expect(tipHikers(HISTORY, HIKERS, new Set(), 1).map((h) => h.id)).toEqual([
      'wyatt',
      'mom',
      'ellie',
    ]);
    expect(tipHikers(HISTORY, HIKERS, new Set(['mom']), 1).map((h) => h.id)).toEqual([
      'wyatt',
      'ellie',
    ]);
    // Ellie's gone after the phase she left in.
    expect(tipHikers(HISTORY, HIKERS, new Set(), 3).map((h) => h.id)).toEqual(['wyatt', 'mom']);
  });
});
