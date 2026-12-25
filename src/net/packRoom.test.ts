/**
 * Everyone packing at once, over links in memory (87-online-co-op.md,
 * section 3.2): each press goes through the host, every copy goes the same
 * way, and a player who comes back has it all again.
 */
import { describe, expect, it } from 'vitest';
import { bundlesDone, itemsDone, type Seat } from '../packing/logic';
import { newOnlinePacking, seenBy, type PackAction } from '../packing/online';
import { seedRng, roll } from '../engine/rng';
import { packMove } from './packBot';
import { parsePackMsg, type PackMsg } from './packMsgs';
import { packRoom, type PackRoom } from './packRoom';

const seat = (id: string): Seat => ({
  id,
  name: id,
  color: '#E2683C',
  start: [],
  bagSlots: 4,
  resourceRoom: 10,
});

/** The host's and each joiner's, with what's sent held until `deliver`. */
function rooms(playerOf: number[], seed = 7) {
  const players = Math.max(...playerOf) + 1;
  const post: { from: number; to: number; msg: PackMsg }[] = [];
  const left: number[] = [];
  const all: PackRoom[] = Array.from({ length: players }, (_, me) =>
    packRoom({
      host: () => me === 0,
      mySeat: () => me,
      send: (to, msg) => void post.push({ from: me, to, msg }),
      toAll: (msg) => {
        for (let to = 1; to < players; to++) post.push({ from: me, to, msg });
      },
      left: (p) => void left.push(p),
    }),
  );
  const deliver = () => {
    for (let m = post.shift(); m; m = post.shift()) {
      const read = parsePackMsg(JSON.parse(JSON.stringify(m.msg)) as Record<string, unknown>);
      expect(read, m.msg.t).toEqual(m.msg);
      all[m.to]!.hear(read!, m.from);
    }
  };
  const start = () =>
    newOnlinePacking({ seed, seats: playerOf.map((_, i) => seat(`h${i}`)), playerOf, players });
  all[0]!.start(start());
  deliver();
  const same = () => {
    const [first, ...others] = all.map((r) => r.get());
    for (const o of others) expect(o).toEqual(first);
  };
  return { all, host: all[0]!, one: all[1]!, deliver, same, left, start };
}
const vote: PackAction = { do: 'vote' };

describe('packing over the link', () => {
  it('opens on every device', () => {
    const { all, same } = rooms([0, 1, 2, 3]);
    expect(all.every((r) => r.get()?.state.step === 'items')).toBe(true);
    same();
  });

  it('does a joiner’s press once the host has it, on every device', () => {
    const { host, one, deliver, same } = rooms([0, 1]);
    one.act(vote);
    expect(one.get()!.n).toBe(0);
    deliver();
    expect(one.get()!.state.online!.votes).toEqual([false, true]);
    host.act(vote);
    expect(host.get()!.state.last).not.toBeNull();
    deliver();
    same();
    expect(one.since(0).map((h) => [h.n, h.a.do, h.by])).toEqual([
      [1, 'vote', 1],
      [2, 'vote', 0],
    ]);
    expect(one.since(1)).toHaveLength(1);
  });

  it('gives a screen to whoever the host hears first, and tells the other no', () => {
    const { host, one, deliver, same } = rooms([0, 1]);
    one.act(vote);
    deliver();
    host.act(vote);
    deliver();
    let no = 0;
    one.act({ do: 'take', reel: 2, hiker: 1 }, () => (no += 1));
    host.act({ do: 'take', reel: 2, hiker: 0 });
    deliver();
    expect(no).toBe(1);
    expect(one.get()!.state.reels[2]!.takenBy).toBe(0);
    expect(one.get()!.state.packs[1]!.items).toEqual([]);
    same();
  });

  it('tells the host no at once, and a press still on its way when packing ends', () => {
    const { host, one } = rooms([0, 1]);
    let no = '';
    host.act({ do: 'finish' }, () => (no += 'host '));
    one.act(vote, () => (no += 'one '));
    one.end();
    one.act(vote, () => (no += 'none'));
    expect(no).toBe('host one none');
    expect(one.get()).toBeNull();
  });

  it('gives a player who comes back the whole of it, and drops what was for the last one', () => {
    const { host, one, deliver, same, start } = rooms([0, 1]);
    one.act(vote);
    deliver();
    one.end();
    host.act(vote);
    deliver();
    expect(one.get()).toBeNull();
    host.back(1);
    deliver();
    same();
    // Back to Hiker Select and in again: a press for the old one does nothing.
    one.act({ do: 'take', reel: 0, hiker: 1 });
    host.end();
    host.start(start());
    deliver();
    same();
    expect(host.get()).toMatchObject({ id: 2, n: 0 });
  });

  it('a player who leaves is out of the room, and the host has their hikers', () => {
    const { host, one, deliver, left } = rooms([0, 1]);
    one.act({ do: 'leave' });
    deliver();
    expect(left).toEqual([1]);
    expect(host.get()!.state.online!.playerOf).toEqual([0, 0]);
  });
});

describe('a player who packs by itself', () => {
  it.each([[[0, 1]], [[0, 0, 1, 2]], [[0, 1, 2, 3]]])('packs %j to the end', (playerOf) => {
    for (let seed = 1; seed <= 5; seed++) {
      const { all, host, deliver, same } = rooms(playerOf, seed);
      const rng = seedRng(seed);
      const random = () => {
        for (let k = 1; k < 10; k++) if (roll(rng, k / 10)) return k / 10;
        return 0;
      };
      for (let guard = 0; guard < 400 && !bundlesDone(host.get()!.state); guard++) {
        if (itemsDone(host.get()!.state)) host.act({ do: 'resources' });
        all.forEach((room, me) => {
          const move = packMove(room.get()!.state, me, random);
          if (move) room.act(move);
        });
        deliver();
      }
      const end = host.get()!.state;
      expect(bundlesDone(end)).toBe(true);
      expect(end.packs.reduce((n, p) => n + p.items.length, 0)).toBe(2 + playerOf.length);
      expect(packMove(end, 0, random)).toBeNull();
      expect(seenBy(end, 1).packs).toEqual(end.packs);
      same();
    }
  });
});

describe('what isn’t a packing message', () => {
  it('is dropped', () => {
    const bad: Record<string, unknown>[] = [
      { t: 'packRun' },
      { t: 'packRun', run: { id: 1, n: 0, state: {} } },
      {
        t: 'packRun',
        run: { id: 1, n: 0, state: { step: 'items', seats: [1], packs: [], reels: [] } },
      },
      { t: 'pack', id: 1, a: vote },
      { t: 'pack', run: 1, id: 1, a: { do: 'win' } },
      { t: 'pack', run: 1, id: 1, a: { do: 'take', reel: -1, hiker: 0 } },
      { t: 'pack', run: 1, id: 1, a: { do: 'hand' } },
      { t: 'packed', run: 1, n: 1, a: vote },
      { t: 'packNo', run: 1 },
      { t: 'pack', run: 1, id: 1, a: null },
      { t: 'packing' },
    ];
    for (const raw of bad) expect(parsePackMsg(raw), JSON.stringify(raw)).toBeNull();
    expect(
      parsePackMsg({ t: 'pack', run: 1, id: 1, a: { do: 'vote', force: 'jackpot', x: 1 } }),
    ).toEqual({ t: 'pack', run: 1, id: 1, a: { do: 'vote', force: 'jackpot' } });
  });
});
