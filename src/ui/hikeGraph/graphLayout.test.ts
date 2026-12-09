import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { PhaseSnap, PhaseSnapHiker } from '../../engine/types';
import {
  DASHES,
  FIRST_TABS,
  PARTY,
  axisOf,
  biomeMarks,
  columnsOf,
  daysOf,
  lineEnd,
  linePath,
  linePoints,
  linesOf,
  maxOf,
  nightColumns,
  nudges,
  plotFrame,
  presence,
  rowAt,
  seriesOf,
  slotsOf,
  spreadLabels,
  styleShown,
  toggleTab,
  valuesLine,
  type OpenTab,
} from './graphLayout';
import { graphKicker, phaseTitle } from './graphWords';
import { contrast, hueOf, lineInk, luminance } from './ink';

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

const snap = (
  day: number,
  phase: PhaseSnap['phase'],
  hikers: PhaseSnap['hikers'],
  more: Partial<PhaseSnap> = {},
): PhaseSnap => ({ day, phase, section: 0, caps: 0, hikers, ...more });

/** Two days: Mom leaves in Day 2's morning; a station takes Day 1's night; Biome 2 on Day 2. */
const HISTORY: PhaseSnap[] = [
  snap(1, 'morning', { wyatt: row({ energy: 6 }), mom: row({ energy: 6 }) }, { caps: 1 }),
  snap(1, 'afternoon', {
    wyatt: row({ energy: 4, notes: ['Scavenged Wood.'] }),
    mom: row({ energy: 7 }),
  }),
  snap(
    2,
    'morning',
    { wyatt: row({ energy: 9 }), mom: row({ status: 'abandoned', notes: ['Left the hike.'] }) },
    {
      section: 1,
      caps: 12,
    },
  ),
  snap(
    2,
    'afternoon',
    { wyatt: row({ energy: 8 }), mom: row({ status: 'abandoned' }) },
    { section: 1 },
  ),
];

describe('the tabs (54, section 9.2)', () => {
  it('open on RESOURCES HELD, solid', () => {
    expect(FIRST_TABS).toEqual([{ id: 'resources', style: 'solid' }]);
  });

  it('each open tab takes the next free style: solid, dashed, dotted, dash-dot', () => {
    let open: OpenTab[] = [...FIRST_TABS];
    open = toggleTab(open, 'energy');
    open = toggleTab(open, 'appetite');
    open = toggleTab(open, 'morale');
    expect(open.map((t) => `${t.id}:${t.style}`)).toEqual([
      'resources:solid',
      'energy:dashed',
      'appetite:dotted',
      'morale:dashDot',
    ]);
    expect(DASHES).toEqual({ solid: undefined, dashed: '7 6', dotted: '1 5', dashDot: '8 4 1 4' });
    // Closing one frees its style for the next.
    open = toggleTab(open, 'energy');
    open = toggleTab(open, 'caps');
    expect(open.map((t) => `${t.id}:${t.style}`)).toEqual([
      'resources:solid',
      'appetite:dotted',
      'morale:dashDot',
      'caps:dashed',
    ]);
  });

  it('a 5th closes the oldest, and the last one open stays open', () => {
    expect(BALANCE.hikeGraph.maxTabs).toBe(4);
    let open: OpenTab[] = [...FIRST_TABS];
    for (const id of ['energy', 'appetite', 'morale', 'injuries'] as const)
      open = toggleTab(open, id);
    expect(open.map((t) => t.id)).toEqual(['energy', 'appetite', 'morale', 'injuries']);
    expect(open.find((t) => t.id === 'injuries')?.style).toBe('solid');
    expect(toggleTab([{ id: 'caps', style: 'dotted' }], 'caps')).toEqual([
      { id: 'caps', style: 'dotted' },
    ]);
  });
});

describe('the lines’ values', () => {
  it('stop after the phase a hiker left in', () => {
    expect(presence(HISTORY, 'mom')).toEqual([true, true, true, false]);
    expect(seriesOf(HISTORY, 'energy', 'mom')).toEqual([6, 7, 5, null]);
    expect(seriesOf(HISTORY, 'energy', 'wyatt')).toEqual([6, 4, 9, 8]);
  });

  it('CAPS is one party line', () => {
    const lines = linesOf(HISTORY, [{ id: 'caps', style: 'solid' }], ['wyatt', 'mom']);
    expect(lines).toEqual([{ tab: 'caps', style: 'solid', owner: PARTY, values: [1, 0, 12, 0] }]);
  });

  it('a hidden hiker draws no lines, and every open tab draws one for each hiker', () => {
    const open: OpenTab[] = [
      { id: 'energy', style: 'solid' },
      { id: 'resources', style: 'dashed' },
    ];
    expect(linesOf(HISTORY, open, ['wyatt', 'mom']).map((l) => `${l.tab}:${l.owner}`)).toEqual([
      'energy:wyatt',
      'energy:mom',
      'resources:wyatt',
      'resources:mom',
    ]);
    expect(linesOf(HISTORY, open, ['wyatt', 'mom'], new Set(['mom'])).map((l) => l.owner)).toEqual([
      'wyatt',
      'wyatt',
    ]);
  });
});

