/**
 * The hike graph's record (54-difficulty-storm-and-food.md, section 9.1):
 * a snapshot of every hiker after every phase, and one when the hike ends,
 * kept in `state.history` for How the Hike Went.
 *
 * - **A snapshot:** the day, phase and section, the party's caps, and each
 *   hiker's Energy, Appetite, Morale, injuries, resources held, running
 *   totals (challenges passed, items crafted), status and notes.
 * - **Notes:** the events logged during the phase, turned into short lines
 *   by `noteOf` (one case per event kind; kinds it doesn't know give
 *   nothing). Each line goes to the hiker the event belongs to. At most
 *   [4] lines a hiker a phase, each at most [70] characters, the last
 *   "…and {n} more." when there are more.
 * - What a challenge or a night event did folds into its own line, so an
 *   injury it caused isn't said twice.
 */
import { BALANCE } from '../config/balance';
import { biome } from '../content/biomes';
import { CARDS } from '../content/challenges';
import { ITEMS } from '../content/items';
import { NIGHT_CREATURE_BY_ID } from '../content/nightEvents';
import { RESOURCE_BY_ID } from '../content/resources';
import { STATION_THEME_BY_ID } from '../content/stations';
import { nameFor } from './challenges/minigame';
import { resourceCount } from './inventory';
import { lastSectionIndex, runBiomes } from './run';
import { onLoop } from './endless';
import { countEvents, totalsOf } from './totals';
import type {
  GameEvent,
  GameState,
  HikerId,
  ItemId,
  Phase,
  PhaseSnap,
  ResourceId,
  StatName,
} from './types';

const G = BALANCE.hikeGraph;

/** A line of what happened, and the hiker it belongs to. */
export interface HikerNote {
  hikerId: HikerId;
  text: string;
}

// ------------------------------------------------------------- snapshots

/**
 * The phase that's ending, as the graph keeps it. A second snapshot of the
 * same phase (the hike ending in it) takes the first one's place.
 */
export function snapPhase(state: GameState): void {
  const notes = phaseNotes(state, state.day, state.phase);
  // The results table's totals, counted up to now (55, section 7.3).
  countEvents(state);
  const tally = state.score;
  const snap: PhaseSnap = {
    day: state.day,
    phase: state.phase,
    section: state.sectionIndex,
    ...(state.stage !== undefined ? { stage: state.stage } : {}),
    ...(onLoop(state) ? { loop: state.endless!.loop } : {}),
    caps: state.caps,
    hikers: Object.fromEntries(
      state.hikers.map((h) => [
        h.id,
        {
          energy: h.stats.energy,
          appetite: h.stats.appetite,
          morale: h.stats.morale,
          injuries: h.injuries,
          resources: resourceCount(h),
          passed: tally?.passedBy[h.id] ?? 0,
          crafted: tally?.craftedBy[h.id] ?? 0,
          status: h.status,
          notes: notes[h.id] ?? [],
          totals: { ...totalsOf(state, h.id), lost: h.lost },
        },
      ]),
    ),
  };
  const history = (state.history ??= []);
  const last = history.at(-1);
  if (last && last.day === snap.day && last.phase === snap.phase)
    history[history.length - 1] = snap;
  else history.push(snap);
}

// ------------------------------------------------------------- notes

/** Each hiker's notes for this phase: its events' lines, fitted to the limits. */
export function phaseNotes(state: GameState, day: number, phase: Phase): Record<HikerId, string[]> {
  const events = state.log.filter((e) => e.day === day && e.phase === phase);
  const folded = foldedIds(state, events);
  const lines: Record<HikerId, string[]> = {};
  for (const e of events) {
    if (folded.has(e.id)) continue;
    for (const n of noteOf(state, e)) (lines[n.hikerId] ??= []).push(n.text);
  }
  const out: Record<HikerId, string[]> = {};
  for (const [id, list] of Object.entries(lines)) out[id] = fitNotes(list);
  return out;
}

