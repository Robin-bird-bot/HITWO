/**
 * The hiker card: one component for the selection screen, its spots, the
 * lifted card, the Paths window and anywhere else a whole hiker shows. Laid
 * out at 300 × 420 and scaled as a whole.
 *
 * Phase 12f (43-phase-12f.md, section 1; docs/mockups/phase-12f/prototype/):
 * the **Trail Post** stamp.
 *
 * - **The front:** cream paper with a perforated edge, and on it the engraved
 *   panel in the stamp's color: the picked path's class color, darkened, or,
 *   with no tree picked, a slow drift through all three (stampLook.ts). The
 *   header, the art window (Wyatt's watercolor taken into the stamp's color,
 *   with the portrait), the family mark, the postmark, the name banner, the
 *   title, three path tabs (each with its Tier I badge in its shape), the
 *   holographic morale pill (hover or long-press for its rule) and the footer.
 * - **The back:** gummed paper with the same edge: "DUKE · SHEET", the facts,
 *   one row per path (its class badge, then its 3 steps as pastel mini
 *   stamps; 44-phase-12g.md, section 2), and a reading panel on a pastel of
 *   the color of the trait being read, each level its own section with
 *   what's new in yellow.
 * - **The tabs** (44, section 3): on the list and spot cards, hovering one
 *   shows its Tier I step in a tooltip, and a click picks that path.
 * - **The shine** (section 2): none at rest, a soft gleam round the pointer
 *   while it's hovered (the card leans toward it), and a sweep on pick-up and
 *   drop (the selection screen's ghost and spots). None under reduced motion.
 *
 * **Golden and prismatic** (55-medium-fixes-caps-and-the-shop.md, section 15;
 * docs/mockups/dec7c/cards.png): `foil` (or, left out, the version the pass
 * shows; hikerLooks.ts) sets `data-foil` on the paper, and the CSS module
 * recolors the stamp from it: the paper, the engraved panel, the window, the
 * name band and the words. The ribbon, the medallion (the best tier reached),
 * the sheen and the glare are elements of their own; the postmark gives the
 * month it was bought. No glare or sheen movement under reduced motion.
 *
 * **Nightmare** (58-hikers-unlocks-and-crafters.md, section 15; the mock-up's
 * `.nm` in zzUnlocks.tsx): near-black and red paper that breathes, a pixel
 * fire in the window in place of the watercolor and a fainter one on the
 * paper (fire.ts: only while the card is on screen, one card at a time, still
 * under reduced motion), embers rising, and the portrait in greys under a red
 * wash.
 *
 * **Hats** (55, section 17): the hats the hiker has on (`hat`, or the pass's)
 * sit over the portrait, outside the window and the paper, so they're never
 * clipped. Never on a locked hiker.
 *
 * A click (or Space) turns it over in place, unless `onPress` takes the click
 * (the selection screen lifts the card instead, and the lifted card turns with
 * `turn`). Only the face toward the player takes clicks. Locked hikers are a
 * flat grey stamp with their silhouette, and no tabs, pill or postmark.
 *
 * Its watercolor and portrait, if not in yet when it shows, fade in once they
 * are (fade.ts, ART_FADE: one opacity transition each, no timers, never held
 * by the out-of-view pause; 63-phone-patch.md, section 8).
 */
import { sfx } from '../../audio/engine';
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { CLASS_NAMES } from '../../content/classes';
import { baseOf } from '../../content/roster';
import type { HatsWorn } from '../../content/hats';
import type { Foil } from '../../store/passes';
import { mergeHandlers } from '../app/mergeHandlers';
import { HatLayer } from '../hats/HatLayer';
import { deviceLine, useIsPhone } from '../app/device';
import { stillHolding } from '../touch/touch';
import { useTapAway } from '../touch/useLongPress';
import { useReducedMotion } from '../app/useReducedMotion';
import { placePopup } from '../layout/placePopup';
import { useAwayPause } from './awayCards';
import { useStage, useStageSize, useTopLayer } from '../stage/StageContext';
import { traitIconUrl } from '../traits/traitIcons';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS } from '../trails/glyphPaths';
import { SHAPE, stepLook } from '../trails/stepLook';
import { marked } from '../trails/trailsView';
import {
  cardFor,
  sizedArt,
  silhouetteFor,
  pathTipFor,
  stepReadout,
  type CardPath,
  type CardTree,
  type HikerCardData,
  type StepReadout,
} from './cardData';
import styles from './HikerCard.module.css';
import { useCardFire } from './fire';
import { useFit } from './fitText';
import { foilFooter, FOIL_HEADER, FOIL_RIBBON, postmarkLines, tierNumeral } from './foilWords';
import { useHikerLooks, type CardLook } from './hikerLooks';
import { FamilyMark } from './HikerPortrait';
import { usePaths } from './pathsContext';
import { ART_FADE, bgFadeRef, imgFadeRef } from '../loading/fade';
import { portraitArt, type ArtSize } from './portraitArt';
import { stampOf } from './stampLook';
import { fromScreen, fromScreenBox } from '../app/fromScreen';

/** The card's own size; `scale` sizes it everywhere else. */
export const CARD_W = 300;
export const CARD_H = 420;

