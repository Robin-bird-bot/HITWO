/**
 * The Trail Sign (51-past-hikes-pop-up-shops-and-trail-signs.md, section 6
 * and section 12's Trail Sign list): its picks, its look while a hiker
 * stands there, the posters it shows, its sounds and old saves.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { cuesFor } from '../../audio/gameSounds';
import { TEST_MANIFEST } from '../../audio/testManifest';
import { createGame } from '../newGame';
import { deserialize, SAVE_VERSION, serialize } from '../save';
import { fixtureHiker } from '../test/fixtures';
import type { GameState, Tile } from '../types';
import { cardShown } from './reveal';
import { pickSignTargets, signArrival, signShown, signTargetsFor } from './trailSign';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
const game = (seed: number) => createGame({ seed, hikers: HIKERS, startingResources: false });
const signsOf = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter((t) => t.special === 'trailSign');

/** The first seeds whose first biome has a Trail Sign. */
const SEEDS: number[] = [];
for (let seed = 1; SEEDS.length < 12 && seed < 400; seed++) {
  if (signsOf(game(seed)).length) SEEDS.push(seed);
}

/** A game with a sign, and the sign. */
function withSign(seed = SEEDS[0]!): { s: GameState; sign: Tile } {
  const s = game(seed);
  return { s, sign: signsOf(s)[0]! };
}

/** Everything but the signs' picks. */
const withoutPicks = (s: GameState) => {
  const copy = structuredClone(s);
  for (const t of Object.values(copy.section.tiles)) delete t.signTargets;
  return copy;
};

describe('51 §6.1: a Trail Sign’s tiles', () => {
  it('are 1 to 3 tiles with a card, never the trailhead, checkpoint, a Mystery or the sign', () => {
    expect(SEEDS.length).toBeGreaterThan(5);
    const counts = new Set<number>();
    for (const seed of SEEDS) {
      const s = game(seed);
      for (const sign of signsOf(s)) {
        const picks = sign.signTargets ?? [];
        expect(picks.length).toBeGreaterThanOrEqual(1);
        expect(picks.length).toBeLessThanOrEqual(3);
        counts.add(picks.length);
        expect(new Set(picks).size).toBe(picks.length);
        for (const id of picks) {
          const t = s.section.tiles[id]!;
          expect(t.kind).toBe('normal');
          expect(t.id).not.toBe(sign.id);
          expect(t.special).not.toBe('mystery');
          expect(t.special).not.toBe('trailSign');
          expect(!!t.revealedCard || !!t.opportunity || t.special === 'opportunity').toBe(true);
          if (t.revealedCard) expect(CARDS[t.revealedCard.cardId]).toBeDefined();
        }
      }
    }
    expect([...counts].every((n) => BALANCE.trail.trailSign.picks.includes(n))).toBe(true);
    expect(counts.size).toBeGreaterThan(1);
  });

  it('are the same for a seed', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const a = signsOf(game(seed)).map((t) => t.signTargets);
      const b = signsOf(game(seed)).map((t) => t.signTargets);
      expect(a).toEqual(b);
    }
  });

  it('use their own stream: picking changes nothing else, the main stream included', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const s = game(seed);
      const before = withoutPicks(s);
      const again = structuredClone(s);
      pickSignTargets(again);
      expect(withoutPicks(again)).toEqual(before);
      expect(again.rng).toEqual(s.rng);
      // A game with no signs gets no picks at all.
      for (const t of Object.values(again.section.tiles)) {
        if (t.special !== 'trailSign') expect(t.signTargets).toBeUndefined();
      }
    }
  });
});

