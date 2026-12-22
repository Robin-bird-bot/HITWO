/**
 * The Summit (81-booklet-second-edition.md, section 7, `score`): the real
 * score board, still, for two made-up finished hikes. The letters are the
 * engine's own (`scoreHike`), so they always follow the game's score.
 */
import { useState } from 'react';
import { DIFFICULTY } from '../../../config/difficulty';
import { ScoreBoard } from '../../summit/SafeBoard';
import summit from '../../summit/SummitScreen.module.css';
import { DemoButton, DemoButtons, DemoColumn, Scaled } from './DemoParts';
import { EXAMPLES, scoreCard, type ExampleId } from './exampleHikes';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

/** The board's own size (SummitScreen.module.css), with its frame. */
const BOARD = { w: 836, h: 612 };

export function ScoreDemo({ phone }: DemoProps) {
  const [shown, setShown] = useState<ExampleId>('good');
  const card = scoreCard(shown);
  const { name } = DIFFICULTY[EXAMPLES[shown].level];
  return (
    <DemoColumn phone={phone} side="fit">
      <DemoButtons>
        {(['good', 'rough'] as const).map((id) => (
          <DemoButton key={id} on={shown === id} onClick={() => setShown(id)}>
            {EXAMPLES[id].name}
          </DemoButton>
        ))}
      </DemoButtons>
      <Scaled
        width={BOARD.w}
        height={BOARD.h}
        scale={phone ? 0.59 : 0.548}
        className={styles.sideMain}
      >
        <div key={shown} className={`${summit.screen} ${styles.scoreBoard}`} data-safe="">
          <ScoreBoard card={card} difficulty={name.toUpperCase()} />
        </div>
      </Scaled>
    </DemoColumn>
  );
}
