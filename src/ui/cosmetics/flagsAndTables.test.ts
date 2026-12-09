/**
 * Flags and crafting table skins (55-medium-fixes-caps-and-the-shop.md,
 * sections 18, 19 and 23): the summit draws the equipped design, a beaten
 * challenge's tile gets a flag only with the switch on and a bought flag
 * equipped, the switch is saved, and both benches use the equipped skin.
 *
 * Tests run in Node: the summit gets a stand-in canvas that records what is
 * filled; the benches render to markup with the app's pass store (in memory).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FLAG, FLAG_H, FLAG_W, FLAGS } from '../../content/flags';
import { TABLE_SKINS } from '../../content/tableSkins';
import type { GameState } from '../../engine';
import { fixtureGame } from '../../engine/test/fixtures';
import { makePass, emptyPassList, type TrailPass } from '../../store/passes';
import { createPassStore } from '../../store/passStore';
import { ownLook } from '../../store/shop';
import { memoryStorage } from '../../store/test/memoryStorage';
import { passStore } from '../app/gameStore';
import { CraftBench } from '../craft/CraftBench';
import { PlantFlagsToggle } from '../shop/cosmetics/PlantFlagsToggle';
import { EQUIP_A_FLAG } from '../shop/cosmetics/flagWords';
import { Workbench } from '../station/Workbench';
import { spriteOf } from '../summit/summitParty';
import { createSummitScene, timelineFor } from '../summit/summitScene';
import { BeatenFlags } from './BeatenFlags';
import { withEquipped } from './equip';
import {
  beatenTiles,
  canPlantFlags,
  clothOf,
  equippedFlag,
  flagWave,
  mapFlags,
  plantsFlags,
  type Cloth,
} from './flagLook';
import { benchVars, equippedTableSkin } from './tableSkin';

const NOW = '2026-12-08T15:00:00.000Z';
const noop = () => undefined;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

/** A pass that owns a look and has it on. */
function wearing(kind: 'flag' | 'table', key: string, over: Partial<TrailPass> = {}): TrailPass {
  const p = ownLook(newPass(over), `${kind}:${key}`);
  return { ...p, style: withEquipped(p.style, kind, key) };
}

// ── The summit ──────────────────────────────────────────────────────────────

/** A 2D context that keeps every 1 × 1 fill in order, with its color. */
function recordingContext(dots: string[]) {
  let fill = '';
  return {
    imageSmoothingEnabled: true,
    get fillStyle() {
      return fill;
    },
    set fillStyle(v: string) {
      fill = v;
    },
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: noop,
    fillRect: (_x: number, _y: number, w: number, h: number) => {
      if (w === 1 && h === 1) dots.push(fill);
    },
    save: noop,
    restore: noop,
    translate: noop,
    drawImage: noop,
  };
}
const canvasWith = (ctx: object) =>
  ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement;

/** The colors the summit fills, one by one, at `t` seconds. */
function summitDots(flag: Cloth | undefined, t: number): string[] {
  const dots: string[] = [];
  const leader = fixtureGame().hikers[0]!;
  const scene = createSummitScene(canvasWith(recordingContext(dots)), {
    look: 'alpine',
    party: [spriteOf(leader)],
    timeline: timelineFor(false, 3),
    fireworks: null,
    ...(flag ? { flag } : {}),
  });
  scene.draw(t);
  return dots;
}

/** True when the cloth's 96 cells were filled in a row, as drawCloth does. */
function drew(dots: readonly string[], cloth: Cloth): boolean {
  const want = cloth.flat().join('|');
  const n = FLAG_W * FLAG_H;
  for (let i = 0; i + n <= dots.length; i++)
    if (dots.slice(i, i + n).join('|') === want) return true;
  return false;
}

