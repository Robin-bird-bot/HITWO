import { describe, expect, it } from 'vitest';
import { ROSTER_BY_ID, voiceOf } from '../content/roster';
import { hiker, trailGame } from '../engine/test/fixtures';
import type { GameEvent, GameState } from '../engine';
import { BALANCE } from '../config/balance';
import { cuesFor, hurtCues } from './gameSounds';
import { voiceAllowed } from './hikerVoices';
import { known } from './testManifest';

const voice = (id: string) => voiceOf(ROSTER_BY_ID.get(id)!);
const OTHER = { kind: 'other' } as const;

/** An event as the log writes it. */
const ev = (s: GameState, body: object): GameEvent =>
  ({ ...body, id: s.nextEventId, day: s.day, phase: s.phase }) as GameEvent;

describe('hiker voices (36-phase-12b.md, section 10)', () => {
  it('follow Wyatt’s list, variants their base, animals and plush their family', () => {
    for (const id of ['wyatt', 'grandpaWink', 'grandpaSherman', 'jackson', 'ben', 'wywee']) {
      expect(voice(id)).toBe('man');
    }
    for (const id of ['mom', 'gdog', 'catie', 'leah', 'erin', 'mindy', 'madeline']) {
      expect(voice(id)).toBe('woman');
    }
    expect(voice('grammyClause')).toBe('woman');
    expect(voice('lelf')).toBe('woman');
    expect(voice('preparedWink')).toBe('man');
    expect(voice('graduateMom')).toBe('woman');
    expect(voice('finn')).toBe('dog');
    expect(voice('loki')).toBe('cat');
    expect(voice('pepper')).toBe('plush');
    // Every human on the roster has one.
    const humans = [...ROSTER_BY_ID.values()].filter((h) => h.family === 'human');
    expect(humans.filter((h) => !voiceOf(h)).map((h) => h.id)).toEqual([]);
  });

  it('grunt on an injury, yawn on Sleep, cheer on a passed challenge: one voice per action', () => {
    const s = trailGame(['wyatt', 'mom']);
    const ids = (events: object[]) =>
      cuesFor(
        events.map((e) => ev(s, e)),
        s,
        s,
      )
        .filter((c) => c.voice)
        .map((c) => c.id);
    // People grunt when hurt (59, section 2).
    expect(
      ids([{ kind: 'injury', hikerId: 'wyatt', injuries: 1, cause: 'x', source: OTHER }]),
    ).toEqual(['hurt.grunt']);
    expect(ids([{ kind: 'sleep', hikerId: 'mom' }])).toEqual(['voice.woman.yawn']);
    expect(
      ids([
        {
          kind: 'challenge',
          cardId: 'x',
          tileId: 'L',
          party: false,
          results: [{ hikerId: 'mom', passed: true }],
        },
      ]),
    ).toEqual(['voice.woman.cheer']);
    // Two moments in one action: just the first voice.
    expect(
      ids([
        { kind: 'injury', hikerId: 'wyatt', injuries: 1, cause: 'x', source: OTHER },
        { kind: 'injury', hikerId: 'mom', injuries: 1, cause: 'x', source: OTHER },
      ]),
    ).toEqual(['hurt.grunt']);
    expect(hiker(s, 'wyatt').characterId).toBe('wyatt');
  });

  it('play at most one every 1.5 s, and every voice id is in the manifest', () => {
    const gap = BALANCE.audio.voices.gapSec * 1000;
    expect(voiceAllowed(1000, -Infinity)).toBe(true);
    expect(voiceAllowed(1000 + gap - 1, 1000)).toBe(false);
    expect(voiceAllowed(1000 + gap, 1000)).toBe(true);
    for (const kind of ['man', 'woman', 'dog', 'cat', 'plush']) {
      for (const moment of ['oof', 'yawn', 'cheer'])
        expect(known(`voice.${kind}.${moment}`)).toBe(true);
    }
  });
});

describe('hurt sounds (59-injuries-slots-and-black-diamond.md, section 2)', () => {
  const H = BALANCE.injuries.sounds;
  const s = trailGame(['wyatt', 'finn', 'pepper']);
  const plain = (cues: { id: string; delay?: number }[]) =>
    cues.map((c) => [c.id, Number((c.delay ?? 0).toFixed(3))]);

  it('a person: the crack, then a grunt a moment later', () => {
    expect(plain(hurtCues(s, 'wyatt', false))).toEqual([
      ['hurt.crack', 0],
      ['hurt.grunt', H.voiceDelaySec],
    ]);
  });

  it('passing out: the crack, a groan (people) or the oof, then the old sting', () => {
    expect(plain(hurtCues(s, 'wyatt', true))).toEqual([
      ['hurt.crack', 0],
      ['hurt.groan', H.voiceDelaySec],
      ['passedOut', H.voiceDelaySec + H.stingDelaySec],
    ]);
    expect(plain(hurtCues(s, 'finn', true)).map(([id]) => id)).toEqual([
      'hurt.crack',
      'voice.dog.oof',
      'passedOut',
    ]);
  });

  it('pets and plush keep their oof', () => {
    expect(hurtCues(s, 'finn', false).map((c) => c.id)).toEqual(['hurt.crack', 'voice.dog.oof']);
    expect(hurtCues(s, 'pepper', false).map((c) => c.id)).toEqual([
      'hurt.crack',
      'voice.plush.oof',
    ]);
  });

  it('starts later with its strip, and every id is in the manifest', () => {
    const later = hurtCues(s, 'wyatt', false, 0.7);
    expect(later[0]!.delay).toBe(0.7);
    expect(later[1]!.delay).toBeCloseTo(0.7 + H.voiceDelaySec);
    for (const id of ['hurt.crack', 'hurt.grunt', 'hurt.groan', 'passedOut']) {
      expect(known(id)).toBe(true);
    }
  });

  it('cuesFor plays one crack and no old injury cue; with the flash on it leaves them to the flash', () => {
    const events = [
      { kind: 'injury', hikerId: 'wyatt', injuries: 1, cause: 'x', source: OTHER },
      { kind: 'injury', hikerId: 'finn', injuries: 1, cause: 'x', source: OTHER },
    ].map((e) => ev(s, e));
    const ids = cuesFor(events, s, s).map((c) => c.id);
    expect(ids.filter((id) => id === 'hurt.crack')).toHaveLength(1);
    expect(ids).not.toContain('injury');
    expect(ids).toContain('hurt.grunt');
    const flash = cuesFor(events, s, s, 0, { injuryFlash: true }).map((c) => c.id);
    expect(flash.filter((id) => id.startsWith('hurt.') || id === 'injury')).toEqual([]);
  });

  it('a hiker passing out in the same action groans, with one sting', () => {
    const events = [
      { kind: 'injury', hikerId: 'wyatt', injuries: 3, cause: 'x', source: OTHER },
      { kind: 'passedOut', hikerId: 'wyatt', countdown: 2, cause: 'x', source: OTHER },
    ].map((e) => ev(s, e));
    const ids = cuesFor(events, s, s).map((c) => c.id);
    expect(ids).toContain('hurt.groan');
    expect(ids).not.toContain('hurt.grunt');
    expect(ids.filter((id) => id === 'passedOut')).toHaveLength(1);
  });
});
