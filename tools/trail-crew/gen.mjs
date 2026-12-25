// Trail Crew's arenas: fills the floor plans (plans.mjs) with blocks, gates,
// stumps and starts, has the game's own bots play each one, and keeps the
// best four a tier for 2 players, and four for 3 and 4 (89-co-op-games.md,
// section 5.3). A few minutes a tier, so each goes to a file of its own; run
// from the repo root:
//   node tools/trail-crew/gen.mjs 1 /tmp/1.json   (and 2 to 5)
//   node tools/trail-crew/gen.mjs join src/minigames/coopGames/trailCrew/arenas.ts /tmp/*.json
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'rolldown';
import { LARGE, MEDIUM, SMALL } from './plans.mjs';

const [what, out, ...rest] = process.argv.slice(2);
if (what === 'join') {
  join5(out, rest);
  process.exit();
}
const tries = +(rest[0] ?? 160);
const dir = mkdtempSync(join(tmpdir(), 'trail-crew-'));
const file = join(dir, 'game.mjs');
await build({
  input: new URL('./game.ts', import.meta.url).pathname,
  platform: 'node',
  output: { file, codeSplitting: false },
  logLevel: 'silent',
});
const { play, TIERS } = await import(pathToFileURL(file).href);

let seed = 20261225 + what * 7919;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const rr = (n) => Math.floor(rand() * n);
const pick = (all) => all[rr(all.length)];
const shuffle = (all) => {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rr(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * What goes in, by tier: [for 2 players, for 3 and 4]. `ways` go in ways one
 * tile wide, `rooms` out in the rooms, and `stumps` against a wall.
 */
const MIX = {
  1: {
    plans: [SMALL, MEDIUM],
    ways: ['LLRR', 'LLLRRCC'],
    rooms: ['LLRRR', 'LRPPP'],
    gates: [0, 0],
    stumps: ['', ''],
  },
  2: {
    plans: [MEDIUM, MEDIUM],
    ways: ['LLLLRRRR', 'LLLRRRPC'],
    rooms: ['LLRR', 'LRPPC'],
    gates: [1, 1],
    stumps: ['', ''],
  },
  3: {
    plans: [LARGE, LARGE],
    ways: ['LLLLRRRRCP', 'LLLLRRRRCCP'],
    rooms: ['LRPPP', 'LRPPP'],
    gates: [1, 2],
    stumps: ['bw', 'w'],
  },
  4: {
    plans: [LARGE, LARGE],
    ways: ['LLLLRRRCql', 'LLLLRRRCCqlP'],
    rooms: ['LRRPPql', 'LRRPPql'],
    gates: [2, 2],
    stumps: ['bw', 'w'],
  },
  5: {
    plans: [LARGE, LARGE],
    ways: ['LLLLRRRCCqlP', 'LLLLRRRRCCqlP'],
    rooms: ['LRRPPql', 'LLRRPPql'],
    gates: [2, 3],
    stumps: ['bw', 'w'],
  },
};
/** The bots' time, of the clock: more of it at higher tiers, with room for people, who take longer (the spec's most is 70%). A bigger crew is quicker. */
const RANGE = {
  1: [0.11, 0.4],
  2: [0.15, 0.42],
  3: [0.26, 0.45],
  4: [0.32, 0.5],
  5: [0.38, 0.55],
};
const QUICKER = { 2: 1, 3: 0.85, 4: 0.7 };

function fill(plan, tier, more) {
  const mix = MIX[tier];
  const k = more ? 1 : 0;
  const g = plan.map((r) => [...r]);
  const at = (x, y) => plan[y]?.[x] ?? '#';
  const near = (x, y) => [
    [x, y - 1],
    [x + 1, y],
    [x, y + 1],
    [x - 1, y],
  ];
  const ways = [];
  const rooms = [];
  plan.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '#') return;
      const lr = at(x - 1, y) === '#' && at(x + 1, y) === '#';
      const ud = at(x, y - 1) === '#' && at(x, y + 1) === '#';
      if (lr !== ud) ways.push([x, y]);
      else {
        const block = [-1, 0].some((dx) =>
          [-1, 0].some((dy) =>
            [0, 1].every((a) => [0, 1].every((b) => at(x + dx + a, y + dy + b) === '.')),
          ),
        );
        if (block) rooms.push([x, y]);
      }
    }),
  );
  const isWay = (x, y) => ways.some((w) => w[0] === x && w[1] === y);
  const used = [];
  const clear = (x, y, away) =>
    used.every((u) => Math.abs(u[0] - x) + Math.abs(u[1] - y) >= away);
  const put = (all, ch, away, ok = () => true) => {
    const spot = shuffle(all).find(([x, y]) => clear(x, y, away) && ok(x, y));
    if (!spot) return false;
    g[spot[1]][spot[0]] = ch;
    used.push(spot);
    return true;
  };
  // Ways into rooms first: a block there shuts something in.
  const doors = ways.filter(([x, y]) => near(x, y).some(([a, b]) => at(a, b) === '.' && !isWay(a, b)));
  const owners = shuffle(more ? ['W', 'X', 'Y'] : ['W', 'X']);
  for (let i = 0; i < mix.gates[k]; i++) if (!put(doors, owners[i], 3)) return null;
  for (const ch of shuffle(mix.ways[k]))
    if (!put(ch === 'C' || rand() < 0.25 ? ways : doors, ch, 3)) return null;
  // Out in a room: never in front of a way in.
  const open = (x, y) => near(x, y).every(([a, b]) => !isWay(a, b));
  for (const ch of shuffle(mix.rooms[k]))
    if (!put(rooms, ch === 'L' && rand() < 0.5 ? 'I' : ch, 2, open)) return null;
  const byWall = (x, y) =>
    open(x, y) && near(x, y).filter(([a, b]) => at(a, b) === '#').length === 1;
  for (const ch of mix.stumps[k]) if (!put(rooms, ch, 3, byWall)) return null;
  for (const n of more ? '1234' : '12') if (!put(rooms, n, 4)) return null;
  return g.map((r) => r.join(''));
}

