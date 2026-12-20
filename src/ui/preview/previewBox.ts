/**
 * Where a held card's preview goes in Phone mode (71-phone-select-and-audit.md,
 * section 9), as pure math for `PhonePreview` and its tests. CSS px at the
 * phone's own size.
 */
import { BALANCE } from '../../config/balance';
import type { PreviewSide } from '../app/device';
import type { PhoneScreen } from '../minigames/phone/screen';

const P = BALANCE.phone.preview;

export interface PreviewBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The left (or right) half of the safe area, from its top to its bottom, [10] px in from each edge. */
export function phonePreviewBox(
  screen: PhoneScreen,
  side: PreviewSide,
  inset: number = P.insetPx,
): PreviewBox {
  const { safe } = screen;
  const half = Math.max(0, screen.width - safe.left - safe.right) / 2;
  const left = safe.left + (side === 'right' ? half : 0);
  return {
    left: left + inset,
    top: safe.top + inset,
    width: Math.max(0, half - 2 * inset),
    height: Math.max(0, screen.height - safe.top - safe.bottom - 2 * inset),
  };
}

/** The scale that fits `size` inside `room`, at most `max`. */
export const fitPreview = (
  size: { w: number; h: number },
  room: { width: number; height: number },
  max = Number.POSITIVE_INFINITY,
): number =>
  size.w > 0 && size.h > 0
    ? Math.max(0, Math.min(room.width / size.w, room.height / size.h, max))
    : 1;

/** The room under the card for `Tap anywhere to close` (its line and the gap above it). */
export const hintRoom = (pinned: boolean): number => (pinned ? P.hintPx * 1.4 + 8 : 0);

export interface PhonePlace {
  /** The card's scale. */
  scale: number;
  /** Where its notes go, when it has any. */
  notes: 'under' | 'beside';
  /** The notes' width when they're beside it. */
  notesWidth: number;
}

/** Text this tall at width `at` is about this tall at width `w` (its lines wrap more, or less). */
const tallAt = (notes: { h: number; at: number }, w: number): number =>
  w > 0 ? (notes.h * notes.at) / w : notes.h;

/**
 * The card's scale and its notes' place: as big as fits the box (a trait
 * window at most [1.8]×), the notes under it if they fit, else beside it in
 * the same half when there’s [96] px, else under it with the card smaller.
 * `notes` is their height `h` measured at width `at` (none: no notes).
 */
export function placePhonePreview(
  card: { w: number; h: number },
  box: PreviewBox,
  {
    notes,
    pinned = true,
    trait = false,
  }: { notes?: { h: number; at: number } | null; pinned?: boolean; trait?: boolean },
): PhonePlace {
  const gap = 8;
  const room = { width: box.width, height: box.height - hintRoom(pinned) };
  const max = trait ? P.traitMax : Number.POSITIVE_INFINITY;
  const scale = fitPreview(card, room, max);
  if (!notes || notes.h <= 0) return { scale, notes: 'under', notesWidth: 0 };
  const under = tallAt(notes, card.w * scale);
  if (card.h * scale + gap + under <= room.height) return { scale, notes: 'under', notesWidth: 0 };
  const beside = box.width - card.w * scale - gap;
  if (beside >= P.notesBesideMinPx) return { scale, notes: 'beside', notesWidth: beside };
  // Under it, the card smaller: a few rounds, as the notes grow taller as the card narrows.
  let s = scale;
  for (let i = 0; i < 4; i++) {
    const tall = tallAt(notes, card.w * s);
    s = fitPreview(card, { width: room.width, height: Math.max(0, room.height - gap - tall) }, max);
  }
  return { scale: s, notes: 'under', notesWidth: 0 };
}
