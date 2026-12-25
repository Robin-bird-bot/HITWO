/**
 * Bars and Injuries (81-booklet-second-edition.md, section 7, `bars`; mock-up
 * docs/mockups/dec21e/booklet2-bars.png): Wyatt's real frame with − and + for
 * each bar. Each tap is the engine's own stat change, so its rules run: the
 * thresholds, and an injury at 0 with the real injury flash.
 */
import { BALANCE } from '../../../config/balance';
import { difficultyOf, injuryLimit, injuryRaiseTo } from '../../../config/difficulty';
import { STAT_NAMES, type GameState } from '../../../engine';
import { InjuryFlash } from '../../injury/InjuryFlash';
import { useInjuryFlashQueue } from '../../injury/useInjuryFlash';
import { BAR_COLOR, STAT_META } from '../../panels/hikerInfo';
import { PartyFrame } from '../../panels/PartyFrames';
import {
  DemoButton,
  DemoButtons,
  DemoColumn,
  DemoFact,
  DemoOverlay,
  Scaled,
  Stepper,
} from './DemoParts';
import { demoHiker, trailGame } from './demoState';
import { barLines } from './demoWords';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** Whether the last tap gave him an injury. */
const justHurt = (state: GameState): boolean => {
  const last = state.log.findLastIndex((e) => e.kind === 'injury');
  const drop = state.log.findLastIndex((e) => e.kind === 'stat' && e.cause === 'debug');
  return last >= 0 && last > drop;
};

export function BarsDemo({ phone }: DemoProps) {
  const game = useDemoGame(trailGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const flash = useInjuryFlashQueue(state, false);
  const out = wyatt.status !== 'active';
  const lines = barLines(state);
  const limit = injuryLimit(state);
  const line = injuryRaiseTo(state);
  const change = (stat: (typeof STAT_NAMES)[number], delta: number) =>
    game.dispatch({
      type: 'debug',
      op: { kind: 'changeStat', hikerId: 'wyatt', stat, delta },
    });
  const facts = (
    <>
      <DemoFact color={lines[0]!.name === 'Fine' ? '#4d9e79' : '#b7332f'}>
        {lines.map((l) => (
          <p key={l.name}>
            <b>{l.name}</b>
            {l.text ? `: ${l.text}` : '.'}
          </p>
        ))}
      </DemoFact>
      <DemoFact color="#2b2420">
        <p>
          <b>
            {wyatt.injuries} of {limit} injuries
          </b>{' '}
          ({difficultyOf(state).name}).
        </p>
        <p>
          {out
            ? 'Wyatt has passed out.'
            : justHurt(state)
              ? `Injury! Bars below ${line} go back up to ${line}.`
              : 'At 0 Energy or Appetite, he gains one.'}
        </p>
      </DemoFact>
    </>
  );
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.barsRow}>
        <Scaled width={306} height={112} scale={phone ? 0.66 : 0.86} open>
          <PartyFrame state={state} hikerId="wyatt" startOpen={!phone} />
        </Scaled>
        <div className={styles.barsSide}>
          <div className={styles.steppers}>
            {STAT_NAMES.map((stat) => (
              <Stepper
                key={stat}
                name={STAT_META[stat].label}
                icon={STAT_META[stat].icon}
                color={BAR_COLOR[stat]}
                onStep={(d) => change(stat, d)}
                canLess={!out && wyatt.stats[stat] > BALANCE.stats.min}
                canMore={!out && wyatt.stats[stat] < BALANCE.stats.max}
              />
            ))}
          </div>
          {!phone && facts}
        </div>
      </div>
      {phone && facts}
      <DemoButtons>
        <DemoButton onClick={game.reset}>RESET</DemoButton>
      </DemoButtons>
      {flash.group && (
        <DemoOverlay>
          <InjuryFlash state={state} group={flash.group} onEnd={flash.end} />
        </DemoOverlay>
      )}
    </DemoColumn>
  );
}