describe('51 §6.1: while a hiker stands on it', () => {
  it('its tiles show, and stop showing when nobody is there', () => {
    const { s, sign } = withSign();
    expect(signShown(s).size).toBe(0);
    s.hikers[0]!.tileId = sign.id;
    const shown = signShown(s);
    const withCards = (sign.signTargets ?? []).filter((id) => s.section.tiles[id]?.revealedCard);
    expect([...shown.keys()].sort()).toEqual([...withCards].sort());
    for (const v of shown.values()) expect(v).toBe(sign.id);
    // A hiker who's left the hike doesn't count.
    s.hikers[0]!.status = 'abandoned';
    expect(signShown(s).size).toBe(0);
    s.hikers[0]!.status = 'active';
    s.hikers[0]!.tileId = s.section.trailheadId;
    expect(signShown(s).size).toBe(0);
  });

  it('it’s a look, not a reveal: the cards stay hidden', () => {
    const { s, sign } = withSign();
    s.hikers[0]!.tileId = sign.id;
    signArrival(s, [s.hikers[0]!.id], sign.id);
    for (const id of sign.signTargets ?? []) {
      const t = s.section.tiles[id]!;
      expect(t.revealedCard).toBeDefined();
      expect(cardShown(t)).toBe(false);
      expect(t.revealedCard!.hidden).toBe(true);
    }
    expect(s.log.some((e) => e.kind === 'revealedCard')).toBe(false);
  });

  it('on arrival, an opportunity it shows gets its card, from the sign’s own stream', () => {
    // The seeds whose sign shows an opportunity tile with no card yet.
    let found = 0;
    for (const seed of SEEDS) {
      const { s, sign } = withSign(seed);
      const opp = (sign.signTargets ?? []).find((id) => !s.section.tiles[id]!.revealedCard);
      if (!opp) continue;
      found += 1;
      const rng = structuredClone(s.rng);
      signArrival(s, [s.hikers[0]!.id], sign.id);
      expect(s.section.tiles[opp]!.revealedCard?.hidden).toBe(true);
      expect(CARDS[s.section.tiles[opp]!.revealedCard!.cardId]?.kind).toBe('opportunity');
      expect(s.rng).toEqual(rng);
      // The same card for the same seed.
      const again = withSign(seed);
      signArrival(again.s, [again.s.hikers[0]!.id], again.sign.id);
      expect(again.s.section.tiles[opp]!.revealedCard).toEqual(s.section.tiles[opp]!.revealedCard);
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('51 §6.2: the sounds', () => {
  it('the reveal plays, then a pop per tile, a step higher each time', () => {
    const { s, sign } = withSign();
    s.hikers[0]!.tileId = sign.id;
    const before = structuredClone(s);
    const from = s.log.length;
    signArrival(s, [s.hikers[0]!.id], sign.id);
    const cues = cuesFor(s.log.slice(from), before, s, 0.5);
    const look = s.log.at(-1)!;
    const n = look.kind === 'signLook' ? look.cards.length : 0;
    expect(cues.filter((c) => c.id === 'space.trailSign.reveal')).toEqual([
      { id: 'space.trailSign.reveal', delay: 0.5 },
    ]);
    const pops = cues.filter((c) => c.id === 'space.trailSign.pop');
    expect(pops).toHaveLength(n);
    const T = BALANCE.ui.trailSign;
    pops.forEach((p, i) => {
      expect(p.delay).toBeCloseTo(0.5 + T.popStartSec + i * T.popGapSec);
      expect(p.version).toBe(i % 3);
    });
    expect(TEST_MANIFEST.sounds['space.trailSign.reveal']).toBeDefined();
    expect(TEST_MANIFEST.sounds['space.trailSign.pop']?.files).toHaveLength(3);
  });
});

describe('51 §6.1: saves', () => {
  it('a save from before signs had tiles gets the same picks on load', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(44);
    const { s, sign } = withSign();
    const picks = sign.signTargets;
    const old = structuredClone(s);
    for (const t of Object.values(old.section.tiles)) delete t.signTargets;
    old.saveVersion = 43;
    const loaded = deserialize(serialize(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.section.tiles[sign.id]?.signTargets).toEqual(picks);
    expect(signTargetsFor(loaded.state, loaded.state.section.tiles[sign.id]!)).toEqual(picks);
  });
});
