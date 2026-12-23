/**
 * The party frames' working parts (35-ui-overhaul.md, section 3), shared by
 * the computer's frames and the phone layout's party strip and details drawer
 * (70-phone-hike.md, sections 4 and 6): the words for a hiker who's out, the
 * worst condition's tone, where a bar's notch goes, and the hooks behind a
 * stat change (the jump, the ghost, the float and the nudge), the pack count
 * while dragging and the refused shake.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { inStorm, type GameState, type Hiker, type HikerId } from '../../engine';
import { moraleLuck } from '../../engine/scavenge/rarity';
import type { ConditionLook } from '../conditions/conditionLook';
import { useDragState, useLastDrag } from '../drag/drag';
import { packCount, reachTag, type PackCount } from '../drag/dropRules';
import { useReducedMotion } from '../app/useReducedMotion';
import { BAR_LEVELS, type BarStat } from './hikerInfo';

const UI = BALANCE.ui.overhaul;

/** Lost's card text (54-game-text.md): the chip's hover. */
export const LOST_CARD =
  'Caught in the storm. Each phase in it: Lost goes up by 1, and the hiker loses 1 Energy for each Lost. Lost never goes away.';

/** Lost shows as a chip only while the storm has them (54, section 6.3). */
export const lostShows = (state: GameState, h: Hiker): boolean =>
  h.lost > 0 && h.status !== 'abandoned' && inStorm(state, h.tileId);

/** What the tag's label says about a hiker who isn't active. */
export const OUT_WORDS: Partial<Record<Hiker['status'], string>> = {
  passedOut: ' (passed out)',
  abandoned: ' (left the hike)',
  checkedIn: ' (checked in)',
};

/** The worst condition's tone: red bad, yellow a threshold, green good. */
export function worstTone(looks: readonly ConditionLook[]): 'bad' | 'state' | 'good' | null {
  if (looks.some((l) => l.tone === 'negative' || l.tone === 'injury')) return 'bad';
  if (looks.some((l) => l.tone === 'state')) return 'state';
  return looks.length ? 'good' : null;
}

/** Where the bar's notch goes: Fatigued, Hungry, low Stuffing, or where Luck turns. */
export function notchOf(stat: BarStat): number {
  if (stat === 'morale') {
    // The first Morale with no bad Luck.
    let m = 0;
    while (m < BALANCE.stats.max && moraleLuck(m) < 0) m += 1;
    return m;
  }
  return BAR_LEVELS[stat].low;
}

/** Counts the times any of these values went down. */
export function useLossCount(values: readonly number[]): number {
  const [seen, setSeen] = useState({ values, losses: 0 });
  if (seen.values.join() !== values.join()) {
    const lost = values.some((v, i) => v < (seen.values[i] ?? v));
    setSeen({ values, losses: seen.losses + (lost ? 1 : 0) });
  }
  return seen.losses;
}

/** A change floating up beside a bar: −1 red, +1 green. */
export interface BarFloat {
  id: number;
  text: string;
  up: boolean;
  /** The value it changed to. */
  at: number;
}

let floatIds = 0;

/**
 * A bar's change (35, section 3): it jumps at once, a pale ghost of the old
 * amount drains after it (`ghost`: one frame where it was, then the value),
 * and the change floats up for UI.floatMs.
 */
export function useBarChange(value: number): { ghost: number; floats: readonly BarFloat[] } {
  const [shown, setShown] = useState<{ value: number; ghost: number; floats: BarFloat[] }>({
    value,
    ghost: value,
    floats: [],
  });
  if (shown.value !== value) {
    const diff = value - shown.value;
    setShown({
      value,
      // A loss leaves the old amount behind to drain; a gain fills at once.
      ghost: diff < 0 ? Math.max(shown.ghost, shown.value) : value,
      floats: [
        ...shown.floats,
        {
          id: ++floatIds,
          text: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`,
          up: diff > 0,
          at: value,
        },
      ],
    });
  }
  const draining = shown.ghost !== shown.value;
  const latest = shown.floats.at(-1)?.id;
  useEffect(() => {
    if (!draining) return;
    // One frame with the ghost where it was, then it drains (its CSS transition).
    const frame = requestAnimationFrame(() => setShown((s) => ({ ...s, ghost: s.value })));
    return () => cancelAnimationFrame(frame);
  }, [draining]);
  useEffect(() => {
    if (latest === undefined) return;
    const t = window.setTimeout(
      () => setShown((s) => ({ ...s, floats: s.floats.filter((f) => f.id > latest) })),
      UI.floatMs,
    );
    return () => window.clearTimeout(t);
  }, [latest]);
  return { ghost: shown.ghost, floats: shown.floats };
}

/** While dragging a pack thing: this hiker's count, and whether the drag is on. */
export interface PackCountShown {
  count: PackCount | null;
  on: boolean;
  /** A trait reaches them from here: EXPRESS (85, section 5.3). */
  tag?: string | undefined;
}

/**
 * While a resource or item is dragged, how full this hiker is (55-medium-
 * fixes-caps-and-the-shop.md, section 4). After the drag ends the badge
 * fades out still showing it.
 */
export function usePackCount(state: GameState, hikerId: HikerId): PackCountShown {
  const drag = useDragState();
  const last = useLastDrag();
  const payload = drag?.payload ?? last;
  return {
    count: payload ? packCount(state, payload, hikerId) : null,
    on: !!drag,
    tag: payload ? reachTag(state, payload, hikerId) : undefined,
  };
}

/** A frame refuses a drop with a short shake (55, section 4): each new refusal's note shakes it once. */
export function useRefusedShake<T extends HTMLElement = HTMLDivElement>(key: number | undefined) {
  const ref = useRef<T>(null);
  const still = useReducedMotion();
  useEffect(() => {
    if (key === undefined || still) return;
    const { shake, shakePx: d } = BALANCE.ui.dragCounts;
    ref.current?.animate?.(
      [0, -d, d, -d * 0.6, d * 0.6, 0].map((x) => ({ translate: `${x}px 0` })),
      { duration: shake * 1000, easing: 'ease-out' },
    );
  }, [key, still]);
  return ref;
}
