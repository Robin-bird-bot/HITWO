/**
 * Phase 12f (43-phase-12f.md), sections 4, 5 and 9: each run picks its
 * biomes, what changes by biome, and the station specials that went.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { BIOME_IDS, BIOMES } from '../content/biomes';
import { RESOURCES } from '../content/resources';
import { createGame } from './newGame';
import { biomeOfSection, CLASSIC_RUN, lastSectionIndex, pickRunBiomes } from './run';
import { deserialize, serialize } from './save';
import { biomeResources, scavengeSetup } from './scavenge/setup';
import { rolledTier } from './challenges/pick';
import { openStation } from './station/stock';
import { fixtureGame, fixtureHiker, hiker, run } from './test/fixtures';
import { generateSection, lineKindWeights } from './trail/generate';
import { seedRng } from './rng';
import { nextSpell } from './weather';
import type { BiomeId, GameState, LineKind, WeatherState } from './types';

const hikers = ['ash', 'birch'].map((id) => fixtureHiker(id));

describe('each run picks its biomes (section 4)', () => {
  it('one biome from each slot, Biome 3 from the Alpine, Lava Lands and Glacier Fields; the same for the same seed', () => {
    const seen = [new Set<BiomeId>(), new Set<BiomeId>(), new Set<BiomeId>()];
    for (let seed = 1; seed <= 300; seed++) {
      const run = pickRunBiomes(seed);
      expect(run).toHaveLength(3);
      run.forEach((b, i) => {
        expect(BALANCE.run.slots[i]).toContain(b);
        seen[i]?.add(b);
      });
      expect(pickRunBiomes(seed)).toEqual(run);
    }
    // Every option turns up.
    seen.forEach((s, i) => expect(s.size).toBe(BALANCE.run.slots[i]?.length));
    expect([...(seen[2] ?? [])].sort()).toEqual(['alpine', 'glacierFields', 'lavaLands']);
  });

  it('a new hike keeps its run and starts in its Biome 1', () => {
    const s = createGame({ seed: 42, hikers });
    expect(s.runBiomes).toEqual(pickRunBiomes(42));
    expect(s.section.biome).toBe(s.runBiomes[0]);
    expect(lastSectionIndex(s)).toBe(2);
  });

  it('an old save loads with the Meadow, the Boreal Forest and the Alpine', () => {
    const s = fixtureGame();
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    delete old.runBiomes;
    old.saveVersion = 31;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.runBiomes).toEqual([...CLASSIC_RUN]);
      expect(biomeOfSection(loaded.state, 1)).toBe('borealForest');
    }
  });

  it('the station after Biome 1 makes the run’s Biome 2, whichever it is', () => {
    const s = fixtureGame({ seed: 3 });
    s.runBiomes = ['lakeCountry', 'paintedHills', 'lavaLands'];
    const visit = openStation(s);
    expect(visit.next.biome).toBe('paintedHills');
    expect(visit.next.tier).toBe(2);
  });

  it('challenges in Biome 2 use Biome 2’s tier table, whichever biome it is', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const a = fixtureGame({ seed });
      a.sectionIndex = 1;
      a.section.biome = 'borealForest';
      const b = fixtureGame({ seed });
      b.sectionIndex = 1;
      b.section.biome = 'marshland';
      const tile = { id: `tile-${seed}` };
      expect(rolledTier(b, tile)).toBe(rolledTier(a, tile));
    }
  });

  it('one table names every biome; each Biome 3 has its summit', () => {
    // Eleven in the run's slots, and the Nightmare Lands in none (56, section 10.1).
    expect(BIOME_IDS).toHaveLength(12);
    expect(BALANCE.run.slots.flat()).not.toContain('nightmareLands');
    expect(BIOMES.oregonCoast).toMatchObject({ name: 'Oregon Coast', the: 'the Oregon Coast' });
    expect(BIOMES.lakeCountry.the).toBe('Lake Country');
    for (const slot of BALANCE.run.slots) {
      for (const b of slot) expect(BIOMES[b].slot).toBe(BALANCE.run.slots.indexOf(slot));
    }
    expect(BIOMES.alpine.summitName).toBe('Mount Jefferson');
    expect(BIOMES.lavaLands.summitName).toBe('Newberry Crater Rim');
    expect(BIOMES.glacierFields.summitName).toBe('Mount Hood');
    expect(BIOMES.nightmareLands.summitName).toBe('Three Fingered Jack');
    expect(BIOMES.marshland.base).toBe('borealForest');
    expect(BIOMES.nightmareLands.base).toBe('borealForest');
  });
});

describe('what changes by biome (section 5)', () => {
  it('every biome has node weights and weather odds that add to 100', () => {
    for (const b of BIOME_IDS) {
      expect(BALANCE.biomes.nodeWeights[b]).toBeDefined();
      const odds = BALANCE.biomes.weatherOdds[b];
      expect(Object.values(odds).reduce((a, n) => a + n, 0)).toBe(100);
    }
  });

  it('in the Painted Hills, Bones weigh 3 within Wildlife, and the scavenge says so', () => {
    const s = fixtureGame();
    s.section.biome = 'paintedHills';
    const tile = s.section.tiles[hiker(s, 'ash').tileId]!;
    tile.nodes = [{ type: 'wildlife', revealed: true }];
    const setup = scavengeSetup(s, hiker(s, 'ash'));
    expect(setup.resourceWeight?.bones).toBe(3);
    expect(setup.bonuses).toContainEqual({
      source: 'Painted Hills',
      label: 'Painted Hills: Bones more likely',
      tone: 'info',
    });
    // Wildlife gives Meat, Fur, Oil and Bones: Bones at 3 against 1 each is half of
    // its resource cards (a quarter in the Meadow).
    const wild = RESOURCES.filter((r) => r.node === 'wildlife');
    const weight = (id: string) => setup.resourceWeight?.[id] ?? 1;
    const total = wild.reduce((a, r) => a + weight(r.id), 0);
    expect(weight('bones') / total).toBe(0.5);
    expect(1 / wild.length).toBe(0.25);
    // In the Meadow, nothing changes and no line shows.
    s.section.biome = 'meadow';
    expect(biomeResources(s, tile.nodes)).toBeUndefined();
    expect(scavengeSetup(s, hiker(s, 'ash')).bonuses.some((b) => b.tone === 'info')).toBe(false);
  });

  it('the line names only what this tile gives, more and less likely', () => {
    const s = fixtureGame();
    s.section.biome = 'paintedHills';
    expect(biomeResources(s, [{ type: 'forest' }])?.label).toBe('Painted Hills: Wood less likely');
    expect(biomeResources(s, [{ type: 'river' }])?.label).toBe(
      'Painted Hills: Clay more likely, Fish less likely',
    );
    expect(biomeResources(s, [{ type: 'mountain' }])?.label).toBeUndefined();
  });

  it('the Alpine’s weather can be Snow; the Meadow’s never is', () => {
    const draw = (biome: BiomeId) => {
      const w: WeatherState = { today: 'clear', since: 1, ahead: [], rng: seedRng(7) };
      return Array.from({ length: 400 }, () => nextSpell(w, biome).weather);
    };
    expect(draw('alpine')).toContain('snow');
    expect(draw('meadow')).not.toContain('snow');
    expect(draw('highDesert').filter((w) => w === 'heatwave').length).toBeGreaterThan(
      draw('oregonCoast').filter((w) => w === 'heatwave').length,
    );
  });

  it('check-in draws the days past today again, with the next biome’s weather', () => {
    let snowy = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = fixtureGame({ seed });
      delete (s.weather as { hold?: true }).hold;
      s.runBiomes = ['meadow', 'borealForest', 'glacierFields'];
      s.sectionIndex = 1;
      const today = s.weather.today;
      openStation(s);
      expect(s.weather.today).toBe(today);
      expect(s.weather.ahead.length).toBeGreaterThanOrEqual(BALANCE.weather.forecastDays);
      if (s.weather.ahead.includes('snow')) snowy += 1;
    }
    // Glacier Fields snow 40% of spells; the Boreal Forest's would be 5%.
    expect(snowy).toBeGreaterThan(15);
  });

  it('a Marshland section’s lines are about 13% paved and 20% muddy; the Meadow’s 8% and 12%', () => {
    const share = (biome: BiomeId) => {
      const counts: Partial<Record<LineKind, number>> = {};
      let total = 0;
      for (let seed = 1; seed <= 300; seed++) {
        for (const l of generateSection(seedRng(seed), { biome, tier: 1 }).lines) {
          counts[l.kind] = (counts[l.kind] ?? 0) + 1;
          total += 1;
        }
      }
      return (k: LineKind) => (counts[k] ?? 0) / total;
    };
    const marsh = share('marshland');
    expect(marsh('paved')).toBeCloseTo(16 / 120, 1);
    expect(marsh('muddy')).toBeCloseTo(24 / 120, 1);
    const meadow = share('meadow');
    expect(meadow('paved')).toBeCloseTo(0.08, 1);
    expect(meadow('muddy')).toBeCloseTo(0.12, 1);
    // The multipliers apply before the weights are shared out.
    expect(lineKindWeights('marshland')).toMatchObject({ normal: 60, muddy: 24, paved: 16 });
  });
});

describe('the Cement Mixer and Taxi Service went (section 9)', () => {
  it('an old save drops a Cement Mixer offer, the Taxi Service marks and their log lines', () => {
    let s = fixtureGame({ seed: 5 });
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'wink' } });
    const old = JSON.parse(serialize(s)) as Record<string, unknown> & {
      station: GameState['station'] & Record<string, unknown>;
      log: Record<string, unknown>[];
    };
    old.saveVersion = 31;
    delete old.runBiomes;
    old.rejoinsUsed = 1;
    old.station.rejoined = true;
    old.station.special = {
      kind: 'special',
      id: 'special',
      special: 'cementMixer',
      price: 6,
    } as never;
    old.log.push(
      { kind: 'rejoined', hikerId: 'ash', price: 15, id: 999, day: 1, phase: 'morning' },
      { kind: 'bought', price: 6, special: 'cementMixer', id: 1000, day: 1, phase: 'morning' },
    );
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const st = loaded.state as GameState & { rejoinsUsed?: number };
    expect(st.rejoinsUsed).toBeUndefined();
    expect(st.station?.special).toBeUndefined();
    expect(st.station && 'rejoined' in st.station).toBe(false);
    expect(st.log.some((e) => (e.kind as string) === 'rejoined')).toBe(false);
    expect(st.log.some((e) => e.kind === 'bought' && e.special)).toBe(false);
  });
});
