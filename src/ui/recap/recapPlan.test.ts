/**
 * The trail recap's plan (80-trail-recap-icon-costs-and-tier-v.md, sections
 * 1.1, 1.3 and 1.7): the recorded map draws as the hike's did, the stack, the
 * moves' times and paths, who gets a line's color, and the camera.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import {
  createGame,
  sectionOfRecord,
  type GameState,
  type TrailMove,
  type TrailRecord,
} from '../../engine';
import { reachTheEnd, run } from '../../engine/test/fixtures';
import { mapGeometry } from '../map/illustrated/geometry';
import { landInput, landKey } from '../map/illustrated/land/input';
import { paletteBandsFor } from '../map/areaLook';
import {
  arrivals,
  hasRecap,
  ledWords,
  partAt,
  pathPoint,
  pathUpTo,
  poseAt,
  recapClock,
  recapLabel,
  recapPlan,
  recapWords,
  stepAt,
  stepPath,
  stepSeconds,
  tilePoint,
  toStage,
  type RecapView,
} from './recapPlan';

const R = BALANCE.ui.recap;
const hike = (seed = 11, difficulty: 'hard' | 'blackDiamond' = 'hard'): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty });

/** The whole party up to the checkpoint, one line at a time, by turns. */
function walkUp(s: GameState, trail: TrailRecord): void {
  const rec = trail.sections.at(-1)!;
  const { section } = s;
  const ids = s.hikers.map((h) => h.id);
  let at = section.trailheadId;
  const goal = section.tiles[section.checkpointId]!.row;
  rec.walked = {};
  rec.visited = [at];
  for (let i = 0; at !== section.checkpointId && i < 40; i++) {
    const row = section.tiles[at]!.row;
    const line = section.lines.find(
      (l) =>
        (l.a === at && section.tiles[l.b]!.row === row + 1) ||
        (l.b === at && section.tiles[l.a]!.row === row + 1),
    )!;
    const to = line.a === at ? line.b : line.a;
    const by = ids[i % ids.length]!;
    trail.moves.push({
      s: rec.index,
      day: rec.day + i,
      phase: (['morning', 'afternoon', 'night'] as const)[i % 3]!,
      by,
      from: at,
      to,
      with: ids.filter((id) => id !== by),
    });
    rec.walked[line.id] = by;
    rec.visited.push(to);
    at = to;
  }
  expect(section.tiles[at]!.row).toBe(goal);
}

/** A record of two sections, each walked up by turns. */
function record(): { s: GameState; trail: TrailRecord } {
  const first = hike();
  const trail = structuredClone(first.trail!);
  walkUp(first, trail);
  const next = run(reachTheEnd(first), { type: 'restAndGo' });
  trail.sections.push(structuredClone(next.trail!.sections[1]!));
  walkUp(next, trail);
  return { s: next, trail };
}

const party = STARTING_PARTY.map((h, i) => ({ id: h.id, name: h.name, color: `#00000${i}` }));
const planOf = (trail: TrailRecord, seed = 11) =>
  recapPlan(trail, party, { seed, biomes: 3, day: 14 });
const VIEW: RecapView = {
  view: { x: 0, y: 0, w: 1600, h: 1000 },
  whole: { x: 0, y: 125, w: 1600, h: 840 },
  end: { x: 60, y: 125, w: 1160, h: 840 },
  minZoom: 0.36,
};

describe('80 §1.1: a recorded section draws as the hike drew it', () => {
  it.each([
    ['hard', 11],
    ['blackDiamond', 5],
  ] as const)('%s: the same tiles, paths and land', (difficulty, seed) => {
    const s = hike(seed, difficulty);
    const back = sectionOfRecord(s.trail!.sections[0]!);
    const at = { runSeed: s.seed, sectionIndex: 0 };
    for (const style of ['classic', 'illustrated'] as const) {
      expect(mapGeometry(back, { style, ...at })).toEqual(mapGeometry(s.section, { style, ...at }));
    }
    const geo = mapGeometry(s.section, { style: 'illustrated', ...at });
    const land = (
      section: GameState['section'],
      paletteBands: ReturnType<typeof paletteBandsFor>,
    ) => landInput(section, geo, { ...at, cellUnits: 4, paletteBands });
    const was = land(s.section, paletteBandsFor(s));
    const now = land(back, s.trail!.sections[0]!.bands);
    expect(landKey(now)).toBe(landKey(was));
    // Not only its fingerprint: everything the land is built from.
    expect(now).toEqual(was);
  });
});