/**
 * A hiker's lines for one phase, fitted: each at most [70] characters, and at
 * most [4] of them, the last "…and {n} more." when there are more.
 */
export function fitNotes(lines: readonly string[]): string[] {
  const short = lines.map((l) =>
    l.length > G.noteChars ? `${l.slice(0, G.noteChars - 1).trimEnd()}…` : l,
  );
  if (short.length <= G.notes) return short;
  const kept = short.slice(0, G.notes - 1);
  return [...kept, `…and ${short.length - kept.length} more.`];
}

/** An injury, or Black Diamond's party injury (59, section 3). */
const isHurt = (
  e: GameEvent,
): e is Extract<GameEvent, { kind: 'injury' } | { kind: 'partyInjury' }> =>
  e.kind === 'injury' || e.kind === 'partyInjury';

/** Events another line already says: what a challenge or a night event did. */
function foldedIds(state: GameState, events: readonly GameEvent[]): Set<number> {
  const folded = new Set<number>();
  for (const e of events) {
    if (e.kind === 'challenge') {
      const names = challengeNames(e.cardId, e.version);
      for (const d of afterChallenge(state, e)) {
        if (isHurt(d) && causedBy(d.cause, names)) folded.add(d.id);
      }
    } else if (e.kind === 'nightEvent') {
      const cause = NIGHT_CREATURE_BY_ID[e.creatureId]?.name;
      for (const d of events) {
        if (d.id >= e.from && d.id < e.id && isHurt(d) && d.cause === cause) {
          folded.add(d.id);
        }
      }
    }
  }
  return folded;
}

const one = (hikerId: HikerId, text: string): HikerNote[] => [{ hikerId, text }];

/** "A, B and C". */
function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

const resourceName = (id: ResourceId): string => RESOURCE_BY_ID.get(id)?.name ?? id;
const itemName = (id: ItemId): string => ITEMS[id]?.name ?? 'an item';
const plural = (n: number, word: string, many = `${word}s`) => (n === 1 ? word : many);

/** "Wood ×2", "Stone", in the order found. */
function resourceWords(ids: readonly ResourceId[]): string[] {
  const counts = new Map<ResourceId, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, n]) => `${resourceName(id)}${n > 1 ? ` ×${n}` : ''}`);
}

/** Where a hiker checked in: the open station's sign, the peak, or the station to come. */
function stationName(state: GameState): string {
  if (state.station)
    return STATION_THEME_BY_ID[state.station.themeId]?.name ?? 'the ranger station';
  // Endless's loops end on a plain end tile (56, section 15).
  if (state.endless && !state.summit) return 'the end of the loop';
  if (state.summit || state.sectionIndex >= lastSectionIndex(state)) {
    return biome(runBiomes(state).at(-1)).summitName ?? 'the summit';
  }
  return 'the ranger station';
}

/**
 * What happened, as short lines for the hikers it belongs to (the words are
 * 54-game-text.md's "How the Hike Went"). Kinds it doesn't know give nothing.
 */
