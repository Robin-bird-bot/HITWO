import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STATION_THEMES } from '../../content/stations';
import { known } from '../../audio/testManifest';
import { bubbleBox, bubbleRight, keeperBox } from './rangerLayout';

const S = BALANCE.ui.overhaul.station;

describe('the rangers, bigger (36-phase-12b.md, sections 14 and 15)', () => {
  it('gives every shopkeeper a scale, a voice and a speed', () => {
    for (const theme of STATION_THEMES) {
      const k = theme.shopkeeper;
      expect(k.scale, theme.id).toBeGreaterThanOrEqual(1);
      expect(known(`talk.${k.voice}`), `${theme.id}: talk.${k.voice}`).toBe(true);
      expect(k.letterMs, theme.id).toBeGreaterThan(0);
    }
  });

  it('uses the table’s scales, voices and speeds', () => {
    const by = (portrait: string) =>
      STATION_THEMES.find((t) => t.shopkeeper.portrait === portrait)?.shopkeeper;
    expect(by('fancy-finn')).toMatchObject({ scale: 1, voice: 'finn', letterMs: 32 });
    expect(by('chef-bear-ellie')).toMatchObject({ scale: 1.48, voice: 'ellie', letterMs: 34 });
    expect(by('bear-e-i')).toMatchObject({ scale: 1.26, voice: 'bear', letterMs: 36 });
    expect(by('bearnes-and-nobles')).toMatchObject({
      scale: 1.52,
      voice: 'bear',
      voiceRate: 0.9,
      letterMs: 36,
    });
    expect(by('rocco-raccoon')).toMatchObject({ scale: 1.25, voice: 'rocco', letterMs: 24 });
    expect(by('doctor-sckhunk')).toMatchObject({ scale: 1.26, voice: 'sckhunk', letterMs: 34 });
    expect(by('serious-businessman')).toMatchObject({
      scale: 1.7,
      voice: 'business',
      letterMs: 30,
    });
    expect(by('sleepy-wink')).toMatchObject({ scale: 2, voice: 'wink', letterMs: 62 });
  });

  it('keeps every ranger’s right edge put, clear of Rest & Go and the jukebox (left 1388)', () => {
    for (const theme of STATION_THEMES) {
      const box = keeperBox(theme.shopkeeper.scale);
      expect(box.left + box.width, theme.id).toBe(S.keeper.right);
    }
    expect(S.keeper.right).toBeLessThan(1388);
  });

  it('grows the ranger from the bottom right, so the feet stay on the floor', () => {
    const finn = keeperBox(1);
    const wink = keeperBox(2);
    expect(wink.left + wink.width).toBe(finn.left + finn.width);
    expect(wink.top + wink.height).toBe(finn.top + finn.height);
    expect(wink.width).toBe(finn.width * 2);
  });

  it('never lets the bubble overlap the ranger, nor be narrower than 420 px', () => {
    for (const theme of STATION_THEMES) {
      const { scale } = theme.shopkeeper;
      const bubble = bubbleBox(scale);
      expect(bubble.left + bubble.width + S.bubbleGapPx, theme.id).toBeLessThanOrEqual(
        keeperBox(scale).left,
      );
      expect(bubble.width, theme.id).toBeGreaterThanOrEqual(S.bubbleMinPx);
      expect(bubble.left, theme.id).toBeGreaterThan(360); // right of the fireplace's mantel
      expect(bubbleRight(scale)).toBe(keeperBox(scale).left - S.bubbleGapPx);
    }
    // Finn's bubble is as wide as before; Sleepy Wink's is the narrowest allowed.
    expect(bubbleBox(1).width).toBeGreaterThan(600);
    expect(bubbleBox(2).width).toBe(S.bubbleMinPx);
  });
});