const TILT = BALANCE.ui.hikerCard;
const TP = BALANCE.ui.trailPost;
/** The golden and prismatic cards' glare and sheen (55, section 15). */
const FOIL_VARS = {
  '--glare-s': `${BALANCE.cardArt.glareSec}s`,
  '--sheen-s': `${BALANCE.cardArt.sheenSec}s`,
} as CSSProperties;

const PRISM = BALANCE.cardArt.prism;
/** The cooler Prismatic card's timings (56-custom-black-diamond-and-shop.md, section 21.1). */
const PRISM_VARS = {
  ...FOIL_VARS,
  '--prism-paper': `${PRISM.paperSec}s`,
  '--prism-panel': `${PRISM.panelSec}s`,
  '--prism-window': `${PRISM.windowSec}s`,
  '--prism-band': `${PRISM.bandSec}s`,
  '--prism-glare': `${PRISM.glareSec}s`,
  '--prism-spark': `${PRISM.sparkleSec}s`,
  '--prism-medal': `${PRISM.medalSec}s`,
  '--prism-tint': `${PRISM.tintSec}s`,
  '--prism-gleam': `${PRISM.gleamSec}s`,
} as CSSProperties;

const NIGHTMARE = BALANCE.cardArt.nightmare;
/** The Nightmare card's timings (58, section 15). */
const NIGHTMARE_VARS = {
  ...FOIL_VARS,
  '--nm-breathe': `${NIGHTMARE.breatheSec}s`,
  '--nm-ember': `${NIGHTMARE.emberSec}s`,
} as CSSProperties;

/**
 * Where the Nightmare card's embers start (px on the 300 × 420 card), along
 * its bottom: the mock-up's seven spots, raised to sit on the card (Claude's),
 * cycled for more.
 */
const EMBER_SPOTS: readonly (readonly [number, number])[] = [
  [40, 400],
  [90, 412],
  [150, 405],
  [210, 414],
  [260, 398],
  [120, 380],
  [240, 362],
];

/**
 * Where the Prismatic card's sparkles twinkle (px on the 300 × 420 card), in
 * turn: the mock-up's five spots (Claude's), cycled for more. The Nightmare
 * card's are ember red.
 */
const SPARK_SPOTS: readonly (readonly [number, number])[] = [
  [34, 60],
  [250, 120],
  [60, 330],
  [230, 395],
  [150, 30],
];

/** The portrait as a mask, for the layers laid over it. */
const maskOf = (src: string): CSSProperties => {
  const url = `url("${src}")`;
  return { maskImage: url, WebkitMaskImage: url };
};

/** The PATHS button's glyph: a trail winding up. */
const PATHS_GLYPH = 'M4 18c4-1 4-11 8-12s4 9 8 8M4 18h.01M12 6h.01M20 14h.01';