describe('the day axis', () => {
  const slots = slotsOf(HISTORY);

  it('puts each phase in its column, three a day', () => {
    expect(slots).toEqual([0, 1, 3, 4]);
    expect(columnsOf(slots)).toBe(5);
    expect(daysOf(HISTORY, 5)).toEqual([
      { day: 1, cols: [0, 1, 2] },
      { day: 2, cols: [3, 4] },
    ]);
    expect(nightColumns(5)).toEqual([2]);
  });

  it('a pointer over a column points at the row that holds it', () => {
    expect(rowAt(0.5, slots)).toBe(0);
    // Day 1's night, spent at the station: the afternoon's values hold.
    expect(rowAt(2.4, slots)).toBe(1);
    expect(rowAt(4.9, slots)).toBe(3);
  });

  it('marks where each new biome began', () => {
    expect(biomeMarks(HISTORY, slots)).toEqual([{ col: 3, biome: 2 }]);
    // Black Diamond's one long trail: AREA 2 and AREA 3 where each area began (56, section 11.3).
    const areas = HISTORY.map((h, i) => ({ ...h, section: 0, stage: i < 1 ? 0 : i < 3 ? 1 : 2 }));
    expect(biomeMarks(areas, slots).map((m) => [m.biome, m.area])).toEqual([
      [2, true],
      [3, true],
    ]);
    // Endless (56, section 15): LOOP 1 and LOOP 2 where each loop began.
    const loops = HISTORY.map((h, i) => ({
      ...h,
      section: i < 1 ? 0 : i < 3 ? 1 : 2,
      stage: 2,
      ...(i < 1 ? {} : { loop: i < 3 ? 1 : 2 }),
    }));
    expect(biomeMarks(loops, slots).map((m) => [m.biome, m.loop])).toEqual([
      [1, true],
      [2, true],
    ]);
  });

  it('no AREA mark where an older three-biome Black Diamond save first gets its stage', () => {
    // Saved in Biome 2 before the update (no stage); played on, its stage follows the section.
    const old = HISTORY.map((h, i) => ({ ...h, section: 1, ...(i < 2 ? {} : { stage: 1 }) }));
    expect(biomeMarks(old, slots)).toEqual([]);
  });
});

describe('the count axis', () => {
  it('runs from 0 to the largest value, in round steps', () => {
    expect(axisOf(10)).toEqual({ top: 10, step: 2, ticks: [0, 2, 4, 6, 8, 10] });
    expect(axisOf(7)).toEqual({ top: 8, step: 2, ticks: [0, 2, 4, 6, 8] });
    expect(axisOf(3)).toEqual({ top: 3, step: 1, ticks: [0, 1, 2, 3] });
    expect(axisOf(0).ticks).toEqual([0, 1]);
    expect(axisOf(37)).toEqual({ top: 40, step: 10, ticks: [0, 10, 20, 30, 40] });
    expect(axisOf(120).step).toBe(50);
  });

  it('takes the largest value among the lines shown', () => {
    const lines = linesOf(HISTORY, [{ id: 'energy', style: 'solid' }], ['wyatt', 'mom']);
    expect(maxOf(lines)).toBe(9);
    expect(maxOf([])).toBe(0);
  });

  it('scales columns across and values up', () => {
    const f = plotFrame(
      { width: 540, height: 240, left: 40, right: 0, top: 20, bottom: 20 },
      5,
      10,
    );
    expect(f.colW).toBe(100);
    expect(f.x(0)).toBe(40);
    expect(f.x(5)).toBe(540);
    expect(f.y(0)).toBe(220);
    expect(f.y(10)).toBe(20);
  });
});

describe('one tab alone is solid (55, section 6)', () => {
  it('draws its lines solid, whatever style it took; two or more keep theirs', () => {
    let open: OpenTab[] = toggleTab([...FIRST_TABS], 'energy');
    open = toggleTab(open, 'resources');
    expect(open).toEqual([{ id: 'energy', style: 'dashed' }]);
    expect(styleShown(open, open[0]!)).toBe('solid');
    expect(linesOf(HISTORY, open, ['wyatt']).map((l) => l.style)).toEqual(['solid']);
    open = toggleTab(open, 'morale');
    expect(linesOf(HISTORY, open, ['wyatt']).map((l) => l.style)).toEqual(['dashed', 'solid']);
  });
});

