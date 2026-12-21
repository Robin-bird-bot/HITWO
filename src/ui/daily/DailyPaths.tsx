/**
 * Each daily hiker's path (76-daily-paths-geocache-and-gallery.md, sections
 * 1.2 and 1.3; mock-ups docs/mockups/dec21/daily-*.png): the badge on the
 * hiker's square, and its pop-up with the path's steps, the choices of a
 * Pick or Random theme, and VIEW WHOLE TREE.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import parch from '../parchment/parchment.module.css';
import { TrailBadgeIcon } from '../trails/SkillTrails';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS } from '../trails/glyphPaths';
import { stepLook } from '../trails/stepLook';
import {
  badgeLabel,
  pathButton,
  pathColor,
  pathKicker,
  pathTitle,
  TIER_NUMERALS,
  type PathView,
} from './pathView';
import styles from './DailyPaths.module.css';

const P = BALANCE.daily.paths;

/** The badge at the square's bottom-right corner: the path's class, or Random's ?. */
export function PathBadge({
  view,
  name,
  phone,
  open,
  onToggle,
}: {
  view: PathView;
  name: string;
  phone: boolean;
  open: boolean;
  /** The badge clicked: the pop-up is placed by it. */
  onToggle(badge: HTMLElement): void;
}) {
  const size = phone ? P.badgePx.phone : P.badgePx.computer;
  const random = view.kind === 'random';
  return (
    <button
      type="button"
      className={styles.badge}
      data-path-badge={view.kind}
      data-tree={view.tree?.id}
      data-random={random || undefined}
      data-phone={phone || undefined}
      aria-label={badgeLabel(name)}
      aria-expanded={open}
      style={{ '--c': pathColor(view), '--s': `${size}px` } as CSSProperties}
      // Keeps the pop-up's click-outside from closing it before the toggle.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(e.currentTarget);
      }}
    >
      {view.tree ? (
        <Glyph
          path={CLASS_GLYPHS[view.tree.cls]}
          size={size * 0.56}
          color="#fff6e4"
          strokeWidth={2.4}
        />
      ) : (
        <span className={styles.q}>?</span>
      )}
      {view.kind !== 'set' && (
        <span className={styles.mini} aria-hidden="true">
          <Icon name={random ? 'dice' : 'swap'} size={size * 0.34} strokeWidth={2.6} />
        </span>
      )}
    </button>
  );
}

/** The path's steps in order: tier numeral, badge and name. */
function Steps({ view }: { view: PathView }) {
  if (!view.tree) return null;
  return (
    <ol className={styles.steps}>
      {view.tree.steps.map((s) => {
        const look = stepLook(s.id);
        return (
          <li key={s.id} className={styles.step} data-step={s.id}>
            <span className={`${parch.pix} ${styles.tier}`}>{TIER_NUMERALS[s.tier - 1]}</span>
            {look && <TrailBadgeIcon look={look} size={30} />}
            <span className={styles.stepName}>{s.name}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Pick's and Random's rows: each of the hiker's paths (Pick: a click picks it). */
function Choices({ view, onPick }: { view: PathView; onPick(treeId: string): void }) {
  if (!view.choices.length) return null;
  const pick = view.kind === 'pick';
  return (
    <div className={styles.choices} role={pick ? 'radiogroup' : 'list'}>
      {view.choices.map((c) => {
        const on = pick && c.treeId === view.picked;
        const dot = (
          <span className={styles.dot} style={{ '--c': c.color } as CSSProperties}>
            <Glyph path={CLASS_GLYPHS[c.cls]} size={13} color="#fff6e4" strokeWidth={2.6} />
          </span>
        );
        return pick ? (
          <button
            key={c.treeId}
            type="button"
            role="radio"
            aria-checked={on}
            className={styles.choice}
            data-choice={c.treeId}
            data-on={on || undefined}
            onClick={() => onPick(c.treeId)}
          >
            {dot}
            <b>{c.className}</b>
            {on && <span className={styles.tick}>✓</span>}
          </button>
        ) : (
          <div key={c.treeId} role="listitem" className={styles.choice} data-choice={c.treeId}>
            {dot}
            <b>{c.className}</b>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The path pop-up (1.3). On the computer: a card under the hikers' row, its
 * arrow at the badge, closed by a click outside, Escape or the badge. On the
 * phone: a wider card in the middle of the page over a dim, with an ✕.
 */
export function PathPopup({
  view,
  name,
  phone,
  arrowX,
  onPick,
  onView,
  onClose,
}: {
  view: PathView;
  name: string;
  phone: boolean;
  /** The computer's: the badge's middle, from the hikers' row's left edge. */
  arrowX: number;
  onPick(treeId: string): void;
  onView(): void;
  onClose(): void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    const onDown = (e: PointerEvent) => {
      if (card.current && !card.current.contains(e.target as Node)) close.current();
    };
    window.addEventListener('keydown', onKey, true);
    if (!phone) window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [phone]);

  const width = phone ? P.popupPx.phone : P.popupPx.computer;
  const left = phone ? 0 : Math.max(0, arrowX - P.arrowFromLeft);
  const twoColumns = phone && view.kind === 'pick';
  const button = (
    <button type="button" className={`${parch.btn} ${styles.view}`} data-view-tree onClick={onView}>
      <Icon name="road" size={18} strokeWidth={2.4} /> {pathButton(view)}
    </button>
  );
  const body = twoColumns ? (
    <div className={styles.cols}>
      <div className={styles.col}>
        <Choices view={view} onPick={onPick} />
        {button}
      </div>
      <div className={styles.col}>
        <Steps view={view} />
      </div>
    </div>
  ) : (
    <div className={styles.col}>
      <Choices view={view} onPick={onPick} />
      <Steps view={view} />
      {button}
    </div>
  );

  const pop = (
    <div
      ref={card}
      className={styles.pop}
      role="dialog"
      aria-label={pathKicker(view, name)}
      data-path-popup={view.kind}
      data-phone={phone || undefined}
      style={
        {
          '--c': pathColor(view),
          width,
          ...(phone ? {} : { left }),
        } as CSSProperties
      }
    >
      {!phone && <span className={styles.arrow} style={{ left: arrowX - left }} />}
      <header className={styles.band}>
        <span className={styles.bandGlyph} data-random={!view.tree || undefined}>
          {view.tree ? (
            <Glyph
              path={CLASS_GLYPHS[view.tree.cls]}
              size={phone ? 30 : 24}
              color="#fff6e4"
              strokeWidth={2.4}
            />
          ) : (
            '?'
          )}
        </span>
        <span className={styles.bandWords}>
          <span className={`${parch.pix} ${styles.kicker}`}>{pathKicker(view, name)}</span>
          <b className={styles.title}>{pathTitle(view)}</b>
        </span>
        {phone && (
          <button
            type="button"
            className={styles.x}
            aria-label="Close"
            data-sound="cancel"
            onClick={onClose}
          >
            <Icon name="x" size={22} strokeWidth={2.6} />
          </button>
        )}
      </header>
      <div className={styles.body}>{body}</div>
    </div>
  );
  if (!phone) return pop;
  return (
    <div
      className={styles.dim}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      data-path-dim
    >
      {pop}
    </div>
  );
}
