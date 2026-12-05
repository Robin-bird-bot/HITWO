/**
 * The card reveal's timing, cues and input (47-opportunities-and-new-challenges.md,
 * sections 3 and 12).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import manifest from '../../../public/assets/audio/manifest.json';
import {
  backColors,
  backFile,
  bangColor,
  cuesOnSkip,
  faceUpAt,
  revealCues,
  revealFrame,
  revealKey,
  revealPress,
  stingFor,
  type Cue,
} from './revealTimeline';

const R = BALANCE.ui.cardReveal;
const FULL = { faceUp: false, reduced: false };
const FACE_UP = { faceUp: true, reduced: false };
const REDUCED = { faceUp: false, reduced: true };
const cueAt = (o: typeof FULL, cue: Cue) => revealCues(o).find((c) => c.cue === cue)?.at;

describe('47 section 3.3: the sting by tier and kind', () => {
  it('a drum for each challenge tier, three arpeggio runs for opportunities', () => {
    expect([1, 2, 3, 4, 5].map((t) => stingFor('challenge', t))).toEqual([
      'reveal.challenge.1',
      'reveal.challenge.2',
      'reveal.challenge.3',
      'reveal.challenge.4',
      'reveal.challenge.5',
    ]);
    expect([1, 2, 3, 4, 5].map((t) => stingFor('opportunity', t))).toEqual([
      'reveal.opportunity.1',
      'reveal.opportunity.2',
      'reveal.opportunity.3',
      'reveal.opportunity.3',
      'reveal.opportunity.3',
    ]);
  });

  it('every sting is in the manifest, made, on the effects bus', () => {
    const sounds = manifest.sounds as Record<
      string,
      { files: string[]; bus: string; status: string }
    >;
    for (const kind of ['challenge', 'opportunity'] as const) {
      for (let t = 1; t <= 5; t++) {
        const s = sounds[stingFor(kind, t)];
        expect(s, stingFor(kind, t)).toMatchObject({ bus: 'sfx', status: 'made' });
      }
    }
  });

  it('the backs and the "!" follow the tier’s colors (section 3.2)', () => {
    expect(backFile('challenge', 3)).toBe('cards/backs/challenge-3.webp');
    expect(backFile('opportunity', 9)).toBe('cards/backs/opportunity-5.webp');
    expect(backColors('challenge', 1)).toEqual({ bg: '#D9533F', line: '#6E140C' });
    // The tier color: the background below Tier IV, the line color from IV.
    expect([1, 2, 3, 4, 5].map((t) => bangColor('challenge', t))).toEqual([
      '#D9533F',
      '#A3202F',
      '#64091A',
      '#C7313A',
      '#7E1222',
    ]);
    expect(bangColor('opportunity', 4)).toBe('#FFFFFF');
  });
});

describe('47 section 3.1: the sequence', () => {
  it('the music stops at the "!" and the game’s piece starts as the flip ends', () => {
    expect(cueAt(FULL, 'sting')).toBe(R.bangAtSec);
    expect(cueAt(FULL, 'musicStop')).toBe(R.bangAtSec);
    expect(cueAt(FULL, 'deal')).toBe(R.dealAtSec);
    expect(cueAt(FULL, 'flip')).toBe(R.flipAtSec);
    expect(cueAt(FULL, 'musicStart')).toBeCloseTo(R.flipAtSec + R.flipSec);
    expect(faceUpAt(FULL)).toBeCloseTo(1.25);
  });

  it('the "!" pops past full size and settles, then fades as the card arrives', () => {
    expect(revealFrame(0.1, FULL).bang).toBeNull();
    const peak = Math.max(
      ...Array.from(
        { length: 20 },
        (_, i) => revealFrame(R.bangAtSec + (i / 20) * R.bangPopSec, FULL).bang?.scale ?? 0,
      ),
    );
    expect(peak).toBeCloseTo(R.bangScale, 1);
    expect(revealFrame(R.bangAtSec + R.bangPopSec, FULL).bang?.scale).toBeCloseTo(1);
    expect(revealFrame(R.dealAtSec + R.dealSec, FULL).bang).toBeNull();
  });

  it('the card deals tilted from above, settles, flips to its poster, and waits with a bob', () => {
    const before = revealFrame(R.dealAtSec - 0.01, FULL);
    expect(before.card).toMatchObject({ opacity: 0, from: 1, front: false });
    expect(revealFrame(R.dealAtSec, FULL).card.rotate).toBeCloseTo(R.dealTiltDeg);
    const dealt = revealFrame(R.dealAtSec + R.dealSec, FULL);
    expect(dealt.card.from).toBeCloseTo(0);
    expect(dealt.card.rotate).toBeCloseTo(0);
    expect(dealt.dim).toBeCloseTo(R.dim);
    // Halfway through the flip it's edge-on, then the poster shows.
    expect(revealFrame(R.flipAtSec + R.flipSec / 2, FULL).card.scaleX).toBeCloseTo(0);
    expect(revealFrame(R.flipAtSec + R.flipSec * 0.4, FULL).card.front).toBe(false);
    expect(revealFrame(R.flipAtSec + R.flipSec * 0.6, FULL).card.front).toBe(true);
    const up = revealFrame(faceUpAt(FULL), FULL);
    expect(up).toMatchObject({ settled: true, hint: 0 });
    expect(up.card.scaleX).toBeCloseTo(1);
    // CLICK TO OPEN fades in a second later.
    expect(revealFrame(faceUpAt(FULL) + R.hintAfterSec + 0.5, FULL).hint).toBe(1);
    expect(Math.abs(revealFrame(faceUpAt(FULL) + R.bobSec / 4, FULL).bob)).toBeCloseTo(R.bobPx);
  });

  it('a click skips to the face-up card: the sting still plays, and the music starts', () => {
    expect(cuesOnSkip(FULL, new Set())).toEqual(['sting', 'musicStart']);
    expect(cuesOnSkip(FULL, new Set<Cue>(['sting', 'musicStop', 'deal']))).toEqual(['musicStart']);
    expect(cuesOnSkip(FULL, new Set<Cue>(['sting', 'musicStart']))).toEqual([]);
    const s = { settled: false, split: false, lifting: false, chosen: 0 };
    expect(revealPress(s, 'back')).toBe('skip');
    expect(revealKey(s, 'x')).toBe('skip');
  });

  it('a card revealed before deals face up, with no "!" and no sting', () => {
    expect(revealCues(FACE_UP).map((c) => c.cue)).toEqual(['musicStop', 'deal', 'musicStart']);
    expect(cuesOnSkip(FACE_UP, new Set())).toEqual(['musicStart']);
    for (let t = 0; t <= 2; t += 0.1) {
      const f = revealFrame(t, FACE_UP);
      expect(f.bang).toBeNull();
      expect(f.card.front).toBe(true);
    }
    expect(faceUpAt(FACE_UP)).toBeCloseTo(R.dealAtSec + R.dealSec);
  });

  it('reduced motion: the face-up card fades in where it settles, with the sting and the music', () => {
    expect(revealCues(REDUCED).map((c) => c.cue)).toEqual(['sting', 'musicStop', 'musicStart']);
    for (let t = 0; t <= 2; t += 0.1) {
      const f = revealFrame(t, REDUCED);
      expect(f.bang).toBeNull();
      expect(f.card).toMatchObject({ from: 0, rotate: 0, scaleX: 1, front: true });
      expect(f.bob).toBe(0);
    }
    expect(revealFrame(R.bangAtSec + R.flipSec / 2, REDUCED).card.opacity).toBeCloseTo(0.5);
    expect(revealCues({ faceUp: true, reduced: true }).map((c) => c.cue)).toEqual([
      'musicStop',
      'musicStart',
    ]);
  });
});

describe('47 section 15.5: a Split Path’s clicks and keys', () => {
  const up = { settled: true, split: true, lifting: false, chosen: 0 };
  it('clicking a card picks it; the background does nothing', () => {
    expect(revealPress(up, 1)).toEqual({ open: 1 });
    expect(revealPress(up, 0)).toEqual({ open: 0 });
    expect(revealPress(up, 'back')).toBe('none');
  });

  it('← → choose, Enter picks the chosen one', () => {
    expect(revealKey(up, 'ArrowRight')).toEqual({ choose: 1 });
    expect(revealKey(up, 'ArrowLeft')).toEqual({ choose: 0 });
    expect(revealKey({ ...up, chosen: 1 }, 'Enter')).toEqual({ open: 1 });
  });

  it('one card: a click anywhere, Enter or Space opens it; nothing while it lifts', () => {
    const one = { ...up, split: false };
    expect(revealPress(one, 'back')).toEqual({ open: 0 });
    expect(revealKey(one, ' ')).toEqual({ open: 0 });
    expect(revealKey(one, 'ArrowRight')).toBe('none');
    expect(revealPress({ ...one, lifting: true }, 'back')).toBe('none');
  });
});
