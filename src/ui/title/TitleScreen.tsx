/**
 * The title screen (39-phase-12c.md, section 24; the prototype in
 * docs/mockups/phase-12c/title-prototype): a pixel-art trail from day to
 * night, drawn by `pixelScene.ts` at 320 × 200 and shown at 5×. Small
 * hikers walk the trail one way and back, the view pans with them, and now
 * and then it rains, snows or blows.
 *
 * - **The logo** drops in as before, with the `title.logo` thunk; its puff is
 *   square leaf bits drawn above it.
 * - **The menu:** SINGLEPLAYER (CONTINUE when there's a save, with a short
 *   save line; NEW HIKE; BACK), MULTIPLAYER, GALLERY and SHOP (dimmed, with a
 *   SOON tag: picking one shakes it and says COMING SOON) and SETTINGS.
 *   Up and down (or W and S) move, Enter or Space picks, Escape goes back.
 *   The picked item is cream, lifted a pixel, with the acorn cursor bobbing.
 * - **Reduced motion:** a still blue morning, no walkers, weather or
 *   particles, and the logo appears without dropping.
 * - The build line, the notice and the dev buttons stay small in the corners.
 * - Testing: `?t=0.48` (time of day), `&w=rain`, `&hx=0.5` (walkers halfway
 *   across), `&page=single`, as in the prototype.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../../audio/engine';
import { useAmbience } from '../../audio/useAmbience';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { useReducedMotion } from '../app/useReducedMotion';
import { SettingsWindow } from '../panels/TopBar';
import { createTitleScene, type TitleScene, type TitleWeather } from './pixelScene';
import { titleAmbience, titleNight } from './titleAmbience';
import { TinyText } from './TinyText';
import styles from './TitleScreen.module.css';

const T = BALANCE.ui.overhaul.title;
const T_START = BALANCE.ui.overhaul.pixelTitle.startAt;
const PX = BALANCE.ui.overhaul.pixelTitle;
const ART = {
  logo: asset('title/title-logo.png'),
  acorn: asset('title/title-cursor-acorn.png'),
  soon: asset('title/title-soon-tag.png'),
};
/** Where the logo's puff of leaf bits starts (art px), and when (ms after opening). */
const PUFF_AT = { x: 160, y: 76 };
const DROP_MS = 470;

interface TitleScreenProps {
  /** A line describing the saved hike ("Day 3 · Afternoon · Meadow · 4 hikers"), or null when there's none. */
  saved: string | null;
  /** The short save line under CONTINUE ("DAY 3 · MEADOW"). */
  savedShort?: string | null;
  /** A gentle note when a saved hike couldn't be read. */
  notice?: string | null;
  onContinue(): void;
  onNewHike(): void;
  /** The Minigame testing tab (Phase 10.8): always shown for now. */
  onMinigames?(): void;
  /** Dev only: a picker for a hike with test hikers (Phase 10a). */
  testPicker?: ReactNode;
  /** The picked trail pass's name, and the way back to Who's Hiking (until the menu, 46). */
  passName?: string | null;
  onSwitchPass?(): void;
}

interface Item {
  id: 'single' | 'multi' | 'gallery' | 'shop' | 'settings' | 'continue' | 'new' | 'back';
  label: string;
  soon?: boolean;
  save?: string;
  sound?: string;
}

const MAIN: readonly Item[] = [
  { id: 'single', label: 'SINGLEPLAYER' },
  { id: 'multi', label: 'MULTIPLAYER', soon: true },
  { id: 'gallery', label: 'GALLERY', soon: true },
  { id: 'shop', label: 'SHOP', soon: true },
  { id: 'settings', label: 'SETTINGS' },
];

/** The prototype's testing hooks, read once from the address. */
function testingHooks() {
  const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const w = q.get('w');
  return {
    t: q.has('t') ? Number(q.get('t')) : undefined,
    weather: w === 'rain' || w === 'snow' || w === 'wind' ? (w as TitleWeather) : undefined,
    hx: q.has('hx') ? Number(q.get('hx')) : undefined,
    dir: q.get('dir') === '-1' ? (-1 as const) : (1 as const),
    single: q.get('page') === 'single',
  };
}

