/**
 * The hiker card: one component for the selection screen, its spots, the
 * Paths window and anywhere else a whole hiker shows. Laid out at 300 × 420
 * and scaled as a whole.
 *
 * Phase 12d (41-phase-12d.md, section 1; docs/mockups/phase-12d/
 * hiker-cards-prototype/): a trading card.
 *
 * - **The frame:** thick and rounded, a gradient through the colors of the
 *   hiker's 3 classes, with a thin gold line inside.
 * - **The header:** the family mark, the name (fitted to the space) and the
 *   morale type as a pill (hover or long-press it for its rule).
 * - **The art window:** the portrait over a scene, tinted at the top with the
 *   first class's color, and the title on a ribbon at the bottom left.
 * - **The paths:** a row per tree, "Leader Path" and "Starts with Leash
 *   Puller". In a party spot (`pick`) they're the starting-trait picker.
 * - **The footer:** PATHS (it opens the hiker's Skill Trails) and the
 *   collector's number. The BAG tab, when there's a bag, sits in the middle.
 * - **The back** (42-phase-12e.md, section 19): the header with the
 *   collector's number, a facts row (the morale type and its rule, the
 *   difficulty band, the households, the starting bag), a band per path with
 *   its 3 steps as badges in their shapes along a dashed line, and a dark
 *   reading panel that reads a step out when its badge is hovered or tapped.
 * - **Badges keep their shape:** a diamond always on, a circle usable, a
 *   rounded square a toggle. Each front path row ends with its Tier I badge.
 *
 * A click (or Space) turns it over in place, unless `onPress` takes the click
 * (the selection screen lifts the card instead, and the lifted card turns
 * with `turn`). Hovering tilts it a little toward the pointer and rises it,
 * with a holo shine following the pointer; none of that under reduced
 * motion. Locked hikers keep their silhouette, in a grey frame, with no paths.
 */
import { sfx } from '../../audio/engine';
import {
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { CLASS_NAMES } from '../../content/classes';
import { BALANCE } from '../../config/balance';
import { mergeHandlers } from '../app/mergeHandlers';
import { useReducedMotion } from '../app/useReducedMotion';
import { useTooltip } from '../layout/Tooltip';
import { BADGE_COLORS } from '../traits/badges';
import { traitIconUrl } from '../traits/traitIcons';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS, MORALE_GLYPHS } from '../trails/glyphPaths';
import { shade, SHAPE, stepLook } from '../trails/stepLook';
import { marked } from '../trails/trailsView';
import {
  cardFor,
  stepReadout,
  type CardPath,
  type CardRow,
  type CardTree,
  type HikerCardData,
  type StepReadout,
} from './cardData';
import styles from './HikerCard.module.css';
import { useFit } from './fitText';
import { FamilyMark } from './HikerPortrait';
import { usePaths } from './pathsContext';
import { portraitArt } from './portraitArt';

/** The card's own size; `scale` sizes it everywhere else. */
export const CARD_W = 300;
export const CARD_H = 420;

const TILT = BALANCE.ui.hikerCard;

