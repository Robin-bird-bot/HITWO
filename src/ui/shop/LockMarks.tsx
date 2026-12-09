/**
 * The unlocks' padlocks (58-hikers-unlocks-and-crafters.md, section 13): shut
 * on a locked item in the shop, open on the notice that one was unlocked.
 * Drawn in `currentColor`.
 */

/** A shut padlock: a locked item. */
export function LockMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth={2.4} />
      <rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor" />
    </svg>
  );
}

/** An open padlock: something was unlocked. */
export function UnlockMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8 10V7a4 4 0 0 1 7.6-1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor" />
    </svg>
  );
}
