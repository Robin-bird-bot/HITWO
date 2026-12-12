/**
 * PLAY SIDEWAYS ANYWAY (63-phone-patch.md, section 16). An iPhone with
 * rotation lock on stays upright, so the game would sit on the turn screen
 * for ever; a page can't undo rotation lock, but the game can turn itself.
 *
 * - **The button** on the turn screen (`TurnSideways.tsx`) turns it on. On an
 *   iPhone that tap asks for motion (`DeviceOrientationEvent.requestPermission`).
 *   Allowed, the game follows which way the phone is held (`deviceorientation`'s
 *   gamma) and turns over when the phone does; not allowed, or no sensor, it
 *   turns as if the phone's top is to the left, and Settings → Controls has
 *   Turn it the other way.
 * - **Remembered** on this browser: `hitwo.sideways` (ON or OFF once the
 *   button has been used; Settings → Controls' Play sideways when the screen
 *   won't turn) and its turn, `hitwo.sidewaysTurn` (follow the phone, or the
 *   phone's top to the left or the right). Next launch, upright in Phone mode
 *   plays sideways at once. Nothing goes on a pass or in a save (section 18).
 * - **How** (`useSidewaysPage`, in the App): `<html data-turn="90">` (or
 *   `-90`) and global.css draw the whole page (the body: the stage, the phone
 *   layer, every window and overlay, and everything portalled to the body) in
 *   a box the window's height wide and its width tall, turned and centered,
 *   with the safe areas turned too (`--safe-*`). `fromScreen` (app/fromScreen.ts)
 *   undoes the turn for every touch. Not turned, the page is exactly as before.
 *
 * Claude's calls: following the phone is remembered as the turn `follow`, so
 * on an iPhone the next launch asks for motion again on its first tap (only
 * when no readings come without asking); the game turns once the phone leans
 * `BALANCE.phone.sideways.gammaDeg` that way.
 */
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import {
  SIDEWAYS_SETTING,
  SIDEWAYS_TURN_SETTING,
  useIsPhone,
  type Sideways,
  type SidewaysTurn,
} from '../app/device';
import { useDeviceSetting } from '../app/deviceSetting';
import { NOT_TURNED, setScreenTurn, type Turn } from '../app/fromScreen';
import { useUpright } from './heldUpright';

/** Where the phone's top is, held sideways. */
export type Way = 'left' | 'right';

/** The page's turn for that way: the top to the left turns it clockwise. */
export const turnOf = (way: Way): Turn => (way === 'left' ? 90 : -90);

/**
 * Which way the phone is held, from `deviceorientation`'s gamma (degrees,
 * −90 to 90): leaning its top to the left past `deg` (gamma −90 held up
 * straight), to the right past `deg`, else the way it was (flat on a table,
 * or held upright).
 */
export function wayFromGamma(
  gamma: number | null | undefined,
  last: Way,
  deg: number = BALANCE.phone.sideways.gammaDeg,
): Way {
  if (gamma === null || gamma === undefined || !Number.isFinite(gamma)) return last;
  if (gamma <= -deg) return 'left';
  if (gamma >= deg) return 'right';
  return last;
}

/** Does the game play turned: picked, Phone mode, held upright, and sideways ON? */
export const playsSideways = (
  picked: boolean,
  phone: boolean,
  upright: boolean,
  sideways: Sideways,
): boolean => picked && phone && upright && sideways === 'on';

// --- Motion --------------------------------------------------------------

export interface Motion {
  /** A reading with a gamma has come in since the game started listening. */
  reading: boolean;
  /** The way the phone was last read held (the top to the left until a reading says otherwise). */
  way: Way;
}

let motion: Motion = { reading: false, way: 'left' };
const motionListeners = new Set<() => void>();

const setMotion = (next: Motion) => {
  if (next.reading === motion.reading && next.way === motion.way) return;
  motion = next;
  for (const l of motionListeners) l();
};

export const motionNow = (): Motion => motion;

function subscribeMotion(listener: () => void): () => void {
  motionListeners.add(listener);
  return () => {
    motionListeners.delete(listener);
  };
}

/** The motion readings, re-rendering when they change. */
export const useMotion = (): Motion => useSyncExternalStore(subscribeMotion, motionNow, motionNow);

/** A `deviceorientation` reading. */
export function readGamma(gamma: number | null | undefined): void {
  if (gamma === null || gamma === undefined || !Number.isFinite(gamma)) return;
  setMotion({ reading: true, way: wayFromGamma(gamma, motion.way) });
}

/** The way the game is turned: the phone's, when it follows the phone, else the one picked. */
export const shownWay = (turn: SidewaysTurn, m: Motion): Way => (turn === 'follow' ? m.way : turn);

/** Is motion being read (so Turn it the other way isn't needed)? */
export const followingMotion = (turn: SidewaysTurn, m: Motion): boolean =>
  turn === 'follow' && m.reading;

