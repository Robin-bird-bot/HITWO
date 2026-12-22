import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { givePoints, hiker, toNight, trailGame, trailHiker } from '../../engine/test/fixtures';
import { createGame } from '../../engine/newGame';
import { shownProgress } from './partyProgress';
import { trailMap } from './trailMap';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { unlockLevel } from '../../engine';
import { firstStep, levelCards, marked, previewView, stepsToLearn, trailsView } from './trailsView';
import { learnStep } from '../../engine/trails';

describe('the Skill Trails view', () => {
  it('learned, can learn now, and not yet (with the level it needs)', () => {
    const s = givePoints(trailGame(['finn']), 0, 0);
    const view = trailsView(s, hiker(s, 'finn'));
    const leader = view[0]!.steps;
    expect(leader.map((x) => x.state)).toEqual(['learned', 'notYet', 'notYet']);
    expect(leader[1]).toMatchObject({
      needLevel: BALANCE.trails.unlockLevel[2],
      cost: BALANCE.trails.cost.tier2,
    });
    // Another tree's Tier 1: open at any level, for 2 points.
    expect(view[1]!.steps[0]).toMatchObject({ state: 'open', cost: BALANCE.trails.cost.openTree });
  });

  it('by day, Learn waits for night or a station; at night it’s ready', () => {
    let s = givePoints(trailGame(['finn']), 2, 3);
    const day = trailsView(s, hiker(s, 'finn'))[0]!.steps[1]!;
    expect(day).toMatchObject({ state: 'open', reason: 'Learn at night or at a ranger station.' });
    s = givePoints(toNight(s), 2, 3);
    const night = trailsView(s, hiker(s, 'finn'))[0]!.steps[1]!;
    expect(night.reason).toBeUndefined();
    expect(firstStep(trailsView(s, hiker(s, 'finn')))).toBe('finn-leader-t2');
  });

  it('counts the steps a hiker could learn now, for the picker (35, section 7)', () => {
    let s = givePoints(trailGame(['finn']), 2, 3);
    const finn = () => hiker(s, 'finn');
    // By day nothing can be learned, but the picker's planning count says what could.
    expect(stepsToLearn(s, finn())).toBe(0);
    const planned = stepsToLearn(s, finn(), true);
    s = givePoints(toNight(s), 2, 3);
    const ready = trailsView(s, finn())
      .flatMap((t) => t.steps)
      .filter((x) => !x.reason && (x.state === 'open' || x.next));
    expect(stepsToLearn(s, finn())).toBe(ready.length);
    expect(planned).toBe(ready.length);
    expect(ready.length).toBeGreaterThan(0);
    s = givePoints(s, 2, 0);
    expect(stepsToLearn(s, finn())).toBe(0);
  });

  it('a step with levels: its level, the next one and what it costs (26, section 5.1)', () => {
    let s = givePoints(toNight(trailGame([['wyatt', 'wyatt-scout']])), 0, 1);
    let sight = trailsView(s, hiker(s, 'wyatt'))[2]!.steps[0]!;
    // Game Sight has 2 levels since Dec 9 (58, section 7).
    expect(sight).toMatchObject({ state: 'learned', level: 1, levels: 2 });
    expect(sight.next?.cost).toBe(BALANCE.trails.cost.levelByTier[1]);
    expect(sight.next?.step.text).toContain('50%');
    expect(sight.reason).toBeUndefined();
    hiker(s, 'wyatt').trails!.levels = { 'wyatt-scout-t1': 2 };
    s = givePoints(s, 0, 1);
    sight = trailsView(s, hiker(s, 'wyatt'))[2]!.steps[0]!;
    expect(sight.level).toBe(2);
    expect(sight.next).toBeUndefined();
    expect(sight.step.text).toContain('a 50% chance');
  });

  it('marks the parts of an upgrade that changed', () => {
    expect(marked('Moving alone: 50%. Brought along: free.', ['50%', 'free'])).toEqual([
      { text: 'Moving alone: ', changed: false },
      { text: '50%', changed: true },
      { text: '. Brought along: ', changed: false },
      { text: 'free', changed: true },
      { text: '.', changed: false },
    ]);
    expect(marked('Nothing changed.')).toEqual([{ text: 'Nothing changed.', changed: false }]);
  });

  it('the map: three columns above one trailhead, each step higher than the last', () => {
    const m = trailMap(1140, 808);
    expect(m.columns.map((c) => Math.round(c.x))).toEqual([217, 570, 923]);
    for (const c of m.columns) {
      expect(c.nodes).toHaveLength(3);
      expect(c.nodes[0]!.y).toBeGreaterThan(c.nodes[1]!.y);
      expect(c.nodes[1]!.y).toBeGreaterThan(c.nodes[2]!.y);
      expect(c.nodes[0]!.y).toBeLessThan(m.trailhead.y);
    }
    expect(m.join).toBeUndefined();
  });

  it('two paths sit wider apart; a fourth stop sits above the third (48, section 2)', () => {
    const m = trailMap(1140, 808, { columns: 2, tiers: 4 });
    expect(m.columns.map((c) => Math.round(c.x))).toEqual([342, 798]);
    for (const c of m.columns) {
      expect(c.nodes).toHaveLength(4);
      expect(c.paths).toHaveLength(4);
      expect(c.gates).toHaveLength(4);
      for (let k = 1; k < 4; k++) {
        // Room for a badge, its name and its cost between stops.
        expect(c.nodes[k - 1]!.y - c.nodes[k]!.y).toBeGreaterThan(120);
      }
      // The fourth stop stays clear of the path's name.
      expect(c.nodes[3]!.y - 36).toBeGreaterThan(c.nameY + 20);
    }
  });

  it('a shared Tier 4 sits between the two paths, a trail in from each Tier 3', () => {
    const m = trailMap(1140, 808, { columns: 2, tiers: 4, join: true });
    const j = m.join!;
    expect(j.node.x).toBeCloseTo(570);
    expect(j.node.y).toBeCloseTo(m.columns[0]!.nodes[3]!.y);
    m.columns.forEach((c, i) => {
      const from = c.nodes[2]!;
      expect(j.paths[i]!.startsWith(`M${from.x.toFixed(1)} ${from.y.toFixed(1)}`)).toBe(true);
      expect(j.paths[i]!.endsWith(`${j.node.x.toFixed(1)} ${j.node.y.toFixed(1)}`)).toBe(true);
    });
    expect(j.gate.y).toBeGreaterThan(j.node.y);
    expect(j.gate.y).toBeLessThan(m.columns[0]!.nodes[2]!.y);
  });

  it('each trail starts at the trailhead, with a gate spot halfway along each path (Phase 12c)', () => {
    const m = trailMap(1140, 808);
    const start = `M${m.trailhead.x.toFixed(1)} ${m.trailhead.y.toFixed(1)}`;
    for (const c of m.columns) {
      expect(c.paths[0]!.startsWith(start)).toBe(true);
      // Each gate is between the two ends of its path.
      const ends = [m.trailhead, c.nodes[0], c.nodes[1], c.nodes[2]];
      c.gates.forEach((g, k) => {
        expect(g.y).toBeLessThan(ends[k]!.y);
        expect(g.y).toBeGreaterThan(ends[k + 1]!.y);
      });
    }
  });
});