/** How good it is, or null when it won't do. */
function judge(layout, tier, more) {
  let score = 0;
  const secs = [];
  for (const players of more ? [3, 4] : [2]) {
    const all = Array.from({ length: players }, () => true);
    const r = play(layout, tier, players, all);
    const part = r.sec / TIERS[tier].sec;
    if (process.env.WHY) console.error(tier, players, r.won, part.toFixed(2), r.left, r.cleared.join('+'), r.swaps);
    if (process.env.WHY && !r.won && r.left < 3) console.error(layout.join('\n'), JSON.stringify(r.stuck));
    if (!r.won || part < RANGE[tier][0] * QUICKER[players] || part > RANGE[tier][1]) return null;
    // Everyone has a fair share to do.
    const least = Math.min(...r.cleared) / (r.blocks / players);
    if (least < (players > 3 ? 0.35 : 0.45)) return null;
    score += least + part;
    // The less anyone can do alone, the more it takes a crew.
    for (let p = 0; p < players; p++) {
      const alone = play(layout, tier, players, all.map((_, i) => i === p));
      if (alone.won) return null;
      score += alone.left / alone.blocks / players;
    }
    score += Math.min(r.swaps, 6) * 0.08;
    secs.push(`${players}: ${Math.round(part * 100)}%, ${r.swaps} swaps, ${r.cleared.join('+')}`);
  }
  return { score, note: secs.join(' · ') };
}

const tier = +what;
const book = {};
for (const more of [false, true]) {
  // The best of each floor plan, then the best four plans.
  const best = MIX[tier].plans[more ? 1 : 0].map((plan, i) => {
    let top = null;
    let kept = 0;
    for (let n = 0; n < tries * (more ? 3 : 1); n++) {
      const layout = fill(plan, tier, more);
      const j = layout && judge(layout, tier, more);
      if (!j) continue;
      kept++;
      if (!top || j.score > top.score) top = { ...j, layout };
    }
    console.error(
      `tier ${tier}, ${more ? '3-4' : '2'} players, plan ${i}: ${kept} good, best ${top?.score.toFixed(2)} (${top?.note})`,
    );
    return top;
  });
  book[more ? 'more' : 'two'] = best
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
writeFileSync(out, JSON.stringify({ [tier]: book }));

/** Every tier's file as the game's `arenas.ts`. */
function join5(to, files) {
  const all = Object.assign({}, ...files.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
  const set = (arenas) =>
    arenas
      .map((l) => `// The bots: ${l.note}\n[${l.layout.map((r) => `'${r}'`).join(', ')}],`)
      .join('\n');
  writeFileSync(
    to,
    `/**
 * Trail Crew's arenas (89-co-op-games.md, section 5.3): four a tier for 2
 * players, and four for 3 and 4. The floor plans are drawn by hand
 * (\`tools/trail-crew/plans.mjs\`); \`tools/trail-crew/gen.mjs\` filled them and
 * kept the ones the bots clear in time with everyone having a share to do.
 * What the letters mean is in \`layouts.ts\`.
 */
import type { Tier } from '../../types';
import type { Layout } from './layouts';

export const ARENAS: Readonly<
  Record<Tier, { two: readonly Layout[]; more: readonly Layout[] }>
> = {
${[1, 2, 3, 4, 5].map((n) => `${n}: { two: [${set(all[n].two)}], more: [${set(all[n].more)}] },`).join('\n')}
};
`,
  );
}
