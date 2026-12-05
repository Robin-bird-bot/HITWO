/**
 * Phase 12g's cards (44-phase-12g.md, tests 1 to 3): the lifted card's
 * sides, the back in rows per path, and the list cards' trait tooltips and
 * picks. The tests run without a browser: what a point on the card is, what
 * the cards draw and their rules; the clicks themselves were checked in the
 * browser.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { toggleStart } from '../select/selection';
import { NOT_A_SIDE, turnSideAt } from '../select/liftSides';
import selectSource from '../select/HikerSelect.tsx?raw';
import selectCss from '../select/HikerSelect.module.css?raw';
import { cardFor, pathTipFor } from './cardData';
import { HikerCard, Reading } from './HikerCard';
import css from './HikerCard.module.css?raw';
import globalCss from '../../styles/global.css?raw';

const html = (props: Parameters<typeof HikerCard>[0]) =>
  renderToStaticMarkup(createElement(HikerCard, props));
const rule = (source: string, selector: string) => {
  const at = source.indexOf(`${selector} {`);
  return at < 0 ? '' : source.slice(at, source.indexOf('}', at) + 1);
};
/** A point on the card: on nothing, or on one of the card's own buttons. */
const onCard = { closest: () => null };
const onButton = { closest: (sel: string) => (sel === NOT_A_SIDE ? ({} as Element) : null) };
const SHARE = BALANCE.ui.cardLift.side.share;

