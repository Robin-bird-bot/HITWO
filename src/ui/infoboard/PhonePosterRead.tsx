/**
 * A held poster on the Infoboard in Phone mode (71-phone-select-and-audit.md,
 * sections 5 and 9): the full poster, decoded first (its pin's thumb until
 * then), as big as fits the preview's half of the screen (Settings →
 * Controls → Preview side), and its words in the other half. The rest of the
 * screen dims, the pin gets a gold ring, and a tap anywhere closes it, as
 * the tip does today.
 */
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { usePreviewSide } from '../app/device';
import { useDecodedSwap } from '../app/decodeFirst';
import { usePhoneScreen } from '../minigames/phone/screen';
import { fitPreview, hintRoom, phonePreviewBox } from '../preview/previewBox';
import preview from '../preview/PreviewLayer.module.css';
import styles from './InfoboardWindow.module.css';

const P = BALANCE.phone.preview;
/** A poster's shape (the files are 1200 × 1800, the thumbs 400 × 600). */
const SHAPE = { w: 2, h: 3 };

export function PhonePosterRead({
  full,
  thumb,
  name,
  held,
  words,
}: {
  full: string | undefined;
  thumb: string | undefined;
  name: string;
  /** The pin's box, in the app's frame, for its ring. */
  held: { left: number; top: number; right: number; bottom: number } | null;
  words: ReactNode;
}) {
  const screen = usePhoneScreen();
  const side = usePreviewSide();
  const box = phonePreviewBox(screen, side);
  const other = phonePreviewBox(screen, side === 'left' ? 'right' : 'left');
  const src = useDecodedSwap(full, thumb);
  const s = fitPreview(SHAPE, { width: box.width, height: box.height - hintRoom(true) });
  return createPortal(
    <div
      className={preview.phoneLayer}
      role="dialog"
      aria-label={name}
      style={
        {
          '--dim': `${P.dim}`,
          '--ring': `${P.ringPx}px`,
          '--hint': `${P.hintPx}px`,
        } as CSSProperties
      }
    >
      {held ? (
        <div
          className={preview.phoneRing}
          aria-hidden="true"
          style={{
            left: held.left,
            top: held.top,
            width: held.right - held.left,
            height: held.bottom - held.top,
          }}
        />
      ) : (
        <div className={preview.phoneDim} aria-hidden="true" />
      )}
      <div
        className={preview.phoneBox}
        style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      >
        {src ? (
          <img
            className={styles.phonePoster}
            src={src}
            alt=""
            draggable={false}
            style={{ width: SHAPE.w * s, height: SHAPE.h * s }}
          />
        ) : (
          <div className={styles.noArt} style={{ width: SHAPE.w * s, height: SHAPE.h * s }} />
        )}
        <span className={preview.phoneHint}>Tap anywhere to close</span>
      </div>
      <div
        className={preview.phoneBox}
        style={{ left: other.left, top: other.top, width: other.width, height: other.height }}
      >
        <div className={`${styles.tip} ${styles.phoneTip}`}>{words}</div>
      </div>
    </div>,
    document.body,
  );
}