/** The browser's motion permission ask, where there is one (an iPhone). */
type AskMotion = () => Promise<string>;

function motionAsker(): AskMotion | null {
  const DOE = (globalThis as { DeviceOrientationEvent?: { requestPermission?: unknown } })
    .DeviceOrientationEvent;
  const ask = DOE?.requestPermission;
  return typeof ask === 'function' ? (ask.bind(DOE) as AskMotion) : null;
}

/** Is there a motion sensor API at all? */
const hasMotion = (): boolean =>
  typeof (globalThis as { DeviceOrientationEvent?: unknown }).DeviceOrientationEvent !==
  'undefined';

/**
 * Asks for motion, from a tap: an iPhone's prompt (allowed or not); a browser
 * that doesn't ask (Android) is allowed, and readings come in if it has a
 * sensor; no sensor API at all is not allowed. Never throws.
 */
export function askMotion(asker: AskMotion | null = motionAsker()): Promise<boolean> {
  if (!asker) return Promise.resolve(hasMotion());
  try {
    return asker().then(
      (answer) => answer === 'granted',
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * PLAY SIDEWAYS ANYWAY's tap: the game turns at once (the top to the left,
 * or the way it was turned last), and follows the phone if motion is allowed.
 * `ask` is called inside the tap, as an iPhone needs.
 */
export function playSideways(ask: () => Promise<boolean> = askMotion): void {
  const answer = ask();
  SIDEWAYS_SETTING.set('on');
  void answer.then((allowed) => {
    if (allowed) SIDEWAYS_TURN_SETTING.set('follow');
    // Not allowed, or no sensor: as if the phone's top is to the left.
    else if (SIDEWAYS_TURN_SETTING.get() === 'follow') SIDEWAYS_TURN_SETTING.set('left');
  });
}

/** Settings → Controls' Turn it the other way: the other way, picked (not following the phone). */
export function turnOtherWay(): void {
  const way = shownWay(SIDEWAYS_TURN_SETTING.get(), motion);
  SIDEWAYS_TURN_SETTING.set(way === 'left' ? 'right' : 'left');
}

// --- The page ------------------------------------------------------------

/** Puts the page's turn on `<html>` (global.css draws the body turned) and tells `fromScreen`. */
function applyTurn(turn: Turn): void {
  const html = document.documentElement;
  if (!turn) {
    delete html.dataset.turn;
    html.style.removeProperty('--turn-w');
    html.style.removeProperty('--turn-h');
    setScreenTurn(NOT_TURNED);
    return;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  html.dataset.turn = String(turn);
  // The box: the window's height wide and its width tall.
  html.style.setProperty('--turn-w', `${height}px`);
  html.style.setProperty('--turn-h', `${width}px`);
  setScreenTurn({ turn, width, height });
}

/**
 * The App's part: turns the page when it plays sideways (once How are you
 * playing? is answered, in Phone mode, held upright, with sideways ON),
 * follows the phone's readings when allowed, and on an iPhone asks for
 * motion again on a launch's first tap when it followed the phone before.
 */
export function useSidewaysPage(picked: boolean): void {
  const phone = useIsPhone();
  const upright = useUpright();
  const sideways = useDeviceSetting(SIDEWAYS_SETTING);
  const turnSetting = useDeviceSetting(SIDEWAYS_TURN_SETTING);
  const m = useMotion();
  const on = playsSideways(picked, phone, upright, sideways);
  const turn: Turn = on ? turnOf(shownWay(turnSetting, m)) : 0;
  const follow = sideways === 'on' && turnSetting === 'follow';

  // Following the phone: its readings, while sideways is on.
  useEffect(() => {
    if (!follow) return;
    const onReading = (e: DeviceOrientationEvent) => readGamma(e.gamma);
    window.addEventListener('deviceorientation', onReading);
    return () => window.removeEventListener('deviceorientation', onReading);
  }, [follow]);

  // An iPhone forgets the answer between launches: ask again on the first tap.
  const reading = m.reading;
  useEffect(() => {
    const asker = motionAsker();
    if (!follow || !on || reading || !asker) return;
    const stop = () => {
      window.removeEventListener('click', ask, true);
      window.removeEventListener('touchend', ask, true);
    };
    function ask() {
      stop();
      void askMotion(asker).then((allowed) => {
        if (!allowed && SIDEWAYS_TURN_SETTING.get() === 'follow') SIDEWAYS_TURN_SETTING.set('left');
      });
    }
    window.addEventListener('click', ask, true);
    window.addEventListener('touchend', ask, true);
    return stop;
  }, [follow, on, reading]);

  // The page turned (before it's painted), and again when the window resizes.
  useLayoutEffect(() => {
    applyTurn(turn);
    if (!turn) return;
    const again = () => applyTurn(turn);
    window.addEventListener('resize', again);
    return () => {
      window.removeEventListener('resize', again);
      applyTurn(0);
    };
  }, [turn]);
}
