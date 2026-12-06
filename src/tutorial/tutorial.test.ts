/**
 * The tutorial (49-tutorial-gallery-and-rewards.md, section 9): the script,
 * running it, its setups, SKIP, its targets, and that nothing is saved.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { LESSONS } from '../content/tutorial';
import type { TutBox } from '../content/tutorial/types';
import { applyAction, validateAction } from '../engine';
import { adjacentTileIds } from '../engine/map';
import { createGameStore } from '../store/gameStore';
import { createPassStore } from '../store/passStore';
import { memoryStorage } from '../store/test/memoryStorage';
import { fillNumbers, tokensIn, TUT_NUMBERS } from './numbers';
import {
  advance,
  back,
  boxAt,
  canBack,
  dotsOf,
  hear,
  jump,
  next,
  nextLesson,
  skip,
  startRun,
  subAt,
  type TutRun,
  actionsOf,
} from './run';
import { baseGame, quietTrail, runSetup, SETUPS, TUT_PARTY } from './setups';
import { skipAction } from './skip';
import { resolveTargets } from './targets';

const allBoxes = (): { where: string; box: TutBox }[] =>
  LESSONS.flatMap((l) =>
    l.subsections.flatMap((s) =>
      s.steps.flatMap((st, i) =>
        st.map((box, j) => ({ where: `${s.id} step ${i + 1}.${j + 1}`, box })),
      ),
    ),
  );

/** Runs to the end of the run, pressing NEXT and hearing what each box waits for. */
function playThrough(run: TutRun, limit = 500): TutRun {
  let r = run;
  for (let i = 0; i < limit && !r.end; i++) {
    const b = boxAt(LESSONS, r);
    const w = b.wait;
    r =
      !w || w.kind === 'next'
        ? next(LESSONS, r)
        : hear(
            LESSONS,
            r,
            w.kind === 'action'
              ? { kind: 'action', action: actionsOf(w)[0]!, ...(w.hiker ? { hiker: w.hiker } : {}) }
              : { kind: 'event', event: w.event, ...(w.hiker ? { hiker: w.hiker } : {}) },
          );
  }
  return r;
}

/**
 * Steps the run until `done`. Fails instead of looping forever when a step
 * doesn't move it (NEXT on a box that waits for something else) or it runs long.
 */
function stepUntil(
  run: TutRun,
  done: (r: TutRun) => boolean,
  step: (r: TutRun) => TutRun,
  limit = 500,
): TutRun {
  let r = run;
  for (let i = 0; !done(r); i++) {
    const n = step(r);
    if (n === r || i >= limit) throw new Error(`stuck at ${JSON.stringify(r.pos)}`);
    r = n;
  }
  return r;
}

