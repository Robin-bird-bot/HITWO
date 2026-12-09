/**
 * Birdsong (docs/design/23-minigames-final.md, sections 5 and 13): Tiers I
 * and II repeat the last song plus one note; Tier III and up make new
 * songs; a wrong note doesn't end the song; 3 strikes end that hiker's
 * game. And the notes crossing, turns, the end, Prepare, and the bot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { hookSound } from '../../ui/minigames/sound';
import { POPUPS } from '../popups';
import { birdsongBot } from './bot';
import {
  chirped,
  chirpsOf,
  crossed,
  decoysAt,
  listenSec,
  newChirps,
  newBirdsong,
  notesNow,
  pick,
  result,
  singer,
  singing,
  tick,
  type BirdsongState,
  type Chirp,
} from './logic';

const BS = BALANCE.minigames.birdsong;
const DT = 1 / 60;
const THREE = ['finn', 'mom', 'ellie'];

/** On to the answer: past the hand-off and the listening. */
function toAnswer(s0: BirdsongState): BirdsongState {
  let s = s0;
  for (let k = 0; k < 60 * 60 && s.phase !== 'answer' && !s.over; k++) s = tick(s, DT);
  return s;
}
/** Sing the song back right, then on to the next round. */
function singRight(s0: BirdsongState): BirdsongState {
  let s = toAnswer(s0);
  for (const c of s.song) s = pick(s, c);
  for (let k = 0; k < 60 * 5 && s.phase === 'after'; k++) s = tick(s, DT);
  return s;
}

describe('songs', () => {
  it.each([1, 2] as const)('Tier %i: each song is the last one plus one note', (tier) => {
    let s = newBirdsong({ tier }, THREE, 3);
    expect(s.song).toHaveLength(BS.firstLength);
    while (!s.over) {
      const before = s.song;
      s = singRight(s);
      if (s.over) break;
      expect(s.song).toHaveLength(before.length + 1);
      expect(s.song.slice(0, before.length)).toEqual(before);
    }
    expect(s.round).toBe(BS.tiers[tier].longest - BS.firstLength + 1);
  });

  it.each([3, 4, 5] as const)('Tier %i: every round is a new song, one note longer', (tier) => {
    let changed = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = newBirdsong({ tier }, THREE, seed);
      const before = s.song;
      s = singRight(s);
      expect(s.song).toHaveLength(before.length + 1);
      if (s.song.slice(0, before.length).join() !== before.join()) changed++;
    }
    expect(changed).toBeGreaterThan(5);
  });

  it('notes are colorless until they cross the middle', () => {
    let s = newBirdsong({ tier: 1 }, ['finn'], 1);
    for (let k = 0; k < 60 * 5 && s.phase !== 'listen'; k++) s = tick(s, DT);
    for (let k = 0; k < 60 * listenSec(s); k += 6) {
      for (const n of notesNow(s)) expect(n.lit).toBe(n.x >= BS.screenW / 2);
      s = tick(s, DT * 6);
    }
  });
});

describe('answering', () => {
  it('a wrong note is a strike, and the song goes on to its end', () => {
    let s = toAnswer(newBirdsong({ tier: 1 }, THREE, 2));
    const wrong = (s.song[0]! + 1) % s.colors;
    s = pick(s, wrong);
    expect(s.strikes.finn).toBe(1);
    expect(s.wrong).toEqual([0]);
    expect(s.phase).toBe('answer');
    s = pick(s, s.song[1]!);
    expect(s.phase).toBe('after');
    expect(s.out).toEqual([]);
  });

  it('3 strikes end that hiker’s game at once; play skips them after', () => {
    let s = toAnswer(newBirdsong({ tier: 3 }, ['finn', 'mom'], 5));
    s = { ...s, strikes: { finn: 2, mom: 0 } };
    s = pick(s, (s.song[0]! + 1) % s.colors);
    expect(s.out).toEqual(['finn']);
    expect(s.phase).toBe('after');
    // Mom sings every song from now on.
    for (let r = 0; r < 3 && !s.over; r++) {
      for (let k = 0; k < 60 * 5 && s.phase === 'after'; k++) s = tick(s, DT);
      expect(singer(s)).toBe('mom');
      s = singRight(s);
    }
  });

  it('everyone out ends it; hikers still in pass', () => {
    let s = toAnswer(newBirdsong({ tier: 1 }, ['finn'], 1));
    s = { ...s, strikes: { finn: 2 } };
    s = pick(s, (s.song[0]! + 1) % s.colors);
    for (let k = 0; k < 60 * 5 && !s.over; k++) s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
    let all = newBirdsong({ tier: 1 }, THREE, 4);
    while (!all.over) all = singRight(all);
    expect(result(all).safe).toEqual(THREE);
  });
});

