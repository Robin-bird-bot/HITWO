/** The Trailhead's sounds: each thing has one, and they're all made (87-online-co-op.md, section 2.3). */
import { describe, expect, it } from 'vitest';
import { TEST_MANIFEST } from '../../../audio/testManifest';
import { SPOTS } from '../../../content/trailheadMap';
import type { CampHeard } from '../../../net/campRoom';
import { soundsFor } from './campSounds';

const at = { x: 160, y: 120 };
const event = (e: object): CampHeard => ({ k: 'event', seat: 0, e }) as CampHeard;
const HEARD: readonly CampHeard[] = [
  { k: 'kick', at },
  { k: 'cast', at },
  { k: 'plop', at },
  { k: 'bite', at },
  { k: 'chop', spot: 'tree', at },
  { k: 'chop', spot: 'ore', at },
  ...SPOTS.flatMap((s) => s.gives.map(([res]) => event({ k: 'find', res, n: 1 }))),
  event({ k: 'skip', n: 3 }),
  event({ k: 'goal', side: 0 }),
  event({ k: 'made', id: 'pickaxe' }),
  event({ k: 'made', id: 'smores' }),
  event({ k: 'eat' }),
  event({ k: 'give', to: 1, id: 'smores' }),
  event({ k: 'roast', i: 1 }),
];

describe('the Trailhead’s sounds', () => {
  it('everything someone does makes a sound, and every sound is made', () => {
    for (const h of HEARD) {
      const sounds = soundsFor(h);
      expect(sounds.length, JSON.stringify(h)).toBeGreaterThan(0);
      for (const { id } of [...sounds, { id: 'amb.fire' }, { id: 'foot.dirt' }]) {
        expect(TEST_MANIFEST.sounds[id]?.status, id).toBe('made');
      }
    }
  });
  it('a skip splashes once a skip, quieter each time; a saying makes none', () => {
    const splashes = soundsFor(event({ k: 'skip', n: 3 }));
    expect(splashes.map((s) => s.id)).toEqual(Array(3).fill('crossing.splash'));
    expect(splashes[2]!.volume).toBeLessThan(splashes[0]!.volume);
    expect(soundsFor(event({ k: 'say', i: 0 }))).toEqual([]);
  });
});
