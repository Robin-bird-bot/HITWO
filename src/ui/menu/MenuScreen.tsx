/**
 * The menu (46-menu-and-trail-passes.md, sections 4–8): the trail map
 * behind, the left shade, the title card and six colored buttons, the caps
 * and pass chips top right, the biome tag bottom right, and the parchment
 * windows over it all.
 *
 * Just in from Who's Hiking the first time, it makes its entrance on the
 * song's beat (section 4.7): the title drops in, "Woods" flashes, the
 * buttons slide in within half a second, then the chips. A click or a key
 * skips to the end. Coming back from anywhere else, it's already settled.
 * Reduced motion: everything is there at once.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../../audio/engine';
import { music } from '../../audio/musicPlayer';
import { useAmbience } from '../../audio/useAmbience';
import { BALANCE } from '../../config/balance';
import { BIOMES } from '../../content/biomes';
import type { BiomeId } from '../../engine';
import {
  dailyPicks,
  nextPresetName,
  passHikerIds,
  type SlotIndex,
  type SlotPlace,
  type TrailPass,
} from '../../store/passes';
import { dailyFor } from '../../store/daily';
import { todayKey } from '../../store/dailyDay';
import { DailyPhonePage, DailyWindow } from '../daily/DailyWindow';
import {
  bestRows,
  dailyContinueLine,
  dailyModeState,
  dailyTryOf,
  paidToday,
  triesToday,
} from '../daily/dailyWords';
import { gameStore, passStore, usePasses } from '../app/gameStore';
import { debugEnabled } from '../debug/debugEnabled';
import type { GalleryTab, GalleryWindowTab } from '../gallery/gallery';
import { GalleryChooser } from '../gallery/GalleryChooser';
import { trackerOf, type LevelPick } from '../levels/howHard';
import { HowHardWindow } from '../levels/HowHardWindow';
import { CustomHikeWindow } from '../custom/CustomHikeWindow';
import { OPEN_LEVELS_SETTING, useOpenLevels } from '../levels/openLevels';
import { GalleryWindow } from '../gallery/GalleryWindow';
import { StampsPhonePage } from '../stamps/StampsPage';
import { usePhoneLayout } from '../app/device';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { useReducedMotion } from '../app/useReducedMotion';
import { PassSettings, SettingsWindow } from '../panels/TopBar';
import { PlayTogetherRow } from '../together/PlayTogetherRow';
import { openTogether } from '../together/togetherRoute';
import { Cap } from '../parchment/Cap';
import parch from '../parchment/parchment.module.css';
import { ManagePasses } from '../who/ManagePasses';
import { copySaveCode, downloadSaveFile } from '../who/passActions';
import { clock } from '../who/clock';
import { hikerName, passHex, portraitSrc } from '../who/passWords';
import { whiteFlash } from './flashStore';
import {
  continueLine,
  continueSlot,
  MENU_BUTTONS,
  menuPress,
  menuStep,
  slotViews,
  type MenuButtonId,
  type MenuEvent,
  type MenuWindow,
} from './menuFlow';
import { StageBleed } from '../stage/Stage';
import { useWindowBox } from '../stage/StageContext';
import { STAGE_WIDTH } from '../stage/fitStage';
import { MenuIcon } from './menuIcons';
import { MenuMap, type MapTag } from './MenuMap';
import { loadAllMetas, MENU_STILLS } from './menuMaps';
import { introAt, type MapMeta } from './menuPlan';
import { ModesWindow } from './ModesWindow';
import { MultiWindow } from './MultiWindow';
import { CoopTurnsWindow } from './CoopTurnsWindow';
import { firstColors } from '../coop/coopSetup';
import type { CoopOrder } from '../../engine/coop';
import { SlotsWindow } from './SlotsWindow';
import { TutorialsWindow } from '../tutorial/TutorialsWindow';
import { welcomeLine } from '../summit/capsWords';
import { UnlockMark } from '../shop/LockMarks';
import { NOTICE_OK } from '../shop/shopWords';
import { unlockNotice } from '../shop/unlockWords';
import { isAnimatedCover } from '../../content/passCovers';
import { CoverArt } from '../cosmetics/CoverArt';
import { coverBackground, coverOf } from '../cosmetics/coverLook';
import styles from './MenuScreen.module.css';
import { passShades } from '../../store/playerColors';

const M = BALANCE.ui.menu;

interface MenuScreenProps {
  pass: TrailPass;
  /** Play the entrance (just in from Who's Hiking, the first time). */
  intro: boolean;
  /** Continue a hike: one of the 3 slots, or the daily slot's try (74, section 4.6). */
  onContinue(slot: SlotPlace): void;
  /** The Daily Challenge's Start (74, section 4.10): today's daily, straight to packing. */
  onDaily?(dayKey: string): void;
  /** A new hike in this slot, at the level and length picked on How Hard? (none in the tutorial). */
  onNewHike(slot: SlotIndex, level?: LevelPick): void;
  onSwitchPass(): void;
  /** Dev only: a picker for a hike with test hikers. */
  testPicker?: ReactNode;
  /** The window open at the start (back from the tutorial: the Tutorials window). */
  startWindow?: MenuWindow;
  /** How Hard?'s slot, when it opens at the start (an end screen's New hike). */
  startSlot?: SlotIndex | null;
  /** The Tutorials window's FULL TUTORIAL (null) or a lesson (its index). */
  onTutorial?(lesson: number | null): void;
  /** In the tutorial: the window it shows (Pick a Trail Slot), and nothing else opens. */
  tutorialWindow?: MenuWindow;
  /** The Gallery's Minigames: the Minigame Gallery's own mode (50, section 1.1). */
  onMinigames?(): void;
  /** Shop: the Trading Post's own mode (55-medium-fixes-caps-and-the-shop.md, section 10.1). */
  onShop?(): void;
  /** Pass and play (72, section 1): player 2's pass pick, its own screen. */
  onPassAndPlay?(): void;
  /** Player 2's pass, once picked: How do you take turns? and the slots are for both. */
  partner?: TrailPass | null;
  /** How do you take turns?'s BACK: player 2's pass pick again. */
  onCoopBack?(): void;
}

