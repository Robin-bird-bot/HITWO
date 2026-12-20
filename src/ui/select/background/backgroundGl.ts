/**
 * The hiker selection screen's background (Phase 10b): a slow, swirling,
 * pixelated paint in forest greens, from src/shaders/hiker-select-bg.frag.
 * The Trading Post's rays (55-medium-fixes-caps-and-the-shop.md, section
 * 10.2) run on the same loop with their own shader (`startShader`).
 *
 * - One WebGL2 fragment shader on one full-screen triangle.
 * - Drawn at its chunky size (63-phone-patch.md, section 2): the canvas is
 *   as many pixels tall as the picture has chunky rows (`uPixels`), as wide
 *   as the box's shape needs, and CSS scales it up with
 *   `image-rendering: pixelated`. The shader's rounding then lands one chunk
 *   on each canvas pixel: the same look, a small share of the work.
 * - Paused while the tab is hidden, and on one still frame while something
 *   covers it (`cover.ts`).
 * - Lighter effects: at most [30] frames a second (every other frame).
 * - Under reduced motion: one still frame (drawn again only when the size
 *   changes).
 * - No WebGL2, or a shader that won't compile: nothing is drawn and the
 *   plain fallback color behind the canvas shows.
 *
 * The browser bits (frames, visibility, pixel ratio, covers, Lighter) come in
 * through `BackgroundEnv`, so tests can drive it with a fake GL context.
 */
import { BALANCE } from '../../../config/balance';
import FRAGMENT_BODY from '../../../shaders/hiker-select-bg.frag?raw';

/** The shader's colors (the family update's darker set). */
export const BG_COLORS = {
  deep: '#0C1411',
  moss: '#1D3129',
  mist: '#476055',
  glow: '#E9B44C',
} as const;

export interface BackgroundPreset {
  deep: string;
  moss: string;
  mist: string;
  glow: string;
  /** Every color times this. */
  dim: number;
}

/**
 * Hiker select's paint, and the packing screen's TrailMate look's darker,
 * quieter version of it, for continuity between the screens
 * (28-packing-screen-trailmate.md, section 1). TODO(wyatt): the dark colors
 * are first guesses, like the dimmer in balance.ts.
 */
export const BG_PRESETS = {
  select: { ...BG_COLORS, dim: 1 },
  /** Who's Hiking (46-menu-and-trail-passes.md, section 2.2): the same paint, darker. */
  who: { ...BALANCE.ui.who.background },
  dark: {
    deep: '#060B08',
    moss: '#112019',
    mist: '#2C4237',
    glow: '#9A7A34',
    dim: BALANCE.ui.selectBackground.darkDim,
  },
} as const satisfies Record<string, BackgroundPreset>;

export type BackgroundPresetId = keyof typeof BG_PRESETS;

/** What shows without WebGL2. */
export const BG_FALLBACK = BG_COLORS.deep;

/** What goes in front of a fragment shader file's body. */
export const FRAGMENT_HEADER = `#version 300 es
precision highp float;
out vec4 outColor;
`;

export const FRAGMENT_SOURCE = `${FRAGMENT_HEADER}${FRAGMENT_BODY}`;

/** A triangle that covers the screen, from the vertex number alone (no buffers). */
export const VERTEX_SOURCE = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const UNIFORMS = [
  'uTime',
  'uResolution',
  'uMouse',
  'uDeep',
  'uMoss',
  'uMist',
  'uGlow',
  'uSwirl',
  'uPixels',
  'uPull',
  'uDim',
] as const;

/** Where a shader's uniforms are, by name. */
export type UniformSpots = Readonly<Record<string, WebGLUniformLocation | null>>;

/**
 * A full-screen shader on the shared loop: its source, every uniform it
 * declares, and the ones that never change. The loop sets `uTime`,
 * `uResolution` and `uMouse` each frame.
 */
export interface ShaderSpec {
  /** The whole fragment source, header and all. */
  fragment: string;
  uniforms: readonly string[];
  /** Sets the uniforms that never change. */
  constants(gl: WebGL2RenderingContext, at: UniformSpots): void;
  /** Where its clock starts (s): 0 unless it says. */
  startTime?: number;
  /** How many chunky pixel rows tall its picture is (its `uPixels`): the canvas's height. */
  rows: number;
}