/** An open slot's row on the back. */
const OPEN_ROW = { ring: '#55524B', fill: '#3A3833' } as const;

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
  shine = false,
  onPress,
  turn,
  outline,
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
  /** BY STARTING TRAIT: this card starts with this tree (its row is outlined). */
  start?: string | undefined;
  /** In a party spot: the path rows pick the starting trait. */
  pick?: { start: string | undefined; onPick(tree: string): void } | undefined;
  /** It never turns over (a party spot). */
  noFlip?: boolean;
  /** The holo shine shows without hovering (the Paths window's card). */
  shine?: boolean;
  /** Takes the click instead of turning the card over (the selection screen lifts it). */
  onPress?(e?: MouseEvent<HTMLDivElement>): void;
  /** The lifted card: turned this many degrees (a half turn shows the back), either way. */
  turn?: number | undefined;
  /** Grouped by class: this path's row is outlined, and nothing is dimmed. */
  outline?: string | undefined;
}) {
  const [own, setOwn] = useState(defaultFlipped);
  const turned = turn !== undefined ? Math.abs(Math.round(turn / 180)) % 2 === 1 : undefined;
  const flipped = side ? side === 'back' : (turned ?? (!noFlip && (flippedProp ?? own)));
  const data = cardFor(hikerId);
  const reduced = useReducedMotion();
  const paths = usePaths();
  if (!data) return null;

  const box = { width: CARD_W * scale, height: CARD_H * scale };
  const picked = pick ? pick.start : (start ?? outline);
  const canPaths = !!paths && !!data.trees && !data.locked;
  const openPaths = canPaths ? () => paths?.open(hikerId) : undefined;
  const front = (
    <Front
      data={data}
      picked={picked}
      dimOthers={!pick && !!start}
      {...(pick ? { onPick: pick.onPick } : {})}
      {...(openPaths && !side ? { onPaths: openPaths } : {})}
      showPaths={canPaths}
    />
  );
  const turning = turn !== undefined;
  const sides = (
    <div className={styles.scaler} style={{ transform: `scale(${scale})` }}>
      {side || (noFlip && !turning) ? (
        <div className={styles.static}>{side === 'back' ? <Back data={data} /> : front}</div>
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
            <Back data={data} />
          </div>
        </div>
      )}
      <span className={styles.foil} data-on={(shine && !reduced) || undefined} />
    </div>
  );

  if (side || (data.locked && !onPress && !turning)) {
    return (
      <div
        className={className ? `${styles.card} ${className}` : styles.card}
        style={box}
        {...(data.locked ? { 'aria-label': 'Locked hiker', 'data-locked': true } : {})}
      >
        {sides}
        {children}
      </div>
    );
  }

  // The tilt and shine follow the pointer through CSS variables: no re-render.
  const tiltOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-tilt]');
  const tiltTo = (e: PointerEvent<HTMLDivElement>) => {
    const el = tiltOf(e.currentTarget);
    if (!el || reduced || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.setProperty('--rx', `${(0.5 - y) * 2 * TILT.tiltUpDown}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 2 * TILT.tiltSideways}deg`);
  };
  const untilt = (e: PointerEvent<HTMLDivElement>) => {
    const el = tiltOf(e.currentTarget);
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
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
      ? `${data.label} Click to lift it up and read it.`
      : noFlip
        ? data.label
        : `${data.label} ${flipped ? 'Showing the back.' : 'Click to turn it over.'}`;
  return (
    <div
      role={noFlip && !onPress ? 'group' : 'button'}
      tabIndex={0}
      {...(noFlip || onPress || turning ? {} : { 'aria-pressed': flipped })}
      aria-label={label}
      {...handlers}
      className={[styles.card, styles.live, className, rootProps?.className]
        .filter(Boolean)
        .join(' ')}
      style={{ ...box, ...rootProps?.style }}
    >
      <div
        data-tilt
        className={styles.tilt}
        data-still={reduced || undefined}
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

/** The frame's gradient and the first class's color, as CSS variables. */
const frameVars = (data: HikerCardData): CSSProperties =>
  ({
    '--c1': data.frame[0],
    '--c2': data.frame[1],
    '--c3': data.frame[2],
  }) as CSSProperties;

/** The morale type as a pill; hover or long-press it for the rule. */
function MoralePill({ morale }: { morale: NonNullable<HikerCardData['morale']> }) {
  const t = useTooltip(
    <>
      <span className={styles.tipName}>{morale.name.toUpperCase()}</span>
      <span className={styles.tipText}>{morale.rule}</span>
    </>,
    { className: styles.tip },
  );
  return (
    <>
      <span
        className={styles.morale}
        role="img"
        tabIndex={-1}
        aria-label={`${morale.name}. ${morale.rule}`}
        // A tap shows the rule; it doesn't turn the card over.
        onClick={(e) => e.stopPropagation()}
        {...(t.inline ? { title: `${morale.name}. ${morale.rule}` } : t.anchor)}
      >
        <Glyph path={MORALE_GLYPHS[morale.id]} size={13} color="#ffffff" strokeWidth={2.4} />
        {morale.name.toUpperCase()}
      </span>
      {t.tip}
    </>
  );
}

/** The portrait over its scene, tinted at the top with the first class's color. */
function Art({
  data,
  height,
  children,
}: {
  data: HikerCardData;
  height: number;
  children?: ReactNode;
}) {
  const art = portraitArt(data.id);
  return (
    <div
      className={styles.art}
      data-locked={data.locked || undefined}
      style={{ height, backgroundImage: `url(${data.scene})` }}
    >
      {art.kind === 'portrait' && (
        <img className={styles.cutout} src={art.src} alt="" draggable={false} />
      )}
      {art.kind === 'image' && (
        <img className={styles.fill} src={art.src} alt="" draggable={false} />
      )}
      {art.kind === 'icon' && <FamilyMark icon={art.icon} className={styles.standIn} />}
      {children}
    </div>
  );
}

function Header({ data }: { data: HikerCardData }) {
  return (
    <div className={styles.head}>
      <span className={styles.fam}>
        <FamilyMark icon={data.family} className={styles.famMark} />
      </span>
      {data.variant && <FamilyMark icon="variant" className={styles.star} />}
      <span className={styles.nameBox}>
        <FitLine
          text={data.locked ? 'LOCKED' : data.name.toUpperCase()}
          size={22}
          pad={4}
          className={styles.name}
        />
      </span>
      {data.morale && <MoralePill morale={data.morale} />}
    </div>
  );
}

function Front({
  data,
  picked,
  dimOthers,
  onPick,
  onPaths,
  showPaths,
}: {
  data: HikerCardData;
  picked: string | undefined;
  /** BY STARTING TRAIT: the rows other than the start are dimmed. */
  dimOthers: boolean;
  onPick?: (tree: string) => void;
  onPaths?: () => void;
  showPaths: boolean;
}) {
  return (
    <div className={styles.frame} style={frameVars(data)} data-locked={data.locked || undefined}>
      <div className={styles.inner}>
        <Header data={data} />
        <Art data={data} height={183}>
          {data.titleText && <span className={styles.ribbon}>“{data.titleText}”</span>}
        </Art>
        {data.locked ? (
          <div className={styles.lockedBody}>LOCKED</div>
        ) : (
          <PathRows
            paths={data.paths}
            picked={picked}
            dimOthers={dimOthers}
            {...(onPick ? { onPick } : {})}
          />
        )}
        <div className={styles.foot}>
          {showPaths && (
            <button
              type="button"
              className={styles.pathsButton}
              tabIndex={-1}
              disabled={!onPaths}
              aria-label={`${data.name}’s paths`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onPaths?.();
              }}
            >
              <Glyph path={PATHS_GLYPH} size={14} color="#f0b544" strokeWidth={2.4} />
              PATHS
            </button>
          )}
          {data.bag && (
            <span className={styles.bagTab} style={{ background: data.mainColor }}>
              BAG
              <span className={styles.bagTip}>
                <span className={styles.bagTipHead}>STARTING BAG</span>
                <span className={styles.bagTipText}>{data.bag.toUpperCase()}</span>
              </span>
            </span>
          )}
          {data.collector && (
            <span className={styles.collector}>
              No. {String(data.collector.no).padStart(2, '0')} / {data.collector.of}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The path rows: the class glyph on its color, "Leader Path", and "Starts with
 * Leash Puller". In a party spot they're the starting-trait picker: click a
 * row to start with it; the picked row is outlined in its class color.
 */
function PathRows({
  paths,
  picked,
  dimOthers,
  onPick,
}: {
  paths: readonly CardPath[];
  picked: string | undefined;
  dimOthers: boolean;
  onPick?: (tree: string) => void;
}) {
  const rows = paths.map((p) => {
    const on = picked === p.id;
    const inner = (
      <>
        <span className={styles.glyph}>
          {p.cls ? (
            <Glyph path={CLASS_GLYPHS[p.cls]} size={19} color="#ffffff" strokeWidth={2.2} />
          ) : (
            <span className={styles.initial}>{p.name.slice(0, 1)}</span>
          )}
        </span>
        <span className={styles.pathWords}>
          <b>{p.name}</b>
          <i>{p.sub}</i>
        </span>
        {p.first && <StepShapeBadge stepId={p.first} size={22} />}
      </>
    );
    const vars = { '--pc': p.color } as CSSProperties;
    if (onPick) {
      return (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={on}
          className={styles.path}
          data-picked={on || undefined}
          data-other={(!!picked && !on) || undefined}
          style={vars}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onPick(p.id);
          }}
        >
          {inner}
        </button>
      );
    }
    return (
      <span
        key={p.id}
        className={styles.path}
        data-picked={on || undefined}
        data-other={(dimOthers && !on) || undefined}
        style={vars}
      >
        {inner}
      </span>
    );
  });
  return onPick ? (
    <div
      className={styles.paths}
      role="radiogroup"
      aria-label="Starting trait"
      data-picking={!picked || undefined}
    >
      {rows}
    </div>
  ) : (
    <div className={styles.paths}>{rows}</div>
  );
}

/**
 * A step as a small badge in its shape (42-phase-12e.md, section 19): a
 * diamond always on or a gift, a circle usable, a rounded square a toggle;
 * the class color, with its icon (or the class glyph) in white.
 */
export function StepShapeBadge({ stepId, size }: { stepId: string; size: number }) {
  const look = stepLook(stepId);
  if (!look) return null;
  const icon = traitIconUrl(stepId);
  return (
    <span
      className={styles.badge}
      data-shape={SHAPE[look.step.kind]}
      style={
        {
          '--pc': look.color,
          '--pd': shade(look.color, 0.55),
          '--bs': `${size}px`,
        } as CSSProperties
      }
      title={look.step.name}
      aria-hidden="true"
    >
      {icon ? (
        <span
          className={styles.badgeArt}
          style={{ maskImage: `url(${icon})`, WebkitMaskImage: `url(${icon})` }}
        />
      ) : (
        <Glyph path={CLASS_GLYPHS[look.cls]} size={size * 0.5} color="#ffffff" strokeWidth={2.6} />
      )}
    </span>
  );
}

/** "No. 03". */
const shortNo = (data: HikerCardData) =>
  data.collector ? `No. ${String(data.collector.no).padStart(2, '0')}` : '';

/** The back's facts: the morale type and its rule, the difficulty band, the households, the bag. */
function Facts({ data }: { data: HikerCardData }) {
  return (
    <div className={styles.facts}>
      {data.morale && (
        <span className={styles.factMorale}>
          {data.morale.name} · {data.morale.rule}
        </span>
      )}
      {data.band && (
        <span className={styles.fact} style={{ background: data.band.color }}>
          {data.band.label}
        </span>
      )}
      {data.households.map((h) => (
        <span key={h.name} className={styles.fact} style={{ background: h.color }}>
          {h.name.toUpperCase()}
        </span>
      ))}
      {data.bag && <span className={styles.factBag}>Starts with: {data.bag}</span>}
    </div>
  );
}

/** A path's band: its class on its color, then its 3 steps along a dashed line. */
function PathBand({
  tree,
  reading,
  onRead,
}: {
  tree: CardTree;
  reading: string | null;
  onRead(stepId: string): void;
}) {
  return (
    <div className={styles.band} style={{ '--pc': tree.color } as CSSProperties}>
      <span className={styles.bandLabel}>
        <Glyph path={CLASS_GLYPHS[tree.cls]} size={15} color="#ffffff" strokeWidth={2.2} />
        {CLASS_NAMES[tree.cls].toUpperCase()}
      </span>
      <span className={styles.bandTrail}>
        {tree.steps.map((st) => (
          <button
            key={st.stepId}
            type="button"
            className={styles.bandStep}
            data-on={reading === st.stepId || undefined}
            aria-label={`${st.name}: read it`}
            onPointerEnter={() => onRead(st.stepId)}
            onFocus={() => onRead(st.stepId)}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRead(st.stepId);
            }}
          >
            <StepShapeBadge stepId={st.stepId} size={24} />
            <span className={styles.bandName}>{st.name}</span>
            <span className={styles.dots} aria-hidden="true">
              {Array.from({ length: st.levels }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          </button>
        ))}
      </span>
    </div>
  );
}

/** A level's words, with what's new in yellow (a toggle reads "On: …" and "Off: …"). */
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
            part.changed ? (
              <span key={i} className={styles.readNew}>
                {part.text}
              </span>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </span>
      ))}
    </>
  );
}

