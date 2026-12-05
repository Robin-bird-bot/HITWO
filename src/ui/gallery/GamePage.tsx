/**
 * A game's page in the Gallery (48-hikers-games-and-gallery.md, section
 * 10.2): the still big, the name, How to play and Controls on the left and
 * right; TIER (starting at the tier mode's), the game's bars as sliders, a
 * small RESET to the tier's values, and PLAY.
 *
 * - PLAY plays with the pass's favorite and three more; in dev mode, with
 *   the testing tab's hikers, and a MORE SETTINGS fold with every setting.
 * - It plays the way the testing tab does (`MinigameFlow` in test mode):
 *   nothing is saved.
 */
import { useState, type CSSProperties } from 'react';
import { PARTY_COLORS } from '../../content/partyColors';
import type { TestPacks } from '../../minigames/hikers';
import { POPUPS } from '../../minigames/popups';
import {
  TIER_LABELS,
  type MinigameInfo,
  type MinigameSetting,
  type MinigameSettings,
  type Tier,
} from '../../minigames/types';
import { passHikerIds, type TrailPass } from '../../store/passes';
import { InputPic } from '../minigames/ChallengePopup';
import { HikerToggles, Setting, StyleChoice } from '../minigames/MinigameTesting';
import testing from '../minigames/MinigameTesting.module.css';
import { tierOf } from '../minigames/puzzleProps';
import { PREVIEWS } from '../minigames/runners';
import { ScaledScreen } from '../minigames/ScaledScreen';
import {
  browserStorage,
  readTestingSettings,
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
import {
  atTier,
  changed,
  pageSettings,
  playHikerIds,
  resetSliders,
  setSlider,
  sliders,
  type Slider,
} from './gallery';
import type { Playing } from './GalleryWindow';
import { inertRef } from './inert';
import { TierMode } from './MinigamesTab';
import styles from './Gallery.module.css';

/** The big still: 600 wide, inside its 3 px frame. */
const BIG_PX = 594;

const CATEGORY_WORD: Readonly<Record<string, string>> = {
  move: 'MOVEMENT',
  puzzle: 'PUZZLE',
  memory: 'MEMORY',
  search: 'SEARCH',
  reaction: 'REACTION',
  rhythm: 'RHYTHM',
  luck: 'LUCK',
  opportunity: 'OPPORTUNITY',
};

const picked = (s: MinigameSettings, id: string): readonly string[] => {
  const v = s[id];
  return Array.isArray(v) ? v : [];
};

/** A slider's value as it reads: a time in seconds, a level, a count (or the bar's own words). */
function valueWords(s: Slider, v: number): string {
  if (s.display) return s.display(v);
  if (s.kind === 'time') return `${v} S`;
  return String(v);
}

export function GamePage({
  info,
  pass,
  dev,
  tier,
  onBack,
  onPlay,
}: {
  info: MinigameInfo;
  pass: TrailPass;
  dev: boolean;
  /** The tier mode's: the page starts at it. */
  tier: Tier;
  onBack(): void;
  onPlay(play: Playing): void;
}) {
  const [settings, setSettings] = useState<MinigameSettings>(() =>
    pageSettings(info, tier, dev ? readTestingSettings(browserStorage(), info.id) : undefined),
  );
  // Dev mode remembers the settings on this device, as the testing tab did.
  const update = (next: MinigameSettings) => {
    setSettings(next);
    if (dev) writeTestingSettings(browserStorage(), info.id, next);
  };
  const [packs, setPacks] = useState<TestPacks>(readPacks);
  const popup = POPUPS[info.id];
  const rows = sliders(info, settings);
  const ids = playHikerIds({
    dev,
    testing: picked(settings, 'hikers'),
    favorite: pass.favorite,
    pool: passHikerIds(pass),
  });
  // The pass's party plays in its spots' colors; the testing tab's hikers in their own.
  const hikers = testHikers(ids, packs, dev ? undefined : PARTY_COLORS);
  const challenge = challengeFor(info, settings);
  const Still = PREVIEWS[info.id];
  const how = popup?.howToPlay(settings) ?? [{ text: info.description }];
  const rules = popup?.rules(settings) ?? [];

  return (
    <div className={styles.page}>
      <div className={styles.left}>
        <button type="button" className={`${parch.btn} ${styles.back}`} onClick={onBack}>
          ◀ All games
        </button>
        <div className={styles.bigStill} role="img" aria-label={`${info.name} still`}>
          <div ref={inertRef}>
            <ScaledScreen width={BIG_PX}>
              {Still && <Still settings={settings} hikers={hikers} />}
            </ScaledScreen>
          </div>
        </div>
        <h3 className={styles.gameName}>{info.name}</h3>
        <span className={`${styles.pix} ${styles.kind}`}>{CATEGORY_WORD[info.category]}</span>
      </div>

      <div className={styles.right}>
        <h4 className={`${styles.pix} ${styles.h}`}>HOW TO PLAY</h4>
        <p className={styles.howto}>
          {how.map((p, i) => (p.red ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>))}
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
              {popup.controls.map((c) => (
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
        <TierMode tier={tierOf(settings)} onTier={(t) => update(atTier(info, settings, t))} />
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
                challenge,
                hikers,
                settings: { ...settings, hikers: ids },
              })
            }
          >
            ▶ PLAY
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
            {hikers.map((h) => h.name.toUpperCase()).join(', ')}
          </span>
        </div>

        {dev && (
          <details className={styles.more}>
            <summary className={styles.pix}>MORE SETTINGS</summary>
            <MoreSettings
              info={info}
              settings={settings}
              onChange={update}
              packs={packs}
              onPacks={(p) => {
                setPacks(p);
                writePacks(p);
              }}
            />
          </details>
        )}
      </div>
    </div>
  );
}

/** Dev mode: every setting, as the testing tab has them (the tier is on the page). */
function MoreSettings({
  info,
  settings,
  onChange,
  packs,
  onPacks,
}: {
  info: MinigameInfo;
  settings: MinigameSettings;
  onChange(next: MinigameSettings): void;
  packs: TestPacks;
  onPacks(p: TestPacks): void;
}) {
  const note = info.note?.(settings);
  return (
    <div className={styles.moreBody}>
      {info.settings
        .filter((s): s is Extract<MinigameSetting, { kind: 'style' }> => s.kind === 'style')
        .map((s) => (
          <StyleChoice key={s.id} setting={s} settings={settings} onChange={onChange} />
        ))}
      <div className={testing.settings}>
        {info.settings
          .filter(
            (s) =>
              s.id !== 'tier' &&
              (s.kind === 'range' ||
                s.kind === 'choice' ||
                s.kind === 'pick' ||
                s.kind === 'autoRange'),
          )
          .map((s) => (
            <Setting key={s.id} setting={s} settings={settings} onChange={onChange} />
          ))}
      </div>
      {info.settings
        .filter((s): s is Extract<MinigameSetting, { kind: 'hikers' }> => s.kind === 'hikers')
        .map((s) => (
          <HikerToggles key={s.id} setting={s} settings={settings} onChange={onChange} />
        ))}
      {note && (
        <p className={testing.description} role="note">
          {note}
        </p>
      )}
      <span className={testing.label}>PACKS</span>
      <div className={`${testing.choice} ${testing.pick}`} role="group" aria-label="Packs">
        {PACK_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            data-on={packs === c.id || undefined}
            aria-pressed={packs === c.id}
            onClick={() => onPacks(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
