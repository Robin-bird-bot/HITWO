/**
 * The end board's caps strip and their flight to the wallet chip, moved by
 * the summit screen's clock (55-medium-fixes-caps-and-the-shop.md, section
 * 9.2; the pieces are in `CapsEarned.tsx`).
 */
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import type { CapsAmount } from '../../store/goldenCaps';
import type { CapsOnBoard } from './CapsEarned';

/** Everything the hike paid: the usual caps and a daily's bonus on top. */
export function paidOnBoard(on: Pick<CapsOnBoard, 'earned' | 'daily'>): CapsAmount {
  const bonus = typeof on.daily === 'object' ? on.daily : { gold: 0, prism: 0 };
  return { gold: on.earned.gold + bonus.gold, prism: on.earned.prism + bonus.prism };
}

const F = BALANCE.goldenCaps.flight;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => u * u * (3 - 2 * u);

/** The strip's gap under the board, and its room above the buttons (their rings in), in stage pixels. */
const UNDER = 22;
const ABOVE = 20;

/**
 * Puts the strip under the board: the board's left and width, just below its
 * bottom. If that would reach the buttons (a full-length hike's taller board),
 * the board moves up to make room.
 */
export function placeUnder(
  board: HTMLElement,
  strip: HTMLElement,
  buttons?: HTMLElement | null,
  width?: number,
): void {
  const want = board.offsetTop + board.offsetHeight + UNDER;
  const room = buttons ? buttons.offsetTop - ABOVE - strip.offsetHeight : Infinity;
  const lift = Math.max(0, want - room);
  if (lift > 0) board.style.top = `${board.offsetTop - lift}px`;
  // At most `width` wide, against the board's right edge (pass and play's wider board).
  const w = Math.min(width ?? board.offsetWidth, board.offsetWidth);
  strip.style.left = `${board.offsetLeft + board.offsetWidth - w}px`;
  strip.style.width = `${w}px`;
  strip.style.top = `${want - lift}px`;
}

/** A point on the stage. */
interface Pt {
  x: number;
  y: number;
}

/** An element's middle on the stage (its offsets up to the screen, unscaled). */
function middleOf(el: HTMLElement, screen: HTMLElement): Pt {
  let x = el.offsetWidth / 2;
  let y = el.offsetHeight / 2;
  for (
    let e: HTMLElement | null = el;
    e && e !== screen;
    e = e.offsetParent as HTMLElement | null
  ) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y };
}

/**
 * The strip and the flight, moved by the summit screen's clock: the strip
 * fades in at `stripAt`, and the caps leave from it at `flyAt`, `gap` apart,
 * each flying `seconds` in an arc to their count on the wallet chip, which
 * ticks up as they land. `quiet` (a skip's jump) plays no clinks.
 */
export function capsFlight(
  screen: HTMLElement,
  parts: {
    strip: HTMLElement | null;
    wallet: HTMLElement | null;
    flying: HTMLElement | null;
  },
  on: CapsOnBoard,
  at: { stripAt: number; flyAt: number },
): (t: number, quiet: boolean) => void {
  const { strip, wallet, flying } = parts;
  const { before } = on;
  // A daily's bonus flies with the usual caps (74, section 4.7).
  const earned = paidOnBoard(on);
  const caps = [...(flying?.children ?? [])] as HTMLElement[];
  const counts = {
    gold: wallet?.querySelector<HTMLElement>('[data-count="gold"]') ?? null,
    prism: wallet?.querySelector<HTMLElement>('[data-count="prism"]') ?? null,
  };
  const from = (kind: string): Pt | null => {
    const icon = strip?.querySelector<HTMLElement>(`[data-from="${kind}"]`);
    return icon ? middleOf(icon, screen) : null;
  };
  const to = (kind: string): Pt | null => {
    const icon = wallet?.querySelector<HTMLElement>(`[data-to="${kind}"]`);
    return icon ? middleOf(icon, screen) : null;
  };
  const paths = caps.map((c) => {
    const kind = c.dataset.kind ?? 'gold';
    return { kind, a: from(kind), b: to(kind) };
  });
  const landedSound = new Set<number>();
  const total = { gold: 0, prism: 0 };
  for (const p of paths) total[p.kind as 'gold' | 'prism'] += 1;

  return (t, quiet) => {
    // The strip and the wallet chip come in together.
    const shown = smooth(clamp((t - at.stripAt) / 0.4, 0, 1));
    if (strip) {
      strip.style.opacity = String(shown);
      strip.style.transform = `translateY(${((1 - shown) * 14).toFixed(1)}px)`;
    }
    if (wallet) wallet.style.opacity = String(shown);
    if (!before || !wallet) return;
    const landed = { gold: 0, prism: 0 };
    caps.forEach((c, i) => {
      const p = paths[i]!;
      const u = (t - (at.flyAt + i * F.gap)) / F.seconds;
      if (u >= 1) {
        landed[p.kind as 'gold' | 'prism'] += 1;
        c.style.opacity = '0';
        if (!landedSound.has(i)) {
          landedSound.add(i);
          if (!quiet) sfx('infoboard.clink');
        }
        return;
      }
      if (u <= 0 || !p.a || !p.b) {
        c.style.opacity = '0';
        return;
      }
      // An arc: up and over to the wallet, a little smaller as it goes.
      const e = smooth(u);
      const top = Math.min(p.a.y, p.b.y) - 140;
      const x = p.a.x + (p.b.x - p.a.x) * e;
      const y = (1 - e) * (1 - e) * p.a.y + 2 * (1 - e) * e * top + e * e * p.b.y;
      c.style.opacity = '1';
      c.style.transform = `translate(${(x - 15).toFixed(1)}px, ${(y - 15).toFixed(1)}px) scale(${(1 - 0.25 * e).toFixed(3)})`;
    });
    for (const kind of ['gold', 'prism'] as const) {
      const el = counts[kind];
      if (!el) continue;
      const share = total[kind] ? landed[kind] / total[kind] : t >= at.flyAt ? 1 : 0;
      const n = before[kind] + Math.round(earned[kind] * share);
      const text = n.toLocaleString('en-US');
      if (el.textContent !== text) {
        el.textContent = text;
        if (landed[kind] > 0) {
          el.parentElement?.removeAttribute('data-tick');
          void el.parentElement?.offsetWidth;
          el.parentElement?.setAttribute('data-tick', '');
        }
      }
    }
  };
}
