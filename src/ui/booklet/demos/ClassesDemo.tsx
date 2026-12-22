/**
 * Classes (78-the-booklet.md, section 6.1, `classes`): a chip for each of the
 * 20 classes in its color, in CLASS_NAMES order. A tap shows its line (the
 * page's demo lines) and the portraits of the roster hikers with a path of
 * that class, at most 8, then `+N more`. Hikers this pass hasn't opened are
 * dimmed (the pass is only read).
 */
import { useState, type CSSProperties } from 'react';
import { BOOK_PAGES } from '../../../content/booklet/pages';
import { CLASS_COLORS, CLASS_NAMES } from '../../../content/classes';
import { lockOf } from '../../../content/hikerLocks';
import { ROSTER } from '../../../content/roster';
import type { ClassId } from '../../../engine/types';
import { usePasses } from '../../app/gameStore';
import { debugEnabled } from '../../debug/debugEnabled';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { inkOn } from '../../select/teamColors';
import { DemoColumn, DemoLine } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

/** At most this many portraits, then `+N more` (6.1). */
/** Hikers shown before “+N more”: two rows, or one on a phone. */
const MAX_SHOWN = { computer: 8, phone: 4 };

const CLASS_IDS = Object.keys(CLASS_NAMES) as ClassId[];

/** The class lines from the page's `- **Name:** line.` bullets. */
function classLines(): ReadonlyMap<string, string> {
  const text = BOOK_PAGES.find((p) => p.demo === 'classes')?.demoLines ?? '';
  return new Map(
    [...text.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map((m) => [m[1]!, m[2]!] as const),
  );
}

const CLASS_LINES = classLines();

export function ClassesDemo({ phone }: DemoProps) {
  const [picked, setPicked] = useState<ClassId | null>(null);
  const unlocked = usePasses().active?.record.unlocked;
  const dev = debugEnabled();
  const who = picked
    ? ROSTER.filter((h) => !h.wip && h.classes?.includes(picked)).map((h) => ({
        id: h.id,
        name: h.name,
        locked: lockOf(h.id, unlocked ?? [], dev) !== 'open',
      }))
    : [];
  // Open hikers first, so the ones you can pick show before the cut.
  const ordered = [...who.filter((h) => !h.locked), ...who.filter((h) => h.locked)];
  const size = phone ? 40 : 52;
  const shown = phone ? MAX_SHOWN.phone : MAX_SHOWN.computer;
  return (
    <DemoColumn phone={phone}>
      <div className={`${styles.chips} ${styles.classChips}`} role="group" aria-label="Classes">
        {CLASS_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            style={
              { '--c': CLASS_COLORS[id], '--chip-ink': inkOn(CLASS_COLORS[id]) } as CSSProperties
            }
            data-on={picked === id || undefined}
            aria-pressed={picked === id}
            onClick={() => setPicked(id)}
          >
            {CLASS_NAMES[id].toUpperCase()}
          </button>
        ))}
      </div>
      <DemoLine>
        {picked ? (
          <>
            <b>{CLASS_NAMES[picked]}:</b> {CLASS_LINES.get(CLASS_NAMES[picked])}
          </>
        ) : (
          'Tap a class.'
        )}
      </DemoLine>
      {picked && (
        <div
          className={styles.portraits}
          style={{ '--c': CLASS_COLORS[picked] } as CSSProperties}
          aria-label={`Hikers who are ${CLASS_NAMES[picked]}s`}
        >
          {ordered.slice(0, shown).map((h) => (
            <span key={h.id} className={styles.who} data-locked={h.locked || undefined}>
              <span className={styles.portraitWrap}>
                <HikerPortrait
                  hikerId={h.id}
                  view="face"
                  aspect={1}
                  art="list"
                  small
                  foil={null}
                  style={{ width: size, height: size, borderRadius: '50%' }}
                />
              </span>
              <span className={styles.whoName}>{h.locked ? `${h.name} · locked` : h.name}</span>
            </span>
          ))}
          {ordered.length > shown && (
            <span className={styles.more}>+{ordered.length - shown} more</span>
          )}
          {!ordered.length && <span className={styles.more}>No hikers yet.</span>}
        </div>
      )}
    </DemoColumn>
  );
}
