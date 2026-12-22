import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CUSTOM_RULE_BY_ID } from '../../content/customRules';
import { OFFERED_ITEMS } from '../../content/items';
import { customReset, type CustomRules } from '../../engine/custom';
import { GALLERY_TILES, WOODS_MONSTER_KEY } from '../../minigames/galleryTiles';
import { CustomHikeWindow } from './CustomHikeWindow';
import { RuleRow } from './CustomParts';
import { triMarks } from '../../test/tri';
import {
  CHALLENGE_TILES,
  CUSTOM_GAME_TILES,
  ITEM_TABS,
  capsLine,
  cleanRules,
  gameSections,
  gamesOk,
  hardnessView,
  openingSetup,
  presetDirty,
  rulesLines,
  setGames,
  setItems,
  startBlock,
  tabDot,
} from './customWindow';

const C = BALANCE.custom;
const noop = () => undefined;

/** Every challenge tile off but the first `n`. */
const onlyGames = (n: number): CustomRules =>
  setGames(
    customReset(),
    CHALLENGE_TILES.slice(n).map((t) => t.key),
    false,
  );

/** The window's markup, its triangles read back as ◀ and ▶ (63, section 5.1). */
function render(rules: CustomRules | null = null) {
  return triMarks(
    renderToStaticMarkup(
      createElement(CustomHikeWindow, {
        slot: 1,
        record: { seenCards: [], metGames: [], lastCustom: rules, customPresets: [] },
        dev: false,
        nextName: 'Custom 1',
        presets: { add: noop, save: noop, rename: noop, remove: noop },
        onStart: noop,
        onBack: noop,
        onClose: noop,
      }),
    ),
  );
}

describe('Custom: the Minigames grid (3.1)', () => {
  it('lists only the tiles a card uses: no game: tiles, no Woods Monster', () => {
    expect(CUSTOM_GAME_TILES.length).toBeGreaterThan(C.minGamesOn);
    for (const t of CUSTOM_GAME_TILES) {
      expect(t.cardId, t.key).toBeTruthy();
      expect(t.key.startsWith('game:')).toBe(false);
    }
    expect(CUSTOM_GAME_TILES.some((t) => t.key === WOODS_MONSTER_KEY)).toBe(false);
    const cards = GALLERY_TILES.filter((t) => t.cardId && t.kind !== 'game');
    expect(CUSTOM_GAME_TILES).toHaveLength(cards.length);
  });

  it('groups by the Gallery’s categories, with every opportunity under Opportunities', () => {
    const sections = gameSections();
    const opp = sections.find((s) => s.id === 'opportunity');
    expect(opp?.tiles.length).toBeGreaterThan(0);
    expect(opp!.tiles.every((t) => t.kind === 'opportunity')).toBe(true);
    const all = sections.flatMap((s) => s.tiles.map((t) => t.key));
    expect(new Set(all).size).toBe(CUSTOM_GAME_TILES.length);
  });

  it('needs at least 8 challenge tiles on; opportunities don’t count', () => {
    expect(gamesOk(onlyGames(C.minGamesOn))).toBe(true);
    expect(gamesOk(onlyGames(C.minGamesOn - 1))).toBe(false);
    expect(startBlock(onlyGames(C.minGamesOn - 1))).toBe('Turn on at least 8 minigames.');
    // Every opportunity off, every challenge on: fine.
    const opps = CUSTOM_GAME_TILES.filter((t) => t.kind === 'opportunity').map((t) => t.key);
    expect(gamesOk(setGames(customReset(), opps, false))).toBe(true);
  });

  it('fewer than 8 on greys START, and the counter turns red', () => {
    const html = render(onlyGames(C.minGamesOn - 1));
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>START ▶<\/button>/);
    expect(html).toContain('Turn on at least 8 minigames.');
    expect(render(customReset())).not.toMatch(/disabled=""[^>]*>START ▶/);
  });
});

