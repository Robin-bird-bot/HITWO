/**
 * The cards along the top of the game screen (docs/mockups/Main.dc.html):
 * biome, day and phase with weather, the objective, and Abundance with caps.
 */
import { setTraitWarnings, useTraitWarnings, type TraitWarnings } from '../app/traitWarnings';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { OnlineHikeContext } from '../online/hike/context';
import { LEAVE } from '../online/onlineWords';
import { sfx } from '../../audio/engine';
import { codeLine, type CodeSaid } from '../../store/codes';
import { WEATHERS } from '../../content/weather';
import { PHASES, type GameState, type Phase } from '../../engine';
import { StormChip } from '../storm/StormChip';
import { Icon } from '../icons/Icon';
import { AbundanceBar } from './AbundanceBar';
import { useShownAbundance } from './shownAbundance';
import type { IconName } from '../icons/paths';
import { setUiMode, useUiMode, type UiMode } from '../app/uiMode';
import { resetWindowLayout } from '../windows/windowLayout';
import { debugEnabled } from '../debug/debugEnabled';
import { openDebugPanel, useDebugPanelHere } from '../debug/useBacktickToggle';
import { busyGuard } from '../app/busyMarker';
import { CLEAR_BUSY } from '../app/crashWords';
import {
  AUTO_PASS_SETTING,
  SHOW_PLACED_SETTING,
  SKIP_PACKING_SETTING,
  useAutoPass,
  useShowPlaced,
  useSkipPacking,
} from '../debug/testingSettings';
import {
  MAP_STYLE_SETTING,
  MAP_STYLES,
  WHOLE_MAP_SETTING,
  useMapStyle,
  useWholeMap,
} from '../map/mapStyleSetting';
import { WEATHER_COLOR, WEATHER_ICON, weatherNote, weatherTitle } from '../weather/weatherLook';
import { PACKING_LOOKS, PACKING_LOOK_SETTING, usePackingLook } from '../packing/packingSettings';
import { SKIP_CRAFT_REVEAL_SETTING, useSkipCraftReveal } from '../craft/craftSettings';
import { Panel } from './Panel';
import { Popout } from './Popout';
import { SoundSettings } from './SoundSettings';
import { ControlsSettings, Row } from './ControlsSettings';
import { MOVE_ON_SETTING, useMoveOn } from '../game/nextStep';
import { LOOK_SETTINGS, useLook, type LookSetting } from '../app/lookSettings';
import { MAP_TOOLS_LAYOUT, readLayout, withStripOff, writeLayout } from '../map/mapTools';
import { useDeviceSetting } from '../app/deviceSetting';
import { SIMPLE_REELS_SETTING, deviceLine, useIsPhone } from '../app/device';
import { usePanelCollapsed } from './panelState';
import panel from './Panel.module.css';
import styles from './TopBar.module.css';
import { smogHere, smogIn } from '../../engine/smog';
import { SmogBadge } from '../weather/SmogBadge';
import smogStyles from '../weather/SmogBadge.module.css';
import { BIOMES } from '../../content/biomes';
import { areaCorner } from '../map/areaLook';
import { burnedHere } from './abundanceLook';
import { runBiomes } from '../../engine/run';
import { PlantFlagsSetting } from '../cosmetics/PlantFlagsSetting';
import { dayWords } from '../perfection/dayWords';
import { MemoryLine } from '../debug/memoryStats';
import { SuddenEnding } from '../debug/SuddenEnding';
import { openBooklet, useBooklet } from '../booklet/bookletStore';
import { preloadBookletFonts } from '../booklet/fonts';
import { MenuIcon } from '../menu/menuIcons';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export function BiomeCard({ state }: { state: GameState }) {
  const { biome, tier } = state.section;
  // 2 or 3 biomes (54, section 3.1).
  const sections = runBiomes(state).length;
  return (
    <Panel
      id="biome"
      paper
      label="biome card"
      className={styles.biomeCard}
      style={{ left: 16, top: 16, width: 288 }}
      title={<span className={styles.kicker}>HIKE IN THE WOODS</span>}
    >
      <div className={styles.biomeRow}>
        <span className={styles.biome}>{BIOMES[biome].caps}</span>
        <div className={styles.dashes} aria-hidden="true">
          {Array.from({ length: sections }, (_, i) => (
            <span key={i} data-done={i <= state.sectionIndex} />
          ))}
        </div>
      </div>
      <span className={styles.small}>
        {/* Black Diamond's one trail: the area reached (56, section 11.3). */}
        {areaCorner(state) ??
          `Section ${state.sectionIndex + 1} of ${sections} · Tier ${ROMAN[tier - 1] ?? tier}`}
      </span>
      {BIOMES[biome].effectLine && (
        <span className={styles.small} data-effect="">
          {BIOMES[biome].effectLine}
        </span>
      )}
    </Panel>
  );
}

