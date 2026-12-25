/** The camp, live, on a few devices at once (87-online-co-op.md, section 2.3). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { ARCH, HOST_START, PITCH_MIDDLE, SPOT_BY_ID, STUMPS } from '../content/trailheadMap';
import type { CampMsg } from './campMsgs';
import { campRoom, type Camp, type CampLink } from './campRoom';
import { parseMsg } from './protocol';
import { atTentDoor, underArch } from './trailhead';
import { trailheadBot } from './trailheadBot';

const T = BALANCE.online.trailhead;

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return a / 2147483648;
  };
}

/** Devices in one room, 30 ms apart, their messages through the real parser. */
function devices(names: string[], hikers = [2, 1, 1, 1]) {
  const camps: Camp[] = [];
  const list = [...names];
  const started = vi.fn();
  const post = (to: number, msg: CampMsg, from: number) => {
    const wire = parseMsg(JSON.parse(JSON.stringify(msg)));
    expect(wire, JSON.stringify(msg)).not.toBeNull();
    setTimeout(() => camps[to]?.hear(wire as CampMsg, from), 30);
  };
  const linkOf = (me: number): CampLink => ({
    now: () => ({
      host: me === 0,
      mySeat: me,
      who: list,
      names: list,
      colors: list.map(() => 'orange'),
      hikers: hikers.slice(0, list.length),
      here: true,
    }),
    send: (seat, msg) => post(seat, msg, me),
    toAll: (msg) => {
      if (me === 0) for (let i = 1; i < list.length; i++) post(i, msg, 0);
      else post(0, msg, me);
    },
    start: started,
  });
  const add = (i: number) => {
    const camp = campRoom({ link: linkOf(i), random: seeded(i + 5) });
    camps[i] = camp;
    camp.run();
  };
  names.forEach((_, i) => add(i));
  return {
    camps,
    started,
    hikers,
    join(name: string) {
      list.push(name);
      camps.forEach((c) => c.roomChanged());
      add(list.length - 1);
    },
    leave() {
      list.pop();
      camps.pop()!.stop();
      camps.forEach((c) => c.roomChanged());
    },
  };
}

const wait = (sec: number) => vi.advanceTimersByTimeAsync(sec * 1000);
/** Walks there, and waits until they've stopped. */
async function go(camp: Camp, seat: number, x: number, y: number) {
  camp.walkTo({ x, y });
  await wait(0.2);
  for (let k = 0; k < 80 && camp.hikers[seat]!.walking; k++) await wait(0.1);
}

let room: ReturnType<typeof devices>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => {
  room.camps.forEach((c) => c.stop());
  vi.useRealTimers();
});

describe('everyone at the Trailhead', () => {
  it('a joiner walks in from the bottom path, and shows where they are everywhere', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    expect(host.hikers[0]).toMatchObject(HOST_START);
    await wait(2);
    expect(mom.hikers[1]!.y).toBeLessThan(205);
    expect(host.hikers[1]!.here).toBe(true);
    expect(host.hikers[1]!.x).toBeCloseTo(mom.hikers[1]!.x, 1);
    // Wyatt has two hikers: one follows, on every device.
    await go(host, 0, 200, 200);
    await wait(0.3);
    for (const c of [host, mom]) {
      expect(c.hikers[0]!.followers).toHaveLength(1);
      expect(c.hikers[0]!.followers[0]!.x).toBeCloseTo(200 - T.followGap, 0);
      expect(c.hikers[1]!.followers).toHaveLength(0);
    }
  });

  it('someone new and someone leaving are told once; the tents follow', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host] = room.camps as [Camp];
    await wait(1);
    expect(host.toast).toBeNull();
    room.join('Ellie');
    expect(host.toast!.what).toEqual({ k: 'joined', name: 'Ellie', seat: 2 });
    expect(host.tents).toHaveLength(3);
    await wait(1);
    room.leave();
    expect(host.toast!.what).toEqual({ k: 'left', name: 'Ellie', seat: 2 });
    expect(host.leaving).toHaveLength(1);
    expect(host.folded!.what).toBe(2);
    await wait(T.fadeSec + 0.1);
    expect(host.leaving).toHaveLength(0);
  });

  it('in the tent, the others see it; no key walks until it closes', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    await go(host, 0, atTentDoor(0).x, atTentDoor(0).y);
    host.press();
    expect(host.window).toBe('tent');
    host.keys(1, 0);
    await wait(0.5);
    expect(mom.hikers[0]!.doing.tent).toBe(true);
    expect(host.hikers[0]!.x).toBeCloseTo(atTentDoor(0).x);
    host.close();
    await wait(0.3);
    expect(mom.hikers[0]!.doing.tent).toBeUndefined();
    expect(host.hikers[0]!.x).toBeGreaterThan(atTentDoor(0).x);
  });
});

