import { describe, expect, it } from 'vitest';
import { ROSTER_BY_ID, voiceOf } from '../content/roster';
import { hiker, trailGame } from '../engine/test/fixtures';
import type { GameEvent, GameState } from '../engine';
import { BALANCE } from '../config/balance';
import { cuesFor } from './gameSounds';
import { voiceAllowed } from './hikerVoices';
import { known } from './testManifest';

const voice = (id: string) => voiceOf(ROSTER_BY_ID.get(id)!);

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

  it('say oof on an injury, yawn on Sleep, cheer on a passed challenge: one voice per action', () => {
    const s = trailGame(['wyatt', 'mom']);
    const ids = (events: object[]) =>
      cuesFor(
        events.map((e) => ev(s, e)),
        s,
        s,
      )
        .filter((c) => c.voice)
        .map((c) => c.id);
    expect(ids([{ kind: 'injury', hikerId: 'wyatt', injuries: 1, cause: 'x' }])).toEqual([
      'voice.man.oof',
    ]);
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
        { kind: 'injury', hikerId: 'wyatt', injuries: 1, cause: 'x' },
        { kind: 'injury', hikerId: 'mom', injuries: 1, cause: 'x' },
      ]),
    ).toEqual(['voice.man.oof']);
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
