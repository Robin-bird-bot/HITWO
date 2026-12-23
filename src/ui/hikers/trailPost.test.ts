/**
 * The Trail Post cards and their shine (43-phase-12f.md, tests 1–3). There's
 * no DOM here, so the hover and the press are checked through the markup, the
 * stylesheet and the drag's own rule.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ROSTER } from '../../content/roster';
import { addWipHiker, NEW_HIKER } from '../../content/wipHiker.testkit';
import { startsDrag } from '../drag/drag';
import { toggleStart } from '../select/selection';
import { cardArtFor, cardFor, DESIGNED, stepReadout } from './cardData';
import { HikerCard, Reading } from './HikerCard';
import css from './HikerCard.module.css?raw';
import { inkOn, stampDark, stampLight, stampOf } from './stampLook';

const html = (props: Parameters<typeof HikerCard>[0]) =>
  renderToStaticMarkup(createElement(HikerCard, props));
/** The rule for a selector in the card's stylesheet. */
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf('}', at));
};

describe('43 test 1: the Trail Post front', () => {
  it('no tree picked: the stamp drifts through all three colors', () => {
    const finn = cardFor('finn');
    const out = html({ hikerId: 'finn' });
    expect(out).toMatch(/class="_eng_[^"]*" data-drift="true"/);
    const colors = (finn?.paths ?? []).map((p) => p.color);
    expect(colors).toHaveLength(3);
    colors.forEach((c, i) => {
      expect(out).toContain(`--d${i + 1}:${stampDark(c)}`);
      expect(out).toContain(`--l${i + 1}:${stampLight(c)}`);
    });
  });

  it('picking a tab sets the stamp to that path’s color; picking it again unpicks', () => {
    const follower = cardFor('finn')?.paths.find((p) => p.id === 'finn-follower');
    expect(follower).toBeDefined();
    const out = html({
      hikerId: 'finn',
      noFlip: true,
      pick: { start: 'finn-follower', onPick: () => {} },
    });
    expect(out).toContain(`--sc:${follower?.color};--scd:${stampDark(follower?.color ?? '')}`);
    expect(out).not.toMatch(/_eng_[^"]*" data-drift/);
    // The selection screen's tab: the same tab again unpicks.
    const once = toggleStart({}, 'finn', 'finn-follower');
    expect(once).toEqual({ finn: 'finn-follower' });
    expect(toggleStart(once, 'finn', 'finn-leader')).toEqual({ finn: 'finn-leader' });
    expect(toggleStart(once, 'finn', 'finn-follower')).toEqual({});
  });

  it('the stamp colors: mixed toward #1E1A2A and the paper; dark words on a light color', () => {
    expect(stampDark('#FFFFFF')).toBe('#a19fa6');
    expect(stampOf(['#DC3B44', '#E8806A', '#93A33A'], 1)).toEqual({
      drift: false,
      color: '#E8806A',
      dark: stampDark('#E8806A'),
    });
    expect(stampOf(['#DC3B44', '#E8806A', '#93A33A'], undefined).drift).toBe(true);
    expect(inkOn('#F0AB35')).toBe('#2B2520');
    expect(inkOn('#3A7752')).toBe('#FFFFFF');
  });

  it('the species mark is the family’s own FamilyMark, with no label', () => {
    for (const id of ['finn', 'wyatt', 'mom']) {
      const c = cardFor(id);
      const out = html({ hikerId: id });
      expect(out).toContain(`/assets/cards/family/${c?.baseFamily}.png`);
    }
    expect(html({ hikerId: 'finn' })).not.toMatch(/_sp_[^>]*>[^<]*DOG/);
  });

  it('the morale pill shows its rule only on hover or focus', () => {
    const out = html({ hikerId: 'finn' });
    expect(out).not.toContain('role="tooltip"');
    expect(out).not.toContain('EXTROVERT MORALE');
    // It can take focus, so the keyboard can read it too.
    expect(out).toMatch(/class="_mor_[^"]*"[^>]*tabindex="0"/);
  });

  it('each hiker gets their background art from the table; everyone else in turn', () => {
    const file = (id: string) => cardArtFor(id).src.split('/').pop();
    expect(['finn', 'wyatt', 'pearl'].map(file)).toEqual(Array(3).fill('forest-mist.webp'));
    expect(['ellie', 'scarlet', 'grandpaWink'].map(file)).toEqual(
      Array(3).fill('sunset-hills.webp'),
    );
    expect(['mom', 'duke', 'grandpaSherman'].map(file)).toEqual(
      Array(3).fill('mountain-range.webp'),
    );
    expect(['gdog', 'cody', 'brutus'].map(file)).toEqual(Array(3).fill('mirror-pines.webp'));
    // The mountain range sits at 75%.
    expect(cardArtFor('mom').y).toBe('75%');
    expect(cardFor('finn')?.cardArt).toEqual(cardArtFor('finn'));
    // Everyone has one.
    for (const h of ROSTER) expect(cardArtFor(h.id).src, h.id).toMatch(/\.webp$/);
    expect(DESIGNED.length).toBeGreaterThan(0);
  });

  it('a locked hiker: a flat grey stamp, no tabs, no morale and no postmark', () => {
    addWipHiker();
    const out = html({ hikerId: NEW_HIKER });
    expect(out).toContain('--sc:#55524C');
    expect(out).not.toContain('_tabs_');
    expect(out).not.toContain('_mor_');
    expect(out).not.toContain('OREGON');
  });
});

describe('43 test 2: the back’s reading panel', () => {
  it('a step with 3 levels reads as 3 sections with 2 rules between them', () => {
    const found = cardFor('mom')
      ?.trees?.flatMap((t) => t.steps)
      .find((st) => st.levels === 3);
    expect(found).toBeDefined();
    const readout = stepReadout('mom', found?.stepId ?? '');
    expect(readout?.levels).toHaveLength(3);
    const out = renderToStaticMarkup(
      createElement(Reading, { readout, color: '#8A6A3E', empty: '' }),
    );
    expect(out.match(/class="_lv_[^"]*"/g)).toHaveLength(3);
    expect(out.match(/<s>LEVEL \d<\/s>/g)).toEqual([
      '<s>LEVEL 1</s>',
      '<s>LEVEL 2</s>',
      '<s>LEVEL 3</s>',
    ]);
    // A dashed rule between sections: on every one but the first.
    expect(rule('.lv + .lv')).toMatch(/border-top: 1px dashed/);
    // The panel takes a pastel of the trait's color (44-phase-12g.md, section 2).
    expect(out).toContain('data-on="true"');
    expect(out).toContain('--rbg:#8A6A3E');
    // The meta line has no level count: the sections show it.
    expect(out).not.toMatch(/\d levels?</);
  });
});

describe('43 test 3: clicks still work, and the shine is only for hover and moves', () => {
  it('a press that doesn’t move is a click; one that moves 7 px starts a drag', () => {
    expect(startsDrag(0, 0)).toBe(false);
    expect(startsDrag(3, 3)).toBe(false);
    expect(startsDrag(7, 0)).toBe(true);
    expect(startsDrag(0, -7)).toBe(true);
  });

  it('a spot’s path tabs let the press through, so a moving press can lift the card', () => {
    const out = html({
      hikerId: 'finn',
      noFlip: true,
      pick: { start: undefined, onPick: () => {}, urge: true },
    });
    expect(out.match(/role="radio"/g)).toHaveLength(3);
    // Until a start is picked, a spot's tabs ask for one.
    expect(out).toMatch(/role="radiogroup"[^>]*data-picking="true"/);
  });

  it('on the back, only the face toward the player takes clicks', () => {
    expect(css).toMatch(
      /\.flipper\[data-flipped\] \.front,\s*\.flipper:not\(\[data-flipped\]\) \.back \{\s*pointer-events: none;/,
    );
    const turned = html({ hikerId: 'wyatt', turn: 180, onPress: () => {} });
    expect(turned).toMatch(/class="_front_[^"]*" aria-hidden="true"/);
    expect(turned).toContain('Rain Lover: read it');
  });

  it('a card at rest has no shine; hovering fades it in, the back at 70%', () => {
    expect(rule('.glint')).toContain('opacity: var(--go, 0)');
    expect(html({ hikerId: 'finn' })).not.toContain('--go');
    expect(BALANCE.ui.trailPost.shine.hover).toBe(0.8);
    expect(rule('.gum .glint')).toContain(
      `calc(var(--go, 0) * ${BALANCE.ui.trailPost.shine.back})`,
    );
    // The sweep runs across the whole panel when a card is picked up or dropped.
    expect(css).toContain('[data-sweep] .glint {');
    // Under reduced motion there's none.
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.glint \{\s*display: none;/);
  });
});
