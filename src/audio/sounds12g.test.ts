/**
 * Phase 12g's sounds (44-phase-12g.md, tests 11 and 12): the new biomes'
 * beds, the Coast's gulls and the three slurps, and the Andante in the repo.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import gitignore from '../../.gitignore?raw';
import { recordLabel, stationPiece } from '../ui/station/stationDevices';
import { bedFor, bedVolume, oneShotsFor, type AmbienceScene } from './ambience';
import { piecesFor } from './music';

const MANIFEST = Object.values(
  import.meta.glob('../../public/assets/audio/manifest.json', { eager: true, import: 'default' }),
)[0] as {
  sounds: Record<
    string,
    { files: string[]; bus: string; status: string; loop?: true; volume?: number }
  >;
};
const SFX = new Set(
  Object.keys(import.meta.glob('../../public/assets/audio/sfx/*.{ogg,mp3}')).map((p) =>
    p.replace('../../public/assets/audio/sfx/', ''),
  ),
);
const MUSIC = new Set(
  Object.keys(import.meta.glob('../../public/assets/audio/music/*.{ogg,mp3}')).map((p) =>
    p.replace('../../public/assets/audio/music/', ''),
  ),
);
const trail = (biome: AmbienceScene['biome'], night = false): AmbienceScene => ({
  place: 'trail',
  ...(biome ? { biome } : {}),
  night,
});

describe('44 test 11: the new sounds', () => {
  it('each new id is in the manifest, made, with its files (ogg and mp3)', () => {
    const want: Record<string, { files: string[]; volume?: number; loop?: true }> = {
      'amb.coast.day': { files: ['amb-coast'], loop: true },
      'amb.coast.night': { files: ['amb-coast-night'], loop: true },
      'amb.desert.day': { files: ['amb-desert'], loop: true },
      'amb.desert.night': { files: ['amb-desert'], loop: true, volume: 0.8 },
      'amb.glacier.day': { files: ['amb-glacier'], loop: true },
      'amb.glacier.night': { files: ['amb-glacier'], loop: true, volume: 0.8 },
      'amb.lava.day': { files: ['amb-lava'], loop: true },
      'amb.lava.night': { files: ['amb-lava'], loop: true, volume: 0.8 },
      'amb.gull': { files: [1, 2, 3, 4, 5, 6].map((i) => `amb-gull-${i}`) },
      'item.drink': { files: ['item-drink-1', 'item-drink-2', 'item-drink-3'] },
    };
    for (const [id, w] of Object.entries(want)) {
      const e = MANIFEST.sounds[id];
      expect(e, id).toBeDefined();
      expect(e?.status, id).toBe('made');
      expect(e?.files, id).toEqual(w.files);
      expect(e?.volume, id).toBe(w.volume);
      expect(e?.loop, id).toBe(w.loop);
      for (const f of w.files) {
        expect(SFX.has(`${f}.ogg`), f).toBe(true);
        expect(SFX.has(`${f}.mp3`), f).toBe(true);
      }
    }
  });

  it('the Coast plays its bed and gulls; the Painted Hills the desert bed; Lava Lands its own', () => {
    expect(bedFor(trail('oregonCoast'))).toBe('amb.coast.day');
    expect(bedFor(trail('oregonCoast', true))).toBe('amb.coast.night');
    expect(bedFor(trail('highDesert'))).toBe('amb.desert.day');
    expect(bedFor(trail('paintedHills', true))).toBe('amb.desert.night');
    expect(bedFor(trail('glacierFields'))).toBe('amb.glacier.day');
    expect(bedFor(trail('lavaLands', true))).toBe('amb.lava.night');
    // The rest keep their slot's; the Alpine keeps its own mountain wind.
    expect(bedFor(trail('alpine'))).toBe('amb.alpine.day');
    expect(bedFor(trail('lakeCountry'))).toBe('amb.meadow.day');
    expect(bedFor(trail('marshland', true))).toBe('amb.rainforest.night');
    // Gulls every 8 to 20 s by day on the Coast, with birds and no woodpecker.
    const coast = oneShotsFor(trail('oregonCoast'));
    expect(coast.find((r) => r.key === 'gull')).toMatchObject({
      min: 8,
      max: 20,
      ids: ['amb.gull'],
    });
    expect(BALANCE.audio.ambience.gullEvery).toEqual([8, 20]);
    const ids = coast.flatMap((r) => r.ids);
    expect(ids).toContain('amb.bird');
    expect(ids).not.toContain('amb.woodpecker');
    expect(oneShotsFor(trail('oregonCoast', true)).some((r) => r.key === 'gull')).toBe(false);
    expect(oneShotsFor(trail('meadow')).some((r) => r.key === 'gull')).toBe(false);
  });

  it('drinking plays one of the 3 slurps', () => {
    expect(MANIFEST.sounds['item.drink']?.files).toHaveLength(3);
  });
});

describe('44 test 12: the Andante goes in the repo', () => {
  it('it isn’t ignored, both files are there, and the wacky places play it', () => {
    expect(gitignore).not.toMatch(/andante/);
    expect(MUSIC.has('andante.ogg')).toBe(true);
    expect(MUSIC.has('andante.mp3')).toBe(true);
    for (const place of ['select', 'packing', 'station', 'briefing'] as const) {
      expect(piecesFor({ place }), place).toContain('andante');
    }
  });

  it('the record player names the song only when it can play', () => {
    const piece = stationPiece((p) => p === 'andante');
    expect(piece).toBe('andante');
    expect(recordLabel(piece, true)).toBe('ANDANTE');
    expect(recordLabel(piece, undefined)).toBe('ANDANTE');
    expect(recordLabel(piece, false)).toBe('NO RECORD');
  });
});

describe('the Nightmare Lands’ ambience (56-custom-black-diamond-and-shop.md, section 11.4)', () => {
  it('the Ashes are the Boreal Forest’s night bed, quieter; the Embers and Blaze the Lava Lands’, louder', () => {
    const at = (area?: number, night = false) => ({
      place: 'trail' as const,
      biome: 'nightmareLands' as const,
      night,
      ...(area !== undefined ? { area } : {}),
    });
    expect(bedFor(at(0))).toBe('amb.rainforest.night');
    expect(bedFor(at(1))).toBe('amb.lava.day');
    expect(bedFor(at(2, true))).toBe('amb.lava.night');
    expect(bedVolume(at(0))).toBeLessThan(bedVolume(at(1)));
    expect(bedVolume(at(1))).toBeLessThan(bedVolume(at(2)));
    // Custom's Nightmare Lands: the Lava Lands' beds, at full volume.
    expect(bedFor(at())).toBe('amb.lava.day');
    expect(bedVolume(at())).toBe(1);
  });
});