/** The dark reading panel: a hovered or tapped step, read out with every level. */
function Reading({ readout, empty }: { readout: StepReadout | undefined; empty: string }) {
  return (
    <div className={styles.read} role="status">
      {readout ? (
        <>
          <b className={styles.readName}>{readout.name}</b>
          <span className={styles.readMeta}>{readout.meta}</span>
          {readout.levels.map((l) => (
            <span key={l.n} className={styles.readLevel}>
              {readout.levels.length > 1 && <em>L{l.n} </em>}
              <LevelWords words={l.words} />
            </span>
          ))}
        </>
      ) : (
        <span className={styles.readHint}>{empty}</span>
      )}
    </div>
  );
}

function Back({ data }: { data: HikerCardData }) {
  const [reading, setReading] = useState<string | null>(null);
  if (data.locked) {
    return (
      <div className={styles.frame} style={frameVars(data)} data-locked>
        <div className={styles.inner}>
          <Header data={data} />
          <div className={styles.detail}>
            <Reading readout={undefined} empty="Their paths come in a later update." />
          </div>
        </div>
      </div>
    );
  }
  if (data.trees) {
    return (
      <div className={styles.frame} style={frameVars(data)}>
        <div className={styles.inner}>
          <div className={styles.head}>
            <span className={styles.fam}>
              <FamilyMark icon={data.family} className={styles.famMark} />
            </span>
            {data.variant && <FamilyMark icon="variant" className={styles.star} />}
            <span className={styles.nameBox}>
              <FitLine text={data.name.toUpperCase()} size={21} pad={4} className={styles.name} />
            </span>
            <span className={styles.backNo}>{shortNo(data)}</span>
          </div>
          <div className={styles.detail}>
            <Facts data={data} />
            {data.trees.map((t) => (
              <PathBand key={t.id} tree={t} reading={reading} onRead={setReading} />
            ))}
            <Reading
              readout={reading ? stepReadout(data.id, reading) : undefined}
              empty="Hover a trait to read it."
            />
          </div>
        </div>
      </div>
    );
  }
  const dense = data.rows.length >= 4;
  return (
    <div className={styles.frame} style={frameVars(data)}>
      <div className={styles.inner}>
        <Header data={data} />
        <Art data={data} height={70} />
        <div className={styles.roles}>
          {data.roles.map((r) => (
            <span key={r.id} className={styles.role} style={{ background: r.color }}>
              {r.name}
            </span>
          ))}
        </div>
        <div className={styles.backBody}>
          <div className={styles.rows} data-dense={dense || undefined}>
            {data.rows.map((row, i) => (
              <Row key={i} row={row} />
            ))}
          </div>
          {data.bag && <div className={styles.bagBar}>{data.bag.toUpperCase()}</div>}
        </div>
      </div>
    </div>
  );
}