export function HikerCard({
  hikerId,
  scale = 1,
  side,
  flipped: flippedProp,
  defaultFlipped = false,
  onFlip,
  onEnter,
  className,
  rootProps,
  children,
  start,
  pick,
  noFlip = false,
  onPress,
  turn,
  outline,
  tips = false,
  silhouette = false,
  foil,
  hat,
  art = 'full',
  lite = false,
}: {
  /** A roster id. */
  hikerId: string;
  scale?: number;
  /** Draw only this side, with nothing to click (the dragged ghost, galleries). */
  side?: 'front' | 'back';
  /** Turned over, when the parent keeps track; otherwise the card does. */
  flipped?: boolean;
  /** Starts turned over (when the card keeps track). */
  defaultFlipped?: boolean;
  onFlip?(flipped: boolean): void;
  /** Enter on the card (the selection screen adds it to the party); otherwise Enter flips it. */
  onEnter?(): void;
  className?: string | undefined;
  /** More props for the card (a drag source's handlers, data attributes). */
  rootProps?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
  /** Drawn over the card, unscaled (tags like IN PARTY). */
  children?: ReactNode;
  /** One card per path: this card is this path (the stamp takes its color). */
  start?: string | undefined;
  /**
   * The path tabs pick the starting tree (the picked one again unpicks): in
   * the list, the spots and the lifted card (44-phase-12g.md, section 3).
   */
  pick?:
    | {
        start: string | undefined;
        onPick(tree: string): void;
        /** A party spot: the tabs glow until one is picked. */
        urge?: boolean;
      }
    | undefined;
  /** It never turns over (a party spot). */
  noFlip?: boolean;
  /** Takes the click instead of turning the card over (the selection screen lifts it). */
  onPress?(e?: MouseEvent<HTMLDivElement>): void;
  /** The lifted card: turned this many degrees (a half turn shows the back), either way. */
  turn?: number | undefined;
  /** Grouped by class: this path's tab is outlined; the stamp still drifts. */
  outline?: string | undefined;
  /** Hovering a path tab shows its Tier I step (the list and the spots, not the lifted card). */
  tips?: boolean;
  /** Drawn as a silhouette: a Locked hiker in Hiker Select (49, section 3.2). */
  silhouette?: boolean;
  /**
   * The golden or prismatic card (55, section 15), or null for Standard.
   * Left out, the card shows the version the picked pass shows for this hiker.
   */
  foil?: Foil | null;
  /**
   * The hats on (55, section 17), or null for none (the pack reveal). Left
   * out, the hiker wears what they have on with the picked pass.
   */
  hat?: HatsWorn | null;
  /**
   * The art's size (66-hiker-select-light.md, section 4): `list` for a card
   * drawn at Hiker Select's list size or smaller (the small copies), `full`
   * for the lifted card, the reveal and anything bigger.
   */
  art?: ArtSize;
  /**
   * A list card with Lighter effects on (66, section 5): it holds still, has no
   * 3D (it never turns in the list) and no drop-shadow filters.
   */
  lite?: boolean;
}) {
  const [own, setOwn] = useState(defaultFlipped);
  const turned = turn !== undefined ? Math.abs(Math.round(turn / 180)) % 2 === 1 : undefined;
  const flipped = side ? side === 'back' : (turned ?? (!noFlip && (flippedProp ?? own)));
  const data = sizedArt(silhouette ? silhouetteFor(hikerId) : cardFor(hikerId), art);
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const paths = usePaths();
  const looks = useHikerLooks();
  const away = useAwayPause();
  if (!data) return null;
  const look: CardLook | null =
    data.locked || foil === null
      ? null
      : foil === undefined
        ? (looks?.card(hikerId) ?? null)
        : (looks?.foil(hikerId, foil) ?? { foil, tier: 1 });
  const worn = data.locked ? null : hat === undefined ? (looks?.hats(hikerId) ?? null) : hat;

  const box = { width: CARD_W * scale, height: CARD_H * scale };
  // The stamp is the card's own path (one card per path), else the hiker's
  // pick; the lit tab is the hiker's pick, else the card's path.
  const stampId = start ?? pick?.start;
  const onId = pick?.start ?? start;
  const canPaths = !!paths && !!data.trees && !data.locked;
  const openPaths = canPaths ? () => paths?.open(hikerId) : undefined;
  const front = (
    <Front
      data={data}
      look={look}
      worn={worn}
      still={reduced || lite}
      art={art}
      stamp={stampId}
      picked={onId}
      outline={outline}
      tips={tips && !side}
      urge={!!pick?.urge}
      {...(pick && !side ? { onPick: pick.onPick } : {})}
      {...(openPaths && !side ? { onPaths: openPaths } : {})}
    />
  );
  const back = <Back data={data} />;
  const turning = turn !== undefined;
  const sides = (
    <div className={styles.scaler} style={{ transform: `scale(${scale})` }}>
      {side || (noFlip && !turning) || (lite && !turning && !flipped) ? (
        <div className={styles.static}>{side === 'back' ? back : front}</div>
      ) : (
        <div
          className={styles.flipper}
          data-flipped={flipped || undefined}
          style={
            {
              '--flip-ms': `${turning ? BALANCE.ui.cardLift.turnMs : BALANCE.ui.cardFlipMs}ms`,
              ...(turning ? { transform: `rotateY(${turn}deg)` } : {}),
            } as CSSProperties
          }
        >
          <div className={styles.front} aria-hidden={flipped || undefined}>
            {front}
          </div>
          <div className={styles.back} aria-hidden={!flipped || undefined}>
            {back}
          </div>
        </div>
      )}
    </div>
  );

  if (side || (data.locked && !onPress && !turning)) {
    return (
      <div
        ref={away}
        className={className ? `${styles.card} ${className}` : styles.card}
        style={box}
        data-lite={lite || undefined}
        {...(data.locked ? { 'aria-label': 'Locked hiker', 'data-locked': true } : {})}
      >
        <div className={styles.tilt} data-still>
          {sides}
        </div>
        {children}
      </div>
    );
  }

  // The lean and the shine follow the pointer through CSS variables: no re-render.
  const tiltOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-tilt]');
  const tiltTo = (e: PointerEvent<HTMLDivElement>) => {
    const el = tiltOf(e.currentTarget);
    if (!el || reduced || e.pointerType === 'touch') return;
    const r = fromScreenBox(e.currentTarget.getBoundingClientRect());
    const p = fromScreen(e.clientX, e.clientY);
    const x = (p.x - r.left) / r.width;
    const y = (p.y - r.top) / r.height;
    el.style.setProperty('--px', `${x * 100}%`);
    el.style.setProperty('--py', `${y * 100}%`);
    el.style.setProperty('--gx', `${x * 110 - 5}%`);
    el.style.setProperty('--go', String(TP.shine.hover));
    el.style.setProperty('--rx', `${(0.5 - y) * 2 * TILT.tiltSideways}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 2 * TILT.tiltUpDown}deg`);
  };
  const untilt = (e: PointerEvent<HTMLDivElement>) => {
    const el = tiltOf(e.currentTarget);
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--go', '0');
  };

  const flip = () => {
    if (noFlip) return;
    const next = !flipped;
    if (flippedProp === undefined) setOwn(next);
    sfx('select.flip');
    onFlip?.(next);
  };
  const handlers = mergeHandlers<HTMLAttributes<HTMLDivElement>>(
    {
      onClick: (e: MouseEvent<HTMLDivElement>) => (onPress ? onPress(e) : flip()),
      onPointerMove: tiltTo,
      onPointerLeave: untilt,
      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === ' ' || (e.key === 'Enter' && !onEnter)) {
          e.preventDefault();
          if (onPress) onPress();
          else flip();
        } else if (e.key === 'Enter' && onEnter) {
          e.preventDefault();
          onEnter();
        } else if ((e.key === 'p' || e.key === 'P') && openPaths) {
          e.preventDefault();
          openPaths();
        }
      },
    },
    rootProps ?? {},
  );
  const label = turning
    ? `${data.label} ${flipped ? 'Showing the back.' : 'Showing the front.'}`
    : onPress
      ? `${data.label} ${deviceLine('Click to lift it up and read it.', phone)}`
      : noFlip
        ? data.label
        : `${data.label} ${flipped ? 'Showing the back.' : deviceLine('Click to turn it over.', phone)}`;
  return (
    <div
      ref={away}
      role={noFlip && !onPress ? 'group' : 'button'}
      tabIndex={0}
      {...(noFlip || onPress || turning ? {} : { 'aria-pressed': flipped })}
      aria-label={label}
      {...handlers}
      className={[styles.card, styles.live, className, rootProps?.className]
        .filter(Boolean)
        .join(' ')}
      style={{ ...box, ...rootProps?.style }}
      data-lite={lite || undefined}
    >
      <div
        data-tilt
        className={styles.tilt}
        data-still={reduced || lite || undefined}
        style={{ '--lift': `${-TILT.liftPx * scale}px` } as CSSProperties}
      >
        {sides}
      </div>
      {children}
    </div>
  );
}

