/**
 * A tile's page in the Minigame Gallery (48-hikers-games-and-gallery.md,
 * section 10.2; 50-gallery-mode-fixes-and-new-looks.md, section 1.3): the
 * still big with the tile's poster beside it, the name, How to play and
 * Controls; TIER (starting at the tier mode's), the game's bars as sliders, a
 * small RESET to the tier's values, PLAY, and MORE SETTINGS.
 *
 * - PLAY plays with the hikers picked on Who's Playing?, in their spots'
 *   colors, with the testing tab's made-up packs.
 * - MORE SETTINGS is for everyone, so players can practice the variations;
 *   the developer switches, the tile's own setting and PACKS show in dev mode.
 * - It plays the way the testing tab does (`MinigameFlow` in test mode):
 *   nothing is saved. Dev mode remembers the page's settings for the tile.
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { DEFAULT_PLAYER_COLORS, type PlayerColorId } from '../../content/playerColors';
import { WOODS_MONSTER_KEY, type GalleryTile } from '../../minigames/galleryTiles';
import type { TestPacks } from '../../minigames/hikers';
import { POPUPS } from '../../minigames/popups';
import { phoneRowsFor } from '../../minigames/popups/types';
import {
  TIER_LABELS,
  type MinigameSetting,
  type MinigameSettings,
  type Tier,
} from '../../minigames/types';
import { useIsPhone } from '../app/device';
import { InputPic } from '../minigames/ChallengePopup';
import { usePhoneChoice } from '../minigames/phone';
import { TouchInputPic } from '../minigames/PhoneSheet';
import { Setting, StyleChoice } from '../minigames/MinigameTesting';
import testing from '../minigames/MinigameTesting.module.css';
import { tierOf } from '../minigames/puzzleProps';
import { PREVIEWS } from '../minigames/runners';
import { ScaledScreen } from '../minigames/ScaledScreen';
import {
  browserStorage,
  readTileSettings,
  writeTestingSettings,
} from '../minigames/testingSettings';
import {
  challengeFor,
  PACK_CHOICES,
  readPacks,
  testHikers,
  writePacks,
} from '../minigames/testPlay';
import parch from '../parchment/parchment.module.css';
import { Tri, TriText } from '../icons/Tri';
import { Poster } from '../reveal/Poster';
import {
  changed,
  moreSettings,
  resetSliders,
  setSlider,
  sliders,
  tileAtTier,
  tilePageSettings,
  tilePoster,
  type Slider,
} from './gallery';
import { CreatureHead } from './CreatureHead';
import { inertRef } from './inert';
import { TierMode } from './MinigameGrid';
import type { Playing } from './MinigamesWindow';
import styles from './Gallery.module.css';

/** The big still: 540 wide, inside its 3 px frame; the poster beside it is as tall. */
const BIG_PX = 534;

const CATEGORY_WORD: Readonly<Record<string, string>> = {
  move: 'MOVEMENT',
  puzzle: 'PUZZLE',
  memory: 'MEMORY',
  search: 'SEARCH',
  reaction: 'REACTION',
  rhythm: 'RHYTHM',
  luck: 'LUCK',
  opportunity: 'OPPORTUNITY',
  together: 'TOGETHER',
};

/** A slider's value as it reads: a time in seconds, a level, a count (or the bar's own words). */
function valueWords(s: Slider, v: number): string {
  if (s.display) return s.display(v);
  if (s.kind === 'time') return `${v} S`;
  return String(v);
}

