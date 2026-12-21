/**
 * The Daily window's path badges and pop-up (76-daily-paths-geocache-and-
 * gallery.md, sections 1.2, 1.3 and 1.6; words in 76-game-text.md): a badge
 * per hiker by the theme's kind, none for Wild Card, and the pop-up's
 * kicker, title, rows, steps and button.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { dailyFor, type Daily } from '../../store/daily';
import { PathPopup } from './DailyPaths';
import { DailyWindow } from './DailyWindow';
import { pathButton, pathKicker, pathTitle, pathView, RANDOM_BROWN, pathColor } from './pathView';

const NOBODY = { unlocked: [] as string[] };
const COMMANDO = dailyFor('2026-12-21', NOBODY);
const REUNION = dailyFor('2026-12-22', NOBODY);
const WILD = dailyFor('2027-01-11', NOBODY);
const PEEK = dailyFor('2027-01-15', NOBODY);

const window = (daily: Daily, picks: Record<string, string> = {}) =>
  renderToStaticMarkup(
    createElement(DailyWindow, {
      passName: 'Wyatt',
      daily,
      open: null,
      tries: 0,
      paid: false,
      bests: [],
      picks,
      onPick: () => undefined,
      onStart: () => undefined,
      onContinue: () => undefined,
      onBack: () => undefined,
      onClose: () => undefined,
    }),
  );
const count = (html: string, s: string) => html.split(s).length - 1;
const popup = (daily: Daily, id: string, picks: Record<string, string> = {}) =>
  renderToStaticMarkup(
    createElement(PathPopup, {
      view: pathView(daily, id, picks)!,
      name: 'Coco',
      phone: false,
      arrowX: 100,
      onPick: () => undefined,
      onView: () => undefined,
      onClose: () => undefined,
    }),
  );

describe('the badges (1.2)', () => {
  it('the four test days are the four kinds', () => {
    expect([COMMANDO, REUNION, WILD, PEEK].map((d) => d.theme.id)).toEqual([
      'commando',
      'familyReunion',
      'wildCard',
      'sneakPeek',
    ]);
  });

  it('Set: each hiker’s badge is the class’s path', () => {
    const html = window(COMMANDO);
    expect(count(html, 'data-path-badge="set"')).toBe(COMMANDO.hikers.ids.length);
    for (const id of COMMANDO.hikers.ids) {
      const v = pathView(COMMANDO, id)!;
      expect(v.tree?.cls).toBe('hardy');
      expect(html).toContain(`data-tree="${v.tree!.id}"`);
    }
    expect(html).toContain('aria-label="Nathan’s path"');
  });

  it('Pick: the picked path, else the first', () => {
    const id = REUNION.hikers.ids.find((h) => (TREES_BY_HIKER.get(h)?.trees.length ?? 0) > 1)!;
    const [first, second] = TREES_BY_HIKER.get(id)!.trees;
    expect(window(REUNION)).toContain(`data-tree="${first!.id}"`);
    const html = window(REUNION, { [id]: second!.id });
    expect(count(html, 'data-path-badge="pick"')).toBe(REUNION.hikers.ids.length);
    expect(html).toContain(`data-tree="${second!.id}"`);
  });

  it('Random: brown-grey ? badges; Wild Card: no badge at all', () => {
    const html = window(PEEK);
    expect(count(html, 'data-path-badge="random"')).toBe(PEEK.hikers.ids.length);
    expect(pathColor(pathView(PEEK, PEEK.hikers.ids[0]!)!)).toBe(RANDOM_BROWN);
    expect(window(WILD)).not.toContain('data-path-badge');
  });
});

describe('the pop-up (1.3)', () => {
  it('Set: the kicker, the tree’s name, its steps and VIEW WHOLE TREE, no rows', () => {
    const v = pathView(COMMANDO, 'nathan')!;
    expect(pathKicker(v, 'Nathan')).toBe('NATHAN · SET BY TODAY’S THEME');
    expect(pathTitle(v)).toBe('Hardy Path');
    expect(pathButton(v)).toBe('VIEW WHOLE TREE');
    const html = popup(COMMANDO, 'nathan');
    expect(html).not.toContain('data-choice');
    expect(count(html, 'data-step=')).toBe(v.tree!.steps.length);
    expect(html).toContain('VIEW WHOLE TREE');
  });

  it('Pick: a row per path, ✓ on the picked one', () => {
    const v = pathView(REUNION, 'coco', { coco: 'coco-support' })!;
    expect(pathKicker(v, 'Coco')).toBe('COCO · PICK A PATH');
    expect(v.picked).toBe('coco-support');
    const html = popup(REUNION, 'coco', { coco: 'coco-support' });
    expect(count(html, 'data-choice=')).toBe(TREES_BY_HIKER.get('coco')!.trees.length);
    expect(html).toContain('aria-checked="true"');
    expect(count(html, '✓')).toBe(1);
    expect(html).toContain('Support Path');
  });

  it('Random: the rows without a ✓, no steps, and VIEW THE TREES', () => {
    const id = PEEK.hikers.ids[0]!;
    const v = pathView(PEEK, id)!;
    expect(pathKicker(v, 'Pearl')).toBe('PEARL · PICKED AT RANDOM WHEN YOU START');
    expect(pathTitle(v)).toBe('One of these paths');
    const html = popup(PEEK, id);
    expect(count(html, 'data-choice=')).toBe(TREES_BY_HIKER.get(id)!.trees.length);
    expect(html).not.toContain('✓');
    expect(html).not.toContain('data-step=');
    expect(html).toContain('VIEW THE TREES');
  });
});
