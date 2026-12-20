/**
 * Who's Playing? for the Minigame Gallery (52-gallery-dodge-biome-games-and-muffin.md,
 * section 1.1; mock-up `gallery-hiker-pick.png`): round portraits of the
 * pass's open hikers (everyone in dev mode, never WIP), in roster order, and
 * no traits, sorting or cards.
 *
 * - A click picks a hiker, and another unpicks them. A pick gets a ring in its
 *   party slot's color and a badge with its number; they play in that order,
 *   and unpicking renumbers the rest.
 * - At 4 picked the others dim, and a 5th click does nothing (a soft `ui.error`).
 * - The arrows move the focus ring; Enter or Space picks.
 * - The footer: ◀ Back, the picks in words, and PLAY ▶ (off until 1 is picked).
 */
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { sfx } from '../../audio/engine';
import { openHikerIds } from '../../content/hikerLocks';
import { passShades } from '../../store/playerColors';
import { ROSTER_BY_ID } from '../../content/roster';
import type { TrailPass } from '../../store/passes';
import type { HatsWorn } from '../../content/hats';
import { hatsOn } from '../../store/hats';
import { HatLayer } from '../hats/HatLayer';
import { FamilyMark } from '../hikers/HikerPortrait';
import { cropWindow, portraitArt } from '../hikers/portraitArt';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { MOST_HIKERS, pickedWords, togglePick } from './gallery';
import styles from './GalleryHikerPick.module.css';

/** Where the window sits on the stage (the mock-up's box). */
const BOX = { left: 250, top: 110, width: 1100, height: 780 } as const;
/** Portraits a row, for the arrow keys (the CSS grid's columns). */
const COLUMNS = 7;
/** The face view's zoom, as the round tokens use it. */
const FACE_ZOOM = 1.6;
/** The 5th click's soft error. */
const ERROR_VOLUME = 0.5;

/** A round face: the portrait on cream, cropped at its `faceY`; else the family icon. */
function Face({ hikerId, worn }: { hikerId: string; worn: HatsWorn | null }) {
  // Drawn small: the 400 px copy (71-phone-select-and-audit.md, section 7).
  const art = portraitArt(hikerId, 'list');
  if (art.kind === 'image') {
    return <img className={styles.fill} src={art.src} alt="" draggable={false} />;
  }
  if (art.kind === 'icon') return <FamilyMark icon={art.icon} className={styles.icon} />;
  const crop = cropWindow(1, FACE_ZOOM, art.faceY);
  const place = { left: `${crop.left}%`, top: `${crop.top}%`, width: `${crop.width}%` };
  return (
    <>
      <span className={styles.clip}>
        <img className={styles.portrait} src={art.src} alt="" draggable={false} style={place} />
      </span>
      {/* The pass's hats, not clipped by the circle (55, section 17.2). */}
      <HatLayer hikerId={hikerId} worn={worn} style={place} />
    </>
  );
}

export function GalleryHikerPick({
  pass,
  dev,
  picked,
  onPlay,
  onBack,
}: {
  pass: TrailPass;
  dev: boolean;
  /** Last time's picks on this pass. */
  picked: readonly string[];
  onPlay(ids: string[]): void;
  /** ◀ Back, ✕ or Esc: to the menu. */
  onBack(): void;
}) {
  const ids = useMemo(() => openHikerIds(pass.record.unlocked, dev), [pass.record.unlocked, dev]);
  // Each pick's ring: its spot's player color (the still shade, 56 section 19.5).
  const shades = useMemo(() => passShades(pass), [pass]);
  // Remembered picks this pass can still pick.
  const [picks, setPicks] = useState<string[]>(() =>
    picked.filter((id) => ids.includes(id)).slice(0, MOST_HIKERS),
  );
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [focus, setFocus] = useState(0);
  const full = picks.length >= MOST_HIKERS;
  const names = picks.map((id) => ROSTER_BY_ID.get(id)?.name ?? id);

  const pick = (id: string) => {
    const next = togglePick(picks, id);
    if (next.full) {
      sfx('ui.error', { volume: ERROR_VOLUME });
      return;
    }
    setPicks(next.picks);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const to = Math.max(0, Math.min(ids.length - 1, focus + step));
    setFocus(to);
    buttons.current[to]?.focus();
  };

  return (
    <ParchWindow
      kicker={`MINIGAMES · ${pass.name.toUpperCase()}`}
      kickerColor="#2E7D6B"
      title="Who’s Playing?"
      box={BOX}
      className={styles.window}
      // Hiker Select's swirl shows behind it, bare, as on Hiker Select (53-dec-7, section 6);
      // a click on it doesn't leave the Gallery.
      clear
      dimCloses={false}
      onClose={onBack}
    >
      <p className={styles.line}>
        Pick 1 to 4 of your hikers. They play in the order you pick them.
      </p>
      <div
        className={styles.grid}
        role="group"
        aria-label="Hikers"
        data-full={full || undefined}
        onKeyDown={onKey}
      >
        {ids.map((id, i) => {
          const n = picks.indexOf(id);
          const name = ROSTER_BY_ID.get(id)?.name ?? id;
          return (
            <button
              key={id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              className={styles.hiker}
              data-hiker={id}
              data-picked={n >= 0 || undefined}
              tabIndex={i === focus ? 0 : -1}
              aria-pressed={n >= 0}
              aria-label={n >= 0 ? `${name}, plays ${n + 1}` : name}
              style={n >= 0 ? ({ '--ring': shades[n] } as CSSProperties) : undefined}
              onFocus={() => setFocus(i)}
              onClick={() => pick(id)}
            >
              <span className={styles.circle} data-hats={!!hatsOn(pass, id) || undefined}>
                <Face hikerId={id} worn={hatsOn(pass, id)} />
              </span>
              {n >= 0 && (
                <span className={styles.badge} aria-hidden="true">
                  {n + 1}
                </span>
              )}
              <span className={styles.name}>{name}</span>
            </button>
          );
        })}
      </div>
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onBack}>
          <Tri dir="left" /> Back
        </button>
        <span className={styles.words} aria-live="polite">
          {pickedWords(names)}
        </span>
        <button
          type="button"
          className={`${parch.btn} ${parch.go}`}
          style={{ '--c': '#2E7D6B' } as CSSProperties}
          disabled={picks.length === 0}
          data-gallery-play
          data-sound="ui.confirm"
          onClick={() => onPlay(picks)}
        >
          PLAY <Tri dir="right" />
        </button>
      </div>
    </ParchWindow>
  );
}
