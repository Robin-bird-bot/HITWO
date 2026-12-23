/**
 * The Paths window (41-phase-12d.md, section 2; docs/mockups/phase-12d/
 * hiker-paths-window.png): a hiker's Skill Trails from the select screen,
 * look only. The same trails as on the hike (paths, steps, levels, gates
 * and party levels), with no points and nothing to buy.
 *
 * The hiker's card sits on the left; ← and → (the buttons or the keys) go to
 * the previous and next hiker in the list's order; Close, Esc or a click
 * outside shuts it.
 */
import { useEffect, useRef } from 'react';
import { useOpenSound } from '../../audio/uiSounds';
import { cardFor } from '../hikers/cardData';
import { HikerCard } from '../hikers/HikerCard';
import { TrailsBody } from '../trails/SkillTrails';
import { fixedLines, previewView } from '../trails/trailsView';
import { useCoverBackground } from './background/cover';
import styles from './PathsWindow.module.css';

const WIN = { width: 1500, height: 860 };
const CARD_SCALE = 0.95;
/** The trails' part of the window, beside the card column. */
const TRAILS = { width: 1112, height: 716 };

export function PathsWindow({
  hikerId,
  order,
  onShow,
  onClose,
}: {
  hikerId: string;
  /** The hikers with paths, in the list's order. */
  order: readonly string[];
  onShow(hikerId: string): void;
  onClose(): void;
}) {
  useOpenSound('trails.open');
  // The swirl holds still behind the window (63-phone-patch.md, section 2).
  useCoverBackground(true);
  const data = cardFor(hikerId);
  const at = order.indexOf(hikerId);
  const prev = order.length > 1 ? order[(at - 1 + order.length) % order.length] : undefined;
  const next = order.length > 1 ? order[(at + 1) % order.length] : undefined;
  const latest = useRef({ prev, next, onShow, onClose });
  useEffect(() => {
    latest.current = { prev, next, onShow, onClose };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const l = latest.current;
      if (e.key === 'Escape') l.onClose();
      else if (e.key === 'ArrowLeft' && l.prev) l.onShow(l.prev);
      else if (e.key === 'ArrowRight' && l.next) l.onShow(l.next);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  if (!data) return null;
  const nameOf = (id: string | undefined) => (id ? (cardFor(id)?.name ?? id) : '');

  return (
    <div className={styles.veil} onClick={onClose}>
      <div
        className={styles.window}
        role="dialog"
        aria-modal="true"
        aria-label={`${data.name}’s Skill Trails`}
        style={WIN}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.left}>
          <HikerCard key={hikerId} hikerId={hikerId} scale={CARD_SCALE} side="front" />
          <div className={styles.nav}>
            <button
              type="button"
              className={styles.navButton}
              disabled={!prev}
              aria-label={`Previous hiker: ${nameOf(prev)}`}
              onClick={() => prev && onShow(prev)}
            >
              ← {nameOf(prev).toUpperCase()}
            </button>
            <button
              type="button"
              className={styles.navButton}
              disabled={!next}
              aria-label={`Next hiker: ${nameOf(next)}`}
              onClick={() => next && onShow(next)}
            >
              {nameOf(next).toUpperCase()} →
            </button>
          </div>
        </div>
        <div className={styles.right}>
          <header className={styles.head}>
            <div>
              <h2 className={styles.title}>{data.name}’s Skill Trails</h2>
              <p className={styles.sub}>
                Look only: points are spent on the hike, at night.
                {data.morale ? ` ${data.morale.name}: ${data.morale.rule}` : ''}
                {/* A plush's rules line (55-medium-fixes-caps-and-the-shop.md, section 27). */}
                {data.familyRule ? ` ${data.familyName}: ${data.familyRule}` : ''}
              </p>
            </div>
            <button type="button" className={styles.close} data-sound="cancel" onClick={onClose}>
              CLOSE
            </button>
          </header>
          <div className={styles.trails} style={TRAILS}>
            <TrailsBody
              key={hikerId}
              view={previewView(hikerId)}
              fixed={fixedLines(hikerId)}
              width={TRAILS.width}
              height={TRAILS.height}
              hikerName={data.name}
              lookOnly
            />
          </div>
        </div>
      </div>
    </div>
  );
}