/** The name and title shrink to fit the band. */
export function FitLine({
  text,
  size,
  className,
  pad = 24,
}: {
  text: string;
  size: number;
  className: string | undefined;
  pad?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useFit(ref, text, { mode: 'width', base: size, min: size * 0.4, pad });
  return (
    <span ref={ref} className={className} style={{ fontSize: size }}>
      {text}
    </span>
  );
}

/** The stamp's colors as CSS variables: its color, or the three it drifts through. */
function stampVars(
  data: HikerCardData,
  picked: string | undefined,
): {
  vars: CSSProperties;
  drift: boolean;
} {
  const colors = data.paths.map((p) => p.color);
  const at = data.paths.findIndex((p) => p.id === picked);
  const s = stampOf(colors, at >= 0 ? at : undefined);
  const art = { '--art': `url(${data.cardArt.src})`, '--ay': data.cardArt.y };
  if (data.locked) {
    return {
      drift: false,
      vars: { ...art, '--sc': '#55524C', '--scd': '#55524C' } as CSSProperties,
    };
  }
  // The drift's colors are always there, so a pick or unpick can fade between them.
  const d = stampOf(colors, undefined);
  const darks = d.drift ? d.darks : [];
  const lights = d.drift ? d.lights : [];
  const drift = {
    '--d1': darks[0],
    '--d2': darks[1],
    '--d3': darks[2],
    '--l1': lights[0],
    '--l2': lights[1],
    '--l3': lights[2],
    '--drift-s': `${TP.driftSec}s`,
    '--fade-s': `${TP.fadeSec}s`,
  };
  if (!s.drift) {
    return {
      drift: false,
      vars: { ...art, ...drift, '--sc': s.color, '--scd': s.dark } as CSSProperties,
    };
  }
  return {
    drift: true,
    vars: { ...art, ...drift, '--sc': colors[0], '--scd': s.darks[0] } as CSSProperties,
  };
}

/**
 * The holo shine: a soft gleam round the light, only while hovered or moved.
 * The dragged ghost writes its shine's place and strength straight to it
 * (`data-card-glint`; 69-hiker-select-tap-and-drag.md, section 3).
 */
function Glint() {
  return <span className={styles.glint} data-card-glint="" aria-hidden="true" />;
}

/** The morale type as a holographic pill with just its name; hover, focus or long-press for its rule. */
export function MoralePill({
  morale,
  small = false,
}: {
  morale: NonNullable<HikerCardData['morale']>;
  small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const hold = useRef(0);
  return (
    <span
      className={styles.mor}
      data-morale
      data-small={small || undefined}
      tabIndex={small ? -1 : 0}
      role="img"
      aria-label={`${morale.name} morale. +1: ${morale.up}. −1: ${morale.down}.`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && !small && setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => !small && setOpen(true)}
      onBlur={() => setOpen(false)}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.pointerType !== 'mouse' && !small) {
          hold.current = window.setTimeout(() => setOpen(true), BALANCE.ui.longPressMs);
        }
      }}
      onPointerUp={() => window.clearTimeout(hold.current)}
      // A click or tap shows the rule only; it doesn't lift or turn the card (44, section 3).
      onClick={(e) => {
        e.stopPropagation();
        if (!small) setOpen(true);
      }}
    >
      <span className={styles.morFx} aria-hidden="true">
        <span className={styles.morShift} />
        <span className={styles.morGlare} />
      </span>
      <b>{morale.name.toUpperCase()}</b>
      {open && (
        <span className={styles.tip} role="tooltip">
          <em>{morale.name.toUpperCase()} MORALE</em>
          <span className={styles.up}>
            <b>+1</b>
            {morale.up}
          </span>
          <span className={styles.down}>
            <b>−1</b>
            {morale.down}
          </span>
        </span>
      )}
    </span>
  );
}

