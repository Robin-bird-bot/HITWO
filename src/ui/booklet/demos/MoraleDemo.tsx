/**
 * Morale (81-booklet-second-edition.md, section 7, `morale`; mock-up
 * docs/mockups/dec21e/booklet2-morale.png): Wyatt's real Morale bar with −
 * and +, and under it what it does, live from the engine: his Luck, how many
 * cards come up Empty, a craft's Quality and the night events' chance. Then
 * his morale type and its rule.
 */
import { BALANCE } from '../../../config/balance';
import { MORALE_TYPES, moraleRule } from '../../../content/moraleTypes';
import { emptyChance, moraleLuck, qualityOdds } from '../../../engine';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { StatBar } from '../../panels/StatBar';
import { MoraleTypeMark } from '../../trails/MoraleTypeMark';
import { nightPoints, oneIn, signed } from './demoWords';
import { DemoButton, DemoButtons, DemoColumn, DemoFact, DemoFacts, Stepper } from './DemoParts';
import { demoHiker, trailGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** The five Quality lights' colors, low to high (the mock-up's). */
const QUALITY_COLORS = ['#b9a58a', '#b9a58a', '#8d62c4', '#5c8f5a', '#3f9063'] as const;

export function MoraleDemo({ phone }: DemoProps) {
  const game = useDemoGame(trailGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const m = wyatt.stats.morale;
  const luck = moraleLuck(m);
  const odds = qualityOdds(luck);
  const points = nightPoints(m);
  const type = wyatt.moraleType ? MORALE_TYPES[wyatt.moraleType] : undefined;
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.moraleCard}>
        <HikerPortrait
          hikerId="wyatt"
          view="face"
          aspect={1}
          art="list"
          small
          foil={null}
          style={{ width: phone ? 40 : 52, height: phone ? 40 : 52, borderRadius: 8 }}
        />
        <div className={styles.moraleBar}>
          <span className={styles.factHead}>MORALE</span>
          <div className={styles.darkBar}>
            <StatBar stat="morale" value={m} showNumber size="regular" />
          </div>
        </div>
        <Stepper
          name="Morale"
          onStep={(delta) =>
            game.dispatch({
              type: 'debug',
              op: { kind: 'changeStat', hikerId: 'wyatt', stat: 'morale', delta },
            })
          }
          canLess={m > BALANCE.stats.min}
          canMore={m < BALANCE.stats.max}
        />
      </div>
      <DemoFacts>
        <DemoFact color={luck > 0 ? '#3f9063' : luck < 0 ? '#b7332f' : '#6b5d52'} head="LUCK">
          <div className={styles.luckRow}>
            <span className={styles.big}>{signed(luck)}</span>
            {/* The name the game gives this Luck where it lists it. */}
            {luck !== 0 && (
              <span className={styles.toneChip} data-low={luck < 0 || undefined}>
                {luck > 0 ? 'High Morale' : 'Low Morale'}
              </span>
            )}
          </div>
        </DemoFact>
        <DemoFact color="#6b5d52" head="EMPTY CARDS">
          <p>
            <b>about {oneIn(emptyChance(BALANCE.abundance.max, luck))}</b>
          </p>
          <p className={styles.small}>at full Abundance</p>
        </DemoFact>
      </DemoFacts>
      <DemoFact head="CRAFT QUALITY">
        <div className={styles.odds}>
          {odds.map((p, i) => (
            <span key={i} className={styles.odd}>
              <span className={styles.oddRoom}>
                <span
                  className={styles.oddBar}
                  style={{ height: `${p * 2}%`, background: QUALITY_COLORS[i] }}
                />
              </span>
              <span>
                Q{i + 1} · {Math.round(p)}%
              </span>
            </span>
          ))}
        </div>
      </DemoFact>
      <DemoFact>
        <p>
          <span className={styles.factHead}>NIGHT EVENTS</span>{' '}
          {points ? `+${points} points to be found` : '—'}
        </p>
      </DemoFact>
      {type && (
        <div className={styles.moraleType}>
          <span className={styles.typeChip}>
            <MoraleTypeMark type={type.id} size={16} />
            {type.name.toUpperCase()}
          </span>
          <span>{moraleRule(type)}</span>
        </div>
      )}
      <DemoButtons>
        <DemoButton onClick={game.reset}>RESET</DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