export function GamePage({
  tile,
  hikerIds,
  colors = DEFAULT_PLAYER_COLORS,
  dev,
  tier,
  picker,
  onTier,
  onBack,
  onPlay,
  friends,
  playing = false,
}: {
  tile: GalleryTile;
  /** Who's Playing?'s picks, in spot order. */
  hikerIds: readonly string[];
  /** Each spot's player color: the pass's (56, section 19.5; 58, section 19). */
  colors?: readonly PlayerColorId[];
  dev: boolean;
  /** The tier mode's: the page starts at it. */
  tier: Tier;
  /** Over the tier: Dodge's CREATURE picker (52, section 1.3). */
  picker?: ReactNode;
  /** The page's tier changed (Dodge keeps it when another creature is picked). */
  onTier?(t: Tier): void;
  onBack(): void;
  onPlay(play: Playing): void;
  /** PLAY starts it for everyone in the room (88, section 8): their names. */
  friends?: readonly string[];
  /**
   * The game is being played over the page (76, section 6): the still, muted
   * while it's up, comes down so the game has its sound.
   */
  playing?: boolean;
}) {
  const { info } = tile;
  const [settings, setSettings] = useState<MinigameSettings>(() =>
    tilePageSettings(
      tile,
      tier,
      dev ? readTileSettings(browserStorage(), info.id, tile.key) : undefined,
    ),
  );
  // Dev mode remembers the tile's settings on this device, as the testing tab did.
  const update = (next: MinigameSettings) => {
    setSettings(next);
    if (dev) writeTestingSettings(browserStorage(), info.id, next, tile.key);
  };
  const [packs, setPacks] = useState<TestPacks>(readPacks);
  const popup = POPUPS[info.id];
  // In Phone mode the touch rows for the picked scheme (60-phone-controls.md, section 6).
  const phone = useIsPhone();
  const [choice] = usePhoneChoice(info.id);
  const touchRows =
    phone && popup?.phoneControls ? phoneRowsFor(popup.phoneControls, choice, settings) : null;
  const rows = sliders(info, settings);
  const ids = hikerIds.slice(0, 4);
  // The picked hikers play in their spots' colors, as in a run.
  const hikers = testHikers(ids, packs, colors);
  const poster = tilePoster(tile, tierOf(settings));
  const challenge = challengeFor(info, settings, {
    name: tile.name,
    poster,
    opportunity: tile.kind === 'opportunity',
  });
  const Still = PREVIEWS[info.id];
  const how = (phone ? popup?.phoneHowToPlay?.(settings) : undefined) ??
    popup?.howToPlay(settings) ?? [{ text: info.description }];
  const rules = (phone ? popup?.phoneRules?.(settings) : undefined) ?? popup?.rules(settings) ?? [];
  const more = moreSettings(tile, dev);

  return (
    <div className={styles.page}>
      <div className={styles.left}>
        <button type="button" className={`${parch.btn} ${styles.back}`} onClick={onBack}>
          <Tri dir="left" /> All games
        </button>
        <div className={styles.media}>
          <div className={styles.bigStill} role="img" aria-label={`${tile.name} still`}>
            <div ref={inertRef}>
              <ScaledScreen width={BIG_PX}>
                {/* Keyed by the settings, so a new tier or slider draws a new still. */}
                {Still && !playing && (
                  <Still key={JSON.stringify(settings)} settings={settings} hikers={hikers} />
                )}
              </ScaledScreen>
            </div>
          </div>
          {tile.key === WOODS_MONSTER_KEY && (
            <div className={`${styles.pagePoster} ${styles.headPoster}`} data-page-poster>
              <CreatureHead head="monster" />
            </div>
          )}
          {tile.cardId && (
            <div className={styles.pagePoster} data-page-poster>
              <Poster
                src={poster}
                id={tile.cardId}
                name={tile.name}
                kind={tile.kind === 'opportunity' ? 'opportunity' : 'challenge'}
                tier={tierOf(settings)}
              />
            </div>
          )}
        </div>
        <h3 className={styles.gameName}>{tile.name}</h3>
        <span className={`${styles.pix} ${styles.kind}`}>{CATEGORY_WORD[info.category]}</span>
      </div>

      <div className={styles.right}>
        <h4 className={`${styles.pix} ${styles.h}`}>HOW TO PLAY</h4>
        <p className={styles.howto}>
          {how.map((p, i) =>
            p.red ? (
              <b key={i}>
                <TriText text={p.text} />
              </b>
            ) : (
              <span key={i}>
                <TriText text={p.text} />
              </span>
            ),
          )}
        </p>
        {rules.length > 0 && (
          <ul className={styles.rules}>
            {rules.map((r, i) => (
              <li key={i}>
                {r.text.map((p, k) =>
                  p.red ? <b key={k}>{p.text}</b> : <span key={k}>{p.text}</span>,
                )}
                {r.when && <span className={styles.when}>{r.when}</span>}
              </li>
            ))}
          </ul>
        )}
        {popup && popup.controls.length > 0 && (
          <>
            <h4 className={`${styles.pix} ${styles.h}`}>CONTROLS</h4>
            <div className={styles.controls}>
              {touchRows
                ? touchRows.map((c, k) => (
                    <div key={`${c.action}${k}`} className={styles.ctl}>
                      <span className={`${styles.pix} ${styles.what}`}>{c.action}</span>
                      <span className={styles.how}>
                        {c.inputs.map((input, i) => (
                          <TouchInputPic key={i} input={input} />
                        ))}
                      </span>
                    </div>
                  ))
                : popup.controls.map((c) => (
                    <div key={c.action} className={styles.ctl}>
                      <span className={`${styles.pix} ${styles.what}`}>{c.action}</span>
                      <span className={styles.how}>
                        {c.inputs.map((input, i) => (
                          <InputPic key={i} input={input} />
                        ))}
                      </span>
                    </div>
                  ))}
            </div>
          </>
        )}

        <h4 className={`${styles.pix} ${styles.h}`}>SETTINGS</h4>
        {picker}
        <TierMode
          tier={tierOf(settings)}
          onTier={(t) => {
            update(tileAtTier(tile, settings, t));
            onTier?.(t);
          }}
        />
        {rows.length > 0 && (
          <div className={styles.sliders} style={{ marginTop: 14 }}>
            {rows.map((s) => (
              <label key={s.id} className={styles.slider} data-still={!s.moves || undefined}>
                <span className={styles.pix}>{s.label}</span>
                <input
                  type="range"
                  min={s.moves ? s.min : 0}
                  max={s.moves ? s.max : s.full}
                  step={s.moves ? s.step : 'any'}
                  value={s.value}
                  disabled={!s.moves}
                  aria-label={s.label}
                  aria-valuetext={valueWords(s, s.value)}
                  onChange={(e) => update(setSlider(info, settings, s.id, Number(e.target.value)))}
                />
                <output>{valueWords(s, s.value)}</output>
              </label>
            ))}
            {rows.some((s) => !s.moves) && (
              <p className={`${styles.pix} ${styles.stillNote}`}>GREY BARS ARE SET BY THE TIER</p>
            )}
          </div>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={`${parch.btn} ${parch.go} ${styles.play}`}
            style={{ '--c': '#2E7D6B' } as CSSProperties}
            disabled={!challenge || hikers.length === 0}
            data-sound="ui.confirm"
            onClick={() =>
              challenge &&
              onPlay({
                tile: tile.key,
                challenge,
                hikers,
                settings: { ...settings, hikers: ids },
              })
            }
          >
            <Tri dir="right" /> PLAY
          </button>
          <button
            type="button"
            className={`${parch.btn} ${styles.reset}`}
            disabled={!changed(info, settings)}
            onClick={() => update(resetSliders(info, settings))}
          >
            RESET
          </button>
          <span className={`${styles.pix} ${styles.playWho}`}>
            TIER {TIER_LABELS[tierOf(settings)]} ·{' '}
            {(friends ?? hikers.map((h) => h.name)).map((n) => n.toUpperCase()).join(', ')}
          </span>
        </div>

        {more.length > 0 && (
          <details className={styles.more}>
            <summary className={styles.pix}>MORE SETTINGS</summary>
            <MoreSettings
              settingsList={more}
              note={info.note?.(settings) ?? undefined}
              settings={settings}
              onChange={update}
              {...(dev
                ? {
                    packs: {
                      value: packs,
                      onPick: (p: TestPacks) => {
                        setPacks(p);
                        writePacks(p);
                      },
                    },
                  }
                : {})}
            />
          </details>
        )}
      </div>
    </div>
  );
}

/**
 * MORE SETTINGS: the game's settings, as the testing tab has them (the tier
 * is on the page); in dev mode, the made-up PACKS too.
 */
function MoreSettings({
  settingsList,
  note,
  settings,
  onChange,
  packs,
}: {
  settingsList: readonly MinigameSetting[];
  note: string | undefined;
  settings: MinigameSettings;
  onChange(next: MinigameSettings): void;
  packs?: { value: TestPacks; onPick(p: TestPacks): void };
}) {
  return (
    <div className={styles.moreBody}>
      {settingsList
        .filter((s): s is Extract<MinigameSetting, { kind: 'style' }> => s.kind === 'style')
        .map((s) => (
          <StyleChoice key={s.id} setting={s} settings={settings} onChange={onChange} />
        ))}
      <div className={testing.settings}>
        {settingsList
          .filter(
            (s) =>
              s.kind === 'range' ||
              s.kind === 'choice' ||
              s.kind === 'pick' ||
              s.kind === 'autoRange',
          )
          .map((s) => (
            <Setting key={s.id} setting={s} settings={settings} onChange={onChange} />
          ))}
      </div>
      {note && (
        <p className={testing.description} role="note">
          {note}
        </p>
      )}
      {packs && (
        <>
          <span className={testing.label}>PACKS</span>
          <div className={`${testing.choice} ${testing.pick}`} role="group" aria-label="Packs">
            {PACK_CHOICES.map((c) => (
              <button
                key={c.id}
                type="button"
                data-on={packs.value === c.id || undefined}
                aria-pressed={packs.value === c.id}
                onClick={() => packs.onPick(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
