/**
 * Weather (Phase 10.6, docs/design/08-overhaul-plan.md, "Weather").
 *
 * - The day's weather comes from a forecast, on its own RNG stream: each
 *   weather lasts 1–3 days, then the next is drawn from the biome's odds
 *   (43-phase-12f.md, section 5: `BALANCE.biomes.weatherOdds`). At check-in
 *   the days past today are drawn again with the next biome's odds. A hike
 *   starts Clear.
 * - It changes at the start of a day.
 * - Its only effect is on scavenging (src/content/weather.ts and
 *   src/engine/scavenge/setup.ts). Nothing else: no conditions, no node changes.
 */
import { BALANCE } from '../config/balance';
import { endWeatherConditions } from './conditions';
import { pushEvent } from './log';
import { int, seedRng, weightedPick } from './rng';
import type { CustomRules, CustomWeather } from './custom';
import type { BiomeId, DailyState, GameState, WeatherId, WeatherState } from './types';

const W = BALANCE.weather;

/** A biome's weather odds (an unknown biome: the Meadow's). */
export const weatherOdds = (biome: BiomeId | undefined): Record<WeatherId, number> =>
  BALANCE.biomes.weatherOdds[biome ?? 'meadow'] ?? BALANCE.biomes.weatherOdds.meadow;

/**
 * A hike's weather rule: a Custom hike's (56-custom-black-diamond-and-shop.md,
 * section 9.4), `usual` (as the biome) when it has none, or a daily's Stormy
 * (74-stamps-daily-and-pass-and-play.md, section 4.5): the biome's weather
 * every day, never Clear.
 */
export type WeatherRule = CustomWeather | 'stormy';

/** The rule from a hike's Custom rules and daily. */
export const weatherRuleOf = (
  custom: Pick<CustomRules, 'weather'> | undefined,
  daily: Pick<DailyState, 'rules'> | undefined,
): WeatherRule => (daily?.rules.includes('stormy') ? 'stormy' : (custom?.weather ?? 'usual'));

export const weatherRule = (state: Pick<GameState, 'custom' | 'daily'>): WeatherRule =>
  weatherRuleOf(state.custom, state.daily);

/**
 * How many days a weather lasts, and which comes next, in this biome. A
 * Custom hike's rule (9.4): one weather always (`clear` too), or a new one
 * every day from the biome's odds (`daily`).
 */
export function nextSpell(
  w: WeatherState,
  biome?: BiomeId,
  rule: WeatherRule = 'usual',
): { weather: WeatherId; days: number } {
  const S = W.schedule;
  if (rule !== 'usual' && rule !== 'daily' && rule !== 'stormy') return { weather: rule, days: 1 };
  const all = Object.entries(weatherOdds(biome)) as [WeatherId, number][];
  // Stormy: the biome's weather without Clear (a biome with none: any but Clear).
  const stormy = all.filter(([id, weight]) => id !== 'clear' && weight > 0);
  const kinds =
    rule === 'stormy'
      ? stormy.length
        ? stormy
        : all.filter(([id]) => id !== 'clear').map(([id]): [WeatherId, number] => [id, 1])
      : all.filter(([, weight]) => weight > 0);
  const weather = weightedPick(
    w.rng,
    kinds.map(([item, weight]) => ({ item, weight })),
  );
  return { weather, days: rule === 'usual' ? int(w.rng, S.days.min, S.days.max) : 1 };
}

/** A new hike's weather: Clear to start, for as long as a spell lasts. */
export function freshWeather(
  seed: number,
  day = 1,
  biome?: BiomeId,
  rule: WeatherRule = 'usual',
): WeatherState {
  // One weather always (Custom, 56 section 9.4): that one from the first day.
  const fixed = rule !== 'usual' && rule !== 'daily' && rule !== 'stormy' ? rule : null;
  const w: WeatherState = {
    today: fixed ?? 'clear',
    since: day,
    ahead: [],
    rng: seedRng((seed ^ 0x5eedfa11) >>> 0),
  };
  // Stormy (74, section 4.5): bad weather from the first day too.
  if (rule === 'stormy') w.today = nextSpell(w, biome, rule).weather;
  // Clear to start, for a spell (a new weather every day: just the first day).
  const clear =
    fixed || rule !== 'usual' ? 1 : int(w.rng, W.schedule.days.min, W.schedule.days.max);
  for (let i = 1; i < clear; i++) w.ahead.push('clear');
  fillForecast(w, biome, rule);
  return w;
}

/** Tops up the days ahead with spells of this biome's weather (or a Custom hike's rule). */
export function fillForecast(w: WeatherState, biome?: BiomeId, rule?: WeatherRule): void {
  while (w.ahead.length < W.forecastDays) {
    const { weather, days } = nextSpell(w, biome, rule);
    for (let i = 0; i < days; i++) w.ahead.push(weather);
  }
}

/** How many days this weather lasts from today, as far as the forecast shows. */
export function weatherDaysLeft(w: WeatherState): number {
  let n = 1;
  for (const d of w.ahead) {
    if (d !== w.today) break;
    n += 1;
  }
  return n;
}

/**
 * The Weather App (was the Weather Totem): this weather starts today, Clear
 * included, and the cycle starts over: it lasts a fresh spell, then the
 * forecast is drawn anew. A held weather (debug) is let go.
 */
export function restartWeather(state: GameState, to: WeatherId): void {
  const w = state.weather;
  delete w.hold;
  if (to !== w.today) changeWeather(state, to);
  else w.since = state.day;
  const days = int(w.rng, W.schedule.days.min, W.schedule.days.max);
  w.ahead = Array.from({ length: Math.max(0, days - 1) }, () => to);
  fillForecast(w, state.section.biome, weatherRule(state));
}

/**
 * At check-in (43-phase-12f.md, section 5): the days past today are drawn
 * again with the next biome's odds, so the station's forecast is true. A held
 * weather (debug) keeps its days.
 */
export function redrawForecast(state: GameState, biome: BiomeId): void {
  const w = state.weather;
  if (w.hold) return;
  w.ahead = [];
  fillForecast(w, biome, weatherRule(state));
}

/** At the start of a day: tomorrow's weather becomes today's. */
export function advanceWeather(state: GameState): void {
  const w = state.weather;
  if (w.hold) return;
  const next = w.ahead.shift() ?? 'clear';
  fillForecast(w, state.section.biome, weatherRule(state));
  if (next !== w.today) changeWeather(state, next);
}

/**
 * A new weather starts today. Stacked conditions that last "until the weather
 * changes" (Shivering, Burning: from challenges and items now) end, as their
 * own rule says; the weather itself gives none.
 */
export function changeWeather(state: GameState, to: WeatherId): void {
  const from = state.weather.today;
  endWeatherConditions(state);
  state.weather.today = to;
  state.weather.since = state.day;
  pushEvent(state, { kind: 'weatherChanged', from, to, days: weatherDaysLeft(state.weather) });
}
