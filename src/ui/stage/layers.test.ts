import { describe, expect, it } from 'vitest';
import { LAYERS, zIndexValue } from './layers';

/** The stylesheets as text (CSS modules can't be imported raw in tests). */
const SHEETS = import.meta.glob<string>(['../../styles/tokens.css', '../**/*.module.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
const sheet = (path: string): string => {
  const css = SHEETS[path];
  if (typeof css !== 'string') throw new Error(`No stylesheet ${path}`);
  return css;
};
const tokens = sheet('../../styles/tokens.css');
const frames = sheet('../panels/PartyFrames.module.css');
const topBar = sheet('../panels/TopBar.module.css');
const wheel = sheet('../game/ActionWheel.module.css');
const movePopover = sheet('../game/MovePopover.module.css');
const simple = sheet('../simple/Simple.module.css');
const challenge = sheet('../challenge/ChallengeWindow.module.css');
const challengeResult = sheet('../challenge/ChallengeResult.module.css');
const revealed = sheet('../challenge/RevealedCard.module.css');
const scavenge = sheet('../scavenge/ScavengeWindow.module.css');
const craft = sheet('../craft/CraftWindow.module.css');
const wonder = sheet('../wonder/WonderWindow.module.css');
const nightEvent = sheet('../night/NightEventWindow.module.css');
const infoboard = sheet('../infoboard/InfoboardWindow.module.css');
const confirm = sheet('../game/ConfirmDialog.module.css');
const stash = sheet('../game/StashMenu.module.css');
const trailShop = sheet('../trail/TrailShopWindow.module.css');
const station = sheet('../station/StationScreen.module.css');
const weather = sheet('../weather/WeatherScreen.module.css');
const trails = sheet('../trails/SkillTrails.module.css');
const camp = sheet('../night/NightCamp.module.css');
const picker = sheet('../night/HikerPicker.module.css');
const loading = sheet('../loading/LoadingScreen.module.css');

/** The z-index of the first rule for this class, on the stacking scale. */
function zOf(css: string, cls: string): number {
  const rule = new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`).exec(css);
  const value = rule && /z-index:\s*([^;]+);/.exec(rule[1]!);
  const z = value ? zIndexValue(value[1]!) : null;
  if (z === null) throw new Error(`.${cls} has no z-index on the scale`);
  return z;
}

describe('the stacking scale (36-phase-12b.md, section 1)', () => {
  it('has the same numbers in tokens.css and layers.ts', () => {
    const vars = Object.fromEntries(
      [...tokens.matchAll(/--layer-([\w-]+):\s*(\d+);/g)].map((m) => [m[1], Number(m[2])]),
    );
    expect(vars).toEqual({
      map: LAYERS.map,
      'map-ui': LAYERS.mapUi,
      windows: LAYERS.windows,
      overlays: LAYERS.overlays,
      transitions: LAYERS.transitions,
      toasts: LAYERS.toasts,
    });
  });

  it('puts every window above the party frames and the wheel', () => {
    const mapUi = Math.max(
      zOf(frames, 'column'),
      zOf(wheel, 'wheel'),
      zOf(wheel, 'card'),
      zOf(movePopover, 'popover'),
      zOf(simple, 'popout'),
      zOf(topBar, 'menuList'),
    );
    const windows = {
      challenge: zOf(challenge, 'overlay'),
      challengeResult: zOf(challengeResult, 'overlay'),
      revealed: zOf(revealed, 'overlay'),
      scavenge: zOf(scavenge, 'overlay'),
      craft: zOf(craft, 'overlay'),
      wonder: zOf(wonder, 'overlay'),
      nightEvent: zOf(nightEvent, 'window'),
      infoboard: zOf(infoboard, 'root'),
      confirm: zOf(confirm, 'backdrop'),
      itemCard: zOf(stash, 'menu'),
      trailShop: zOf(trailShop, 'overlay'),
      station: zOf(station, 'screen'),
      weather: zOf(weather, 'screen'),
      trails: zOf(trails, 'backdrop'),
    };
    for (const [name, z] of Object.entries(windows)) {
      expect({ name, above: z > mapUi }).toEqual({ name, above: true });
      expect(z).toBeLessThan(LAYERS.overlays);
    }
    // A confirm dialog is above any other window.
    expect(windows.confirm).toBeGreaterThan(Math.max(windows.challenge, windows.scavenge));
  });

  it('puts the recap, the picker and loading above the windows', () => {
    for (const z of [
      zOf(camp, 'camp'),
      zOf(picker, 'picker'),
      zOf(trails, 'full'),
      zOf(loading, 'screen'),
    ]) {
      expect(z).toBeGreaterThanOrEqual(LAYERS.overlays);
      expect(z).toBeLessThan(LAYERS.transitions);
    }
  });

  it('reads the scale’s values', () => {
    expect(zIndexValue('var(--layer-windows)')).toBe(100);
    expect(zIndexValue('calc(var(--layer-windows) + 20)')).toBe(120);
    expect(zIndexValue('3')).toBe(3);
    expect(zIndexValue('var(--nope)')).toBeNull();
  });
});
