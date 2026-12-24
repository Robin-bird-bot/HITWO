/**
 * Two windows on one computer (61-play-together-test.md, section 10), over
 * Node's own `BroadcastChannel`: two links on one channel reach each other,
 * and four windows share a room, a fifth gets `full` (87-online-co-op.md,
 * section 8). Skipped where `BroadcastChannel` doesn't exist.
 * Real timers: the channel delivers on Node's own loop.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { hostLocal, joinLocal, type LocalRoom } from './localLink';
import type { Msg, PlayerCard } from './protocol';
import { createSession, type Links, type Session } from './session';
import { JoinFailure, type Transport } from './transport';
import type { RoomCode } from './roomCode';

const HAS_CHANNEL = typeof BroadcastChannel !== 'undefined';
const WYATT: PlayerCard = { name: 'Wyatt', portrait: 'gdog', colorId: 'orange' };
const MOM: PlayerCard = { name: 'Mom', portrait: 'coco', colorId: 'blue' };

/** Waits (real time) until `ok()` holds, or fails after a while. */
async function until(ok: () => boolean, ms = 2000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const opened: { close(): void }[] = [];
afterEach(() => {
  for (const o of opened.splice(0)) o.close();
});

/** Hosting and joining over the channel only (no PeerJS): no answer is no room. */
const localLinks: Links = {
  host(code, on) {
    const room = hostLocal(code, on.join);
    opened.push(room);
    return room;
  },
  join(code) {
    return {
      result: joinLocal(code, { waitMs: 300 }).then((t) => {
        if (!t) throw new JoinFailure('noRoom');
        opened.push(t);
        return t;
      }),
      cancel() {},
    };
  },
};

describe.skipIf(!HAS_CHANNEL)('localLink', () => {
  it('two links on one channel reach each other, both ways', async () => {
    const code: RoomCode = { word: 'OTTER', n: 17 };
    const hosted: Transport[] = [];
    const room: LocalRoom = hostLocal(code, (t) => hosted.push(t));
    opened.push(room);
    const joined = await joinLocal(code);
    expect(joined).not.toBeNull();
    opened.push(joined!);
    expect(joined!.kind).toBe('local');
    await until(() => hosted.length === 1);

    const atHost: Msg[] = [];
    const atJoin: Msg[] = [];
    hosted[0]!.onMessage((m) => atHost.push(m));
    joined!.onMessage((m) => atJoin.push(m));
    joined!.send({ t: 'ping', id: 7 });
    hosted[0]!.send({ t: 'pong', id: 7 });
    await until(() => atHost.length === 1 && atJoin.length === 1);
    expect(atHost).toEqual([{ t: 'ping', id: 7 }]);
    expect(atJoin).toEqual([{ t: 'pong', id: 7 }]);

    // Closing one end tells the other.
    let told = false;
    hosted[0]!.onClose(() => (told = true));
    joined!.close();
    await until(() => told);
  });

  it('no answer within the wait is null (then PeerJS would be tried)', async () => {
    const t0 = Date.now();
    const joined = await joinLocal({ word: 'HERON', n: 88 }, { waitMs: 120 });
    expect(joined).toBeNull();
    expect(Date.now() - t0).toBeGreaterThanOrEqual(100);
  });

  it('four windows share a room, and a fifth gets full', async () => {
    const sessions: Session[] = [];
    const make = (card: PlayerCard) => {
      const s = createSession({
        card,
        colors: [card.colorId],
        links: localLinks,
        random: () => 0.31,
      });
      s.run();
      sessions.push(s);
      opened.push({ close: () => s.stop() });
      return s;
    };
    const host = make(WYATT);
    host.act('host');
    const typed = `${host.get().code!.word} ${host.get().code!.n}`;
    const join = (s: Session) => {
      s.act('join');
      s.type(typed);
      s.act('submit');
    };
    const names = ['Mom', 'Ellie', 'Finn'];
    const joiners: Session[] = [];
    for (const [i, name] of names.entries()) {
      const s = make({ ...MOM, name });
      joiners.push(s);
      join(s);
      await until(() => s.get().screen === 'lobby');
      expect(s.get().mySeat).toBe(i + 1);
    }
    const everyone = ['Wyatt', ...names];
    await until(() => joiners.every((s) => s.get().seats.length === 4));
    for (const s of [host, ...joiners]) {
      expect(s.get().seats.map((x) => x.card.name)).toEqual(everyone);
      // Four players, four colors.
      expect(new Set(s.get().seats.map((x) => x.card.colorId)).size).toBe(4);
    }
    expect(host.get()).toMatchObject({ screen: 'lobby', kind: 'local' });

    const fifth = make({ ...MOM, name: 'Loki' });
    join(fifth);
    await until(() => fifth.get().screen === 'joining');
    expect(fifth.get().joinError).toBe('full');
    expect(host.get().seats.map((x) => x.card.name)).toEqual(everyone);
  });
});