/** A step's badge in its shape on the cards (cream face, dark outline, the class glyph or icon). */
export function StepShapeBadge({
  stepId,
  size,
  tone = 'class',
}: {
  stepId: string;
  size: number;
  /** `class`: on the class color (the front's tabs); `cream`: a cream face (the back's minis). */
  tone?: 'class' | 'cream';
}) {
  const look = stepLook(stepId);
  if (!look) return null;
  const icon = traitIconUrl(stepId);
  const glyphColor = tone === 'cream' ? look.color : '#ffffff';
  return (
    <span
      className={styles.badge}
      data-shape={SHAPE[look.step.kind]}
      data-tone={tone}
      style={{ '--pc': look.color, '--bs': `${size}px` } as CSSProperties}
      title={look.step.name}
      aria-hidden="true"
    >
      {icon ? (
        <span
          className={styles.badgeArt}
          style={{
            maskImage: `url(${icon})`,
            WebkitMaskImage: `url(${icon})`,
            backgroundColor: glyphColor,
          }}
        />
      ) : (
        <Glyph
          path={CLASS_GLYPHS[look.cls]}
          size={size * 0.5}
          color={glyphColor}
          strokeWidth={2.6}
        />
      )}
    </span>
  );
}

/**
 * The portrait, standing on the window's bottom edge (or a stand-in mark).
 * On a Prismatic card (56, section 21.1) a rainbow lies over it in `color`
 * blend and a soft gleam passes, both masked to its own shape; on a
 * Nightmare card (58, section 15), a red-to-crimson wash.
 */
function Portrait({
  data,
  foil,
  art: size,
}: {
  data: HikerCardData;
  foil: Foil | undefined;
  art: ArtSize;
}) {
  const art = portraitArt(data.id, size);
  if (art.kind === 'portrait') {
    const img = (
      <img
        ref={imgFadeRef}
        className={`${styles.cutout} ${ART_FADE}`}
        src={art.src}
        alt=""
        decoding="async"
        draggable={false}
      />
    );
    if (foil === 'nightmare')
      return (
        <>
          {img}
          <span className={styles.nmTint} style={maskOf(art.src)} data-nightmare-tint="" />
        </>
      );
    if (foil !== 'prism') return img;
    return (
      <>
        {img}
        <span className={styles.prismTint} style={maskOf(art.src)} data-prism-tint="" />
        <span className={styles.prismGleam} style={maskOf(art.src)} aria-hidden="true" />
      </>
    );
  }
  if (art.kind === 'image') {
    return (
      <img
        ref={imgFadeRef}
        className={`${styles.fill} ${ART_FADE}`}
        src={art.src}
        alt=""
        draggable={false}
      />
    );
  }
  return <FamilyMark icon={art.icon} className={styles.standIn} />;
}

/** The postmark's household: the hiker's, or for a variant their base hiker's (55, section 15.3). */
const postmarkFamily = (data: HikerCardData): string | undefined =>
  data.postmark ?? (data.variant ? cardFor(baseOf(data.id))?.postmark : undefined);

/** The postmark: the household, then OREGON and the year, or a card's month and year bought. */
function Postmark({ data, look }: { data: HikerCardData; look: CardLook | null }) {
  if (!look) {
    if (!data.postmark) return null;
    return (
      <span className={styles.mark} aria-hidden="true">
        {data.postmark.toUpperCase()}
        <br />
        OREGON
        <br />
        2026
      </span>
    );
  }
  const family = postmarkFamily(data);
  // A version not bought yet (the shop's preview) is stamped this month.
  const lines = family && postmarkLines(family, look.bought ?? new Date().toISOString());
  if (!lines) return null;
  return (
    <span className={styles.mark} data-postmark={lines.join(' / ')} aria-hidden="true">
      {lines[0]}
      <br />
      {lines[1]}
      <br />
      {lines[2]}
    </span>
  );
}

