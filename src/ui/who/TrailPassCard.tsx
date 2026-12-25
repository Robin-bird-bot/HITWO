/**
 * A trail pass, the blank New Pass card, and the form that fills one out
 * (46-menu-and-trail-passes.md, sections 2.3 and 2.4). 400 × 600 stage px.
 */
import { useState, type CSSProperties, type Ref } from 'react';
import { STAMP_BY_ID } from '../../content/stamps';
import { shownStamps, tierOf } from '../../store/stamps';
import { BALANCE } from '../../config/balance';
import { press, useIsPhone } from '../app/device';
import { favoriteHikerIds, readyHikerIds } from '../../content/hikerLocks';
import {
  nameOk,
  PASS_COLORS,
  passColorHex,
  type PassColor,
  type PassInput,
  type TrailPass,
} from '../../store/passes';
import { Cap } from '../parchment/Cap';
import parch from '../parchment/parchment.module.css';
import { StampArt } from '../stamps/StampArt';
import { isAnimatedCover } from '../../content/passCovers';
import { CoverArt } from '../cosmetics/CoverArt';
import { coverBackground, coverOf } from '../cosmetics/coverLook';
import {
  biomeHexes,
  footerWords,
  hikerName,
  passHex,
  passNumber,
  passStats,
  portraitSrc,
  sealColor,
} from './passWords';
import styles from './TrailPass.module.css';

const vars = (v: Record<string, string>) => v as CSSProperties;

/** A filled-out trail pass. `inkRef` is the stamp's ink mark, shown by the pick's timeline. */
export function TrailPassCard({
  pass,
  now,
  inkDate,
  inkRef,
}: {
  pass: TrailPass;
  now: Date;
  inkDate: string;
  inkRef?: Ref<HTMLDivElement>;
}) {
  const s = passStats(pass);
  const foot = footerWords(pass, now);
  // The pass's cover (55, section 16.1): its top. One that moves is a box behind the words (62, 4.2).
  const cover = coverOf(pass);
  return (
    <div className={styles.pass} style={vars({ '--c': passHex(pass) })}>
      <div
        className={styles.hd}
        data-cover={cover?.id}
        style={cover ? { background: coverBackground(cover) } : undefined}
      >
        {cover && isAnimatedCover(cover) && <CoverArt id={cover.id} />}
        <div className={`${styles.pix} ${styles.k}`}>TRAIL PASS</div>
        <b>{pass.name}</b>
        <span className={`${styles.pix} ${styles.no}`}>{passNumber(pass.no)}</span>
      </div>
      <div className={styles.photo}>
        <img src={portraitSrc(pass.favorite)} alt={hikerName(pass.favorite)} draggable={false} />
      </div>
      <div className={styles.side}>
        <div className={`${styles.pix} ${styles.stat}`}>
          HIKERS
          <em>
            {s.hikers}
            <small>/{s.total}</small>
          </em>
        </div>
        <div className={styles.bar}>
          <i style={{ width: `${Math.round((s.hikers / s.total) * 100)}%` }} />
        </div>
        <div className={`${styles.pix} ${styles.stat}`}>
          BEST SCORE<em>{s.best}</em>
        </div>
        <div className={`${styles.pix} ${styles.stat}`}>
          CAPS
          <em>
            <Cap kind="gold" size={20} />
            {s.gold.toLocaleString('en-US')}
          </em>
        </div>
        <div className={`${styles.pix} ${styles.stat}`}>
          PRISM
          <em>
            <Cap kind="prism" size={20} />
            {s.prism.toLocaleString('en-US')}
          </em>
        </div>
      </div>
      <div className={`${styles.pix} ${styles.seal}`} style={vars({ '--s': sealColor(pass) })}>
        <span>
          SUMMITS
          <br />
          <b>{s.summits}</b>
        </span>
      </div>
      <div className={`${styles.pix} ${styles.sec}`} style={{ top: 300 }}>
        BIOMES VISITED · {s.visited} OF {biomeHexes(pass).length}
        <div className={styles.hexes}>
          {biomeHexes(pass).map((h) => (
            <i key={h.id} style={h.color ? { background: h.color } : undefined} />
          ))}
        </div>
      </div>
      <div className={`${styles.pix} ${styles.sec}`} style={{ top: 392 }}>
        STAMPS
        <div className={styles.stamps}>
          {shownStamps(pass).length === 0 && <span className={styles.none}>NONE YET</span>}
          {shownStamps(pass).map((id) => (
            <span key={id} title={STAMP_BY_ID.get(id)!.name}>
              <StampArt
                def={STAMP_BY_ID.get(id)!}
                tier={tierOf(pass, id)}
                size={48}
                badge={false}
              />
            </span>
          ))}
        </div>
      </div>
      <div className={`${styles.pix} ${styles.last}`}>
        <span>{foot.left}</span>
        <span>{foot.right}</span>
      </div>
      <div ref={inkRef} className={styles.ink} aria-hidden="true">
        <span>
          CHECKED IN<b>✓ HIKE!</b>
          {inkDate}
        </span>
      </div>
    </div>
  );
}

