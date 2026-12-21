/**
 * A hiker's picture (Phase 10b): the portrait window with its forest
 * backdrop and pixel pattern, then Wyatt's portrait drawn at the window's
 * full size from the top-left, never cropped or moved one by one.
 *
 * - `window` shows the whole window, standing on the box's bottom edge (the
 *   hiker card's front).
 * - `strip` fills a wider box with the window at full width, shifted so the
 *   face (`faceY`) sits in the middle (the card back, the selection spots).
 * - `face` zooms in on the face for small round views (tokens, party cards).
 *
 * The box takes its size, shape and ring from `className` and `style`.
 *
 * **Hats** (55-medium-fixes-caps-and-the-shop.md, section 17.2): with `hats`,
 * the hiker wears the pass's hats (or the ones given) over the picture. The
 * box then clips only the picture, through an inner layer with the box's
 * corners, so a hat sticks out over the frame's ring.
 *
 * **Golden and Prismatic** (56-custom-black-diamond-and-shop.md, section
 * 21.2): when the pass shows a hiker's Golden or Prismatic card
 * (`useHikerLooks()`), the portrait takes the card's look wherever it's
 * drawn. Golden: the portrait in the card's gold tones, a pale gold window, a
 * gold edge and a gleam sweeping across. Prismatic: the portrait in grays
 * under a drifting rainbow (`color` blend, masked to the portrait), a gleam,
 * a soft rainbow sheen and a white and lilac edge. A small view (under [40]
 * px: `small`, or a container query) keeps the tones and edge but no gleam or
 * sheen; so does reduced motion. `foil` overrides the pass's (null: plain).
 *
 * **Nightmare** (58-hikers-unlocks-and-crafters.md, section 15): the portrait
 * in grays under a red-to-crimson wash (`color` blend, masked to it), a dark
 * red window, a red edge and a soft red glow from below that breathes. It
 * never burns: the fire is only on the card.
 */
import type { CSSProperties } from 'react';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { Foil } from '../../store/passes';
import { canWearHats, type HatsWorn } from '../../content/hats';
import { HatLayer } from '../hats/HatLayer';
import { useHikerLooks } from './hikerLooks';
import styles from './HikerPortrait.module.css';
import {
  cropWindow,
  familyIconSrc,
  portraitArt,
  WINDOW_ASPECT,
  type ArtSize,
  type FamilyIcon,
} from './portraitArt';

/** How far the `face` view zooms in: the window is this many times the box's width. */
const FACE_ZOOM = 1.6;

const WINDOW_BG = { backgroundImage: `url(${ASSETS.cards.forest})` };
const PATTERN_BG = { backgroundImage: `url(${ASSETS.cards.pattern})` };

const P = BALANCE.cardArt.portrait;
/** The gleam's and the rainbow's timings, and the sheen's strength. */
const FOIL_VARS = {
  '--gold-gleam': `${P.goldGleamSec}s`,
  '--prism-tint': `${P.prismTintSec}s`,
  '--prism-gleam': `${P.prismGleamSec}s`,
  '--prism-sheen': String(P.prismSheen),
  '--nm-breathe': `${BALANCE.cardArt.nightmare.breatheSec}s`,
} as CSSProperties;

/** A layer masked to the portrait's own shape, as the image is drawn (the window's full size). */
const maskOf = (src: string): CSSProperties => {
  const url = `url("${src}")`;
  return { maskImage: url, WebkitMaskImage: url };
};

