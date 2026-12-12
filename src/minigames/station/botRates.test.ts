/**
 * The station bots' pass rates by tier (64-touch-reworks.md, section 2.6:
 * keep them at least where they were before the fair bears). The same
 * harness as the games' own bot tests: a party of three, ticks of 1/60 s.
 *
 * - **Abandoned Ranger Station** (`creepyBot`): the share of games the party
 *   gets out of, and the share of hikers who pass.
 * - **Bountiful Ranger Station** (`abandonedBot`, an opportunity where
 *   everyone passes): the share of hikers no ranger kicks out, and the finds
 *   per hiker.
 *
 * Every seed (300 a tier) with
 * `SLOW_TESTS=1 npx vitest run src/minigames/station/botRates.test.ts --silent=false`;
 * a few without SLOW_TESTS. With every seed, each rate must be at least
 * main's (`MAIN`, measured the same way before sections 1–2).
 */
import { afterAll, describe, expect, it } from 'vitest';
import { samples, SLOW_TESTS } from '../../test/slow';
import { abandonedBot } from '../abandonedStation/bot';
import {
  newAbandoned,
  search as searchBountiful,
  tick as tickBountiful,
  walkTo as walkBountiful,
  type AbandonedState,
} from '../abandonedStation/logic';
import { creepyBot } from '../creepyStation/bot';
import {
  hide,
  newCreepy,
  search,
  tick,
  unhide,
  walkTo,
  type CreepyState,
} from '../creepyStation/logic';
import type { Tier } from '../types';

const TIERS = [1, 2, 3, 4, 5] as const;
const PARTY = ['a', 'b', 'c'];
const POOL = ['wood', 'metal'];
/** Main's rates (Dec 11, 300 seeds a tier, before 64 sections 1–2), by tier. */
const MAIN = {
  creepy: {
    1: { a: 0.993, b: 0.967 },
    2: { a: 0.95, b: 0.846 },
    3: { a: 0.967, b: 0.863 },
    4: { a: 0.84, b: 0.663 },
    5: { a: 0.667, b: 0.477 },
  },
  bountiful: {
    1: { a: 0.367, b: 2.99 },
    2: { a: 0.341, b: 3.62 },
    3: { a: 0.076, b: 2.74 },
    4: { a: 0.079, b: 3.02 },
    5: { a: 0.06, b: 2.57 },
  },
} as const;

/** At least main's rate (every seed only: a few samples swing too much). Rounding slack: 0.001. */
function atLeastMain(r: { a: number; b: number }, main: { a: number; b: number }) {
  expect(r.a).toBeGreaterThanOrEqual(0);
  if (!SLOW_TESTS) return;
  expect(r.a).toBeGreaterThanOrEqual(main.a - 0.001);
  expect(r.b).toBeGreaterThanOrEqual(main.b - 0.001);
}

const SEEDS = samples(
  Array.from({ length: 300 }, (_, k) => k + 1),
  3,
);

function playCreepy(s0: CreepyState, sec = 900): CreepyState {
  let s = s0;
  const mem = {};
  for (let k = 0; k < 60 * sec && !s.over; k++) {
    const a = creepyBot(s, mem);
    if (a === 'unhide') s = unhide(s);
    else if (a && 'walk' in a) s = walkTo(s, a.walk, a.run);
    else if (a && 'search' in a) s = search(s, a.search);
    else if (a && 'hide' in a) s = hide(s, a.hide);
    s = tick(s, 1 / 60);
  }
  return s;
}

function playBountiful(s0: AbandonedState, sec = 400): AbandonedState {
  let s = s0;
  const mem = {};
  for (let k = 0; k < 60 * sec && !s.over; k++) {
    const a = abandonedBot(s, mem);
    if (a && 'walk' in a) s = walkBountiful(s, a.walk);
    else if (a) s = searchBountiful(s, a.search);
    s = tickBountiful(s, 1 / 60);
  }
  return s;
}

interface Rates {
  /** Abandoned: games the party got out of, hikers who passed. Bountiful: hikers not kicked out, finds per hiker. */
  a: number;
  b: number;
}

const creepy = new Map<Tier, Rates>();
const bountiful = new Map<Tier, Rates>();

function creepyRates(tier: Tier): Rates {
  let out = 0;
  let passed = 0;
  for (const seed of SEEDS) {
    const s = playCreepy(newCreepy({ tier }, PARTY, seed));
    if (s.escaped) out++;
    passed += PARTY.filter((id) => s.escaped && !s.caught.includes(id)).length;
  }
  return { a: out / SEEDS.length, b: passed / (SEEDS.length * PARTY.length) };
}

function bountifulRates(tier: Tier): Rates {
  let kept = 0;
  let finds = 0;
  for (const seed of SEEDS) {
    const s = playBountiful(newAbandoned({ tier, pool: POOL }, PARTY, seed));
    kept += PARTY.length - s.kickedOut.length;
    for (const w of Object.values(s.wins))
      finds += (w.resources?.length ?? 0) + (w.items?.length ?? 0);
  }
  const hikers = SEEDS.length * PARTY.length;
  return { a: kept / hikers, b: finds / hikers };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const SLOW_MS = 30 * 60_000;

describe('the station bots’ pass rates (64, section 2.6)', () => {
  afterAll(() => {
    const lines = [
      `Station bots: ${SEEDS.length} seeds a tier, a party of ${PARTY.length}.`,
      'Tier | Abandoned: got out | hikers passed | Bountiful: not kicked out | finds a hiker',
    ];
    for (const tier of TIERS) {
      const c = creepy.get(tier);
      const b = bountiful.get(tier);
      if (!c || !b) continue;
      lines.push([tier, pct(c.a), pct(c.b), pct(b.a), b.b.toFixed(2)].join(' | '));
    }
    console.log(lines.join('\n'));
  });

  it.each(TIERS)(
    'Abandoned Ranger Station, Tier %i',
    (tier) => {
      const r = creepyRates(tier);
      creepy.set(tier, r);
      atLeastMain(r, MAIN.creepy[tier]);
    },
    SLOW_MS,
  );

  it.each(TIERS)(
    'Bountiful Ranger Station, Tier %i',
    (tier) => {
      const r = bountifulRates(tier);
      bountiful.set(tier, r);
      atLeastMain(r, MAIN.bountiful[tier]);
    },
    SLOW_MS,
  );
});
