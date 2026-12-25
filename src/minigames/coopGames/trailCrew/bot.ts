/**
 * Trail Crew's bot (89-co-op-games.md, sections 2 and 5.3): it plays for a
 * player who's gone and for everyone in the pop-up's demo, and it's how the
 * arenas are checked.
 *
 * It looks at what each hiker would take to clear each block (walking there,
 * and by a stump first for another tool), shares the blocks out nearest
 * first, and does its own. Someone who hasn't moved for a while isn't
 * counted on.
 */
import { BALANCE } from '../../../config/balance';
import type { CoopBot, CoopMemory } from '../frame';
import { samePlace, toward, type Spot, type Way } from '../walk';
import {
  behind,
  blockAt,
  CLEARS,
  hitsFor,
  inRoom,
  isBrush,
  isClear,
  isOpen,
  wouldRoll,
  type Block,
  type CrewAct,
  type CrewState,
  type CrewTool,
} from './logic';

const TC = BALANCE.coopGames.trailCrew;
const WAYS: readonly Way[] = [0, 1, 2, 3];
const FAR = 9999;

/** Steps to every tile from here, by what's open now (`FAR`: no way there). */
function steps(s: CrewState, from: Spot): Int16Array {
  const dist = new Int16Array(s.w * s.h).fill(FAR);
  const queue: Spot[] = [from];
  dist[from.y * s.w + from.x] = 0;
  for (const p of queue) {
    const d = dist[p.y * s.w + p.x]! + 1;
    for (const way of WAYS) {
      const n = toward(p, way);
      const k = n.y * s.w + n.x;
      if (dist[k] !== FAR || !isOpen(s, n.x, n.y)) continue;
      dist[k] = d;
      queue.push(n);
    }
  }
  return dist;
}

export interface Job {
  block: number;
  /** Where to stand, and which way to face. */
  at: Spot;
  face: Way;
  /** The stump to swap at first. */
  stump: number | null;
  /** About how long it takes (s). */
  sec: number;
}

/** What working on this block from this side takes, once they're there with the tool (s). */
function workSec(s: CrewState, b: Block, face: Way): number {
  const top = b.layers[0]!;
  if (top === 'critter') {
    // A critter sent into a corridor is in the way there; one sent across a room isn't.
    const p = toward(b, face);
    return TC.swingSec + (!isOpen(s, p.x, p.y) ? 1 : inRoom(s, p) ? 0 : 2);
  }
  if (!wouldRoll(s, b, face)) return hitsFor(s.tier, top) * TC.swingSec;
  let rolls = 0;
  for (let p = toward(b, face); isOpen(s, p.x, p.y) && rolls < 12; p = toward(p, face)) rolls++;
  return (rolls + 1) * (TC.swingSec + TC.rollSec + TC.stepSec);
}

/** Everything this hiker could do now, each block the quickest way. */
export function jobsFor(
  s: CrewState,
  place: number,
  fromStumps: readonly Int16Array[],
  clear: boolean,
): Job[] {
  const h = s.hikers[place]!;
  const mine = steps(s, h);
  const jobs: Job[] = [];
  s.blocks.forEach((b, block) => {
    if (!b.layers.length || b.runs !== null || b.t < 1 || isClear(b) !== clear) return;
    const top = b.layers[0]!;
    if (top === 'gate' && b.owner !== place) return;
    const needs: CrewTool = top === 'gate' ? h.tool : CLEARS[top];
    let best: Job | null = null;
    for (const face of WAYS) {
      const at = toward(b, behind(face));
      if (isBrush(s, at.x, at.y)) continue;
      const k = at.y * s.w + at.x;
      const work = workSec(s, b, face);
      const see = (walk: number, stump: number | null) => {
        const sec = walk * TC.stepSec + work + (stump === null ? 0 : 1);
        if (walk < FAR && (!best || sec < best.sec)) best = { block, at, face, stump, sec };
      };
      if (h.tool === needs) see(mine[k]!, null);
      else
        s.stumps.forEach((o, i) => {
          if (o.tool !== needs) return;
          for (const way of WAYS) {
            const p = toward(o, way);
            const to = isBrush(s, p.x, p.y) ? FAR : mine[p.y * s.w + p.x]!;
            if (to < FAR && fromStumps[i]![k]! < FAR) see(to + fromStumps[i]![k]!, i);
          }
        });
    }
    if (best) jobs.push(best);
  });
  return jobs;
}

/**
 * Who does what: the quickest job of all first, then the quickest of what's
 * left. `stay` is what this hiker is on already, so they don't dither.
 */