export function HikerPortrait({
  hikerId,
  view = 'face',
  aspect,
  className,
  style,
  hats,
  small,
  foil,
  art: size,
  backdrop,
}: {
  /** A hiker in the run, or a roster id on the selection screen. */
  hikerId: string;
  view?: 'window' | 'strip' | 'face';
  /** The box's width over its height (1 for a circle; the window's own shape for `window`). */
  aspect?: number;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  /** Wear hats: the pass's (`true`), or these (the shop's try-on). */
  hats?: boolean | HatsWorn | undefined;
  /** A small view (under [40] px, like a map token): no gleam or sheen. Else from `style`'s width. */
  small?: boolean | undefined;
  /** Golden, Prismatic or Nightmare; left out: the card the pass shows; null: plain. */
  foil?: Foil | null | undefined;
  /**
   * Which file: `list`, the 400 px copy, for portraits drawn small (the party
   * strip, tokens, chips: 71-phone-select-and-audit.md, section 7); left
   * out, `list` for a small view and the full PNG otherwise.
   */
  art?: ArtSize | undefined;
  /** The card's forest and pixel pattern behind the hiker; false: the box's own color (the Daily Challenge). */
  backdrop?: boolean | undefined;
}) {
  const looks = useHikerLooks();
  const shown = foil === undefined ? (looks?.card(hikerId)?.foil ?? null) : foil;
  const tiny = small ?? (typeof style?.width === 'number' && style.width < P.minPx);
  const foiled = shown
    ? {
        'data-foil': shown,
        ...(tiny ? { 'data-small': '' } : {}),
        style: { ...FOIL_VARS, ...style },
      }
    : { style };
  const art = portraitArt(hikerId, size ?? (tiny ? 'list' : 'full'));
  const cls = className ? `${styles.box} ${className}` : styles.box;
  const worn =
    art.kind === 'portrait' && hats && canWearHats(hikerId)
      ? hats === true
        ? (looks?.hats(hikerId) ?? null)
        : hats
      : null;
  if (art.kind === 'image') {
    return (
      <span className={cls} {...foiled} aria-hidden="true">
        <img className={styles.fill} src={art.src} alt="" draggable={false} />
        {shown && <FoilOver foil={shown} tiny={tiny} />}
      </span>
    );
  }
  const shape = aspect ?? (view === 'window' ? WINDOW_ASPECT : 1);
  const crop =
    view === 'window'
      ? { left: 0, top: (1 - shape / WINDOW_ASPECT) * 100, width: 100 }
      : cropWindow(
          shape,
          view === 'face' ? FACE_ZOOM : 1,
          art.kind === 'portrait' ? art.faceY : 0.5,
        );
  const place = { left: `${crop.left}%`, top: `${crop.top}%`, width: `${crop.width}%` };
  const picture = (
    <>
      <span
        className={styles.window}
        style={backdrop === false ? place : { ...WINDOW_BG, ...place }}
      >
        {backdrop !== false && <span className={styles.pattern} style={PATTERN_BG} />}
        {shown && <span className={styles.tone} aria-hidden="true" />}
        {art.kind === 'portrait' && (
          <img className={styles.portrait} src={art.src} alt="" draggable={false} />
        )}
        {shown === 'prism' && art.kind === 'portrait' && (
          <>
            <span className={styles.tint} style={maskOf(art.src)} data-tint="" />
            {!tiny && <span className={styles.shine} style={maskOf(art.src)} data-gleam="" />}
          </>
        )}
        {shown === 'nightmare' && art.kind === 'portrait' && (
          <span className={styles.nmTint} style={maskOf(art.src)} data-tint="" />
        )}
      </span>
      {art.kind === 'icon' && <FamilyMark icon={art.icon} className={styles.standIn} />}
      {shown && <FoilOver foil={shown} tiny={tiny} />}
    </>
  );
  if (worn && (worn.head || worn.face)) {
    return (
      <span className={cls} {...foiled} data-view={view} data-hats="" aria-hidden="true">
        <span className={styles.clip}>{picture}</span>
        <HatLayer hikerId={hikerId} worn={worn} style={place} />
      </span>
    );
  }
  return (
    <span className={cls} {...foiled} data-view={view} aria-hidden="true">
      {picture}
    </span>
  );
}

/**
 * Over the whole picture: Golden's gleam sweeping across, Prismatic's soft
 * rainbow sheen, Nightmare's red glow from below (none on a small view), and
 * the foil's edge.
 */
function FoilOver({ foil, tiny }: { foil: Foil; tiny: boolean }) {
  return (
    <>
      {!tiny &&
        (foil === 'nightmare' ? (
          <span className={styles.nmGlow} data-glow="" />
        ) : (
          <span
            className={foil === 'gold' ? styles.goldGleam : styles.sheen}
            {...(foil === 'gold' ? { 'data-gleam': '' } : { 'data-sheen': '' })}
          />
        ))}
      <span className={styles.edge} />
    </>
  );
}

/**
 * A family icon (or the variant star), drawn through a mask in `#1A1A1A`.
 * Size it with `className` or `style`.
 */
export function FamilyMark({
  icon,
  className,
  style,
}: {
  icon: FamilyIcon;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const url = `url(${familyIconSrc(icon)})`;
  return (
    <span
      className={className ? `${styles.mark} ${className}` : styles.mark}
      style={{ maskImage: url, WebkitMaskImage: url, ...style }}
      aria-hidden="true"
    />
  );
}