/** A frame after a long gap (a hidden tab) moves time on by at most this (s). */
const MAX_STEP_S = 0.1;

/** "#E9B44C" → [0.91, 0.71, 0.30]. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface BackgroundEnv {
  reducedMotion: boolean;
  /** The device's pixels per screen pixel (window.devicePixelRatio). */
  pixelRatio(): number;
  requestFrame(draw: (ms: number) => void): number;
  cancelFrame(id: number): void;
  /** The tab isn't visible. */
  hidden(): boolean;
  /** Something covers the background (`cover.ts`): it holds one still frame. */
  covered(): boolean;
  /** At most this many frames a second (Lighter effects), or null for every frame. */
  fps(): number | null;
}

/**
 * The canvas's size (63, section 2): `rows` pixels tall (or the box's own
 * device pixels, when it's shorter than that), and as wide as the box's shape
 * needs at that height.
 */
export function chunkCanvasSize(
  boxW: number,
  boxH: number,
  pixelRatio: number,
  rows: number,
): { w: number; h: number } {
  if (boxW <= 0 || boxH <= 0) return { w: 1, h: 1 };
  const h = Math.max(1, Math.min(Math.round(rows), Math.round(boxH * (pixelRatio || 1))));
  return { w: Math.max(1, Math.round((boxW / boxH) * h)), h };
}

/**
 * Is a frame due at `now` (ms), the last drawn at `last`, at most `fps` a
 * second? A frame comes due a little early (`frameSlack` of a frame's time),
 * so a 60 Hz screen draws every other frame however its frames jitter.
 */
export function frameDue(now: number, last: number | null, fps: number | null): boolean {
  if (last === null || !fps || fps <= 0) return true;
  const gap = 1000 / fps;
  return now - last >= gap * (1 - BALANCE.phone.lighter.frameSlack);
}

export interface Background {
  /** The pointer, 0 to 1 with y up; null when it's away (the bend drifts). */
  point(at: { x: number; y: number } | null): void;
  /** The tab's visibility or the cover changed: resume, pause or redraw. */
  refresh(): void;
  /**
   * The canvas's CSS size changed (its ResizeObserver's numbers): kept, so a
   * frame reads no layout (71-phone-select-and-audit.md, section 4), then
   * as `refresh`.
   */
  resize(width: number, height: number): void;
  stop(): void;
  /** Frames drawn so far. */
  frames(): number;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  if (import.meta.env.DEV) console.warn('Background shader:', gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

interface Graphics {
  program: WebGLProgram;
  vao: WebGLVertexArrayObject | null;
  at: UniformSpots;
}

/** Hiker select's paint (and Who's Hiking's and the packing screen's) in a preset's colors. */
export function selectShader(preset: BackgroundPreset = BG_PRESETS.select): ShaderSpec {
  return {
    fragment: FRAGMENT_SOURCE,
    uniforms: UNIFORMS,
    rows: BALANCE.ui.selectBackground.pixels,
    constants(gl, at) {
      const tune = BALANCE.ui.selectBackground;
      gl.uniform3fv(at.uDeep ?? null, hexToRgb(preset.deep));
      gl.uniform3fv(at.uMoss ?? null, hexToRgb(preset.moss));
      gl.uniform3fv(at.uMist ?? null, hexToRgb(preset.mist));
      gl.uniform3fv(at.uGlow ?? null, hexToRgb(preset.glow));
      gl.uniform1f(at.uDim ?? null, preset.dim);
      gl.uniform1f(at.uSwirl ?? null, tune.swirl);
      gl.uniform1f(at.uPixels ?? null, tune.pixels);
      gl.uniform1f(at.uPull ?? null, tune.pull);
    },
  };
}

/** Compiles and links the shader and sets the uniforms that never change. */
function setUp(gl: WebGL2RenderingContext, spec: ShaderSpec): Graphics | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, spec.fragment);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program) return null;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) console.warn('Background shader:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.useProgram(program);
  const at: UniformSpots = Object.fromEntries(
    spec.uniforms.map((u) => [u, gl.getUniformLocation(program, u)]),
  );
  spec.constants(gl, at);
  return { program, vao, at };
}

/**
 * Starts drawing hiker select's paint on `canvas` (sized by CSS). Returns
 * null when there's no WebGL2 or the shader won't build: the fallback color
 * shows instead.
 */