describe('the fire', () => {
  it('one player a stump; a marshmallow browns while E is held; walking stands you up', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    const [x, y] = STUMPS[1]!;
    await go(host, 0, x + 6, y + 6);
    host.press();
    host.release();
    expect(host.hikers[0]!.doing.sit).toBe(1);
    await go(mom, 1, x + 6, y + 6);
    expect(mom.near).not.toEqual({ at: 'stump', stump: 1 });
    host.press();
    await wait(3);
    expect(mom.hikers[0]!.doing).toEqual({ sit: 1, roast: true });
    host.release();
    await wait(0.1);
    // 3 s: golden, over their head on every device.
    for (const c of [host, mom]) expect(c.hikers[0]!.bubble!.what).toEqual({ k: 'roast', i: 1 });
    host.keys(0, 1);
    await wait(0.3);
    host.keys(0, 0);
    expect(host.hikers[0]!.doing.sit).toBeUndefined();
  });
});

describe('the pinecone', () => {
  it('a joiner’s kick moves it at once, and the host’s place wins', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    await go(mom, 1, PITCH_MIDDLE.x - 14, PITCH_MIDDLE.y);
    mom.keys(1, 0);
    await wait(0.15);
    mom.keys(0, 0);
    expect(mom.cone.x).toBeGreaterThan(PITCH_MIDDLE.x);
    await wait(3);
    expect(host.cone.x).toBeGreaterThan(PITCH_MIDDLE.x + 5);
    expect(mom.cone.x).toBeCloseTo(host.cone.x, 0);
  });

  it('a goal counts for everyone, once, and it goes back to the middle', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    // Round behind it, so it isn't kicked on the way.
    await go(host, 0, PITCH_MIDDLE.x - 14, 160);
    await go(host, 0, PITCH_MIDDLE.x - 14, PITCH_MIDDLE.y);
    host.keys(1, 0);
    for (let k = 0; k < 60 && !host.goal; k++) await wait(0.05);
    host.keys(0, 0);
    expect(host.score).toEqual([0, 1]);
    await wait(0.2);
    expect(mom.score).toEqual([0, 1]);
    expect(mom.goal!.what).toBe(1);
    await wait(T.goalSec + 0.5);
    expect(host.cone).toMatchObject(PITCH_MIDDLE);
    expect(host.score).toEqual([0, 1]);
  });
});

