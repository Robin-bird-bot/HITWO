/**
 * The bot's online hikes (91-final-clean-up.md, section 7): 2 to 4 devices,
 * each with its own session, store and copy of the hike, over links in
 * memory. Players take turns at random, sometimes two at once, and somebody
 * drops out and comes back. After every phase, every copy has to agree.
 */
import { BALANCE } from '../config/balance';
import { createGame, isHikeOver, summitReached } from '../engine';
import { ownerOf, type PlayerIndex } from '../engine/coop';
import { fingerprint, roundKey } from '../engine/online';
import { validateAs } from '../engine/online/apply';
import { viewFor } from '../engine/online/windows';
import { int, pick, roll, seedRng, shuffle } from '../engine/rng';
import type { Action, GameState, RngState } from '../engine/types';
import { hike, wait, whole, type Device } from '../net/testing';
import { inOrder, LIMITS, stuckOn, wrongWords } from './hike';
import {
  answers,
  help,
  hikerTries,
  partyTries,
  stationTries,
  toCheckpoint,
  type Try,
} from './moves';
import { partyOf, playersOf } from './plan';
import { broken, difference } from './rules';

export interface OnlineReport {
  seed: number;
  players: number;
  party: string[];
  days: number;
  moves: number;
  drops: number;
  end: 'summit' | 'lost' | 'stopped';
  problem?: string;
  last?: string[];
}

const O = BALANCE.online;

/** What this player could do: their own windows and hikers, and what online play adds. */
function triesOf(
  state: GameState,
  by: PlayerIndex,
  dice: RngState,
  moves: number,
  hurry: number,
): Try[] {
  const view = viewFor(state, by);
  const out: Try[] = [];
  const add = (a: Action, w: number) => out.push({ a, w });
  const coop = state.coop!;
  add({ type: 'partyContinue', player: by }, 5);
  for (const yes of [true, false]) add({ type: 'vote', player: by, yes }, yes ? 5 : 1);
  for (const hikerId of Object.keys(coop.requests ?? {})) {
    add({ type: 'answerRequest', hikerId, yes: roll(dice, 0.7) }, 6);
    add({ type: 'cancelRequest', hikerId }, 0.1);
  }
  const mine = state.hikers.filter((h) => coop.owner[h.id] === by && h.status !== 'abandoned');
  const idle = mine.filter((h) => h.status === 'active' && !h.acted && !coop.plans?.[h.id]).length;
  const over = moves > LIMITS.movesAPhase * coop.players.length;
  const round = roundKey(state);
  add({ type: 'done', player: by, round }, over ? 1000 : idle ? 0.4 : 12);
  add({ type: 'undone', player: by, round }, 0.03);
  const open = answers(view, dice);
  if (open) return [...out, ...open];
  if (view.station) return [...out, ...stationTries(view, dice)];
  // The notices can always be shown: they'd hide a hike that can't go on.
  out.push(...partyTries(view).filter((t) => t.a.type === 'rollLevel' || t.w > 1));
  if (over) return out;
  const far = toCheckpoint(state);
  for (const h of mine) {
    add({ type: 'cancelPlan', hikerId: h.id }, 0.05);
    for (const t of hikerTries(view, h, dice, far, hurry)) {
      const a = t.a;
      if (a.type !== 'move' && a.type !== 'moveAll') {
        out.push(t);
        continue;
      }
      // Online, a move is planned, and happens once everyone is DONE.
      const path = [a.toTileId];
      const bring = a.type === 'moveAll' ? (a.bring ?? []) : [];
      const own = bring.filter((id) => coop.owner[id] === by);
      add({ type: 'planMove', hikerId: h.id, path, ...(own.length ? { bring: own } : {}) }, t.w);
      for (const id of bring) {
        if (coop.owner[id] !== by)
          add({ type: 'requestMove', hikerId: id, by: h.id, path }, t.w / 2);
      }
    }
  }
  return out;
}

const phaseOf = (s: GameState) => `${s.day}-${s.phase}`;

/** The first way two copies of the hike disagree, or undefined. */
function apart(all: readonly Device[], away: number | undefined): string | undefined {
  const host = whole(all[0]!);
  for (const [i, d] of all.entries()) {
    if (i === 0 || i === away) continue;
    if (fingerprint(whole(d)) === fingerprint(host)) continue;
    return `player ${i + 1}’s copy is different: ${difference(host, whole(d))}`;
  }
  return undefined;
}