describe('55 §23 Flags: the summit draws the equipped design', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: () => canvasWith(recordingContext([])) });
  });
  afterEach(() => vi.unstubAllGlobals());

  const T_UP = timelineFor(false, 3).top + 2;
  const colors = { party: '#E2683C', pass: '#2E6FB0' };

  it('plants the Jolly Roger when it is on, and not Party Color', () => {
    const jolly = clothOf('jollyRoger', colors);
    const dots = summitDots(jolly, T_UP);
    expect(drew(dots, jolly)).toBe(true);
    expect(drew(dots, clothOf(DEFAULT_FLAG, colors))).toBe(false);
  });

  // Draws the summit once per flag (36 of them): slow on a busy machine.
  it('every design is drawn as itself', { timeout: 30_000 }, () => {
    for (const f of FLAGS) {
      const cloth = clothOf(f.id, colors);
      expect(drew(summitDots(cloth, T_UP), cloth), f.id).toBe(true);
    }
  });

  it('with none given it is Party Color in the leader’s color, 12 × 8', () => {
    const leader = spriteOf(fixtureGame().hikers[0]!).color;
    const party = clothOf(DEFAULT_FLAG, { party: leader, pass: leader });
    expect(party).toHaveLength(FLAG_H);
    expect(party.every((row) => row.length === FLAG_W)).toBe(true);
    expect(drew(summitDots(undefined, T_UP), party)).toBe(true);
  });

  it('the cloth is not up before the party reaches the top', () => {
    const jolly = clothOf('jollyRoger', colors);
    expect(drew(summitDots(jolly, timelineFor(false, 3).top - 0.5), jolly)).toBe(false);
  });

  it('the pass picks the flag: a bought one, or Party Color', () => {
    expect(equippedFlag(newPass())).toBe(DEFAULT_FLAG);
    expect(equippedFlag(wearing('flag', 'jollyRoger'))).toBe('jollyRoger');
    // On but not owned (an old save, a typo): Party Color.
    const p = newPass();
    expect(equippedFlag({ ...p, style: { ...p.style, flag: 'flag:jollyRoger' } })).toBe(
      DEFAULT_FLAG,
    );
  });

  it('waves a pixel at most, a column at a time', () => {
    for (let frame = 0; frame < 3; frame++)
      for (let x = 0; x < FLAG_W; x++) expect(Math.abs(flagWave(x, frame))).toBeLessThanOrEqual(1);
  });
});

// ── The map ─────────────────────────────────────────────────────────────────

