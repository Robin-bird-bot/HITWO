/**
 * A stand-in WebGL2 context, canvas and browser for the backgrounds' tests
 * (hiker select's swirl, the Trading Post's rays): uniforms are remembered,
 * draws counted, and frames run only when a test says so.
 */
import type { BackgroundEnv } from '../backgroundGl';

/** A stand-in WebGL2 context that remembers uniforms and counts draws. */
export function fakeGl({ compiles = true } = {}) {
  const uniforms = new Map<string, unknown>();
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    TRIANGLES: 5,
    draws: 0,
    sources: [] as string[],
    deleted: 0,
    uniforms,
    createShader: () => ({}),
    shaderSource: (_: unknown, src: string) => gl.sources.push(src),
    compileShader: () => {},
    getShaderParameter: () => compiles,
    getShaderInfoLog: () => 'ERROR: 0:1: nope',
    deleteShader: () => {},
    createProgram: () => ({}),
    attachShader: () => {},
    linkProgram: () => {},
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    deleteProgram: () => gl.deleted++,
    createVertexArray: () => ({}),
    bindVertexArray: () => {},
    deleteVertexArray: () => {},
    useProgram: () => {},
    getUniformLocation: (_: unknown, name: string) => name,
    uniform1f: (at: string, v: number) => uniforms.set(at, v),
    uniform2f: (at: string, x: number, y: number) => uniforms.set(at, [x, y]),
    uniform3fv: (at: string, v: number[]) => uniforms.set(at, v),
    viewport: () => {},
    drawArrays: () => gl.draws++,
  };
  return gl;
}

export function fakeCanvas(gl: unknown, size = { w: 1000, h: 600 }) {
  const listeners = new Map<string, (e: Event) => void>();
  return {
    width: 300,
    height: 150,
    clientWidth: size.w,
    clientHeight: size.h,
    getContext: (kind: string) => (kind === 'webgl2' ? gl : null),
    addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
    listeners,
  };
}

/**
 * Frames run only when the test says so; covers and the frame rate are set by
 * the test (or `covered` reads the shared cover, cover.ts).
 */
export function fakeEnv({
  reducedMotion = false,
  pixelRatio = 1,
  fps = null as number | null,
  covered = null as (() => boolean) | null,
} = {}) {
  const queue = new Map<number, (ms: number) => void>();
  let next = 1;
  let isHidden = false;
  let isCovered = false;
  const env: BackgroundEnv & {
    queued(): number;
    run(ms: number): void;
    hide(h: boolean): void;
    cover(c: boolean): void;
    asked: number;
  } = {
    reducedMotion,
    asked: 0,
    pixelRatio: () => pixelRatio,
    requestFrame: (draw) => {
      env.asked++;
      queue.set(next, draw);
      return next++;
    },
    cancelFrame: (id) => queue.delete(id),
    hidden: () => isHidden,
    covered: () => covered?.() ?? isCovered,
    fps: () => fps,
    queued: () => queue.size,
    run(ms) {
      const due = [...queue.values()];
      queue.clear();
      for (const draw of due) draw(ms);
    },
    hide(h) {
      isHidden = h;
    },
    cover(c) {
      isCovered = c;
    },
  };
  return env;
}
