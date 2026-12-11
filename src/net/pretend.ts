/**
 * The pretend player (61-play-together-test.md, section 9): a small bot at
 * the other end of a `memoryPair`, for testing without a second computer.
 * It joins as `Pretend` with Finn's portrait and the next free color,
 * answers pings, and in the test walks slow loops around the box. It sends
 * a little late and unevenly, and drops some of its `pos` messages, so
 * smoothing has something to do.
 */
import { BALANCE } from '../config/balance';
import type { Box } from '../minigames/dodge/geometry';
import { helloOf, type Msg } from './protocol';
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
      dropOnly: (m) => m.t === 'pos',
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
  };

  bot.onMessage((msg) => {
    if (quiet) return;
    if (msg.t === 'ping') say({ t: 'pong', id: msg.id });
    else if (msg.t === 'start') startWalking();
    else if (msg.t === 'back') stopWalking();
    else if (msg.t === 'bye' || msg.t === 'full' || msg.t === 'version') {
      stopWalking();
      bot.close();
    }
  });
  bot.onClose(stopWalking);

  const colorId = opts.colors[0] ?? '';
  say(helloOf({ name: PRETEND_NAME, portrait: PRETEND_PORTRAIT, colorId }, opts.colors));
  return { transport: host, quiet: goQuiet };
}
