/**
 * What the day pill's weather pop-up says (35-ui-overhaul.md, section 2):
 * today's weather, how long it lasts, what it brings, and the next 3 days.
 * The booklet's Weather page shows the same (81, section 7).
 */
import { WEATHERS } from '../../content/weather';
import type { GameState } from '../../engine';
import { smogHere } from '../../engine/smog';
import { Icon } from '../icons/Icon';
import styles from '../simple/Simple.module.css';
import { SmogBadge } from './SmogBadge';
import { WEATHER_COLOR, WEATHER_ICON, weatherNote } from './weatherLook';

export function Forecast({ state }: { state: GameState }) {
  const today = WEATHERS[state.weather.today];
  return (
    <>
      <span className={styles.infoTitle} data-drag-handle>
        {today.title.toUpperCase()}
      </span>
      <span className={styles.info}>{weatherNote(state)}.</span>
      {today.node && <span className={styles.info}>{today.line}</span>}
      <div className={styles.forecast} aria-label="The next 3 days">
        {state.weather.ahead.slice(0, 3).map((w, i) => (
          <div key={i} className={styles.forecastDay} title={WEATHERS[w].title}>
            <Icon name={WEATHER_ICON[w]} size={16} color={WEATHER_COLOR[w]} />
            <span>D{state.day + i + 1}</span>
            {smogHere(state) && <SmogBadge />}
          </div>
        ))}
      </div>
    </>
  );
}
