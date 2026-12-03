/**
 * The slow white flash from Who's Hiking into the menu
 * (46-menu-and-trail-passes.md, sections 2.6 and 6.2): started by the pick,
 * it outlives Who's Hiking, so it's kept here and drawn by `WhiteFlash.tsx`
 * over everything, the spotlight included.
 */

export interface FlashRequest {
  /** The pick's moment (`performance.now()`). */
  t0: number;
  reduced: boolean;
  /** Is the next screen ready (its first map still decoded)? */
  ready(): boolean;
  /** Switch screens, under the white. */
  onSwitch(): void;
}

export interface Flash extends FlashRequest {
  id: number;
}

let current: Flash | null = null;
let skipped = 0;
let n = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export const whiteFlash = {
  get: (): Flash | null => current,
  /** Bumps when the intro is skipped: the white and the adjusting end at once. */
  skips: (): number => skipped,
  start(req: FlashRequest): void {
    current = { ...req, id: ++n };
    tell();
  },
  /** A click or key on the menu during its intro: the white is gone, the filter off. */
  skip(): void {
    if (!current) return;
    skipped += 1;
    tell();
  },
  end(id: number): void {
    if (current?.id !== id) return;
    current = null;
    tell();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
