/**
 * The gallery's night sounds (59-injuries-slots-and-black-diamond.md,
 * section 5): while the Minigame Gallery is up there's no ambience (no
 * one-shot timer left waiting), and the engine refuses the night, ambience
 * and weather sounds, logging each refusal, until the Gallery closes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import GALLERY_MODE from '../ui/gallery/GalleryMode.tsx?raw';

// The ambience waits for its one-shots on the window's timers.
vi.stubGlobal('window', globalThis);

const { ambience, GALLERY_GATE, quietForGallery } = await import('./ambience');
const { audio, gateMatches } = await import('./engine');

afterEach(() => {
  audio.clearGate('gallery');
  ambience.set({ place: 'none' });
  vi.restoreAllMocks();
});

describe('the gate (59, section 5)', () => {
  it('matches an id, or every id under a prefix', () => {
    expect(gateMatches('night.bats', 'night.*')).toBe(true);
    expect(gateMatches('nightly', 'night.*')).toBe(false);
    expect(gateMatches('amb.owl', 'amb.owl')).toBe(true);
    expect(gateMatches('amb.owls', 'amb.owl')).toBe(false);
  });

  it('refuses the sounds it names, logs it, and lets them through once cleared', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    audio.setGate('gallery', GALLERY_GATE);
    for (const id of ['night.bats', 'night.wolves', 'amb.owl', 'amb.rain', 'weather.thunder']) {
      expect(audio.gatedBy(id)).toBe('gallery');
    }
    expect(audio.gatedBy('mg.go')).toBeNull();
    expect(audio.gatedBy('saw.stroke')).toBeNull();
    audio.sfx('night.eerie');
    expect(info).toHaveBeenCalledWith('[sound] night.eerie: refused (gallery)');
    // A refused loop never joins the playing ones.
    audio.loop('amb.meadow.night');
    expect(audio.playing.loops).not.toContain('amb.meadow.night');
    audio.clearGate('gallery');
    expect(audio.gatedBy('night.bats')).toBeNull();
  });
});

describe('the Minigame Gallery (59, section 5)', () => {
  it('opening it leaves no ambience timer running, and gates the night, ambience and weather', () => {
    // From a rainy night on the trail: owls, twigs and thunder waiting their turn.
    ambience.set({ place: 'trail', biome: 'alpine', night: true, weather: 'rain' });
    expect(ambience.pending).toBeGreaterThan(0);
    const lift = quietForGallery();
    expect(ambience.pending).toBe(0);
    expect(audio.gatedBy('night.danger')).toBe('gallery');
    expect(audio.gatedBy('amb.wolfFar')).toBe('gallery');
    expect(audio.gatedBy('weather.rain')).toBe('gallery');
    // Closing it lifts the gate.
    lift();
    expect(audio.gatedBy('night.danger')).toBeNull();
  });

  it('the Gallery’s mode quiets the sound while it’s up', () => {
    expect(GALLERY_MODE).toMatch(/useEffect\(\(\) => quietForGallery\(\), \[\]\)/);
  });
});
