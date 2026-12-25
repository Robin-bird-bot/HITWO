/**
 * Continuing a saved online hike from the Trailhead (93-co-op-continue-and-
 * resume.md, section 2): a save's card, who plays which place, the board, and
 * the whole way from the lobby into the hike over links in memory.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLAYER_COLORS } from '../content/playerColors';
import type { PlayerIndex } from '../engine/coop';
import { fingerprint } from '../engine/online';
import { game, play } from '../engine/online/testing';
import { fixtureGame } from '../engine/test/fixtures';
import type { GameState } from '../engine/types';
import { resumeAction } from '../ui/online/onlineHike';
import {
  firstPick,
  parseSave,
  placeLooks,
  placesFor,
  savedHikeOf,
  type SavedHike,
} from './continueHike';
import { formatRoomCode } from './roomCode';
import {
  changeBoard,
  DEFAULT_SETUP,
  newSettings,
  parseSettings,
  pickedSave,
  savesAfterJoin,
} from './roomSettings';
import { closeDevices, device, join, net, wait, type Device } from './testing';

/** Ana hosted it, with Bo (and Cy, and Di) as the owners say. */
const saved = (owners: readonly PlayerIndex[] = [0, 0, 1, 1], slot = 0): SavedHike =>
  savedHikeOf(game(owners), slot, '2026-12-24T20:00:00.000Z')!;
const here = (...ids: string[]) => ids.map((id) => ({ name: `new ${id}`, colorId: id }));

describe('what a save shows', () => {
  it('its day, phase, place, length, caps, players and hikers', () => {
    const s = game([0, 0, 1, 2]);
    s.day = 4;
    s.phase = 'afternoon';
    s.caps = 23;
    s.hikers[3]!.status = 'passedOut';
    expect(savedHikeOf(s, 1, '2026-12-24T20:00:00.000Z')).toEqual({
      slot: 1,
      level: 'medium',
      preset: null,
      day: 4,
      phase: 'afternoon',
      biome: s.section.biome,
      at: { n: 1, of: expect.any(Number) as number },
      length: s.length,
      biomes: expect.any(Number) as number,
      played: '2026-12-24T20:00:00.000Z',
      caps: 23,
      players: [
        { name: 'Ana', colorId: 'orange', pass: 'pass-ana' },
        { name: 'Bo', colorId: 'blue', pass: 'pass-bo' },
        { name: 'Cy', colorId: 'yellow', pass: 'pass-cy' },
      ],
      hikers: [
        { id: 'ash', name: 'Ash', place: 0 },
        { id: 'birch', name: 'Birch', place: 0 },
        { id: 'cedar', name: 'Cedar', place: 1 },
        { id: 'dot', name: 'Dot', place: 2, out: true },
      ],
    });
  });

  it('a hiker left behind isn’t in it, and one the host played for someone away is still theirs', () => {
    const s = play(game(), [0, { type: 'playFor', player: 1 }]);
    s.hikers[0]!.status = 'abandoned';
    expect(savedHikeOf(s, 0)!.hikers.map((h) => [h.id, h.place])).toEqual([
      ['birch', 0],
      ['cedar', 1],
      ['dot', 1],
    ]);
  });

  it('only an online hike that isn’t over', () => {
    expect(savedHikeOf(fixtureGame(), 0)).toBeNull();
    const pass = fixtureGame({ coop: { order: 'normal', owners: [0, 0, 1, 1] } });
    expect(savedHikeOf(pass, 0)).toBeNull();
    const over = game();
    for (const h of over.hikers) h.status = 'abandoned';
    expect(savedHikeOf(over, 0)).toBeNull();
  });
});

describe('who plays which place', () => {
  const four = saved([0, 1, 2, 3]);

  it('a saved player keeps theirs, whatever seat they have now', () => {
    expect(placesFor(four, ['pass-ana', 'pass-di', 'pass-bo', 'pass-cy'])).toEqual([0, 2, 3, 1]);
  });

  it('a newcomer takes the first place nobody here has', () => {
    expect(placesFor(four, ['pass-ana', 'someone', 'pass-bo'])).toEqual([0, 2, 1, null]);
    // Two of them, in seat order.
    expect(placesFor(four, ['pass-ana', 'x', 'y'])).toEqual([0, 1, 2, null]);
  });

  it('the host is always the first, on another pass or with another saved player’s', () => {
    expect(placesFor(four, ['elsewhere', 'pass-ana'])).toEqual([0, 1, null, null]);
    expect(placesFor(four, ['pass-bo'])).toEqual([0, null, null, null]);
  });

  it('a place that was left for good stays left, for its own player too', () => {
    const left = {
      players: four.players.map((p, i) => (i === 1 ? { ...p, left: true as const } : p)),
    };
    expect(placesFor(left, ['pass-ana', 'x', 'pass-bo'])).toEqual([0, null, 1, 2]);
    expect(placesFor(left, ['pass-ana', 'x', 'y', 'z'])).toBeNull();
  });

  it('more here than it’s for is refused', () => {
    expect(placesFor(saved(), ['pass-ana', 'pass-bo', 'x'])).toBeNull();
    expect(placesFor(saved(), ['pass-ana', 'x', 'pass-bo'])).toBeNull();
  });

  it('two devices on one pass: the second is a newcomer', () => {
    expect(placesFor(four, ['pass-ana', 'pass-bo', 'pass-bo'])).toEqual([0, 1, 2, null]);
  });
});