/** The menu's windows that cover its map: it stops under them. */
const MAP_COVERED: ReadonlySet<MenuWindow | null> = new Set<MenuWindow | null>([
  'settings',
  'galleryPick',
  'gallery',
  'pastHikes',
]);

export function MenuScreen({
  pass,
  intro,
  onContinue,
  onNewHike,
  onSwitchPass,
  testPicker,
  startWindow = null,
  startSlot = null,
  onTutorial,
  onDaily,
  tutorialWindow,
  onMinigames,
  onShop,
  onPassAndPlay,
  partner = null,
  onCoopBack,
}: MenuScreenProps) {
  const reduced = useReducedMotion();
  const [now] = useState(() => new Date());
  const [ownWin, setWin] = useState<MenuWindow>(startWindow);
  const win = tutorialWindow !== undefined ? tutorialWindow : ownWin;
  const step = (event: MenuEvent) => setWin((w) => menuStep(w, event));
  // How Hard?'s slot (54-difficulty-storm-and-food.md, section 5.1), and the Custom Hike window's.
  const [hardSlot, setHardSlot] = useState<SlotIndex | null>(startSlot);
  // The new hike's mode: Standard picks its level on How Hard?, Custom its rules (56, section 1).
  const [newMode, setNewMode] = useState<'standard' | 'custom' | 'coop'>(
    startWindow === 'custom' ? 'custom' : startWindow === 'coopTurns' ? 'coop' : 'standard',
  );
  // Pass and play's order, picked on How do you take turns? (72, section 1.3).
  const [coopOrder, setCoopOrder] = useState<CoopOrder>(pass.record.lastCoopOrder ?? 'normal');
  const openAll = useOpenLevels();
  // The Gallery's tab, picked in its chooser (49-tutorial-gallery-and-rewards.md, section 1.1).
  // Minigames leaves the menu for its own mode (50, section 1.1).
  const [galleryTab, setGalleryTab] = useState<GalleryWindowTab>('stamps');
  // The phone layout (70, section 2): the Gallery's STAMPS is its own page there.
  const phoneLayout = usePhoneLayout();
  const openGallery = (tab: GalleryTab) => {
    if (tab === 'minigames') {
      onMinigames?.();
      return;
    }
    // Past Hikes has its own window (51-past-hikes-pop-up-shops-and-trail-signs.md, 1.3).
    if (tab === 'past') {
      step('pastHikes');
      return;
    }
    setGalleryTab(tab);
    step('galleryTab');
  };
  const [toast, setToast] = useState(0);
  const [shake, setShake] = useState<{ id: MenuButtonId; n: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const views = slotViews(pass, (slot) => passStore.peekSlot(pass.id, slot));
  const cont = continueSlot(pass, views);
  // The Daily Challenge (74, sections 4.6 and 4.10): today, the try in the daily slot, and the
  // day's daily for this pass. Continue opens that try when it was the pass's last hike.
  const today = todayKey(now);
  const dailyTry = dailyTryOf(passStore.peekSlot(pass.id, 'daily'), today);
  const dailyCont = pass.lastSlot === 'daily' ? dailyTry : null;
  const daily = dailyFor(today, { unlocked: pass.record.unlocked, dev: debugEnabled() });
  const buttons = MENU_BUTTONS.filter((b) => b.id !== 'continue' || dailyCont || cont);

  const [metas, setMetas] = useState<ReadonlyMap<string, MapMeta>>(new Map());
  useEffect(() => {
    let live = true;
    void loadAllMetas().then((all) => live && setMetas(new Map(all.map((m) => [m.biome, m]))));
    return () => {
      live = false;
    };
  }, []);

  // The biome tag, and the ambience under the menu: the showing biome's day bed.
  const [tag, setTag] = useState<MapTag>({ biome: MENU_STILLS[0]!, hikers: [] });
  useAmbience({ place: 'trail', biome: tag.biome as BiomeId, title: true });
  const pool = useMemo(() => passHikerIds(pass), [pass]);
  const shades = useMemo(() => passShades(pass), [pass]);

  // ── The intro, on the song's clock ──
  const playIntro = intro && !reduced;
  const [skipped, setSkipped] = useState(!playIntro);
  /** The intro has come to rest (the welcome gift waits for it). */
  const [introDone, setIntroDone] = useState(!playIntro);
  const shadeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const kickerRef = useRef<HTMLDivElement>(null);
  const woodsRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [t0] = useState(clock);
  const count = buttons.length;
  useEffect(() => {
    let frame = 0;
    let last = 0;
    let dropped = false;
    const beat = music.beat('title') ?? M.beat;
    const tick = () => {
      const wall = (clock() - t0) / 1000;
      const m = Math.max(last, music.position('title') ?? wall);
      last = m;
      const f = introAt(m, beat, count, skipped);
      if (shadeRef.current) shadeRef.current.style.opacity = f.shade.toFixed(3);
      if (titleRef.current) {
        titleRef.current.style.opacity = f.title.show ? '1' : '0';
        titleRef.current.style.transform = `translateY(${f.title.y.toFixed(1)}px) scale(${f.title.scale.toFixed(3)})`;
      }
      if (!dropped && f.title.show && !skipped) {
        dropped = true;
        sfx('title.logo');
      }
      if (kickerRef.current) kickerRef.current.style.width = `${(f.kicker * 100).toFixed(1)}%`;
      if (woodsRef.current) woodsRef.current.toggleAttribute('data-flash', f.woods);
      btnRefs.current.forEach((b, i) => {
        if (b) b.style.transform = `translateX(${(f.buttons[i] ?? 0).toFixed(1)}px)`;
      });
      if (topRef.current) topRef.current.style.transform = `translateY(${f.chipsY.toFixed(1)}px)`;
      if (!f.done) frame = requestAnimationFrame(tick);
      else setIntroDone(true);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [skipped, count, t0]);

  // A click or a key during the intro skips it: the white is gone, the filter off.
  const skip = () => {
    if (skipped) return;
    setSkipped(true);
    whiteFlash.skip();
  };

  // A pass made just now: its welcome gift, said once (55, section 9.1) once the
  // intro is over, until its time is up.
  const { welcome } = usePasses();
  const welcomed = welcome === pass.id && introDone;
  // The pass's cover (55, section 16.1) on its chip.
  const cover = coverOf(pass);
  useEffect(() => {
    if (!welcomed) return;
    const t = window.setTimeout(() => passStore.welcomed(), BALANCE.goldenCaps.welcomeSec * 1000);
    return () => window.clearTimeout(t);
  }, [welcomed]);
  // Things unlocked in the shop (58-hikers-unlocks-and-crafters.md, section 13): small, under the
  // chips, after the welcome gift; OK clears them (the Trading Post would show them too).
  const unlocked =
    introDone && !welcomed
      ? (pass.notices ?? []).flatMap((n) =>
          n.kind === 'unlock' ? [unlockNotice(n.id, n.level, n.step)] : [],
        )
      : [];

  const say = (text: string) => {
    setNote(text);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(null), 1300);
  };

  const pick = (id: MenuButtonId) => {
    if (id === 'continue' && dailyCont) {
      onContinue('daily');
      return;
    }
    const press = menuPress(id);
    if ('soon' in press) {
      const label = MENU_BUTTONS.find((x) => x.id === id)?.label ?? '';
      setShake((s) => ({ id, n: (s?.n ?? 0) + 1 }));
      say(`${label.toUpperCase()}: COMING SOON`);
    } else if ('step' in press) step(press.step);
    else onShop?.();
  };

  // Up and Down (or W and S) move through the buttons; P switches passes.
  const live = useRef({ win, onSwitchPass, skip });
  useEffect(() => {
    live.current = { win, onSwitchPass, skip };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      live.current.skip();
      const el = e.target as HTMLElement | null;
      if (live.current.win || el?.closest('input, textarea, select, details')) return;
      const list = btnRefs.current.filter((b): b is HTMLButtonElement => !!b);
      const at = list.findIndex((b) => b === document.activeElement);
      if (['ArrowDown', 's', 'S'].includes(e.key)) {
        e.preventDefault();
        list[at < 0 ? 0 : (at + 1) % list.length]?.focus();
      } else if (['ArrowUp', 'w', 'W'].includes(e.key)) {
        e.preventDefault();
        list[at < 0 ? 0 : (at + list.length - 1) % list.length]?.focus();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        live.current.onSwitchPass();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tagBiome = BIOMES[tag.biome as BiomeId] ?? BIOMES.meadow;
  // The window on the stage, sideways (the map's and the shade's reach, section 7).
  const box = useWindowBox();
  const side = { left: Math.min(0, box.left), right: Math.max(STAGE_WIDTH, box.right) };

  return (
    <main className={styles.screen} aria-label="Hike in the Woods" onPointerDownCapture={skip}>
      {/* The map and its shade behind the stage, so a wide window shows the map edge to
          edge (63-phone-patch.md, section 7); the rest stays on the stage. */}
      <StageBleed>
        <MenuMap
          pool={pool}
          favorite={pass.favorite}
          colors={shades}
          reduced={reduced}
          onTag={setTag}
          // It stops under a screen that covers the menu (71-phone-select-and-audit.md, section 6.3).
          paused={MAP_COVERED.has(win)}
        />
        <div
          ref={shadeRef}
          className={styles.shade}
          style={
            {
              '--bleed-l': `${-side.left}px`,
              '--bleed-r': `${side.right - STAGE_WIDTH}px`,
            } as CSSProperties
          }
        />
        {/* A window dims the stage; the map at the window's sides dims with it. */}
        {win !== null && win !== 'settings' && side.left < 0 && (
          <>
            <div className={styles.sideDim} style={{ left: side.left, width: -side.left }} />
            <div
              className={styles.sideDim}
              style={{ left: STAGE_WIDTH, width: side.right - STAGE_WIDTH }}
            />
          </>
        )}
      </StageBleed>

      <div className={styles.panel}>
        <div ref={titleRef} className={`${parch.parch} ${styles.title}`}>
          <div ref={kickerRef} className={`${styles.pix} ${styles.kicker}`}>
            A FAMILY TRAIL GAME
          </div>
          <h1>
            Hike in the <em ref={woodsRef}>Woods</em>
          </h1>
        </div>
        <nav className={styles.buttons} aria-label="Menu">
          {buttons.map((b, i) => {
            const soon = 'soon' in b && b.soon === true;
            const line =
              b.id !== 'continue'
                ? b.line
                : dailyCont
                  ? dailyContinueLine(dailyCont)
                  : cont
                    ? continueLine(cont)
                    : b.line;
            return (
              <button
                key={b.id}
                ref={(el) => {
                  btnRefs.current[i] = el;
                }}
                data-tut={`menu-${b.id}`}
                type="button"
                className={styles.btn}
                style={{ '--c': b.color } as CSSProperties}
                data-soon={soon || undefined}
                data-shake={shake?.id === b.id ? shake.n % 2 : undefined}
                data-sound={soon ? 'ui.error' : undefined}
                aria-label={soon ? `${b.label}: coming soon` : b.label}
                onClick={() => pick(b.id)}
              >
                <span className={styles.ic}>
                  <MenuIcon name={b.id} size={32} />
                </span>
                <span>
                  <b>{b.label}</b>
                  <small className={styles.pix}>{line}</small>
                </span>
                {soon && <span className={`${styles.pix} ${styles.soonTag}`}>SOON</span>}
                {/* Stamp caps waiting in the Gallery (74, section 3.7), like the shop's NEW. */}
                {b.id === 'gallery' && pass.stamps.uncollected.length > 0 && (
                  <span className={styles.dot} data-gallery-dot aria-label="Caps to collect" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
      <p
        className={`${styles.pix} ${styles.note}`}
        style={{ top: 56 + 200 + count * 79 + 40 }}
        data-show={note ? '' : undefined}
        role="status"
        aria-live="polite"
      >
        {note}
      </p>

      <div ref={topRef} className={styles.top}>
        <div
          className={styles.chip}
          aria-label={`${pass.caps.gold} golden caps, ${pass.caps.prism} prismatic caps`}
        >
          <Cap kind="gold" size={28} />
          {pass.caps.gold.toLocaleString('en-US')}
          <Cap kind="prism" size={28} />
          {pass.caps.prism.toLocaleString('en-US')}
        </div>
        <button
          type="button"
          className={`${styles.chip} ${styles.passChip}`}
          data-tut="pass-chip"
          data-cover={cover?.id}
          style={
            {
              '--c': passHex(pass),
              ...(cover ? { background: coverBackground(cover) } : {}),
            } as CSSProperties
          }
          onClick={onSwitchPass}
          aria-label={`${pass.name}: switch pass`}
        >
          {cover && isAnimatedCover(cover) && <CoverArt id={cover.id} />}
          <span className={styles.pav}>
            <img src={portraitSrc(pass.favorite)} alt="" draggable={false} />
          </span>
          <span>
            {pass.name}
            <small className={styles.pix}>SWITCH PASS ▾</small>
          </span>
        </button>
        {welcomed && (
          <p className={styles.welcome} role="status" data-welcome="">
            <Cap kind="gold" size={26} />
            {welcomeLine(BALANCE.goldenCaps.welcome)}
          </p>
        )}
        {unlocked.length > 0 && (
          <div className={styles.unlocked} role="status" data-unlock-notice="">
            <UnlockMark size={22} />
            <ul>
              {unlocked.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button type="button" onClick={() => passStore.clearNotices(pass.id, 'unlock')}>
              {NOTICE_OK}
            </button>
          </div>
        )}
      </div>

      <div className={`${styles.pix} ${styles.tag}`} aria-live="polite">
        {tagBiome.tag}
        <small>
          BIOME {tagBiome.slot + 1} · {tag.hikers.map((h) => hikerName(h).toUpperCase()).join(', ')}
        </small>
      </div>

      {testPicker !== undefined && (
        <div className={styles.dev}>
          {/* The Minigame Gallery is the testing tab now (48, section 10.2; 50, section 1). */}
          <button type="button" className={styles.plain} onClick={() => onMinigames?.()}>
            Minigame testing
          </button>
          <details className={styles.testPicker}>
            <summary>Test hike (dev only)</summary>
            {testPicker}
          </details>
        </div>
      )}
      <p className={styles.build}>
        BUILD {__BUILD_DATE__} {__BUILD_SHA__}
      </p>

      {win === 'modes' && (
        <ModesWindow
          passName={pass.name}
          onStandard={() => {
            setNewMode('standard');
            step('standard');
          }}
          onCustom={() => {
            setNewMode('custom');
            step('customMode');
          }}
          onTutorial={() => step('tutorial')}
          daily={{ theme: daily.theme.name, state: dailyModeState(pass, today, dailyTry) }}
          onDaily={() => step('daily')}
          onClose={() => step('close')}
        />
      )}
      {win === 'daily' &&
        (() => {
          const props = {
            passName: pass.name,
            daily,
            open: dailyTry,
            tries: triesToday(pass, today),
            paid: paidToday(pass, today),
            bests: bestRows(passStore.getSnapshot().list.passes, today),
            picks: dailyPicks(pass, today),
            onPick: (hikerId: string, treeId: string) =>
              passStore.pickDailyPath(pass.id, today, hikerId, treeId),
            onStart: () => onDaily?.(today),
            onContinue: () => onContinue('daily'),
            onBack: () => step('back'),
            onClose: () => step('close'),
          };
          return phoneLayout ? <DailyPhonePage {...props} /> : <DailyWindow {...props} />;
        })()}
      {win === 'multi' && (
        <MultiWindow
          passName={pass.name}
          onPassAndPlay={() => onPassAndPlay?.()}
          onClose={() => step('close')}
        />
      )}
      {win === 'coopTurns' && partner && (
        <CoopTurnsWindow
          players={[
            { name: pass.name, colorId: firstColors(pass, partner)[0] },
            { name: partner.name, colorId: firstColors(pass, partner)[1] },
          ]}
          start={coopOrder}
          onNext={(order) => {
            setCoopOrder(order);
            passStore.setLastCoopOrder(pass.id, order);
            setNewMode('coop');
            step('coopSlots');
          }}
          onBack={() => onCoopBack?.()}
          onClose={() => step('close')}
        />
      )}
      {win === 'tutorials' && (
        <TutorialsWindow
          passName={pass.name}
          finished={pass.record.tutorials}
          onStart={(lesson) => onTutorial?.(lesson)}
          onBack={() => step('back')}
          onClose={() => step('close')}
        />
      )}
      {(win === 'slotsContinue' || win === 'slotsNew') && (
        <SlotsWindow
          key={win}
          pass={pass}
          views={views}
          mode={win === 'slotsContinue' ? 'continue' : 'new'}
          newMode={newMode}
          metas={metas}
          now={now}
          // A pass and play hike's slots go back to How do you take turns?.
          onBack={() =>
            newMode === 'coop' && win === 'slotsNew' ? setWin('coopTurns') : step('back')
          }
          onClose={() => step('close')}
          onContinue={onContinue}
          onStart={(slot) => {
            // The tutorial starts its hike from the slots; every other new hike picks its level.
            if (tutorialWindow !== undefined) {
              onNewHike(slot);
              return;
            }
            setHardSlot(slot);
            step(newMode === 'custom' ? 'customHike' : 'howHard');
          }}
          onDelete={(slot) => {
            // A deleted slot that's still open in the game store lets go of it first.
            const open = gameStore.where();
            if (open?.passId === pass.id && open.slot === slot) gameStore.close();
            passStore.clearSlot(pass.id, slot);
          }}
        />
      )}
      {win === 'howHard' && hardSlot !== null && (
        <HowHardWindow
          slot={hardSlot}
          record={pass.record}
          tracker={trackerOf(pass.record)}
          openAll={openAll}
          dev={
            debugEnabled()
              ? { on: openAll, toggle: () => OPEN_LEVELS_SETTING.set(openAll ? 'off' : 'on') }
              : undefined
          }
          onStart={(difficulty, length) => {
            passStore.setLastLevel(pass.id, difficulty, length);
            onNewHike(hardSlot, {
              difficulty,
              length,
              ...(newMode === 'coop' && partner
                ? { coop: { p2: partner.id, order: coopOrder } }
                : {}),
            });
          }}
          onBack={() => step('back')}
          onClose={() => step('close')}
        />
      )}
      {win === 'custom' && hardSlot !== null && (
        <CustomHikeWindow
          slot={hardSlot}
          record={pass.record}
          dev={debugEnabled()}
          nextName={nextPresetName(pass)}
          presets={{
            add: (name, rules) => passStore.addCustomPreset(pass.id, name, rules),
            save: (i, rules) => passStore.saveCustomPreset(pass.id, i, rules),
            rename: (i, name) => passStore.renameCustomPreset(pass.id, i, name),
            remove: (i) => passStore.deleteCustomPreset(pass.id, i),
          }}
          onStart={(rules, preset) => {
            // The window opens on this setup next time (section 6).
            passStore.setLastCustom(pass.id, rules);
            onNewHike(hardSlot, {
              difficulty: 'medium',
              length: 'normal',
              custom: { rules, preset },
            });
          }}
          onBack={() => step('back')}
          onClose={() => step('close')}
        />
      )}
      {win === 'settings' && (
        <SettingsWindow
          onClose={() => step('close')}
          // Play Together (61, section 6.1): the main menu's Settings only.
          moreTesting={<PlayTogetherRow onOpen={openTogether} />}
          top={
            <PassSettings
              name={pass.name}
              onCopy={() => void copySaveCode(pass).then((ok) => ok && setToast((n) => n + 1))}
              onDownload={() => downloadSaveFile(pass)}
              onManage={() => step('manage')}
              onCode={(text) => passStore.enterCode(pass.id, text)}
            />
          }
        />
      )}
      {win === 'galleryPick' && (
        <GalleryChooser
          passName={pass.name}
          dots={{ stamps: pass.stamps.uncollected.length > 0 }}
          onPick={openGallery}
          onClose={() => step('close')}
        />
      )}
      {/* On the phone stage, STAMPS is its own page (74, section 3.8). */}
      {win === 'gallery' && phoneLayout && galleryTab === 'stamps' && (
        <StampsPhonePage pass={pass} onBack={() => step('back')} />
      )}
      {win === 'gallery' && !(phoneLayout && galleryTab === 'stamps') && (
        <GalleryWindow
          key={galleryTab}
          pass={pass}
          dev={debugEnabled()}
          initialTab={galleryTab}
          onBack={() => step('back')}
          onClose={() => step('close')}
        />
      )}
      {win === 'pastHikes' && (
        <PastHikesWindow
          pass={pass}
          passes={passStore.getSnapshot().list.passes}
          onBack={() => step('back')}
          onClose={() => step('close')}
        />
      )}
      {win === 'manage' && (
        <ManagePasses onClose={() => step('close')} onCopied={() => setToast((n) => n + 1)} />
      )}
      {toast > 0 && (
        <p key={toast} className={`${parch.pix} ${parch.toast}`} role="status">
          Save code copied.
        </p>
      )}
    </main>
  );
}