describe('Prepare and the settings', () => {
  it('+1 strike for a hiker, slower notes, each song twice; colors and songs follow the settings', () => {
    const s = newBirdsong(
      { tier: 2, extraStrikes: { mom: 1 }, slower: 0.2, twice: true },
      THREE,
      1,
    );
    expect(s.strikeMax).toEqual({ finn: BS.strikes, mom: BS.strikes + 1, ellie: BS.strikes });
    expect(s.speed).toBeCloseTo(BS.tiers[2].speed * 0.8);
    expect(s.plays).toBe(2);
    expect(newBirdsong({ tier: 1, colors: 7 }, THREE, 1).colors).toBe(7);
    expect(newBirdsong({ tier: 1, songs: 'new' }, THREE, 1).mode).toBe('new');
    expect(newBirdsong({ tier: 5, songs: 'grow' }, THREE, 1).mode).toBe('grow');
  });
});

describe('the demo bot', () => {
  it('gets most notes right', () => {
    let right = 0;
    let all = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newBirdsong({ tier: 3 }, THREE, seed);
      const mem: Record<string, unknown> = {};
      const rng = seedRng(seed);
      for (let k = 0; k < 60 * 300 && !s.over; k++) {
        const c = birdsongBot(s, mem, rng, s.time);
        if (c !== null) {
          all++;
          if (s.song[s.answer.length] === c) right++;
          s = pick(s, c);
        }
        s = tick(s, DT);
      }
    }
    expect(right / all).toBeGreaterThan(0.8);
  });
});

