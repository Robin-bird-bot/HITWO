import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import FRAGMENT_BODY from '../../../shaders/hiker-select-bg.frag?raw';
import SHOP_BODY from '../../../shaders/shop-bg.frag?raw';
import { shopShader } from '../../shop/shopShader';
import {
  BG_COLORS,
  BG_PRESETS,
  BG_FALLBACK,
  chunkCanvasSize,
  frameDue,
  FRAGMENT_SOURCE,
  hexToRgb,
  startBackground,
  startShader,
  UNIFORMS,
  VERTEX_SOURCE,
  type BackgroundEnv,
} from './backgroundGl';
import { backgroundCovered, coverBackground, onBackgroundCover } from './cover';
import backgroundCss from './SelectBackground.module.css?raw';
import { SelectBackground } from './SelectBackground';
import { fakeCanvas, fakeEnv, fakeGl } from './test/fakeGl';

const start = (
  gl: ReturnType<typeof fakeGl>,
  env: BackgroundEnv,
  size?: { w: number; h: number },
) => {
  const canvas = fakeCanvas(gl, size);
  const bg = startBackground(canvas as unknown as HTMLCanvasElement, env);
  return { canvas, bg };
};

describe('the shader', () => {
  it('gets the WebGL2 header in front of the file', () => {
    expect(
      FRAGMENT_SOURCE.startsWith('#version 300 es\nprecision highp float;\nout vec4 outColor;\n'),
    ).toBe(true);
    expect(FRAGMENT_SOURCE.endsWith(FRAGMENT_BODY)).toBe(true);
    expect(VERTEX_SOURCE.startsWith('#version 300 es\n')).toBe(true);
  });

  it('declares exactly the uniforms the screen sets', () => {
    const declared = [...FRAGMENT_BODY.matchAll(/^uniform \w+ (\w+);/gm)].map((m) => m[1]);
    expect(declared.sort()).toEqual([...UNIFORMS].sort());
    expect(FRAGMENT_BODY).toContain('void main()');
    expect(FRAGMENT_BODY).toContain('outColor =');
  });

  it('uses the darker colors, and the plan’s swirl, pixels and pull', () => {
    const gl = fakeGl();
    start(gl, fakeEnv({ reducedMotion: true }));
    expect(gl.uniforms.get('uDeep')).toEqual(hexToRgb('#0C1411'));
    expect(gl.uniforms.get('uMoss')).toEqual(hexToRgb('#1D3129'));
    expect(gl.uniforms.get('uMist')).toEqual(hexToRgb('#476055'));
    expect(gl.uniforms.get('uGlow')).toEqual(hexToRgb('#E9B44C'));
    expect(gl.uniforms.get('uSwirl')).toBe(BALANCE.ui.selectBackground.swirl);
    expect(gl.uniforms.get('uPixels')).toBe(BALANCE.ui.selectBackground.pixels);
    expect(gl.uniforms.get('uPull')).toBe(BALANCE.ui.selectBackground.pull);
    expect(BALANCE.ui.selectBackground).toMatchObject({ swirl: 1.2, pixels: 150, pull: 0.5 });
    expect(gl.uniforms.get('uDim')).toBe(1);
  });

  it('draws the packing screen’s dark preset with the same paint, darker and dimmed', () => {
    const gl = fakeGl();
    const canvas = fakeCanvas(gl);
    startBackground(
      canvas as unknown as HTMLCanvasElement,
      fakeEnv({ reducedMotion: true }),
      BG_PRESETS.dark,
    );
    expect(gl.uniforms.get('uDeep')).toEqual(hexToRgb('#060B08'));
    expect(gl.uniforms.get('uMoss')).toEqual(hexToRgb('#112019'));
    expect(gl.uniforms.get('uMist')).toEqual(hexToRgb('#2C4237'));
    expect(gl.uniforms.get('uGlow')).toEqual(hexToRgb('#9A7A34'));
    expect(gl.uniforms.get('uDim')).toBe(BALANCE.ui.selectBackground.darkDim);
    expect(gl.uniforms.get('uSwirl')).toBe(BALANCE.ui.selectBackground.swirl);
  });

  it('turns colors into 0–1 values', () => {
    expect(hexToRgb('#FF8000')).toEqual([1, 128 / 255, 0]);
  });
});