function Front({
  data,
  look,
  worn,
  still,
  art,
  stamp,
  picked,
  outline,
  tips,
  urge,
  onPick,
  onPaths,
}: {
  data: HikerCardData;
  /** Golden or prismatic, or null for Standard. */
  look: CardLook | null;
  /** The hats on, over the portrait. */
  worn: HatsWorn | null;
  /** Reduced motion (or a Lighter list card): no glare or sheen movement. */
  still: boolean;
  /** The art's size: the small copies in the list. */
  art: ArtSize;
  /** The path whose color the stamp takes (none: it drifts). */
  stamp: string | undefined;
  /** The path whose tab is lit. */
  picked: string | undefined;
  outline: string | undefined;
  tips: boolean;
  urge: boolean;
  onPick?: (tree: string) => void;
  onPaths?: () => void;
}) {
  // The Nightmare card's fires (fire.ts): one card's burn at a time, the rest hold still.
  const paperFire = useRef<HTMLCanvasElement>(null);
  const winFire = useRef<HTMLCanvasElement>(null);
  useCardFire(look?.foil === 'nightmare', paperFire, winFire, still);
  const stamped = stampVars(data, stamp);
  // A golden or prismatic card has its own colors: no drift through the paths'.
  const drift = stamped.drift && !look;
  const paper = (
    <div
      className={styles.paper}
      style={{
        ...stamped.vars,
        ...(look
          ? look.foil === 'prism'
            ? PRISM_VARS
            : look.foil === 'nightmare'
              ? NIGHTMARE_VARS
              : FOIL_VARS
          : {}),
      }}
      data-locked={data.locked || undefined}
      data-foil={look?.foil}
      data-still={(look && still) || undefined}
    >
      {look?.foil === 'nightmare' && (
        <canvas ref={paperFire} className={styles.paperFire} data-fire="paper" aria-hidden="true" />
      )}
      {look?.foil === 'prism' && <span className={styles.prismStripes} aria-hidden="true" />}
      {look && (
        <>
          <span className={styles.sheen} aria-hidden="true" />
          <span className={styles.glare} aria-hidden="true" />
        </>
      )}
      <div className={styles.eng} data-drift={drift || undefined}>
        <span
          ref={bgFadeRef(data.cardArt.src)}
          className={`${styles.scene} ${ART_FADE}`}
          aria-hidden="true"
        />
        <span className={styles.lines} aria-hidden="true" />
        <span className={styles.hdr}>{look ? FOIL_HEADER[look.foil] : 'HIKE IN THE WOODS'}</span>
        <div
          className={styles.win}
          data-drift={drift || undefined}
          data-locked={data.locked || undefined}
        >
          {look?.foil === 'nightmare' ? (
            // Fire in place of the watercolor (58, section 15).
            <canvas
              ref={winFire}
              className={styles.winFire}
              data-fire="window"
              aria-hidden="true"
            />
          ) : (
            <>
              <span
                ref={bgFadeRef(data.cardArt.src)}
                className={`${styles.wart} ${ART_FADE}`}
                aria-hidden="true"
              />
              {!drift && <span className={styles.wfade} aria-hidden="true" />}
            </>
          )}
          <Portrait data={data} foil={look?.foil} art={art} />
        </div>
        <span className={styles.sp} title={data.family}>
          <FamilyMark icon={data.baseFamily} className={styles.spMark} />
        </span>
        <div className={styles.band}>
          <FitLine
            text={data.locked ? (data.wip ? 'WIP' : 'LOCKED') : data.name.toUpperCase()}
            size={21}
            pad={8}
            className={styles.bandName}
          />
        </div>
        {data.titleText && <span className={styles.sub}>“{data.titleText}”</span>}
        {!data.locked && data.trees && (
          <PathTabs
            data={data}
            picked={picked}
            outline={outline}
            tips={tips}
            urge={urge}
            {...(onPick ? { onPick } : {})}
          />
        )}
        {!data.locked && data.morale && (
          <span className={styles.morw}>
            <MoralePill morale={data.morale} />
          </span>
        )}
        <span className={styles.ft}>
          {look
            ? foilFooter(look.foil, data.collector?.no)
            : data.collector
              ? `TRAIL POST · NO. ${String(data.collector.no).padStart(2, '0')}`
              : 'TRAIL POST'}
          {onPaths && (
            <button
              type="button"
              className={styles.pathsButton}
              tabIndex={-1}
              aria-label={`${data.name}’s paths`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onPaths();
              }}
            >
              <Glyph path={PATHS_GLYPH} size={10} color="#F7F1E3" strokeWidth={2.6} />
              PATHS
            </button>
          )}
        </span>
        <Glint />
      </div>
      {!data.locked && <Postmark data={data} look={look} />}
      {look?.foil === 'nightmare' &&
        !still &&
        Array.from({ length: NIGHTMARE.embers }, (_, i) => {
          const [x, y] = EMBER_SPOTS[i % EMBER_SPOTS.length]!;
          return (
            <span
              key={`e${i}`}
              className={styles.ember}
              data-ember=""
              aria-hidden="true"
              style={{
                left: x,
                top: y,
                animationDelay: `${((i * NIGHTMARE.emberSec) / NIGHTMARE.embers).toFixed(2)}s`,
              }}
            />
          );
        })}
      {(look?.foil === 'prism' || look?.foil === 'nightmare') &&
        !still &&
        Array.from({ length: PRISM.sparkles }, (_, i) => {
          const [x, y] = SPARK_SPOTS[i % SPARK_SPOTS.length]!;
          return (
            <span
              key={i}
              className={styles.spark}
              data-spark=""
              aria-hidden="true"
              style={{
                left: x,
                top: y,
                animationDelay: `${((i * PRISM.sparkleSec) / PRISM.sparkles).toFixed(2)}s`,
              }}
            />
          );
        })}
    </div>
  );
  const hats = worn && portraitArt(data.id).kind === 'portrait' && (
    <HatLayer hikerId={data.id} worn={worn} className={styles.hats} />
  );
  if (!look && !hats) return paper;
  // The ribbon sticks out past the card's left edge, and a hat over the window and header, so
  // they sit outside the perforated paper.
  return (
    <>
      {paper}
      {look && (
        <>
          <span className={styles.ribbon} data-foil={look.foil} aria-hidden="true">
            {FOIL_RIBBON[look.foil]}
          </span>
          <span
            className={styles.medal}
            data-foil={look.foil}
            data-tier={look.tier}
            data-still={still || undefined}
            aria-hidden="true"
          >
            {tierNumeral(look.tier)}
          </span>
        </>
      )}
      {hats}
    </>
  );
}

/**
 * The path tabs: the class glyph and Tier I badge, the class and the Tier I
 * step's name. In a party spot they pick the starting tree.
 */