describe('55 §23 Flags: a beaten tile gets a flag only with the switch on and a bought flag', () => {
  const state = (beaten: string[], sectionIndex = 0) =>
    ({
      sectionIndex,
      score: { ...fixtureGame().score, beatenSeen: beaten },
    }) as unknown as Pick<GameState, 'score' | 'sectionIndex'>;
  const beaten = ['0:t3', '0:t7', '1:t2', '0:?:surprise', '0:t9'];
  const on = (p: TrailPass): TrailPass => ({ ...p, style: { ...p.style, plantFlags: true } });
  const off = (p: TrailPass): TrailPass => ({ ...p, style: { ...p.style, plantFlags: false } });

  it('switch on and the Jolly Roger on: this section’s beaten tiles, in order', () => {
    const flags = mapFlags(state(beaten), on(wearing('flag', 'jollyRoger')), '#E2683C');
    expect(flags?.tiles).toEqual(['t3', 't7', 't9']);
    expect(flags?.cloth).toEqual(clothOf('jollyRoger', { party: '#E2683C', pass: '#2E6FB0' }));
    expect(mapFlags(state(beaten, 1), on(wearing('flag', 'jollyRoger')), '#E2683C')?.tiles).toEqual(
      ['t2'],
    );
  });

  it('switch off: none', () => {
    expect(mapFlags(state(beaten), off(wearing('flag', 'jollyRoger')), '#E2683C')).toBeUndefined();
  });

  it('Party Color, or a flag that isn’t bought: none, and the switch greys', () => {
    const party = on(newPass());
    expect(mapFlags(state(beaten), party, '#E2683C')).toBeUndefined();
    expect(canPlantFlags(party)).toBe(false);
    const unbought = on(newPass());
    unbought.style = { ...unbought.style, flag: 'flag:jollyRoger' };
    expect(plantsFlags(unbought)).toBe(false);
    expect(mapFlags(state(beaten), null, '#E2683C')).toBeUndefined();
  });

  it('the beaten tiles skip the score’s ? keys and other sections', () => {
    expect(beatenTiles(beaten, 0)).toEqual(['t3', 't7', 't9']);
    expect(beatenTiles(undefined, 0)).toEqual([]);
  });

  it('the map draws one flag a tile, at the tile, and none where it can’t place it', () => {
    const cloth = clothOf('jollyRoger', { party: '#E2683C', pass: '#2E6FB0' });
    const html = renderToStaticMarkup(
      createElement(BeatenFlags, {
        tiles: ['t3', 't7', 'gone'],
        cloth,
        centerOf: (id: string) => (id === 'gone' ? undefined : { x: 100, y: 200 }),
        scaleOf: () => 1,
      }),
    );
    expect(html.match(/data-flag-tile="/g)).toHaveLength(2);
    expect(html).toContain('data-flag-tile="t3"');
    expect(html).toContain('data-flag-tile="t7"');
    expect(html).not.toContain('data-flag-tile="gone"');
  });
});

// ── The switch ──────────────────────────────────────────────────────────────

describe('55 §23 Flags: the switch is saved', () => {
  it('Plant a flag on every challenge we beat: saved in pass.style.plantFlags', () => {
    const storage = memoryStorage();
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const made = store.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    const id = made.pass.id;
    const before = store.getSnapshot().active!.style.plantFlags;
    store.setStyle(id, (s) => ({ ...s, plantFlags: !before }));
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const back = again.getSnapshot().list.passes.find((p) => p.id === id);
    expect(back?.style.plantFlags).toBe(!before);
  });

  it('the FLAGS category’s switch shows it, and greys with Party Color', () => {
    const jolly = wearing('flag', 'jollyRoger');
    const html = (p: TrailPass) =>
      renderToStaticMarkup(createElement(PlantFlagsToggle, { pass: p }));
    const on = html({ ...jolly, style: { ...jolly.style, plantFlags: true } });
    expect(on).toContain('role="switch"');
    expect(on).toContain('aria-checked="true"');
    expect(on).not.toContain(EQUIP_A_FLAG);
    const off = html({ ...jolly, style: { ...jolly.style, plantFlags: false } });
    expect(off).toContain('aria-checked="false"');
    const party = html(newPass());
    expect(party).toContain('disabled=""');
    expect(party).toContain(EQUIP_A_FLAG);
  });
});

// ── Table skins ─────────────────────────────────────────────────────────────

describe('55 §23 Table skins: both benches use the equipped skin', () => {
  let passId = '';
  /** The app's pass store with a new pass on (the benches read it). */
  beforeEach(() => {
    const made = passStore.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    passId = made.pass.id;
  });
  afterEach(() => passStore.remove(passId));

  /** Buys a skin as the shop does (a cap from the welcome gift, then ownLook). */
  const buy = (key: string) =>
    expect(passStore.spend(passId, { kind: 'gold', n: 1 }, (p) => ownLook(p, `table:${key}`))).toBe(
      true,
    );
  const wear = (key: string | undefined) =>
    passStore.setStyle(passId, (s) => withEquipped(s, 'table', key));

  const game = () => {
    const s = fixtureGame({ seed: 3 });
    for (const h of s.hikers) h.status = 'checkedIn';
    return s;
  };
  const craftTab = () => {
    const s = game();
    return renderToStaticMarkup(
      createElement(CraftBench, { state: s, hiker: s.hikers[0]!, onCraft: noop, onDispatch: noop }),
    );
  };
  const station = () =>
    renderToStaticMarkup(
      createElement(Workbench, { state: game(), simple: false, onDispatch: () => true }),
    );

  it('Classic (nothing on): today’s workbench on the craft tab, today’s panel at the station', () => {
    const tab = craftTab();
    expect(tab).toContain('ui/workbench.svg');
    expect(tab).not.toContain('data-skin');
    expect(station()).toContain('BASIC RECIPE');
    expect(station()).not.toContain('data-skin');
  });

  it('a skin that isn’t bought is Classic', () => {
    wear('futuristic');
    expect(equippedTableSkin(passStore.getSnapshot().active).id).toBe('classic');
    expect(craftTab()).not.toContain('data-skin');
    expect(station()).not.toContain('data-skin');
  });

  it('each bought skin: on the craft tab’s bench and the station’s Workbench', () => {
    for (const skin of TABLE_SKINS.filter((s) => s.id !== 'classic')) {
      buy(skin.id);
      wear(skin.id);
      const tab = craftTab();
      expect(tab).toContain(`data-skin="${skin.id}"`);
      expect(tab).toContain(skin.art);
      expect(tab).not.toContain('ui/workbench.svg');
      expect(tab).toContain(`--slot-ring:${skin.slot.ring}`);
      const bench = station();
      expect(bench).toContain(`data-skin="${skin.id}"`);
      expect(bench).toContain(skin.art);
      expect(bench).toContain(`--slot-ring:${skin.slot.ring}`);
    }
    // Back to Classic.
    wear(undefined);
    expect(craftTab()).not.toContain('data-skin');
  });

  it('a skin is its surface and its slots’ look (fill, ring, glow)', () => {
    for (const skin of TABLE_SKINS) {
      const vars = benchVars(skin) as Record<string, string>;
      expect(vars['--slot-fill']).toBe(skin.slot.fill);
      expect(vars['--slot-shadow']).toContain(skin.slot.ring);
      if (skin.slot.glow) expect(vars['--slot-shadow']).toContain(skin.slot.glow);
      expect(skin.art).toMatch(/^ui\/(workbench|bench-\w+)\.svg$/);
    }
  });
});