describe('without WebGL2', () => {
  it('draws nothing, and the fallback color shows', () => {
    const canvas = fakeCanvas(null);
    expect(startBackground(canvas as unknown as HTMLCanvasElement, fakeEnv())).toBeNull();
    expect(BG_FALLBACK).toBe(BG_COLORS.deep);
    expect(BG_FALLBACK).toBe('#0C1411');
  });

  it('a shader that won’t compile falls back too', () => {
    const { bg } = start(fakeGl({ compiles: false }), fakeEnv());
    expect(bg).toBeNull();
  });

  it('the backdrop is the fallback color under the canvas', () => {
    const html = renderToStaticMarkup(createElement(SelectBackground));
    expect(html).toContain('background:#0C1411');
    expect(html).toContain('<canvas');
    expect(html).toContain('aria-hidden="true"');
  });
});

describe('reduced motion', () => {
  it('draws one still frame and doesn’t animate', () => {
    const gl = fakeGl();
    const env = fakeEnv({ reducedMotion: true });
    const { bg } = start(gl, env);
    expect(gl.draws).toBe(1);
    expect(env.asked).toBe(0);
    expect(gl.uniforms.get('uTime')).toBe(0);
    bg?.point({ x: 0.9, y: 0.9 });
    env.run(1000);
    expect(gl.draws).toBe(1);
  });

  it('draws the still frame again when the size changes', () => {
    const gl = fakeGl();
    const env = fakeEnv({ reducedMotion: true });
    const { bg, canvas } = start(gl, env);
    // Its new size comes from its ResizeObserver, not read on a frame (71, section 4.1).
    bg?.resize(1200, canvas.clientHeight);
    expect(gl.draws).toBe(2);
    // 150 rows tall, and twice as wide: the box is 1200 × 600.
    expect([canvas.width, canvas.height]).toEqual([300, 150]);
    expect(env.asked).toBe(0);
  });
});

describe('animating', () => {
  it('draws every frame, with time in seconds', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    start(gl, env);
    expect(gl.draws).toBe(1);
    env.run(1000);
    env.run(1050);
    env.run(1100);
    expect(gl.draws).toBe(4);
    expect(gl.uniforms.get('uTime')).toBeCloseTo(0.1);
    expect(env.queued()).toBe(1);
  });

  it('pauses while the tab is hidden, and picks up where it left off', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const { bg } = start(gl, env);
    env.run(0);
    env.run(50);
    env.hide(true);
    bg?.refresh();
    expect(env.queued()).toBe(0);
    const draws = gl.draws;
    env.run(60_000);
    expect(gl.draws).toBe(draws);
    env.hide(false);
    bg?.refresh();
    env.run(60_000);
    env.run(60_050);
    // No jump for the minute it was hidden.
    expect(gl.uniforms.get('uTime')).toBeCloseTo(0.1);
  });

  it('is drawn at its chunky size, whatever the device’s pixels (63 §2)', () => {
    const rows = BALANCE.ui.selectBackground.pixels;
    for (const pixelRatio of [1, 1.5, 3]) {
      const gl = fakeGl();
      const { canvas } = start(gl, fakeEnv({ reducedMotion: true, pixelRatio }), {
        w: 1000,
        h: 600,
      });
      // 150 rows tall, as wide as a 1000 × 600 box needs.
      expect([canvas.width, canvas.height]).toEqual([250, rows]);
      expect(gl.uniforms.get('uResolution')).toEqual([250, rows]);
    }
    // A phone held sideways (852 × 393).
    const phone = start(fakeGl(), fakeEnv({ reducedMotion: true, pixelRatio: 3 }), {
      w: 852,
      h: 393,
    });
    expect([phone.canvas.width, phone.canvas.height]).toEqual([325, 150]);
  });

  it('the bend eases toward the pointer, and drifts when it’s away', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const { bg } = start(gl, env);
    bg?.point({ x: 1, y: 1 });
    for (let ms = 0; ms <= 3000; ms += 50) env.run(ms);
    const [x, y] = gl.uniforms.get('uMouse') as number[];
    expect(x).toBeGreaterThan(0.95);
    expect(y).toBeGreaterThan(0.95);

    bg?.point(null);
    const seen = new Set<string>();
    for (let ms = 3050; ms <= 40_000; ms += 50) {
      env.run(ms);
      const [mx = 0, my = 0] = gl.uniforms.get('uMouse') as number[];
      seen.add(`${mx.toFixed(1)},${my.toFixed(1)}`);
      expect(Math.hypot(mx - 0.5, my - 0.5)).toBeLessThan(0.75);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('stopping cancels the next frame and frees the shader', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const { bg, canvas } = start(gl, env);
    expect(canvas.listeners.has('webglcontextlost')).toBe(true);
    bg?.stop();
    expect(env.queued()).toBe(0);
    expect(gl.deleted).toBe(1);
    expect(canvas.listeners.size).toBe(0);
    bg?.refresh();
    expect(env.queued()).toBe(0);
  });

  it('a lost GPU context pauses; a restored one draws again', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const { canvas, bg } = start(gl, env);
    canvas.listeners.get('webglcontextlost')?.({ preventDefault() {} } as Event);
    expect(env.queued()).toBe(0);
    const draws = gl.draws;
    canvas.listeners.get('webglcontextrestored')?.(new Event('webglcontextrestored'));
    expect(gl.draws).toBe(draws + 1);
    expect(env.queued()).toBe(1);
    expect(bg?.frames()).toBe(gl.draws);
  });
});