describe('Custom: the Items grid (3.2)', () => {
  it('has every offered item by type, and nothing switched off for the whole game', () => {
    const listed = ITEM_TABS.flatMap((t) => t.items);
    expect(listed).toHaveLength(OFFERED_ITEMS.length);
    expect(listed.every((d) => d.enabled !== false)).toBe(true);
    expect(ITEM_TABS.map((t) => t.name)).toEqual([
      'Tools',
      'Clothes',
      'Food',
      'Shelters',
      'Trinkets',
    ]);
  });

  it('needs at least 3 of each type on: fewer greys START', () => {
    const food = ITEM_TABS.find((t) => t.type === 'food')!;
    const keep = food.items.slice(0, C.minItemsOn - 1).map((d) => d.id);
    const off = food.items.filter((d) => !keep.includes(d.id)).map((d) => d.id);
    const rules = setItems(customReset(), off, false);
    expect(startBlock(rules)).toBe('Keep at least 3 foods on.');
    expect(render(rules)).toMatch(/<button[^>]*disabled=""[^>]*>START ▶<\/button>/);
    expect(startBlock(setItems(rules, [food.items[C.minItemsOn - 1]!.id], true))).toBeNull();
  });
});

describe('Custom: the window', () => {
  it('opens on Medium’s numbers the first time: CUSTOM · SLOT n, eight tabs, hardness 1.2 (82, section 7)', () => {
    const html = render();
    expect(html).toContain('CUSTOM · SLOT 2');
    expect(html).toContain('Custom Hike');
    for (const name of [
      'Trail',
      'Challenges',
      'Survival',
      'Shops',
      'Weather &amp; Nights',
      'Minigames',
      'Items',
      'Twists',
    ]) {
      expect(html).toContain(`<span>${name}</span>`);
    }
    expect(html).toContain('HARDNESS');
    expect(html).toContain('>1.2<');
    expect(html).toContain('ABOUT MEDIUM');
    expect(html).toContain('HALF GOLDEN CAPS · ABOUT <b>21</b> FOR A B, <b>27</b> FOR AN A');
    expect(html).not.toContain('MEDIUM: ');
  });

  it('shows MEDIUM: {value} beside a changed rule, and the tab’s gold dot', () => {
    const rules = CUSTOM_RULE_BY_ID.tilesPerBiome.pick(customReset(), 4);
    const html = render(rules);
    expect(html).toContain('MEDIUM: 7');
    expect(tabDot('trail', rules)).toBe('gold');
    expect(tabDot('challenges', rules)).toBeNull();
  });

  it('dots: gold for a picked biome or a twist, red for anything off', () => {
    const r = customReset();
    expect(tabDot('trail', { ...r, biomes: ['alpine', 'random'] })).toBe('gold');
    expect(tabDot('twists', { ...r, helpers: ['extraHeart'] })).toBe('gold');
    expect(tabDot('minigames', { ...r, gamesOff: ['bee-attack'] })).toBe('red');
    expect(tabDot('items', { ...r, itemsOff: ['bandaid'] })).toBe('red');
    for (const t of [
      'trail',
      'challenges',
      'survival',
      'shops',
      'weather',
      'minigames',
      'items',
      'twists',
    ] as const) {
      expect(tabDot(t, r), t).toBeNull();
    }
  });

  it('says why there are no golden caps, in the singular when it’s one', () => {
    const r = customReset();
    expect(capsLine({ ...r, gamesOff: ['a', 'b', 'c'] })).toEqual({
      kind: 'none',
      words: 'NO GOLDEN CAPS · 3 MINIGAMES ARE OFF',
    });
    expect(capsLine({ ...r, itemsOff: ['bandaid'] })).toEqual({
      kind: 'none',
      words: 'NO GOLDEN CAPS · 1 ITEM IS OFF',
    });
    expect(capsLine({ ...r, gamesOff: ['a'], itemsOff: ['x', 'y'] })).toEqual({
      kind: 'none',
      words: 'NO GOLDEN CAPS · 1 MINIGAME AND 2 ITEMS ARE OFF',
    });
  });

  it('adds the multiplier to the caps line when it isn’t 1', () => {
    const r: CustomRules = {
      ...customReset(),
      twists: { randomMode: 1, smog: 1, qualityControl: 1 },
      helpers: ['perfectionTracker'],
    };
    expect(capsLine(r)).toEqual({ kind: 'half', times: '×1.18', b: 25, a: 32 });
    expect(capsLine(customReset())).toEqual({ kind: 'half', times: null, b: 21, a: 27 });
    expect(hardnessView(r)).toEqual({ value: 1.2, words: 'ABOUT MEDIUM' });
  });

  it('greys the tier under Random Mode, and the night events under No Night Events', () => {
    const row = (id: 'tier' | 'nights', rules: CustomRules) =>
      renderToStaticMarkup(
        createElement(RuleRow, { rule: CUSTOM_RULE_BY_ID[id], rules, onChange: noop }),
      );
    const random = row('tier', { ...customReset(), twists: { randomMode: 1 } });
    expect(random).toContain('RANDOM MODE DECIDES');
    expect(random).toContain('data-greyed="true"');
    const quiet = row('nights', { ...customReset(), helpers: ['noNightEvents'] });
    expect(quiet).toContain('NO NIGHT EVENTS IS ON');
    expect(row('tier', customReset())).not.toContain('data-greyed');
  });

  it('drops games and items it doesn’t list from kept rules', () => {
    const r = cleanRules({
      ...customReset(),
      gamesOff: ['not-a-card', 'bee-attack'],
      itemsOff: ['nope'],
    });
    expect(r.gamesOff).toEqual(
      CUSTOM_GAME_TILES.some((t) => t.key === 'bee-attack') ? ['bee-attack'] : [],
    );
    expect(r.itemsOff).toEqual([]);
  });
});

