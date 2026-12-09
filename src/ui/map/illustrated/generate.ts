/**
 * Making a section's land, start to finish: the model, its features, and the
 * two painted images. Runs in the land worker (landWorker.ts), or on the main
 * thread where there's no worker or no OffscreenCanvas.
 */
import { asset } from '../../../config/assets';
import { seaMask, type SeaMask } from '../water/coast';
import { buildFeatures, STAMP_KINDS, type LandFeatures, type StampKind } from './land/features';
import { biomeOfPalette, namesFor } from './land/input';
import { buildLand, LAND_TIMINGS, type LandInput } from './land/model';
import { paintLand, type StampImages } from './paint';

export interface LandTimings {
  land: number;
  features: number;
  paint: number;
  total: number;
  parts: Record<string, number>;
}

/** What the screen needs from a section's land (the images, and what's drawn over them). */
export interface LandResult {
  key: string;
  x0: number;
  y0: number;
  width: number;
  height: number;
  scale: number;
  painted: CanvasImageSource;
  sketch: CanvasImageSource;
  features: LandFeatures;
  /** For the debug panel's views. */
  debug: { gw: number; gh: number; type: Uint8Array; heightN: Float32Array; lake: Uint8Array };
  /**
   * The Oregon Coast: the painted sea on a grid of about 4 px, from the same
   * outline the painter fills (55-medium-fixes-caps-and-the-shop.md, section 1).
   */
  sea?: SeaMask;
  timings: LandTimings;
}

const stampLoads = new Map<string, Promise<StampImages>>();

/**
 * The stamp images for a palette, loaded once: the palette's own
 * (map/stamps/<palette>/<kind>.png) where it has one, the Meadow's otherwise.
 * A missing one is left out (and skipped when painting).
 */
export function loadStamps(palette = 'meadow'): Promise<StampImages> {
  let load = stampLoads.get(palette);
  if (!load) {
    const one = async (path: string) => {
      try {
        const res = await fetch(asset(path));
        if (!res.ok) return undefined;
        return await createImageBitmap(await res.blob());
      } catch {
        return undefined;
      }
    };
    load = Promise.all(
      STAMP_KINDS.map(async (kind): Promise<[StampKind, ImageBitmap | undefined]> => {
        const own =
          palette === 'meadow' ? undefined : await one(`map/stamps/${palette}/${kind}.png`);
        return [kind, own ?? (await one(`map/stamps/${kind}.png`))];
      }),
    ).then((pairs) => Object.fromEntries(pairs.filter(([, img]) => img)) as StampImages);
    stampLoads.set(palette, load);
  }
  return load;
}

export interface Generated {
  result: Omit<LandResult, 'painted' | 'sketch'>;
  painted: HTMLCanvasElement | OffscreenCanvas;
  sketch: HTMLCanvasElement | OffscreenCanvas;
}

export async function generate(key: string, input: LandInput, scale: number): Promise<Generated> {
  const t0 = performance.now();
  const land = buildLand(input);
  const t1 = performance.now();
  const features = buildFeatures(land, namesFor(biomeOfPalette(land.input.palette)));
  const t2 = performance.now();
  // Each palette band's own stamps (56, section 11.4), or the land's.
  const bands = input.paletteBands ?? [];
  const images =
    bands.length > 1
      ? await Promise.all(bands.map((b) => loadStamps(b.palette)))
      : await loadStamps(input.palette);
  const t3 = performance.now();
  const p = paintLand(land, features, images, scale);
  const sea = seaMask({ ...land, stamps: features.stamps });
  const t4 = performance.now();
  return {
    result: {
      key,
      x0: land.x0,
      y0: land.y0,
      width: land.width,
      height: land.height,
      scale,
      features,
      debug: {
        gw: land.gw,
        gh: land.gh,
        type: land.type,
        heightN: land.heightN,
        lake: land.lake,
      },
      ...(sea ? { sea } : {}),
      timings: {
        land: t1 - t0,
        features: t2 - t1,
        paint: t4 - t3,
        total: t4 - t0 - (t3 - t2),
        parts: { ...LAND_TIMINGS },
      },
    },
    painted: p.painted,
    sketch: p.sketch,
  };
}
