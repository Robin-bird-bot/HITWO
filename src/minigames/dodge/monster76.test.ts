/**
 * The Woods Monster's fire and rune circles
 * (docs/design/76-daily-paths-geocache-and-gallery.md, section 9): both go
 * by the challenge's tier. Fire reaches the far wall in two waves from
 * opposite sides, with safe columns and fair starts; rune circles take a
 * color by tier, never blue with red, and blue's inside is the only safe
 * spot when its fire comes.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { pool, weightAt, ANIMAL_IDS } from './animals';
import { dodgeBot } from './bot';
import {
  blueShape,
  FIRE,
  fireColumns,
  flameHeight,
  flameShapes,
  RITUAL,
  rollRuneColors,
  runeCount,
  runeWeights,
  type FlamePart,
  type RitualPart,
  type RuneStarPart,
} from './attacks/monster';
import { edges, type Box } from './geometry';
import { rulesFor } from './library';
import { newDodge, partSpeed, partsPush, step, type DodgeState } from './logic';
import { touches, type Point } from './shapes';
import type { AttackCtx, Part, World } from './types';

const D = BALANCE.minigames.dodge;
const F = D.fire;
const RI = D.ritual;
const FOUR = ['finn', 'mom', 'ellie', 'wyatt'];
const DT = 1 / 60;

/** A monster game at a tier with only one attack, lives to spare. */
const game = (tier: Tier, attack: 'fire' | 'ritual', seed = 7) =>
  newDodge({ animal: 'monster', tier, attack, lives: 99, lengthSec: 60 }, FOUR, seed);

/** An attack's start, by hand: the game's box, the sprite where asked. */
function ctxFor(s: DodgeState, pos: Point, seed: number): AttackCtx {
  let id = 1000;
  return {
    level: 3,
    easy: false,
    time: 0,
    box: s.box,
    pos,
    rng: seedRng(seed),
    speed: 1,
    round: 1,
    nextId: () => id++,
    tweak: {},
    state: s,
  };
}

/** A world at a time, for a part's rules. */
const worldAt = (s: DodgeState, time: number, pos: Point, parts: readonly Part[] = []): World => {
  let id = 5000;
  return {
    time,
    dt: DT,
    level: 3,
    easy: false,
    box: s.box,
    pos,
    aim: pos,
    sprites: [pos],
    rng: seedRng(1),
    nextId: () => id++,
    parts,
  };
};

const flamesOf = (parts: readonly Part[]) =>
  parts.filter((p): p is FlamePart => p.kind === 'flame');
const ritualsOf = (parts: readonly Part[]) =>
  parts.filter((p): p is RitualPart => p.kind === 'ritual');

/** Which column a flame is in, and how many columns there are. */
const columnOf = (p: FlamePart) => {
  const n = Math.round(F.width / p.uw);
  return { n, col: Math.round(p.u * n - 0.5) };
};