const PHASE_LOOK: Record<Phase, { label: string; icon: IconName }> = {
  morning: { label: 'MORNING', icon: 'sunrise' },
  afternoon: { label: 'AFTERNOON', icon: 'sun' },
  night: { label: 'NIGHT', icon: 'moon' },
};

export function DayBar({ state }: { state: GameState }) {
  // The bar is one row, so shrinking it keeps just the day and the current phase.
  const [collapsed] = usePanelCollapsed('day');
  const phases = collapsed ? PHASES.filter((p) => p === state.phase) : PHASES;
  return (
    <Panel
      id="day"
      paper
      label="day and weather"
      style={{ left: 470, top: 16, width: collapsed ? 'auto' : 580 }}
      className={styles.dayBar}
      title={
        <>
          <span className={styles.day}>{dayWords(state)}</span>
          <div className={styles.phases}>
            {phases.map((p) => (
              <div
                key={p}
                className={`${styles.phase} ${smogStyles.host}`}
                data-current={p === state.phase}
                aria-current={p === state.phase ? 'step' : undefined}
              >
                <Icon name={PHASE_LOOK[p].icon} size={15} />
                <span>{PHASE_LOOK[p].label}</span>
                {/* Smog on the afternoon and night (56, section 14.1). */}
                {smogIn(state, p) && <SmogBadge under />}
              </div>
            ))}
          </div>
          {state.storm && <StormChip state={state} />}
          {!collapsed && (
            <>
              <span className={styles.divider} />
              <div className={styles.weather} title={weatherTitle(state)}>
                <Icon
                  name={WEATHER_ICON[state.weather.today]}
                  size={20}
                  color={WEATHER_COLOR[state.weather.today]}
                />
                <div className={styles.weatherText}>
                  <span className={styles.weatherName}>{WEATHERS[state.weather.today].title}</span>
                  <span className={styles.small}>{weatherNote(state)}</span>
                </div>
              </div>
              <span className={styles.divider} />
              <div className={styles.forecast} aria-label="The next 3 days">
                {state.weather.ahead.slice(0, 3).map((w, i) => (
                  <div
                    key={i}
                    className={styles.forecastDay}
                    title={`Day ${state.day + i + 1}: ${WEATHERS[w].title}`}
                  >
                    <Icon name={WEATHER_ICON[w]} size={15} color={WEATHER_COLOR[w]} />
                    <span>D{state.day + i + 1}</span>
                    {smogHere(state) && <SmogBadge />}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      }
    />
  );
}

/** Informative mode: the one Abundance bar with its number, and the party's caps. */
export function AbundanceCard({ state }: { state: GameState }) {
  const abundance = useShownAbundance(state.abundance);
  return (
    <Panel
      id="abundance"
      paper
      label="Abundance and caps"
      style={{ left: 1240, top: 16, width: 280 }}
      title={<span className={panel.label}>ABUNDANCE</span>}
      aside={
        <span className={styles.caps} title="Acorn caps: the party purse">
          <Icon name="acorn" size={16} color="#D9A86A" />
          <span className={styles.capsCount}>{state.caps}</span>
          <span>caps</span>
        </span>
      }
    >
      <div className={styles.meters}>
        <AbundanceBar level={abundance} showNumber burned={burnedHere(state)} />
      </div>
    </Panel>
  );
}

const MODES: { id: UiMode; label: string; text: string }[] = [
  {
    id: 'simple',
    label: 'Simple',
    text: 'Just what you need to play. Click a hiker or your bag for details.',
  },
  { id: 'informative', label: 'Informative', text: 'Every number, label and threshold on screen.' },
];

const WARNINGS: { id: TraitWarnings; label: string; text: string }[] = [
  { id: 'off', label: 'Off', text: 'Traits don’t warn you about anything.' },
  {
    id: 'simple',
    label: 'Simple',
    text: 'Morale badges turn green or red before a gain or a loss; traits that aren’t working are dimmed.',
  },
  {
    id: 'informative',
    label: 'Informative',
    text: 'Also a tag on the portrait, and a check before anything that costs someone Morale.',
  },
];

/**
 * One of the UI overhaul's look settings (35-ui-overhaul.md, section 1): its choices, the one in
 * effect lit (with nothing picked, a look's Lighter effects default counts: 68, section 3).
 */
function LookRow<T extends string>({ look }: { look: LookSetting<T> }) {
  const value = useLook(look);
  const phone = useIsPhone();
  return (
    <div className={styles.setting}>
      <span className={styles.settingName}>{look.name}</span>
      <div className={styles.segmented} role="radiogroup" aria-label={look.name}>
        {look.choices.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            className={styles.segment}
            onClick={() => look.setting.set(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <span className={styles.small}>
        {deviceLine(look.choices.find((c) => c.id === value)?.text ?? '', phone)}
      </span>
    </div>
  );
}

/** Settings → MAP TOOLS: SHOW · HIDDEN (53-dec-7, section 2): the strip's × hides it. */
function MapToolsRow() {
  const layout = readLayout(useDeviceSetting(MAP_TOOLS_LAYOUT));
  const choices = [
    { off: false, label: 'Show' },
    { off: true, label: 'Hidden' },
  ];
  return (
    <div className={styles.setting}>
      <span className={styles.settingName}>Map tools</span>
      <div className={styles.segmented} role="radiogroup" aria-label="Map tools">
        {choices.map((c) => (
          <button
            key={c.label}
            type="button"
            role="radio"
            aria-checked={layout.off === c.off}
            className={styles.segment}
            onClick={() => MAP_TOOLS_LAYOUT.set(writeLayout(withStripOff(layout, c.off)))}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Every setting: the sound, the screen and the looks, and the testing
 * switches with the debug tools on. The main menu's Settings has them all;
 * the ☰ menu in a hike leaves out the packing machine, the loading screen
 * and the looks of actions, scavenging and crafting (53-dec-7, section 3).
 */
export function SettingsBody({
  list = 'all',
  testing,
  moreTesting,
}: {
  /** The shorter list in a hike, or all of them (the main menu's Settings, the packing screen). */
  list?: 'hike' | 'all';
  /** Settings → Testing's Minigames only (it's in the run), with the debug tools on. */
  testing?: { minigamesOnly: boolean; onMinigamesOnly(on: boolean): void };
  /** More testing switches for the screen it's on. */
  moreTesting?: ReactNode;
}) {
  const menu = list === 'all';
  const phone = useIsPhone();
  const debugHere = useDebugPanelHere();
  const mode = useUiMode();
  const warnings = useTraitWarnings();
  const mapStyle = useMapStyle();
  const wholeMap = useWholeMap();
  const autoPass = useAutoPass();
  const showPlaced = useShowPlaced();
  const skipPacking = useSkipPacking();
  const packingLook = usePackingLook();
  const simpleReels = useDeviceSetting(SIMPLE_REELS_SETTING);
  const skipCraftReveal = useSkipCraftReveal();
  const moveOn = useMoveOn();
  const inBooklet = useBooklet().open;
  useEffect(preloadBookletFonts, []);
  return (
    <>
      {/*
       * The booklet, anywhere (78-the-booklet.md, section 8): from a hike, on
       * its contents. Not in the booklet's own Settings demo (section 6.1).
       */}
      {!inBooklet && (
        <button
          type="button"
          className={styles.booklet}
          onClick={() => openBooklet(menu ? undefined : 'contents')}
        >
          <MenuIcon name="tutorial" size={34} />
          THE BOOKLET
        </button>
      )}
      <SoundSettings />
      {/* Phone mode's switches (60-phone-controls.md, section 2), in both lists. */}
      <ControlsSettings />
      <div className={styles.setting}>
        <span className={styles.settingName}>Screen</span>
        <div className={styles.segmented} role="radiogroup" aria-label="Screen">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className={styles.segment}
              onClick={() => setUiMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className={styles.small}>
          {deviceLine(MODES.find((m) => m.id === mode)?.text ?? '', phone)}
        </span>
      </div>
      <div className={styles.setting}>
        <span className={styles.settingName}>Trait warnings</span>
        <div className={styles.segmented} role="radiogroup" aria-label="Trait warnings">
          {WARNINGS.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={warnings === w.id}
              className={styles.segment}
              onClick={() => setTraitWarnings(w.id)}
            >
              {w.label}
            </button>
          ))}
        </div>
        <span className={styles.small}>{WARNINGS.find((w) => w.id === warnings)?.text}</span>
      </div>
      <div className={styles.setting}>
        <label className={styles.switchRow}>
          <input
            type="checkbox"
            checked={moveOn}
            onChange={(e) => MOVE_ON_SETTING.set(e.target.checked ? 'on' : 'off')}
          />
          <span>
            Move on when everyone has acted
            <span className={styles.small}> · The next part of the day starts by itself.</span>
          </span>
        </label>
      </div>
      <div className={styles.setting}>
        <span className={styles.settingName}>Map style</span>
        <div className={styles.segmented} role="radiogroup" aria-label="Map style">
          {MAP_STYLES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mapStyle === m.id}
              className={styles.segment}
              onClick={() => MAP_STYLE_SETTING.set(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className={styles.small}>{MAP_STYLES.find((m) => m.id === mapStyle)?.text}</span>
        {mapStyle === 'illustrated' && (
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              checked={wholeMap}
              onChange={(e) => WHOLE_MAP_SETTING.set(e.target.checked ? 'on' : 'off')}
            />
            <span>
              Show whole map
              <span className={styles.small}> · Paints all the land. Tiles stay hidden.</span>
            </span>
          </label>
        )}
        {/* The flags' switch, saved per pass (55, section 18.2). */}
        <PlantFlagsSetting />
      </div>
      {menu && (
        <>
          <LookRow look={LOOK_SETTINGS[0]} />
          <LookRow look={LOOK_SETTINGS[1]} />
          <LookRow look={LOOK_SETTINGS[2]} />
          <LookRow look={LOOK_SETTINGS[3]} />
        </>
      )}
      <LookRow look={LOOK_SETTINGS[4]} />
      <LookRow look={LOOK_SETTINGS[5]} />
      {/* The injury flash (59, section 1): in the hike's Settings too. */}
      <LookRow look={LOOK_SETTINGS[7]} />
      {menu && <LookRow look={LOOK_SETTINGS[6]} />}
      {menu && (
        <div className={styles.setting}>
          <span className={styles.settingName}>Packing machine</span>
          <div className={styles.segmented} role="radiogroup" aria-label="Packing machine">
            {PACKING_LOOKS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={packingLook === m.id}
                className={styles.segment}
                onClick={() => PACKING_LOOK_SETTING.set(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className={styles.small}>
            {PACKING_LOOKS.find((m) => m.id === packingLook)?.text}
          </span>
          {/* Simple reels (67-simple-reels.md, section 2): TrailMate's only. */}
          {packingLook === 'trailmate' && (
            <Row
              name="Simple reels"
              value={simpleReels}
              choices={[
                { id: 'auto', label: 'AUTO' },
                { id: 'on', label: 'ON' },
                { id: 'off', label: 'OFF' },
              ]}
              line="· The reels flick through item icons instead of spinning. Smoother on phones. AUTO turns it on in Phone mode."
              onPick={(id) => SIMPLE_REELS_SETTING.set(id)}
            />
          )}
        </div>
      )}
      {/*
        44-phase-12g.md, section 6.3: "after Skip packing", which is a testing
        switch; this one is for every player, so it sits just above TESTING.
      */}
      <div className={styles.setting}>
        <label className={styles.switchRow}>
          <input
            type="checkbox"
            checked={skipCraftReveal}
            onChange={(e) => SKIP_CRAFT_REVEAL_SETTING.set(e.target.checked ? 'on' : 'off')}
          />
          <span>
            Skip crafting’s reveal
            <span className={styles.small}>
              {' '}
              · Keep your card and go straight on; the other cards stay face down.
            </span>
          </span>
        </label>
      </div>
      <MapToolsRow />
      {debugEnabled() && (
        <div className={styles.setting}>
          <span className={panel.label}>TESTING</span>
          {/* The page's memory, as the audit measures it (71-phone-select-and-audit.md, section 7). */}
          <MemoryLine className={styles.small} />
          {/* Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3). */}
          <SuddenEnding lineClass={styles.small} buttonClass={styles.codeGo} />
          {/* No backtick on a phone (60-phone-controls.md, section 10). */}
          {phone && debugHere && (
            <button type="button" className={styles.codeGo} onClick={openDebugPanel}>
              Open the debug panel
            </button>
          )}
          {/* The crash guard (68-hike-lag-and-crashes.md, section 5): the stored marker and this visit's. */}
          <button type="button" className={styles.codeGo} onClick={() => busyGuard.clearAll()}>
            {CLEAR_BUSY}
          </button>
          {testing && (
            <label className={styles.switchRow}>
              <input
                type="checkbox"
                checked={testing.minigamesOnly}
                onChange={(e) => testing.onMinigamesOnly(e.target.checked)}
              />
              <span>
                Minigames only
                <span className={styles.small}> · No cost cards. Tiles ahead change now.</span>
              </span>
            </label>
          )}
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              checked={autoPass}
              onChange={(e) => AUTO_PASS_SETTING.set(e.target.checked ? 'on' : 'off')}
            />
            <span>
              Auto-pass minigames
              <span className={styles.small}> · Everyone passes without playing.</span>
            </span>
          </label>
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              checked={showPlaced}
              onChange={(e) => SHOW_PLACED_SETTING.set(e.target.checked ? 'on' : 'off')}
            />
            <span>
              Show placed cards
              <span className={styles.small}> · Every tile shows its card on the map.</span>
            </span>
          </label>
          <label className={styles.switchRow}>
            <input
              type="checkbox"
              checked={skipPacking}
              onChange={(e) => SKIP_PACKING_SETTING.set(e.target.checked ? 'on' : 'off')}
            />
            <span>
              Skip packing
              <span className={styles.small}> · Random picks, straight to the hike.</span>
            </span>
          </label>
          {moreTesting}
        </div>
      )}
      {!menu && (
        <p className={styles.more}>
          More choices (packing machine, loading screen, looks) are in the main menu’s Settings.
        </p>
      )}
      {/* The placeholder songs' credit (40-music-placeholders.md, section 4.3): remove it with the ut-* files. */}
      <p className={styles.credit}>
        Placeholder music: UNDERTALE Soundtrack by Toby Fox · Stardew Valley Soundtrack by
        ConcernedApe
      </p>
    </>
  );
}

/**
 * The title screen's Settings (35-ui-overhaul.md, section 8): every setting,
 * in a window. `moreTesting`: the main menu's own TESTING rows (Play Together).
 */
export function SettingsWindow({
  onClose,
  top,
  moreTesting,
}: {
  onClose(): void;
  top?: ReactNode;
  moreTesting?: ReactNode;
}) {
  return (
    <Popout className={styles.settingsWindow} onClose={onClose} label="Settings" focusFirst>
      <div className={styles.settingsHead}>
        <span className={panel.label}>SETTINGS</span>
        <button type="button" className={styles.settingsClose} aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      {top}
      <SettingsBody moreTesting={moreTesting} />
    </Popout>
  );
}

/**
 * The menu's Settings: YOUR PASS · WYATT at the top (46-menu-and-trail-passes.md,
 * section 8). The rest of the settings stay per computer.
 */
export function PassSettings({
  name,
  onCopy,
  onDownload,
  onManage,
  onCode,
}: {
  name: string;
  onCopy(): void;
  onDownload(): void;
  onManage(): void;
  /** A code typed in (store/codes.ts): what to say about it. */
  onCode?(text: string): CodeSaid;
}) {
  return (
    <>
      <div className={styles.setting}>
        <span className={styles.settingName}>YOUR PASS · {name.toUpperCase()}</span>
        <div className={styles.passButtons}>
          <button type="button" className={styles.segment} onClick={onCopy} data-sound="none">
            Copy save code
          </button>
          <button type="button" className={styles.segment} onClick={onDownload}>
            Download save file
          </button>
          <button type="button" className={styles.segment} onClick={onManage}>
            Manage passes
          </button>
        </div>
        <span className={styles.small}>Moves this pass and its hikes to another computer.</span>
      </div>
      {onCode && <CodeSetting onCode={onCode} />}
    </>
  );
}

/**
 * Settings → ENTER A CODE: a box and ENTER, with a line saying whether it
 * worked. Caps from a code ring as caps do (76, section 10).
 */
function CodeSetting({ onCode }: { onCode(text: string): CodeSaid }) {
  const [text, setText] = useState('');
  const [said, setSaid] = useState<{ how: CodeSaid; line: string } | null>(null);
  return (
    <form
      className={styles.setting}
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        const next = onCode(text);
        setSaid({ how: next, line: codeLine(next, text) });
        if (next === 'caps') sfx('res.caps');
        if (next !== 'no') setText('');
      }}
    >
      <label className={styles.settingName} htmlFor="settings-code">
        ENTER A CODE
      </label>
      <div className={styles.codeRow}>
        <input
          id="settings-code"
          className={styles.codeInput}
          value={text}
          autoComplete="off"
          spellCheck={false}
          maxLength={24}
          placeholder="Code"
          onChange={(e) => {
            setText(e.target.value);
            setSaid(null);
          }}
        />
        <button type="submit" className={styles.codeGo}>
          ENTER
        </button>
      </div>
      {said && (
        <span
          className={styles.small}
          role="status"
          data-ok={said.how === 'unlocked' || said.how === 'caps' || undefined}
        >
          {said.line}
        </span>
      )}
    </form>
  );
}

/** What the ☰ menu holds (MenuButton's pop-out, and the phone layout's menu drawer). */
export interface MenuProps {
  onTitle(): void;
  /**
   * A Custom hike's RULES (56-custom-black-diamond-and-shop.md, section 8):
   * each rule that differs from Medium, then each twist and helper that's on.
   */
  rules?: readonly string[];
  /** Which settings it lists: a hike's shorter list, or all (the packing screen, before the hike). */
  list?: 'hike' | 'all';
  /** Settings → Testing's Minigames only (it's in the run), with the debug tools on. */
  testing?: { minigamesOnly: boolean; onMinigamesOnly(on: boolean): void };
  /** More testing switches for the screen it's on (the packing screen's Force next spin). */
  moreTesting?: ReactNode;
  /** The line under the buttons. */
  note?: string;
  /** Endless (56, section 15.3): END THE HIKE, in place of a hiker's Abandon. */
  onEndHike?(): void;
  /** Cashing the hike out (95, section 3.1): what its row says, and the question. */
  cashOut?: { label: string; onAsk(): void };
}

/**
 * The ☰ menu's contents: the RULES, SETTINGS, Reset window layout, END THE
 * HIKE, Main menu and the note. On the hike's phone layout (70-phone-hike.md,
 * section 7) its buttons are rows at least 52 tall, and Reset window layout
 * isn't there (windows don't move in Phone mode).
 */
export function MenuBody({
  onTitle,
  testing,
  moreTesting,
  note = 'Your hike is saved after every action.',
  list = 'hike',
  onEndHike,
  cashOut,
  rules,
  onClose,
  phone = false,
}: MenuProps & {
  /** Closes the menu (before END THE HIKE asks). */
  onClose(): void;
  /** The phone layout's menu drawer. */
  phone?: boolean;
}) {
  // A joiner in an online hike (87, section 5.3).
  const onLeave = useContext(OnlineHikeContext)?.onLeave;
  return (
    <>
      {rules && rules.length > 0 && (
        <>
          <span className={panel.label} data-drag-handle>
            RULES
          </span>
          <ul className={styles.rulesList}>
            {rules.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      <span className={panel.label} data-drag-handle>
        SETTINGS
      </span>
      <SettingsBody list={list} {...(testing ? { testing } : {})} moreTesting={moreTesting} />
      {!phone && (
        <button type="button" className={styles.menuItem} onClick={resetWindowLayout}>
          Reset window layout
        </button>
      )}
      {onEndHike && (
        <button
          type="button"
          className={styles.menuItem}
          data-phone={phone || undefined}
          onClick={() => {
            onClose();
            onEndHike();
          }}
        >
          END THE HIKE
        </button>
      )}
      {cashOut && (
        <button
          type="button"
          className={styles.menuItem}
          data-phone={phone || undefined}
          onClick={() => {
            onClose();
            cashOut.onAsk();
          }}
        >
          {cashOut.label}
        </button>
      )}
      {onLeave && (
        <button
          type="button"
          className={styles.menuItem}
          data-phone={phone || undefined}
          onClick={() => {
            onClose();
            onLeave();
          }}
        >
          {LEAVE.button}
        </button>
      )}
      <button
        type="button"
        className={styles.menuItem}
        data-phone={phone || undefined}
        onClick={onTitle}
      >
        Main menu
      </button>
      <span className={styles.small} data-phone={phone || undefined}>
        {note}
      </span>
    </>
  );
}

/** The ☰ menu: settings and the way back to the main menu. Closes on click-away or Esc. */
export function MenuButton(props: MenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <div className={styles.menuWrap}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.menu}
        aria-label="Menu"
        aria-expanded={open}
        data-sound={open ? 'ui.click' : 'ui.settings'}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="menu" size={22} />
      </button>
      {open && (
        <Popout
          className={styles.menuList}
          onClose={() => setOpen(false)}
          label="Menu"
          ignore={[buttonRef]}
          dragId="settings"
        >
          <MenuBody {...props} onClose={() => setOpen(false)} />
        </Popout>
      )}
    </div>
  );
}
