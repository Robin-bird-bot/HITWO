/**
 * Lost in the Maze's bot (89-co-op-games.md, section 7). It knows only what
 * its own player has seen, and guesses that a hedge it hasn't seen is open.
 *
 * - First it goes for its own things, and the wild one when that's nearer: they
 *   glow through the fog.
 * - Then everyone's thought is the fountain, so it goes there, hollering now
 *   and then, and waits till the others have theirs.
 * - Someone it can see, it goes to. Waiting at the fountain, it goes to the
 *   last holler it heard.
 * - It keeps out of the gardener's way.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import { placeNow, STEP, type Spot, type Way } from '../walk';
import { allFound, canTake, hollerIn, needs, sees, type LostAct, type LostState } from './logic';

const LM = BALANCE.coopGames.lostMaze;
const { bot: BOT } = LM;

const UNSEEN = ' ';

/** Everything within sight of where they are goes on what they know. */
function look(s: LostState, place: number, known: string): string {
  const { map } = s;
  const out = [...known];
  for (let y = 0; y < map.h; y++)
    for (let x = 0; x < map.w; x++)
      if (sees(s, place, { x, y })) out[y * map.w + x] = map.rows[y]![x]!;
  return out.join('');
}

/** Could they walk here, as far as they know? Between two cells there may be a way until they've seen it. */
function maybe(s: LostState, known: string, x: number, y: number): boolean {
  const { map } = s;
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const c = known[y * map.w + x];
  if (c !== UNSEEN) return c === '.';
  if (x === 0 || y === 0 || x === map.w - 1 || y === map.h - 1) return false;
  // The fountain's in everyone's way and in plain sight, with a path all the way around it.
  const { fountain } = map;
  if (x === fountain.x && y === fountain.y) return false;
  if (Math.abs(x - fountain.x) <= 1 && Math.abs(y - fountain.y) <= 1) return true;
  return x % 2 === 1 || y % 2 === 1;
}

/** The first way along the shortest walk they know of, and how far it looks; null when there's none. */
function wayTo(
  s: LostState,
  known: string,
  from: Spot,
  to: Spot,
  shut: (p: Spot) => boolean,
): { way: Way; far: number } | null {
  const { w, h } = s.map;
  // A tile they haven't seen counts for more, so a way they know wins.
  const cost = Array<number>(w * h).fill(Infinity);
  const buckets: Spot[][] = [[to]];
  cost[to.y * w + to.x] = 0;
  for (let c = 0; c < buckets.length; c++)
    for (const p of buckets[c] ?? []) {
      if (cost[p.y * w + p.x] !== c) continue;
      for (const [dx, dy] of STEP) {
        const n = { x: p.x + dx, y: p.y + dy };
        if (!maybe(s, known, n.x, n.y) || shut(n)) continue;
        const next = c + (known[n.y * w + n.x] === UNSEEN ? 3 : 2);
        if (next >= cost[n.y * w + n.x]!) continue;
        cost[n.y * w + n.x] = next;
        (buckets[next] ??= []).push(n);
      }
    }
  let best: { way: Way; far: number } | null = null;
  STEP.forEach(([dx, dy], way) => {
    const [x, y] = [from.x + dx, from.y + dy];
    if (!maybe(s, known, x, y) || shut({ x, y })) return;
    const c = cost[y * w + x]!;
    if (c < (best?.far ?? Infinity)) best = { way: way as Way, far: c };
  });
  return best;
}

export const lostBot: CoopBot<LostState, LostAct> = (s, place, mem, rng, time) => {
  const w = s.walkers[place];
  if (!w || s.end) return null;
  const { map } = s;
  mem.holler ??= 1 + 2 * nextFloat(rng) + place;
  if (time >= (mem.holler as number) && hollerIn(s, place) <= 0) {
    mem.holler = time + BOT.hollerSec + BOT.hollerMore * nextFloat(rng);
    return { k: 'holler' };
  }

  const g = s.gardener;
  const near = g && sees(s, place, placeNow(g), LM.gardener.glow) ? g : null;
  const now = `${w.x},${w.y},${near ? `${near.x},${near.y}` : ''}`;
  const seenOne = s.walkers.findIndex((o, i) => i !== place && sees(s, place, placeNow(o)));
  // It looks again at every tile, and when someone it can see moves.
  const one = seenOne >= 0 ? s.walkers[seenOne]! : null;
  const key = `${now},${one ? `${one.x},${one.y}` : ''},${Math.floor(time)}`;
  if (key !== mem.key) {
    mem.key = key;
    mem.known = look(s, place, (mem.known as string) ?? UNSEEN.repeat(map.w * map.h));
    const known = mem.known as string;
    const home = { x: map.fountain.x, y: map.fountain.y + 1 };
    const atHome = w.x === home.x && w.y === home.y;
    if (atHome) mem.since ??= time;
    // With only two, whoever it sees is the one; with more, everyone gathers at the fountain.
    let goal: Spot = home;
    const by = (p: Spot) =>
      !!near &&
      (Math.abs(p.x - near.x) + Math.abs(p.y - near.y) <= 2 ||
        (p.x === near.fx && p.y === near.fy));
    if (needs(s, place) > 0) {
      // The one it's after, until somebody has it; then whichever looks nearest.
      const could = s.finds.map((f, i) => ({ f, i })).filter(({ f }) => canTake(s, f, place));
      let after = could.find(({ i }) => i === mem.after);
      if (!after) {
        let least = Infinity;
        for (const x of could) {
          const far = wayTo(s, known, w, x.f, by)?.far ?? 1e6;
          if (far < least) [after, least] = [x, far];
        }
        mem.after = after?.i;
      }
      if (after) goal = { x: after.f.x, y: after.f.y };
    } else if (!allFound(s)) {
      // Someone's still looking: it waits at the fountain, where it said it would be.
    } else if (one && s.walkers.length === 2) goal = { x: one.x, y: one.y };
    else {
      const calls = s.walkers.filter(
        (o, i) => i !== place && o.holler && s.time - o.holler.at < LM.hollerSec * 3,
      );
      const last = calls.sort((a, b) => b.holler!.at - a.holler!.at)[0]?.holler;
      const waited = mem.since !== undefined && time - (mem.since as number) > LM.hollerSec;
      if (last && waited && s.walkers.length === 2)
        goal = { x: Math.round(last.x), y: Math.round(last.y) };
    }
    let way: Way | null = null;
    if (goal.x !== w.x || goal.y !== w.y) way = wayTo(s, known, w, goal, by)?.way ?? null;
    if (near && Math.abs(near.x - w.x) + Math.abs(near.y - w.y) <= 3 && way === null) {
      // He's coming: whichever way gets furthest from him.
      let far = -1;
      STEP.forEach(([dx, dy], k) => {
        const p = { x: w.x + dx, y: w.y + dy };
        const d = Math.abs(p.x - near.x) + Math.abs(p.y - near.y);
        if (maybe(s, known, p.x, p.y) && d > far) [way, far] = [k as Way, d];
      });
    }
    if (way !== mem.way) {
      // A turn it didn't see coming takes a moment.
      if (mem.way !== undefined && way !== null && w.t >= 1 && !near)
        mem.from = time + BOT.thinkSec;
      mem.way = way;
    }
  }
  const way = (mem.way ?? null) as Way | null;
  if (way === null || time < ((mem.from as number) ?? 0))
    return w.want.length ? { k: 'go', ways: [] } : null;
  return w.want.length === 1 && w.want[0] === way ? null : { k: 'go', ways: [way] };
};
