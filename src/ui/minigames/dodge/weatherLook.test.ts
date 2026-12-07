/**
 * Dodge's weather, passed along and drawn
 * (53-dec-7-fixes-games-and-dodge-weather.md, section 9; the words in
 * 53-game-text.md, "Dodge's weather"): a run passes the day's weather, the
 * Gallery's MORE SETTINGS picks it, each weather adds its rule line, and
 * the look: rain's sheen and puddles, snow's ice and snow patches, the wind
 * chip and streaks, the sun spots, and the chime.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { known } from '../../../audio/testManifest';
import { BALANCE } from '../../../config/balance';
import { fixtureGame, place, run } from '../../../engine/test/fixtures';
import type { GameState, WeatherId } from '../../../engine/types';
import { DODGE, defaultSettings } from '../../../minigames/catalog';
import { newDodge, type DodgeState } from '../../../minigames/dodge/logic';
import type { Tier } from '../../../minigames/dodge/types';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import type { MinigameSettings } from '../../../minigames/types';
import { popupFor } from '../../challenge/minigameOnTile';
import { moreSettings, tilePageSettings } from '../../gallery/gallery';
import { TILE_BY_KEY } from '../../../minigames/galleryTiles';
import { dodgeFrameSounds } from './dodgeSounds';
import { Dodge } from './Dodge';
import { Floor } from './Floor';
import { WindChip } from './WindChip';
import dodgeCss from './Dodge.module.css?raw';

const W = BALANCE.minigames.dodge.weather;
const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

const dodge = (weather: string, floor = 'auto', animal = 'bees') =>
  renderToStaticMarkup(
    createElement(Dodge, {
      settings: { ...defaultSettings(DODGE), animal, floor, weather, tier: 2 },
      hikers: HIKERS,
      seed: 5,
      onDone: () => {},
      still: true,
    }),
  );

const game = (extra: Partial<Parameters<typeof newDodge>[0]>, tier: Tier = 2): DodgeState =>
  newDodge({ animal: 'bees', tier, lengthSec: 99, ...extra }, ['finn'], 5);

const floor = (g: DodgeState, reduced = false) =>
  renderToStaticMarkup(createElement(Floor, { game: g, box: g.box, seed: 5, reduced }));

function opened(cardId: string, weather: WeatherId): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.weather.today = weather;
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L' } });
}

const rules = (s: MinigameSettings) => JSON.stringify(POPUPS.dodge!.rules(s));

describe('53 section 9: where the weather comes from', () => {
  it('in a run, Dodge gets the day’s weather; other games don’t', () => {
    for (const w of ['clear', 'rain', 'wind', 'snow', 'heatwave'] as const) {
      const s = opened('bee-attack', w);
      expect(popupFor(s, s.challenge!)!.settings?.weather).toBe(w);
    }
    const other = opened('rock-skipping', 'rain');
    expect(popupFor(other, other.challenge!)!.settings?.weather).toBeUndefined();
  });

  it('MORE SETTINGS has a Weather pick: CLEAR · RAIN · WIND · SNOW · HEAT WAVE', () => {
    const pick = DODGE.settings!.find((x) => x.id === 'weather');
    expect(pick && pick.kind === 'pick').toBe(true);
    if (!pick || pick.kind !== 'pick') return;
    expect(pick.label).toBe('Weather');
    expect(pick.options.map((o) => o.label).join(' · ')).toBe(
      'CLEAR · RAIN · WIND · SNOW · HEAT WAVE',
    );
    expect(pick.options.map((o) => o.id)).toEqual(['clear', 'rain', 'wind', 'snow', 'heatwave']);
    expect(pick.default).toBe('clear');
    // In the Gallery, for everyone, on every Dodge tile; clear to start.
    const bees = TILE_BY_KEY.get('bee-attack')!;
    expect(moreSettings(bees, false).map((s) => s.id)).toContain('weather');
    expect(tilePageSettings(bees, 1).weather).toBe('clear');
  });

  it('the pick reaches the game', () => {
    expect(dodge('rain')).toContain('data-rain');
    expect(dodge('clear')).not.toContain('data-rain');
    expect(dodge('snow')).toContain('data-patch="snow"');
    expect(dodge('wind')).toContain('data-wind="calm"');
    expect(dodge('heatwave')).toContain('data-sweat');
    for (const w of ['clear', 'auto', 'fog']) {
      const html = dodge(w);
      for (const mark of ['data-rain', 'data-patch', 'data-wind', 'data-sweat']) {
        expect(html, `${w} ${mark}`).not.toContain(mark);
      }
    }
  });
});

describe('53 section 9: the pop-up’s rule lines (the words)', () => {
  const LINES = {
    rain: 'Rain makes the floor slippery.',
    wind: 'Gusts push you around. Watch the arrow.',
    snow: 'Ice slides and snow slows you down.',
    heatwave: 'The heat slows you down. Step on a sun spot for a burst of speed.',
  };

  it('each weather adds its line; clear adds none', () => {
    for (const [w, words] of Object.entries(LINES)) {
      expect(rules({ tier: 1, animal: 'bees', weather: w })).toContain(words);
    }
    const clear = rules({ tier: 1, animal: 'bees', weather: 'clear' });
    for (const words of Object.values(LINES)) expect(clear).not.toContain(words);
  });

  it('weather on the floors (9.6): the lines follow what changes', () => {
    // Rain on ice or the hot floor: nothing changes, so no line.
    expect(rules({ tier: 1, animal: 'bees', floor: 'ice', weather: 'rain' })).not.toContain(
      LINES.rain,
    );
    expect(rules({ tier: 1, animal: 'snowgirl', weather: 'rain' })).not.toContain(LINES.rain);
    expect(rules({ tier: 1, animal: 'bees', floor: 'hot', weather: 'rain' })).not.toContain(
      LINES.rain,
    );
    // Rain on sand: both.
    const wetSand = rules({ tier: 1, animal: 'bees', floor: 'sand', weather: 'rain' });
    expect(wetSand).toContain('Sand slows you down.');
    expect(wetSand).toContain(LINES.rain);
    // Snow replaces the sand.
    const snowy = rules({ tier: 1, animal: 'bees', floor: 'sand', weather: 'snow' });
    expect(snowy).not.toContain('Sand slows you down.');
    expect(snowy).toContain(LINES.snow);
    // A heat wave on the hot floor: both.
    const hot = rules({ tier: 1, animal: 'bees', floor: 'hot', weather: 'heatwave' });
    expect(hot).toContain('Hot ground');
    expect(hot).toContain(LINES.heatwave);
  });
});

describe('53 section 9: the look', () => {
  it('rain: a faint diagonal sheen and a few puddles, under the sand', () => {
    const html = floor(game({ weather: 'rain', floor: 'sand' }));
    expect(html.split('data-rain').length - 1).toBe(1);
    expect(html.split('data-puddle').length - 1).toBe(W.rain.puddles);
    expect(html.indexOf('data-puddle')).toBeLessThan(html.indexOf('data-patch="sand"'));
    expect(dodgeCss).toMatch(/\.sheen \{[^}]*repeating-linear-gradient\(\s*115deg/);
  });

  it('snow: ice and snow patches, each one smooth shape; snow in its tile', () => {
    const g = game({ weather: 'snow' }, 4);
    const html = floor(g);
    expect(html).toContain(`data-patch="ice" data-cells="${W.snow.ice[4]}"`);
    expect(html).toContain(`data-patch="snow" data-cells="${W.snow.snow[4]}"`);
    expect(html).toContain('minigames/dodge/snow.png');
    expect(html).not.toContain('stroke=');
  });

  it('wind: the chip says CALM and goes grey in the lull, WIND and an arrow in a gust', () => {
    const chip = (phase: 'calm' | 'warn' | 'gust', time = 0, reduced = false) =>
      renderToStaticMarkup(
        createElement(WindChip, {
          wind: { phase, dir: 2, until: 99 },
          time,
          x: 160,
          bottom: 77,
          reduced,
        }),
      );
    expect(chip('calm')).toContain('>CALM<');
    expect(chip('calm')).not.toContain('<svg');
    expect(chip('gust')).toContain('WIND');
    expect(chip('gust')).toContain('rotate(90deg)');
    expect(dodgeCss).toMatch(/\.windChip\[data-wind='calm'\] \{[^}]*background: #8b9282/);
    // Just outside the box's top edge, centred under the attacker.
    expect(chip('gust')).toContain('left:160px;top:77px');
    expect(dodgeCss).toMatch(/\.windChip \{[^}]*translate\(-50%, calc\(-100% - 2\.5px\)\)/);
    // Before a gust, the new arrow blinks; under reduced motion it doesn't.
    const half = 1 / (W.wind.blinkPerSec * 2);
    expect(chip('warn', 0)).toContain('opacity:1');
    expect(chip('warn', half * 1.5)).toContain('opacity:0.15');
    expect(chip('warn', half * 1.5, true)).toContain('opacity:1');
  });

  it('wind: faint streaks drift with a gust, and stand still under reduced motion', () => {
    const g = game({ weather: 'wind' });
    expect(floor(g)).not.toContain('data-streak');
    const gust = { ...g, wind: { phase: 'gust' as const, dir: 0, until: 99 } };
    const a = floor({ ...gust, time: 3 });
    expect(a.split('data-streak').length - 1).toBe(W.wind.streaks);
    expect(floor({ ...gust, time: 3.1 })).not.toBe(a);
    expect(floor({ ...gust, time: 3 }, true)).toBe(floor({ ...gust, time: 3.1 }, true));
  });

  it('heat: sun spots on the floor, soft and golden, fading in; a glow that’s still under reduced motion', () => {
    const g = game({ weather: 'heatwave' });
    const sun = {
      ...g.sun!,
      spots: [{ id: 1, x: 0.25, y: 0.3, at: 4, until: 9 }],
    };
    const html = floor({ ...g, time: 4 + W.heat.spotFadeSec / 2, sun });
    expect(html).toContain('data-sun-spot');
    expect(html).toContain('opacity="0.5"');
    expect(html).toMatch(/class="[^"]*sunGlow/);
    expect(floor({ ...g, time: 6, sun }, true)).not.toMatch(/class="[^"]*sunGlow/);
    // A taken spot flashes as it goes.
    const taken = { ...sun, spots: [], taken: 1, last: { x: 120, y: 100, at: 6 } };
    expect(floor({ ...g, time: 6.1, sun: taken })).toContain('data-sun-flash');
    expect(floor({ ...g, time: 7, sun: taken })).not.toContain('data-sun-flash');
  });

  it('the chime when a sun spot is taken (not made yet)', () => {
    const frame = (taken: number) => ({
      time: 1,
      parts: [],
      rounds: [],
      over: false,
      sun: { taken },
    });
    expect(dodgeFrameSounds(frame(0), frame(1), -Infinity).sounds).toContain('mg.dodge.sunSpot');
    expect(dodgeFrameSounds(frame(1), frame(1), -Infinity).sounds).not.toContain(
      'mg.dodge.sunSpot',
    );
    expect(known('mg.dodge.sunSpot')).toBe(true);
  });
});
