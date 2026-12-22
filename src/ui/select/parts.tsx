/**
 * Pieces Hiker Select's two layouts share (the 1600 × 1000 stage and the
 * phone stage, 71-phone-select-and-audit.md, section 10): the key's glyph, a
 * Locked card's padlock, a category's glyph, a tag in a player color and a
 * spot's color tag with its picker.
 */
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { colorBar } from '../cosmetics/playerColorBar';
import { ColorSwatch } from '../cosmetics/playerColorLook';
import { FamilyMark } from '../hikers/HikerPortrait';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS, MORALE_GLYPHS } from '../trails/glyphPaths';
import type { CategoryGlyph } from './sorting';
import styles from './HikerSelect.module.css';

/** The key's glyph, for KEYS and key mode. */
export function KeyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="7" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M11 12h11M18 12v4M21 12v3" stroke="currentColor" strokeWidth="2.5" fill="none" />
    </svg>
  );
}

/** A padlock: its shackle opens when the hiker is unlocked. */
export function Padlock() {
  return (
    <svg viewBox="0 0 40 48" aria-hidden="true">
      <path
        data-shackle
        d="M11 22v-8a9 9 0 0 1 18 0v8"
        fill="none"
        stroke="#e9b44c"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <rect
        x="4"
        y="21"
        width="32"
        height="25"
        rx="5"
        fill="#e9b44c"
        stroke="#1d2220"
        strokeWidth="2.5"
      />
      <circle cx="20" cy="31" r="3.5" fill="#1d2220" />
      <rect x="18.5" y="32" width="3" height="7" rx="1.5" fill="#1d2220" />
    </svg>
  );
}

/** A category's glyph: its class, morale type, species mark, difficulty bars or a house. */
export function CategoryIcon({ glyph, size }: { glyph: CategoryGlyph; size: number }) {
  const path = (() => {
    switch (glyph.kind) {
      case 'class':
        return CLASS_GLYPHS[glyph.cls];
      case 'morale':
        return MORALE_GLYPHS[glyph.id];
      case 'bars':
        return BARS[glyph.n - 1] ?? BARS[0] ?? '';
      case 'house':
        return HOUSE;
      case 'unknown':
        return UNKNOWN;
      case 'family':
      case 'players':
        return undefined;
    }
  })();
  if (glyph.kind === 'family') {
    return <FamilyMark icon={glyph.family} className={styles.catMark} />;
  }
  if (glyph.kind === 'players') {
    // Pass and play's PLAYER rows (74, section 1.3): the player's color, both split for BOTH.
    const [a = '#6B6F78', b] = glyph.colors;
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" data-players-glyph="">
        {b ? (
          <>
            <path d="M12 3a9 9 0 0 0 0 18z" fill={a} />
            <path d="M12 3a9 9 0 0 1 0 18z" fill={b} />
          </>
        ) : (
          <circle cx="12" cy="12" r="9" fill={a} />
        )}
        <circle cx="12" cy="12" r="9" fill="none" stroke="#ffffff" strokeWidth="2" />
      </svg>
    );
  }
  return <Glyph path={path ?? ''} size={size} color="#ffffff" strokeWidth={2.2} />;
}

/** Difficulty's bars (1 to 4), a house for Family, and a mark for "Not set yet" (the prototype's). */
const BARS = [
  'M6 18h3v-3H6z',
  'M6 18h3v-3H6zM11 18h3v-6h-3z',
  'M6 18h3v-3H6zM11 18h3v-6h-3zM16 18h3v-9h-3z',
  'M4 18h3v-3H4zM9 18h3v-6H9zM14 18h3v-9h-3zM19 18h2V6h-2z',
];
const HOUSE = 'M4 11l8-7 8 7M6 9v11h12V9M10 20v-5h4v5';
const UNKNOWN = 'M12 8v5M12 16h.01';

/** A tag in a player color: the moving fill, gleam and ink of an animated one (19.5). */
export function ColorTag({
  colorId,
  className,
  children,
}: {
  colorId: PlayerColorId | undefined;
  className: string | undefined;
  children: ReactNode;
}) {
  const c = playerColor(colorId);
  const bar = colorBar(c.id);
  return (
    <span
      {...bar}
      className={`${className ?? ''} ${bar.className}`}
      style={{ ...bar.style, ...(c.look ? {} : { background: c.shade }) }}
    >
      {children}
    </span>
  );
}

/**
 * A spot's color tag and its picker (19.3): `HIKER {n} ▾`; a click (or
 * Enter) opens the owned colors under it, then `MORE IN THE SHOP ▸`. Arrows
 * move, Enter picks, Esc (or a click outside) closes.
 */
export function SpotColorTag({
  index,
  colorId,
  owned,
  onPick,
  onShop,
}: {
  index: number;
  colorId: PlayerColorId;
  owned: readonly PlayerColorId[];
  onPick(id: PlayerColorId): void;
  onShop?: (() => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = owned.length + (onShop ? 1 : 0);
  const focusAt = (i: number) => optionRefs.current[((i % count) + count) % count]?.focus();
  // Opening puts the focus on the spot's own color.
  useEffect(() => {
    if (!open) return;
    const at = Math.max(0, owned.indexOf(colorId));
    optionRefs.current[at]?.focus();
    // A click anywhere else closes it.
    const away = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const close = () => {
    setOpen(false);
    tabRef.current?.focus();
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const at = optionRefs.current.findIndex((b) => b === document.activeElement);
    const step = { ArrowRight: 1, ArrowDown: PICKER_COLS, ArrowLeft: -1, ArrowUp: -PICKER_COLS }[
      e.key
    ];
    if (step !== undefined) {
      e.preventDefault();
      focusAt((at < 0 ? 0 : at) + step);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  const bar = colorBar(colorId);
  const c = playerColor(colorId);
  return (
    <div
      ref={boxRef}
      className={styles.spotTabBox}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={open ? onKey : undefined}
    >
      <button
        ref={tabRef}
        type="button"
        {...bar}
        className={`${styles.spotTab} ${bar.className}`}
        style={{ ...bar.style, ...(c.look ? {} : { background: c.shade }) }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Hiker ${index + 1}'s color: ${c.name}`}
        data-spot-color={index + 1}
        onClick={() => setOpen((o) => !o)}
      >
        HIKER {index + 1}
        <span className={styles.spotTabArrow} aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div
          className={styles.colorPicker}
          role="listbox"
          aria-label={`Hiker ${index + 1}'s color`}
          data-color-picker={index + 1}
        >
          {owned.map((id, i) => (
            <button
              key={id}
              ref={(b) => {
                optionRefs.current[i] = b;
              }}
              type="button"
              role="option"
              aria-selected={id === colorId}
              aria-label={playerColor(id).name}
              title={playerColor(id).name}
              className={styles.colorOption}
              data-current={id === colorId || undefined}
              data-color-option={id}
              onClick={() => {
                onPick(id);
                close();
              }}
            >
              <ColorSwatch colorId={id} size={30} />
            </button>
          ))}
          {onShop && (
            <button
              ref={(b) => {
                optionRefs.current[owned.length] = b;
              }}
              type="button"
              className={styles.colorShop}
              data-color-shop=""
              onClick={onShop}
            >
              {MORE_IN_THE_SHOP}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The picker's swatches a row (Up and Down move a row). */
const PICKER_COLS = 5;
/** The picker's link to the shop (56-game-text.md, "Player colors"). */
const MORE_IN_THE_SHOP = 'MORE IN THE SHOP ▸';