describe('80 §1.3: the plan', () => {
  const { trail } = record();
  const plan = planOf(trail);

  it('stacks the sections bottom to top, [160] apart', () => {
    const [low, up] = plan.cards;
    expect(low!.label).toMatch(/^BIOME 1 · /);
    expect(up!.label).toMatch(/^BIOME 2 · /);
    expect(up!.box.y + up!.box.h).toBeCloseTo(low!.box.y - R.sectionGap);
    expect(plan.box.y).toBeCloseTo(up!.box.y);
    expect(plan.box.h).toBeCloseTo(low!.box.h + up!.box.h + R.sectionGap);
    expect(up!.days).toMatch(/^Days? \d+(–14)?$/);
  });

  it('gives each move one slot, in order, inside the bounds', () => {
    expect(plan.steps).toHaveLength(trail.moves.length);
    for (const [i, step] of plan.steps.entries()) {
      expect(step.dur).toBeGreaterThanOrEqual(R.stepSeconds.min);
      expect(step.dur).toBeLessThanOrEqual(R.stepSeconds.max);
      const prev = plan.steps[i - 1];
      if (!prev) continue;
      // Back to back: a phase with no moves takes no time. A new section waits for the glide.
      const gap = step.card === prev.card ? 0 : R.glideSeconds;
      expect(step.at).toBeCloseTo(prev.at + prev.dur + gap);
    }
    expect(plan.replay).toBeCloseTo(plan.steps.at(-1)!.at + plan.steps.at(-1)!.dur);
    expect(stepSeconds(1)).toBe(R.stepSeconds.max);
    expect(stepSeconds(100)).toBeCloseTo(R.replaySeconds / 100);
    expect(stepSeconds(5000)).toBe(R.stepSeconds.min);
  });

  it('a line keeps its first walker’s color', () => {
    const t = structuredClone(trail);
    const again: TrailMove = { ...t.moves[0]!, by: party[3]!.id, with: [] };
    t.moves.splice(1, 0, { ...again, from: again.to, to: again.from }, again);
    const p = planOf(t);
    const line = p.steps[0]!.legs[0]!.line;
    expect(p.steps[0]!.first).toEqual([line]);
    expect(p.steps[1]!.first).toEqual([]);
    expect(p.steps[1]!.legs).toEqual([{ line, back: !p.steps[0]!.legs[0]!.back }]);
    expect(p.walked[0]![line]).toEqual({ by: t.moves[0]!.by, step: 0 });
    expect(p.led[party[3]!.id]).toBe(planOf(trail).led[party[3]!.id]! + 2);
  });

  it('lines walked before a record that starts late are colored from the start', () => {
    const t = structuredClone(trail);
    t.sections.shift();
    t.moves = t.moves.filter((m) => m.s === 1).slice(3);
    const p = planOf(t);
    const before = Object.values(p.walked[0]!).filter((w) => w.step === -1);
    expect(before).toHaveLength(3);
    // The tokens start where the record first finds them.
    expect(p.starts[0]![party[0]!.id]!.tile).toBe(t.moves[0]!.from);
  });

  it('a longer move walks each line on its way', () => {
    const t = structuredClone(trail);
    const [a, b] = t.moves as [TrailMove, TrailMove];
    const lines = [planOf(t).steps[0]!.legs[0]!.line, planOf(t).steps[1]!.legs[0]!.line];
    t.moves.splice(0, 2, { ...a, to: b.to, via: lines });
    const p = planOf(t);
    expect(p.steps[0]!.legs.map((l) => l.line)).toEqual(lines);
    const path = stepPath(p.cards[0]!, p.steps[0]!, 'illustrated');
    const geo = p.cards[0]!.geo.illustrated;
    expect(path[0]).toEqual(geo.centers[a.from]);
    expect(path.at(-1)).toEqual(geo.centers[b.to]);
  });

  it('a hiker who left isn’t drawn in the sections after they did', () => {
    const t = structuredClone(trail);
    const gone = party[2]!.id;
    for (const m of t.moves) {
      if (m.s === 0) continue;
      m.with = m.with?.filter((id) => id !== gone);
      if (m.by === gone) m.by = party[0]!.id;
    }
    const p = recapPlan(
      t,
      party.map((h) => ({ ...h, left: h.id === gone })),
      { seed: 11, biomes: 3, day: 14 },
    );
    expect(p.starts[0]![gone]).toBeDefined();
    expect(p.starts[1]![gone]).toBeUndefined();
    expect(p.starts[1]![party[0]!.id]).toBeDefined();
  });

  it('walks a path by its length, either way', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 30 },
    ];
    expect(pathPoint(pts, 0.25)).toEqual({ x: 10, y: 0 });
    expect(pathPoint(pts, 1)).toEqual({ x: 10, y: 30 });
    expect(pathUpTo(pts, 0.5)).toEqual([pts[0], pts[1], { x: 10, y: 10 }]);
  });
});

