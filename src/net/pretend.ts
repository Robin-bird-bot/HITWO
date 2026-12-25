/**
 * The pretend player (61-play-together-test.md, section 9): a small bot at
 * the other end of a `memoryPair`, for testing without a second computer.
 * It joins as `Pretend` with Finn's portrait and the next free color,
 * answers pings, finds things to do at the Trailhead (trailheadBot.ts), and in
 * the test walks slow loops around the box. It picks and packs its own hikers
 * for a hike (packBot.ts). It sends a little late and
 * unevenly, and drops some of its `pos` messages, so smoothing has something
 * to do.
 */
import { BALANCE } from '../config/balance';
import type { Box } from '../minigames/dodge/geometry';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { isCampMsg } from './campMsgs';
import { campRoom, type Camp } from './campRoom';
import { whoIs } from './campLink';
import { helloOf, type Msg, type PlayerCard } from './protocol';
import { packMove } from './packBot';
import { packRoom } from './packRoom';
import { isPackMsg } from './packMsgs';
import { boxesOf, type RoomSettings } from './roomSettings';
import { trailheadBot } from './trailheadBot';
import { pickedAll, spotsOf, takenBy, type SelectShared } from './selectRules';
import { testBox } from './testBox';
import { memoryPair, type Transport } from './transport';

const T = BALANCE.together;
const P = T.pretend;

/** Its name (the game text) and portrait (Finn). */
export const PRETEND_NAME = 'Pretend';
export const PRETEND_PORTRAIT = 'finn';

export interface PretendOptions {
  /**
   * Its spots' colors, in order: the host moves it off a clash to the next
   * one that's free (protocol.ts, `fixJoinerColor`).
   */
  colors: readonly string[];
  /** The lag's wobble and the drops (numbers in [0, 1); seed it in tests). */
  random?: () => number;
  box?: Box;
  /**
   * Testing: it stops answering this long after a test opens (s), so the
   * host sees Lost the connection.
   */
  quietAfterSec?: number;
}

export interface PretendPlayer {
  /** The host's end of the link. */
  transport: Transport;
  /** Stops answering anything (the link stays open): Lost the connection, soon. */
  quiet(): void;
}

/** Where it is `d` units along its loop: an oval inside the box's walls. */
export function pretendPlace(box: Box, d: number): { x: number; y: number } {
  const rx = Math.max(0, box.w / 2 - P.loopInset);
  const ry = Math.max(0, box.h / 2 - P.loopInset);
  const r = (rx + ry) / 2 || 1;
  const a = d / r;
  return { x: box.cx + rx * Math.cos(a), y: box.cy + ry * Math.sin(a) };
}

