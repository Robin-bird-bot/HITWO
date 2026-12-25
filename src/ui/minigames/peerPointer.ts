/** Another player's pointer on a game's scene, as it comes (88-minigames-online.md, section 6). */
export interface PointerAt {
  x: number;
  y: number;
  /** A finger: it shows only while it's down. */
  touch: boolean;
  seq: number;
}

export function parsePointer(v: unknown): PointerAt | { off: true } | null {
  if (typeof v !== 'object' || v === null) return null;
  const { x, y, touch, seq, off } = v as Record<string, unknown>;
  if (off === true) return { off: true };
  if (![x, y, seq].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  return { x: x as number, y: y as number, touch: touch === true, seq: seq as number };
}
