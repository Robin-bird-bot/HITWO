/**
 * Difficulties (78-the-booklet.md, section 6.1, `levels`): the four real
 * level buttons from How Hard?. A tap shows the level's facts from
 * `levelFacts` and `addedChallenges`, live. Black Diamond shows its lock line
 * when the pass hasn't opened it (the pass is only read).
 */
import { useState, type CSSProperties } from 'react';
import { DIFFICULTY, DIFFICULTY_IDS, type DifficultyId } from '../../../config/difficulty';
import { usePasses } from '../../app/gameStore';
import { addedChallenges, LEVEL_LINES, levelFacts, levelOpen, ROMAN } from '../../levels/howHard';
import { LevelMark } from '../../levels/LevelMark';
import hard from '../../levels/HowHard.module.css';
import { Board, DemoColumn } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

export function LevelsDemo({ phone }: DemoProps) {
  const [level, setLevel] = useState<DifficultyId | null>(null);
  const record = usePasses().active?.record;
  const open = (id: DifficultyId) => !record || levelOpen(record, id);
  const facts = level ? levelFacts(level) : null;
  const added = level ? addedChallenges(level) : [];
  return (
    <DemoColumn phone={phone}>
      <div className={styles.levelsBoard}>
        <Board width={820} height={200}>
          <div className={styles.levelGrid} role="radiogroup" aria-label="Level">
            {DIFFICULTY_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={id === level}
                className={hard.level}
                style={{ '--c': DIFFICULTY[id].color } as CSSProperties}
                data-on={id === level || undefined}
                data-locked={!open(id) || undefined}
                onClick={() => setLevel(id)}
              >
                <span className={hard.mark}>
                  <LevelMark level={id} size={64} />
                </span>
                <span className={hard.name}>{DIFFICULTY[id].name}</span>
              </button>
            ))}
          </div>
        </Board>
      </div>
      {level && facts ? (
        <div className={styles.facts} style={{ '--c': DIFFICULTY[level].color } as CSSProperties}>
          <h4>{DIFFICULTY[level].name}</h4>
          <p className={styles.factLine}>{LEVEL_LINES[level]}</p>
          <ul>
            <li>
              <b>Injuries allowed:</b> {facts.injuries || 'None'}. {facts.injuryLine}
            </li>
            <li>
              <b>Challenges:</b> {facts.challengeWords}
            </li>
            <li>
              <b>Starting tier:</b> Tier {ROMAN[facts.tier]}. {facts.tierLine}
            </li>
            {facts.startLine && <li>{facts.startLine}</li>}
          </ul>
          {added.length > 0 && (
            <>
              <b className={styles.factHead}>ADDED CHALLENGES</b>
              <ul>
                {added.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
          {!open(level) && <p className={styles.factLock}>Opens after a summit on Hard.</p>}
        </div>
      ) : (
        <p className={styles.line}>Tap a level.</p>
      )}
    </DemoColumn>
  );
}
