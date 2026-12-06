/**
 * The Dec 6 evening's art and sounds (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * sections 6 and 9): Wyatt's seven Tier IV app icons on the 384 × 384 item
 * canvas, with trimmed copies, and the Trail Sign's two new sounds.
 */
import { describe, expect, it } from 'vitest';
import { TEST_MANIFEST } from '../audio/testManifest';
import { ITEMS } from './items';

const APPS = {
  weatherApp: 'weather-app',
  goggleMaps: 'goggle-maps',
  facetome: 'facetome',
  fibSocial: 'fib-social',
  pinteresting: 'pinteresting',
  amazin: 'amazin',
  uberTreats: 'uber-treats',
} as const;

const inline = (glob: Record<string, string>) =>
  Object.fromEntries(Object.entries(glob).map(([p, url]) => [p.split('/').pop()!, url]));
const FULL = inline(
  import.meta.glob<string>('/public/assets/items/*.png', {
    eager: true,
    query: '?inline',
    import: 'default',
  }),
);
const TRIM = inline(
  import.meta.glob<string>('/public/assets/items/trim/*.png', {
    eager: true,
    query: '?inline',
    import: 'default',
  }),
);
const SFX = new Set(
  Object.keys(import.meta.glob('/public/assets/audio/sfx/*.{ogg,mp3}')).map((p) =>
    p.split('/').pop(),
  ),
);

/** A PNG's width and height, from its header. */
function size(dataUrl: string | undefined): [number, number] {
  const data = Uint8Array.from(atob(dataUrl!.split(',')[1]!), (c) => c.charCodeAt(0));
  const view = new DataView(data.buffer);
  return [view.getUint32(16), view.getUint32(20)];
}

describe('51 §9: the Tier IV app icons', () => {
  it('each app item draws its own icon, 384 × 384, with a square trimmed copy', () => {
    for (const [id, art] of Object.entries(APPS)) {
      const def = ITEMS[id];
      expect(def, id).toBeDefined();
      expect(def!.art ?? def!.id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)).toBe(art);
      expect(size(FULL[`${art}.png`])).toEqual([384, 384]);
      const [w, h] = size(TRIM[`${art}.png`]);
      expect(w).toBe(h);
      expect(w).toBeGreaterThan(300);
    }
  });
});

describe('51 §6: the Trail Sign’s sounds', () => {
  it('the reveal and three pops are in the manifest on the sfx bus, with their files', () => {
    const reveal = TEST_MANIFEST.sounds['space.trailSign.reveal'];
    const pop = TEST_MANIFEST.sounds['space.trailSign.pop'];
    expect(reveal).toMatchObject({ files: ['space-trailSign-reveal'], bus: 'sfx' });
    expect(pop).toMatchObject({
      files: ['space-trailSign-pop-1', 'space-trailSign-pop-2', 'space-trailSign-pop-3'],
      bus: 'sfx',
    });
    for (const f of [...reveal!.files, ...pop!.files]) {
      expect(SFX.has(`${f}.ogg`), f).toBe(true);
      expect(SFX.has(`${f}.mp3`), f).toBe(true);
    }
  });
});
