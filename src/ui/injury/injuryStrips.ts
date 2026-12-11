/**
 * The injury flash's strips (59-injuries-slots-and-black-diamond.md, section
 * 1; the words in 59-60-game-text.md, "Injury flash"): what each hurt hiker's
 * strip says, and its icon, from the log's new events.
 *
 * - One strip a hiker a moment: hurt (`{Name} is hurt`), passed out, or (on
 *   Black Diamond, with the party's injuries full) knocked out. Passing out
 *   or being knocked out wins over being hurt in the same moment.
 * - The small line: the cause and the count (`FALLING ROCKS · 2 OF 3`), the
 *   party's count for a filled slot (`… · PARTY 2 OF 3`), or the nights left
 *   (`… · LEFT BEHIND IN 2 NIGHTS`).
 * - The icon comes from the source, as data: a minigame's own icon, a card's
 *   alert, a paw (a moon for people) for a night event, the stat's or the
 *   condition's icon, an × for their choice, and the cross for the rest.
 */
import { injuryLimit } from '../../config/difficulty';
import { CONDITIONS } from '../../content/conditions';
import { NIGHT_CREATURE_BY_ID } from '../../content/nightEvents';
import type { GameEvent, GameState, HikerId, InjurySource } from '../../engine';
import { CONDITION_ICON } from '../conditions/conditionLook';
import type { IconName } from '../icons/paths';

/** A strip's icon: a minigame's own, or one of the game's icons. */
export type StripIcon = { minigame: string } | { icon: IconName };

export interface InjuryStrip {
  /** The event it's for (unique in the log). */
  key: string;
  hikerId: HikerId;
  /** Passed out or knocked out: the deeper flash, the dark icon and the longer hold. */
  out: boolean;
  /** A party slot filled (Black Diamond): its chip flies to the slot. */
  party?: { filled: number; slots: number };
  /** `{Name} is hurt`, `{Name} passed out` or `{Name} is knocked out`. */
  title: string;
  /** The small red line under it. */
  line: string;
  icon: StripIcon;
}

/** One moment's strips, shown together under one flash. */
export interface InjuryGroup {
  key: string;
  strips: InjuryStrip[];
  /** The party slots this moment filled (Black Diamond): they stamp as its chips land. */
  fills: number;
}

const STAT_ICON: Readonly<Record<string, IconName>> = {
  energy: 'battery',
  appetite: 'utensils',
};

/** The source's icon (59, section 1's table). */
export function sourceIcon(source: InjurySource): StripIcon {
  switch (source.kind) {
    case 'minigame':
      return source.id ? { minigame: source.id } : { icon: 'alert' };
    case 'card':
      return { icon: 'alert' };
    case 'night':
      return { icon: source.id && NIGHT_CREATURE_BY_ID[source.id]?.people ? 'moon' : 'paw' };
    case 'stat':
      return { icon: (source.id && STAT_ICON[source.id]) || 'medical' };
    case 'condition':
      return { icon: (source.id && CONDITION_ICON[source.id]) || 'medical' };
    case 'choice':
      return { icon: 'x' };
    case 'other':
      return { icon: 'medical' };
  }
}

/** The cause in the small line: `FALLING ROCKS`, `THE BEARS`, `APPETITE HIT 0`, `FROSTBITE`, `THEIR CHOICE`. */
export function causeWords(source: InjurySource, cause: string): string {
  switch (source.kind) {
    case 'night': {
      const creature = source.id ? NIGHT_CREATURE_BY_ID[source.id] : undefined;
      return creature ? `THE ${creature.name.toUpperCase()}` : cause.toUpperCase();
    }
    case 'stat':
      return source.id ? `${source.id.toUpperCase()} HIT 0` : cause.toUpperCase();
    case 'condition': {
      const name = source.id ? CONDITIONS[source.id]?.name : undefined;
      return (name ?? cause).toUpperCase();
    }
    case 'choice':
      return 'THEIR CHOICE';
    default:
      return cause.toUpperCase();
  }
}

/** `LEFT BEHIND IN 2 NIGHTS` (one night: `IN 1 NIGHT`). */
export const leftBehindWords = (nights: number): string =>
  `LEFT BEHIND IN ${nights} NIGHT${nights === 1 ? '' : 'S'}`;

const joined = (...parts: string[]) => parts.filter(Boolean).join(' · ');