describe('76 §9.1: the Woods Monster’s fire', () => {
  it('splits the box into the tier’s columns and leaves the tier’s safe columns', () => {
    for (const tier of TIERS) {
      const s = game(tier, 'fire');
      for (let seed = 1; seed <= 40; seed++) {
        const flames = flamesOf(FIRE.start(ctxFor(s, { x: s.box.cx, y: s.box.cy }, seed)).parts);
        const { n } = columnOf(flames[0]!);
        const [lo, hi] = fireColumns(tier);
        expect(n).toBeGreaterThanOrEqual(lo);
        expect(n).toBeLessThanOrEqual(hi);
        const burning = new Set(flames.map((p) => columnOf(p).col));
        expect(burning.size).toBe(flames.length);
        expect(n - burning.size).toBe(F.safe[tier - 1]);
      }
    }
    expect(fireColumns(1)).toEqual(F.columns.low);
    expect(fireColumns(3)).toEqual(F.columns.high);
  });

  it('comes in two waves: from the ceiling, then from the floor once that has sunk (82, section 1.5)', () => {
    for (const tier of TIERS) {
      const s = game(tier, 'fire');
      for (let seed = 1; seed <= 20; seed++) {
        const flames = flamesOf(FIRE.start(ctxFor(s, { x: s.box.cx, y: s.box.cy }, seed)).parts);
        const one = flames.filter((p) => p.wave === 1);
        const two = flames.filter((p) => p.wave === 2);
        expect(one.length).toBeGreaterThan(0);
        expect(two.length).toBeGreaterThan(0);
        expect(one.every((p) => p.ceiling)).toBe(true);
        expect(two.some((p) => p.ceiling)).toBe(false);
        const sinks = one[0]!.activeAt + F.riseSec + F.flickerSec;
        expect(two[0]!.activeAt).toBeCloseTo(sinks + F.sinkSec + F.waveGapSec[tier - 1]!);
        // Never both at once: wave 1 is gone when wave 2 rises.
        for (const p of one) expect(flameShapes(p, s.box, two[0]!.activeAt)).toEqual([]);
        // Wave 2's "!" is dim until wave 1 starts sinking.
        for (const p of one) expect(p.brightAt).toBe(p.warnAt);
        for (const p of two) expect(p.brightAt).toBeCloseTo(sinks);
      }
    }
  });

  it('reaches the far wall: full width for 75% of its length, then to its tip', () => {
    const s = game(3, 'fire');
    const flames = flamesOf(FIRE.start(ctxFor(s, { x: s.box.cx, y: s.box.cy }, 3)).parts);
    const e = edges(s.box);
    for (const p of flames) {
      const t = p.activeAt + p.riseSec + 0.1;
      expect(flameHeight(p, s.box, t)).toBeCloseTo(s.box.h);
      const [rect, tri] = flameShapes(p, s.box, t);
      if (rect?.kind !== 'rect' || tri?.kind !== 'triangle') throw new Error('a rect and a tip');
      expect(rect.h).toBeCloseTo(s.box.h * F.fullFor);
      const tip = tri.points[2];
      expect(tip.y).toBeCloseTo(p.ceiling ? e.bottom : e.top);
      // Nothing before it rises.
      expect(flameShapes(p, s.box, p.activeAt)).toEqual([]);
    }
  });

  it('is fair: the sprite’s column waits for wave 2, and a safe column is near', () => {
    for (const tier of TIERS) {
      const s = game(tier, 'fire');
      const e = edges(s.box);
      for (let seed = 1; seed <= 60; seed++) {
        const x = e.left + 4 + ((seed * 37) % (s.box.w - 8));
        const pos = { x, y: s.box.cy };
        const flames = flamesOf(FIRE.start(ctxFor(s, pos, seed)).parts);
        const { n } = columnOf(flames[0]!);
        const colW = s.box.w / n;
        const burning = new Set(flames.map((p) => columnOf(p).col));
        const safe = Array.from({ length: n }, (_, c) => c).filter((c) => !burning.has(c));
        expect(safe.some((c) => Math.abs(e.left + (c + 0.5) * colW - x) <= F.reachToSafe)).toBe(
          true,
        );
        // Standing still, wave 1 never touches the sprite.
        for (const p of flames.filter((f) => f.wave === 1)) {
          const t = p.activeAt + p.riseSec + 0.1;
          expect(flameShapes(p, s.box, t).some((sh) => touches(sh, pos, D.hitRadius))).toBe(false);
        }
      }
    }
  });

  it('can always be dodged: walking to the nearest safe column takes no hit', () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 12; seed++) {
        let s = game(tier, 'fire', seed);
        let target: number | null = null;
        const start = { ...s.hits };
        for (let i = 0; i < 60 * 5; i++) {
          const flames = flamesOf(s.parts);
          if (target === null && flames.length) {
            const { n } = columnOf(flames[0]!);
            const e = edges(s.box);
            const colW = s.box.w / n;
            const burning = new Set(flames.map((p) => columnOf(p).col));
            const mids = Array.from({ length: n }, (_, c) => c)
              .filter((c) => !burning.has(c))
              .map((c) => e.left + (c + 0.5) * colW);
            target = mids.reduce((a, b) => (Math.abs(b - s.pos.x) < Math.abs(a - s.pos.x) ? b : a));
          }
          const dx = target === null ? 0 : target - s.pos.x;
          s = step(s, DT, { x: Math.abs(dx) < 0.5 ? 0 : Math.sign(dx), y: 0 });
          // One round of fire is enough.
          if (target !== null && !flamesOf(s.parts).length) break;
        }
        expect(target).not.toBeNull();
        expect(s.hits).toEqual(start);
      }
    }
  });
});