describe('the script', () => {
  it('lessons are numbered in order with the game text’s names and lines', () => {
    expect(LESSONS.map((l) => l.n)).toEqual(LESSONS.map((_, i) => i + 1));
    expect(LESSONS.map((l) => `${l.name}: ${l.line}`)).toEqual([
      'Getting Started: Passes, slots, picking your party and packing.',
      'Goals: How to reach the summit, and how your hike is scored.',
      'The Screen: What each part of the screen is for.',
      'Movement: Moving your hikers, alone or together.',
      'Actions: Scavenging, crafting, eating, items and rest.',
      'Bars and Conditions: Energy, Appetite, Morale, injuries and conditions.',
      'Challenges and Opportunities: Cards, tiers, minigames and rewards.',
      'Night and Weather: Night events, keeping watch and the weather.',
      'Traits and Leveling Up: XP, levels, Skill Trails and abilities.',
      'Ranger Stations: Caps, and what to buy.',
    ]);
    // The ids the Tutorials window's icons are keyed by (look.ts).
    expect(LESSONS.map((l) => l.id)).toEqual([
      'getting-started',
      'goals',
      'screen',
      'movement',
      'actions',
      'bars',
      'challenges',
      'night',
      'leveling',
      'stations',
    ]);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });

  it('subsections are numbered within their lesson, each with steps and a known setup', () => {
    for (const l of LESSONS) {
      l.subsections.forEach((s, i) => {
        expect(s.id).toBe(`${l.n}.${i + 1}`);
        expect(s.steps.length).toBeGreaterThan(0);
        for (const st of s.steps) expect(st.length).toBeGreaterThan(0);
        expect(SETUPS[s.setup], `${s.id}'s setup`).toBeDefined();
        expect(runSetup(s.setup).screen).toBe(s.screen);
      });
    }
  });

  it('every number is a token filled from balance.ts', () => {
    for (const { where, box } of allBoxes()) {
      for (const t of tokensIn(box.text)) expect(TUT_NUMBERS[t], `${where}: {${t}}`).toBeDefined();
      // A number written out would go stale: they're all tokens.
      expect(box.text.replace(/\{[a-zA-Z.]+\}/g, ''), where).not.toMatch(/\d/);
    }
    expect(fillNumbers('Each move costs {move.appetite} Appetite.')).toBe(
      `Each move costs ${BALANCE.lines.baseAppetite.normal} Appetite.`,
    );
    expect(fillNumbers('{nope}')).toBe('{nope}');
  });

  it('player text has no square brackets or code words, and only boxes that wait for something done have no NEXT', () => {
    for (const { where, box } of allBoxes()) {
      expect(box.text, where).not.toMatch(/[[\]]|trigger|proc\b|on use/i);
      // A box that waits for a game action names its hiker or any hiker; an event box says what to do.
      if (box.wait && box.wait.kind !== 'next') expect(box.targets?.length, where).toBeTruthy();
    }
  });

  it('every target is on a screen: a data-tut in the source, or one worked out from the game', () => {
    const src = Object.values(
      import.meta.glob<string>(['../**/*.tsx', '!../**/*.test.tsx'], {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
    ).join('\n');
    // Ids that come from a template: data-tut={`token-${h.id}`}.
    const templates = [...src.matchAll(/data-tut=\{`([a-z-]*)\$\{/g)].map((m) => m[1]!);
    const fixed = new Set([...src.matchAll(/data-tut="([a-z-]+)"/g)].map((m) => m[1]!));
    // Props that become a data-tut (tut="unlock-ask").
    for (const m of src.matchAll(/\btut="([a-z-]+)"/g)) fixed.add(m[1]!);
    for (const { where, box } of allBoxes()) {
      for (const id of box.targets ?? []) {
        if (/^(next-tiles|line):/.test(id)) continue;
        const ok =
          fixed.has(id) ||
          templates.some((t) => t && id.startsWith(t)) ||
          // The bars: data-tut={`${b.stat}-${h.id}`}.
          /^(energy|appetite|morale|stuffing)-[a-zA-Z]+$/.test(id);
        expect(ok, `${where}: "${id}"`).toBe(true);
      }
    }
    // The panels: data-tut={`panel-${id}`} with id="turn" and id="log".
    expect(src).toMatch(/<Panel[\s\S]{0,40}id="turn"/);
    expect(src).toMatch(/<Panel[\s\S]{0,40}id="log"/);
  });
});

describe('running it (sections 9.4 and 9.5)', () => {
  it('Full Tutorial plays every lesson in order and ends on the last box', () => {
    const end = playThrough(startRun(null));
    expect(end.end).toBe('all');
    expect(end.finished).toEqual(LESSONS.map((l) => l.id));
  });

  it('a single lesson ends on its own, and NEXT LESSON starts the one after', () => {
    const end = playThrough(startRun(1));
    expect(end.end).toBe('lesson');
    expect(end.finished).toEqual(['goals']);
    const after = nextLesson(LESSONS, end);
    expect(after).toMatchObject({
      end: null,
      only: 2,
      pos: { lesson: 2, sub: 0, step: 0, box: 0 },
    });
    expect(after.setupKey).toBeGreaterThan(end.setupKey);
  });

  it('NEXT only moves a box that waits for it; what it waits for moves the rest', () => {
    // 1.2's flip: a box that waits for a card to be flipped.
    let r = jump(startRun(null), 0, 1);
    r = stepUntil(
      r,
      (x) => !!boxAt(LESSONS, x).wait,
      (x) => next(LESSONS, x),
    );
    const at = r.pos;
    expect(next(LESSONS, r).pos).toEqual(at);
    expect(hear(LESSONS, r, { kind: 'event', event: 'placeHiker' }).pos).toEqual(at);
    expect(hear(LESSONS, r, { kind: 'event', event: 'flipCard', hiker: 'mom' }).pos).not.toEqual(
      at,
    );
    // SKIP THIS STEP moves it on too; it does nothing on a NEXT box.
    expect(skip(LESSONS, r).pos).not.toEqual(at);
    expect(skip(LESSONS, startRun(null))).toEqual(startRun(null));
  });

  it('a wait for one hiker ignores the others (Movement: three moves by Wyatt)', () => {
    let r = jump(startRun(null), 3, 1);
    expect(boxAt(LESSONS, r).wait).toEqual({ kind: 'action', action: 'move', hiker: 'wyatt' });
    expect(hear(LESSONS, r, { kind: 'action', action: 'move', hiker: 'mom' })).toBe(r);
    for (let i = 0; i < 3; i++) {
      expect(dotsOf(LESSONS, r)).toEqual({ count: 3, at: i });
      r = hear(LESSONS, r, { kind: 'action', action: 'move', hiker: 'wyatt' });
    }
    expect(subAt(LESSONS, r).id).toBe('4.3');
  });

  it('a box that takes a list moves on for any of them (Rest: Sleep or SLEEP ALL)', () => {
    const at = (id: string): TutRun => {
      const r = stepUntil(
        startRun(null),
        (x) => subAt(LESSONS, x).id === id,
        (x) => advance(LESSONS, x),
      );
      // advance, not next: a box may wait for an event first (7.5 waits for the card to open).
      return stepUntil(
        r,
        (x) => boxAt(LESSONS, x).wait?.kind === 'action',
        (x) => advance(LESSONS, x),
      );
    };
    const rest = at('5.7');
    expect(hear(LESSONS, rest, { kind: 'action', action: 'keepWatch' })).toBe(rest);
    for (const action of ['sleep', 'sleepAll'] as const) {
      expect(hear(LESSONS, rest, { kind: 'action', action, hiker: 'mom' }).pos).not.toEqual(
        rest.pos,
      );
    }
    const opp = at('7.5');
    expect(hear(LESSONS, opp, { kind: 'action', action: 'closeOpportunity' }).pos).not.toEqual(
      opp.pos,
    );
  });

  it('a new subsection runs its setup again; BACK passes over boxes already done', () => {
    let r = startRun(null);
    expect(canBack(r)).toBe(false);
    const key = r.setupKey;
    const s1 = LESSONS[0]!.subsections[0]!.steps.flat().length;
    for (let i = 0; i < s1; i++) r = advance(LESSONS, r);
    expect(subAt(LESSONS, r).id).toBe('1.2');
    expect(r.setupKey).toBe(key + 1);
    // Back from a subsection's first box: the start of the one before, built again.
    const b = back(LESSONS, r);
    expect(b.pos).toEqual({ lesson: 0, sub: 0, step: 0, box: 0 });
    expect(b.setupKey).toBe(r.setupKey + 1);
    // From the box after the flip, BACK passes over the flip to the last NEXT box before it.
    let f = jump(startRun(null), 0, 1);
    f = stepUntil(
      f,
      (x) => !!boxAt(LESSONS, x).wait,
      (x) => next(LESSONS, x),
    );
    const flipAt = f.pos;
    f = hear(LESSONS, f, { kind: 'event', event: 'flipCard' });
    const b2 = back(LESSONS, f);
    expect(b2.pos).not.toEqual(flipAt);
    expect(b2.pos).toEqual({ lesson: 0, sub: 1, step: 0, box: 2 });
    expect(b2.setupKey).toBe(f.setupKey);
  });

  it('a subsection that carries on keeps the screen when reached in order, not by a jump', () => {
    // 4.1 picks Wyatt; 4.2 moves him; 4.3 shows what it cost.
    let r = jump(startRun(null), 3, 0);
    const key = r.setupKey;
    r = hear(LESSONS, r, { kind: 'event', event: 'selectHiker', hiker: 'wyatt' });
    expect(subAt(LESSONS, r).id).toBe('4.2');
    expect(r.setupKey).toBe(key);
    for (let i = 0; i < 3; i++)
      r = hear(LESSONS, r, { kind: 'action', action: 'move', hiker: 'wyatt' });
    expect(subAt(LESSONS, r).id).toBe('4.3');
    expect(r.setupKey).toBe(key);
    // 4.4 starts fresh (everyone on the trailhead, Mom's wheel).
    r = stepUntil(
      r,
      (x) => subAt(LESSONS, x).id !== '4.3',
      (x) => next(LESSONS, x),
    );
    expect(r.setupKey).toBe(key + 1);
    // A jump always builds.
    expect(jump(r, 3, 1).setupKey).toBe(r.setupKey + 1);
  });

  it('the rail jumps anywhere, forward or back, in a single-lesson run too', () => {
    const r = jump(startRun(0), 3, 2);
    expect(r.pos).toEqual({ lesson: 3, sub: 2, step: 0, box: 0 });
    expect(r.only).toBe(0);
    expect(jump(r, 0, 0).pos).toEqual({ lesson: 0, sub: 0, step: 0, box: 0 });
  });
});

describe('setups (section 9.3)', () => {
  it('every setup builds from scratch, the same every time', () => {
    for (const name of Object.keys(SETUPS)) {
      const a = runSetup(name);
      const b = runSetup(name);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
    expect(() => runSetup('nope')).toThrow();
  });

  it('the party: Mom, Wyatt, Finn and Ellie in the Meadow, Day 1 Morning, full bars', () => {
    const s = baseGame();
    expect(s.hikers.map((h) => h.id)).toEqual([...TUT_PARTY]);
    expect(s.section.biome).toBe('meadow');
    expect(s.day).toBe(1);
    expect(s.phase).toBe('morning');
    for (const h of s.hikers) {
      expect(h.tileId).toBe(s.section.trailheadId);
      expect(h.stats).toMatchObject(BALANCE.stats.start);
    }
  });

  it('a quiet trail opens nothing when a hiker moves', () => {
    const s = quietTrail(baseGame());
    for (const t of Object.values(s.section.tiles)) {
      if (t.id === s.section.trailheadId || t.id === s.section.checkpointId) continue;
      expect(t.special ?? null).toBeNull();
      expect(t.revealedCard).toBeUndefined();
    }
    const to = adjacentTileIds(s.section, s.section.trailheadId)[0]!;
    const after = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: to });
    expect(after.challenge).toBeUndefined();
    expect(after.scavenge).toBeFalsy();
  });

  it('“acted”: everyone has acted, so ending the phase is the next step', () => {
    const s = runSetup('acted');
    if (s.screen !== 'game') throw new Error('a game');
    expect(s.state.hikers.every((h) => h.acted)).toBe(true);
    expect(validateAction(s.state, { type: 'endPhase' })).toBeNull();
  });
});

describe('targets and SKIP THIS STEP', () => {
  it('next-tiles and line are worked out from where the hiker stands', () => {
    const s = quietTrail(baseGame());
    const near = adjacentTileIds(s.section, s.section.trailheadId).map((t) => `tile-${t}`);
    expect(resolveTargets(['map', 'next-tiles:wyatt'], s)).toEqual(['map', ...near]);
    const [line] = resolveTargets(['line:wyatt'], s);
    expect(line).toMatch(/^line-/);
    expect(resolveTargets(['next-tiles:wyatt'], null)).toEqual([]);
  });

  it('SKIP does a move, a Move All or the end of the phase the game allows', () => {
    const s = quietTrail(baseGame());
    const move = skipAction({ kind: 'action', action: 'move', hiker: 'wyatt' }, s);
    expect(move).toMatchObject({ type: 'move', hikerId: 'wyatt' });
    expect(validateAction(s, move!)).toBeNull();
    const all = skipAction({ kind: 'action', action: 'moveAll' }, s);
    expect(all?.type).toBe('moveAll');
    expect(validateAction(s, all!)).toBeNull();
    const acted = runSetup('acted');
    if (acted.screen !== 'game') throw new Error('a game');
    expect(skipAction({ kind: 'action', action: 'endPhase' }, acted.state)).toEqual({
      type: 'endPhase',
    });
    // Something done on a screen: nothing to dispatch, the box just moves on.
    expect(skipAction({ kind: 'event', event: 'flipCard' }, s)).toBeNull();
  });

  it('every game action a lesson waits for can be done in its setup, and SKIP does the ones it can', () => {
    // Done on a screen first (a deal, a minigame, a recap): SKIP just moves on.
    const onScreen = new Set([
      'scavengeTake',
      'craftTake',
      'move',
      'resolveMinigameChallenge',
      'resolveMinigameOpportunity',
      'closeOpportunity',
      'endPhase',
      'rollLevel',
    ]);
    for (const l of LESSONS.slice(4)) {
      for (const s of l.subsections) {
        const made = runSetup(s.setup);
        if (made.screen !== 'game') throw new Error(`${s.id}: a game`);
        let state = made.state;
        for (const box of s.steps.flat()) {
          const w = box.wait;
          if (w?.kind !== 'action') continue;
          const action = skipAction(w, state);
          if (actionsOf(w).every((a) => onScreen.has(a)) && !action) continue;
          expect(action, `${s.id}: ${actionsOf(w).join(' or ')}`).not.toBeNull();
          expect(actionsOf(w)).toContain(action!.type);
          if (w.hiker && 'hikerId' in action!) expect(action.hikerId).toBe(w.hiker);
          expect(validateAction(state, action!), s.id).toBeNull();
          state = applyAction(state, action!);
        }
      }
    }
  });
});

describe('nothing is saved (section 9.3)', () => {
  it('a sandbox game saves nothing and leaves the pass alone; the store still hears its actions', () => {
    const storage = memoryStorage();
    const passes = createPassStore({
      storage,
      now: () => '2026-12-05T20:00:00.000Z',
      rand: () => 0.5,
    });
    const made = passes.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error(made.error);
    const id = made.pass.id;
    const game = createGameStore({ storage, hooks: passes.gameHooks });
    // A real hike in Slot 1 first.
    game.open(id, 0);
    game.newGame(baseGame());
    const before = new Map(storage.data);
    const was = passes.getSnapshot().list.passes.find((p) => p.id === id)!;
    const heard: string[] = [];
    const off = game.listen((a) => heard.push(a.type));
    game.play(quietTrail(baseGame()));
    expect(game.where()).toBeNull();
    const to = adjacentTileIds(baseGame().section, baseGame().section.trailheadId)[0]!;
    expect(game.dispatch({ type: 'move', hikerId: 'wyatt', toTileId: to }).ok).toBe(true);
    expect(game.dispatch({ type: 'endPhase' }).ok).toBe(true);
    expect(heard).toEqual(['move', 'endPhase']);
    expect(new Map(storage.data)).toEqual(before);
    // Finishing a lesson is the one change to the pass.
    passes.finishLesson(id, 'movement');
    passes.finishLesson(id, 'movement');
    const after = passes.getSnapshot().list.passes.find((p) => p.id === id)!;
    expect(after.record.tutorials).toEqual(['movement']);
    expect({ ...after.record, tutorials: [] }).toEqual({ ...was.record, tutorials: [] });
    off();
    // Opening a slot again ends the sandbox: it saves as before.
    game.open(id, 0);
    expect(game.where()).toEqual({ passId: id, slot: 0 });
  });
});
