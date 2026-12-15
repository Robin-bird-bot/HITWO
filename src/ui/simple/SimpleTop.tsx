/**
 * Simple mode's top of the screen: small paper pills instead of cards.
 * Details (weather, the goal) open when clicked and close on click-away.
 * The biome pill went in the UI overhaul (35, section 2): the map's plaque
 * already says it.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { useStageSize } from '../stage/StageContext';
import { PHASES, type GameState, type Phase } from '../../engine';
import { Icon } from '../icons/Icon';
import { StormChip } from '../storm/StormChip';
import { AbundanceBar } from '../panels/AbundanceBar';
import { burnedHere } from '../panels/abundanceLook';
import type { IconName } from '../icons/paths';
import { Popout } from '../panels/Popout';
import { WEATHER_COLOR, WEATHER_ICON, weatherNote } from '../weather/weatherLook';
import { WEATHERS } from '../../content/weather';
import styles from './Simple.module.css';
import { smogHere, smogIn } from '../../engine/smog';
import { SmogBadge } from '../weather/SmogBadge';
import smogStyles from '../weather/SmogBadge.module.css';
import { dayWords } from '../perfection/dayWords';

const PHASE_ICON: Record<Phase, { icon: IconName; name: string }> = {
  morning: { icon: 'sunrise', name: 'Morning' },
  afternoon: { icon: 'sun', name: 'Afternoon' },
  night: { icon: 'moon', name: 'Night' },
};

const TOP = BALANCE.phone.hike.top;

/**
 * "DAY 2" with the three phase icons, and the weather as an icon you can click.
 * `phone`: the hike's phone layout (70-phone-hike.md, section 3), centred at
 * top 8, its weather pop-out under it.
 */
export function DayPill({ state, phone = false }: { state: GameState; phone?: boolean }) {
  const [weatherOpen, setWeatherOpen] = useState(false);
  const today = WEATHERS[state.weather.today];
  const buttonRef = useRef<HTMLButtonElement>(null);
  const stage = useStageSize();
  const middle = phone ? stage.width / 2 : 768;
  const edge = BALANCE.phone.layout.edgePx;
  return (
    <>
      <div
        className={`${styles.pill} ${styles.centered}`}
        data-tut="day-pill"
        data-phone={phone || undefined}
        style={phone ? { left: middle, top: edge, minWidth: TOP.dayWidth } : { left: 768, top: 16 }}
        aria-label={`Day ${state.day}, ${PHASE_ICON[state.phase].name}`}
      >
        <span className={styles.day}>{dayWords(state)}</span>
        {PHASES.map((p) => (
          <span
            key={p}
            className={`${styles.phaseIcon} ${smogStyles.host}`}
            data-current={p === state.phase}
            title={smogIn(state, p) ? `${PHASE_ICON[p].name} · smog` : PHASE_ICON[p].name}
            aria-current={p === state.phase ? 'step' : undefined}
          >
            <Icon name={PHASE_ICON[p].icon} size={phone ? 22 : 16} />
            {/* Smog on the afternoon and night (56, section 14.1). */}
            {smogIn(state, p) && <SmogBadge under />}
          </span>
        ))}
        <span className={styles.divider} />
        <button
          ref={buttonRef}
          type="button"
          className={styles.weatherButton}
          data-tut="weather"
          aria-label={`Weather: ${today.title.toLowerCase()}. Show the forecast`}
          aria-expanded={weatherOpen}
          onClick={() => setWeatherOpen((o) => !o)}
        >
          <Icon
            name={WEATHER_ICON[state.weather.today]}
            size={phone ? 22 : 18}
            color={WEATHER_COLOR[state.weather.today]}
          />
        </button>
        {/* The storm's chip, after the phases (54, section 6.4). */}
        {state.storm && <StormChip state={state} beside />}
      </div>
      {weatherOpen && (
        <Popout
          label="Weather"
          dragId="weather"
          className={styles.popout}
          style={{
            left: middle - 130,
            top: phone ? edge + TOP.height + BALANCE.phone.layout.gapPx : 112,
            width: 260,
          }}
          ignore={[buttonRef]}
          onClose={() => setWeatherOpen(false)}
        >
          <span className={styles.infoTitle} data-drag-handle>
            {today.title.toUpperCase()}
          </span>
          <span className={styles.info}>{weatherNote(state)}.</span>
          {[today].map(
            (e) =>
              e.node && (
                <span key={e.name} className={styles.info}>
                  {e.line}
                </span>
              ),
          )}
          <div className={styles.forecast} aria-label="The next 3 days">
            {state.weather.ahead.slice(0, 3).map((w, i) => (
              <div key={i} className={styles.forecastDay} title={WEATHERS[w].title}>
                <Icon name={WEATHER_ICON[w]} size={16} color={WEATHER_COLOR[w]} />
                <span>D{state.day + i + 1}</span>
                {smogHere(state) && <SmogBadge />}
              </div>
            ))}
          </div>
        </Popout>
      )}
    </>
  );
}

/** A small "GOAL" pill under the day; the party goal opens when clicked. */
export function GoalPill() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <div
        className={`${styles.pill} ${styles.centered} ${styles.goal}`}
        style={{ left: 768, top: 68 }}
      >
        <button
          ref={buttonRef}
          type="button"
          className={styles.pillButton}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="star" size={13} color="#CDA6EE" />
          GOAL · SOON
        </button>
      </div>
      {open && (
        <Popout
          label="Party goal"
          dragId="goal"
          className={styles.popout}
          style={{ left: 768 - 140, top: 110, width: 280 }}
          ignore={[buttonRef]}
          onClose={() => setOpen(false)}
        >
          <span className={styles.infoTitle} data-drag-handle>
            PARTY GOAL
          </span>
          <span className={styles.info}>
            Each section you’ll pick one party goal, shown here with its progress. Objectives arrive
            in a later update.
          </span>
        </Popout>
      )}
    </>
  );
}

/**
 * The Abundance bar (just the bar in Simple mode), then the party's caps.
 * `phone`: the hike's phone layout (70-phone-hike.md, section 3), its right
 * edge [114] in from the stage's.
 */
export function CapsPill({ state, phone = false }: { state: GameState; phone?: boolean }) {
  return (
    <div
      className={styles.pill}
      data-tut="caps-pill"
      data-phone={phone || undefined}
      style={
        phone
          ? { right: TOP.capsRightGap, top: BALANCE.phone.layout.edgePx, width: TOP.capsWidth }
          : { right: 80, top: 16 }
      }
    >
      <AbundanceBar
        level={state.abundance}
        showNumber={false}
        width={phone ? TOP.capsBar : 110}
        burned={burnedHere(state)}
      />
      <span className={styles.capsPart} title="Acorn caps: the party purse">
        <Icon name="acorn" size={phone ? 22 : 18} color="#D9A86A" />
        <span className={styles.capsCount}>{state.caps}</span>
      </span>
    </div>
  );
}
