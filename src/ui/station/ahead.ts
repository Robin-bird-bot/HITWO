/**
 * What's ahead, as notes on a corkboard (43-phase-12f.md, section 3), all
 * from the next biome's real numbers:
 *
 * - **The forecast:** the next 3 days' weather (check-in redrew it with the
 *   next biome's odds, section 5).
 * - **Challenges ahead:** the next section's tiers, as the pool will place
 *   them.
 * - **What it's like:** from section 5's tables: its two most common nodes
 *   (only one when the next is tied with the rest: mine), its likeliest
 *   weather after Clear, any resource at ×2 or more and any line kind at
 *   ×1.5 or more.
 * - **A tip** in the shopkeeper's voice (the biome's `tip`).
 * - **A pencil sketch** of the next section: its lines, Trailhead ("YOU ARE
 *   HERE") on the left and checkpoint on the right.
 */
import { BALANCE } from '../../config/balance';
import { biome } from '../../content/biomes';
import { RESOURCES } from '../../content/resources';
import { WEATHERS } from '../../content/weather';
import type { GameState, LineKind, NodeType, Section, WeatherId } from '../../engine';
import { nextSectionTiers } from '../../engine/challenges/pool';
import { NODE_NAME } from '../map/looks';
import { lastRowOf, tileCenter } from '../map/mapLayout';

const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];
const B = BALANCE.biomes;

export interface AheadNotes {
  /** "the Boreal Forest". */
  biome: string;
  forecast: { day: number; weather: WeatherId }[];
  /** Each tier's challenges, lowest tier first. */
  tiers: { tier: number; count: number }[];
  /** "Mostly Tier II, a few Tier III." */
  challenges: string;
  /** "Lots of River and Forest nodes.", "Rain often.", … */
  like: string[];
  tip: string;
  /** The next section's number ("II"). */
  section: string;
}

/** The forecast for the days after tonight, as many as `days`. */
export function aheadForecast(state: GameState, days = 3): AheadNotes['forecast'] {
  return state.weather.ahead
    .slice(0, days)
    .map((weather, i) => ({ day: state.day + 1 + i, weather }));
}

/** "Mostly Tier II, some Tier I and a few Tier III." */
export function challengeWords(tiers: readonly { tier: number; count: number }[]): string {
  const byCount = [...tiers].filter((t) => t.count > 0).sort((a, b) => b.count - a.count);
  const top = byCount[0];
  if (!top) return 'No challenges on this part of the trail.';
  const rest = byCount.slice(1);
  const name = (t: { tier: number }) => `Tier ${NUMERAL[t.tier] ?? t.tier}`;
  if (!rest.length) return `All ${name(top)}.`;
  const some = rest.filter((t) => t.count * 2 >= top.count).map(name);
  const few = rest.filter((t) => t.count * 2 < top.count).map(name);
  const parts = [
    ...(some.length ? [`some ${some.join(' and ')}`] : []),
    ...(few.length ? [`a few ${few.join(' and ')}`] : []),
  ];
  return `Mostly ${name(top)}, ${parts.join(' and ')}.`;
}

const and = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

const WEATHER_OFTEN: Record<WeatherId, string> = {
  clear: 'Clear skies often.',
  rain: 'Rain often.',
  wind: 'Wind often.',
  heatwave: 'Heat waves often.',
  snow: 'Snow often.',
};

/** What a biome is like, from section 5's tables. */
export function biomeLike(id: Section['biome']): string[] {
  const lines: string[] = [];
  const nodes = Object.entries(B.nodeWeights[id]) as [NodeType, number][];
  // The two most common, but a second only when it's ahead of the rest (a tie isn't "lots").
  const sorted = [...nodes].sort((a, b) => b[1] - a[1]);
  const [first, second, third] = sorted;
  const common = [first, second && (!third || second[1] > third[1]) ? second : undefined]
    .filter((n): n is [NodeType, number] => !!n)
    .map(([n]) => NODE_NAME[n]);
  if (common.length) lines.push(`Lots of ${and(common)} nodes.`);
  const weather = (Object.entries(B.weatherOdds[id]) as [WeatherId, number][])
    .filter(([w, odds]) => w !== 'clear' && odds > 0)
    .sort((a, b) => b[1] - a[1])[0];
  if (weather) lines.push(WEATHER_OFTEN[weather[0]]);
  const lots = Object.entries(B.resourceWeights[id] ?? {})
    .filter(([, w]) => (w ?? 0) >= 2)
    .map(([r]) => RESOURCES.find((x) => x.id === r)?.name ?? r);
  if (lots.length) {
    const plural = lots.length > 1 || lots[0]!.endsWith('s');
    lines.push(`${and(lots)} ${plural ? 'turn' : 'turns'} up a lot.`);
  }
  const lineKinds = (Object.entries(B.lineKinds[id] ?? {}) as [LineKind, number][])
    .filter(([, m]) => m >= 1.5)
    .map(([k]) => k);
  if (lineKinds.length) lines.push(`More ${and(lineKinds)} lines.`);
  return lines;
}

export function aheadNotes(state: GameState): AheadNotes | null {
  const next = state.station?.next;
  if (!next) return null;
  const counts = nextSectionTiers(state);
  const tiers = [...counts.entries()]
    .map(([tier, count]) => ({ tier, count }))
    .sort((a, b) => a.tier - b.tier);
  const b = biome(next.biome);
  return {
    biome: b.the,
    forecast: aheadForecast(state),
    tiers,
    challenges: challengeWords(tiers),
    like: biomeLike(next.biome),
    tip: b.tip,
    section: NUMERAL[state.sectionIndex + 2] ?? String(state.sectionIndex + 2),
  };
}

export interface Sketch {
  width: number;
  height: number;
  lines: { x1: number; y1: number; x2: number; y2: number; kind: LineKind }[];
  tiles: { x: number; y: number; node?: string }[];
  start: { x: number; y: number };
  end: { x: number; y: number };
}

/**
 * The next section drawn sideways to fill a wide note: the Trailhead on the
 * left, the checkpoint on the right, inside `width` × `height` with `pad`.
 */
export function sketchOf(section: Section, width: number, height: number, pad: number): Sketch {
  const last = lastRowOf(section);
  const tiles = Object.values(section.tiles);
  const raw = new Map(tiles.map((t) => [t.id, tileCenter(t, last)]));
  const pts = [...raw.values()];
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  // Rows run left to right (the map's bottom, the Trailhead, on the left),
  // stretched to fill the note: it's a sketch, not a map to scale.
  const across = Math.max(maxY - minY, 1);
  const down = Math.max(maxX - minX, 1);
  const kx = (width - pad * 2) / across;
  const ky = (height - pad * 2) / down;
  const at = (id: string) => {
    const p = raw.get(id) ?? { x: minX, y: maxY };
    return { x: pad + (maxY - p.y) * kx, y: pad + (p.x - minX) * ky };
  };
  return {
    width,
    height,
    lines: section.lines.map((l) => {
      const a = at(l.a);
      const b = at(l.b);
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind: l.kind };
    }),
    tiles: tiles.map((t) => {
      const node = t.nodes.find((n) => n.type !== 'caps')?.type;
      return { ...at(t.id), ...(node ? { node } : {}) };
    }),
    start: at(section.trailheadId),
    end: at(section.checkpointId),
  };
}

/** The weather's name on the forecast note. */
export const weatherName = (w: WeatherId): string => WEATHERS[w].name.toUpperCase();