describe('63 §2: the chunky size', () => {
  it('is the rows tall and the box’s shape wide; a box shorter than that keeps its own pixels', () => {
    expect(chunkCanvasSize(1000, 600, 3, 150)).toEqual({ w: 250, h: 150 });
    expect(chunkCanvasSize(1600, 1000, 2, 150)).toEqual({ w: 240, h: 150 });
    expect(chunkCanvasSize(852, 393, 3, 150)).toEqual({ w: 325, h: 150 });
    expect(chunkCanvasSize(200, 100, 1, 150)).toEqual({ w: 200, h: 100 });
    expect(chunkCanvasSize(0, 600, 1, 150)).toEqual({ w: 1, h: 1 });
  });

  it('lands one chunk on each canvas pixel in both shaders, with the seams and gold lines per chunk', () => {
    for (const body of [FRAGMENT_BODY, SHOP_BODY]) {
      // The chunk's size in canvas pixels, and the point each pixel is worked out at.
      expect(body).toContain('float px = max(uResolution.y / max(uPixels, 20.0), 1.0);');
      expect(body).toContain('vec2 fc = (floor(gl_FragCoord.xy / px) + 0.5) * px;');
      // The seams (the gold lines) come from the chunk's value, not the screen pixel.
      expect(body).toMatch(/float seam = 1\.0 - smoothstep\([^;]*fract\([^;]*v[^;]*\);/);
    }
    // At the chunky size, px is 1: a pixel's point is its own middle, one chunk each.
    const { h } = chunkCanvasSize(1000, 600, 3, BALANCE.ui.selectBackground.pixels);
    const px = Math.max(h / Math.max(BALANCE.ui.selectBackground.pixels, 20), 1);
    expect(px).toBe(1);
    for (const x of [0, 1, 17, 249]) expect((Math.floor((x + 0.5) / px) + 0.5) * px).toBe(x + 0.5);
  });

  it('CSS scales it up without smoothing', () => {
    expect(backgroundCss).toMatch(/\.canvas \{[^}]*image-rendering: pixelated;/);
  });

  it('the Trading Post’s rays are drawn at their chunky size too', () => {
    const gl = fakeGl();
    const canvas = fakeCanvas(gl, { w: 1000, h: 600 });
    startShader(
      canvas as unknown as HTMLCanvasElement,
      fakeEnv({ reducedMotion: true, pixelRatio: 3 }),
      shopShader(),
    );
    expect([canvas.width, canvas.height]).toEqual([250, BALANCE.ui.shop.background.pixels]);
  });
});

describe('63 §2: Lighter effects, 30 frames a second', () => {
  it('the number', () => {
    expect(BALANCE.phone.lighter.fps).toBe(30);
  });

  it('a frame is due every frame without a cap, and every other frame at 60 Hz with one', () => {
    expect(frameDue(16, 0, null)).toBe(true);
    expect(frameDue(16, null, 30)).toBe(true);
    const frame = 1000 / 60;
    let last: number | null = null;
    const drawn: number[] = [];
    for (let i = 0; i < 60; i++) {
      // A little jitter, as real frames have.
      const now = i * frame + (i % 3 === 0 ? 1.5 : i % 3 === 1 ? -1.5 : 0);
      if (frameDue(now, last, 30)) {
        drawn.push(i);
        last = now;
      }
    }
    expect(drawn).toHaveLength(30);
    expect(drawn.every((i, k) => i === k * 2)).toBe(true);
  });

  it('a 120 Hz screen draws every fourth frame', () => {
    let last: number | null = null;
    let n = 0;
    for (let i = 0; i < 120; i++) {
      const now = (i * 1000) / 120;
      if (frameDue(now, last, 30)) {
        n++;
        last = now;
      }
    }
    expect(n).toBe(30);
  });

  it('the loop draws every other frame, the clock running all the while', () => {
    const gl = fakeGl();
    const env = fakeEnv({ fps: BALANCE.phone.lighter.fps });
    start(gl, env);
    expect(gl.draws).toBe(1);
    for (let i = 0; i <= 60; i++) env.run((i * 1000) / 60);
    // The first frame, then 31 of 61 (frame 0, 2, 4 … 60).
    expect(gl.draws).toBe(1 + 31);
    expect(gl.uniforms.get('uTime')).toBeCloseTo(1);
    expect(env.queued()).toBe(1);

    const full = fakeGl();
    const every = fakeEnv();
    start(full, every);
    for (let i = 0; i <= 60; i++) every.run((i * 1000) / 60);
    expect(full.draws).toBe(1 + 61);
  });
});

describe('63 §2: covered, it holds one still frame', () => {
  it('pauses on its last frame, redraws only for a new size, and picks up where it left off', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const { bg, canvas } = start(gl, env);
    env.run(0);
    env.run(50);
    env.cover(true);
    bg?.refresh();
    expect(env.queued()).toBe(0);
    const draws = gl.draws;
    env.run(10_000);
    expect(gl.draws).toBe(draws);
    // The window turned under it: the still frame again, at the new size.
    bg?.resize(1200, canvas.clientHeight);
    expect(gl.draws).toBe(draws + 1);
    expect(env.queued()).toBe(0);
    bg?.refresh();
    expect(gl.draws).toBe(draws + 1);
    env.cover(false);
    bg?.refresh();
    env.run(60_000);
    env.run(60_050);
    expect(gl.uniforms.get('uTime')).toBeCloseTo(0.1);
  });

  it('a frame already asked for draws nothing once it’s covered', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    start(gl, env);
    env.cover(true);
    env.run(16);
    expect(gl.draws).toBe(1);
    expect(env.queued()).toBe(0);
  });

  it('covers count, and the loop hears each change', () => {
    const heard: boolean[] = [];
    const off = onBackgroundCover(() => heard.push(backgroundCovered()));
    expect(backgroundCovered()).toBe(false);
    const a = coverBackground();
    const b = coverBackground();
    expect(backgroundCovered()).toBe(true);
    a();
    a();
    expect(backgroundCovered()).toBe(true);
    b();
    expect(backgroundCovered()).toBe(false);
    expect(heard).toEqual([true, false]);
    off();
    coverBackground()();
    expect(heard).toHaveLength(2);
  });

  it('with the shared cover: covered pauses it, uncovered starts it again', () => {
    const gl = fakeGl();
    const fake = fakeEnv({ covered: backgroundCovered });
    const { bg } = start(gl, fake);
    const off = onBackgroundCover(() => bg?.refresh());
    fake.run(0);
    expect(fake.queued()).toBe(1);
    const uncover = coverBackground();
    expect(fake.queued()).toBe(0);
    const draws = gl.draws;
    fake.run(500);
    expect(gl.draws).toBe(draws);
    uncover();
    expect(fake.queued()).toBe(1);
    fake.run(1000);
    expect(gl.draws).toBe(draws + 1);
    off();
    bg?.stop();
  });
});

describe('71 §4.1: the size reads no layout on a frame', () => {
  it('a frame uses the size it was given, not the canvas’s layout', () => {
    const gl = fakeGl();
    const env = fakeEnv({ reducedMotion: true });
    const { bg, canvas } = start(gl, env);
    const was = [canvas.width, canvas.height];
    // The layout changes, but nobody said so: the next frame keeps the kept size.
    canvas.clientWidth = 1200;
    bg?.refresh();
    expect([canvas.width, canvas.height]).toEqual(was);
    // The observer says so: the frame is drawn at the new size.
    bg?.resize(1200, canvas.clientHeight);
    expect([canvas.width, canvas.height]).toEqual([300, 150]);
  });
});