describe('names and colors', () => {
  const three = saved([0, 0, 1, 2]);

  it('the ones here keep theirs, and one who isn’t keeps the saved ones', () => {
    expect(placeLooks(three, [0, null, 1], here('pink', 'teal'))).toEqual([
      { name: 'new pink', colorId: 'pink' },
      { name: 'Bo', colorId: 'blue' },
      { name: 'new teal', colorId: 'teal' },
    ]);
  });

  it('an away player’s color someone here has moves to the first one nobody has', () => {
    const looks = placeLooks(three, [0, null, null], here('blue'));
    const free = PLAYER_COLORS.find((c) => c.id !== 'blue' && c.id !== 'yellow')!.id;
    expect(looks.map((x) => x.colorId)).toEqual(['blue', free, 'yellow']);
  });
});

describe('the board', () => {
  const setup = {
    ...DEFAULT_SETUP,
    hostPass: 'pass-ana',
    saved: [saved([0, 0, 1, 1], 0), saved([0, 0, 1, 2], 2)],
  };
  const two = ['pass-ana', 'pass-bo'];
  const board = savesAfterJoin(newSettings(setup, 2), two, 'Bo').settings;

  it('a saved hike is picked, and says which', () => {
    const { settings, news } = changeBoard(board, { set: 'resume', slot: 2 }, two);
    expect(news).toEqual({ kind: 'saved', level: 'medium', day: 1 });
    expect(pickedSave(settings)).toMatchObject({ slot: 2, by: [0, 1, null] });
    expect(changeBoard(settings, { set: 'resume', slot: null }, two).news).toEqual({ kind: 'new' });
    // Joiners read the same.
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('a slot with none can’t be, nor one for fewer than are here', () => {
    expect(changeBoard(board, { set: 'resume', slot: 1 }, two)).toEqual({
      settings: board,
      news: null,
    });
    const three = savesAfterJoin(board, [...two, 'x'], 'Cy').settings;
    expect(three.saves.map((s) => s.by)).toEqual([null, [0, 1, 2]]);
    expect(
      changeBoard(three, { set: 'resume', slot: 0 }, [...two, 'x']).settings.resume,
    ).toBeNull();
  });

  it('someone who joins a full one makes it a new hike again', () => {
    const picked = changeBoard(board, { set: 'resume', slot: 0 }, two).settings;
    const { settings, news } = savesAfterJoin(picked, [...two, 'x'], 'Cy');
    expect(settings.resume).toBeNull();
    expect(news).toEqual({ kind: 'tooMany', name: 'Cy', places: 2 });
    // With a place left, it stays.
    const roomy = changeBoard(board, { set: 'resume', slot: 2 }, two).settings;
    expect(savesAfterJoin(roomy, [...two, 'x'], 'Cy')).toMatchObject({
      settings: { resume: 2 },
      news: null,
    });
  });

  it('a slot that was emptied takes its hike off, picked or not', () => {
    const picked = changeBoard(board, { set: 'resume', slot: 0 }, two).settings;
    const { settings } = changeBoard(picked, { set: 'saves', saves: [setup.saved[1]!] }, two);
    expect(settings.saves.map((s) => s.slot)).toEqual([2]);
    expect(settings.resume).toBeNull();
  });

  it('CONTINUE picks the last played that can be', () => {
    const at = (slot: number, played: string | null, by: number[] | null) => ({ slot, played, by });
    expect(firstPick([at(0, '2026-12-20', [0]), at(1, '2026-12-24', [0])])).toBe(1);
    expect(firstPick([at(0, null, [0]), at(1, '2026-12-24', null)])).toBe(0);
    expect(firstPick([at(1, '2026-12-24', null)])).toBeNull();
  });

  it('a save that doesn’t read is dropped', () => {
    const good = board.saves[0]!;
    expect(parseSave(good)).toEqual(good);
    for (const bad of [
      { ...good, level: 'nope' },
      { ...good, biome: 'moon' },
      { ...good, players: [good.players[0]] },
      { ...good, hikers: [{ id: 'ash', name: 'Ash', place: 7 }] },
      { ...good, phase: 'noon' },
      null,
    ]) {
      expect(parseSave(bad)).toBeNull();
    }
  });
});

describe('from the Trailhead into the hike', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    closeDevices();
    vi.useRealTimers();
  });

  /** Ana's room, with this hike in her slot 1, and these players in it, in this order. */
  async function trailhead(state: GameState, who: { i: number; pass?: string }[]) {
    const n = net();
    const setup = { ...DEFAULT_SETUP, hostPass: 'pass-ana', saved: [savedHikeOf(state, 0)!] };
    const host = device(0, n.links, 'pass-ana', setup);
    host.session.act('host');
    const code = host.session.get().code!;
    const more: Device[] = [];
    const arrive = async ({ i, pass }: { i: number; pass?: string }) => {
      const d = device(i, n.links, pass);
      join(d, code);
      await wait(50);
      more.push(d);
      return d;
    };
    for (const w of who) await arrive(w);
    /** CONTINUE HIKE, and what the host's app does then. */
    const go = async () => {
      host.session.act('startHike');
      const room = host.session.get();
      if (!room.resumed) return;
      host.store.newGame(structuredClone(state));
      const act = resumeAction(room, 'pass-ana', formatRoomCode(code));
      expect(host.store.dispatch(act)).toEqual({ ok: true });
      host.room.start();
      await wait();
    };
    return { host, more, arrive, code, go };
  }
  const pick = (d: Device, slot: number | null = 0) => d.session.board({ set: 'resume', slot });
  const coop = (d: Device) => d.store.getState()!.coop!;

  it('both are in it, each with their own hikers', async () => {
    const { host, more, go } = await trailhead(game(), [{ i: 1 }]);
    const bo = more[0]!;
    pick(host);
    await wait();
    expect(pickedSave(bo.session.get().board!)).toMatchObject({ slot: 0, by: [0, 1] });
    expect(bo.session.get().boardNews?.news).toMatchObject({ kind: 'saved' });
    await go();
    expect(host.session.get().resumed).toEqual({ slot: 0 });
    expect([host, bo].map((d) => d.session.get().screen)).toEqual(['hike', 'hike']);
    expect([host, bo].map((d) => coop(d).as)).toEqual([0, 1]);
    expect(coop(bo).owner).toMatchObject({ ash: 0, birch: 0, cedar: 1, dot: 1 });
    expect(fingerprint(bo.store.online.get()!)).toBe(fingerprint(host.store.online.get()!));
    // Bo's own hiker does as Bo says.
    bo.store.dispatch({ type: 'sitByFire', hikerId: 'cedar' });
    await wait();
    expect(bo.refused).toEqual([]);
  });

  it('seats go in place order, whatever order they joined in', async () => {
    const { host, more, go } = await trailhead(game([0, 1, 2, 3]), [{ i: 3 }, { i: 1 }, { i: 2 }]);
    pick(host);
    await go();
    const all = [host, more[1]!, more[2]!, more[0]!];
    expect(all.map((d) => d.session.get().mySeat)).toEqual([0, 1, 2, 3]);
    expect(all.map((d) => coop(d).as)).toEqual([0, 1, 2, 3]);
    for (const d of all) {
      expect(d.session.get().seats.map((s) => s.card.name)).toEqual(['Ana', 'Bo', 'Cy', 'Di']);
    }
  });

  it('a third player makes a hike for two a new one again, on every board', async () => {
    const { host, more, arrive } = await trailhead(game(), [{ i: 1 }]);
    pick(host);
    await wait();
    const cy = await arrive({ i: 2 });
    for (const d of [host, more[0]!, cy]) {
      expect(d.session.get().board!.resume).toBeNull();
      expect(d.session.get().board!.saves[0]!.by).toBeNull();
    }
    expect(host.session.get().boardNews?.news).toEqual({ kind: 'tooMany', name: 'Cy', places: 2 });
    expect(more[0]!.session.get().boardNews?.news).toEqual({
      kind: 'tooMany',
      name: 'Cy',
      places: 2,
    });
    // It can't be picked again until someone leaves.
    pick(host);
    expect(host.session.get().board!.resume).toBeNull();
    cy.session.act('leave');
    await wait();
    pick(host);
    expect(host.session.get().board!.resume).toBe(0);
  });

  it('a newcomer plays the away player’s hikers, in their own name and color', async () => {
    const { host, more, go } = await trailhead(game(), [{ i: 3, pass: 'pass-new' }]);
    const di = more[0]!;
    pick(host);
    await go();
    expect(coop(host).players[1]).toEqual({ passId: 'pass-new', name: 'Di', colorId: 'purple' });
    expect(coop(di).as).toBe(1);
    expect(di.store.getState()!.hikers.find((h) => h.id === 'dot')?.colorId).toBe('purple');
  });

  it('a player who isn’t here is away, and comes back to their own place', async () => {
    const { host, more, arrive, go } = await trailhead(game([0, 0, 1, 2]), [{ i: 2 }]);
    const cy = more[0]!;
    pick(host);
    await go();
    expect(coop(cy).as).toBe(2);
    expect(host.session.get().seats.map((s) => !!s.away)).toEqual([false, true, false]);
    expect(host.session.get().seats[1]!.card).toMatchObject({ name: 'Bo', colorId: 'blue' });
    const bo = await arrive({ i: 1 });
    await wait();
    expect(bo.session.get().screen).toBe('hike');
    expect(coop(bo).as).toBe(1);
    expect(host.session.get().seats.map((s) => !!s.away)).toEqual([false, false, false]);
  });

  it('on their own the host can’t start it', async () => {
    const { host, go } = await trailhead(game(), []);
    pick(host);
    await go();
    expect(host.session.get()).toMatchObject({ screen: 'hosting', resumed: null });
  });
});
