/**
 * TLC Needed's bot (docs/design/98-new-games.md, section 6.8). It knows the
 * manual, and does something every [1.5 to 3] s.
 *
 * - **One device:** it goes to the manual once for each part, reads its page
 *   for [2] s, and comes back.
 * - **Two devices:** as the reader it says each part's answer, one at a time.
 *   As the fixer it does what it's told, or, when nobody's bot tells it, what
 *   it knows, after a while.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { CoopBot } from '../coopGames/frame';
import {
  baysOf,
  isRight,
  roleOf,
  tabsOf,
  unfixed,
  viewOf,
  type TlcAct,
  type TlcState,
} from './logic';
import {
  cellsUp,
  headingOf,
  keysToPress,
  numberOf,
  stepOf,
  wireToCut,
  type WireCount,
} from './manual';
import { WORDS } from './parts';

const TN = BALANCE.minigames.tlcNeeded;
const BOT = TN.bot;

interface Mem {
  /** The part it's on, and since when. */
  bay?: number;
  since?: number;
  /** One device: the parts it has read about. */
  read?: number[];
  /** When it does the next thing. */
  next?: number;
}

/** The next thing to do for a part. */
export function nextFor(s: TlcState, bay: number): TlcAct | null {
  const part = s.bays[bay];
  if (!part || part.fixed) return null;
  if (part.id === 'wires') return { k: 'cut', bay, wire: wireToCut(part, s, s.tier) };
  if (part.id === 'keys')
    return { k: 'press', bay, key: keysToPress(part, s, s.tier)[part.pressed.length]! };
  if (isRight(part, s, s.tier)) return { k: 'check', bay };
  if (part.id === 'power') {
    const want = cellsUp(part, s, s.tier);
    return { k: 'flip', bay, cell: part.cells.findIndex((c, i) => c.up !== want[i]) };
  }
  // Turned a step at a time, the short way.
  if (part.id === 'north') {
    const by = (headingOf(part, s, s.tier) - part.at + 360) % 360;
    return { k: 'turn', bay, to: (part.at + (by <= 180 ? TN.turnDeg : 360 - TN.turnDeg)) % 360 };
  }
  const to = part.id === 'dial' ? stepOf(part, s, s.tier) : numberOf(part, s, s.tier);
  return { k: 'turn', bay, to: part.at + Math.sign(to - part.at) };
}

export const tlcBot: CoopBot<TlcState, TlcAct> = (s, place, memory, rng, time) => {
  const mem = memory as Mem;
  const view = viewOf(s, place);
  if (s.end || !view) return null;
  const role = roleOf(s.players, place);
  // The signal first: the battery goes twice as fast without it.
  if (s.crank && view === 'trailmate') {
    const holds = s.crank.by.includes(place);
    if (!holds && !s.crank.by.length && s.crank.signal < BOT.crankAt)
      return { k: 'crank', on: true };
    if (holds && s.crank.signal >= 1) return { k: 'crank', on: false };
    if (holds) return null;
  }
  mem.next ??= time + wait(rng);
  if (role === 'reader') {
    const tabs = tabsOf(s.tier, s.players, place);
    const bay = unfixed(
      s,
      s.bays.map((_, i) => i),
    ).find((b) => tabs.includes(s.bays[b]!.id));
    if (bay === undefined || s.said[place]?.bay === bay || time < mem.next) return null;
    const { id } = s.bays[bay]!;
    if (s.pages[place] !== id) return { k: 'page', to: id };
    mem.next = time + wait(rng);
    return { k: 'say', bay };
  }
  const [bay] = unfixed(s, baysOf(s.players, place));
  if (bay === undefined) return null;
  const part = s.bays[bay]!;
  if (mem.bay !== bay) {
    mem.bay = bay;
    mem.since = time;
  }
  if (role === 'both') {
    mem.read ??= [];
    const known = mem.read.includes(bay);
    if (view === 'manual') {
      if (known) return time < mem.next ? null : { k: 'switch' };
      if (s.pages[place] !== part.id) return { k: 'page', to: part.id };
      if (part.id === 'wires' && s.counts[place] !== part.wires.length)
        return { k: 'count', to: part.wires.length as WireCount };
      mem.read.push(bay);
      mem.next = time + BOT.readSec;
      return null;
    }
    if (!known) {
      if (time < mem.next) return null;
      mem.next = time;
      return { k: 'switch' };
    }
  } else if (!s.said.some((x) => x?.bay === bay) && time < mem.since! + BOT.aloneSec) return null;
  if (time < mem.next) return null;
  const a = nextFor(s, bay);
  mem.next = time + (a?.k === 'turn' ? BOT.stepSec * slower(part.id) : wait(rng));
  return a;
};

/** Numbers go up slower than things turn. */
const slower = (id: string) => (id === 'light' ? (20 / WORDS.length) * 3 : id === 'dial' ? 2 : 1);
const wait = (rng: RngState) => BOT.least + (BOT.most - BOT.least) * nextFloat(rng);
