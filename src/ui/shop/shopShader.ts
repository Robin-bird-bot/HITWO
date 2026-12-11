/**
 * The Trading Post's background (55-medium-fixes-caps-and-the-shop.md,
 * section 10.2): src/shaders/shop-bg.frag, a sibling of hiker select's swirl
 * on the same loop (backgroundGl.ts). Slow rays turn round a point under the
 * machine, bent through drifting ribbons, and the colors cross from purple to
 * red and back once every [16] s, resting on each.
 *
 * - It opens resting on purple: its clock starts three quarters of the way
 *   round the cycle, where the shader's mix is all purple.
 * - Under reduced motion it holds on purple: both sets are purple.
 * - Drawn at its chunky size, like hiker select's (63-phone-patch.md,
 *   section 2): `rows` is its `uPixels`.
 * - A pack opening covers it with a dark layer (PackRip's `dim`), and it holds
 *   still meanwhile (`cover.ts`). `dim` here darkens the paint itself.
 */
import { BALANCE } from '../../config/balance';
import SHOP_BODY from '../../shaders/shop-bg.frag?raw';
import { FRAGMENT_HEADER, hexToRgb, type ShaderSpec } from '../select/background/backgroundGl';

export const SHOP_FRAGMENT_SOURCE = `${FRAGMENT_HEADER}${SHOP_BODY}`;

export const SHOP_UNIFORMS = [
  'uTime',
  'uResolution',
  'uMouse',
  'uDeepA',
  'uMidA',
  'uHiA',
  'uDeepB',
  'uMidB',
  'uHiB',
  'uGlow',
  'uPixels',
  'uPull',
  'uRays',
  'uCycle',
  'uDim',
] as const;

/** What shows without WebGL2: the purple set's deep color. */
export const SHOP_FALLBACK = BALANCE.ui.shop.background.purple.deep;

/** The shader's mix is all purple a quarter cycle before it starts again (sin = −1). */
const PURPLE_AT = 0.75;

export function shopShader({
  dim = 1,
  still = false,
}: {
  /** Every color times this: 1 in the shop, [0.55] while a pack opens. */
  dim?: number;
  /** Reduced motion: hold on purple. */
  still?: boolean;
} = {}): ShaderSpec {
  const S = BALANCE.ui.shop.background;
  const b = still ? S.purple : S.red;
  return {
    fragment: SHOP_FRAGMENT_SOURCE,
    uniforms: SHOP_UNIFORMS,
    rows: S.pixels,
    startTime: S.cycleSec * PURPLE_AT,
    constants(gl, at) {
      const set = (name: string, hex: string) => gl.uniform3fv(at[name] ?? null, hexToRgb(hex));
      set('uDeepA', S.purple.deep);
      set('uMidA', S.purple.mid);
      set('uHiA', S.purple.high);
      set('uDeepB', b.deep);
      set('uMidB', b.mid);
      set('uHiB', b.high);
      set('uGlow', S.seams);
      gl.uniform1f(at.uPixels ?? null, S.pixels);
      gl.uniform1f(at.uPull ?? null, S.pull);
      gl.uniform1f(at.uRays ?? null, S.rays);
      gl.uniform1f(at.uCycle ?? null, S.cycleSec);
      gl.uniform1f(at.uDim ?? null, dim);
    },
  };
}