describe('76 §9.2: rune circles', () => {
  it('takes its colors by tier', () => {
    const colors = (tier: Tier) => new Set(runeWeights(tier).map((w) => w.item));
    expect([...colors(1)]).toEqual(['purple']);
    expect([...colors(2)].sort()).toEqual(['purple', 'red']);
    for (const tier of [3, 4, 5] as const) {
      expect([...colors(tier)].sort()).toEqual(['blue', 'orange', 'purple', 'red', 'yellow']);
    }
    // Rolled over many games, each tier shows only its colors (and all of them).
    for (const tier of TIERS) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 200; seed++) {
        for (const c of rollRuneColors(seedRng(seed), tier, 1)) seen.add(c);
      }
      expect([...seen].sort()).toEqual([...colors(tier)].sort());
    }
  });

  it('makes more than one from Tier III, each a different color, never blue with red', () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 200; seed++) {
        const rng = seedRng(seed);
        const n = runeCount(rng, tier);
        const range = RI.count[tier] ?? [1, 1];
        expect(n).toBeGreaterThanOrEqual(range[0]);
        expect(n).toBeLessThanOrEqual(range[1]);
        const colors = rollRuneColors(rng, tier, n);
        expect(new Set(colors).size).toBe(colors.length);
        expect(colors.includes('blue') && colors.includes('red')).toBe(false);
      }
    }
  });

  it('puts the first around the sprite and the others apart, in the tier’s size', () => {
    for (const tier of TIERS) {
      const s = game(tier, 'ritual');
      for (let seed = 1; seed <= 40; seed++) {
        const pos = { x: s.box.cx - 20, y: s.box.cy };
        const circles = ritualsOf(RITUAL.start(ctxFor(s, pos, seed)).parts);
        expect(circles.length).toBeGreaterThan(0);
        // In the full box, Tier V's two or three all fit.
        if (tier === 5) expect(circles.length).toBeGreaterThanOrEqual(2);
        expect(circles[0]!.cx).toBeCloseTo(pos.x);
        expect(circles[0]!.cy).toBeCloseTo(pos.y);
        for (const c of circles) expect(c.r).toBe(RI.radius[tier - 1]);
        for (let i = 0; i < circles.length; i++) {
          for (let j = i + 1; j < circles.length; j++) {
            const a = circles[i]!;
            const b = circles[j]!;
            expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThanOrEqual(
              a.r + b.r + RI.apart - 1e-9,
            );
          }
        }
        const colors = circles.map((c) => c.color);
        expect(colors.includes('blue') && colors.includes('red')).toBe(false);
      }
    }
  });

  it('blue: only its inside is safe when its fire comes', () => {
    const s = game(3, 'ritual');
    const box: Box = s.box;
    const blue: RitualPart = {
      kind: 'ritual',
      id: 1,
      round: 1,
      warnAt: 0,
      activeAt: 1.2,
      cx: box.cx + 10,
      cy: box.cy,
      r: RI.radius[2],
      runes: RI.runes,
      color: 'blue',
      bangAt: 4,
      flamesAt: 5,
      endAt: 5 + RI.blue.inSec + RI.blue.burnSec,
    };
    const rules = rulesFor(blue);
    const at = (t: number, pos: Point) =>
      rules.shapes(blue, worldAt(s, t, pos), t).some((sh) => touches(sh, pos, D.hitRadius));
    const inside = { x: blue.cx, y: blue.cy };
    const e = edges(box);
    // Before its fire: nothing hits; once it burns: everywhere but inside.
    expect(at(4.5, { x: e.left + 5, y: e.top + 5 })).toBe(false);
    const burning = 5 + RI.blue.inSec + 0.1;
    expect(at(burning, inside)).toBe(false);
    let outside = 0;
    for (let x = e.left + 2; x <= e.right - 2; x += 4) {
      for (let y = e.top + 2; y <= e.bottom - 2; y += 4) {
        const d = Math.hypot(x - blue.cx, y - blue.cy);
        if (d + D.hitRadius <= blue.r) expect(at(burning, { x, y })).toBe(false);
        if (d > blue.r) {
          expect(at(burning, { x, y })).toBe(true);
          outside++;
        }
      }
    }
    expect(outside).toBeGreaterThan(100);
    // Coming in: near the walls first.
    const half = blueShape(blue, box, 0.5);
    expect(touches(half, { x: e.left + 2, y: blue.cy }, D.hitRadius)).toBe(true);
    expect(touches(half, { x: blue.cx - blue.r - D.hitRadius - 2, y: blue.cy }, D.hitRadius)).toBe(
      false,
    );
    // From its "!", the bot and Show hitboxes see the danger.
    const outline = rules.outline!(blue, worldAt(s, 4.2, inside), 4.2);
    expect(outline.map((sh) => sh.kind)).toEqual(['outside']);
  });

  it('purple slows the sprite inside', () => {
    let s = game(1, 'ritual', 3);
    // Until the first circle closes around the sprite.
    while (!ritualsOf(s.parts).some((p) => s.time >= p.activeAt + 0.05)) {
      s = step(s, DT, { x: 0, y: 0 });
    }
    const circle = ritualsOf(s.parts)[0]!;
    expect(circle.color).toBe('purple');
    expect(partSpeed(s)).toBeCloseTo(RI.purple.slow);
    const x0 = s.pos.x;
    const moved = step(s, DT, { x: 1, y: 0 });
    // Slowed, and pulled toward its middle (82, section 1.2).
    const pull = partsPush(s).x;
    expect(moved.pos.x - x0).toBeCloseTo((D.moveSpeed * RI.purple.slow + pull) * DT, 3);
    // Outside it, full speed.
    const away = { ...s, pos: { x: circle.cx + circle.r * 2 + 10, y: circle.cy } };
    expect(partSpeed(away)).toBe(1);
  });

  it('purple grows slowly to its size', () => {
    const s = game(1, 'ritual');
    const p = ritualsOf(RITUAL.start(ctxFor(s, { x: s.box.cx, y: s.box.cy }, 1)).parts)[0]!;
    const rules = rulesFor(p);
    const edgeOut = { x: p.cx + p.r * (RI.purple.grow - 0.05), y: p.cy };
    const w = (t: number) => worldAt(s, t, edgeOut);
    expect(rules.speed!(p, w(p.activeAt + 0.01))).toBe(1);
    expect(rules.speed!(p, w(p.activeAt + RI.purple.sec - 0.01))).toBeCloseTo(RI.purple.slow);
  });

  it('yellow: stepping in speeds the sprite up for a while; it throws rings of stars', () => {
    const s = game(3, 'ritual');
    const yellow: RitualPart = {
      kind: 'ritual',
      id: 1,
      round: 1,
      warnAt: 0,
      activeAt: 1,
      cx: s.box.cx,
      cy: s.box.cy,
      r: RI.radius[2],
      runes: RI.runes,
      color: 'yellow',
      endAt: 1 + RI.yellow.sec,
      nextStarAt: 1 + RI.yellow.everySec,
      starTurn: 0,
    };
    const rules = rulesFor(yellow);
    const outside = { x: yellow.cx + yellow.r + 10, y: yellow.cy };
    const inside = { x: yellow.cx + 2, y: yellow.cy };
    let p = rules.update!(yellow, worldAt(s, 1.1, outside)).part as RitualPart;
    expect(rules.speed!(p, worldAt(s, 1.1, outside))).toBe(1);
    p = rules.update!(p, worldAt(s, 1.2, inside)).part as RitualPart;
    expect(p.boostUntil).toBeCloseTo(1.2 + RI.yellow.boostSec);
    expect(rules.speed!(p, worldAt(s, 2.5, outside))).toBeCloseTo(1 + RI.yellow.boost);
    expect(rules.speed!(p, worldAt(s, 3.3, outside))).toBe(1);
    // Staying in doesn't refresh it; stepping out and back in does.
    p = rules.update!(p, worldAt(s, 1.3, inside)).part as RitualPart;
    expect(p.boostUntil).toBeCloseTo(1.2 + RI.yellow.boostSec);
    p = rules.update!(p, worldAt(s, 1.4, outside)).part as RitualPart;
    p = rules.update!(p, worldAt(s, 1.5, inside)).part as RitualPart;
    expect(p.boostUntil).toBeCloseTo(1.5 + RI.yellow.boostSec);
    // A ring of stars at its time, turned a little more each time.
    const out = rules.update!(p, worldAt(s, 1 + RI.yellow.everySec, outside));
    const stars = (out.spawn ?? []) as RuneStarPart[];
    expect(stars).toHaveLength(RI.yellow.stars);
    for (const star of stars) {
      expect(star.speed).toBe(RI.yellow.speed);
      expect(star.x0).toBe(yellow.cx);
    }
    const next = (out.part as RitualPart).starTurn!;
    expect(next).toBeCloseTo((RI.yellow.turnDeg * Math.PI) / 180);
    // Stepping in just before it goes: it stays until the speed-up is over.
    p = rules.update!(p, worldAt(s, yellow.endAt - 0.6, outside)).part as RitualPart;
    p = rules.update!(p, worldAt(s, yellow.endAt - 0.5, inside)).part as RitualPart;
    expect(rules.done(p, worldAt(s, yellow.endAt + 0.3, outside))).toBe(false);
    expect(rules.speed!(p, worldAt(s, yellow.endAt + 1, outside))).toBeCloseTo(1 + RI.yellow.boost);
    expect(rules.done(p, worldAt(s, yellow.endAt + RI.yellow.boostSec, outside))).toBe(true);
  });

  it('red hurts inside, at its size', () => {
    const s = game(2, 'ritual');
    const red: RitualPart = {
      kind: 'ritual',
      id: 1,
      round: 1,
      warnAt: 0,
      activeAt: 1,
      cx: s.box.cx,
      cy: s.box.cy,
      r: RI.radius[1],
      runes: RI.runes,
      color: 'red',
      endAt: 1 + RI.red.sec,
    };
    const rules = rulesFor(red);
    const hit = (t: number, pos: Point) =>
      rules.shapes(red, worldAt(s, t, pos), t).some((sh) => touches(sh, pos, D.hitRadius));
    expect(hit(0.9, { x: red.cx, y: red.cy })).toBe(false);
    expect(hit(2, { x: red.cx, y: red.cy })).toBe(true);
    expect(hit(2, { x: red.cx + red.r + D.hitRadius + 1, y: red.cy })).toBe(false);
    expect(hit(1 + RI.red.sec + 0.01, { x: red.cx, y: red.cy })).toBe(false);
  });

  it('comes more often higher up; no other attack has weights', () => {
    const ritual = pool('monster', 3).find((e) => e.attack === 'ritual')!;
    expect(TIERS.map((t) => weightAt(ritual, t))).toEqual([...RI.poolWeight]);
    for (const animal of ANIMAL_IDS) {
      for (const e of pool(animal, 3)) {
        if (e.attack !== 'ritual') expect(e.weightByTier).toBeUndefined();
      }
    }
  });

  it('shows as Rune circle', () => {
    expect(RITUAL.name).toBe('Rune circle');
  });
});

