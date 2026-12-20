/**
 * The one card preview (Nov 14 update, section 8): the full card, large,
 * beside whatever opened it, over every window. Hover previews follow the
 * pointer away; pinned ones (a long-press or a click) stay until a tap
 * anywhere or Esc. Put it inside the Stage, around the game.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePhoneStage, useStage, useStageSize } from '../stage/StageContext';
import { ItemCard } from '../items/ItemCard';
import { ScavCard } from '../scavenge/ScavCard';
import { BALANCE } from '../../config/balance';
import { CARD_H, CARD_W, HikerCard } from '../hikers/HikerCard';
import { TraitHover } from '../traits/TraitHover';
import { PreviewContext, type PreviewApi, type PreviewContent } from './preview';
import { whyLine, type EffectiveNumbers, type NumberWhy } from '../../engine';
import { placePopup } from '../layout/placePopup';
import { previewScale } from '../stage/popupScale';
import styles from './PreviewLayer.module.css';
import { fromScreenBox } from '../app/fromScreen';
import { useDevice } from '../app/device';
import { PhonePreview } from './PhonePreview';

/**
 * The preview's size on the stage: an item card 260 wide (364 tall), a
 * scavenge card 240 square with its caption, plus room for a two-line note
 * and the "tap anywhere" hint under it.
 */
const BELOW = 96;
const SIZE = {
  item: { w: 260, h: 364 + BELOW },
  scavenge: { w: 260, h: 240 + 96 + BELOW },
  // A trait's window: about this tall with a status line.
  trait: { w: 300, h: 190 },
  // A hiker card's back, lifted to the middle.
  hiker: { w: CARD_W * BALANCE.ui.cardLiftScale, h: CARD_H * BALANCE.ui.cardLiftScale },
} as const;
const GAP = 16;

/** The reasons for each number that changed, in the card's order. */
const changedWhy = (numbers: EffectiveNumbers | undefined): NumberWhy[] =>
  Object.values(numbers ?? {})
    .filter((n) => n.value !== n.base)
    .flatMap((n) => n.why);

interface Shown {
  content: PreviewContent;
  anchor: Element;
  rect: { left: number; top: number; right: number; bottom: number };
  pinned: boolean;
}