/** The blank card at the end of the row: a click fills it out. */
export function NewPassCard({ no }: { no: number }) {
  const phone = useIsPhone();
  return (
    <div className={`${styles.pass} ${styles.new}`}>
      <div className={styles.hd}>
        <div className={`${styles.pix} ${styles.k}`}>TRAIL PASS</div>
        <b>New Pass</b>
        <span className={`${styles.pix} ${styles.no}`}>{passNumber(no)}</span>
      </div>
      <div className={styles.sil}>+</div>
      <div className={styles.side}>
        <div className={`${styles.pix} ${styles.line}`}>NAME</div>
        <div className={`${styles.pix} ${styles.line}`}>FAVORITE HIKER</div>
        <div className={`${styles.pix} ${styles.line}`}>PASS COLOR</div>
        <div className={styles.dots}>
          {PASS_COLORS.slice(0, 5).map((c) => (
            <i key={c} style={{ background: passColorHex(c) }} />
          ))}
        </div>
      </div>
      <div className={`${styles.pix} ${styles.sec} ${styles.blurb}`}>
        Fill out a new pass to start
        <br />
        with your own unlocks, caps
        <br />
        and 3 hike slots
      </div>
      <div className={`${styles.pix} ${styles.last} ${styles.cta}`}>
        {press(false, phone).toUpperCase()} TO FILL IT OUT
      </div>
    </div>
  );
}

/**
 * The New Pass form (section 2.4), in the card's place: NAME, FAVORITE HIKER
 * and PASS COLOR, then the main button (greyed until there's a name) and
 * Cancel. Manage Passes' Edit uses it too, filled in.
 */
export function PassForm({
  start,
  unlocked,
  no,
  note,
  goLabel,
  onGo,
  onCancel,
}: {
  start: PassInput;
  /** The hikers this pass has unlocked: they can be its favorite too. None on a new pass. */
  unlocked?: readonly string[];
  no: number;
  /** A line under the fields (the waiting hike's Slot 1). */
  note?: string | null;
  goLabel: string;
  onGo(input: PassInput): void;
  onCancel(): void;
}) {
  const [name, setName] = useState(start.name);
  const [color, setColor] = useState<PassColor>(start.color);
  const [favorite, setFavorite] = useState(start.favorite);
  const [grid, setGrid] = useState(false);
  const hex = passColorHex(color);
  const ready = nameOk(name);
  const go = () => ready && onGo({ name, color, favorite });
  return (
    <>
      <form
        className={`${styles.pass} ${styles.form}`}
        style={vars({ '--c': hex })}
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <div className={styles.hd}>
          <div className={`${styles.pix} ${styles.k}`}>TRAIL PASS</div>
          <b>{name.trim() || 'New Pass'}</b>
          <span className={`${styles.pix} ${styles.no}`}>{passNumber(no)}</span>
        </div>
        <div className={styles.photo}>
          <img src={portraitSrc(favorite)} alt="" draggable={false} />
        </div>
        <div className={styles.side}>
          <label className={`${styles.pix} ${styles.field}`}>
            NAME
            <input
              // The cursor starts here (section 2.4).
              autoFocus
              value={name}
              maxLength={BALANCE.ui.who.nameMax + 4}
              onChange={(e) => setName(e.target.value)}
              aria-label="Name"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <div className={`${styles.pix} ${styles.field}`}>
            FAVORITE HIKER
            <button
              type="button"
              className={styles.pickHiker}
              aria-haspopup="dialog"
              aria-expanded={grid}
              onClick={() => setGrid((g) => !g)}
            >
              <img src={portraitSrc(favorite)} alt="" draggable={false} />
              <span data-long={hikerName(favorite).length > 9 || undefined}>
                {hikerName(favorite)}
              </span>
              <small>▾</small>
            </button>
          </div>
          <div
            className={`${styles.pix} ${styles.field}`}
            role="radiogroup"
            aria-label="Pass color"
          >
            PASS COLOR
            <div className={styles.colors}>
              {PASS_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={c === color}
                  aria-label={c}
                  style={{ background: passColorHex(c) }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>
        </div>
        {note && <p className={styles.formNote}>{note}</p>}
        <div className={styles.formButtons}>
          <button
            type="submit"
            className={`${parch.btn} ${parch.go}`}
            disabled={!ready}
            data-sound="ui.confirm"
          >
            {goLabel}
          </button>
          <button type="button" className={parch.btn} onClick={onCancel} data-sound="ui.cancel">
            ✕ Cancel
          </button>
        </div>
      </form>
      {grid && (
        <HikerGrid
          ids={favoriteHikerIds(unlocked)}
          picked={favorite}
          color={hex}
          onPick={(id) => {
            setFavorite(id);
            setGrid(false);
          }}
          onClose={() => setGrid(false)}
        />
      )}
    </>
  );
}

/**
 * The favorite hiker picker: every hiker this pass can pick, 6 a row. While
 * some are still Locked, a line says they come here once they're unlocked.
 */
export function HikerGrid({
  ids,
  picked,
  color,
  onPick,
  onClose,
}: {
  ids: readonly string[];
  picked: string;
  color: string;
  onPick(id: string): void;
  onClose(): void;
}) {
  // One the pass doesn't have (from before Dec 25) isn't here to start on.
  const first = ids.includes(picked) ? picked : ids[0];
  return (
    <div
      className={`${parch.parch} ${styles.grid}`}
      style={vars({ '--c': color })}
      role="dialog"
      aria-label="Favorite hiker"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <span className={`${styles.pix} ${styles.gridHead}`}>PICK YOUR FAVORITE HIKER</span>
      <div className={styles.gridList} role="radiogroup">
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === picked}
            aria-label={hikerName(id)}
            title={hikerName(id)}
            autoFocus={id === first}
            onClick={() => onPick(id)}
          >
            <img src={portraitSrc(id)} alt="" draggable={false} />
          </button>
        ))}
      </div>
      {ids.length < readyHikerIds().length && (
        <p className={styles.gridMore}>Hikers you unlock show up here.</p>
      )}
    </div>
  );
}
