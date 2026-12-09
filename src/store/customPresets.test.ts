import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { CUSTOM_RULE_BY_ID } from '../content/customRules';
import { OFFERED_ITEMS } from '../content/items';
import { customReset, readCustomRules, sameRules, type CustomRules } from '../engine/custom';
import { CUSTOM_GAME_TILES, keptRules } from './customKept';
import {
  addCustomPreset,
  deleteCustomPreset,
  nextPresetName,
  normalizePass,
  renameCustomPreset,
  saveCustomPreset,
  setLastCustom,
  type TrailPass,
} from './passes';

const MAX = BALANCE.custom.presetsMax;

const fresh = (): TrailPass => normalizePass({ id: 'p_1', name: 'Wyatt' })!;

const storm = (): CustomRules => CUSTOM_RULE_BY_ID.storm.pick(customReset(), 2);

describe('Custom presets on the pass (56, sections 6 and 25)', () => {
  it('a pass from before Custom gets no presets and no last setup', () => {
    const p = fresh();
    expect(p.record.customPresets).toEqual([]);
    expect(p.record.lastCustom).toBeNull();
  });

  it('saves a preset, and it reads back after a round trip', () => {
    const p = addCustomPreset(fresh(), '  Storm   week ', storm());
    expect(p.record.customPresets).toHaveLength(1);
    expect(p.record.customPresets[0]!.name).toBe('Storm week');
    const back = normalizePass(JSON.parse(JSON.stringify(p)))!;
    expect(back.record.customPresets[0]!.name).toBe('Storm week');
    expect(sameRules(back.record.customPresets[0]!.rules, storm())).toBe(true);
  });

  it('starts a new preset as "Custom {n}", the first not taken', () => {
    let p = fresh();
    expect(nextPresetName(p)).toBe('Custom 1');
    p = addCustomPreset(p, 'Custom 2', storm());
    expect(nextPresetName(p)).toBe('Custom 3');
    p = addCustomPreset(p, 'Mine', storm());
    expect(nextPresetName(p)).toBe('Custom 3');
  });

  it('keeps names to 1–16 characters', () => {
    expect(addCustomPreset(fresh(), '   ', storm()).record.customPresets).toEqual([]);
    const long = addCustomPreset(fresh(), 'A very long preset name indeed', storm());
    expect(long.record.customPresets[0]!.name).toHaveLength(BALANCE.custom.presetNameMax);
  });

  it(`holds at most ${MAX}`, () => {
    let p = fresh();
    for (let i = 0; i < MAX + 2; i++) p = addCustomPreset(p, `P${i}`, storm());
    expect(p.record.customPresets).toHaveLength(MAX);
    expect(p.record.customPresets.at(-1)!.name).toBe(`P${MAX - 1}`);
    // An over-full pass (from elsewhere) is cut back when read.
    const raw = JSON.parse(JSON.stringify(p));
    raw.record.customPresets.push({ name: 'Extra', rules: customReset() });
    expect(normalizePass(raw)!.record.customPresets).toHaveLength(MAX);
  });

  it('a loaded preset’s SAVE writes over it, RENAME renames it, DELETE removes it', () => {
    let p = addCustomPreset(fresh(), 'One', customReset());
    p = addCustomPreset(p, 'Two', customReset());
    p = saveCustomPreset(p, 1, storm());
    expect(sameRules(p.record.customPresets[1]!.rules, storm())).toBe(true);
    expect(sameRules(p.record.customPresets[0]!.rules, customReset())).toBe(true);
    p = renameCustomPreset(p, 0, 'Uno');
    expect(p.record.customPresets.map((x) => x.name)).toEqual(['Uno', 'Two']);
    expect(renameCustomPreset(p, 0, '  ')).toBe(p);
    p = deleteCustomPreset(p, 0);
    expect(p.record.customPresets.map((x) => x.name)).toEqual(['Two']);
    expect(deleteCustomPreset(p, 5)).toBe(p);
  });

  it('remembers the last setup started, and reads it back', () => {
    const p = setLastCustom(fresh(), storm());
    const back = normalizePass(JSON.parse(JSON.stringify(p)))!;
    expect(sameRules(back.record.lastCustom!, storm())).toBe(true);
  });

  it('reads damaged rules leniently: Medium’s for what’s wrong, nothing unknown kept', () => {
    const r = readCustomRules({
      biomes: ['alpine', 'moon', 'random', 'meadow', 'meadow'],
      tilesPerBiome: 40,
      dials: { injuryLimit: 'lots', luckBonus: -9, kitPicks: { add: 1, max: null } },
      storm: 'hurricane',
      weather: 'snow',
      gamesOff: ['bee-attack', 3, 'bee-attack'],
      twists: { smog: 2, oneLife: 2, wat: 1 },
      helpers: ['extraHeart', 'nope'],
    })!;
    expect(r.biomes).toEqual(['alpine', 'random', 'meadow']);
    expect(r.tilesPerBiome).toBe(9);
    expect(r.dials.injuryLimit).toBe(3);
    expect(r.dials.luckBonus).toBe(-2);
    expect(r.dials.kitPicks).toEqual({ add: 1, max: null });
    expect(r.storm).toBe('off');
    expect(r.weather).toBe('snow');
    expect(r.gamesOff).toEqual(['bee-attack']);
    // One Life has one step: a 2 isn't kept.
    expect(r.twists).toEqual({ smog: 2 });
    expect(r.helpers).toEqual(['extraHeart']);
    expect(readCustomRules('nonsense')).toBeNull();
    expect(sameRules(readCustomRules({})!, customReset())).toBe(true);
  });

  it('drops games and items the game no longer has from presets and the last setup', () => {
    const game = CUSTOM_GAME_TILES[0]!.key;
    const item = OFFERED_ITEMS[0]!.id;
    // A game or item taken out since the setup was saved (Trail Gauntlet, say).
    const saved = {
      ...storm(),
      gamesOff: [game, 'trail-gauntlet-retired'],
      itemsOff: [item, 'retiredItem'],
    } as CustomRules;
    const p = setLastCustom(addCustomPreset(fresh(), 'Old', saved), saved);
    const back = normalizePass(JSON.parse(JSON.stringify(p)))!;
    for (const rules of [back.record.customPresets[0]!.rules, back.record.lastCustom!]) {
      expect(rules.gamesOff).toEqual([game]);
      expect(rules.itemsOff).toEqual([item]);
    }
    // So the preset still matches the last setup: it opens loaded, not changed.
    expect(sameRules(back.record.customPresets[0]!.rules, back.record.lastCustom!)).toBe(true);
  });

  it('keeps every game and item the window lists', () => {
    const all = {
      ...customReset(),
      gamesOff: CUSTOM_GAME_TILES.map((t) => t.key),
      itemsOff: OFFERED_ITEMS.map((d) => d.id),
    };
    expect(keptRules(all)).toBe(all);
  });
});
