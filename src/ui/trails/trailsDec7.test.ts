/**
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, sections 26, 27, 31
 * and 32), on screen: Pepper's and Goldie's steps in Skill Trails, Golden
 * Crafter's pop-up and its types, a level's cost on its button, the plush
 * rules line, and Shifty II's farther tiles on the map.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { FAMILIES } from '../../content/families';
import { givePoints, hiker, place, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameEvent } from '../../engine/types';
import { moveTargets } from '../game/movePlan';
import { HikerCard } from '../hikers/HikerCard';
import { cardFor } from '../hikers/cardData';
import { PathsWindow } from '../select/PathsWindow';
import { RolledPopup, SkillTrails, TrailsBody } from './SkillTrails';
import { NAME_PX, nameSize, trailMap } from './trailMap';
import { previewView, trailsView } from './trailsView';

const noop = () => {};
const RULE = FAMILIES.plush.rules!;

describe('Pepper and Goldie in Skill Trails', () => {
  it('the Paths window before a hike: their paths, 4 steps each, Shifty’s icon, else the class glyphs', () => {
    const pepper = previewView('pepper');
    expect(pepper.map((t) => t.tree.name)).toEqual(['Trekker Path', 'Hardy Path']);
    expect(pepper.map((t) => t.steps.map((s) => s.step.name))).toEqual([
      ['Shifty', 'Shifty II', 'Hidden', 'Teleport'],
      ['Troublemaker', 'Troublemaker II', 'Always Awake', 'Always Awake II'],
    ]);
    // Shifty and Shifty II find shifty.png by name (76, section 5.4).
    expect(pepper.flatMap((t) => t.steps.map((s) => s.look.glyph))).toEqual([
      undefined,
      undefined,
      ...Array(2).fill('trekker'),
      ...Array(4).fill('hardy'),
    ]);
    // Hidden is a switch; Teleport a use.
    expect(pepper[0]!.steps[2]!.look.shape).toBe('square');
    const goldie = previewView('goldie');
    expect(goldie.map((t) => t.tree.name)).toEqual(['Support Path', 'Crafter Path']);
    expect(goldie[1]!.steps.map((s) => s.step.name)).toEqual([
      'Golden Crafter',
      'Golden Crafter II',
      'Super Golden Crafter',
      'Super Golden Crafter II',
    ]);
  });

  it('Golden Crafter lists the types Goldie has; nothing before the first', () => {
    const s = trailGame([['goldie', 'goldie-support']]);
    const crafter = () => trailsView(s, hiker(s, 'goldie'))[1]!.steps;
    expect(crafter()[0]!.note).toBeUndefined();
    const g = trailGame([['goldie', 'goldie-crafter']], { seed: 4 });
    const h = hiker(g, 'goldie');
    learnStep(g, h, 'goldie-crafter-t1');
    const rolled = h.trails?.rolled?.['goldie-crafter-t1'] ?? [];
    expect(rolled).toHaveLength(2);
    const words: Record<string, string> = {
      tool: 'Tools',
      clothes: 'Clothes',
      food: 'Food',
      shelter: 'Shelter',
    };
    const steps = trailsView(g, h)[1]!.steps;
    const want = `Tier II: ${rolled.map((t) => words[t]).join(', ')}`;
    expect(steps[0]!.note).toBe(want);
    // Golden Crafter II shows Golden Crafter's types too.
    expect(steps[1]!.note).toBe(want);
  });

  it('a level shows its own cost on its button: LEVEL 3 · 2 POINTS', () => {
    let s = trailGame([['goldie', 'goldie-crafter']]);
    s = toNight(s);
    givePoints(s, 0, 9);
    // The Crafter Path alone, so its learned Tier I is the step picked.
    const html = () =>
      renderToStaticMarkup(
        createElement(TrailsBody, {
          view: [trailsView(s, hiker(s, 'goldie'))[1]!],
          width: 1440,
          height: 800,
          onLearn: noop,
          hikerName: 'Goldie',
        }),
      );
    expect(html()).toContain('LEVEL 2 · 1 POINT<');
    learnStep(s, hiker(s, 'goldie'), 'goldie-crafter-t1');
    expect(html()).toContain('LEVEL 3 · 2 POINTS');
    learnStep(s, hiker(s, 'goldie'), 'goldie-crafter-t1');
    expect(html()).toContain('LEVEL 4 · 3 POINTS');
    // And the types he has, under the levels.
    expect(html()).toMatch(/Tier II: \w+, \w+, \w+</);
  });

  it('the pop-up on buying a level: “Golden Crafter: Goldie crafts Food at Tier II!”', () => {
    const s = trailGame([['goldie', 'goldie-crafter']]);
    const event = s.log.findLast(
      (e): e is Extract<GameEvent, { kind: 'trait' }> & { popup: { bold: string } } =>
        e.kind === 'trait' && !!e.popup,
    )!;
    const out = renderToStaticMarkup(createElement(RolledPopup, { event, onOk: noop }));
    const type = event.popup.bold;
    expect(out).toContain(`Golden Crafter: Goldie crafts <b>${type}</b> at Tier II!`);
    expect(out).toContain('>OK</button>');
  });
});

describe('the plush rules line (55, section 27)', () => {
  it('on the card’s back and in the Paths window, for a plush only', () => {
    expect(cardFor('pepper')?.familyRule).toBe(RULE);
    expect(cardFor('goldie')?.familyRule).toBe(RULE);
    expect(cardFor('finn')?.familyRule).toBeUndefined();
    const back = renderToStaticMarkup(
      createElement(HikerCard, { hikerId: 'goldie', side: 'back' }),
    );
    expect(back).toContain(RULE);
    const paths = renderToStaticMarkup(
      createElement(PathsWindow, {
        hikerId: 'pepper',
        order: ['pepper', 'goldie'],
        onShow: noop,
        onClose: noop,
      }),
    );
    expect(paths).toContain(`Plush: ${RULE}`);
  });
});

describe('a plush at Very low Stuffing (56-custom-black-diamond-and-shop.md, section 24)', () => {
  it('Skill Trails says TRAITS OFF under its name; above 5, it doesn’t', () => {
    const s = trailGame([['pepper', 'pepper-trekker'], 'gdog']);
    const html = () =>
      renderToStaticMarkup(
        createElement(SkillTrails, {
          state: s,
          hikerId: 'pepper',
          onPickHiker: noop,
          onAction: () => true,
          onClose: noop,
        }),
      );
    const LINE = 'TRAITS OFF · STUFFING 5 OR LESS';
    expect(html()).not.toContain(LINE);
    hiker(s, 'pepper').stats.energy = hiker(s, 'pepper').stats.appetite = BALANCE.plush.veryLow;
    expect(html()).toContain(LINE);
    hiker(s, 'pepper').stats.energy = hiker(s, 'pepper').stats.appetite = BALANCE.plush.veryLow + 1;
    expect(html()).not.toContain(LINE);
  });
});

describe('Shifty II on the map', () => {
  it('the tiles 2 lines away glow for his Move, not for a Move All', () => {
    const s = trailGame([['pepper', 'pepper-trekker'], 'gdog']);
    learnStep(s, hiker(s, 'pepper'), 'pepper-trekker-t2');
    place(s, 'pepper', 'L');
    place(s, 'gdog', 'R');
    const targets = moveTargets(s, hiker(s, 'pepper'), { kind: 'move' });
    expect(targets.map((t) => t.tileId).sort()).toEqual(['C', 'M', 'R', 'T']);
    expect(targets.find((t) => t.tileId === 'R')?.reason).toBeNull();
    expect(targets.find((t) => t.tileId === 'C')?.reason).toBe(
      'Pepper can’t check in alone. Someone has to bring them.',
    );
    const all = moveTargets(s, hiker(s, 'gdog'), { kind: 'moveAll', bring: [] });
    expect(all.map((t) => t.tileId).sort()).toEqual(['C', 'M', 'T']);
  });
});

describe('the paths’ names fit between them (55, section 30)', () => {
  it('Graduate Mom’s three long names shrink to fit; shorter ones stay full size', () => {
    // About the Paths window's map.
    const three = trailMap(810, 700, { columns: 3, tiers: 3 });
    const mom = previewView('graduateMom').map((t) => t.tree.name);
    expect(mom).toEqual(['Academic Path', 'Moneymaker Path', 'Packer Path']);
    const px = nameSize(three, mom);
    expect(px).toBeLessThan(NAME_PX);
    expect(px).toBeGreaterThanOrEqual(24);
    // The longest, at about 0.56 em a letter, fits between its neighbours.
    const gap = three.columns[1]!.x - three.columns[0]!.x;
    expect('Moneymaker Path'.length * 0.56 * px).toBeLessThan(gap);

    expect(
      nameSize(
        three,
        previewView('mindy').map((t) => t.tree.name),
      ),
    ).toBe(NAME_PX);
    const two = trailMap(810, 700, { columns: 2, tiers: 4 });
    expect(
      nameSize(
        two,
        previewView('pepper').map((t) => t.tree.name),
      ),
    ).toBe(NAME_PX);
  });
});