function Row({ row }: { row: CardRow }) {
  const colors = row.open || !row.type ? OPEN_ROW : BADGE_COLORS[row.type];
  const icon = row.traitId ? traitIconUrl(row.traitId) : undefined;
  const vars = { '--ring': colors.ring, '--fill': colors.fill } as CSSProperties;
  return (
    <div className={styles.row} style={vars}>
      <span className={styles.rowIcon} data-usable={row.usable || undefined}>
        {icon && (
          <span
            className={styles.rowIconArt}
            style={{ maskImage: `url(${icon})`, WebkitMaskImage: `url(${icon})` }}
          />
        )}
      </span>
      <span className={styles.rowWords}>
        <span className={styles.rowName}>
          <span>{row.name.toUpperCase()}</span>
          {row.usable && <span className={styles.rowTag}>USABLE</span>}
        </span>
        <FitBox text={row.text} className={styles.rowText} />
      </span>
    </div>
  );
}

/** The smallest a back row's text gets before it's cut off. */
const MIN_ROW_TEXT = 7;

/** A back row's text: its font shrinks until it fits the row (long trait texts, four rows). */
function FitBox({ text, className }: { text: string; className: string | undefined }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFit(ref, text, { mode: 'height', min: MIN_ROW_TEXT });
  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}
