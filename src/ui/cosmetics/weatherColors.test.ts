/**
 * The weather colors, Dec 11 (62-posters-covers-and-colors.md, section 5;
 * tests in section 7): Rain becomes Downpour, Thunderstorm is new right
 * after it, and Heat Wave becomes Mirage. Their data, their loops from
 * balance, their CSS (pasted from dec11-colors.css.txt), and their looks on
 * the Party Color flag, moving and still.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { PLAYER_COLORS, playerColor, type PlayerColorId } from '../../content/playerColors';
import { clothAt, flagColors } from './flagLook';
import { MOVING_FLAG_FPS, partyPixel } from './flagMotion';
import colorCss from './PlayerColor.module.css?raw';
import { colorBar } from './playerColorBar';

const C = BALANCE.cosmetics.colors;
const W = 12;
const H = 8;

/** A CSS color's brightness, 0 to 255 (`#rrggbb` or `rgb(r,g,b)`). */
function light(c: string): number {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  const [r, g, b] = hex
    ? [1, 2, 3].map((i) => parseInt(hex[i]!, 16))
    : (c.match(/\d+/g) ?? []).map(Number);
  return ((r ?? 0) + (g ?? 0) + (b ?? 0)) / 3;
}

/** The color over the whole flag at `t` (null: its still look). */
const cloth = (id: PlayerColorId, t: number | null): string[][] =>
  Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => partyPixel(playerColor(id), x, y, t ?? 0, t === null)),
  );

const mean = (rows: string[][]) =>
  rows.flat().reduce((n, c) => n + light(c), 0) / rows.flat().length;

/** A CSS rule's body. */
const rule = (selector: string): string => {
  const at = colorCss.indexOf(`${selector} {`);
  expect(at).toBeGreaterThan(-1);
  return colorCss.slice(at, colorCss.indexOf('\n}', at));
};

describe('62 §5.1–5.3 The data', () => {
  it('Thunderstorm right after Rain, at 4 prismatic, with its shade and keys', () => {
    const ids = PLAYER_COLORS.map((c) => c.id);
    expect(ids.slice(ids.indexOf('rain'), ids.indexOf('rain') + 3)).toEqual([
      'rain',
      'thunderstorm',
      'heatWave',
    ]);
    expect(playerColor('thunderstorm')).toEqual({
      id: 'thunderstorm',
      name: 'Thunderstorm',
      shade: '#31506F',
      look: 'thunderstorm',
      // A weather color: pulled harder toward its shade in minigames (76 §4.1).
      weather: true,
      keys: ['#1b2a3c', '#31506f', '#e4f0ff', '#4c7096', '#ffffff'],
    });
    expect(C.price.thunderstorm).toEqual({ prism: 4 });
  });

  it('Rain keeps its name and shade, with Downpour’s keys; Heat Wave keeps everything', () => {
    expect(playerColor('rain')).toMatchObject({
      name: 'Rain',
      shade: '#4E6E91',
      look: 'rain',
      keys: ['#24384f', '#3c5a7c', '#e4f0ff', '#587da3'],
    });
    expect(playerColor('heatWave')).toMatchObject({
      name: 'Heat Wave',
      shade: '#F0642A',
      look: 'heatwave',
      keys: ['#b8301a', '#f0642a', '#ffb347', '#ffd27a', '#f0642a'],
    });
  });
});

describe('62 §5.4 The timings, from balance', () => {
  it('the numbers', () => {
    expect(C.loopSec).toMatchObject({
      rain: 0.62,
      rainClouds: 9,
      thunderstorm: 0.5,
      thunderClouds: 12,
      thunderBolt: 5.5,
      heatwave: 1.6,
      heatwaveHaze: 1.3,
      heatwaveGlare: 7,
    });
  });

  it('colorVars: --loop, --loop2 (the clouds, or the haze) and --loop3 (the bolt, or the glare)', () => {
    const s = (n: number) => `${n}s`;
    expect(colorBar('rain').style).toEqual({
      '--loop': s(C.loopSec.rain),
      '--loop2': s(C.loopSec.rainClouds),
    });
    expect(colorBar('thunderstorm').style).toEqual({
      '--loop': s(C.loopSec.thunderstorm),
      '--loop2': s(C.loopSec.thunderClouds),
      '--loop3': s(C.loopSec.thunderBolt),
    });
    expect(colorBar('heatWave').style).toEqual({
      '--loop': s(C.loopSec.heatwave),
      '--loop2': s(C.loopSec.heatwaveHaze),
      '--loop3': s(C.loopSec.heatwaveGlare),
    });
    expect(colorBar('thunderstorm')['data-look']).toBe('thunderstorm');
  });
});