describe('gathering, fishing, making and giving', () => {
  it('a find goes in the pouch; the room’s three run out, and come back', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    const rock = SPOT_BY_ID.rock;
    await go(mom, 1, ...rock.at);
    for (let k = 0; k < 3; k++) {
      mom.press();
      await wait(0.2);
    }
    const got = (mom.pouch.finds.stone ?? 0) + (mom.pouch.finds.flint ?? 0);
    expect(got).toBeGreaterThanOrEqual(3);
    expect(host.left[3]).toBe(0);
    mom.press();
    expect(mom.hikers[1]!.bubble!.what).toEqual({ k: 'none' });
    await wait(T.findBackSec);
    expect(mom.left[3]).toBeGreaterThan(0);
  });

  it('a hold let go early finds nothing; held, it does', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host] = room.camps as [Camp];
    await go(host, 0, ...SPOT_BY_ID.tree.at);
    host.press();
    await wait(0.6);
    host.release();
    expect(host.pouch.finds.wood).toBeUndefined();
    host.press();
    await wait(1.2);
    expect(host.pouch.finds.wood).toBeGreaterThan(0);
    expect(host.left[2]).toBe(T.finds - 1);
  });

  it('fishing: too soon, too late, and caught', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    await go(host, 0, ...SPOT_BY_ID.fish.at);
    host.press();
    await wait(0.4);
    expect(mom.hikers[0]!.doing.fish).toBe('wait');
    host.press();
    expect(host.hikers[0]!.bubble!.what).toEqual({ k: 'tooSoon' });
    host.press();
    await wait(6);
    expect(host.hikers[0]!.bubble!.what).toEqual({ k: 'gotAway' });
    host.press();
    for (let k = 0; k < 90 && host.line !== 'bite'; k++) await wait(0.05);
    host.press();
    expect(Object.keys(host.pouch.finds)).toHaveLength(1);
    expect(host.line).toBeNull();
  });

  it('cooked, shown and handed over: it’s in their pouch, with its Quality', async () => {
    room = devices(['Wyatt', 'Mom', 'Ellie']);
    const [host, mom, ellie] = room.camps as [Camp, Camp, Camp];
    await wait(2);
    expect(mom.make('coffee', 4)).toBe(false);
    // Coffee's recipe, from a full pouch.
    for (const id of [
      'wood',
      'grass',
      'stone',
      'clay',
      'oil',
      'shell',
      'moss',
      'mushroom',
      'fish',
    ]) {
      for (let k = 0; k < 9; k++) (mom.pouch.finds as Record<string, number>)[id] = 9;
    }
    expect(mom.make('coffee', 4)).toBe(true);
    await wait(0.1);
    expect(ellie.hikers[1]!.bubble!.what).toEqual({ k: 'made', id: 'coffee' });
    expect(ellie.hikers[1]!.item!.what).toBe('coffee');
    expect(ellie.time() - ellie.steamAt).toBeLessThan(1);
    // Ellie stands beside Mom.
    await go(mom, 1, 150, 200);
    await go(ellie, 2, 165, 200);
    await go(host, 0, 230, 110);
    await wait(0.3);
    expect(mom.beside()).toBe(2);
    mom.give(0);
    await wait(0.2);
    expect(mom.pouch.made).toEqual([]);
    expect(ellie.pouch.made).toEqual([{ id: 'coffee', q: 4 }]);
    expect(host.hikers[2]!.item!.what).toBe('coffee');
    ellie.eat(0);
    expect(ellie.pouch.made).toEqual([]);
  });

  it('a pouch holds nine of each', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host] = room.camps as [Camp];
    (host.pouch.finds as Record<string, number>).wood = 9;
    await go(host, 0, ...SPOT_BY_ID.tree.at);
    host.press();
    await wait(1.2);
    expect(host.hikers[0]!.bubble!.what).toEqual({ k: 'full', res: 'wood' });
    expect(host.pouch.finds.wood).toBe(9);
  });
});

describe('the arch', () => {
  const under = (c: Camp, seat: number) => go(c, seat, ARCH.x, ARCH.y + 8);

  it('everyone under it for [3] s starts the hike, once', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    await under(host, 0);
    await wait(4);
    expect(host.waited).toBe(0);
    await under(mom, 1);
    await wait(1);
    expect(mom.waited).toBeGreaterThan(0);
    expect(room.started).not.toHaveBeenCalled();
    await wait(2.5);
    expect(room.started).toHaveBeenCalledTimes(1);
  });

  it('stops when one steps out, when someone joins, and while someone has no hiker', async () => {
    room = devices(['Wyatt', 'Mom']);
    const [host, mom] = room.camps as [Camp, Camp];
    await under(host, 0);
    await under(mom, 1);
    await wait(1);
    mom.keys(0, 1);
    await wait(0.6);
    mom.keys(0, 0);
    expect(host.waited).toBe(0);
    await under(mom, 1);
    await wait(1);
    expect(host.waited).toBeGreaterThan(0);
    room.join('Ellie');
    await wait(0.1);
    expect(host.waited).toBe(0);
    room.leave();
    room.hikers[1] = 0;
    await wait(4);
    expect(room.started).not.toHaveBeenCalled();
  });

  it('a bot finds things to do, and comes to the arch when someone waits there', async () => {
    room = devices(['Wyatt', 'Pretend']);
    const [host, bot] = room.camps as [Camp, Camp];
    const random = seeded(11);
    const think = trailheadBot(bot, () => 1, random);
    const did = new Set<string>();
    bot.onHeard((h) => {
      if (h.k === 'event' && h.seat === 1) did.add(h.e.k);
    });
    for (let k = 0; k < 1800; k++) {
      think();
      await wait(0.1);
    }
    expect(did.has('find')).toBe(true);
    expect(did.has('roast')).toBe(true);
    expect(did.size).toBeGreaterThan(3);
    await under(host, 0);
    for (let k = 0; k < 200 && !room.started.mock.calls.length; k++) {
      think();
      await wait(0.1);
    }
    expect(underArch(bot.hikers[1]!)).toBe(true);
    expect(room.started).toHaveBeenCalled();
  });
});