function PathTabs({
  data,
  picked,
  outline,
  tips,
  urge,
  onPick,
}: {
  data: HikerCardData;
  picked: string | undefined;
  outline: string | undefined;
  tips: boolean;
  urge: boolean;
  onPick?: (tree: string) => void;
}) {
  // The tab being read: its tooltip shows a moment after the pointer arrives.
  const [hover, setHover] = useState<{ id: string; el: HTMLElement } | null>(null);
  const wait = useRef(0);
  const reading = hover ? data.paths.find((p) => p.id === hover.id) : undefined;
  // Phone mode: press and hold a tab to read it; a tap anywhere else closes it,
  // and the tap that ends the hold doesn't pick it (60, section 9).
  const phone = useIsPhone();
  const held = useRef<{ x: number; y: number; long: boolean } | null>(null);
  useTapAway(
    phone && !!hover,
    () => setHover(null),
    () => hover?.el ?? null,
  );
  const holdProps = (id: string) => ({
    'data-own-press': '',
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      window.clearTimeout(wait.current);
      const el = e.currentTarget;
      held.current = { ...fromScreen(e.clientX, e.clientY), long: false };
      wait.current = window.setTimeout(() => {
        if (held.current) held.current.long = true;
        setHover({ id, el });
      }, BALANCE.ui.longPressMs);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const h = held.current;
      if (h && !h.long && !stillHolding(h, fromScreen(e.clientX, e.clientY))) {
        window.clearTimeout(wait.current);
        held.current = null;
      }
    },
    onPointerUp: () => window.clearTimeout(wait.current),
    onPointerCancel: () => window.clearTimeout(wait.current),
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (held.current?.long) {
        e.preventDefault();
        e.stopPropagation();
      }
      held.current = null;
    },
  });
  const tipProps = (id: string) =>
    tips && phone
      ? holdProps(id)
      : tips
        ? {
            onPointerEnter: (e: PointerEvent<HTMLElement>) => {
              if (e.pointerType !== 'mouse') return;
              const el = e.currentTarget;
              window.clearTimeout(wait.current);
              wait.current = window.setTimeout(() => setHover({ id, el }), TP.tip.delaySec * 1000);
            },
            onPointerLeave: () => {
              window.clearTimeout(wait.current);
              setHover(null);
            },
          }
        : {};
  return (
    <div
      className={styles.tabs}
      {...(onPick
        ? {
            role: 'radiogroup',
            'aria-label': 'Starting trait',
            'data-picking': (urge && !picked) || undefined,
          }
        : {})}
    >
      {data.paths.map((p) => {
        const on = picked === p.id;
        const inner = (
          <>
            {p.first && <StepShapeBadge stepId={p.first} size={22} />}
            <b>{p.cls ? CLASS_NAMES[p.cls] : p.name}</b>
            <span>{p.sub.replace(/^Starts with /, '')}</span>
          </>
        );
        const props = {
          className: styles.tab,
          'data-trait': p.id,
          'data-on': on || undefined,
          'data-outline': (!on && outline === p.id) || undefined,
          style: { '--pc': p.color } as CSSProperties,
          ...tipProps(p.id),
        };
        if (!onPick) {
          return (
            <span key={p.id} {...props}>
              {inner}
            </span>
          );
        }
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            {...props}
            onClick={(e) => {
              e.stopPropagation();
              onPick(p.id);
            }}
          >
            {inner}
          </button>
        );
      })}
      {reading?.first && hover && (
        <PathTip
          anchor={hover.el}
          hikerId={data.id}
          path={reading}
          picked={picked === reading.id}
        />
      )}
    </div>
  );
}

/**
 * A path tab's tooltip (44-phase-12g.md, section 3): its Tier I step, in a
 * cream box with a rim in the class color and a pointer down to the tab. It's
 * drawn in the stage's top layer, above everything, and slides sideways to
 * stay on the screen.
 */
function PathTip({
  anchor,
  hikerId,
  path,
  picked,
}: {
  anchor: HTMLElement;
  hikerId: string;
  path: CardPath;
  picked: boolean;
}) {
  const layer = useTopLayer();
  const fit = useStage();
  const stage = useStageSize();
  const phone = useIsPhone();
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; ax: number } | null>(null);
  const tip = pathTipFor(hikerId, path, picked);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const r = fromScreenBox(anchor.getBoundingClientRect());
    const a = {
      left: (r.left - fit.left) / fit.scale,
      right: (r.right - fit.left) / fit.scale,
      top: (r.top - fit.top) / fit.scale,
      bottom: (r.bottom - fit.top) / fit.scale,
    };
    const size = { w: ref.current.offsetWidth, h: ref.current.offsetHeight };
    const p = placePopup(a, size, { w: stage.width, h: stage.height }, 'above', 10);
    setPlace({ left: p.left, top: p.top, ax: (a.left + a.right) / 2 - p.left });
  }, [anchor, fit, stage]);
  if (!layer || !tip) return null;
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      className={styles.pathTip}
      style={
        {
          '--pc': path.color,
          '--ax': `${place?.ax ?? TP.tip.width / 2}px`,
          width: TP.tip.width,
          left: place?.left ?? 0,
          top: place?.top ?? 0,
          visibility: place ? 'visible' : 'hidden',
        } as CSSProperties
      }
    >
      <PathTipText tip={tip} phone={phone} />
    </div>,
    layer,
  );
}

/**
 * A path's Tier I step, as its tab's tooltip reads it: the path, step and
 * kind, the step's name, its words and how to pick it. Hiker Select's phone
 * panel shows it under a path's row too (71-phone-select-and-audit.md,
 * section 10.4).
 */