describe('the lines (55, section 6)', () => {
  const f = { x: (c: number) => c * 10, colW: 10, y: (v: number) => 100 - v * 10 };

  it('run straight from point to point, each point mid-column, and lift where a hiker has left', () => {
    expect(linePath([6, 4, null, 8, 7], [0, 0, 0, 0, 0], [0, 1, 3, 4, 6], f)).toBe(
      'M5,40 L15,60 M45,20 L65,30',
    );
    expect(linePath([6, 4], [0, 1.8], [0, 1], f)).toBe('M5,40 L15,61.8');
  });

  it('have a dot at every point', () => {
    expect(linePoints([6, null, 8], [0, 0, 0], [0, 1, 2], f)).toEqual([
      { x: 5, y: 40, row: 0 },
      { x: 25, y: 20, row: 2 },
    ]);
  });

  it('are 3 px over a 5 px casing, with 5 px dots', () => {
    expect(BALANCE.hikeGraph).toMatchObject({ lineWidthPx: 3, casingPx: 5, dotPx: 5 });
  });

  it('a hiker unticked draws no lines', () => {
    const open: OpenTab[] = [{ id: 'energy', style: 'solid' }];
    expect(linesOf(HISTORY, open, ['wyatt', 'mom'], new Set(['mom'])).map((l) => l.owner)).toEqual([
      'wyatt',
    ]);
  });

  it('sit [1.8] px apart where their values are equal, and stay put where they aren’t', () => {
    expect(BALANCE.hikeGraph.lineGapPx).toBe(1.8);
    const offs = nudges([
      [5, 5, 3],
      [5, 6, 3],
      [5, 7, 3],
    ]);
    expect(offs.map((o) => o[0])).toEqual([-1.8, 0, 1.8]);
    expect(offs.map((o) => o[1])).toEqual([0, 0, 0]);
    expect(offs.map((o) => o[2])).toEqual([-1.8, 0, 1.8]);
    expect(
      nudges([
        [4, null],
        [4, null],
      ]),
    ).toEqual([
      [-0.9, 0],
      [0.9, 0],
    ]);
  });

  it('end at the last point, for the names', () => {
    expect(lineEnd([6, 7, 5, null], [0, 1, 3, 4])).toEqual({ col: 3, value: 5, row: 2 });
    expect(lineEnd([null], [0])).toBeNull();
  });

  it('names are nudged apart, kept in the plot', () => {
    expect(spreadLabels([100, 102, 300], 14, 0, 400)).toEqual([100, 114, 300]);
    expect(spreadLabels([395, 398], 14, 0, 400)).toEqual([386, 400]);
    expect(spreadLabels([50, 10], 14, 0, 400)).toEqual([50, 10]);
  });
});

describe('the tooltip', () => {
  it('give the open tabs’ values with the words doc’s short names', () => {
    expect(phaseTitle(4, 'afternoon')).toBe('DAY 4 · AFTERNOON');
    const open: OpenTab[] = [
      { id: 'appetite', style: 'dashed' },
      { id: 'energy', style: 'solid' },
      { id: 'caps', style: 'dotted' },
    ];
    expect(valuesLine(HISTORY[0]!, open, 'wyatt')).toBe('EN 6 · AP 5');
    expect(valuesLine(HISTORY[2]!, open, PARTY)).toBe('CAPS 12');
    const all: OpenTab[] = (['morale', 'injuries', 'resources', 'passed', 'crafted'] as const).map(
      (id) => ({ id, style: 'solid' }),
    );
    expect(valuesLine(HISTORY[0]!, all, 'mom')).toBe('MO 5 · INJ 0 · RES 2 · PASSED 0 · CRAFTED 0');
  });

  it('the kicker is the hike’s date', () => {
    expect(graphKicker('2026-12-07T15:00:00')).toBe('PAST HIKES · DEC 7');
    expect(graphKicker('oops')).toBe('PAST HIKES');
  });
});

describe('line ink on the parchment (WCAG contrast)', () => {
  const paper = BALANCE.hikeGraph.plotPaper;

  it('measures contrast the WCAG way', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777', '#777777')).toBeCloseTo(1, 5);
  });

  it('keeps the party colors that reach 3:1, and darkens Ellie’s gold to #B07F0A', () => {
    for (const c of ['#E2683C', '#4A8FD4', '#A06CC9']) {
      expect(contrast(c, paper)).toBeGreaterThanOrEqual(3);
      expect(lineInk(c)).toBe(c);
    }
    expect(contrast('#EBC04A', paper)).toBeLessThan(3);
    expect(lineInk('#EBC04A')).toBe('#B07F0A');
    expect(lineInk('#ebc04a')).toBe('#B07F0A');
    expect(contrast('#B07F0A', paper)).toBeGreaterThanOrEqual(3);
  });

  it('gives any other pale color a darker step of its own hue that reaches 3:1', () => {
    for (const c of ['#9CC3A8', '#F2B950', '#CDA6EE', '#7FD3E6', '#C9C2B2']) {
      const ink = lineInk(c);
      expect(ink).not.toBe(c);
      expect(contrast(ink, paper)).toBeGreaterThanOrEqual(3);
      expect(luminance(ink)).toBeLessThan(luminance(c));
      expect(Math.abs(hueOf(ink) - hueOf(c))).toBeLessThan(6);
    }
    expect(lineInk('not a color')).toBe('not a color');
  });
});