export function noteOf(state: GameState, e: GameEvent): HikerNote[] {
  const name = (id: HikerId) => state.hikers.find((h) => h.id === id)?.name ?? 'a hiker';
  switch (e.kind) {
    case 'scavenge': {
      const found = e.dropped || e.empty ? [] : resourceWords(e.resources);
      if (!e.dropped && !e.empty) {
        if (e.caps) found.push(`${e.caps} ${plural(e.caps, 'cap')}`);
        for (const id of e.items ?? []) found.push(itemName(id));
      }
      return one(e.hikerId, `Scavenged ${found.length ? listNames(found) : 'nothing'}.`);
    }
    case 'challenge':
      return challengeNotes(state, e);
    case 'crafted': {
      const q = e.quality ? ` (Quality ${e.quality})` : '';
      return one(e.hikerId, `Crafted ${itemName(e.itemId)}${q}.`);
    }
    case 'ate':
      return one(
        e.hikerId,
        `${ITEMS[e.itemId]?.drink ? 'Drank' : 'Ate'} ${ITEMS[e.itemId]?.name ?? 'some food'}.`,
      );
    case 'move':
      return [e.hikerId, ...e.brought].map((id) => ({ hikerId: id, text: 'Moved to a new tile.' }));
    case 'checkedIn': {
      const where = stationName(state);
      return e.hikerIds.map((id) => ({ hikerId: id, text: `Checked in at ${where}.` }));
    }
    // Black Diamond's party injury is the hiker's injury in the notes (59, section 3).
    case 'injury':
    case 'partyInjury':
      return one(e.hikerId, 'Took an injury.');
    case 'passedOut':
      return one(e.hikerId, 'Passed out.');
    case 'woke':
      return one(e.hikerId, 'Woke up.');
    case 'abandoned':
      return one(e.hikerId, 'Left the hike.');
    case 'nightEvent': {
      const creature = NIGHT_CREATURE_BY_ID[e.creatureId]?.called ?? 'something';
      return e.hits.map((hit) => ({
        hikerId: hit.hikerId,
        text: `Hit in the night by ${creature}: ${hit.chip}.`,
      }));
    }
    case 'give':
      // An item handed over (resources and things taken from a passed-out hiker aren't noted).
      if (!e.itemId || e.taken) return [];
      return one(e.fromId, `Gave ${itemName(e.itemId)} to ${name(e.toId)}.`);
    case 'swap':
      return [
        ...e.gives.items.flatMap((id) =>
          one(e.fromId, `Traded ${itemName(id)} to ${name(e.toId)}.`),
        ),
        ...e.gets.items.flatMap((id) =>
          one(e.toId, `Traded ${itemName(id)} to ${name(e.fromId)}.`),
        ),
      ];
    case 'stormCaught':
      return one(e.hikerId, `Caught in the storm: Lost ${e.lost}.`);
    default:
      return [];
  }
}

// ------------------------------------------------------------- challenges

type ChallengeEvent = Extract<GameEvent, { kind: 'challenge' }>;

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const STATS: readonly StatName[] = ['energy', 'appetite', 'morale'];
const STAT_LABEL: Record<StatName, string> = {
  energy: 'Energy',
  appetite: 'Appetite',
  morale: 'Morale',
};

/** The card's own name and its version's: what its causes start with. */
function challengeNames(cardId: string, version?: number): string[] {
  const card = CARDS[cardId];
  if (!card) return [];
  return [...new Set([card.name, nameFor(card, version)])];
}

/** A cause that belongs to the card: its name, or its name and a colon ("Bee Attack: paid"). */
const causedBy = (cause: string, names: readonly string[]): boolean =>
  names.some((n) => cause === n || cause.startsWith(`${n}:`));

/** The events after a challenge's line, up to the next challenge or the end of the phase. */
function afterChallenge(state: GameState, e: ChallengeEvent): GameEvent[] {
  const at = state.log.findIndex((x) => x.id === e.id);
  if (at < 0) return [];
  const out: GameEvent[] = [];
  for (const x of state.log.slice(at + 1)) {
    if (x.day !== e.day || x.phase !== e.phase) break;
    if (x.kind === 'challenge' || x.kind === 'challengeOpened' || x.kind === 'phase') break;
    out.push(x);
  }
  return out;
}

/** The tier it showed when it opened (I to V), if the log still has it. */
function shownTier(state: GameState, e: ChallengeEvent): number | undefined {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const x = state.log[i];
    if (!x || x.id >= e.id || x.kind !== 'challengeOpened') continue;
    if (x.cardId === e.cardId && x.tileId === e.tileId) return x.tier;
  }
  return undefined;
}