export function PathTipText({
  tip,
  phone,
}: {
  tip: NonNullable<ReturnType<typeof pathTipFor>>;
  phone: boolean;
}) {
  return (
    <>
      <em>{tip.caps}</em>
      <b>{tip.name}</b>
      <LevelWords words={tip.words} />
      <span className={styles.pathTipHow}>{deviceLine(tip.how, phone)}</span>
    </>
  );
}

/** A level's words, with what's new highlighted (a toggle reads "On: …" and "Off: …"). */
function LevelWords({ words }: { words: StepReadout['levels'][number]['words'] }) {
  const changed = (words.changed ?? []).map((c) => c.replace(/^(on|off): /, ''));
  const paras =
    words.kind === 'toggle'
      ? [
          { label: 'On: ', text: words.on ?? '' },
          { label: 'Off: ', text: words.off ?? '' },
        ]
      : [{ label: '', text: words.text ?? '' }];
  return (
    <>
      {paras.map((p) => (
        <span key={p.label} className={styles.readPara}>
          {p.label && <b>{p.label}</b>}
          {marked(p.text, changed).map((part, i) =>
            part.changed ? <u key={i}>{part.text}</u> : <span key={i}>{part.text}</span>,
          )}
        </span>
      ))}
    </>
  );
}

/**
 * The reading panel: the trait being read, on a pastel of its class color
 * with a rim in its dark (44-phase-12g.md, section 2), each level its own
 * section.
 */
export function Reading({
  readout,
  color,
  empty,
}: {
  readout: StepReadout | undefined;
  color: string | undefined;
  empty: string;
}) {
  const style = color ? ({ '--rbg': color } as CSSProperties) : undefined;
  return (
    <div
      className={styles.read}
      data-on={(!!readout && !!color) || undefined}
      style={style}
      role="status"
    >
      {readout ? (
        <>
          <b className={styles.readName}>{readout.name}</b>
          {/* Each level is its own section below, so the count isn't needed here. */}
          <span className={styles.readMeta}>{readout.meta.replace(/ · \d+ levels?$/, '')}</span>
          {readout.levels.map((l) => (
            <span key={l.n} className={styles.lv}>
              {readout.levels.length > 1 && <s>LEVEL {l.n}</s>}
              <LevelWords words={l.words} />
            </span>
          ))}
        </>
      ) : (
        <i className={styles.readHint}>{empty}</i>
      )}
    </div>
  );
}

/**
 * The sheet (44-phase-12g.md, section 2): one row per path, in the card's
 * path order, like the Merit Patch concept. Each row is the path's badge (its
 * class glyph on its color, the class name under it), then its 3 steps as
 * pastel mini stamps.
 */
function Sheet({
  trees,
  reading,
  onRead,
}: {
  trees: readonly CardTree[];
  reading: string | null;
  onRead(stepId: string): void;
}) {
  return (
    <div className={styles.sheet}>
      {trees.map((t) => (
        <div
          key={t.id}
          data-steps={t.steps.length}
          className={styles.prow}
          data-tree={t.id}
          style={{ '--pc': t.color } as CSSProperties}
        >
          <span className={styles.pathBadge}>
            <i>
              <Glyph path={CLASS_GLYPHS[t.cls]} size={16} color="#ffffff" strokeWidth={2.4} />
            </i>
            <b>{CLASS_NAMES[t.cls]}</b>
          </span>
          {t.steps.map((st) => (
            <button
              key={st.stepId}
              type="button"
              className={styles.mini}
              data-step={st.stepId}
              data-on={reading === st.stepId || undefined}
              aria-label={`${st.name}: read it`}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onRead(st.stepId)}
              onFocus={() => onRead(st.stepId)}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRead(st.stepId);
              }}
            >
              <StepShapeBadge stepId={st.stepId} size={18} tone="cream" />
              <span className={styles.miniName}>{st.name}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Back({ data }: { data: HikerCardData }) {
  const phone = useIsPhone();
  const [reading, setReading] = useState<string | null>(null);
  const readTree = data.trees?.find((t) => t.steps.some((s) => s.stepId === reading));
  return (
    <div className={styles.gum} data-locked={data.locked || undefined}>
      <h3 className={styles.sheetTitle}>
        {data.locked ? (data.wip ? 'WIP' : 'LOCKED') : `${data.name.toUpperCase()} · SHEET`}
      </h3>
      {data.locked || !data.trees ? (
        <Reading
          readout={undefined}
          color={undefined}
          empty="Their paths come in a later update."
        />
      ) : (
        <>
          <div className={styles.facts}>
            {data.morale && (
              <span className={styles.moraleFact}>
                <MoralePill morale={data.morale} small />
                {data.morale.rule}
              </span>
            )}
            {/* A plush's rules line (55-medium-fixes-caps-and-the-shop.md, section 27). */}
            {data.familyRule && <span className={styles.factLine}>{data.familyRule}</span>}
            <span className={styles.factLine}>
              {data.band && (
                <b className={styles.diff} style={{ background: data.band.color }}>
                  {data.band.label}
                </b>
              )}
              {[...data.households.map((h) => h.name), data.bag ? `Starts with: ${data.bag}` : '']
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <Sheet trees={data.trees} reading={reading} onRead={setReading} />
          <Reading
            readout={reading ? stepReadout(data.id, reading) : undefined}
            color={readTree?.color}
            empty={phone ? 'Tap a stamp to read it.' : 'Hover or tap a stamp to read it.'}
          />
        </>
      )}
      <Glint />
    </div>
  );
}
