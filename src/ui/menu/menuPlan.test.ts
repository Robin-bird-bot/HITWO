/**
 * The menu's math (46-menu-and-trail-passes.md, section 10, tests 13–16 and
 * test 20's menu half).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  beatAt,
  camY,
  dealHikers,
  hikerAt,
  faceScale,
  introAt,
  introEnd,
  planHops,
  prepScene,
  sceneAt,
  seededRandom,
  tileOnStage,
  type MapMeta,
} from './menuPlan';

const M = BALANCE.ui.menu;
const STILLS = Object.values(
  import.meta.glob<MapMeta>('../../../public/assets/menu/maps/*.json', {
    eager: true,
    import: 'default',
  }),
);
const BEAT = M.beat;

describe('the stills', () => {
  it('ships the 7 in BALANCE.ui.menu.maps, each with its tiles', () => {
    expect(STILLS.map((m) => m.biome).sort()).toEqual([...M.maps].sort());
    for (const m of STILLS) {
      expect(m.width).toBeGreaterThan(2000);
      expect(m.height).toBe(2713);
      expect(m.tiles.length).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('46 test 13: the map always covers the stage (no table shows)', () => {
  it('for each still, at every moment of its scene', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      expect(scene.s * meta.width).toBeCloseTo(2100);
      for (let u = 0; u <= scene.dur + 0.01; u += 0.25) {
        const y = camY(scene, u);
        expect(scene.tx, meta.biome).toBeLessThanOrEqual(0);
        expect(scene.tx + scene.s * meta.width, meta.biome).toBeGreaterThanOrEqual(1600);
        expect(y, meta.biome).toBeLessThanOrEqual(0);
        expect(y + scene.s * meta.height, meta.biome).toBeGreaterThanOrEqual(1000);
      }
      // The camera climbs from the trailhead to the top tile.
      expect(scene.y1).toBeGreaterThan(scene.y0);
      expect(camY(scene, 0)).toBe(scene.y0);
      expect(camY(scene, scene.dur)).toBeCloseTo(scene.y1);
    }
  });
});

describe('46 test 14: the hops', () => {
  it('are the same for a seed; every hop goes to a neighbor; none lands under the panel if another neighbor exists', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      for (const seed of [1, 7, 42, 1234]) {
        const hops = planHops(scene, seed);
        expect(planHops(scene, seed)).toEqual(hops);
        expect(hops).toHaveLength(3);
        for (const list of hops) {
          expect(list.length).toBeGreaterThan(3);
          for (const h of list) {
            expect(scene.neighbors[h.from]).toContain(h.to);
            const under = (k: number) => tileOnStage(scene, k, 0).x < M.panelX;
            if (under(h.to)) {
              expect(scene.neighbors[h.from]!.every(under), meta.biome).toBe(true);
            }
          }
        }
      }
      // Another seed plans differently.
      expect(planHops(scene, 2)).not.toEqual(planHops(scene, 3));
    }
  });

  it('each hiker is on screen at least 95% of a scene', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      for (const seed of [1, 7, 42]) {
        const hops = planHops(scene, seed);
        for (let j = 0; j < 3; j++) {
          let on = 0;
          let all = 0;
          for (let u = 0; u <= scene.dur; u += 0.1) {
            const p = hikerAt(scene, hops, j, u);
            const y = p.y - p.lift;
            all++;
            // On screen: the token's middle is on the stage.
            if (p.x >= 0 && p.x <= 1600 && y >= 0 && y <= 1000) on++;
          }
          expect(on / all, `${meta.biome} hiker ${j}`).toBeGreaterThanOrEqual(0.95);
        }
      }
    }
  });

  it('a hop arcs up 80 px, stretches in the air and squashes on landing', () => {
    const scene = prepScene(STILLS[0]!);
    const hops = planHops(scene, 5);
    const h = hops[0]![0]!;
    const mid = hikerAt(scene, hops, 0, h.at + M.hopTime / 2);
    expect(mid.lift).toBeCloseTo(80);
    expect(faceScale(mid.squash)).toEqual([0.952, 1.056]);
    const landing = hikerAt(scene, hops, 0, h.at + M.hopTime + M.landSquash / 2);
    expect(landing.lift).toBe(0);
    expect(landing.squash).toBeCloseTo(1);
    // Before the first hop, everyone stands on the trailhead.
    const first = hikerAt(scene, hops, 1, 0);
    const head = tileOnStage(scene, scene.start, 0);
    expect(first).toMatchObject({ x: head.x - 26, y: head.y + 12, lift: 0 });
  });

  it('deals 3 hikers a scene, the favorite first, with no repeats until all have shown', () => {
    const pool = ['finn', 'gdog', 'wyatt', 'mom', 'ellie', 'cody', 'duke'];
    const scenes = dealHikers(pool, 'mom', 6, seededRandom(3));
    expect(scenes[0]).toContain('mom');
    expect(scenes.every((s) => s.length === 3 && new Set(s).size === 3)).toBe(true);
    // The first 7 dealt are all different.
    expect(new Set(scenes.flat().slice(0, 7)).size).toBe(7);
  });
});

describe('46 test 15: the scene timing', () => {
  it('lasts the climb plus the hold; the fade starts crossfade before the end; the tag switches at the midpoint', () => {
    const scenes = STILLS.map((m) => prepScene(m));
    const scene = scenes[0]!;
    expect(scene.dur).toBeCloseTo((scene.y1 - scene.y0) / M.scrollSpeed + M.holdAtTop);
    expect(scene.dur).toBeGreaterThan(15);
    expect(scene.dur).toBeLessThan(35);
    const durs = scenes.map((s) => s.dur);
    const d = durs[0]!;
    expect(sceneAt(d - M.crossfade - 0.01, durs)).toMatchObject({ i: 0, fade: 0, tag: 0 });
    const mid = sceneAt(d - M.crossfade / 2 + 0.01, durs);
    expect(mid.fade).toBeGreaterThan(0.5);
    expect(mid).toMatchObject({ i: 0, next: 1, tag: 1 });
    expect(sceneAt(d - M.crossfade / 2 - 0.01, durs).tag).toBe(0);
    // The next scene starts at its own trailhead, crossfade before the last one ends.
    const second = sceneAt(d - M.crossfade + 0.5, durs);
    expect(second.nextU).toBeCloseTo(0.5);
    expect(sceneAt(d + 0.01, durs)).toMatchObject({ i: 1, k: 1 });
    // It loops through the stills.
    const loop = durs.reduce((a, x) => a + x - M.crossfade, 0);
    expect(sceneAt(loop + M.crossfade + 0.5, durs)).toMatchObject({ i: 0, k: durs.length });
  });
});

describe('46 test 16: the intro on the song’s beat', () => {
  const at = (m: number) => introAt(m, BEAT, 6);
  it('matches the table at a few music times', () => {
    expect(beatAt(BEAT, 6)).toBeCloseTo(3.9, 2);
    expect(beatAt(BEAT, 7)).toBeCloseTo(4.51, 2);
    expect(beatAt(BEAT, 8)).toBeCloseTo(5.13, 2);
    const start = at(0);
    expect(start.shade).toBe(0);
    expect(start.title.show).toBe(false);
    expect(start.buttons.every((x) => x === -700)).toBe(true);
    expect(start.chipsY).toBe(-140);
    // The shade fades in from beat 4 over 2 s.
    expect(at(beatAt(BEAT, 4) + 1).shade).toBeCloseTo(0.5);
    // The title drops in at beat 6.
    expect(at(3.89).title.show).toBe(false);
    expect(at(beatAt(BEAT, 6)).title).toMatchObject({ show: true, y: -260 });
    expect(at(beatAt(BEAT, 6) + 0.5).title.y).toBeCloseTo(0);
    // The kicker writes on at 6.5; Woods flashes and the card pulses at 6.6.
    expect(at(beatAt(BEAT, 6.5) + 0.3).kicker).toBeCloseTo(0.5);
    const flash = at(beatAt(BEAT, 6.6) + 0.1);
    expect(flash.woods).toBe(true);
    expect(flash.title.scale).toBeCloseTo(1.04);
    expect(at(beatAt(BEAT, 6.6) + 0.7).woods).toBe(false);
    // The buttons, one every 0.06 s, each over 0.28 s: all in by about 5.09.
    const b = at(beatAt(BEAT, 7) + 0.1).buttons;
    expect(b[0]).toBeGreaterThan(-700);
    expect(b[0]).toBeGreaterThan(b[5]!);
    expect(at(5.1).buttons.every((x) => Math.abs(x) < 1)).toBe(true);
    // The chips drop in at beat 8.
    expect(at(beatAt(BEAT, 8)).chipsY).toBe(-140);
    expect(at(introEnd(BEAT)).chipsY).toBeCloseTo(0);
    expect(at(introEnd(BEAT)).done).toBe(true);
  });

  it('a skip gives the end state', () => {
    const skipped = introAt(1, BEAT, 6, true);
    expect(skipped).toEqual(at(30));
    expect(skipped.done).toBe(true);
  });
});

describe('46 test 20 (the menu): reduced motion', () => {
  it('no climb: each map sits on its trailhead view, the hikers stand, and the biome changes every 20 s with a plain crossfade', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta, { reduced: true });
      expect(scene.climb).toBe(0);
      expect(scene.dur).toBe(M.reducedMotionScene);
      expect(camY(scene, 15)).toBe(scene.y0);
      expect(planHops(scene, 1).every((l) => l.length === 0)).toBe(true);
      const head = tileOnStage(scene, scene.start, 0);
      expect(hikerAt(scene, planHops(scene, 1), 0, 12)).toMatchObject({ x: head.x, lift: 0 });
    }
    const durs = STILLS.map((m) => prepScene(m, { reduced: true }).dur);
    // A plain (linear) crossfade: halfway through it, halfway faded.
    expect(sceneAt(20 - M.crossfade / 2, durs, { reduced: true }).fade).toBeCloseTo(0.5);
    expect(sceneAt(20 - M.crossfade / 4, durs, { reduced: true }).fade).toBeCloseTo(0.75);
  });
});