/** What a challenge gave and took from each hiker, from its line and what followed it. */
interface Change {
  caps: number;
  stats: Record<StatName, number>;
  injuries: number;
  resources: Map<ResourceId, number>;
  items: Map<ItemId, number>;
}

const freshChange = (): Change => ({
  caps: 0,
  stats: { energy: 0, appetite: 0, morale: 0 },
  injuries: 0,
  resources: new Map(),
  items: new Map(),
});

function add<K>(map: Map<K, number>, key: K, n: number): void {
  map.set(key, (map.get(key) ?? 0) + n);
}

const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

/** "+3 caps, −2 Energy, 1 injury, +1 Wood". */
function changeWords(c: Change): string {
  const parts: string[] = [];
  if (c.caps) parts.push(`${signed(c.caps)} ${plural(Math.abs(c.caps), 'cap')}`);
  for (const s of STATS) if (c.stats[s]) parts.push(`${signed(c.stats[s])} ${STAT_LABEL[s]}`);
  if (c.injuries > 0) parts.push(`${c.injuries} ${plural(c.injuries, 'injury', 'injuries')}`);
  for (const [id, n] of c.resources) if (n) parts.push(`${signed(n)} ${resourceName(id)}`);
  for (const [id, n] of c.items) if (n) parts.push(`${signed(n)} ${itemName(id)}`);
  return parts.join(', ');
}

/**
 * "Passed Bobcat Attack (Tier II): +3 caps." / "Failed River Flood: −2
 * Energy, 1 injury." for each hiker it names, from what they paid and the
 * events with its name as their cause that followed it. Opportunities and Trials
 * aren't passed or failed, so they give nothing; nor does a hiker who sat
 * out a pick-who-goes card, or a whole party's line (it names no hiker).
 */
function challengeNotes(state: GameState, e: ChallengeEvent): HikerNote[] {
  const card = CARDS[e.cardId];
  if (!card || card.kind !== 'challenge') return [];
  // Its name without the shout: "Passed Bobcat Attack (Tier II)." (the spec's example).
  const called = nameFor(card, e.version).replace(/!+$/, '');
  const names = challengeNames(e.cardId, e.version);
  const tier = shownTier(state, e);
  const after = afterChallenge(state, e).filter(
    (d) => 'cause' in d && typeof d.cause === 'string' && causedBy(d.cause, names),
  );
  const picked = card.scope === 'select' || card.scope === 'one';
  const notes: HikerNote[] = [];
  for (const r of e.results) {
    const id = r.hikerId;
    if (!id || (picked && !r.passed)) continue;
    const c = freshChange();
    // What they paid for it (stats paid show up as their own changes below).
    if (r.paid) {
      c.caps -= r.paid.caps;
      for (const res of r.paid.resources) add(c.resources, res, -1);
      for (const item of r.paid.items) add(c.items, item, -1);
    }
    for (const d of after) {
      if (d.kind === 'stat' && d.hikerId === id) c.stats[d.stat] += d.to - d.from;
      else if (isHurt(d) && d.hikerId === id) c.injuries += 1;
      else if (d.kind === 'lost' && d.hikerId === id) {
        c.caps -= d.caps ?? 0;
        for (const res of d.resources) add(c.resources, res, -1);
        for (const item of d.items) add(c.items, item, -1);
      } else if (d.kind === 'gained' && d.hikerId === id) {
        for (const res of d.resources) add(c.resources, res, 1);
        for (const item of d.items) add(c.items, item, 1);
      } else if (d.kind === 'gained' && !d.hikerId && r.passed) {
        // Caps go to the party's purse: they're each passing hiker's reward.
        c.caps += d.caps ?? 0;
      }
    }
    const what = changeWords(c);
    const head = r.passed
      ? `Passed ${called}${tier ? ` (Tier ${ROMAN[tier] ?? tier})` : ''}`
      : `Failed ${called}`;
    notes.push({ hikerId: id, text: `${head}${what ? `: ${what}` : ''}.` });
  }
  return notes;
}
