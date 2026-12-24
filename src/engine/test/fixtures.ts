/**
 * Small hand-made trail and placeholder hikers for engine tests.
 *
 *   row 2                [C] checkpoint
 *                      /   |   \
 *   row 1   [L] ~muddy~ [M] ^rough^ [R] campsite
 *              \         |         /
 *             normal   steep    paved
 *                 \      |      /
 *   row 0               [T] trailhead
 *
 * T–L normal, T–M steep, T–R paved, L–M muddy, M–R rough, and L/M/R–C normal.
 */
import type { CoopOrder, CoopPlayer, CoopPlayers, PlayerIndex } from '../coop';
import { ROSTER_BY_ID } from '../../content/roster';
import { applyAction } from '../applyAction';
import { createGame, type HikerSetup } from '../newGame';
import type { Action, GameState, Hiker, HikerId, Section, Stats, TileId } from '../types';

export function fixtureSection(): Section {
  const tile = (
    id: TileId,
    row: number,
    col: number,
    extra: Partial<Section['tiles'][string]> = {},
  ) => ({
    id,
    row,
    col,
    kind: 'normal' as const,
    special: null,
    nodes: [{ type: 'forest' as const, revealed: true }],
    ...extra,
  });
  return {
    biome: 'meadow',
    tier: 1,
    trailheadId: 'T',
    checkpointId: 'C',
    tiles: {
      T: tile('T', 0, 1, { kind: 'trailhead', nodes: [] }),
      L: tile('L', 1, 0),
      M: tile('M', 1, 1),
      R: tile('R', 1, 2, { special: 'campsite' }),
      C: tile('C', 2, 1, { kind: 'checkpoint', nodes: [] }),
    },
    lines: [
      { id: 'T-L', a: 'T', b: 'L', kind: 'normal' },
      { id: 'T-M', a: 'T', b: 'M', kind: 'steep' },
      { id: 'T-R', a: 'T', b: 'R', kind: 'paved' },
      { id: 'L-M', a: 'L', b: 'M', kind: 'muddy' },
      { id: 'M-R', a: 'M', b: 'R', kind: 'rough' },
      { id: 'L-C', a: 'L', b: 'C', kind: 'normal' },
      { id: 'M-C', a: 'M', b: 'C', kind: 'normal' },
      { id: 'R-C', a: 'R', b: 'C', kind: 'normal' },
    ],
  };
}

/** A placeholder hiker. Each trait gets its own wild (W) slot. */
/**
 * A human hiker with these traits, each in a W slot. A trait with a setting
 * is written with it: 'finder:river', 'location:river/mountain'.
 */
export function fixtureHiker(id: HikerId, traits: string[] = []): HikerSetup {
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    family: 'human',
    placeholder: true,
    slots: traits.map((written) => {
      const [traitId = '', set] = written.split(':');
      const [x, y] = set ? set.split('/') : [];
      return {
        type: 'W',
        traitId,
        ...(x ? { setting: { x, ...(y ? { y } : {}) } } : {}),
      };
    }),
  };
}

export interface FixtureOptions {
  seed?: number;
  hikers?: HikerSetup[];
  /** Landing on a new tile opens a challenge. Off unless a test is about challenges. */
  challenges?: boolean;
  /** The weather follows its schedule. Off (held at Clear) unless a test is about weather. */
  weather?: boolean;
  /** A night event at every camp. Off unless a test is about night events. */
  nightEvents?: boolean;
  /**
   * Pass and play (72): Ana (player 1) and Bo (player 2) taking turns in this
   * order; `owners` says whose each hiker is, in party order.
   */
  coop?: { order: CoopOrder; owners: readonly PlayerIndex[] };
  /** Online co-op (87): Ana, Bo, Cy and Di, as many as the owners name, in party order. */
  online?: readonly PlayerIndex[];
}

/** The two test players of a pass and play fixture. */
export const COOP_PLAYERS: [CoopPlayer, CoopPlayer] = [
  { passId: 'pass-ana', name: 'Ana', colorId: 'orange' },
  { passId: 'pass-bo', name: 'Bo', colorId: 'blue' },
];

/** The players of an online fixture. */
export const ONLINE_PLAYERS: readonly CoopPlayer[] = [
  ...COOP_PLAYERS,
  { passId: 'pass-cy', name: 'Cy', colorId: 'yellow' },
  { passId: 'pass-di', name: 'Di', colorId: 'purple' },
];