export function startPretend(opts: PretendOptions): PretendPlayer {
  const box = opts.box ?? testBox();
  const [host, bot] = memoryPair({
    b: {
      lagMs: P.lagMs,
      wobbleMs: P.wobbleMs,
      drop: P.dropPos,
      dropOnly: (m) => m.t === 'pos' || m.t === 'lob',
    },
    ...(opts.random ? { random: opts.random } : {}),
  });
  const stepMs = 1000 / T.sendMovingPerSec;
  let quiet = false;
  let walk: ReturnType<typeof setInterval> | null = null;
  let hush: ReturnType<typeof setTimeout> | null = null;
  let seq = 0;
  let walked = 0;

  const stopWalking = () => {
    if (walk) clearInterval(walk);
    if (hush) clearTimeout(hush);
    walk = hush = null;
  };
  const say = (msg: Msg) => {
    if (!quiet) bot.send(msg);
  };
  const startWalking = () => {
    stopWalking();
    walk = setInterval(() => {
      walked += (P.walkSpeed * stepMs) / 1000;
      const at = pretendPlace(box, walked);
      say({ t: 'pos', seq: ++seq, x: at.x, y: at.y, moving: true });
    }, stepMs);
    if (opts.quietAfterSec !== undefined) {
      hush = setTimeout(goQuiet, opts.quietAfterSec * 1000);
    }
  };
  const goQuiet = () => {
    quiet = true;
    stopWalking();
    leaveCamp();
    pack.end();
  };

  // ── The Trailhead (87, section 2.3): its own camp, played by a bot ──
  let cards: PlayerCard[] = [];
  let board: RoomSettings | null = null;
  let here = true;
  let camp: Camp | null = null;
  let thinking: ReturnType<typeof setInterval> | null = null;
  const toHost = (msg: Msg) => say(msg);
  const atCamp = () => {
    if (camp) {
      camp.roomChanged();
      return;
    }
    const random = opts.random ?? Math.random;
    camp = campRoom({
      random,
      link: {
        now: () => ({
          host: false,
          mySeat: seat,
          who: cards.map(whoIs),
          names: cards.map((c) => c.name),
          colors: cards.map((c) => c.colorId),
          hikers: cards.map((_, i) => (board ? boxesOf(board.boxes, i) : 1)),
          here,
        }),
        send: (_seat, msg) => toHost(msg),
        toAll: toHost,
        start: () => undefined,
      },
    });
    camp.run();
    const think = trailheadBot(camp, () => seat, random);
    thinking = setInterval(() => {
      if (here) think();
    }, P.thinkMs);
  };
  const leaveCamp = () => {
    camp?.stop();
    camp = null;
    if (thinking) clearInterval(thinking);
    thinking = null;
  };

  /** Which player it is (the host's `welcome`). */
  let seat = 1;
  /** Hiker Select (87, section 3): its spots filled with hikers nobody else has, then READY. */
  const pick = (s: SelectShared) => {
    const spots = spotsOf(s, seat);
    if (s.stage !== 'hikers' || !spots.length) return;
    if (pickedAll(s, seat)) {
      if (!s.ready[seat]) say({ t: 'select', n: ++picks, op: { op: 'ready', on: true } });
      return;
    }
    const party = [...s.party];
    for (const spot of spots) {
      party[spot] ??=
        BALANCE.keys.openFromStart.find(
          (id) => !party.includes(id) && takenBy(s, id, seat) === null,
        ) ?? null;
    }
    const starts: Record<string, string> = {};
    for (const spot of spots) {
      const id = party[spot];
      const tree = id && TREES_BY_HIKER.get(id)?.trees[0];
      if (id && tree) starts[id] = tree.id;
    }
    const want = JSON.stringify([spots.map((i) => party[i]), starts]);
    // The host didn't have it: asking again wouldn't change that.
    if (want === asked) return;
    asked = want;
    say({ t: 'select', n: ++picks, op: { op: 'mine', party, starts } });
  };
  let picks = 0;
  let asked = '';

  // ── Packing (87, section 3.2) ──
  const pack = packRoom({
    host: () => false,
    mySeat: () => seat,
    send: (_seat, msg) => say(msg),
    toAll: () => undefined,
    left: () => undefined,
  });
  let packing: ReturnType<typeof setTimeout> | null = null;
  let looked = '';
  pack.subscribe(() => {
    if (packing) clearTimeout(packing);
    packing = null;
    const run = pack.get();
    const move = run && packMove(run.state, seat, opts.random);
    if (!run || !move) return;
    // A new scan (its own, or everyone's) takes a while to land.
    const at = run.state.step === 'items' ? run.state : run.state.online?.machines[seat];
    const scan = JSON.stringify(at?.last?.landed ?? null);
    const wait = scan === looked ? P.packMs : P.packLookMs;
    looked = scan;
    packing = setTimeout(() => pack.act(move), wait);
  });

  bot.onMessage((msg) => {
    if (quiet) return;
    if (msg.t === 'ping') say({ t: 'pong', id: msg.id });
    else if (msg.t === 'welcome' || msg.t === 'lobby') {
      seat = msg.you;
      cards = msg.t === 'welcome' ? msg.cards : msg.spots.map((x) => x.card);
      atCamp();
    } else if (msg.t === 'settings') board = msg.settings;
    else if (isCampMsg(msg)) camp?.hear(msg, 0);
    else if (isPackMsg(msg)) pack.hear(msg, 0);
    else if (msg.t === 'selected') {
      here = false;
      if (msg.state.stage === 'hikers') pack.end();
      pick(msg.state);
    } else if (msg.t === 'start') {
      here = false;
      startWalking();
    } else if (msg.t === 'back') {
      here = true;
      pack.end();
      stopWalking();
    } else if (msg.t === 'bye' || msg.t === 'full' || msg.t === 'version') {
      stopWalking();
      leaveCamp();
      pack.end();
      bot.close();
    }
  });
  bot.onClose(() => {
    stopWalking();
    leaveCamp();
    pack.end();
  });

  const colorId = opts.colors[0] ?? '';
  say(helloOf({ name: PRETEND_NAME, portrait: PRETEND_PORTRAIT, colorId }, opts.colors));
  return { transport: host, quiet: goQuiet };
}
