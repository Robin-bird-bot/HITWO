/**
 * Cover Me!'s rules (89-co-op-games.md, section 11): the pickers stand at
 * huckleberry bushes and pick while wasps come in, hang about and dive; the
 * slingshots at the clearing's edge pop them with pinecones. A sting drops
 * [2] berries. A hornet takes two hits.
 */
import { BALANCE } from '../../../config/balance';
import { int, nextFloat, pick, roll, seedRng } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { heading, type Spot, type Way } from '../walk';

const CM = BALANCE.coopGames.coverMe;

export interface Bush extends Spot {
  berries: number;
  /** Bare: when it has berries again. */
  back: number | null;
}
export interface Picker extends Spot {
  held: readonly Way[];
  face: Way;
  /** The bush they're at, and how long for (s). */
  bush: number | null;
  picking: number;
  /** When a wasp last stung them. */
  stungAt: number | null;
  stings: number;
}
export interface Shooter extends Spot {
  /** When they last fired. */
  at: number | null;
  hits: number;
}
export interface Wasp extends Spot {
  id: number;
  hornet: boolean;
  /** Hits it still takes. */
  left: number;
  /** It comes in, hangs about, dives, or leaves; or it's dizzy from a hit. */
  mode: 'in' | 'near' | 'dive' | 'away' | 'dizzy';
  since: number;
  /** Which picker it's after. */
  after: number;
  vx: number;
  vy: number;
  weaves: boolean;
}
export interface Cone extends Spot {
  id: number;
  by: number;
  from: Spot;
  to: Spot;
}
/** Something that shows for a moment: a pop, a hit on a hornet, a berry picked, a sting. */
export interface Puff extends Spot {
  kind: 'pop' | 'hit' | 'berry' | 'sting';
  at: number;
}
export interface CoverState {
  tier: Tier;
  players: number;
  bushes: readonly Bush[];
  pickers: readonly Picker[];
  shooters: readonly Shooter[];
  wasps: readonly Wasp[];
  cones: readonly Cone[];
  puffs: readonly Puff[];
  berries: number;
  need: number;
  /** When the next wasp comes, and the hornets still to come. */
  next: number;
  hornets: readonly number[];
  ids: number;
  rng: RngState;
  time: number;
  left: number;
  total: number;
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type CoverAct = { k: 'hold'; ways: readonly Way[] } | { k: 'fire'; x: number; y: number };

/** The clearing. */
export const FIELD = { left: 10, right: 310, top: 34, bottom: 218 };
const SHOOTERS: readonly Spot[] = [
  { x: 262, y: 212 },
  { x: 58, y: 212 },
];

/** 1st and 3rd pick, 2nd and 4th have a slingshot. */
export const pickerAt = (place: number): number | null => (place % 2 === 0 ? place / 2 : null);
export const shooterAt = (place: number): number | null =>
  place % 2 === 1 ? (place - 1) / 2 : null;

/** What each one does. */
export const coverJobs = (players: number): string[] =>
  Array.from({ length: players }, (_, i) => (pickerAt(i) === null ? 'SLINGSHOT' : 'PICKS'));

export const coverSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  CM.tiers[tier].sec + (Number(settings['prep.extraSec']) || 0);
export const berriesFor = (tier: Tier, players: number): number =>
  Math.round(CM.tiers[tier].berries * (players > 2 ? CM.moreBerries : 1));

const far = (a: Spot, b: Spot): number => {
  const [dx, dy] = [a.x - b.x, a.y - b.y];
  return Math.sqrt(dx * dx + dy * dy);
};

/** Bushes all over the clearing, never two together, and none by a slingshot. */
function plant(r: RngState): Bush[] {
  const out: Bush[] = [];
  for (let k = 0; k < 900 && out.length < CM.bushes; k++) {
    const apart = k < 600 ? 50 : 38;
    const p = { x: int(r, 36, 284), y: int(r, 56, 190) };
    if (out.some((o) => far(o, p) < apart)) continue;
    if (SHOOTERS.some((o) => far(o, p) < 46) || far(p, { x: 160, y: 126 }) < 26) continue;
    out.push({ ...p, berries: int(r, CM.onBush[0], CM.onBush[1]), back: null });
  }
  return out;
}

export function newCover(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): CoverState {
  const rng = seedRng(seed >>> 0);
  const sec = coverSec(tier, settings);
  const pickers = Math.ceil(players / 2);
  return {
    tier,
    players,
    bushes: plant(rng),
    pickers: Array.from({ length: pickers }, (_, i) => ({
      x: 160 + (pickers > 1 ? (i ? 14 : -14) : 0),
      y: 126,
      held: [],
      face: 2 as Way,
      bush: null,
      picking: 0,
      stungAt: null,
      stings: 0,
    })),
    shooters: SHOOTERS.slice(0, Math.floor(players / 2)).map((p) => ({ ...p, at: null, hits: 0 })),
    wasps: [],
    cones: [],
    puffs: [],
    berries: 0,
    need: berriesFor(tier, players),
    next: CM.firstSec,
    hornets: CM.tiers[tier].hornets,
    ids: 1,
    rng,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}
export const passed = (s: CoverState): boolean => !!s.end?.won;

/** It comes in from the edges, not from where the slingshots stand. */
function comes(s: CoverState, r: RngState, hornet: boolean): Wasp {
  const T = CM.tiers[s.tier];
  const side = pick(r, ['left', 'right', 'top'] as const);
  const p =
    side === 'top'
      ? { x: int(r, 30, 290), y: 14 }
      : { x: side === 'left' ? -10 : 330, y: int(r, 40, 170) };
  return {
    ...p,
    id: s.ids,
    hornet,
    left: hornet ? 2 : 1,
    mode: 'in',
    since: s.time,
    after: int(r, 0, s.pickers.length - 1),
    vx: 0,
    vy: 0,
    weaves: !hornet && roll(r, T.weave),
  };
}

function stepPicker(s: CoverState, p: Picker, dt: number): Picker {
  const v = heading(p.held);
  const going = v.x !== 0 || v.y !== 0;
  let at: Spot = {
    x: Math.max(FIELD.left, Math.min(FIELD.right, p.x + v.x * CM.speed * dt)),
    y: Math.max(FIELD.top, Math.min(FIELD.bottom, p.y + v.y * CM.speed * dt)),
  };
  // Round a bush, never through it.
  for (const b of s.bushes) {
    const d = far(at, b);
    if (d >= CM.bushR || d < 1e-6) continue;
    const [nx, ny] = [(at.x - b.x) / d, (at.y - b.y) / d];
    // Straight into it they go round the side they're nearer to.
    const into = -(nx * v.x + ny * v.y);
    const side = v.y * nx - v.x * ny >= 0 ? 1 : -1;
    const go = into > 0.5 ? CM.speed * dt * into * side : 0;
    at = { x: b.x + nx * CM.bushR - ny * go, y: b.y + ny * CM.bushR + nx * go };
  }
  const face: Way = !going ? p.face : v.x ? (v.x > 0 ? 1 : 3) : v.y > 0 ? 2 : 0;
  // Standing by one with berries on it.
  let bush: number | null = null;
  if (!going) {
    let least = CM.reach;
    s.bushes.forEach((b, i) => {
      const d = far(at, b);
      if (b.berries > 0 && d <= least) [bush, least] = [i, d];
    });
  }
  return {
    ...p,
    ...at,
    face,
    bush,
    picking: bush !== null && bush === p.bush ? p.picking + dt : 0,
  };
}

/** Straight there at this speed. */
function fly(w: Spot, to: Spot, speed: number): { vx: number; vy: number } {
  const d = far(w, to) || 1;
  return { vx: ((to.x - w.x) / d) * speed, vy: ((to.y - w.y) / d) * speed };
}

function stepWasp(s: CoverState, was: Wasp, dt: number): Wasp | null {
  const T = CM.tiers[s.tier];
  const p = s.pickers[was.after]!;
  const quick = was.hornet ? CM.hornetSpeed : 1;
  const age = s.time - was.since;
  let w = was;
  const turn = (mode: Wasp['mode'], v: { vx: number; vy: number }) => {
    w = { ...w, ...v, mode, since: s.time };
  };
  if (w.mode === 'dizzy') {
    if (age >= CM.dizzySec) turn('in', { vx: 0, vy: 0 });
    else w = { ...w, vx: w.vx * 0.9, vy: w.vy * 0.9 };
  } else if (w.mode === 'in') {
    if (far(w, p) <= CM.nearBy) turn('near', { vx: w.vx * 0.3, vy: w.vy * 0.3 });
    else {
      const v = fly(w, p, T.speed * quick);
      // Side to side as it comes: there and back every 0.9 s.
      const k = w.weaves ? Math.abs(((age / 0.9) % 1) * 4 - 2) - 1 : 0;
      w = { ...w, vx: v.vx - v.vy * k * 0.9, vy: v.vy + v.vx * k * 0.9 };
    }
  } else if (w.mode === 'near') {
    if (age >= T.nearSec) turn('dive', fly(w, p, T.dive * quick));
    else {
      // It keeps its distance, drifting round them.
      const v = fly(w, p, (far(w, p) - CM.nearBy) * 2);
      const side = w.id % 2 ? 1 : -1;
      const round = fly(w, p, 16 * side);
      w = { ...w, vx: v.vx - round.vy, vy: v.vy + round.vx };
    }
  } else if (w.mode === 'dive') {
    if (age * T.dive * quick >= CM.nearBy + CM.past) turn('in', { vx: w.vx, vy: w.vy });
  }
  w = { ...w, x: w.x + w.vx * dt, y: w.y + w.vy * dt };
  return w.mode === 'away' && (w.x < -20 || w.x > 340 || w.y < 0 || w.y > 250) ? null : w;
}

function step(was: CoverState, dt: number): CoverState {
  if (was.over) return was;
  const time = was.time + dt;
  const puffs = was.puffs.filter((p) => time - p.at < CM.puffSec);
  if (was.end)
    return {
      ...was,
      time,
      puffs,
      over: time >= was.end.at + (was.end.won ? CM.doneSec : CM.answerSec),
    };
  const T = CM.tiers[was.tier];
  const rng = [...was.rng] as RngState;
  let s: CoverState = { ...was, time, puffs, rng, left: Math.max(0, was.left - dt) };
  const puff = (kind: Puff['kind'], p: Spot) => {
    s = { ...s, puffs: [...s.puffs, { kind, x: p.x, y: p.y, at: time }] };
  };

  // Bare bushes have berries again after a while.
  if (s.bushes.some((b) => b.back !== null && time >= b.back))
    s = {
      ...s,
      bushes: s.bushes.map((b) =>
        b.back !== null && time >= b.back
          ? { ...b, berries: int(rng, CM.onBush[0], CM.onBush[1]), back: null }
          : b,
      ),
    };

  // The pickers walk and pick.
  s = { ...s, pickers: s.pickers.map((p) => stepPicker(s, p, dt)) };
  s.pickers.forEach((p, i) => {
    if (p.bush === null || p.picking < CM.pickSec - 1e-9) return;
    const { bush } = p;
    puff('berry', s.bushes[bush]!);
    s = {
      ...s,
      berries: s.berries + 1,
      pickers: s.pickers.map((o, k) => (k === i ? { ...o, picking: 0 } : o)),
      bushes: s.bushes.map((b, k) =>
        k !== bush || b.berries <= 0
          ? b
          : { ...b, berries: b.berries - 1, back: b.berries > 1 ? null : time + CM.growSec },
      ),
    };
  });

  // Wasps come, and hornets when it's time.
  if (time >= s.next) {
    const more = s.players > 2 ? CM.moreWasps : 1;
    const wait = (T.everySec * (0.8 + nextFloat(rng) * 0.4)) / more;
    const full = s.wasps.filter((w) => w.mode !== 'away').length >= T.most * (more > 1 ? 1.5 : 1);
    if (!full) s = { ...s, wasps: [...s.wasps, comes(s, rng, false)], ids: s.ids + 1 };
    s = { ...s, next: time + wait };
  }
  if (s.hornets.length && time >= s.hornets[0]! * s.total)
    s = {
      ...s,
      wasps: [...s.wasps, comes(s, rng, true)],
      ids: s.ids + 1,
      hornets: s.hornets.slice(1),
    };
  s = {
    ...s,
    wasps: s.wasps.map((w) => stepWasp(s, w, dt)).filter((w): w is Wasp => w !== null),
  };

  // Pinecones, and what they hit on the way.
  const flying: Cone[] = [];
  for (const c of s.cones) {
    const d = far(c, c.to);
    const go = CM.coneSpeed * dt;
    const next =
      d <= go ? c.to : { x: c.x + ((c.to.x - c.x) / d) * go, y: c.y + ((c.to.y - c.y) / d) * go };
    const hit = s.wasps.find(
      (w) => w.mode !== 'away' && far(w, next) <= CM.hitR + (w.hornet ? 3 : 0),
    );
    if (hit) {
      const left = hit.left - 1;
      puff(left > 0 ? 'hit' : 'pop', hit);
      s = {
        ...s,
        shooters: s.shooters.map((o, k) => (k === c.by ? { ...o, hits: o.hits + 1 } : o)),
        wasps: s.wasps.flatMap((w) =>
          w !== hit
            ? [w]
            : left > 0
              ? [{ ...w, ...fly(c, w, 90), left, mode: 'dizzy' as const, since: time }]
              : [],
        ),
      };
    } else if (d > go) flying.push({ ...c, ...next });
  }
  s = { ...s, cones: flying };

  // Stings.
  for (const w of s.wasps) {
    if (w.mode === 'away' || w.mode === 'dizzy') continue;
    const i = s.pickers.findIndex(
      (p) => far(p, w) <= CM.stingR && (p.stungAt === null || time >= p.stungAt + CM.safeSec),
    );
    if (i < 0) continue;
    puff('sting', s.pickers[i]!);
    // A wasp goes home after; a hornet goes round again.
    const home = {
      ...fly(s.pickers[i]!, w, 80),
      mode: (w.hornet ? 'dizzy' : 'away') as Wasp['mode'],
    };
    s = {
      ...s,
      berries: Math.max(0, s.berries - CM.sting),
      pickers: s.pickers.map((p, k) =>
        k === i ? { ...p, stungAt: time, stings: p.stings + 1, picking: 0 } : p,
      ),
      wasps: s.wasps.map((o) => (o.id === w.id ? { ...o, ...home, since: time } : o)),
    };
  }

  if (s.berries >= s.need) return { ...s, end: { won: true, at: time } };
  return s.left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

/** Can this slingshot fire yet? */
export const ready = (s: CoverState, shooter: number): boolean => {
  const o = s.shooters[shooter];
  return !!o && (o.at === null || s.time >= o.at + CM.fireSec - 1e-6);
};

function act(s: CoverState, a: CoverAct, place: number): CoverState {
  if (s.end || place >= s.players) return s;
  if (a.k === 'hold') {
    const i = pickerAt(place);
    const p = i === null ? undefined : s.pickers[i];
    if (!p || a.ways.join() === p.held.join()) return s;
    return { ...s, pickers: s.pickers.map((o, k) => (k === i ? { ...o, held: [...a.ways] } : o)) };
  }
  const i = shooterAt(place);
  if (i === null || !ready(s, i) || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return s;
  const { x, y } = s.shooters[i]!;
  const from = { x, y: y - 8 };
  const to = { x: Math.max(0, Math.min(320, a.x)), y: Math.max(20, Math.min(224, a.y)) };
  return {
    ...s,
    ids: s.ids + 1,
    shooters: s.shooters.map((o, k) => (k === i ? { ...o, at: s.time } : o)),
    cones: [...s.cones, { ...from, id: s.ids, by: i, from, to }],
  };
}

export const COVER_RULES: CoopRules<CoverState, CoverAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
