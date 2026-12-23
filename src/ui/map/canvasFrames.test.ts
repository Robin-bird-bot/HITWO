/**
 * The map's water and weather canvases (68-hike-lag-and-crashes.md, sections
 * 3 and 6): [15] frames a second with Lighter effects on, else [30]; the
 * weather has a cap now too; and both stop while a window, the reveal or a
 * pop-up covers the map, keeping their last frame.
 */
import { describe, expect, it } from 'vitest';
import { MAP_STYLE } from '../../config/mapStyle';
import { canvasFps, frameCap, weatherRuns, weatherSteps } from './canvasFrames';
import waterSource from './water/MapWater.tsx?raw';
import weatherSource from './weather/MapWeather.tsx?raw';
import gameScreenSource from '../game/GameScreen.tsx?raw';

describe('68 §3: how often the canvases redraw', () => {
  it('Lighter effects: 15 frames a second; otherwise 30 (the water and the weather)', () => {
    expect(canvasFps('water', true)).toBe(15);
    expect(canvasFps('water', false)).toBe(30);
    expect(canvasFps('weather', true)).toBe(15);
    expect(canvasFps('weather', false)).toBe(30);
    expect(MAP_STYLE.water.fps).toBe(30);
    expect(MAP_STYLE.water.lighterFps).toBe(15);
  });

  it('a cap lets through at most that many frames a second', () => {
    const count = (fps: number) => {
      const cap = frameCap(fps);
      let n = 0;
      // A second of 60 Hz frames.
      for (let i = 0; i < 60; i++) if (cap.due(1000 + (i * 1000) / 60)) n++;
      return n;
    };
    expect(count(30)).toBe(30);
    expect(count(15)).toBe(15);
    expect(frameCap(30).due(0)).toBe(true);
    // A frame a hair early still counts; one well early doesn't.
    const cap = frameCap(30);
    cap.due(0);
    expect(cap.due(32.9)).toBe(true);
    expect(cap.due(32.9 + 16.7)).toBe(false);
  });

  it('both canvases use the cap, by the Lighter setting', () => {
    expect(waterSource).toContain("const fps = canvasFps('water', useLighter());");
    expect(waterSource).toMatch(/if \(document\.hidden \|\| !cap\.due\(now\)\) return;/);
    expect(weatherSource).toContain("const fps = canvasFps('weather', useLighter());");
    expect(weatherSource).toMatch(/if \(!live\.current\.cap\.due\(now\)\) \{/);
  });

  it('a slower frame moves the weather as far, in small steps', () => {
    const steps = weatherSteps(1 / 15);
    expect(steps.reduce((a, b) => a + b, 0)).toBeCloseTo(1 / 15, 9);
    for (const dt of steps) expect(dt).toBeLessThanOrEqual(MAP_STYLE.weather.maxStepSec);
    // After a long gap, only so far.
    expect(weatherSteps(10).reduce((a, b) => a + b, 0)).toBeCloseTo(MAP_STYLE.weather.maxGapSec, 9);
    expect(weatherSteps(0)).toEqual([]);
  });
});

describe('68 §3: covered, both canvases stop', () => {
  it('the weather’s loop doesn’t run while paused (nor under reduced motion, nor idle)', () => {
    expect(weatherRuns({ paused: false, reduced: false, idle: false })).toBe(true);
    expect(weatherRuns({ paused: true, reduced: false, idle: false })).toBe(false);
    expect(weatherRuns({ paused: false, reduced: true, idle: false })).toBe(false);
    expect(weatherRuns({ paused: false, reduced: false, idle: true })).toBe(false);
    // It stops on its last frame when paused, and goes on when uncovered.
    expect(weatherSource).toMatch(/paused\?: boolean;/);
    expect(weatherSource).toMatch(/if \(paused\) stop\(\);/);
    expect(weatherSource).toMatch(
      /if \(!weatherRuns\(\{ paused: live\.current\.paused, reduced: false, idle: s\.idle \}\)\) \{/,
    );
  });

  it('the water already pauses; the game screen pauses both whenever the map is covered', () => {
    expect(waterSource).toMatch(/if \(off \|\| paused\) return;/);
    // Covered: a window, the reveal, a pop-up, a big screen, the loading screen (the widest hold),
    // and since spec 75 the station, a minigame and the night recap (mapCover.test.ts).
    expect(gameScreenSource).toMatch(/const cover = mapCover\(\{\s*injuryHold,/);
    expect(gameScreenSource).toContain('const mapCovered = cover.paused;');
    expect(gameScreenSource).toMatch(
      /const injuryHold =\s*mainWindow \|\|\s*revealShows \|\|\s*monsterBusy \|\|\s*!!passed \|\|/,
    );
    expect(gameScreenSource).toMatch(/const mainWindow =\s*windowOpen \|\|/);
    expect(gameScreenSource).toMatch(/!!loadingBiome \|\|/);
    const pausedBy = gameScreenSource.match(/paused: mapCovered,/g) ?? [];
    expect(pausedBy).toHaveLength(2);
  });

  it('twice in a row on a challenge: water and weather off until it has been played', () => {
    expect(gameScreenSource).toContain("level: heavyOff ? 'off' : weatherEffects,");
    expect(gameScreenSource).toMatch(/const weatherOn =[^;]*!heavyOff;/);
    expect(gameScreenSource).toMatch(
      /useEffect\(\(\) => \{\s*if \(crashed && !state\.challenge\) busyGuard\.end\(\);\s*\}, \[crashed, state\.challenge\]\);/,
    );
  });
});