export function PreviewLayer({ children }: { children: ReactNode }) {
  const fit = useStage();
  const stage = useStageSize();
  const [shown, setShown] = useState<Shown | null>(null);
  // Its real size once it's drawn (Phase 10.6): placed from that, never cut off.
  const box = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<{ for: Shown; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!shown || !el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setMeasured((m) => (m && m.for === shown && m.w === w && m.h === h ? m : { for: shown, w, h }));
  }, [shown]);

  const api = useMemo<PreviewApi>(
    () => ({
      show(content, anchor, pinned) {
        const r = fromScreenBox(anchor.getBoundingClientRect());
        setShown({
          content,
          anchor,
          pinned,
          rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        });
      },
      hide(anchor) {
        setShown((s) => (s && s.anchor === anchor && !s.pinned ? null : s));
      },
    }),
    [],
  );

  // A pinned preview closes on Esc (before anything else hears it) or a tap anywhere.
  useEffect(() => {
    if (!shown?.pinned) return;
    const close = () => setShown(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    const later = window.setTimeout(() => window.addEventListener('pointerdown', close, true), 0);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.clearTimeout(later);
      window.removeEventListener('pointerdown', close, true);
    };
  }, [shown]);

  // The card it came from went away (bought, taken): so does the preview.
  useEffect(() => {
    if (!shown) return;
    const id = window.setInterval(() => {
      if (!shown.anchor.isConnected) setShown(null);
    }, 300);
    return () => window.clearInterval(id);
  }, [shown]);

  // On the phone stage, a preview taller (or wider) than the stage less [16] is scaled down to fit (70, section 3).
  const phone = usePhoneStage();
  // In Phone mode it fills half the phone's screen instead, at the phone's own size (71, section 9).
  const phoneMode = useDevice() === 'phone';
  let phoneCard: ReactNode = null;
  let phoneNotes: ReactNode = null;
  let card: ReactNode = null;
  let place: { left: number; top: number } | null = null;
  let scale = 1;
  if (shown) {
    const guess = SIZE[shown.content.kind];
    const real = measured?.for === shown ? measured : guess;
    scale = phone ? previewScale(real, stage) : 1;
    const size = { w: real.w * scale, h: real.h * scale };
    // The anchor in stage pixels.
    const a = {
      left: (shown.rect.left - fit.left) / fit.scale,
      right: (shown.rect.right - fit.left) / fit.scale,
      top: (shown.rect.top - fit.top) / fit.scale,
      bottom: (shown.rect.bottom - fit.top) / fit.scale,
    };
    // Beside it, on whichever side has room, level with its middle; then nudged
    // inside the game screen (Phase 10.6: never cut off).
    const p = placePopup(a, size, { w: stage.width, h: stage.height }, 'right', GAP);
    place = { left: p.left, top: p.top };
    const c = shown.content;
    // A hiker card lifts to the middle of the screen instead.
    if (c.kind === 'hiker') {
      place = { left: (stage.width - size.w) / 2, top: (stage.height - size.h) / 2 };
    }
    // Why its holder's numbers changed (59, section 16): "+1 from Meatball Soup".
    const why = c.kind === 'item' ? changedWhy(c.numbers) : [];
    const whyNote = why.length > 0 && (
      <span className={`${styles.note} ${styles.why}`}>
        {why.map((w, i) => (
          <span key={i} data-up={w.n > 0 || undefined}>
            {whyLine(w)}
          </span>
        ))}
      </span>
    );
    const qualityNote = c.kind === 'item' && (c.note || c.unrolled) && (
      <span className={styles.note}>
        {c.note ?? 'Quality not rolled yet: the ranges cover Qualities 1 to 5.'}
      </span>
    );
    if (phoneMode) {
      phoneCard =
        c.kind === 'item' ? (
          <ItemCard
            itemId={c.itemId}
            item={c.item}
            unrolled={c.unrolled}
            width={SIZE.item.w}
            {...(c.numbers ? { numbers: c.numbers } : {})}
          />
        ) : c.kind === 'scavenge' ? (
          <ScavCard card={{ ...c.card, flipped: true }} size={240} faceUp caption="full" />
        ) : c.kind === 'hiker' ? (
          <HikerCard hikerId={c.hikerId} side="back" />
        ) : (
          <TraitHover badge={c.badge} />
        );
      phoneNotes =
        whyNote || qualityNote ? (
          <>
            {whyNote}
            {qualityNote}
          </>
        ) : null;
    }
    card =
      c.kind === 'item' ? (
        <>
          <ItemCard
            itemId={c.itemId}
            item={c.item}
            unrolled={c.unrolled}
            width={real.w}
            {...(c.numbers ? { numbers: c.numbers } : {})}
          />
          {whyNote}
          {qualityNote}
        </>
      ) : c.kind === 'scavenge' ? (
        <ScavCard card={{ ...c.card, flipped: true }} size={240} faceUp caption="full" />
      ) : c.kind === 'hiker' ? (
        <HikerCard hikerId={c.hikerId} side="back" scale={BALANCE.ui.cardLiftScale} />
      ) : (
        <TraitHover badge={c.badge} />
      );
  }

  const label = !shown
    ? ''
    : shown.content.kind === 'trait'
      ? 'Trait'
      : shown.content.kind === 'hiker'
        ? 'Hiker card'
        : 'Card preview';

  return (
    <PreviewContext.Provider value={api}>
      {children}
      {shown && phoneMode && (
        <PhonePreview
          card={phoneCard}
          notes={phoneNotes}
          trait={shown.content.kind === 'trait'}
          pinned={shown.pinned}
          held={shown.rect}
          label={label}
          measureKey={shown}
        />
      )}
      {shown && place && !phoneMode && (
        <div
          className={styles.preview}
          data-pinned={shown.pinned || undefined}
          ref={box}
          style={{
            left: place.left,
            top: place.top,
            width: SIZE[shown.content.kind].w,
            // Hidden for the one frame before its real size is known.
            visibility: measured?.for === shown ? 'visible' : 'hidden',
            ...(scale < 1 ? { scale: `${scale}`, transformOrigin: '0 0' } : {}),
          }}
          role="dialog"
          aria-label={label}
        >
          {card}
          {shown.pinned && <span className={styles.hint}>Tap anywhere to close</span>}
        </div>
      )}
    </PreviewContext.Provider>
  );
}
