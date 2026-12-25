/**
 * Packing online: the players, and what the machine says to them
 * (87-online-co-op.md, section 3.2; 87-89-game-text.md, "Packing"). Pure.
 * The words are the TrailMate's; the cabinet's reels spin where its screens
 * scan.
 */
import { BALANCE } from '../../config/balance';
import type { PlayerColorId } from '../../content/playerColors';
import { itemsDone, owed, picksLeftFor, type PackingState } from '../../packing/logic';
import { bundlesLeft, scanWaitsFor, stillPicking } from '../../packing/online';
import { andList } from '../coop/coopWords';
import { waitingFor } from '../online/onlineWords';
import type { PlateNote, ReelWord } from './words';

const P = BALANCE.packing;

/** Everyone at the machine, the host first, and which of them this is. */
export interface Together {
  me: number;
  players: readonly { name: string; colorId: PlayerColorId }[];
}

const up = (s: string) => s.toUpperCase();
const nameOf = (t: Together, p: number): string => t.players[p]?.name ?? '';

/** Whose hiker this is, when it isn't this player's: their tray is dim and closed. */
export const isTheirs = (s: PackingState, seat: number): boolean =>
  s.me !== undefined && s.online?.playerOf[seat] !== s.me;

/** Items this player still takes (everyone's, on one device). */
export const myPicksLeft = (s: PackingState): number => picksLeftFor(s, s.me ?? 0);

/** The players whose bundles aren't all in. */
const stillPacking = (s: PackingState): number[] =>
  (s.online?.share ?? []).flatMap((_, p) => (bundlesLeft(s, p) ? [p] : []));

export const PICKS_IN = 'YOUR PICKS ARE IN';
export const gotItFirst = (name: string): string => `${up(name)} GOT IT FIRST`;
export const startsTheHike = (name: string): string => `${up(name)} STARTS THE HIKE`;

/** What the next go is called: the first of the machine's, or another. */
const goWord = (s: PackingState, reelWord: ReelWord): string => {
  const go = reelWord === 'SCREEN' ? 'SCAN' : 'SPIN';
  return s.last ? `RE${go}` : go;
};

/** Someone has pressed SCAN, and it waits for the others. */
export const scanWaits = (s: PackingState): boolean =>
  s.step === 'items' && !!s.online && scanWaitsFor(s).length < stillPicking(s).length;

/** …`RESCAN · 1 OF 2` (the first one: `SCAN · 1 OF 2`). */
export function scanLine(s: PackingState, reelWord: ReelWord = 'SCREEN'): string {
  const all = stillPicking(s).length;
  return `${goWord(s, reelWord)} · ${all - scanWaitsFor(s).length} OF ${all}`;
}

/** Who it waits for: `WAITING FOR MOM`. */
export const scanWaitLine = (s: PackingState, t: Together): string =>
  waitingFor(scanWaitsFor(s).map((p) => nameOf(t, p)));

/** `MOM 2 LEFT` stays on one line, however many of them there are. */
const unbroken = (line: string): string => line.replaceAll(' ', '\u00a0');

/** The strip by the antenna: `RESCAN · WAITING FOR MOM`. */
export const stripLine = (s: PackingState, t: Together, reelWord: ReelWord): string =>
  `${goWord(s, reelWord)} · ${scanWaitLine(s, t)}`;

/** …with a chip for everyone who still has picks, dim once they've pressed. */
export const stripChips = (
  s: PackingState,
  t: Together,
): { name: string; colorId: PlayerColorId; pressed: boolean }[] =>
  stillPicking(s).flatMap((p) => {
    const who = t.players[p];
    return who ? [{ ...who, pressed: !!s.online?.votes[p] }] : [];
  });

/** TrailMate's status line, while there's something to say of the others. */
export function statusLine(s: PackingState): string | null {
  if (scanWaits(s)) return scanLine(s);
  if (owed(s) || itemsDone(s)) return null;
  if (s.step === 'items') return PICKS_IN;
  return s.step === 'resources' ? 'ALL SET' : null;
}

