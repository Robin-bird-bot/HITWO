/** Test helpers for an online hike: actions with who does them. */
import { pickOptions } from '../actions/scavenge';
import type { PlayerIndex } from '../coop';
import { fixtureGame, type FixtureOptions } from '../test/fixtures';
import type { Action, GameState, HikerId, TileId } from '../types';
import { applyAs, validateAs } from './apply';
import { scavengeOf, viewFor } from './windows';

export type By = readonly [PlayerIndex, Action];

/** Applies each player's actions in the order the host would. */
export const play = (state: GameState, ...actions: By[]): GameState =>
  actions.reduce((s, [by, action]) => applyAs(s, action, by), state);

/** Two players with two hikers each (Ash and Birch, Cedar and Dot), unless told otherwise. */
export const game = (
  owners: readonly PlayerIndex[] = [0, 0, 1, 1],
  options: Omit<FixtureOptions, 'online'> = {},
): GameState => fixtureGame({ ...options, online: owners });

export const plan = (hikerId: HikerId, to: TileId, bring?: HikerId[]): Action => ({
  type: 'planMove',
  hikerId,
  path: [to],
  ...(bring ? { bring } : {}),
});
export const done = (player: PlayerIndex): By => [player, { type: 'done', player }];
export const end = (player: PlayerIndex): By => [player, { type: 'endPhase' }];
export const sit = (hikerId: HikerId): Action => ({ type: 'sitByFire', hikerId });

/** The ways this player could go on with their open scavenge: flips, and every card they could take. */
export function scavengeSteps(state: GameState, p: PlayerIndex): Action[] {
  const cards = scavengeOf(state, p)?.cards ?? [];
  const steps: Action[] = cards.flatMap((c, card): Action[] => {
    if (!c.flipped) return [{ type: 'scavengeFlip', cards: [card] }];
    const from = c.pick ? pickOptions(c.pick.from) : [];
    return [
      {
        type: 'scavengeTake',
        card,
        ...(c.pick ? { picks: Array.from({ length: c.pick.count }, () => from[0]!) } : {}),
        ...(c.items?.length ? { item: c.items[0]! } : {}),
      },
    ];
  });
  return [...steps, { type: 'scavengeCancel' } as Action].filter(
    (a) => validateAs(state, a, p) === null,
  );
}

/** This player flips a card, takes one, and their scavenge is over. */
export function finishScavenge(state: GameState, p: PlayerIndex): GameState {
  let s = state;
  for (let i = 0; i < 12 && scavengeOf(s, p); i++) {
    const steps = scavengeSteps(s, p);
    const next = steps.find((a) => a.type !== 'scavengeFlip') ?? steps[0];
    if (!next) throw new Error('This scavenge can’t go on');
    s = play(s, [p, next]);
  }
  return s;
}

/**
 * A hike played by itself: whatever each player could do next, picked by dice
 * of its own. The host finishes each challenge.
 */
export function script(start: GameState, steps: number, seed = 7): By[] {
  let s = start;
  const dice = { s: seed };
  const next = (max: number) => {
    dice.s = (Math.imul(dice.s, 1103515245) + 12345) >>> 0;
    return (dice.s >>> 16) % max;
  };
  const out: By[] = [];
  for (let i = 0; i < steps * 6 && out.length < steps; i++) {
    const by = next(s.coop!.players.length) as PlayerIndex;
    const view = viewFor(s, by);
    const mine = s.hikers.filter((h) => s.coop!.owner[h.id] === by && h.status === 'active');
    const h = mine[next(Math.max(1, mine.length))];
    const options: Action[] = [
      ...(view.scavenge ? scavengeSteps(s, by) : []),
      ...(h
        ? [
            { type: 'scavenge', hikerId: h.id } as Action,
            ...s.section.lines
              .filter((l) => l.a === h.tileId || l.b === h.tileId)
              .flatMap((l) => {
                const to = l.a === h.tileId ? l.b : l.a;
                const beside = s.hikers.filter((x) => x.id !== h.id && x.tileId === h.tileId);
                const own = beside.filter((x) => s.coop!.owner[x.id] === by).map((x) => x.id);
                return [
                  plan(h.id, to),
                  ...(own.length ? [plan(h.id, to, own)] : []),
                  ...beside.map((x): Action => ({
                    type: 'requestMove',
                    hikerId: x.id,
                    by: h.id,
                    path: [to],
                  })),
                ];
              }),
            { type: 'sleep', hikerId: h.id } as Action,
            sit(h.id),
          ]
        : []),
      ...Object.keys(s.coop!.requests ?? {}).map((hikerId): Action => ({
        type: 'answerRequest',
        hikerId,
        yes: next(2) === 0,
      })),
      ...(s.challenge
        ? [
            {
              type: 'resolveMinigameChallenge',
              outcome: { passed: s.challenge.hikerIds.filter(() => next(2) === 0) },
              spent: [],
            } as Action,
            { type: 'closeOpportunity' } as Action,
            { type: 'resolveMinigameOpportunity', wins: {} } as Action,
            { type: 'acceptTrial' } as Action,
          ]
        : []),
      ...(view.crates
        ? view.crates.crates.map((_, index): Action => ({
            type: 'pickCrate',
            hikerId: view.crates!.pickers.find((id) => view.crates!.picks[id] === undefined)!,
            index,
          }))
        : []),
      { type: 'claimCrates' },
      { type: 'partyContinue', player: by },
      ...(s.party?.rolls?.length ? [{ type: 'rollLevel' } as Action] : []),
      { type: 'done', player: by },
      { type: 'endPhase' },
      { type: 'restAndGo' },
    ];
    const able = options.filter((a) => validateAs(s, a, by) === null);
    const action = able[next(Math.max(1, able.length))];
    if (!action) continue;
    out.push([by, action]);
    s = play(s, [by, action]);
  }
  return out;
}
