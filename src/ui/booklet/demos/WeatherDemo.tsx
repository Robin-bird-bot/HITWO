/**
 * Weather (81-booklet-second-edition.md, section 7, `weather`): the five
 * weathers in a row, each with the game's big icon, its name and its one
 * line. A tap opens the day bar's weather pop-up for it. Its icon plays again.
 * On the computer, today's (Clear) is open at the start.
 */
import { useState } from 'react';
import { WEATHER_IDS, WEATHERS } from '../../../content/weather';
import type { WeatherId } from '../../../engine';
import { Forecast } from '../../weather/Forecast';
import { WeatherIcon } from '../../weather/WeatherIcon';
import simple from '../../simple/Simple.module.css';
import { DemoColumn } from './DemoParts';
import { trailGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** "Rain: more River resources." → "More River resources." */
const lineOf = (id: WeatherId): string => {
  const line = WEATHERS[id].line.slice(WEATHERS[id].line.indexOf(':') + 1).trim();
  return line[0]!.toUpperCase() + line.slice(1);
};

export function WeatherDemo({ phone }: DemoProps) {
  const game = useDemoGame(trailGame);
  const [open, setOpen] = useState<{ id: WeatherId; n: number } | null>(
    phone ? null : { id: 'clear', n: 0 },
  );
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.weathers}>
        {WEATHER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.weather}
            data-on={open?.id === id || undefined}
            aria-pressed={open?.id === id}
            onClick={() => {
              game.dispatch({ type: 'debug', op: { kind: 'setWeather', weather: id } });
              setOpen((o) => ({ id, n: (o?.n ?? 0) + 1 }));
            }}
          >
            <WeatherIcon
              key={open?.id === id ? open.n : 'still'}
              weather={id}
              size={phone ? 56 : 84}
            />
            <b>{WEATHERS[id].name}</b>
            {!phone && <span>{lineOf(id)}</span>}
          </button>
        ))}
      </div>
      {open && (
        <div key={open.n} className={`${simple.popout} ${styles.forecast}`} role="status">
          <Forecast state={game.state} />
        </div>
      )}
    </DemoColumn>
  );
}