export function TitleScreen({
  saved,
  savedShort,
  notice,
  onContinue,
  onNewHike,
  onMinigames,
  testPicker,
  passName,
  onSwitchPass,
}: TitleScreenProps) {
  const reduced = useReducedMotion();
  const [hooks] = useState(testingHooks);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const overRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<TitleScene | null>(null);
  const [settings, setSettings] = useState(false);
  const [page, setPage] = useState<'main' | 'single'>(hooks.single ? 'single' : 'main');
  const [picked, setPicked] = useState(0);
  const [shake, setShake] = useState<{ i: number; n: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // The logo drops in a moment after the screen opens, with a thunk.
  const [dropped, setDropped] = useState(false);

  // The scene: made once, with the screen.
  useEffect(() => {
    const canvas = sceneRef.current;
    if (!canvas) return;
    const s = createTitleScene(canvas, { reducedMotion: reduced, overCanvas: overRef.current });
    scene.current = s;
    if (hooks.t !== undefined) s.setTime(hooks.t);
    if (hooks.weather) s.setWeather(hooks.weather, true);
    if (hooks.hx !== undefined && !reduced) s.placeHikers(hooks.hx, hooks.dir);
    return () => {
      s.destroy();
      scene.current = null;
    };
  }, [reduced, hooks]);

  // The wildlife follows the scene's sky and weather (41-phase-12d.md, section 7),
  // read every half second; the screen redraws only when night or the weather changes.
  const [night, setNight] = useState(() => titleNight(hooks.t ?? T_START));
  const [weather, setWeather] = useState<TitleWeather>(hooks.weather ?? 'clear');
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = scene.current;
      if (!s) return;
      setNight(titleNight(s.getTime()));
      setWeather(s.getWeather());
    }, 500);
    return () => window.clearInterval(id);
  }, []);
  useAmbience(titleAmbience(night, weather));

  useEffect(() => {
    const t = window.setTimeout(
      () => {
        setDropped(true);
        sfx('title.logo');
      },
      reduced ? 0 : T.logoMs,
    );
    // The puff as the logo lands.
    const p = reduced
      ? 0
      : window.setTimeout(() => scene.current?.puff(PUFF_AT.x, PUFF_AT.y), T.logoMs + DROP_MS);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(p);
    };
  }, [reduced]);

  const items: readonly Item[] =
    page === 'main'
      ? MAIN
      : [
          ...(saved
            ? [
                {
                  id: 'continue' as const,
                  label: 'CONTINUE',
                  save: savedShort ?? '',
                  sound: 'title.start',
                },
              ]
            : []),
          { id: 'new', label: 'NEW HIKE', sound: 'title.start' },
          { id: 'back', label: 'BACK' },
        ];
  const at = Math.min(picked, items.length - 1);

  const noteTimer = useRef(0);
  const say = (text: string) => {
    setNote(text);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(null), 1300);
  };
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const open = (next: 'main' | 'single') => {
    setPage(next);
    setPicked(0);
  };
  const choose = (i: number) => {
    const it = items[i];
    if (!it) return;
    setPicked(i);
    if (it.soon) {
      setShake((s) => ({ i, n: (s?.n ?? 0) + 1 }));
      say(`${it.label}: COMING SOON!`);
      return;
    }
    if (it.id === 'single') open('single');
    else if (it.id === 'back') open('main');
    else if (it.id === 'continue') onContinue();
    else if (it.id === 'new') onNewHike();
    else if (it.id === 'settings') setSettings(true);
  };

  // Up and down (or W and S) move; Enter or Space picks; Escape goes back.
  const live = useRef({ items, at, page, settings, choose });
  useEffect(() => {
    live.current = { items, at, page, settings, choose };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { items: list, at: i, page: pg, settings: inSettings, choose: pick } = live.current;
      if (inSettings) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.closest('details')))
        return;
      if (['ArrowDown', 's', 'S'].includes(e.key)) {
        setPicked((i + 1) % list.length);
        e.preventDefault();
      } else if (['ArrowUp', 'w', 'W'].includes(e.key)) {
        setPicked((i + list.length - 1) % list.length);
        e.preventDefault();
      } else if (e.key === 'Enter' || e.key === ' ') {
        // A focused menu button picks itself on click.
        if (el?.dataset.titleItem) return;
        pick(i);
        e.preventDefault();
      } else if (e.key === 'Escape' && pg === 'single') {
        setPage('main');
        setPicked(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <main className={styles.scene}>
      <canvas ref={sceneRef} className={styles.canvas} aria-hidden="true" />
      <h1 className={styles.logoWrap}>
        <img
          className={styles.logo}
          data-dropped={dropped || undefined}
          data-reduced={reduced || undefined}
          src={ART.logo}
          alt="Hike in the Woods"
          draggable={false}
        />
      </h1>
      <canvas ref={overRef} className={styles.over} aria-hidden="true" />

      <nav
        className={styles.menu}
        aria-label="Title menu"
        style={{ top: PX.menuTop * 5, ['--step' as string]: `${PX.menuStep * 5}px` }}
      >
        {items.map((it, i) => (
          <div key={`${page}-${it.id}`} className={styles.itemRow}>
            <button
              type="button"
              className={styles.item}
              data-title-item={it.id}
              data-on={i === at || undefined}
              data-soon={it.soon || undefined}
              data-shake={shake?.i === i ? shake.n % 2 : undefined}
              aria-disabled={it.soon || undefined}
              aria-label={it.soon ? `${it.label}: coming soon` : undefined}
              {...(it.sound ? { 'data-sound': it.sound } : {})}
              autoFocus={i === 0 && page === 'single'}
              onMouseEnter={() => setPicked(i)}
              onFocus={() => setPicked(i)}
              onClick={() => choose(i)}
            >
              <img className={styles.acorn} src={ART.acorn} alt="" draggable={false} />
              <span className={styles.label}>{it.label}</span>
              {it.soon && <img className={styles.soon} src={ART.soon} alt="" draggable={false} />}
            </button>
            {it.save && <TinyText text={it.save} className={styles.save} />}
          </div>
        ))}
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
      </nav>
      <p className={styles.note} data-show={!!note || undefined} role="status" aria-live="polite">
        {note}
      </p>

      {(onMinigames || testPicker) && (
        <div className={styles.dev}>
          {onMinigames && (
            <button type="button" className={styles.plain} onClick={onMinigames}>
              Minigame testing
            </button>
          )}
          {testPicker && (
            <details className={styles.testPicker}>
              <summary>Test hike (dev only)</summary>
              {testPicker}
            </details>
          )}
        </div>
      )}

      {onSwitchPass && (
        <button
          type="button"
          className={`${styles.plain} ${styles.switchPass}`}
          onClick={onSwitchPass}
        >
          {passName ? `${passName} · ` : ''}SWITCH PASS ▾
        </button>
      )}
      <p className={styles.build}>
        BUILD {__BUILD_DATE__} {__BUILD_SHA__}
      </p>
      {settings && <SettingsWindow onClose={() => setSettings(false)} />}
    </main>
  );
}
