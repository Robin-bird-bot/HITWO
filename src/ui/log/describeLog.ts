/**
 * Turns the engine's event log into short, plain sentences for the trail log.
 * A move and the stat costs that follow it become one line:
 * "Hiker 1 moved to Creek (−1 Appetite)."
 */
import { BALANCE } from '../../config/balance';
import { DIFFICULTY, difficultyOf, injuryLimit, injuryRaiseTo } from '../../config/difficulty';

/** Stat changes caused by the level itself (Black Diamond's Appetite) carry its name. */
const LEVEL_NAMES = new Set(Object.values(DIFFICULTY).map((d) => d.name));
import { chipsOf, stripLine } from '../panels/gainStrips';
import { MORALE_TYPES } from '../../content/moraleTypes';
import { CARDS, CONDITIONS, ITEMS } from '../../content';
import { presentName } from '../../content/items/presents';
import { NIGHT_CREATURE_BY_ID } from '../../content/nightEvents';
import { WEATHERS } from '../../content/weather';
import { ENABLE_WONDERS, WONDER_BY_ID } from '../../content/wonders';
import {
  paidCause,
  STORM_CAUSE,
  type ChallengePaid,
  type GameEvent,
  type GameState,
  type HikerId,
  type NodeKind,
  type StatName,
  type StationSpecialId,
} from '../../engine';
import { NODE_NAME } from '../map/looks';
import { nameFor } from '../../engine/challenges/minigame';
import { tierLabel } from '../../minigames/types';
import { cardText } from '../challenge/cardText';
import { tileName } from '../panels/hikerInfo';
import { resourceName, resourcesTitle } from '../scavenge/cardLook';
import { safeLines } from '../night/nightLines';
import { TRAITS } from '../../content/traits';
import { SLOT_WORDS } from '../items/whatItDoes';
import { biome } from '../../content/biomes';
import { areaDef } from '../../content/areas';
import { FOLDED_STAT_CAUSES } from '../../content/trails/effectsDec21';
import { ROMAN } from '../levels/howHard';
import { STATION_THEME_BY_ID } from '../../content/stations';
import { tierLearnedLog } from '../craft/craftWords';
import { giftLine } from '../reveal/monsterGifts';

export interface LogLine {
  /** The event it describes. */
  id: number;
  /** One event that makes several lines (a night event) numbers them. */
  part?: number;
  text: string;
  tone:
    'move' | 'rest' | 'drain' | 'injury' | 'phase' | 'ability' | 'scavenge' | 'challenge' | 'debug';
  /** The hiker it's about, when its event names one (the phone's log shows their face: 70, section 7). */
  hikerId?: HikerId;
}

const STAT_LABEL: Record<StatName, string> = {
  energy: 'Energy',
  appetite: 'Appetite',
  morale: 'Morale',
};
const PHASE_LABEL = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

/** "−1 Appetite", "+2 Energy". */
/** A card's name in the log: its version's own name when the event knows it (49, section 8.2). */
function cardName(cardId: string, version?: number): string | undefined {
  const card = CARDS[cardId];
  return card ? nameFor(card, version) : undefined;
}

export function signed(delta: number, stat: StatName): string {
  return `${delta < 0 ? '−' : '+'}${Math.abs(delta)} ${STAT_LABEL[stat]}`;
}

/** "Forest ×2, River". */
export function describeNodes(kinds: NodeKind[]): string {
  const counts = new Map<NodeKind, number>();
  for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts]
    .map(([k, n]) => `${NODE_NAME[k]}${k === 'caps' ? ' node' : ''}${n > 1 ? ` ×${n}` : ''}`)
    .join(', ');
}