export async function playOnline(seed: number, players: number): Promise<OnlineReport> {
  const dice = seedRng((seed ^ 0x0ff) >>> 0);
  const setups = partyOf(dice, int(dice, players, 6)).map((h, i) => ({
    ...h,
    player: (i % players) as PlayerIndex,
  }));
  const report: OnlineReport = {
    seed,
    players,
    party: setups.map((h) => h.id),
    days: 0,
    moves: 0,
    drops: 0,
    end: 'stopped',
  };
  const last: string[] = [];
  const stop = (problem: string): OnlineReport => ({ ...report, problem, last });
  const made = createGame({
    seed,
    hikers: setups,
    difficulty: pick(dice, ['easy', 'medium', 'hard'] as const),
    startingResources: true,
    coop: { players: playersOf(players), order: 'normal', mode: 'online' },
  });
  const owners = setups.map((h) => h.player);
  const { all, host, cuts } = await hike(owners, made);
  /** Which cut is each player's link now, who's away, and until when (in moves). */
  const linkOf = all.map((_, i) => i - 1);
  let away: { who: number; back: number } | undefined;
  let phase = '';
  let done = 0;
  let sectionDay = 1;
  let section = 0;
  const helped = roll(dice, 0.5);
  let helpedOn = 0;

  for (;;) {
    const state = whole(host);
    report.days = state.day;
    if (isHikeOver(state)) {
      report.end = summitReached(state) ? 'summit' : 'lost';
      return report;
    }
    if (report.moves >= LIMITS.moves) return stop('it never ends');
    if (state.sectionIndex !== section) [section, sectionDay] = [state.sectionIndex, state.day];
    const days = state.day - sectionDay;
    if (days > LIMITS.daysASection) return stop(`${days} days on one section`);
    const now = phaseOf(state);
    if (now !== phase) {
      [phase, done] = [now, 0];
      await wait();
      const wrong = apart(all, away?.who);
      if (wrong) return stop(wrong);
      // Somebody's phone goes out of reach now and then.
      if (!away && roll(dice, 0.05)) {
        const who = int(dice, 1, players - 1);
        cuts[linkOf[who]!]!();
        away = { who, back: int(dice, 5, 25) };
        report.drops += 1;
        last.push(`${now} player ${who + 1} drops out`);
        await wait(BALANCE.together.lostAfterSec * 1000 + 1500);
      }
    }
    if (away) {
      // They come back by themselves: their device asks again every few seconds.
      const back = !host.session.get().seats[away.who]?.away;
      if (back) {
        linkOf[away.who] = cuts.length - 1;
        last.push(`${now} player ${away.who + 1} is back`);
        away = undefined;
        await wait();
        const wrong = apart(all, undefined);
        if (wrong) return stop(`after coming back, ${wrong}`);
      } else if ((away.back -= 1) < 0) {
        await wait((O.rejoinEverySec + 2) * 1000);
        if (host.session.get().seats[away.who]?.away) return stop('a player can’t get back in');
      }
    }
    if (helped && state.day !== helpedOn && state.phase === 'morning' && !state.challenge) {
      helpedOn = state.day;
      for (const a of help(state, dice)) host.store.dispatch(a);
      await wait();
      continue;
    }

    // One player's move, or two at the same moment.
    const both = players > 1 && roll(dice, 0.15);
    const order = shuffle(
      dice,
      all.map((_, i) => i as PlayerIndex).filter((i) => i !== away?.who),
    );
    const hurry = 1 + days / 3;
    let made = 0;
    for (const by of order) {
      let action: Action | undefined;
      try {
        action = inOrder(triesOf(state, by, dice, done, hurry), dice).find(
          (a) => validateAs(state, a, by) === null,
        );
      } catch (e) {
        return stop(e instanceof Error ? (e.stack ?? e.message) : String(e));
      }
      if (!action) continue;
      if (action.type === 'swap') {
        // A trade: the other player asks first, and this one says yes (97, section 5).
        const { hikerId, withId, gives, gets } = action;
        const from = ownerOf(state, withId);
        const id = `t${report.moves}`;
        const offer = { id, from, to: by, fromHiker: withId, toHiker: hikerId };
        if (
          from === away?.who ||
          !all[from]!.room.trades.offer({ ...offer, gives: gets, gets: gives })
        )
          continue;
        action = { ...action, tradeId: id };
        await wait(60);
      }
      last.push(`${now} ${by + 1}: ${JSON.stringify(action).slice(0, 200)}`);
      if (last.length > 14) last.shift();
      let got;
      try {
        got = all[by]!.store.dispatch(action);
      } catch (e) {
        return stop(e instanceof Error ? (e.stack ?? e.message) : String(e));
      }
      if (!got.ok && !made) return stop(`player ${by + 1}’s device won’t: ${got.reason}`);
      made += 1;
      report.moves += 1;
      done += 1;
      if (!both || made === 2) break;
    }
    if (!made) {
      // Everyone here is waiting for the one who's away.
      if (away) {
        away.back = 0;
        await wait(1000);
        continue;
      }
      return stop(`stuck: ${stuckOn(state)} ${JSON.stringify(state.coop).slice(0, 900)}`);
    }
    await wait(60);
    const after = whole(host);
    const wrong = broken(state, after)[0] ?? wrongWords(state, after);
    if (wrong) return stop(wrong);
    for (const [i, d] of all.entries()) {
      const refused = d.refused.splice(0);
      if (refused.length && made === 1)
        return stop(`the host refused player ${i + 1}: ${refused[0]}`);
    }
  }
}

export const onlineLine = (r: OnlineReport): string =>
  `seed ${r.seed} (online, ${r.players} players: ${r.party.join(', ')}): ` +
  `${r.end}, ${r.days} days, ${r.moves} moves, ${r.drops} drops`;