describe('Custom: the game menu’s RULES lines (section 8)', () => {
  it('lists each rule that differs from Medium, then the twists and helpers', () => {
    let r = customReset();
    r = CUSTOM_RULE_BY_ID.challengeShare.pick(r, 6);
    r = CUSTOM_RULE_BY_ID.storm.pick(r, 2);
    r = CUSTOM_RULE_BY_ID.startLevel.pick(r, 2);
    r = {
      ...r,
      itemsOff: ['bandaid', 'crutches', 'hardhat'],
      twists: { smog: 2 },
      helpers: ['perfectionTracker'],
    };
    const lines = rulesLines(r, (id) => id);
    expect(lines).toEqual([
      'Challenges: 8 in 10 tiles',
      'The party starts at: Level 2',
      'The Storm: every biome',
      'Items: 3 off',
      'Twist: Perma Smog',
      'Helper: Perfection Tracker',
    ]);
    expect(rulesLines(customReset(), (id) => id)).toEqual([]);
    expect(rulesLines({ ...customReset(), gamesOff: ['bee-attack'] }, (id) => id)).toEqual([
      `Minigames: ${CUSTOM_GAME_TILES.length - 1} of ${CUSTOM_GAME_TILES.length} on`,
    ]);
    expect(
      rulesLines({ ...customReset(), biomes: ['alpine', 'random', 'random'] }, (id) =>
        id.toUpperCase(),
      ),
    ).toEqual(['Biomes: ALPINE, Random, Random']);
  });
});

describe('Custom: presets in the window (section 6)', () => {
  it('opens on the last setup started, or Medium’s numbers the first time', () => {
    expect(openingSetup({ lastCustom: null, customPresets: [] })).toEqual({
      rules: customReset(),
      loaded: null,
    });
    const last = CUSTOM_RULE_BY_ID.injuries.pick(customReset(), 0);
    expect(openingSetup({ lastCustom: last, customPresets: [] }).rules).toEqual(last);
    // When the last setup is a preset's, that preset shows as loaded.
    const presets = [
      { name: 'Easy day', rules: customReset() },
      { name: 'Ouch', rules: last },
    ];
    expect(openingSetup({ lastCustom: last, customPresets: presets }).loaded).toBe(1);
  });

  it('shows the unsaved dot only when a loaded preset’s rules were changed', () => {
    const preset = { name: 'Storm week', rules: CUSTOM_RULE_BY_ID.storm.pick(customReset(), 2) };
    expect(presetDirty(undefined, customReset())).toBe(false);
    expect(presetDirty(preset, preset.rules)).toBe(false);
    expect(presetDirty(preset, { ...preset.rules, gamesOff: [] })).toBe(false);
    expect(presetDirty(preset, CUSTOM_RULE_BY_ID.storm.pick(preset.rules, 3))).toBe(true);
  });
});
