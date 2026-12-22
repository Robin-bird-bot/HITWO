/**
 * How to Play (81-booklet-second-edition.md, section 7, `day`): the top
 * bar's real day bar, three hikers' real frames with an ACT chip each, and
 * the real End button. Once all three have acted, the big gold button shows,
 * as in a hike; either one moves the day on. The demo's hike has its night
 * events off.
 */
import { EndButton } from '../../panels/TurnPanel';
import { DayBar } from '../../panels/TopBar';
import { PartyFrame } from '../../panels/PartyFrames';
import { NextStepButton } from '../../game/NextStepButton';
import { nextStep } from '../../game/nextStep';
import { DemoButton, DemoButtons, DemoColumn, Scaled } from './DemoParts';
import { dayGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

export function DayDemo({ phone }: DemoProps) {
  const game = useDemoGame(dayGame);
  const { state } = game;
  const end = () => game.dispatch({ type: 'endPhase' });
  const frame = phone ? 0.5 : 0.74;
  return (
    <DemoColumn phone={phone}>
      {/* The day bar as it sits at the top of a hike; its pop-outs stay shut here. */}
      <Scaled width={580} height={50} scale={phone ? 0.58 : 0.8} className={styles.dayBar} still>
        <div className={styles.dayBarAt}>
          <DayBar state={state} />
        </div>
      </Scaled>
      <div className={styles.dayMain}>
        <div className={styles.dayParty}>
          {state.hikers.map((h) => (
            <div key={h.id} className={styles.dayHiker}>
              <Scaled width={306} height={112} scale={frame}>
                <PartyFrame state={state} hikerId={h.id} />
              </Scaled>
              <DemoButton
                disabled={h.acted}
                label={`${h.name} acts`}
                onClick={() => game.dispatch({ type: 'debug', op: { kind: 'act', hikerId: h.id } })}
              >
                {h.acted ? 'ACTED' : 'ACT'}
              </DemoButton>
            </div>
          ))}
        </div>
        {/* As in a hike: at the right, below everything (here, above the page's bear). */}
        <div className={styles.endSpot}>
          <EndButton state={state} onEndPhase={end} />
        </div>
      </div>
      <div className={styles.nextSpot}>
        <NextStepButton
          next={nextStep(state)}
          covered={false}
          auto={false}
          onPress={end}
          phone={phone}
        />
      </div>
      <DemoButtons>
        <DemoButton onClick={game.reset}>RESET</DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