describe('the Paths window, look only (41-phase-12d.md, section 2)', () => {
  it('shows every designed hiker’s paths, nothing learned, Tier I open and the rest behind gates', () => {
    for (const [id, trees] of TREES_BY_HIKER) {
      const view = previewView(id);
      // 3 paths, or 2 (Coco, Boss & Gracie); a path's Tier 4 step makes 4 (48, section 2).
      expect(view).toHaveLength(trees.trees.length);
      for (const t of view) {
        expect(t.steps.length).toBeGreaterThanOrEqual(3);
        expect(t.steps.map((s) => s.state)).toEqual(t.steps.map((_, i) => (i ? 'notYet' : 'open')));
        expect(t.steps.every((s) => s.level === 0)).toBe(true);
        expect(t.steps[0]?.needLevel).toBeUndefined();
        for (const s of t.steps.slice(1)) expect(s.needLevel).toBe(unlockLevel(s.step));
      }
    }
    expect(previewView('nobody')).toEqual([]);
  });
});

describe('every level in the sidebar (42-phase-12e.md, section 11)', () => {
  it('Furrager II learned: its 3 levels, the learned one marked, the next with its cost', () => {
    const s = trailGame([['ellie', 'ellie-scavenger']]);
    learnStep(s, hiker(s, 'ellie'), 'ellie-scavenger-t2');
    learnStep(s, hiker(s, 'ellie'), 'ellie-scavenger-t3');
    const view = trailsView(s, hiker(s, 'ellie'))
      .flatMap((t) => t.steps)
      .find((v) => v.step.id === 'ellie-scavenger-t3')!;
    const cards = levelCards(view);
    expect(cards.map((c) => [c.n, c.chip, c.state])).toEqual([
      [1, '✓ LEARNED', 'learned'],
      // Tier III: 3 points a level (80, section 3).
      [2, 'NEXT · 3 POINTS', 'next'],
      [3, '3 POINTS', 'later'],
    ]);
    // The first level marks everything Furrager II adds; later ones what changed.
    expect(cards[0]?.words.changed).toEqual([
      'Every Fur Ellie gets from scavenging comes with 1 more.',
    ]);
    expect(cards[1]?.words.text).toContain('a 25% chance of 1 more on top');
    expect(cards[1]?.words.changed).toEqual(['25%']);
    // Look only: no chips, nothing learned.
    const look = previewView('ellie')
      .flatMap((t) => t.steps)
      .find((v) => v.step.id === 'ellie-scavenger-t3')!;
    expect(levelCards(look, true).every((c) => !c.chip && c.state !== 'learned')).toBe(true);
  });
});

