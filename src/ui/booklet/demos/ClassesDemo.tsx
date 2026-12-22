/**
 * Classes (81-booklet-second-edition.md, section 7, `classes`; mock-up
 * docs/mockups/dec21e/booklet2-classes.png): a chip for each of the 20
 * classes, filled in its color with its icon, in CLASS_NAMES order. A tap
 * shows its line (the page's demo lines) and the roster hikers with a path of
 * that class, at most 6, then `+N more`. A hiker this pass hasn't unlocked is
 * a black silhouette named `?` (the pass is only read). It opens with Scout
 * picked (Claude's call).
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
import { Glyph } from '../../trails/classGlyphs';
import { CLASS_GLYPHS } from '../../trails/glyphPaths';
import { DemoColumn, DemoFact } from './DemoParts';
import type { DemoProps } from './index';
import demos from './Demos.module.css';
import styles from './HikerDemos.module.css';

/** Hikers shown before “+N more”: two rows of three, or one on a phone. */
const MAX_SHOWN = { computer: 6, phone: 3 };
/** A hiker's picture, wider than it's tall. */
const PICTURE_ASPECT = 1.9;

const CLASS_IDS = Object.keys(CLASS_NAMES) as ClassId[];

/** The class lines from the page's `- **Name:** line.` bullets. */
function classLines(): ReadonlyMap<string, string> {
  const text = BOOK_PAGES.find((p) => p.demo === 'classes')?.demoLines ?? '';
  return new Map(
    [...text.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map((m) => [m[1]!, m[2]!] as const),
  );
}

const CLASS_LINES = classLines();

/** What its hikers are called: SCOUTS, but not HARDYS. */
const groupName = (id: ClassId): string =>
  id === 'hardy' || id === 'support'
    ? `${CLASS_NAMES[id].toUpperCase()} HIKERS`
    : `${CLASS_NAMES[id].toUpperCase()}S`;

function ClassMark({ id, size }: { id: ClassId; size: number }) {
  return (
    <span className={styles.classMark} style={{ width: size, height: size }}>
      <Glyph path={CLASS_GLYPHS[id]} size={Math.round(size * 0.66)} strokeWidth={2.4} />
    </span>
  );
}

export function ClassesDemo({ phone }: DemoProps) {
  const [picked, setPicked] = useState<ClassId>('scout');
  const unlocked = usePasses().active?.record.unlocked;
  const dev = debugEnabled();
  const who = ROSTER.filter((h) => !h.wip && h.classes?.includes(picked)).map((h) => ({
    id: h.id,
    name: h.name,
    locked: lockOf(h.id, unlocked ?? [], dev) !== 'open',
  }));
  // Open hikers first, so the ones you can pick show before the cut.
  const ordered = [...who.filter((h) => !h.locked), ...who.filter((h) => h.locked)];
  const shown = phone ? MAX_SHOWN.phone : MAX_SHOWN.computer;
  const color = CLASS_COLORS[picked];
  return (
    <DemoColumn phone={phone}>
      <div
        className={`${demos.chips} ${demos.classChips} ${styles.classChips}`}
        role="group"
        aria-label="Classes"
      >
        {CLASS_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.classChip}
            style={{ '--c': CLASS_COLORS[id] } as CSSProperties}
            aria-pressed={picked === id}
            onClick={() => setPicked(id)}
          >
            <ClassMark id={id} size={22} />
            {CLASS_NAMES[id].toUpperCase()}
          </button>
        ))}
      </div>
      <DemoFact color={color}>
        <p>
          <b>{CLASS_NAMES[picked]}:</b> {CLASS_LINES.get(CLASS_NAMES[picked])}
        </p>
      </DemoFact>
      <div className={styles.classHead} style={{ '--c': color } as CSSProperties}>
        <ClassMark id={picked} size={24} />
        <b>{groupName(picked)}</b>
        {ordered.length > shown && <span>+{ordered.length - shown} more</span>}
      </div>
      <ul className={styles.classHikers} aria-label={`Hikers with a ${CLASS_NAMES[picked]} path`}>
        {ordered.slice(0, shown).map((h) => (
          <li key={h.id} data-locked={h.locked || undefined}>
            <HikerPortrait
              hikerId={h.id}
              view="strip"
              aspect={PICTURE_ASPECT}
              art="list"
              foil={null}
              backdrop={false}
              small
              className={styles.classPicture}
            />
            <b {...(h.locked ? { 'aria-label': 'A Locked hiker' } : {})}>
              {h.locked ? '?' : h.name}
            </b>
          </li>
        ))}
        {!ordered.length && <li data-none="">No hikers yet.</li>}
      </ul>
    </DemoColumn>
  );
}
