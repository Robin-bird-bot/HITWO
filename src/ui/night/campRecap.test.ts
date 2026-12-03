import { describe, expect, it } from 'vitest';
import { deserialize, serialize } from '../../engine';
import { fixtureGame, hiker, run } from '../../engine/test/fixtures';
import { gainXp, loseXp } from '../../engine/xp';
import { describeLog } from '../log/describeLog';
import { shownProgress } from '../trails/partyProgress';
import { barFills, campTimeline, fillMs, nightStrip, recapPlan } from './campRecap';
import { BALANCE } from '../../config/balance';

const C = BALANCE.ui.overhaul.camp;

/** A day's XP: two lucky scavenges, a craft, one challenge passed by two hikers, a checkpoint. */
function busyDay() {
  const s = structuredClone(fixtureGame());
  const ash = hiker(s, 'ash');
  const birch = hiker(s, 'birch');
  gainXp(s, ash, 2, 'scavenge', 'A lucky draw');
  gainXp(s, ash, 2, 'craft', 'Crafted Trowel');
  gainXp(s, birch, 2, 'scavenge', 'A lucky draw');
  gainXp(s, ash, 3, 'challenge', 'Blisters');
  gainXp(s, birch, 3, 'challenge', 'Blisters');
  gainXp(s, birch, 4, 'checkpoint', 'Reached the checkpoint', { quiet: true });
  return s;
}

