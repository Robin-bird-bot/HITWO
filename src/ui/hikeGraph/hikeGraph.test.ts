/**
 * How the Hike Went, drawn (54-difficulty-storm-and-food.md, section 9.2):
 * the window's words and parts, and its button on the end screens and Past
 * Hikes' board, shown only for a hike with a history.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import { END, fixtureGame, run } from '../../engine/test/fixtures';
import { pastHikeOf, type PastHike } from '../../store/pastHikes';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { SafeBoard } from '../summit/SafeBoard';
import { summitViewOf } from '../summit/summitParty';
import { previewHistory, sampleHistory } from '../summit/summitPreview';
import { SummitScreen } from '../summit/SummitScreen';
import { GRAPH_WORDS, TAB_LABEL, TAB_IDS } from './graphWords';
import { HikeGraphWindow } from './HikeGraphWindow';

const ENDED = '2026-12-07T15:00:00';
const noop = () => undefined;

/** A hike played for two days, ended at the summit. */
function played(): GameState {
  const s = run(fixtureGame({ seed: 3 }), END, END, END, END, END, END);
  s.summit = true;
  // The second day was in Biome 2.
  for (const snap of s.history!.slice(3)) snap.section = 1;
  return s;
}

const graphHtml = (s: GameState) =>
  renderToStaticMarkup(
    createElement(HikeGraphWindow, {
      history: s.history!,
      party: summitViewOf(s).party,
      ended: ENDED,
      onClose: noop,
    }),
  );

describe('54 §9.2: the window', () => {
  it('has the words doc’s kicker, title, switch, tabs and hint', () => {
    const html = graphHtml(played());
    expect(html).toContain('PAST HIKES · DEC 7');
    expect(html).toContain('How the Hike Went');
    for (const id of TAB_IDS) expect(html).toContain(`>${TAB_LABEL[id]}</button>`);
    expect(html).toContain('Open up to 4 to compare them. Click a hiker to hide or show them.');
    // 55, section 7: the switch at the top, on GRAPH.
    expect(html).toContain('aria-pressed="true" data-graph-view="graph">GRAPH</button>');
    expect(html).toContain('aria-pressed="false" data-graph-view="table">▦ TABLE</button>');
  });

  it('opens on RESOURCES HELD, with ALL and every hiker ticked (55, section 6)', () => {
    const s = played();
    const html = graphHtml(s);
    expect(html).toMatch(/aria-pressed="true" data-graph-tab="resources"/);
    expect(html.match(/aria-pressed="true" data-graph-tab=/g)).toHaveLength(1);
    expect(html).toContain('role="checkbox" aria-checked="true"');
    expect(html).toMatch(/aria-checked="true"[^>]*data-graph-hiker="all"/);
    expect(html).toContain('>ALL</button>');
    for (const h of s.hikers) {
      expect(html).toMatch(new RegExp(`aria-checked="true"[^>]*data-graph-hiker="${h.id}"`));
      expect(html).toContain(h.name.toUpperCase());
    }
    // One tab alone: no style key.
    expect(html).not.toContain('>RESOURCES HELD</span>');
  });

  it('draws the days with M, A and N, the biome mark, and a line for each hiker', () => {
    const html = graphHtml(played());
    expect(html).toContain('>DAY 1<');
    expect(html).toContain('>DAY 2<');
    expect(html).toContain('>M<');
    expect(html).toContain('>N<');
    expect(html).toContain('>BIOME 2<');
    // The third spot's gold is too pale on parchment: its line is the darker step.
    expect(html).toContain('stroke="#B07F0A"');
    expect(html).not.toContain('stroke="#EBC04A"');
    // A line for each hiker, each solid over its casing, with a dot at every point.
    const lines = html.match(/<g data-graph-line="[^"]+" data-style="solid">/g);
    expect(lines).toHaveLength(4);
    const first = html.slice(html.indexOf('data-graph-line='));
    const group = first.slice(0, first.indexOf('</g>'));
    expect(group.match(/<path /g)).toHaveLength(2);
    expect(group).toContain('stroke-width="5"');
    expect(group).toContain('stroke-width="3"');
    expect(group.match(/<circle /g)).toHaveLength(6);
    // Straight, not steps: one point a phase, so a line's path has one L fewer than its points.
    const d = /<path d="([^"]+)"/.exec(group)?.[1] ?? '';
    expect(d.match(/L/g)).toHaveLength(5);
  });
});

describe('54 §9.2: where it opens', () => {
  const card = () => hikeScore(played());

  it('the summit screen and the safe board show HOW THE HIKE WENT with a history', () => {
    // The words alone, without the chart emoji (63-game-text.md).
    expect(GRAPH_WORDS.button).toBe('HOW THE HIKE WENT');
    const s = played();
    const graph = { history: s.history!, ended: ENDED };
    const screen = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(s),
        card: card(),
        abandoned: false,
        onTitle: noop,
        graph,
      }),
    );
    expect(screen).toContain(GRAPH_WORDS.button);
    const safe = renderToStaticMarkup(
      createElement(SafeBoard, {
        card: card(),
        abandoned: true,
        title: 'HIKE ABANDONED',
        difficulty: 'MEDIUM',
        onTitle: noop,
        graph,
        party: summitViewOf(s).party,
      }),
    );
    expect(safe).toContain(GRAPH_WORDS.button);
  });

  it('and hide it with none (an old save)', () => {
    const s = played();
    const screen = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(s),
        card: card(),
        abandoned: false,
        onTitle: noop,
        graph: { history: [], ended: ENDED },
      }),
    );
    expect(screen).not.toContain(GRAPH_WORDS.button);
  });

  it('Past Hikes’ board shows it for a hike that kept its history', () => {
    const made = makePass(
      emptyPassList(),
      { name: 'Claude', color: 'blue', favorite: 'finn' },
      { now: ENDED, rand: () => 0.3 },
    );
    if (!made.ok) throw new Error(made.error);
    const pass = (hikes: PastHike[]): TrailPass => ({
      ...made.pass,
      record: { ...made.pass.record, pastHikes: hikes },
    });
    const withHistory = pastHikeOf(played(), ENDED);
    expect(withHistory.history?.length).toBe(6);
    const html = (p: TrailPass) =>
      renderToStaticMarkup(
        createElement(PastHikesWindow, { pass: p, passes: [p], onBack: noop, onClose: noop }),
      );
    expect(html(pass([withHistory]))).toContain(GRAPH_WORDS.button);
    const { history: _gone, ...older } = withHistory;
    expect(_gone).toBeDefined();
    expect(html(pass([older]))).not.toContain(GRAPH_WORDS.button);
  });
});

describe('the debug preview’s graph', () => {
  it('uses the hike’s own history, or sample data when it has none', () => {
    const s = played();
    expect(previewHistory(s, { abandoned: false, sample: 'hike' })).toBe(s.history);
    const sample = previewHistory(s, { abandoned: false, sample: 'typical' });
    expect(sample.length).toBeGreaterThan(30);
    expect(Object.keys(sample[0]!.hikers)).toEqual(s.hikers.map((h) => h.id));
    expect(new Set(sample.map((r) => r.section))).toEqual(new Set([0, 1, 2]));
    // The same every time.
    expect(sampleHistory(['a', 'b'], 5, true)).toEqual(sampleHistory(['a', 'b'], 5, true));
  });

  it('a sample hike that ended early has a hiker who left', () => {
    const rows = sampleHistory(['a', 'b'], 6, true);
    expect(rows.some((r) => r.hikers.b?.status === 'abandoned')).toBe(true);
    expect(rows.at(-1)?.hikers.b).toBeUndefined();
  });
});