describe('62 §5.1–5.3 The CSS', () => {
  it('each look reads its loops, and its keyframes are in the same module', () => {
    const looks = {
      rain: { rain: '--loop', rainClouds: '--loop2' },
      thunderstorm: { thunder: '--loop', rainClouds: '--loop2', bolt: '--loop3' },
      heatwave: { heat: '--loop', glare: '--loop3', haze: '--loop2' },
    };
    for (const [look, anims] of Object.entries(looks)) {
      const body = rule(`.fill[data-look='${look}']`);
      for (const [kf, v] of Object.entries(anims)) {
        expect(body).toMatch(new RegExp(`${kf} var\\(${v}, [\\d.]+s\\)`));
        expect(colorCss).toContain(`@keyframes ${kf} {`);
      }
    }
    expect(colorCss).toContain('@property --cx {');
    expect(colorCss).toContain('@property --gx {');
  });

  it('Downpour’s three depths and a cloud; Mirage’s two depths of broken lines and the glare', () => {
    expect(rule(".fill[data-look='rain']").match(/url\("data:image\/svg\+xml,/g)).toHaveLength(4);
    expect(
      rule(".fill[data-look='thunderstorm']").match(/url\("data:image\/svg\+xml,/g),
    ).toHaveLength(3);
    const heat = rule(".fill[data-look='heatwave']");
    expect(heat.match(/stroke-dasharray/g)).toHaveLength(4);
    expect(heat).toContain('var(--gx, 30%)');
    // Today's slanted stripe is gone.
    expect(colorCss).not.toContain('rgba(205, 228, 255, 0.85) 9px 10.5px');
  });

  it('under reduced motion they hold still, like every animated color', () => {
    const reduced = colorCss.slice(colorCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.fill\[data-look\] \{\s*animation: none;/);
  });
});

describe('62 §5.5 The Party Color flag', () => {
  const ids = ['rain', 'thunderstorm', 'heatWave'] as const;

  it('each moves, and holds still under reduced motion', () => {
    for (const id of ids) {
      const colors = flagColors(null, playerColor(id).shade, id);
      expect(clothAt('partyColor', colors, 0.1)).not.toEqual(clothAt('partyColor', colors, 0.35));
      expect(cloth(id, 0.1)).not.toEqual(cloth(id, 0.35));
      expect(cloth(id, null)).toEqual(cloth(id, null));
      for (const [x, y] of [
        [0, 0],
        [5, 3],
        [11, 7],
      ] as const)
        expect(partyPixel(playerColor(id), x, y, 0, true)).toBe(
          partyPixel(playerColor(id), x, y, 9.3, true),
        );
    }
  });

  it('Rain: streaks of two speeds and two brightnesses over a darker top', () => {
    const still = cloth('rain', null);
    const seen = new Set(still.flat());
    expect(seen).toContain('#e4f0ff');
    expect(seen).toContain('#9fbfe0');
    const plain = (y: number) => still[y]!.filter((c) => c !== '#e4f0ff' && c !== '#9fbfe0');
    expect(light(plain(0)[0]!)).toBeLessThan(light(plain(7)[0]!));
    // A near streak runs three pixels; some far ones two.
    const runs = new Set<number>();
    for (const t of [0, 0.3, 0.7, 1.1])
      for (let x = 0; x < W; x++) {
        let run = 0;
        for (let y = 0; y < H; y++) {
          const c = cloth('rain', t)[y]![x]!;
          if (c === '#e4f0ff' || c === '#9fbfe0') run++;
          else {
            if (run && y - run > 0) runs.add(run);
            run = 0;
          }
        }
      }
    expect(runs).toContain(2);
    expect(runs).toContain(3);
  });

  it('Thunderstorm: darker than Rain, and at the bolt every pixel brightens for two frames', () => {
    expect(mean(cloth('thunderstorm', 1))).toBeLessThan(mean(cloth('rain', 1)));
    const loop = C.loopSec.thunderBolt;
    const frame = 1 / MOVING_FLAG_FPS;
    expect(C.flagBoltFrames).toBe(2);
    // The bolt is the last two frames of each loop.
    const before = cloth('thunderstorm', loop - 2.5 * frame);
    const flash = cloth('thunderstorm', loop - 1.5 * frame);
    const flash2 = cloth('thunderstorm', loop - 0.5 * frame);
    const after = cloth('thunderstorm', loop + 0.5 * frame);
    expect(mean(flash)).toBeGreaterThan(mean(before) + 40);
    expect(mean(flash2)).toBeGreaterThan(mean(after) + 40);
    // Every pixel: brighter than any pixel between the streaks ever is.
    for (const c of [...flash.flat(), ...flash2.flat()])
      expect(light(c)).toBeGreaterThan(light('#4c7096') + 20);
    // And again every loop.
    const again = cloth('thunderstorm', loop * 3 - 1.5 * frame);
    expect(mean(again)).toBeGreaterThan(mean(before) + 40);
    // Still: no flash.
    expect(mean(cloth('thunderstorm', null))).toBeLessThan(mean(flash) - 40);
  });

  it('Heat Wave: gold to red bands under broken lines that rise', () => {
    const still = cloth('heatWave', null);
    expect(still[0]).toContain('#ffd27a');
    expect(still[7]).toContain('#b8301a');
    const dashes = (rows: string[][]) =>
      rows.flat().filter((c) => c === '#fff3c4' || c === '#ffe08a').length;
    expect(dashes(still)).toBeGreaterThan(4);
    // Broken: no row is one whole line.
    for (const row of still) expect(row.every((c) => c === '#fff3c4')).toBe(false);
    expect(cloth('heatWave', 0.2)).not.toEqual(cloth('heatWave', 0.6));
  });
});