describe('44 test 1: the lifted card turns by its sides', () => {
  it('the outer 25% of either side turns it that way; the middle does nothing', () => {
    expect(SHARE).toBe(0.25);
    expect(turnSideAt(onCard, 0.05, SHARE)).toBe('left');
    expect(turnSideAt(onCard, 0.24, SHARE)).toBe('left');
    expect(turnSideAt(onCard, 0.5, SHARE)).toBeNull();
    expect(turnSideAt(onCard, 0.26, SHARE)).toBeNull();
    expect(turnSideAt(onCard, 0.74, SHARE)).toBeNull();
    expect(turnSideAt(onCard, 0.76, SHARE)).toBe('right');
    expect(turnSideAt(onCard, 0.99, SHARE)).toBe('right');
  });

  it('on a trait tab, a stamp or the morale chip the side does nothing', () => {
    expect(turnSideAt(onButton, 0.05, SHARE)).toBeNull();
    expect(turnSideAt(onButton, 0.95, SHARE)).toBeNull();
    // Each of those marks itself, front and back.
    const front = html({ hikerId: 'finn', turn: 0, pick: { start: undefined, onPick: () => {} } });
    expect(front.match(/data-trait="finn-/g)).toHaveLength(3);
    expect(front).toContain('data-morale="true"');
    const back = html({ hikerId: 'finn', side: 'back' });
    expect(back.match(/data-step="finn-/g)).toHaveLength(9);
    expect(NOT_A_SIDE).toBe('[data-trait], [data-step], [data-morale]');
  });

  it('a round arrow and a soft cream light on the side; the hint says how', () => {
    expect(BALANCE.ui.cardLift.side).toMatchObject({ arrowPx: 40, light: 0.38, fadeSec: 0.15 });
    expect(rule(selectCss, '.turnArrow')).toMatch(/border-radius: 50%/);
    expect(rule(selectCss, '.turnArrow')).toMatch(/background: #f7f1e3/);
    expect(rule(selectCss, ".sideLight[data-at='left']")).toMatch(
      /rgba\(255, 248, 220, var\(--light\)\), transparent/,
    );
    expect(rule(selectCss, '.liftCard')).toMatch(/cursor: default/);
    expect(selectSource).toContain(
      'Click the card’s left or right side to turn it over · click outside it to put it back',
    );
  });
});

describe('44 test 2: the back, one row per path', () => {
  it('3 rows of a badge and 3 steps, in the card’s path order', () => {
    const out = html({ hikerId: 'mom', side: 'back' });
    const trees = cardFor('mom')?.trees ?? [];
    const rows = [...out.matchAll(/data-tree="([^"]+)"/g)].map((m) => m[1]);
    expect(rows).toEqual(trees.map((t) => t.id));
    for (const t of trees) {
      const row = out.slice(out.indexOf(`data-tree="${t.id}"`));
      // The badge first: its class name, then the 3 steps.
      expect(row).toMatch(/_pathBadge_[^"]*"><i>/);
      for (const st of t.steps) expect(row).toContain(`data-step="${st.stepId}"`);
    }
    expect(rule(css, '.prow')).toMatch(/grid-template-columns: 50px repeat\(3, minmax\(0, 1fr\)\)/);
    expect(rule(css, '.pathBadge i')).toMatch(/width: 30px/);
    // No START tag on the back any more.
    expect(css).not.toContain("content: 'START'");
  });

  it('the stamps are pastel: 20% tint, 30% hovered, 36% picked with a dark rim', () => {
    expect(rule(css, '.mini')).toMatch(/color-mix\(in srgb, var\(--pc\) 20%, #f7f1e3\)/);
    expect(rule(css, '.mini')).toMatch(/inset 0 0 0 1\.5px color-mix\(in srgb, var\(--pc\) 55%/);
    expect(rule(css, '.mini:hover')).toMatch(/var\(--pc\) 30%/);
    expect(rule(css, '.mini[data-on]')).toMatch(/var\(--pc\) 36%/);
    expect(rule(css, '.mini[data-on]')).toMatch(/inset 0 0 0 2\.5px/);
  });

  it('reading a step tints the panel: 30% of its color, a 2 px dark rim, dark words', () => {
    const out = renderToStaticMarkup(
      createElement(Reading, {
        readout: { name: 'Dog Mom', meta: 'Support Path · Tier I · Always on', levels: [] },
        color: '#F0AB35',
        empty: '',
      }),
    );
    expect(out).toContain('data-on="true"');
    expect(out).toContain('--rbg:#F0AB35');
    const on = rule(css, '.read[data-on]');
    expect(on).toMatch(/color-mix\(in srgb, var\(--rbg\) 30%, #f7f1e3\)/);
    expect(on).toMatch(/inset 0 0 0 2px/);
    expect(on).toMatch(/color: #2b2520/);
    // LEVEL tags: cream on the class color's dark.
    expect(rule(css, '.lv s')).toMatch(/color: #f7f1e3/);
  });
});

describe('44 test 3: the list cards’ traits', () => {
  it('hovering a tab reads its Tier I step: caps line, name, Level 1, and what a click does', () => {
    const finn = cardFor('finn');
    const leader = finn?.paths.find((p) => p.id === 'finn-leader');
    expect(leader).toBeDefined();
    const tip = pathTipFor('finn', leader!, false);
    expect(tip?.caps).toBe('LEADER PATH · STEP 1 · TURN ON OR OFF');
    expect(tip?.name).toBe('Leash Puller');
    expect(tip?.words.kind).toBe('toggle');
    expect(tip?.how).toBe('CLICK TO PICK THIS PATH');
    expect(pathTipFor('finn', leader!, true)?.how).toBe('PICKED · CLICK TO UNPICK');
    // A step with uses says them.
    const usable = cardFor('wyatt')?.paths.find((p) => p.id === 'wyatt-daredevil');
    expect(pathTipFor('wyatt', usable!, false)?.caps).toBe(
      'CHALLENGER PATH · STEP 1 · USE · 1 PER SECTION',
    );
    expect(BALANCE.ui.trailPost.tip.delaySec).toBe(0.15);
    // A cream box with a rim in the class color and a pointer down to the tab.
    expect(rule(css, '.pathTip')).toMatch(/inset 0 0 0 2px var\(--pc\)/);
    expect(rule(css, '.pathTip::after')).toMatch(/border-top-color: var\(--pc\)/);
  });

  it('a list card’s tabs are buttons that pick, without the spots’ glow', () => {
    const out = html({
      hikerId: 'finn',
      tips: true,
      onPress: () => {},
      pick: { start: undefined, onPick: () => {} },
    });
    expect(out.match(/role="radio"/g)).toHaveLength(3);
    expect(out).not.toContain('data-picking');
  });

  it('clicking a tab picks that path, and the picked one again unpicks it', () => {
    const picked = toggleStart({}, 'finn', 'finn-leader');
    expect(picked).toEqual({ finn: 'finn-leader' });
    expect(toggleStart(picked, 'finn', 'finn-follower')).toEqual({ finn: 'finn-follower' });
    expect(toggleStart(picked, 'finn', 'finn-leader')).toEqual({});
    // The stamp takes the picked path's color.
    const out = html({ hikerId: 'finn', pick: { start: 'finn-leader', onPick: () => {} } });
    expect(out).toContain('--sc:#DC3B44');
    expect(out).toMatch(/aria-checked="true"[^>]*data-trait="finn-leader"/);
  });
});

describe('44 section 5: no highlighted text', () => {
  it('nothing selects but text fields', () => {
    expect(rule(globalCss, 'body')).toMatch(/user-select: none/);
    expect(globalCss).toMatch(
      /input,\ntextarea,\n\[contenteditable\] \{\n {2}-webkit-user-select: text;/,
    );
  });
});
