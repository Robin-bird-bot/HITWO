import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import { LIGHTER_SETTING } from './device';
import {
  ACTIONS_SETTING,
  CRAFTING_LOOK_SETTING,
  INJURY_FLASH_SETTING,
  LOADING_LOOK_SETTING,
  LOOK_SETTINGS,
  lookInEffect,
  NIGHT_LIGHT_SETTING,
  WEATHER_EFFECTS_SETTING,
  SCAVENGE_REVEAL_SETTING,
  TRAIL_MAP_LOOK_SETTING,
  useLook,
  useWeatherEffects,
} from './lookSettings';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

describe('the four look settings (35-ui-overhaul.md, section 1)', () => {
  it('start at Wyatt’s defaults', () => {
    const empty = storage({});
    expect(ACTIONS_SETTING.read(empty)).toBe('wheel');
    expect(SCAVENGE_REVEAL_SETTING.read(empty)).toBe('deal');
    expect(CRAFTING_LOOK_SETTING.read(empty)).toBe('paper');
    expect(LOADING_LOOK_SETTING.read(empty)).toBe('runner');
    expect(NIGHT_LIGHT_SETTING.read(empty)).toBe('lanterns');
    expect(TRAIL_MAP_LOOK_SETTING.read(empty)).toBe('painted');
    expect(INJURY_FLASH_SETTING.read(empty)).toBe('on');
  });

  it('read what was stored, and fall back on a bad value', () => {
    const values: Record<string, string> = {};
    const s = storage(values);
    ACTIONS_SETTING.write(s, 'grid');
    SCAVENGE_REVEAL_SETTING.write(s, 'brush');
    CRAFTING_LOOK_SETTING.write(s, 'trailmate');
    LOADING_LOOK_SETTING.write(s, 'nodeWheel');
    expect(ACTIONS_SETTING.read(s)).toBe('grid');
    expect(SCAVENGE_REVEAL_SETTING.read(s)).toBe('brush');
    expect(CRAFTING_LOOK_SETTING.read(s)).toBe('trailmate');
    expect(LOADING_LOOK_SETTING.read(s)).toBe('nodeWheel');
    for (const look of LOOK_SETTINGS) {
      values[look.setting.key] = 'sideways';
      expect(look.setting.read(s)).toBe(look.choices[0]?.id);
    }
  });

  it('each have their own key and their choices (Night light, Weather effects and Trail map look have three)', () => {
    expect(new Set(LOOK_SETTINGS.map((l) => l.setting.key)).size).toBe(LOOK_SETTINGS.length);
    // Weather effects joined in Phase 12d (41-phase-12d.md, section 6), and the
    // Trail map look with How Hard? (54-difficulty-storm-and-food.md, section 5.3).
    // The Injury flash joined on Dec 10 (59-injuries-slots-and-black-diamond.md, section 1).
    expect(LOOK_SETTINGS).toHaveLength(8);
    for (const l of LOOK_SETTINGS) {
      const three =
        l.setting === NIGHT_LIGHT_SETTING ||
        l.setting === WEATHER_EFFECTS_SETTING ||
        l.setting === TRAIL_MAP_LOOK_SETTING;
      expect(l.choices).toHaveLength(three ? 3 : 2);
    }
  });
});

describe('68 §3: Weather effects with Lighter effects on', () => {
  const weather = LOOK_SETTINGS.find((l) => l.setting === WEATHER_EFFECTS_SETTING)!;

  it('nothing picked: Light with Lighter effects on, Full with it off; a pick wins either way', () => {
    expect(lookInEffect(weather, undefined, true)).toBe('light');
    expect(lookInEffect(weather, undefined, false)).toBe('full');
    for (const pick of ['full', 'light', 'off'] as const) {
      expect(lookInEffect(weather, pick, true)).toBe(pick);
      expect(lookInEffect(weather, pick, false)).toBe(pick);
    }
  });

  it('the other looks keep their usual default', () => {
    for (const look of LOOK_SETTINGS) {
      if (look === weather) continue;
      expect(lookInEffect(look, undefined, true)).toBe(look.setting.fallback);
    }
  });

  it('knows a pick from nothing stored, and keeps the stored words as they were', () => {
    const values: Record<string, string> = {};
    const s = storage(values);
    // Nothing stored (and no window here): no pick yet.
    expect(WEATHER_EFFECTS_SETTING.stored()).toBeUndefined();
    expect(WEATHER_EFFECTS_SETTING.get()).toBe('full');
    WEATHER_EFFECTS_SETTING.write(s, 'full');
    expect(values['hike-in-the-woods/weather-effects']).toBe('full');
  });

  it('in Settings and on the map: the value in effect, and picking FULL still works', () => {
    const Probe = () => {
      const row = useLook(weather);
      const map = useWeatherEffects();
      return createElement('i', { 'data-row': row, 'data-map': map });
    };
    const draw = () => renderToStaticMarkup(createElement(Probe));
    expect(draw()).toBe('<i data-row="full" data-map="full"></i>');
    LIGHTER_SETTING.set('on');
    expect(draw()).toBe('<i data-row="light" data-map="light"></i>');
    WEATHER_EFFECTS_SETTING.set('full');
    expect(WEATHER_EFFECTS_SETTING.stored()).toBe('full');
    expect(draw()).toBe('<i data-row="full" data-map="full"></i>');
    LIGHTER_SETTING.set('off');
    WEATHER_EFFECTS_SETTING.set('off');
    expect(draw()).toBe('<i data-row="off" data-map="off"></i>');
  });
});