describe('47 section 15.2: the level boxes’ three looks', () => {
  const furrager = (levels: number) => {
    const s = trailGame([['ellie', 'ellie-scavenger']]);
    const ellie = hiker(s, 'ellie');
    learnStep(s, ellie, 'ellie-scavenger-t2');
    for (let i = 0; i < levels; i++) learnStep(s, ellie, 'ellie-scavenger-t3');
    return trailsView(s, ellie)
      .flatMap((t) => t.steps)
      .find((v) => v.step.id === 'ellie-scavenger-t3')!;
  };

  it('level 2 of 3: learned, learned, next', () => {
    const view = furrager(2);
    expect(view.level).toBe(2);
    expect(levelCards(view).map((c) => [c.state, c.chip])).toEqual([
      ['learned', '✓ LEARNED'],
      ['learned', '✓ LEARNED'],
      ['next', 'NEXT · 3 POINTS'],
    ]);
  });

  it('a step not learned: level 1 is next, the rest later (the Paths window too, with no chips)', () => {
    const view = furrager(0);
    expect(view.level).toBe(0);
    const cards = levelCards(view);
    expect(cards.map((c) => c.state)).toEqual(['next', 'later', 'later']);
    expect(cards[0]?.chip).toMatch(/^NEXT · \d POINTS?$/);
    const look = previewView('ellie')
      .flatMap((t) => t.steps)
      .find((v) => v.step.id === 'ellie-scavenger-t3')!;
    expect(levelCards(look, true).map((c) => [c.state, c.chip])).toEqual([
      ['next', undefined],
      ['later', undefined],
      ['later', undefined],
    ]);
  });

  it('every level learned: nothing next', () => {
    expect(levelCards(furrager(3)).map((c) => c.state)).toEqual(['learned', 'learned', 'learned']);
  });
});

describe('Black Diamond’s start on the Party LV pill (56, section 12)', () => {
  it('shows Level 3 and 6 points from the first turn, not Level 0 until the first night', () => {
    const s = createGame({ seed: 5, hikers: [trailHiker('finn')], difficulty: 'blackDiamond' });
    expect(shownProgress(s)).toMatchObject({ level: 3, points: 6, fill: 0, rolls: 0 });
  });
});

describe('upgrade words follow what the hiker has learned (58, section 11)', () => {
  const M = BALANCE.trails.madeline;
  const xp = (n: number | undefined) => `, ${n} XP for each hiker on her tile`;

  it('Psychologist II reads Psychologist’s level: Level 1’s XP, then Level 3’s', () => {
    const s = trailGame([['madeline', 'madeline-academic']]);
    const madeline = () => hiker(s, 'madeline');
    learnStep(s, madeline(), 'madeline-academic-t2');
    const psychII = () => trailsView(s, madeline())[1]!.steps[1]!;
    expect(psychII().step.text).toContain(xp(M.psychologist.xp[0]));
    expect(psychII().next?.step.text).toContain(xp(M.psychologist.xp[0]));
    // Raised twice, to Level 3: the window, the next level and every level card follow.
    learnStep(s, madeline(), 'madeline-academic-t1');
    learnStep(s, madeline(), 'madeline-academic-t1');
    expect(psychII().step.text).toContain(xp(M.psychologist.xp[2]));
    expect(psychII().next?.step.text).toContain(xp(M.psychologist.xp[2]));
    for (const card of levelCards(psychII())) {
      expect(card.words.text, `level ${card.n}`).toContain(xp(M.psychologist.xp[2]));
    }
    // The look-only Paths window knows no hiker: Level 1's.
    expect(previewView('madeline')[1]!.steps[1]!.step.text).toContain(xp(M.psychologist.xp[0]));
  });
});