describe('76 §9: the demo bot', () => {
  for (const tier of [1, 5] as const) {
    for (const attack of ['fire', 'ritual'] as const) {
      it(`gets through most rounds of ${attack} at Tier ${tier} (it still hesitates now and then)`, () => {
        let hits = 0;
        let rounds = 0;
        for (let seed = 1; seed <= 8; seed++) {
          let s = newDodge(
            { animal: 'monster', tier, attack, lives: 99, lengthSec: 15 },
            FOUR.slice(0, 3),
            seed,
          );
          const memo = {};
          const rng = seedRng(seed + 100);
          while (!s.over) s = step(s, DT, dodgeBot(s, memo, rng, s.time) ?? { x: 0, y: 0 });
          hits += Object.values(s.hits).reduce((a, b) => a + b, 0);
          rounds += s.starts.length;
        }
        // Tier V's rune circles come two or three at once, orange's stars among them.
        expect(hits / rounds).toBeLessThan(attack === 'ritual' && tier === 5 ? 0.8 : 0.5);
      });
    }
  }
});

describe('76 §9: seeded the same twice', () => {
  const run = (tier: Tier, attack: 'fire' | 'ritual', seed: number) => {
    let s = game(tier, attack, seed);
    for (let i = 0; i < 60 * 8; i++) s = step(s, DT, { x: Math.sin(i / 20), y: Math.cos(i / 31) });
    return JSON.stringify({ parts: s.parts, pos: s.pos, hits: s.hits, history: s.history });
  };
  for (const tier of [1, 3, 5] as const) {
    it(`Tier ${tier}`, () => {
      expect(run(tier, 'ritual', 11)).toBe(run(tier, 'ritual', 11));
      expect(run(tier, 'fire', 11)).toBe(run(tier, 'fire', 11));
      expect(run(tier, 'fire', 11)).not.toBe(run(tier, 'fire', 12));
    });
  }
});