export function startBackground(
  canvas: HTMLCanvasElement,
  env: BackgroundEnv,
  preset: BackgroundPreset = BG_PRESETS.select,
): Background | null {
  return startShader(canvas, env, selectShader(preset));
}

/**
 * Starts drawing a shader on `canvas`: the frame loop, the chunky size, the
 * pause in a hidden tab or under a cover, Lighter's frame rate and the still
 * frame under reduced motion. Null without WebGL2 or when it won't build.
 */
export function startShader(
  canvas: HTMLCanvasElement,
  env: BackgroundEnv,
  spec: ShaderSpec,
): Background | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  let gfx = setUp(gl, spec);
  if (!gfx) return null;

  const tune = BALANCE.ui.selectBackground;
  let time = spec.startTime ?? 0;
  let last: number | null = null;
  /** When the last frame was drawn (ms), for Lighter's frame rate. */
  let lastDrawn: number | null = null;
  let frame: number | null = null;
  let drawn = 0;
  let stopped = false;
  let target: { x: number; y: number } | null = null;
  const mouse = { x: 0.5, y: 0.5 };

  // Its CSS size, read once here and then kept from `resize`: no frame reads the layout (71, section 4).
  const box = { w: canvas.clientWidth, h: canvas.clientHeight };
  const size = () => chunkCanvasSize(box.w, box.h, env.pixelRatio(), spec.rows);
  const draw = () => {
    if (!gfx) return;
    const { w, h } = size();
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform1f(gfx.at.uTime ?? null, time);
    gl.uniform2f(gfx.at.uResolution ?? null, w, h);
    gl.uniform2f(gfx.at.uMouse ?? null, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn++;
  };

  /** The bend follows the pointer, or drifts in a slow loop when it's away. */
  const follow = (dt: number) => {
    const turn = (2 * Math.PI * time) / tune.driftSeconds;
    const goal = target ?? {
      x: 0.5 + tune.driftRadius * Math.cos(turn),
      y: 0.5 + tune.driftRadius * Math.sin(turn),
    };
    const k = 1 - Math.exp(-dt * tune.pointerEase);
    mouse.x += (goal.x - mouse.x) * k;
    mouse.y += (goal.y - mouse.y) * k;
  };

  const tick = (ms: number) => {
    frame = null;
    if (stopped || env.hidden() || env.covered()) {
      last = null;
      lastDrawn = null;
      return;
    }
    const dt = last === null ? 0 : Math.min(Math.max(ms - last, 0) / 1000, MAX_STEP_S);
    last = ms;
    time += dt;
    follow(dt);
    // Lighter: the clock runs every frame, the picture is drawn every other one.
    if (frameDue(ms, lastDrawn, env.fps())) {
      draw();
      lastDrawn = ms;
    }
    frame = env.requestFrame(tick);
  };

  const pause = () => {
    if (frame !== null) env.cancelFrame(frame);
    frame = null;
    last = null;
    lastDrawn = null;
  };

  const refresh = () => {
    if (stopped) return;
    if (env.reducedMotion) {
      draw();
      return;
    }
    if (env.hidden()) pause();
    else if (env.covered()) {
      // One still frame: drawn again only when the size changes under the cover.
      pause();
      const { w, h } = size();
      if (canvas.width !== w || canvas.height !== h) draw();
    } else if (frame === null) frame = env.requestFrame(tick);
  };

  // A lost context (the GPU reset) pauses; a restored one builds again.
  const onLost = (e: Event) => {
    e.preventDefault();
    pause();
    gfx = null;
  };
  const onRestored = () => {
    gfx = setUp(gl, spec);
    if (gfx) {
      draw();
      refresh();
    }
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // The first frame right away, even in a hidden tab, so the screen never flashes empty.
  draw();
  if (!env.reducedMotion) refresh();

  return {
    point(at) {
      target = at;
    },
    refresh,
    resize(width, height) {
      box.w = width;
      box.h = height;
      refresh();
    },
    stop() {
      stopped = true;
      pause();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (gfx) {
        gl.deleteProgram(gfx.program);
        gl.deleteVertexArray(gfx.vao);
      }
      gfx = null;
    },
    frames: () => drawn,
  };
}