/** …and what runs under it. */
export const statusTicker = (s: PackingState, t: Together): string | null =>
  scanWaits(s)
    ? `${scanWaitLine(s, t)} · IT SPINS WHEN EVERYONE WITH PICKS LEFT PRESSES SCAN`
    : null;

/** The plate: this player's picks, and everyone's under them. */
export function plateWords(
  s: PackingState,
  t: Together,
  note: PlateNote,
  reelWord: ReelWord,
): { big: string; small: string } {
  const seatName = (i: number | null) => (i === null ? '' : up(s.seats[i]?.name ?? ''));
  if (s.step === 'items') {
    if (itemsDone(s)) return { big: 'ALL PACKED', small: '' };
    const mine = picksLeftFor(s, t.me);
    const full = mine > 0 ? seatName(note.full) : '';
    const picked = mine > 0 ? seatName(note.picked) : '';
    // Black Diamond's 3 between 4 players: the last one has none to start with.
    const none = !s.online?.share[t.me] && s.kit?.max != null;
    return {
      big: none ? `NO PICKS ON ${up(s.kit?.level ?? 'Black Diamond')}` : `YOUR PICKS: ${mine} LEFT`,
      small: full
        ? `${full}’S BAG IS FULL`
        : picked
          ? `PICK AN ITEM FOR ${picked}`
          : t.players
              .flatMap((p, i) =>
                s.online?.playerOf.includes(i)
                  ? [unbroken(`${up(p.name)} ${picksLeftFor(s, i)} LEFT`)]
                  : [],
              )
              .join(' · '),
    };
  }
  if (s.step === 'resources') {
    const mine = bundlesLeft(s, t.me);
    if (mine) {
      return {
        big: `TAKE ${P.bundlesEach - mine.taken} MORE`,
        small: `TAP A ${reelWord} TO TAKE IT FOR ${seatName(mine.hiker)}`,
      };
    }
    const others = stillPacking(s);
    if (!others.length) {
      return { big: 'ALL SET', small: t.me === 0 ? '' : startsTheHike(nameOf(t, 0)) };
    }
    return {
      big: waitingFor(others.map((p) => nameOf(t, p))),
      small: others
        .map((p) => {
          const left = bundlesLeft(s, p)!;
          return `${up(nameOf(t, p))} · ${seatName(left.hiker)} ${left.taken} OF ${P.bundlesEach}`;
        })
        .join(', '),
    };
  }
  return { big: 'READY', small: 'HAPPY TRAILS' };
}

/** The help under the title (DM Sans); null: the look's own, as when everyone else has left. */
export function helpOnline(
  s: Pick<PackingState, 'step' | 'online'>,
  t: Together,
  reelWord: ReelWord,
): string | null {
  const cabinet = reelWord === 'REEL';
  const others = t.players.flatMap((p, i) =>
    i !== t.me && s.online?.playerOf.includes(i) ? [p.name] : [],
  );
  if (!others.length) return null;
  const { step } = s;
  if (step === 'items') {
    const first = others.length === 1 ? andList(others) : 'another player';
    const rescan = cabinet
      ? 'A respin goes once everyone who still has picks pulls the pole, and uses one of the party’s acorns.'
      : 'A rescan spins once everyone who still has picks presses SCAN, and uses one of the party’s battery cells.';
    return `Online, each player packs only their own hikers, with their own picks. Grab from any lit ${reelWord.toLowerCase()}: if ${first} gets there first, it’s theirs. ${rescan}`;
  }
  if (step === 'resources') {
    return cabinet
      ? `Everyone spins for their own resources at the same time. Each hiker still takes ${P.bundlesEach} bundles, with their own ${P.bundleRespins} respins.`
      : `Everyone scans their own resources at the same time. Each hiker still takes ${P.bundlesEach} bundles, with their own ${P.bundleRespins} rescans.`;
  }
  return null;
}
