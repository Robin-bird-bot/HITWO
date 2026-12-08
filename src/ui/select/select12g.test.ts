/**
 * Hiker select's rows (44-phase-12g.md, test 4): one row per category, the
 * circle strip with its × and +, SHOW LOCKED, and the sidebar. The scrolling
 * itself was checked in the browser; here are the rows, counts and rules.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ROSTER } from '../../content/roster';
import type { StorageLike } from '../../store/autosave';
import { HikerSelect } from './HikerSelect';
import css from './HikerSelect.module.css?raw';
import {
  groupWord,
  HIDDEN_GROUPS,
  HIKER_GROUP,
  listHikers,
  ONE_CARD_PER_PATH,
  pickCount,
  rowInView,
  SHOW_LOCKED,
  toggleHidden,
} from './sorting';

const screen = () =>
  renderToStaticMarkup(createElement(HikerSelect, { onStart: () => {}, onBack: () => {} }));
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at) + 1);
};
const LOCKED = new Set(ROSTER.filter((h) => h.wip).map((h) => h.id));

afterEach(() => {
  HIKER_GROUP.set('class');
  ONE_CARD_PER_PATH.set('off');
  HIDDEN_GROUPS.set('{}');
  SHOW_LOCKED.set('on');
});

describe('44 test 4: hiker select', () => {
  it('with GROUP BY on, each category is one row that scrolls sideways', () => {
    const html = screen();
    const { groups } = listHikers(ROSTER, { order: 'unlock', group: 'class', perPath: false });
    // One row (and no grid) for each group.
    expect(html.match(/class="_rowWrap_/g)).toHaveLength(groups.length);
    expect(html).not.toContain('class="_grid_');
    expect(html).toMatch(/aria-label="Scroll Leader right"/);
    expect(rule('.row')).toMatch(/overflow-x: auto/);
    expect(rule('.row')).toMatch(/scroll-snap-type: x proximity/);
    expect(rule('.row')).toMatch(/scrollbar-color: #e9b44c/);
    expect(BALANCE.ui.selectRows.arrowShare).toBe(0.8);
    // The rows leave room for the sidebar.
    expect(rule('.rowWrap')).toMatch(/width: calc\(1520px - 66px\)/);
  });

  it('GROUP BY None keeps the grid, with no strip and no sidebar', () => {
    HIKER_GROUP.set('none');
    const html = screen();
    expect(html).toContain('class="_grid_');
    expect(html).not.toContain('_rowWrap_');
    expect(html).not.toContain('Back to the top');
  });

  it('each chip is a circle, a banner and a count of its row’s cards', () => {
    ONE_CARD_PER_PATH.set('on');
    const { categories, groups } = listHikers(ROSTER, {
      order: 'unlock',
      group: 'class',
      perPath: true,
    });
    for (const c of categories) {
      const g = groups.find((x) => x.key === c.key);
      expect(c.cards, c.key).toBe(g?.cards.length);
    }
    const html = screen();
    const leader = categories.find((c) => c.key === 'leader')!;
    expect(html).toMatch(
      new RegExp(`data-cat="leader"[^]*?_catCount_[^"]*">${leader.cards}</span>`),
    );
    expect(html).toContain('_catCircle_');
    expect(html).toMatch(/_catBanner_[^"]*">LEADER</);
    expect(rule('.catCircle')).toMatch(/width: 66px/);
    expect(html).toContain(
      'Click a category to go to its row. Press × to hide a row, + to bring it back.',
    );
  });

  it('× hides a row (its chip greys, the × turns +) and + brings it back', () => {
    HIDDEN_GROUPS.set(toggleHidden('{}', 'class', 'leader'));
    const html = screen();
    expect(html).not.toContain('data-group="leader"');
    expect(html).toMatch(/data-hidden="true" data-cat="leader"/);
    expect(html).toContain('aria-label="Show Leader"');
    expect(html).toMatch(/aria-label="Show Leader"[^>]*>\+</);
    expect(html).toMatch(/aria-label="Hide Follower"[^>]*>×</);
    expect(css).toMatch(/\.cat\[data-hidden\] \.catHide \{\n {2}background: #e9b44c;/);
    HIDDEN_GROUPS.set(toggleHidden(HIDDEN_GROUPS.get(), 'class', 'leader'));
    expect(screen()).toContain('data-group="leader"');
  });

  it('SHOW LOCKED off leaves no locked card anywhere, and is remembered', () => {
    SHOW_LOCKED.set('off');
    const html = screen();
    for (const id of LOCKED) expect(html).not.toContain(`data-lift-key="leader/${id}"`);
    const { groups, categories } = listHikers(ROSTER, {
      order: 'unlock',
      group: 'morale',
      perPath: false,
      showLocked: false,
    });
    expect(groups.flatMap((g) => g.cards).some((c) => c.hiker.wip)).toBe(false);
    expect(categories.every((c) => c.locked === 0)).toBe(true);
    // "Not set yet" had only locked hikers: it goes.
    expect(categories.some((c) => c.key === 'none')).toBe(false);
    // Without keys, only the ten starters are open (49, section 3.1; 55, section 12).
    const lockedCount = ROSTER.length - 10;
    expect(html).toContain(`10 to pick from, ${lockedCount} locked (hidden)`);
    expect(pickCount(ROSTER)).not.toContain('(hidden)');
    // Remembered on the device, on at first.
    const store = (value: string | null): StorageLike => ({
      getItem: () => value,
      setItem: () => {},
      removeItem: () => {},
    });
    expect(SHOW_LOCKED.read(store(null))).toBe('on');
    expect(SHOW_LOCKED.read(store('off'))).toBe('off');
  });

  it('the sidebar: the row in view is the last whose top is above 40%, with its tag; ▲ TOP', () => {
    expect(BALANCE.ui.selectRows.inViewShare).toBe(0.4);
    expect(rowInView([-500, -100, 150, 600], 200)).toBe(2);
    expect(rowInView([300, 900], 200)).toBe(0);
    expect(rowInView([-900, -300], 200)).toBe(1);
    expect(groupWord('class')).toBe('CLASS');
    expect(groupWord('morale')).toBe('MORALE');
    const html = screen();
    expect(html).toMatch(/<aside class="_side_[^"]*"[^>]*><h4>CLASS<\/h4>/);
    expect(html).toContain('aria-label="Go to Leader"');
    expect(html).toMatch(/_sideTag_[^"]*">LEADER <small>· \d+<\/small>/);
    expect(html).toContain('<b>▲</b>TOP');
    // Hidden until the strip scrolls away; slides in when on.
    expect(rule('.side')).toMatch(/opacity: 0/);
    expect(rule('.side[data-on]')).toMatch(/opacity: 1/);
    expect(rule('.side li[data-here] i')).toMatch(/scale\(1\.18\)/);
  });
});