describe('80 §1.3: the clock and the camera', () => {
  const { trail } = record();
  const plan = planOf(trail);
  const clock = recapClock(plan);

  it('runs out, in, the moves, back, and ends', () => {
    expect(partAt(clock, 0)).toBe('out');
    expect(partAt(clock, clock.in)).toBe('in');
    expect(partAt(clock, clock.replay + 1)).toBe('replay');
    expect(partAt(clock, clock.back)).toBe('back');
    expect(partAt(clock, clock.end)).toBe('end');
    expect(clock.back - clock.replay - R.holdSeconds).toBeCloseTo(plan.replay);
  });

  it('opens at the map’s own zoom on where the hike ended, and pulls out to every biome', () => {
    const open = poseAt(plan, clock, 0, VIEW);
    expect(open).toMatchObject({ zoom: 1, ...plan.end });
    const last = plan.cards.at(-1)!;
    expect(plan.end).toEqual(tilePoint(last, last.section.checkpointId, 'illustrated'));
    for (const t of [clock.out, clock.end]) {
      const pose = poseAt(plan, clock, t, VIEW);
      const a = toStage(pose, { x: plan.box.x, y: plan.box.y }, VIEW.view);
      const b = toStage(
        pose,
        { x: plan.box.x + plan.box.w, y: plan.box.y + plan.box.h },
        VIEW.view,
      );
      expect(a.y).toBeGreaterThanOrEqual(124.9);
      expect(b.y).toBeLessThanOrEqual(965.1);
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(1600);
    }
  });

  it('a section fills about [80]% of the height while its moves play', () => {
    const pose = poseAt(plan, clock, clock.replay + 0.1, VIEW);
    expect(pose.zoom * plan.cards[0]!.box.h).toBeCloseTo(1000 * R.sectionZoom, 0);
    const [, second] = arrivals(plan);
    const later = poseAt(plan, clock, clock.replay + second! + 0.1, VIEW);
    const { box } = plan.cards[1]!;
    expect(later.y).toBeCloseTo(box.y + box.h / 2);
  });

  it('never jumps: every part meets the next', () => {
    let was = poseAt(plan, clock, 0, VIEW);
    for (let t = 1 / 60; t < clock.end + 0.1; t += 1 / 60) {
      const now = poseAt(plan, clock, t, VIEW);
      const far = Math.hypot(now.x - was.x, now.y - was.y) * now.zoom;
      expect(far).toBeLessThan(90);
      expect(Math.abs(Math.log(now.zoom / was.zoom))).toBeLessThan(0.15);
      was = now;
    }
  });

  it('a Black Diamond trail is followed, not shrunk: its zoom stays readable', () => {
    const s = hike(5, 'blackDiamond');
    const t = structuredClone(s.trail!);
    walkUp(s, t);
    const p = recapPlan(t, party, { seed: 5, biomes: 1, day: 9 });
    expect(p.cards[0]!.label).toBe('BLACK DIAMOND · THE NIGHTMARE LANDS');
    const c = recapClock(p);
    const early = poseAt(p, c, c.replay + 0.05, VIEW);
    const late = poseAt(p, c, c.replay + p.replay - 0.05, VIEW);
    expect(early.zoom).toBe(VIEW.minZoom);
    expect(late.y).toBeLessThan(early.y - 500);
  });

  it('finds the move playing at any moment', () => {
    expect(stepAt(plan, -1)).toBe(-1);
    for (const [i, s] of plan.steps.entries()) expect(stepAt(plan, s.at + s.dur / 2)).toBe(i);
    expect(stepAt(plan, plan.replay + 5)).toBe(plan.steps.length - 1);
  });
});

describe('80 §1.3: the words', () => {
  it('labels, the title and the key', () => {
    const rec = hike().trail!.sections[0]!;
    expect(recapLabel({ ...rec, biome: 'meadow' }, 3)).toBe('BIOME 1 · MEADOW');
    const loop = {
      ...rec,
      index: 2,
      bands: [{ fromRow: 0, palette: 'nightmare-blaze' as const }],
    };
    expect(recapLabel(loop, 1)).toBe('LOOP 2 · THE BLAZE');
    expect(recapWords(3, 14)).toBe('3 biomes · 14 days');
    expect(recapWords(1, 1)).toBe('1 biome · 1 day');
    expect(ledWords(14)).toBe('led 14 steps');
    expect(ledWords(1)).toBe('led 1 step');
  });

  it('a hike with no record, or no moves, has no recap', () => {
    expect(hasRecap(undefined)).toBe(false);
    expect(hasRecap(hike().trail)).toBe(false);
    expect(hasRecap(record().trail)).toBe(true);
  });
});