describe('chirps, the extra-notes fix and decoys (57 §10)', () => {
  /**
   * Plays a whole game's sounds the way the screen does (a chirp only when
   * the count goes up), singing every song back right; what sounded while
   * listening, and while answering.
   */
  function sounds(s0: BirdsongState) {
    let s = s0;
    let heard = 0;
    const listen: Chirp[][] = [];
    let during: Chirp[] = [];
    let answering = 0;
    for (let k = 0; k < 60 * 600 && !s.over; k++) {
      const was = s.phase;
      s = tick(s, DT);
      const fresh = newChirps(s, heard);
      heard = chirped(s);
      if (s.phase === 'listen') during.push(...fresh);
      else answering += fresh.length;
      if (was === 'listen' && s.phase !== 'listen') {
        listen.push(during);
        during = [];
      }
      if (s.phase === 'answer') for (const c of s.song) s = pick(s, c);
    }
    return { listen, answering };
  }

  it('a listen phase plays exactly the song’s notes (twice with the notebook), none after', () => {
    for (const twice of [false, true])
      for (const tier of [1, 3, 5] as const) {
        const s = newBirdsong({ tier, twice }, ['a'], 4);
        // Each listen: the notes in order, once (or twice), and the song's decoys each play.
        let k = 0;
        let game = s;
        const { listen, answering } = sounds(s);
        expect(answering).toBe(0);
        expect(listen.length).toBeGreaterThan(1);
        for (const heard of listen) {
          // Re-run to the same round to compare with its song.
          game = toAnswer(game);
          const notes = heard.filter((c) => c.note !== null);
          expect(notes.map((c) => c.color)).toEqual(
            twice ? [...game.song, ...game.song] : game.song,
          );
          expect(heard.length - notes.length).toBe(game.decoys.length * (twice ? 2 : 1));
          for (const c of game.song) game = pick(game, c);
          for (let i = 0; i < 60 * 5 && game.phase === 'after'; i++) game = tick(game, DT);
          k++;
        }
        expect(k).toBe(listen.length);
      }
  });

  it('crossed counts the notes past the middle in this play, from 0 again on the second', () => {
    let s = newBirdsong({ tier: 2, twice: true }, ['a'], 2);
    for (let k = 0; k < 600 && s.phase !== 'listen'; k++) s = tick(s, DT);
    const seen: number[] = [];
    for (let k = 0; k < 60 * 30 && s.phase === 'listen'; k++) {
      seen.push(crossed(s));
      s = tick(s, DT);
    }
    // Up to the song's length, back to 0 for the second play, up again.
    const n = s.song.length;
    const drops = seen.filter((c, k) => k > 0 && c < seen[k - 1]!);
    expect(drops).toEqual([0]);
    expect(Math.max(...seen)).toBe(n);
    expect(crossed(s)).toBe(0);
  });

  it('hookSound(note, 8) is mg.note8; 9 clamps to 8', () => {
    expect(hookSound('note', 8)).toEqual({ id: 'mg.note8' });
    expect(hookSound('note', 7)).toEqual({ id: 'mg.note7' });
    expect(hookSound('note', 9)).toEqual({ id: 'mg.note8' });
  });

  it('decoys by tier: none at I–II, 1 at III, 2 at IV–V; never before the first note or after the last', () => {
    expect([1, 2, 3, 4, 5].map((t) => decoysAt(t as 1))).toEqual([0, 0, 1, 2, 2]);
    for (const tier of [1, 2, 3, 4, 5] as const)
      for (let seed = 1; seed <= 30; seed++) {
        let s = newBirdsong({ tier }, ['a', 'b'], seed);
        for (let round = 0; round < 4 && !s.over; round++) {
          const gaps = s.song.length - 1;
          expect(s.decoys).toHaveLength(Math.min(decoysAt(tier), gaps));
          // At most one in a gap, halfway between two notes.
          const after = s.decoys.map((d) => d.after);
          expect(new Set(after).size).toBe(after.length);
          const chirps = chirpsOf(s);
          expect(chirps[0]!.note).toBe(0);
          expect(chirps.at(-1)!.note).toBe(s.song.length - 1);
          for (const d of s.decoys) {
            expect(d.after).toBeGreaterThanOrEqual(0);
            expect(d.after).toBeLessThan(gaps);
          }
          s = singRight(s);
        }
      }
  });

  it('Tier III–IV decoys are other birds; Tier V’s sound like notes in play, not the next one', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const tier of [3, 4] as const)
        for (const d of newBirdsong({ tier }, ['a'], seed).decoys) expect(d.color).toBeNull();
      let s = newBirdsong({ tier: 5 }, ['a'], seed);
      for (let round = 0; round < 3 && !s.over; round++) {
        for (const d of s.decoys) {
          expect(d.color).not.toBeNull();
          expect(d.color!).toBeGreaterThanOrEqual(0);
          expect(d.color!).toBeLessThan(s.colors);
          expect(d.color).not.toBe(s.song[d.after + 1]);
        }
        s = singRight(s);
      }
    }
  });

  it('the bird sings on every chirp, real or not, and only then', () => {
    let s = newBirdsong({ tier: 4 }, ['a'], 6);
    s = singRight(singRight(s));
    expect(s.decoys.length).toBeGreaterThan(0);
    for (let k = 0; k < 600 && s.phase !== 'listen'; k++) s = tick(s, DT);
    const start = s.time;
    const chirps = chirpsOf(s);
    let sang = 0;
    let quiet = 0;
    for (let k = 0; k < 60 * 30 && s.phase === 'listen'; k++) {
      const t = s.time - start;
      const near = chirps.some((c) => t >= c.at && t - c.at < BS.singSec);
      expect(singing(s)).toBe(near);
      if (near) sang++;
      else quiet++;
      s = tick(s, DT);
    }
    expect(sang).toBeGreaterThan(0);
    expect(quiet).toBeGreaterThan(0);
    // Each decoy is halfway between two notes' crossings.
    for (const c of chirps.filter((x) => x.note === null)) {
      const i = chirps.indexOf(c);
      expect(c.at).toBeCloseTo((chirps[i - 1]!.at + chirps[i + 1]!.at) / 2);
    }
  });

  it('the pop-up: other birds at Tiers III–IV, extra notes at Tier V, none below', () => {
    const lines = (tier: number) =>
      POPUPS.birdsong!.rules({ tier }).map((r) => [
        r.text.map((p) => p.text).join(''),
        r.when ?? '',
      ]);
    for (const tier of [1, 2])
      expect(lines(tier).some(([t]) => t!.includes('remember'))).toBe(false);
    for (const tier of [3, 4])
      expect(lines(tier)).toContainEqual([
        'Other birds chirp too. Only remember the notes you see.',
        'TIERS III AND IV',
      ]);
    expect(lines(5)).toContainEqual([
      'The bird sings extra notes that don’t show. Only remember the notes you see.',
      'TIER V AND UP',
    ]);
  });
});
