import { describe, expect, it } from 'vitest';
import { ASSETS, PIXEL_ART, asset } from './assets';

describe('asset()', () => {
  it('builds URLs under the base path', () => {
    const base = import.meta.env.BASE_URL;
    expect(asset('sky/sun.png')).toBe(`${base}assets/sky/sun.png`);
    expect(ASSETS.backgrounds.forestMisty).toBe(`${base}assets/backgrounds/239-forest-misty.webp`);
  });

  it('never produces a double slash', () => {
    const urls = [asset('sky/sun.png'), ...allUrls(ASSETS)];
    expect(urls.length).toBeGreaterThan(50);
    for (const url of urls) expect(url).not.toMatch(/\/\//);
  });
});

/** Every URL in ASSETS, however deeply it's nested. */
function allUrls(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(allUrls);
  return [];
}

describe('the pixel versions for the greens (59, section 15)', () => {
  const ON_DISK = Object.keys(import.meta.glob('/public/assets/items/pixel/*.png'))
    .map((p) => p.slice(p.lastIndexOf('/') + 1, -'.png'.length))
    .sort();

  it('PIXEL_ART lists exactly the files in public/assets/items/pixel/', () => {
    expect([...PIXEL_ART].sort()).toEqual(ON_DISK);
  });

  it('itemPixelSource gives the pixel version when there is one, else the painting', () => {
    expect(ASSETS.itemPixelSource('fire-flower')).toBe(asset('items/pixel/fire-flower.png'));
    expect(ASSETS.itemPixelSource('flashlight')).toBe(ASSETS.itemArt('flashlight'));
  });
});
