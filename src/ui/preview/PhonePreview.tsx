/**
 * The held-card preview in Phone mode (71-phone-select-and-audit.md, section
 * 9; mock-up docs/mockups/dec19/preview-held-card.png). In a layer at the
 * phone's own size (a portal, like `PhoneSheet`), so it's the same size on
 * every stage: the card as big as fits the left (or right, Settings →
 * Controls → Preview side) half of the safe area, its notes under it or
 * beside it, `Tap anywhere to close` under it at 12 px. The rest of the
 * screen dims, and the held card gets a gold ring. Closing is
 * `PreviewLayer`'s, as on a computer.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { usePreviewSide } from '../app/device';
import { usePhoneScreen } from '../minigames/phone/screen';
import { phonePreviewBox, placePhonePreview } from './previewBox';
import styles from './PreviewLayer.module.css';

const P = BALANCE.phone.preview;

export interface PhonePreviewProps {
  /** The card at its own size (an item card 260 wide, a hiker card at scale 1). */
  card: ReactNode;
  /** Its notes ("+1 from Meatball Soup", the Quality line), if any. */
  notes: ReactNode | null;
  /** A trait's window: scaled up at most [1.8]×. */
  trait: boolean;
  pinned: boolean;
  /** The held card's box, in the app's frame, for its ring (none: the whole screen dims). */
  held: { left: number; top: number; right: number; bottom: number } | null;
  label: string;
  /** Something new to measure (the preview changed). */
  measureKey: unknown;
}

interface Measured {
  key: unknown;
  w: number;
  h: number;
  notesH: number;
}

export function PhonePreview({
  card,
  notes,
  trait,
  pinned,
  held,
  label,
  measureKey,
}: PhonePreviewProps) {
  const screen = usePhoneScreen();
  const side = usePreviewSide();
  const box = phonePreviewBox(screen, side);
  const cardRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Measured | null>(null);
  // Its own size (offsetWidth leaves the scale out), and its notes' height at its own width.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const next = {
      key: measureKey,
      w: el.offsetWidth,
      h: el.offsetHeight,
      notesH: notesRef.current?.offsetHeight ?? 0,
    };
    setSize((s) =>
      s && s.key === next.key && s.w === next.w && s.h === next.h && s.notesH === next.notesH
        ? s
        : next,
    );
  }, [measureKey]);

  const ready = !!size && size.key === measureKey;
  const place =
    size && ready
      ? placePhonePreview(size, box, {
          notes: notes ? { h: size.notesH, at: box.width } : null,
          pinned,
          trait,
        })
      : null;
  const scale = place?.scale ?? 1;
  const w = (size?.w ?? 0) * scale;
  const h = (size?.h ?? 0) * scale;
  const beside = !!notes && place?.notes === 'beside';

  const notesBlock = notes && (
    <div
      ref={notesRef}
      className={styles.phoneNotes}
      // Measured at the box's width; then as wide as the card, or the room beside it.
      style={{ width: !ready ? box.width : beside ? place!.notesWidth : w }}
    >
      {notes}
    </div>
  );

  return createPortal(
    <div
      className={styles.phoneLayer}
      role="dialog"
      aria-label={label}
      data-pinned={pinned || undefined}
      style={
        {
          visibility: ready ? 'visible' : 'hidden',
          '--dim': `${P.dim}`,
          '--ring': `${P.ringPx}px`,
          '--hint': `${P.hintPx}px`,
        } as CSSProperties
      }
    >
      {held ? (
        <div
          className={styles.phoneRing}
          aria-hidden="true"
          style={{
            left: held.left,
            top: held.top,
            width: held.right - held.left,
            height: held.bottom - held.top,
          }}
        />
      ) : (
        <div className={styles.phoneDim} aria-hidden="true" />
      )}
      <div
        className={styles.phoneBox}
        data-side={side}
        style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      >
        <div className={styles.phoneRow} data-beside={beside || undefined}>
          <div className={styles.phoneCard} style={ready ? { width: w, height: h } : undefined}>
            <div
              ref={cardRef}
              className={styles.phoneScaled}
              style={ready ? { transform: `scale(${scale})` } : undefined}
            >
              {card}
            </div>
          </div>
          {beside && notesBlock}
        </div>
        {!beside && notesBlock}
        {pinned && <span className={styles.phoneHint}>Tap anywhere to close</span>}
      </div>
    </div>,
    document.body,
  );
}