/** Four placeholder hikers on the trailhead, Day 1 Morning. */
export function fixtureGame({
  seed = 1,
  hikers,
  challenges = false,
  weather = false,
  nightEvents = false,
  coop,
  online,
}: FixtureOptions = {}): GameState {
  const setups = hikers ?? ['ash', 'birch', 'cedar', 'dot'].map((id) => fixtureHiker(id));
  const owners = online ?? coop?.owners;
  const state = createGame({
    seed,
    section: fixtureSection(),
    hikers: owners ? setups.map((h, i) => ({ ...h, player: owners[i] ?? 0 })) : setups,
    startingResources: false,
    ...(coop ? { coop: { players: structuredClone(COOP_PLAYERS), order: coop.order } } : {}),
    ...(online
      ? {
          coop: {
            players: structuredClone(
              ONLINE_PLAYERS.slice(0, Math.max(...online) + 1),
            ) as unknown as CoopPlayers,
            order: 'normal',
            mode: 'online',
          },
        }
      : {}),
  });
  if (!challenges) state.noChallenges = true;
  if (!weather) state.weather.hold = true;
  if (!nightEvents) state.noNightEvents = true;
  return state;
}

export function hiker(state: GameState, id: HikerId): Hiker {
  const h = state.hikers.find((x) => x.id === id);
  if (!h) throw new Error(`No hiker ${id} in fixture`);
  return h;
}

/** Test setup only: puts a hiker somewhere with given stats, bypassing the rules. */
export function place(state: GameState, id: HikerId, tileId: TileId, stats: Partial<Stats> = {}) {
  const h = hiker(state, id);
  h.tileId = tileId;
  Object.assign(h.stats, stats);
}

/** Applies actions in order. */
export function run(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(applyAction, state);
}

export const END: Action = { type: 'endPhase' };

/** Ends phases until it's night (or the next night if already night). */
export function toNight(state: GameState): GameState {
  let s = run(state, END);
  while (s.phase !== 'night') s = run(s, END);
  return s;
}

/**
 * A designed hiker from the roster (Phase 10.7), with Skill Trails: started
 * with the Tier 1 of `start` (a tree id; the first tree when left out). No
 * starting bag, so tests begin with an empty pack.
 */
export function trailHiker(id: HikerId, start?: string): HikerSetup {
  const r = ROSTER_BY_ID.get(id);
  if (!r) throw new Error(`No roster hiker ${id}`);
  return {
    id: r.id,
    name: r.name,
    family: r.family,
    slots: [],
    classes: r.classes ?? [],
    characterId: r.characterId,
    ...(start ? { start } : {}),
  };
}

/** The fixture trail with designed hikers: `['finn', 'finn-follower']` or just `'ellie'`. */
export function trailGame(
  hikers: readonly (HikerId | readonly [HikerId, string])[],
  options: Omit<FixtureOptions, 'hikers'> = {},
): GameState {
  return fixtureGame({
    ...options,
    hikers: hikers.map((h) => (typeof h === 'string' ? trailHiker(h) : trailHiker(h[0], h[1]))),
  });
}

/** Test setup only: the party has this level and these points to spend. */
export function givePoints(state: GameState, level: number, points: number): GameState {
  state.party = { xp: 0, level, points };
  return state;
}

/** Everyone still hiking stands one line below this section's end tile, well fed and rested. */
export function beforeTheEnd(s: GameState): void {
  const end = s.section.checkpointId;
  const line = s.section.lines.find((l) => l.a === end || l.b === end)!;
  const below = line.a === end ? line.b : line.a;
  for (const h of s.hikers) {
    if (h.status !== 'active') continue;
    h.tileId = below;
    h.acted = false;
    Object.assign(h.stats, { energy: 10, appetite: 10, morale: 10 });
    s.section.tiles[below]!.visited = true;
  }
}

/** Everyone still hiking moves onto this section's end tile together (the summit, or a checkpoint). */
export function reachTheEnd(s: GameState): GameState {
  beforeTheEnd(s);
  const [first, ...rest] = s.hikers.filter((h) => h.status === 'active').map((h) => h.id);
  return run(s, {
    type: 'moveAll',
    hikerId: first!,
    toTileId: s.section.checkpointId,
    bring: rest,
  });
}

/** Ends phases until the next morning. */
export function nextMorning(s: GameState): GameState {
  const day = s.day;
  while (s.day === day) s = run(s, END);
  return s;
}
