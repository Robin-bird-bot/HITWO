/**
 * Big pictures decoded before they're shown (71-phone-select-and-audit.md,
 * section 2). A lifted card, a poster opened to read and the reveal's first
 * dealt card each wait for their picture to be decoded before their animation
 * starts, so the decode doesn't land on an animation frame. If it takes longer
 * than [150] ms, the animation starts with what's ready (the list art, the
 * thumb) and the big file swaps in once it's decoded.
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';

const decodes = new Map<string, Promise<boolean>>();
const done = new Set<string>();

/** Whether this file has been decoded here already. */
export const isDecoded = (src: string): boolean => done.has(src);

/**
 * Decodes the file once (later calls share it). Resolves true when it's
 * decoded, false if it couldn't be (it's shown as it comes, then).
 */
export function decode(src: string): Promise<boolean> {
  const was = decodes.get(src);
  if (was) return was;
  let p: Promise<boolean>;
  if (typeof Image === 'undefined') {
    p = Promise.resolve(true);
  } else {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    p =
      typeof img.decode === 'function'
        ? img.decode().then(
            () => true,
            () => false,
          )
        : Promise.resolve(true);
  }
  p = p.then((ok) => {
    done.add(src);
    return ok;
  });
  decodes.set(src, p);
  return p;
}

/**
 * Waits for the file's decode, at most `ms`: true when it's decoded in time,
 * false when the wait ran out (the decode goes on).
 */
export function decodeFirst(
  src: string,
  ms: number = BALANCE.ui.phoneMemory.decodeWaitMs,
): Promise<boolean> {
  if (done.has(src)) return Promise.resolve(true);
  return Promise.race([
    decode(src).then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), ms)),
  ]);
}

/** True once the file is decoded (at once if it already was); false with none. */
export function useDecoded(src: string | undefined): boolean {
  const [got, setGot] = useState<string | null>(null);
  useEffect(() => {
    if (!src || done.has(src)) return;
    let live = true;
    void decode(src).then(() => {
      if (live) setGot(src);
    });
    return () => {
      live = false;
    };
  }, [src]);
  return !!src && (got === src || done.has(src));
}

/** The big file once it's decoded, the small one until then. */
export function useDecodedSwap(
  full: string | undefined,
  small: string | undefined,
): string | undefined {
  return useDecoded(full) ? full : (small ?? full);
}

/** For the tests: forget every decode. */
export function resetDecodes(): void {
  decodes.clear();
  done.clear();
}
