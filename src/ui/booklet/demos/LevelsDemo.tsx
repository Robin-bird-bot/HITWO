/**
 * Difficulties (81-booklet-second-edition.md, section 7, `levels`): the four
 * real level buttons from How Hard?. A tap shows the level's facts from
 * `levelFacts` and `addedChallenges`, live. It opens with Easy picked. NORMAL
 * and FULL switch the hike's length where the level has both (Easy and
 * Medium), and the facts follow. Black Diamond shows its lock line when the
 * pass hasn't opened it (the pass is only read).
 */
import { useState, type CSSProperties } from 'react';
import {
  DIFFICULTY,
  DIFFICULTY_IDS,
  type DifficultyId,
  type HikeLength,
} from '../../../config/difficulty';
import { usePasses } from '../../app/gameStore';
import {
  addedChallenges,
  LENGTH_WORDS,
  LEVEL_LINES,
  levelFacts,
  levelOpen,
  lengthOn,
  ROMAN,
} from '../../levels/howHard';
import { LevelMark } from '../../levels/LevelMark';
import hard from '../../levels/HowHard.module.css';
import { Board, DemoButton, DemoButtons, DemoColumn } from './DemoParts';
import { hikeWords } from './demoWords';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

export function LevelsDemo({ phone }: DemoProps) {
  const [level, setLevel] = useState<DifficultyId>('easy');
  const [length, setLength] = useState<HikeLength>('normal');
  const record = usePasses().active?.record;
  const open = (id: DifficultyId) => !record || levelOpen(record, id);
  const facts = levelFacts(level);
  const added = addedChallenges(level);
  const on = lengthOn(level, length);
  return (
    <DemoColumn phone={phone} scroll>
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
      {facts.choosesLength && (
        <DemoButtons>
          {(['normal', 'full'] as const).map((l) => (
            <DemoButton key={l} on={on === l} label={LENGTH_WORDS[l]} onClick={() => setLength(l)}>
              {l.toUpperCase()}
            </DemoButton>
          ))}
        </DemoButtons>
      )}
      <div
        className={styles.facts}
        style={{ '--c': DIFFICULTY[level].color } as CSSProperties}
        aria-live="polite"
      >
        <h4>{DIFFICULTY[level].name}</h4>
        <p className={styles.factLine}>{LEVEL_LINES[level]}</p>
        <ul>
          <li>
            <b>The hike:</b> {hikeWords(level, on)}
          </li>
          <li>
            <b>Injuries allowed:</b> {facts.injuries || 'None'}. {facts.injuryLine}.
          </li>
          <li>
            <b>Challenges:</b> {facts.challengeWords}.
          </li>
          <li>
            <b>Starting tier:</b> Tier {ROMAN[facts.tier]}, {facts.tierLine}.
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
    </DemoColumn>
  );
}