export function crewPlan(
  s: CrewState,
  place: number,
  here: readonly boolean[],
  stay: number | null = null,
): Job | null {
  const fromStumps = s.stumps.map((o) => steps(s, o));
  const share = (clear: boolean): Job | null => {
    const all = s.hikers.flatMap((_, p) =>
      p === place || here[p]
        ? jobsFor(s, p, fromStumps, clear).map((job) => ({ p, job, sec: job.sec }))
        : [],
    );
    // Critters come back at Tier V: they're for when there's nothing else.
    const last = TC.tiers[s.tier].critterBackSec > 0;
    for (const o of all) {
      if (last && s.blocks[o.job.block]!.layers[0] === 'critter') o.sec += 12;
      // Whistled a moment ago, and it didn't help: another one's in the way.
      if (clear && s.time - s.blocks[o.job.block]!.at < 20) o.sec += 20;
      if (o.p === place && o.job.block === stay) o.sec *= 0.6;
    }
    all.sort((a, b) => a.sec - b.sec || a.p - b.p || a.job.block - b.job.block);
    const [busy, taken] = [new Set<number>(), new Set<number>()];
    for (const { p, job } of all) {
      if (busy.has(p) || taken.has(job.block)) continue;
      if (p === place) return job;
      busy.add(p);
      taken.add(job.block);
    }
    return null;
  };
  // Nothing to be done where anyone can get: a critter's in the way.
  const job = share(false);
  if (job) return job;
  const stuck = !s.hikers.some(
    (_, p) => (p === place || here[p]) && jobsFor(s, p, fromStumps, false).length > 0,
  );
  return stuck && s.blocks.some((b) => !isClear(b)) ? share(true) : null;
}

/** The first step from here to there, or null when they're there (or can't be). */
function wayTo(s: CrewState, from: Spot, to: Spot): Way | null {
  if (samePlace(from, to)) return null;
  const dist = steps(s, to);
  let best: Way | null = null;
  let least = FAR;
  for (const way of WAYS) {
    const p = toward(from, way);
    if (!isOpen(s, p.x, p.y) || dist[p.y * s.w + p.x]! >= least) continue;
    least = dist[p.y * s.w + p.x]!;
    best = way;
  }
  return best;
}

interface CrewMemory extends CoopMemory {
  /** Each hiker's last sign of life. */
  signs?: { was: string; at: number }[];
  /** What the plan was made from, and the plan. */
  key?: string;
  job?: Job | null;
  /** They stand still till then, thinking. */
  think?: number;
}

export const crewBot: CoopBot<CrewState, CrewAct> = (s, place, memory, _rng, time) => {
  const mem = memory as CrewMemory;
  const h = s.hikers[place]!;
  mem.signs = s.hikers.map((o, p) => {
    const was = `${o.x},${o.y},${o.face},${o.tool},${o.swung}`;
    const old = mem.signs?.[p];
    return old && old.was === was ? old : { was, at: time };
  });
  const here = mem.signs.map((o) => time - o.at < TC.bot.awaySec);
  const go = (ways: readonly Way[]): CrewAct | null =>
    ways.join() === h.want.join() ? null : { k: 'go', ways };

  const key = `${s.blocks.map((b) => `${b.x},${b.y},${b.layers.length},${b.runs}`).join(';')}|${h.tool}|${here.join()}`;
  if (mem.key !== key) {
    const was = mem.job?.block ?? null;
    mem.key = key;
    mem.job = crewPlan(s, place, here, was);
    if (mem.job && mem.job.block !== was) mem.think = time + TC.bot.thinkSec;
  }
  const job = mem.job;
  if (!job || (mem.think ?? 0) > time) return go([]);

  if (job.stump !== null) {
    const o = s.stumps[job.stump]!;
    const beside = Math.abs(o.x - h.x) + Math.abs(o.y - h.y) === 1;
    if (!beside) {
      const way = wayTo(s, h, o);
      return way === null ? go([]) : go([way]);
    }
    const face = WAYS.find((d) => samePlace(toward(h, d), o))!;
    // Facing it, so a second stump beside them isn't swapped at instead.
    if (h.face !== face) return go([face]);
    return h.t >= 1 && !h.press ? { k: 'swap' } : go([]);
  }
  if (!samePlace(h, job.at)) {
    const way = wayTo(s, h, job.at);
    return way === null ? go([]) : go([way]);
  }
  if (h.face !== job.face || h.t < 1) return go([job.face]);
  if (blockAt(s, toward(h, job.face)) !== job.block || s.blocks[job.block]!.t < 1) return go([]);
  if (h.want.length) return go([]);
  return h.press || s.time - h.swung < TC.swingSec ? null : { k: 'use' };
};