/** The strips for these new events, one a hiker (the last word wins; passing out beats being hurt). */
export function injuryStrips(state: GameState, events: readonly GameEvent[]): InjuryStrip[] {
  const name = (id: HikerId) => state.hikers.find((h) => h.id === id)?.name ?? 'A hiker';
  const limit = injuryLimit(state);
  const byHiker = new Map<HikerId, InjuryStrip>();
  const put = (strip: InjuryStrip) => {
    const was = byHiker.get(strip.hikerId);
    if (was?.out && !strip.out) return;
    byHiker.delete(strip.hikerId);
    byHiker.set(strip.hikerId, strip);
  };
  // Who was knocked out (Black Diamond, the party's slots full): their passing out says so.
  const knocked = new Set<HikerId>();
  for (const e of events) {
    switch (e.kind) {
      case 'injury':
        if (e.partyFull) {
          knocked.add(e.hikerId);
          put({
            key: `i${e.id}`,
            hikerId: e.hikerId,
            out: true,
            title: `${name(e.hikerId)} is knocked out`,
            line: 'THE PARTY’S INJURIES ARE FULL',
            icon: sourceIcon(e.source),
          });
          break;
        }
        put({
          key: `i${e.id}`,
          hikerId: e.hikerId,
          out: false,
          title: `${name(e.hikerId)} is hurt`,
          line: joined(causeWords(e.source, e.cause), `${e.injuries} OF ${limit}`),
          icon: sourceIcon(e.source),
        });
        break;
      case 'partyInjury':
        put({
          key: `p${e.id}`,
          hikerId: e.hikerId,
          out: false,
          party: { filled: e.filled, slots: e.slots },
          title: `${name(e.hikerId)} is hurt`,
          line: joined(causeWords(e.source, e.cause), `PARTY ${e.filled} OF ${e.slots}`),
          icon: sourceIcon(e.source),
        });
        break;
      case 'passedOut':
        if (knocked.has(e.hikerId)) break;
        put({
          key: `o${e.id}`,
          hikerId: e.hikerId,
          out: true,
          title: `${name(e.hikerId)} passed out`,
          line: joined(e.cause ? causeWords(e.source, e.cause) : '', leftBehindWords(e.countdown)),
          icon: sourceIcon(e.source),
        });
        break;
      default:
        break;
    }
  }
  return [...byHiker.values()];
}

/** One moment's group, or null when nobody was hurt. */
export function injuryGroup(state: GameState, events: readonly GameEvent[]): InjuryGroup | null {
  const strips = injuryStrips(state, events);
  const fills = events.filter((e) => e.kind === 'partyInjury').length;
  return strips.length ? { key: strips[0]!.key, strips, fills } : null;
}

/** How long a group stays up (s): its last strip's drop delay and hold. */
export function groupHoldSec(
  group: InjuryGroup,
  t: { staggerSec: number; holdSec: number; outHoldSec: number },
): number {
  return Math.max(
    0,
    ...group.strips.map((s, i) => i * t.staggerSec + (s.out ? t.outHoldSec : t.holdSec)),
  );
}

/** The party fills in these groups (their slots stay empty on the plate until the chips land). */
export const partyFills = (groups: readonly InjuryGroup[]): number =>
  groups.reduce((n, g) => n + g.fills, 0);

/** When a group's party slots stamp (s from its start): as its last chip lands. */
export function landSec(group: InjuryGroup, t: { staggerSec: number; flySec: number }): number {
  const last = group.strips.findLastIndex((s) => s.party);
  return Math.max(0, last) * t.staggerSec + t.flySec;
}

// ── The party's plate (59, section 3) ──────────────────────────────────────

/** `{NAME} HURT · 2 SLOTS LEFT`, `… · 1 SLOT LEFT`, `… · NO SLOTS LEFT`. */
export function slotTagWords(name: string, left: number): string {
  const slots = left <= 0 ? 'NO SLOTS LEFT' : `${left} SLOT${left === 1 ? '' : 'S'} LEFT`;
  return `${name.toUpperCase()} HURT · ${slots}`;
}

/** The plate's tooltip (59-60-game-text.md, "Party injuries"). */
export function partyInjuriesTip(slots: number, back: number): string {
  const heals = back === 1 ? 'one' : String(back);
  return `The party can take ${slots} injuries. After that, an injured hiker is knocked out. Each new area heals ${heals}.`;
}

/** The slots shown filled: the state's, less those whose chips haven't landed yet. */
export function slotsShown(
  filled: number,
  slots: number,
  queuedFills: number,
  flying: number,
): number {
  return Math.max(0, Math.min(slots, filled - queuedFills - flying));
}
