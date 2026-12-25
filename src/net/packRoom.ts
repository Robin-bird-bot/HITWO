/**
 * Everyone packing at once (87-online-co-op.md, section 3.2). The host keeps
 * the packing: a player's press goes to it, it does each in the order they
 * come, and passes them on, so every device's copy goes the same way
 * (packing/online.ts). The screen plays what's happened since it last looked
 * (`since`), at its own pace.
 */
import type { PackingState } from '../packing/logic';
import { packApply, packSteps, type PackAction } from '../packing/online';
import type { PackMsg, PackRun } from './packMsgs';

/** An action everyone has: the `n`th, and whose (their seat). */
export interface PackHeard {
  n: number;
  a: PackAction;
  by: number;
}

export interface PackLink {
  host(): boolean;
  mySeat(): number;
  /** To a seat: the host's to a joiner, or a joiner's to the host (0). */
  send(seat: number, msg: PackMsg): void;
  /** The host's, to every joiner who's here. */
  toAll(msg: PackMsg): void;
  /** The host: this player has left for good. */
  left(seat: number): void;
}

export interface PackRoom {
  /** The packing with everything so far in it, or null when there's none. */
  get(): PackRun | null;
  /** Which packing this is, as it opened on this device ('' for none): the screen's key. */
  key(): string;
  /** The host: packing opens, on every device. */
  start(state: PackingState): void;
  /** What this player does. `no`: the host couldn't do it (or is gone). */
  act(a: PackAction, no?: () => void): void;
  /** What's happened after the `n`th, in order. */
  since(n: number): readonly PackHeard[];
  subscribe(fn: () => void): () => void;
  hear(msg: PackMsg, seat: number): void;
  /** The host: this player is back, so they have it all again. */
  back(seat: number): void;
  /** It's over: the hike is on, or it's back to Hiker Select. */
  end(): void;
}

export function packRoom(link: PackLink): PackRoom {
  let run: PackRun | null = null;
  let heard: PackHeard[] = [];
  let runs = 0;
  let opens = 0;
  let asked = 0;
  const waiting = new Map<number, () => void>();
  const subs = new Set<() => void>();
  const tell = () => {
    for (const fn of [...subs]) fn();
  };
  const open = (next: PackRun | null) => {
    run = next;
    heard = [];
    opens += 1;
    // What was asked of the last one won't be answered.
    const old = [...waiting.values()];
    waiting.clear();
    tell();
    for (const no of old) no();
  };

  /** The host: does it, if it can be done, and says so to everyone. */
  const perform = (a: PackAction, by: number, id?: number): boolean => {
    if (!run) return false;
    const steps = packSteps(run.state, a, by);
    const last = steps.at(-1);
    if (!last) return false;
    const n = run.n + 1;
    run = { ...run, n, state: last.state };
    heard = [...heard, { n, a, by }];
    link.toAll({ t: 'packed', run: run.id, n, a, by, ...(id === undefined ? {} : { id }) });
    if (a.do === 'leave') link.left(by);
    tell();
    return true;
  };

  return {
    get: () => run,
    key: () => (run ? `${run.id}.${opens}` : ''),
    start(state) {
      runs += 1;
      open({ id: runs, n: 0, state });
      if (run) link.toAll({ t: 'packRun', run });
    },
    act(a, no) {
      if (!run) {
        no?.();
      } else if (link.host()) {
        if (!perform(a, link.mySeat())) no?.();
      } else {
        asked += 1;
        if (no) waiting.set(asked, no);
        link.send(0, { t: 'pack', run: run.id, id: asked, a });
      }
    },
    since: (n) => heard.filter((h) => h.n > n),
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    hear(msg, seat) {
      if (msg.t === 'pack') {
        if (!link.host() || run?.id !== msg.run) return;
        // (The host's own part isn't a joiner's to play: `packSteps` checks who.)
        if (!perform(msg.a, seat, msg.id)) {
          link.send(seat, { t: 'packNo', run: msg.run, id: msg.id });
        }
        return;
      }
      if (link.host()) return;
      if (msg.t === 'packRun') {
        open(msg.run);
        return;
      }
      if (run?.id !== msg.run) return;
      if (msg.t === 'packNo') {
        const no = waiting.get(msg.id);
        waiting.delete(msg.id);
        no?.();
        return;
      }
      // (Links keep their order: one that isn't next has been heard already.)
      if (msg.n !== run.n + 1) return;
      run = { ...run, n: msg.n, state: packApply(run.state, msg.a, msg.by) };
      heard = [...heard, { n: msg.n, a: msg.a, by: msg.by }];
      if (msg.id !== undefined && msg.by === link.mySeat()) waiting.delete(msg.id);
      tell();
    },
    back(seat) {
      if (link.host() && run) link.send(seat, { t: 'packRun', run });
    },
    end() {
      if (run) open(null);
    },
  };
}