/** "WOOD ×2 + MOSS" → "Wood ×2 + Moss". */
function titleCase(text: string): string {
  return text.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** A move planned online that couldn't happen (87-89-game-text.md). */
function calledOffLine(who: string, why: string, acted: boolean): string {
  const reason = /[.!?]$/.test(why) ? why : `${why}.`;
  return `${who}’s move was called off: ${reason}${acted ? '' : ' They can still act.'}`;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

type StatEvent = Extract<GameEvent, { kind: 'stat' }>;

const MORALE_TYPE_NAMES = new Set(Object.values(MORALE_TYPES).map((t) => t.name));

const UNIT_WORD = { phases: 'phase', days: 'day', nights: 'night' } as const;

type RiskResult = NonNullable<Extract<GameEvent, { kind: 'challenge' }>['results'][number]['risk']>;

/** "was hit (24%)", "was safe (0%)", "lost 4", "was blown back 2 tiles". */
function riskWords(r: RiskResult): string {
  switch (r.kind) {
    case 'chance':
      return r.hit ? `was hit (${r.value}% chance)` : `was safe (${r.value}% chance)`;
    case 'threshold':
      return r.hit ? 'was over the line' : 'was safe';
    case 'loss':
      return r.hit ? `lost ${r.value}` : 'lost nothing';
    case 'chain':
      return r.hit ? `was blown back ${r.value} tile${r.value === 1 ? '' : 's'}` : 'held on';
  }
}

const SPECIAL_NAME: Record<StationSpecialId, string> = {
  scoutReport: 'the Scout Report',
};

/** What one side of a trade handed over: "Trail Mix and 2 Wood", or nothing. */
export const tradeWords = (side: Extract<GameEvent, { kind: 'swap' }>['gives']): string =>
  listNames([
    ...side.items.map((id) => ITEMS[id]?.name ?? 'an item'),
    ...Object.entries(side.resources).map(([r, n]) => `${n} ${resourceName(r)}`),
  ]);

/** "1 food card", "Trail Mix and 2 Wood", "2 Energy". */
export function describePaid(paid: ChallengePaid): string {
  const parts: string[] = [];
  for (const id of paid.items) parts.push(`a ${ITEMS[id]?.name ?? id}`);
  if (paid.resources.length) parts.push(titleCase(resourcesTitle(paid.resources)));
  if (paid.caps) parts.push(`${paid.caps} cap${paid.caps === 1 ? '' : 's'}`);
  for (const [stat, n] of Object.entries(paid.stats) as [StatName, number][]) {
    parts.push(`${n} ${STAT_LABEL[stat]}`);
  }
  if (paid.durability) parts.push(`${paid.durability} clothing durability`);
  if (paid.toolUses) parts.push(`${paid.toolUses} tool use${paid.toolUses === 1 ? '' : 's'}`);
  return parts.length ? listNames(parts) : 'nothing';
}

export function describeLog(state: GameState, limit = 10): LogLine[] {
  const name = (id: HikerId) => state.hikers.find((h) => h.id === id)?.name ?? 'A hiker';
  const lines: LogLine[] = [];
  const events = state.log;

  // Stat changes straight after an event, with one of these causes, belong to it.
  const takeStats = (from: number, causes: string[]) => {
    const taken: StatEvent[] = [];
    let i = from;
    for (; i < events.length; i++) {
      const e = events[i];
      if (e?.kind !== 'stat' || !causes.includes(e.cause)) break;
      taken.push(e);
    }
    return { taken, next: i };
  };
  const costsOf = (stats: StatEvent[], hikerId: HikerId) =>
    stats
      .filter((s) => s.hikerId === hikerId)
      .map((s) => signed(s.to - s.from, s.stat))
      .join(', ');

  // A night event's own sentences say what it did, so the losses it logged on
  // the way fold into it. Injuries from a stat hitting 0, and passing out, still show.
  const folded = new Set<number>();
  for (const e of events) {
    if (e.kind !== 'nightEvent') continue;
    const cause = NIGHT_CREATURE_BY_ID[e.creatureId]?.name;
    for (const d of events) {
      if (d.id < e.from || d.id >= e.id || d.kind === 'passedOut') continue;
      if ((d.kind === 'injury' || d.kind === 'partyInjury') && d.cause !== cause) continue;
      folded.add(d.id);
    }
  }
  // A trait's line with a heart over the hiker says the stat it gave ("Live
  // Laugh Love: Kai +1 Energy."), so the stat change just before it folds in.
  events.forEach((e, at) => {
    const prev = events[at - 1];
    if (e.kind !== 'trait' || !e.mark || !('heart' in e.mark) || prev?.kind !== 'stat') return;
    if (prev.hikerId === e.hikerId && prev.cause === e.trait) folded.add(prev.id);
  });

  for (let i = 0; i < events.length;) {
    const e = events[i] as GameEvent;
    i += 1;
    if (folded.has(e.id)) continue;
    switch (e.kind) {
      case 'move': {
        const { taken, next } = takeStats(i, ['Move', 'Move All', 'Moved with the group']);
        i = next;
        const tile = state.section.tiles[e.to];
        const where = tile ? tileName(tile) : 'a new tile';
        const own = costsOf(taken, e.hikerId);
        const cost = own ? ` (${own})` : '';
        const found = e.revealed?.length ? ` Revealed ${describeNodes(e.revealed)}.` : '';
        const carrying = e.carried?.length ? `, carrying ${listNames(e.carried.map(name))}` : '';
        const text = e.brought.length
          ? `${name(e.hikerId)} led ${listNames(e.brought.map(name))} to ${where}${carrying}${cost}.${found}`
          : `${name(e.hikerId)} moved to ${where}${carrying}${cost}.${found}`;
        lines.push({ id: e.id, text, tone: 'move' });
        break;
      }
      case 'sleep': {
        const { taken, next } = takeStats(i, ['Sleep']);
        i = next;
        const gain = costsOf(taken, e.hikerId);
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} slept${gain ? ` (${gain})` : ''}.`,
          tone: 'rest',
        });
        break;
      }
      case 'scavenge': {
        const { taken, next } = takeStats(i, ['Scavenge']);
        i = next;
        const cost = costsOf(taken, e.hikerId);
        const found: string[] = [];
        if (e.resources.length) found.push(titleCase(resourcesTitle(e.resources)));
        if (e.caps) found.push(`${e.caps} acorn cap${e.caps === 1 ? '' : 's'}`);
        for (const id of e.items ?? []) found.push(`a ${ITEMS[id]?.name ?? id}`);
        const what = found.length ? listNames(found) : 'nothing';
        const left = e.left ? ` ${e.left} more didn’t fit.` : '';
        lines.push({
          id: e.id,
          text: e.dropped
            ? `${name(e.hikerId)} scavenged, but it slipped away (Butterfingers${cost ? `, ${cost}` : ''}).`
            : e.empty
              ? `${name(e.hikerId)} kept an Empty card: nothing${cost ? ` (${cost})` : ''}.`
              : `${name(e.hikerId)} scavenged ${what}${cost ? ` (${cost})` : ''}.${left}`,
          tone: e.dropped ? 'drain' : 'scavenge',
        });
        break;
      }
      case 'tend': {
        const { taken, next } = takeStats(i, ['Tend']);
        i = next;
        const cost = costsOf(taken, e.hikerId);
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} tended the land (Abundance ${e.from} → ${e.to}${cost ? `, ${cost}` : ''}).`,
          tone: 'scavenge',
        });
        break;
      }
      case 'give': {
        const what = e.resource
          ? `${e.count ? `${e.count} ` : ''}${resourceName(e.resource)}`
          : `the ${ITEMS[e.itemId ?? '']?.name ?? 'item'}`;
        lines.push({
          id: e.id,
          text: e.taken
            ? `${name(e.toId)} took ${what} from ${name(e.fromId)}.`
            : `${name(e.fromId)} gave ${what} to ${name(e.toId)}.`,
          tone: 'scavenge',
        });
        break;
      }
      // A trade (97, section 5): "Finn traded 3 Wood to Ellie for Trail Mix and 2 Fish."
      case 'swap': {
        const [gave, got] = [tradeWords(e.gives), tradeWords(e.gets)];
        const [from, to] = [name(e.fromId), name(e.toId)];
        lines.push({
          id: e.id,
          text: !got
            ? `${from} gave ${gave} to ${to}.`
            : !gave
              ? `${to} gave ${got} to ${from}.`
              : `${from} traded ${gave} to ${to} for ${got}.`,
          tone: 'scavenge',
        });
        break;
      }
      case 'returned':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} returned ${e.count ? `${e.count} ` : ''}${resourceName(e.resource)} to nature (+${(e.count ?? 1) * BALANCE.abundance.returnToNature} Abundance).`,
          tone: 'scavenge',
        });
        break;
      case 'recovered':
        lines.push({
          id: e.id,
          text:
            e.to !== undefined && e.from !== undefined
              ? `Overnight, Abundance recovered (${e.from} → ${e.to}).`
              : `Overnight, ${listNames((e.nodes ?? []).map((n) => NODE_NAME[n]))} Abundance recovered (+1).`,
          tone: 'rest',
        });
        break;
      case 'ability': {
        const label = e.abilityId.charAt(0).toUpperCase() + e.abilityId.slice(1);
        const { taken, next } = takeStats(i, [label]);
        i = next;
        const change = costsOf(taken, e.hikerId);
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} used ${label}${change ? ` (${change})` : ''}.`,
          tone: 'ability',
        });
        break;
      }
      case 'stat': {
        if (e.cause === 'injury') break; // Folded into the injury line.
        if (e.cause === STORM_CAUSE) break; // Folded into the storm's line.
        if (FOLDED_STAT_CAUSES.has(e.cause)) break; // Folded into the step's own line (77).
        // A level's Appetite (54, section 2; Black Diamond's once a day since 59,
        // section 18): one line for the party.
        if (LEVEL_NAMES.has(e.cause)) {
          while (i < events.length) {
            const next = events[i];
            if (next?.kind !== 'stat' || next.cause !== e.cause) break;
            i += 1;
          }
          const d = difficultyOf(state);
          const n = Math.max(1, d.appetitePerPhase || d.appetitePerDay);
          lines.push({ id: e.id, text: `${e.cause}: −${n} Appetite.`, tone: 'drain' });
          break;
        }
        const camp = ['No sleep', 'End of day'];
        if (camp.includes(e.cause)) {
          // One line per hiker for the night's drains.
          const parts = [e];
          while (i < events.length) {
            const next = events[i];
            if (next?.kind !== 'stat' || next.hikerId !== e.hikerId || !camp.includes(next.cause))
              break;
            parts.push(next);
            i += 1;
          }
          const text = parts
            .map((p) => `${signed(p.to - p.from, p.stat)} (${p.cause.toLowerCase()})`)
            .join(', ');
          lines.push({ id: e.id, text: `${name(e.hikerId)}: ${text}.`, tone: 'drain' });
          break;
        }
        // A morale type at the end of a phase (Phase 10.7): "Finn +1 Morale (Extrovert)."
        if (e.stat === 'morale' && MORALE_TYPE_NAMES.has(e.cause)) {
          lines.push({
            id: e.id,
            text: `${name(e.hikerId)} ${signed(e.to - e.from, e.stat)} (${e.cause}).`,
            tone: 'drain',
          });
          break;
        }
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)}: ${signed(e.to - e.from, e.stat)} (${e.cause}${e.why ? `: ${e.why}` : ''}).`,
          tone: 'drain',
        });
        break;
      }
      case 'injury':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} took an injury (${e.cause}): ${e.injuries} of ${injuryLimit(state)}. Stats below ${injuryRaiseTo(state)} rise to ${injuryRaiseTo(state)}.`,
          tone: 'injury',
        });
        break;
      // Black Diamond's party injuries (59-60-game-text.md, "Party injuries").
      case 'partyInjury':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} was hurt: a party injury (${e.filled} of ${e.slots}).`,
          tone: 'injury',
        });
        break;
      case 'partyInjuryHealed':
        lines.push({
          id: e.id,
          text: `A new area: the party heals an injury (${e.filled} of ${e.slots}).`,
          tone: 'rest',
        });
        break;
      case 'weatherChanged': {
        const to = WEATHERS[e.to];
        const days = `${e.days} day${e.days === 1 ? '' : 's'}`;
        const text =
          e.to === 'clear'
            ? `The ${WEATHERS[e.from].name.toLowerCase()} is over: clear skies.`
            : `${to.name} for the next ${days}. ${to.line}`;
        lines.push({ id: e.id, text, tone: 'phase' });
        break;
      }
      case 'nodesChanged': {
        const tiles = [...e.tiles, ...(e.spread ?? [])]
          .map((id) => state.section.tiles[id])
          .filter((t) => !!t)
          .map((t) => tileName(t));
        const verb =
          e.state === 'flooded' ? 'flooded' : e.state === 'frozen' ? 'froze over' : 'caught fire';
        const where = listNames(tiles);
        const text = e.spread?.length
          ? `The fire spread to ${where}.`
          : `A node ${verb} on ${where}.`;
        lines.push({ id: e.id, text, tone: 'drain' });
        break;
      }
      case 'trait':
        lines.push({ id: e.id, text: e.bare ? e.text : `${e.trait}: ${e.text}`, tone: 'rest' });
        break;
      case 'xp':
        if (e.quiet) break;
        lines.push({
          id: e.id,
          text:
            e.none === 'row'
              ? `${name(e.hikerId)} got no XP (${e.cause}): crafting and finds give XP only on a hiker’s first day on a row.`
              : `${name(e.hikerId)} gained ${e.xp} XP (${e.cause}).`,
          tone: e.none ? 'drain' : 'rest',
        });
        break;
      // A challenge gone without being played: the whole party's XP (59, section 20).
      case 'partyXp':
        lines.push({
          id: e.id,
          text: `${
            e.how === 'burned'
              ? `${e.hikerId ? name(e.hikerId) : 'Someone'} burned away the challenge`
              : e.how === 'skipped'
                ? 'Skipped it'
                : 'Minigame Master'
          }: everyone gains ${e.xp} XP.`,
          tone: 'rest',
        });
        break;
      case 'levelReached':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} reached level ${e.level}! They pick a trait at the next camp.`,
          tone: 'ability',
        });
        break;
      case 'traitGained': {
        const trait = e.traitId ? (TRAITS[e.traitId]?.name ?? e.traitId) : undefined;
        const got = trait ?? `a new ${e.slot ? SLOT_WORDS[e.slot] : 'slot'}`;
        const replaced = e.replaced ? ` in place of ${TRAITS[e.replaced]?.name ?? e.replaced}` : '';
        const why = e.level ? `level ${e.level}` : e.cause;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} got ${got}${replaced} (${why}).`,
          tone: 'ability',
        });
        break;
      }
      case 'calledOff':
        lines.push({
          id: e.id,
          text: calledOffLine(name(e.hikerId), e.why, !!e.acted),
          tone: 'rest',
        });
        break;
      case 'freeAction':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)}’s action was free (${e.cause}).`,
          tone: 'rest',
        });
        break;
      case 'healed':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} healed ${e.healed === 1 ? 'an injury' : `${e.healed} injuries`} (${e.cause}): ${e.injuries} of ${injuryLimit(state)} left.`,
          tone: 'rest',
        });
        break;
      case 'passedOut': {
        const nights = `${e.countdown} night${e.countdown === 1 ? '' : 's'}`;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} passed out! Left alone, they abandon the hike in ${nights}.`,
          tone: 'injury',
        });
        break;
      }
      case 'shortfall': {
        // "Gdog didn't have enough Wood: −4 Energy (Tier I)." (47, section 1.2)
        const tier = ['I', 'II', 'III', 'IV', 'V'][e.tier - 1] ?? String(e.tier);
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} didn’t have enough ${e.what}: ${e.penalty} (Tier ${tier}).`,
          tone: 'drain',
        });
        break;
      }
      case 'itemGone': {
        const item = ITEMS[e.itemId]?.name ?? 'an item';
        const text = {
          worn: `${name(e.hikerId)}’s ${item} wore out (${e.cause}).`,
          used: `${name(e.hikerId)} used up the ${item}${e.cause ? ` (${e.cause})` : ''}.`,
          eaten: `${name(e.hikerId)} finished the ${item}.`,
          broke: `${name(e.hikerId)}’s ${item} broke (${e.cause}).`,
        }[e.why];
        lines.push({ id: e.id, text, tone: 'drain' });
        break;
      }
      case 'dressed': {
        const item = ITEMS[e.itemId]?.name ?? 'clothes';
        const text = e.by
          ? `${name(e.by)} took the ${item} off ${name(e.hikerId)}.`
          : e.on
            ? `${name(e.hikerId)} put on the ${item}.`
            : `${name(e.hikerId)} took off the ${item}.`;
        lines.push({ id: e.id, text, tone: 'scavenge' });
        break;
      }
      case 'overlook': {
        const n = e.tileIds.length;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} looked out from the Overlook: ${n} tile${n === 1 ? '' : 's'} revealed.`,
          tone: 'challenge',
        });
        break;
      }
      case 'scouted': {
        const item = ITEMS[e.itemId]?.name ?? 'A scouting tool';
        const n = e.tileIds.length;
        const where =
          e.row !== undefined ? 'along that row' : n === 1 ? 'there' : `around ${name(e.hikerId)}`;
        const text = e.counts
          ? `${item}: ${e.counts.challenge} challenge${e.counts.challenge === 1 ? '' : 's'}, ${e.counts.opportunity} ${e.counts.opportunity === 1 ? 'opportunity' : 'opportunities'} and ${e.counts.trial} Trial${e.counts.trial === 1 ? '' : 's'} ${where}.`
          : `${name(e.hikerId)} scouted ${n} tile${n === 1 ? '' : 's'} with the ${item}.`;
        lines.push({ id: e.id, text, tone: 'challenge' });
        break;
      }
      case 'satByFire': {
        const cheered = e.cheered.map(name);
        const gain =
          cheered.length > 1
            ? ` ${cheered.slice(0, -1).join(', ')} and ${cheered.at(-1)} gain Morale.`
            : cheered.length
              ? ` ${cheered[0]} gains Morale.`
              : '';
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} sits by the fire.${gain}`,
          tone: 'scavenge',
        });
        break;
      }
      case 'crafted': {
        const item = ITEMS[e.itemId]?.name ?? 'an item';
        const quality = e.quality ? ` (Quality ${e.quality})` : '';
        const how = e.blueprint ? ' from its blueprint' : '';
        const learned = e.learned ? ', and learned its blueprint' : '';
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} crafted a ${item}${quality}${how}${learned}.`,
          tone: 'scavenge',
        });
        break;
      }
      case 'craftTierLearned':
        lines.push({
          id: e.id,
          text: tierLearnedLog(name(e.hikerId), e.itemType, e.tier, e.crafted),
          tone: 'scavenge',
        });
        break;
      case 'found':
        lines.push({ id: e.id, text: `Found ${e.name}.`, tone: 'scavenge' });
        break;
      case 'wrapped': {
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} made a Tier ${tierLabel(e.tier)} ${presentName(e)}.`,
          tone: 'scavenge',
        });
        break;
      }
      case 'presentOpened': {
        const got = (e.items ?? []).map((i) => ITEMS[i.itemId]?.name ?? i.itemId).join(' and ');
        lines.push({
          id: e.id,
          text: got
            ? `${name(e.hikerId)} opened a ${presentName(e)}: ${got}!`
            : `${name(e.hikerId)} opened a ${presentName(e)}.`,
          tone: 'scavenge',
        });
        break;
      }
      case 'leftHere':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)}’s bag is full: the ${ITEMS[e.itemId]?.name ?? 'item'} waits on the tile (${e.cause}).`,
          tone: 'scavenge',
        });
        break;
      case 'pickedUp':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} picked up the ${ITEMS[e.itemId]?.name ?? 'item'}.`,
          tone: 'scavenge',
        });
        break;
      case 'presentGone': {
        const did = { parts: 'took apart', eaten: 'ate', smashed: 'smashed' }[e.how];
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} ${did} a ${e.color ? presentName({ color: e.color }) : 'Present'} (${e.trait}).`,
          tone: 'scavenge',
        });
        break;
      }
      case 'blueprintFound': {
        const item = ITEMS[e.itemId]?.name ?? 'an item';
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} found the ${item} blueprint (${e.cause}).`,
          tone: 'scavenge',
        });
        break;
      }
      case 'taught': {
        const item = ITEMS[e.itemId]?.name ?? 'a';
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} taught ${name(e.toId)} the ${item} blueprint (−${e.morale} Morale).`,
          tone: 'rest',
        });
        break;
      }
      case 'shelterPlaced': {
        const item = ITEMS[e.itemId]?.name ?? 'A shelter';
        const tile = state.section.tiles[e.tileId];
        const where = tile ? tileName(tile) : 'the tile';
        const nights = `${e.nights} night${e.nights === 1 ? '' : 's'}`;
        const text = e.hikerId
          ? `${name(e.hikerId)} put up a ${item} on ${where} (${nights}).`
          : `A ${item} now stands on ${where} (${nights}).`;
        lines.push({ id: e.id, text, tone: 'rest' });
        break;
      }
      case 'shelterSetUp': {
        const item = ITEMS[e.itemId]?.name ?? 'shelter';
        const tile = state.section.tiles[e.tileId];
        const where = tile ? tileName(tile) : 'the tile';
        const left = `${e.left} left`;
        const text = e.hikerId
          ? `${name(e.hikerId)} set up the ${item} on ${where} (${left}).`
          : `A ${item} now stands on ${where} (${left}).`;
        lines.push({ id: e.id, text, tone: 'rest' });
        break;
      }
      case 'shelterPackedUp': {
        const item = ITEMS[e.itemId]?.name ?? 'shelter';
        const text = e.auto
          ? `${name(e.hikerId)} packed up the ${item} on the way out.`
          : `${name(e.hikerId)} packed up the ${item}.`;
        lines.push({ id: e.id, text, tone: 'rest' });
        break;
      }
      case 'shelterWornOut': {
        const item = ITEMS[e.itemId]?.name ?? 'shelter';
        lines.push({
          id: e.id,
          text: `The ${item} is worn out and was thrown away.`,
          tone: 'drain',
        });
        break;
      }
      case 'shelterGone': {
        const item = ITEMS[e.itemId]?.name ?? 'shelter';
        const tile = state.section.tiles[e.tileId];
        const where = tile ? ` on ${tileName(tile)}` : '';
        lines.push({
          id: e.id,
          text: `The ${item}${where} has had its last night.`,
          tone: 'drain',
        });
        break;
      }
      case 'ate': {
        const item = ITEMS[e.itemId]?.name ?? 'some food';
        const left =
          e.bitesLeft > 0 ? ` (${e.bitesLeft} bite${e.bitesLeft === 1 ? '' : 's'} left)` : '';
        const whose = e.fromHikerId ? `${name(e.fromHikerId)}’s ` : 'the ';
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} ate ${whose}${item}${left}.`,
          tone: 'rest',
        });
        break;
      }
      case 'biteKept': {
        const item = ITEMS[e.itemId]?.name ?? 'food';
        lines.push({ id: e.id, text: `Lucky: the ${item} bite wasn’t used up.`, tone: 'scavenge' });
        break;
      }
      case 'used': {
        const item = ITEMS[e.itemId]?.name ?? 'an item';
        const on = e.everyone
          ? ' for everyone here'
          : e.targetId === e.hikerId
            ? ''
            : ` on ${name(e.targetId)}`;
        const did = e.detail ? `: ${e.detail}` : '';
        lines.push({ id: e.id, text: `${name(e.hikerId)} used ${item}${on}${did}.`, tone: 'rest' });
        break;
      }
      case 'carry': {
        const text = {
          pickedUp: `${name(e.carrierId)} picked up ${name(e.hikerId)} to carry them.`,
          putDown: `${name(e.carrierId)} put ${name(e.hikerId)} down.`,
          dropped: `${name(e.carrierId)} dropped ${name(e.hikerId)}.`,
        }[e.how];
        lines.push({ id: e.id, text, tone: e.how === 'dropped' ? 'injury' : 'move' });
        break;
      }
      case 'woke':
        lines.push({ id: e.id, text: `${name(e.hikerId)} woke up (${e.cause}).`, tone: 'rest' });
        break;
      case 'countdown':
        lines.push({
          id: e.id,
          text:
            e.left > 0
              ? `${name(e.hikerId)} spent the night alone: ${e.left} night${e.left === 1 ? '' : 's'} left.`
              : `${name(e.hikerId)} spent another night alone.`,
          tone: 'injury',
        });
        break;
      case 'abandoned':
        lines.push({
          id: e.id,
          text:
            e.why === 'countdown'
              ? `${name(e.hikerId)} was left alone too long and abandoned the hike.`
              : e.why === 'leftBehind'
                ? `${name(e.hikerId)} was left behind on the trail and abandoned the hike.`
                : e.why === 'oneLife'
                  ? `${name(e.hikerId)} passed out, and is out of the hike (One Life).`
                  : `${name(e.hikerId)} abandoned the hike.`,
          tone: 'injury',
        });
        break;
      case 'hikeOver':
        lines.push({ id: e.id, text: `The hike is over (Day ${e.day}).`, tone: 'phase' });
        break;
      case 'outOfTime':
        lines.push({
          id: e.id,
          text: `Out of time: the party didn't reach the summit by day ${e.day}.`,
          tone: 'injury',
        });
        break;
      case 'checkedIn': {
        const who = listNames(e.hikerIds.map(name));
        lines.push({
          id: e.id,
          text: `${who} checked in at the checkpoint (+${e.xp} XP${e.hikerIds.length > 1 ? ' each' : ''}).`,
          tone: 'move',
        });
        break;
      }
      case 'stationOpened':
        lines.push({
          id: e.id,
          text: `Everyone is in. The ranger station at checkpoint ${e.checkpoint} is open.`,
          tone: 'phase',
        });
        break;
      case 'summit':
        lines.push({ id: e.id, text: 'The party reached the summit!', tone: 'phase' });
        break;
      case 'bought': {
        const what = e.special
          ? SPECIAL_NAME[e.special]
          : e.blueprint
            ? `the ${ITEMS[e.blueprint]?.name ?? 'item'} blueprint`
            : e.resource
              ? `${e.count ?? 1} ${resourceName(e.resource)}`
              : `a ${ITEMS[e.itemId ?? '']?.name ?? 'item'}`;
        const who = e.hikerId && !e.special ? ` for ${name(e.hikerId)}` : '';
        lines.push({
          id: e.id,
          text: `${e.mystery ? 'A mystery card turned over: ' : 'Bought '}${what}${who} (${e.price} caps).`,
          tone: 'scavenge',
        });
        break;
      }
      case 'sold': {
        const what = e.resource
          ? `${e.count ?? 1} ${resourceName(e.resource)}`
          : `the ${ITEMS[e.itemId ?? '']?.name ?? 'item'}`;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} sold ${what} for ${e.caps} cap${e.caps === 1 ? '' : 's'}.`,
          tone: 'scavenge',
        });
        break;
      }
      case 'geoCache': {
        // 76-game-text.md, "The Geocache".
        const item = ITEMS[e.itemId]?.name ?? 'item';
        const text =
          e.step === 'opened'
            ? `${name(e.hikerId ?? '')} opened a capsule: ${item}.`
            : e.step === 'given'
              ? `${item} went to ${name(e.hikerId ?? '')}.`
              : `No room for ${item}. It stayed in the geocache.`;
        lines.push({ id: e.id, text, tone: e.step === 'lost' ? 'drain' : 'scavenge' });
        break;
      }
      case 'traded':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} traded the ${ITEMS[e.gave]?.name ?? 'item'} to Allen for the ${ITEMS[e.got]?.name ?? 'item'}.`,
          tone: 'scavenge',
        });
        break;
      // The Merchant's pop-up (51-past-hikes-pop-up-shops-and-trail-signs.md, section 2.3).
      // The Storm (54-game-text.md).
      case 'stormMoved':
        lines.push({
          id: e.id,
          text: e.rows > 1 ? 'The storm moves up two rows.' : 'The storm moves up a row.',
          tone: 'phase',
        });
        break;
      // Black Diamond's areas (56-game-text.md, "The areas").
      case 'areaReached':
        lines.push({
          id: e.id,
          text: `The party reached ${areaDef(e.area).the}. Every challenge from here is Tier ${ROMAN[e.tier] ?? e.tier}.`,
          tone: 'phase',
        });
        break;
      case 'endlessEnded':
        lines.push({
          id: e.id,
          text: `The party ended the hike on loop ${e.loop}, ${e.rows} rows up.`,
          tone: 'phase',
        });
        break;
      case 'loopReached':
        lines.push({
          id: e.id,
          text:
            e.loop === 1
              ? 'The party kept going past the summit. Loop 1 starts in the morning.'
              : `The party reached the end of loop ${e.loop - 1}. Loop ${e.loop} starts in the morning.`,
          tone: 'phase',
        });
        break;
      case 'stormCaughtUp':
        lines.push({
          id: e.id,
          text: `The storm caught up to ${areaDef(e.area).whose} edge. It will wait a day.`,
          tone: 'phase',
        });
        break;
      case 'stormCaught':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} is caught in the storm: Lost ${e.lost}, −${e.lost} Energy.`,
          tone: 'drain',
        });
        break;
      case 'popupGone':
        lines.push({
          id: e.id,
          text: `${popupName(e.themeId)} packed up for the day. It’ll pop up somewhere else tomorrow.`,
          tone: 'phase',
        });
        break;
      case 'popupNew':
        lines.push({
          id: e.id,
          text: `${popupName(e.themeId)} popped up on the trail!`,
          tone: 'phase',
        });
        break;
      // New stock for caps (53-dec-7, section 7).
      case 'popupRestock':
        lines.push({
          id: e.id,
          text: e.one
            ? `${popupName(e.themeId)} swapped a card for something new (${e.price} cap${e.price === 1 ? '' : 's'}).`
            : `${popupName(e.themeId)} put out new stock (${e.price} caps).`,
          tone: 'scavenge',
        });
        break;
      case 'nextSection':
        lines.push({
          id: e.id,
          text: `A free night at the station, then on into ${biome(e.biome).the} (section ${e.section + 1}).`,
          tone: 'phase',
        });
        break;
      case 'phase':
        lines.push({ id: e.id, text: `Day ${e.day} · ${PHASE_LABEL[e.phase]}`, tone: 'phase' });
        break;
      case 'challenge': {
        const card = cardName(e.cardId, e.version) ?? 'A challenge';
        // The stat costs it paid are already in this line.
        while (i < events.length) {
          const next = events[i];
          if (next?.kind !== 'stat' || next.cause !== paidCause(card)) break;
          i += 1;
        }
        const def = CARDS[e.cardId];
        const shown = def && def.kind !== 'trial' ? def : undefined;
        const deal = shown?.kind === 'opportunity';
        const picked = shown?.scope === 'select' || shown?.scope === 'one';
        const parts = e.results.map((r) => {
          const who = r.hikerId ? name(r.hikerId) : 'the party';
          const paid = r.paid ? describePaid(r.paid) : 'nothing';
          if (r.risk) {
            const spent = paid === 'nothing' ? '' : ` spent ${paid} and`;
            return `${who}${spent} ${riskWords(r.risk)}`;
          }
          if (picked) return r.passed ? `${who} took part` : `${who} sat out`;
          if (shown?.spendAny) return `${who} spent ${paid}`;
          if (deal) return r.passed ? `${who} took the deal` : `${who} skipped it`;
          if (!r.passed) return r.hikerId ? `${who} failed` : `${who} didn’t pay`;
          if (r.harness) return `${who} passed with the Harness`;
          return paid === 'nothing' ? `${who} passed` : `${who} paid ${paid}`;
        });
        lines.push({
          id: e.id,
          text: `${card}: ${parts.length ? parts.join(' · ') : 'nobody here was affected'}.`,
          tone: 'challenge',
        });
        break;
      }
      case 'moved': {
        const tile = state.section.tiles[e.to];
        const where = tile ? tileName(tile) : 'a new tile';
        const verb = {
          swept: 'was swept to',
          back: 'went back to',
          blown: 'was blown back to',
          falseTrail: 'followed false trail markers to',
          tunnel: 'took the secret tunnel to',
          chased: 'was chased back to',
        }[e.how];
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} ${verb} ${where} (${e.cause}).`,
          tone: 'injury',
        });
        break;
      }
      case 'trial': {
        const card = CARDS[e.cardId];
        const trialName = card?.name ?? 'A Trial';
        const who = listNames((e.hikerIds ?? []).map(name));
        const text =
          e.outcome === 'started'
            ? `Trial: ${trialName}${/[.!?]$/.test(trialName) ? '' : '.'} ${card?.kind === 'trial' ? cardText(card, card.goalText) : ''}`
            : e.outcome === 'passed'
              ? `${trialName}: done in time.`
              : e.outcome === 'failed'
                ? `${trialName}: time’s up for ${who}.`
                : e.outcome === 'reached'
                  ? `${who} made it for ${trialName} on day ${e.days ?? 1}.`
                  : e.outcome === 'paid'
                    ? `${trialName}: the ranger took ${e.taken ?? 0} and paid ${e.caps ?? 0} caps.`
                    : `${trialName} is over.`;
        lines.push({ id: e.id, text: text.trim(), tone: 'challenge' });
        break;
      }
      case 'pressed': {
        const card = CARDS[e.cardId];
        const cardName = card?.name ?? 'An opportunity';
        const button =
          card && card.kind !== 'trial' ? card.buttons?.find((b) => b.id === e.button) : undefined;
        const who = e.hikerId ? name(e.hikerId) : 'The party';
        const text =
          button?.kind === 'slots'
            ? `${who} pulled and won ${e.note}`
            : button?.kind === 'buy'
              ? `the party ${e.note}${e.note.startsWith('paid') ? ' for a resource' : ''}`
              : button?.kind === 'revealConnected' ||
                  button?.kind === 'take' ||
                  button?.kind === 'go'
                ? `${who} ${e.note}`
                : e.note;
        lines.push({ id: e.id, text: `${cardName}: ${text}.`, tone: 'challenge' });
        break;
      }
      case 'soaked': {
        // 47-opportunities-and-new-challenges.md, section 7.8.
        const H = BALANCE.opportunities.hotSprings;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} soaked in the hot springs: +${H.energy} Energy, +${H.morale} Morale, Refreshed.`,
          tone: 'challenge',
        });
        break;
      }
      case 'infoboardPin':
        lines.push({
          id: e.id,
          text: `A poster went up on the Trail Infoboard: ${CARDS[e.cardId]?.name ?? 'a challenge'} (−${e.caps} ${e.caps === 1 ? 'cap' : 'caps'}).`,
          tone: 'challenge',
        });
        break;
      case 'challengeOpened': {
        // Only the Woods Monster's opening has a line (53-dec-7, section 17): what he replaced.
        if (!e.replaced) break;
        const was = cardName(e.replaced.cardId, e.replaced.version) ?? 'a challenge';
        lines.push({
          id: e.id,
          text: `The Woods Monster was waiting where ${was} should have been.`,
          tone: 'challenge',
        });
        break;
      }
      // His Dodge and his gift (84-woods-monster-entrance-gift-and-song.md, sections 3.3 and 4).
      case 'monsterTook': {
        const was = cardName(e.replaced.cardId, e.replaced.version) ?? 'a challenge';
        // A name that ends in "!" needs no full stop.
        const took = `The Woods Monster took ${was}${/[!?]$/.test(was) ? '' : '.'}`;
        const who = listNames(e.failed.map((f) => name(f.hikerId)));
        const up = e.to - e.from;
        lines.push({
          id: e.id,
          text: !e.failed.length
            ? `${took} Everyone passed.`
            : `${took} ${who} failed${up > 0 ? `: +${up} Abundance` : ''}.`,
          tone: 'challenge',
        });
        break;
      }
      case 'monsterGift':
        lines.push({ id: e.id, text: giftLine(e.gift), tone: 'challenge' });
        break;
      case 'revealedCard': {
        const tile = state.section.tiles[e.tileId];
        const where = tile ? tileName(tile) : 'A tile';
        lines.push({
          id: e.id,
          text: `${where}’s card is known now: ${cardName(e.cardId, e.version) ?? 'a challenge'} (${e.cause}).`,
          tone: 'challenge',
        });
        break;
      }
      case 'wonderRevealed': {
        // Wonders are switched off for now (Phase 10.6): their lines don't show.
        if (!ENABLE_WONDERS) break;
        const name = WONDER_BY_ID[e.wonderId]?.name ?? 'a Wonder';
        lines.push({
          id: e.id,
          text: `Found a Wonder: ${name}!${e.cause ? ` (${e.cause})` : ''}`,
          tone: 'challenge',
        });
        break;
      }
      case 'wonderAccomplished': {
        if (!ENABLE_WONDERS) break;
        const def = WONDER_BY_ID[e.wonderId];
        const parts = Object.entries(e.picks).map(([id, pick]) => {
          const r = def?.rewards[pick.reward];
          const what = pick.itemId
            ? (ITEMS[pick.itemId]?.name ?? pick.itemId)
            : pick.node
              ? `+${r?.reward.kind === 'abundance' ? r.reward.amount : ''} ${NODE_NAME[pick.node]} Abundance`
              : (r?.title ?? 'a reward');
          return `${name(id)} took ${what}`;
        });
        lines.push({
          id: e.id,
          text: `${def?.name ?? 'The Wonder'} accomplished! ${parts.join(' · ')}.`,
          tone: 'challenge',
        });
        break;
      }
      case 'challengeChosen':
        lines.push({
          id: e.id,
          text: `The party chose ${CARDS[e.cardId]?.name ?? 'a challenge'} over ${CARDS[e.over]?.name ?? 'the other'}.`,
          tone: 'challenge',
        });
        break;
      case 'gained': {
        // "Mom · Dog Mom: +1 Wood." (42-phase-12e.md, section 1).
        if (e.hikerId) {
          const ids = e.noRoomIds ?? [];
          const chips = chipsOf(e.resources, e.items, 1, ids, (e.noRoom ?? 0) - ids.length);
          lines.push({
            id: e.id,
            text: stripLine(name(e.hikerId), e.cause, chips),
            tone: e.resources.length || e.items.length ? 'scavenge' : 'drain',
          });
          break;
        }
        const what: string[] = [];
        for (const id of e.items) what.push(`a ${ITEMS[id]?.name ?? id}`);
        if (e.resources.length) what.push(titleCase(resourcesTitle(e.resources)));
        const left = e.noRoom ?? 0;
        const behind = `${left} resource${left === 1 ? '' : 's'}`;
        const text = !e.hikerId
          ? `The party purse got ${e.caps ?? 0} cap${e.caps === 1 ? '' : 's'} (${e.cause}).`
          : !what.length
            ? `${name(e.hikerId)}’s pack is full: ${behind} left behind (${e.cause}).`
            : left > 0
              ? `${name(e.hikerId)} got ${listNames(what)}, and ${behind} didn’t fit (${e.cause}).`
              : `${name(e.hikerId)} got ${listNames(what)} (${e.cause}).`;
        lines.push({ id: e.id, text, tone: what.length ? 'scavenge' : 'drain' });
        break;
      }
      case 'condition': {
        const def = CONDITIONS[e.condition];
        const called = def?.name ?? e.condition;
        const how =
          e.stacks !== undefined
            ? `${called} ×${e.stacks}`
            : e.unit === 'weather'
              ? `${called} until the weather ends`
              : `${called} for ${e.remaining} ${UNIT_WORD[e.unit]}${e.remaining === 1 ? '' : 's'}`;
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} is ${how} (${e.cause}).`,
          tone: def?.kind === 'positive' ? 'rest' : 'injury',
        });
        break;
      }
      case 'conditionEnded':
        lines.push({
          id: e.id,
          text: `${name(e.hikerId)} is no longer ${CONDITIONS[e.condition]?.name ?? e.condition}.`,
          tone: 'drain',
        });
        break;
      case 'lost':
        lines.push({
          id: e.id,
          text: stripLine(
            name(e.hikerId),
            e.cause,
            chipsOf(e.resources, e.items, -1, [], 0, e.stats),
          ),
          tone: 'injury',
        });
        break;
      case 'watch':
        lines.push({ id: e.id, text: `${name(e.hikerId)} kept watch.`, tone: 'rest' });
        break;
      case 'nightEvent': {
        // Nobody hit: nothing to say (the window doesn't show either).
        if (!e.hits.length) break;
        const called = NIGHT_CREATURE_BY_ID[e.creatureId]?.called ?? e.creatureId;
        lines.push({
          id: e.id,
          text: `Night event: ${called.charAt(0).toUpperCase()}${called.slice(1)} came to camp.`,
          tone: 'challenge',
        });
        let part = 0;
        for (const hit of e.hits) {
          part += 1;
          lines.push({ id: e.id, part, text: `${hit.text} (${hit.chip})`, tone: 'injury' });
        }
        for (const s of safeLines(e.safe, name)) {
          part += 1;
          lines.push({ id: e.id, part, text: s.text, tone: 'rest' });
        }
        break;
      }
      case 'debug':
        lines.push({ id: e.id, text: `Debug: ${e.note}.`, tone: 'debug' });
        break;
    }
  }
  return withHikers(state, lines.slice(-limit));
}

/** Each line's hiker, where its event is about one hiker in the party. */
function withHikers(state: GameState, lines: LogLine[]): LogLine[] {
  const ids = new Set(lines.map((l) => l.id));
  const whose = new Map<number, HikerId>();
  for (const e of state.log) {
    if (!ids.has(e.id) || !('hikerId' in e) || typeof e.hikerId !== 'string') continue;
    const id = e.hikerId;
    if (state.hikers.some((h) => h.id === id)) whose.set(e.id, id);
  }
  return lines.map((l) => {
    const hikerId = whose.get(l.id);
    return hikerId ? { ...l, hikerId } : l;
  });
}

/** A pop-up's name ("Fancy Finn’s Pop-Up"). */
const popupName = (themeId: string): string =>
  STATION_THEME_BY_ID[themeId as keyof typeof STATION_THEME_BY_ID]?.popup.name ?? 'The Merchant';
