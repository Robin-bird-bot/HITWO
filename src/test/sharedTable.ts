/**
 * Several devices playing one shared game (`src/minigames/shared.ts`), with a
 * trip between each and the host, for the games' tests: whatever everyone
 * does, they all have to end up with the same game.
 */
import { seedRng } from '../engine/rng';
import type { RngState } from '../engine/types';
import {
  createSim,
  type DidAct,
  type SaidAct,
  type SharedRules,
  type SharedSim,
} from '../minigames/shared';

export interface SharedTable<S, A> {
  sims: SharedSim<S, A>[];
  /** A player does something, on their own device. */
  act(seat: number, a: A): void;
  /** So many steps of the game, on every device. */
  run(steps: number): void;
}

/** `trips`: how many steps a message takes between the host and each device (the host's own: 0). */
export function sharedTable<S, A>(
  start: S,
  rules: SharedRules<S, A>,
  trips: readonly number[],
): SharedTable<S, A> {
  const sims = trips.map((_, me) => createSim({ start, rules, me, host: me === 0 }));
  let wires: { due: number; to: number; msg: { said: SaidAct<A> } | { did: DidAct<A> } }[] = [];
  let step = 0;
  // Every message goes the way the real ones do: as text.
  const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const tell = (did: DidAct<A>) => {
    for (let i = 1; i < sims.length; i++) {
      wires.push({ due: step + trips[i]!, to: i, msg: { did: wire(did) } });
    }
  };
  return {
    sims,
    act(seat, a) {
      const out = sims[seat]!.act(a, seat);
      if (seat === 0) tell(out as DidAct<A>);
      else wires.push({ due: step + trips[seat]!, to: 0, msg: { said: wire(out) } });
    },
    run(steps) {
      for (let k = 0; k < steps; k++) {
        step += 1;
        for (const s of sims) s.to(step);
        const now = wires.filter((w) => w.due <= step);
        wires = wires.filter((w) => w.due > step);
        for (const w of now) {
          if ('said' in w.msg) tell(sims[0]!.take(w.msg.said, w.msg.said.seat));
          else sims[w.to]!.hear(w.msg.did);
        }
      }
    },
  };
}

/**
 * Bots play a whole game on devices of their own, up to `sec` seconds of it.
 * Returns each device's game at the end (a moment after it's over, so every
 * message is in).
 */
export function playShared<S, A>(
  start: S,
  rules: SharedRules<S, A>,
  bot: (s: S, seat: number, mem: Record<string, unknown>, rng: RngState, time: number) => A | null,
  { trips = [0, 4, 11], sec = 60, every = 4, seed = 3 } = {},
): S[] {
  const t = sharedTable(start, rules, trips);
  const bots = trips.map((_, seat) => ({ seat, mem: {}, rng: seedRng(seed * 101 + seat) }));
  const steps = Math.ceil(sec / rules.sec);
  for (let k = 0; k < steps && !rules.over(t.sims[0]!.now()); k += every) {
    for (const b of bots) {
      const s = t.sims[b.seat]!;
      const a = bot(s.now(), b.seat, b.mem, b.rng, k * rules.sec);
      if (a !== null && a !== undefined) t.act(b.seat, a);
    }
    t.run(every);
  }
  t.run(Math.max(...trips) * 2 + 2);
  return t.sims.map((s) => s.now());
}