describe('the night camp recap (35-ui-overhaul.md, section 7)', () => {
  it('groups the XP since the last recap into lines that add up', () => {
    const plan = recapPlan(busyDay());
    expect(plan.lines.map((l) => [l.text, l.xp])).toEqual([
      ['Scavenged 2 times', 4],
      ['Crafted Trowel', 2],
      ['Passed Blisters', 6],
      ['Reached the checkpoint', 4],
    ]);
    expect(plan.lines.reduce((n, l) => n + l.xp, 0)).toBe(plan.total);
    expect(plan.total).toBe(16);
  });

  it('logs a quiet gain for the recap but leaves it out of the trail log', () => {
    const s = busyDay();
    const quiet = s.log.findLast((e) => e.kind === 'xp');
    expect(quiet).toMatchObject({ kind: 'xp', source: 'checkpoint', quiet: true, xp: 4 });
    expect(describeLog(s).some((l) => l.id === quiet?.id)).toBe(false);
  });

  it('starts from the last recap, and the pill shows the bar as the recap left it', () => {
    let s = run(busyDay(), { type: 'campRecap' });
    expect(recapPlan(s).lines).toEqual([]);
    expect(recapPlan(s).total).toBe(0);
    s = structuredClone(s);
    gainXp(s, hiker(s, 'ash'), 10, 'wonder', 'Blue Pool');
    const plan = recapPlan(s);
    expect(plan.lines.map((l) => [l.text, l.xp])).toEqual([['Found Blue Pool', 10]]);
    // 26 XP is party level 1 (20): the pill still shows level 0, and a roll waiting.
    expect(s.party?.level).toBe(1);
    expect(shownProgress(s)).toMatchObject({ level: 0, points: 0, rolls: 1 });
    expect(plan.levels).toEqual([1]);
    s = run(s, { type: 'campRecap' }, { type: 'debug', op: { kind: 'forceRoll', outcome: 2 } });
    s = run(s, { type: 'rollLevel' });
    expect(shownProgress(s)).toMatchObject({ level: 1, points: 2, rolls: 0 });
  });

  it('counts XP lost as a line, so the lines still add up', () => {
    const s = structuredClone(run(busyDay(), { type: 'campRecap' }));
    gainXp(s, hiker(s, 'ash'), 3, 'challenge', 'Bees');
    loseXp(s, hiker(s, 'ash'), 5);
    const plan = recapPlan(s);
    expect(plan.lines.map((l) => [l.text, l.xp])).toEqual([
      ['Passed Bees', 3],
      ['XP lost', -5],
    ]);
    expect(plan.lines.reduce((n, l) => n + l.xp, 0)).toBe(plan.total);
  });

  it('plays one level-up for one level and two for two, each with its roll', () => {
    for (const [xp, levels] of [
      [25, [1]],
      [55, [1, 2]],
      [12, []],
    ] as const) {
      const s = structuredClone(fixtureGame());
      gainXp(s, hiker(s, 'ash'), xp, 'checkpoint', 'Reached the checkpoint');
      const plan = recapPlan(s);
      const fills = barFills(plan);
      expect(plan.levels).toEqual(levels);
      expect(fills.filter((f) => f.levelUp).map((f) => f.levelUp)).toEqual(levels);
      expect(fills.at(-1)?.to).toBe(xp);
      expect(s.party?.rolls ?? []).toEqual(levels);
      const steps = campTimeline(plan, fills);
      expect(steps.filter((t) => t.sound?.id === 'levelUp')).toHaveLength(levels.length);
      expect(steps.filter((t) => t.kind === 'news')).toHaveLength(levels.length ? 1 : 0);
      // Tier II opens at party level 2.
      expect(plan.opened).toEqual(levels.length === 2 ? [2] : []);
    }
  });

  it('fills one smooth bar per level, with no ticks (36-phase-12b.md, section 5)', () => {
    const plan = { from: { xp: 0, level: 0 }, to: { xp: 100, level: 3 } };
    const fills = barFills(plan);
    // It stops at each level's end, so no level is skipped over.
    expect(fills).toEqual([
      { level: 0, from: 0, to: 20, levelUp: 1 },
      { level: 1, from: 20, to: 50, levelUp: 2 },
      { level: 2, from: 50, to: 90, levelUp: 3 },
      { level: 3, from: 90, to: 100 },
    ]);
    // [70 ms] an XP, at least [0.3 s].
    expect(fillMs(fills[1]!)).toBe(30 * C.fillMsPerXp);
    expect(fillMs({ level: 0, from: 5, to: 6 })).toBe(C.fillMinMs);
    const steps = campTimeline(recapPlan(busyDay()), barFills(plan));
    expect(steps.some((t) => (t.kind as string) === 'tick')).toBe(false);
    expect(steps.some((t) => t.sound?.id === 'xp.gain')).toBe(false);
  });

  it('rolls the nights to tonight first, then the chips, the total and the bar', () => {
    const plan = recapPlan(busyDay());
    const steps = campTimeline(plan, barFills(plan));
    expect(steps.map((t) => t.kind).slice(0, 3)).toEqual(['roll', 'chips', 'today']);
    expect(steps[0]).toMatchObject({ at: C.startMs, sound: { id: 'camp.nightRoll' } });
    const fill = steps.find((t) => t.kind === 'fill');
    expect(fill && fill.at).toBeGreaterThan(steps[2]!.at);
    expect(steps.at(-1)?.kind).toBe('done');
    // Away from the night's end (a level-up after the station): no roll.
    expect(campTimeline(plan, barFills(plan), { night: false })[0]?.kind).toBe('chips');
  });

  it('lands the strip on tonight, with last night and tomorrow either side', () => {
    expect(nightStrip(3)).toMatchObject({ from: 2, to: 3 });
    expect(nightStrip(3).nights).toEqual([1, 2, 3, 4, 5]);
    expect(nightStrip(1)).toMatchObject({ from: 1, to: 1 });
    expect(nightStrip(1).nights[0]).toBe(1);
  });

  it('skips the animation with reduced motion: everything at once, one jingle', () => {
    const s = structuredClone(fixtureGame());
    gainXp(s, hiker(s, 'ash'), 55, 'checkpoint', 'Reached the checkpoint');
    const plan = recapPlan(s);
    const fills = barFills(plan);
    const steps = campTimeline(plan, fills, { reduced: true });
    expect(steps.every((t) => t.at === 0)).toBe(true);
    expect(steps.filter((t) => t.sound).map((t) => t.sound?.id)).toEqual(['levelUp']);
    expect(steps.filter((t) => t.kind === 'levelUp')).toHaveLength(2);
    // The bar jumps to its end.
    expect(steps.find((t) => t.kind === 'fill')).toMatchObject({ index: fills.length - 1, ms: 0 });
    expect(steps.at(-1)?.kind).toBe('done');
  });

  it('keeps the recap mark in the save, and an older save starts it at the bar', () => {
    const s = run(busyDay(), { type: 'campRecap' });
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.party?.recap).toEqual(s.party?.recap);
    const old = JSON.parse(serialize(busyDay())) as Record<string, unknown>;
    old.saveVersion = 25;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && loaded.state.party?.recap).toEqual({
      xp: 16,
      level: 0,
      eventId: loaded.ok ? loaded.state.nextEventId : -1,
    });
  });
});
