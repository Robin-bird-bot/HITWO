/**
 * The Gallery's STAMPS page (74-stamps-daily-and-pass-and-play.md, section
 * 3.8; words in 74-game-text.md, "Gallery"): the pass strip in the tab bar,
 * the filters and COLLECT ALL, a tile per stamp, and the picked stamp's
 * detail with its five tier rows. On the phone stage it's its own page
 * (stamps-gallery-phone.png): BACK, the count, COLLECT N, three columns of
 * tiles and a compact detail.
 */
import { useEffect, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../../audio/engine';
import { STAMPS, STAMP_BY_ID, type StampId } from '../../content/stamps';
import { tierOf, shownStamps } from '../../store/stamps';
import type { TrailPass } from '../../store/passes';
import { passStore } from '../app/gameStore';
import { Tri } from '../icons/Tri';
import { Cap } from '../parchment/Cap';
import { Stage } from '../stage/Stage';
import { StampArt, TierCircle } from './StampArt';
import {
  STAMP_FILTERS,
  badgeOf,
  collectCount,
  earnedCount,
  filtered,
  tierKicker,
  tierRows,
  tileBar,
  countWords,
} from './stampWords';
import { slotTapped, useStampsPage, type StampsPageState } from './stampsPageState';
import styles from './Stamps.module.css';

const ON_PASS = 6;

/** The caps sound for a collect (TODO(wyatt): a prismatic one of its own at V). */
const collectSound = () => sfx('res.caps');

/** A bar: done so far (0–1). */
function Bar({ frac, toward, top }: { frac: number; toward?: boolean; top?: boolean }) {
  return (
    <span
      className={styles.bar}
      data-toward={toward || undefined}
      data-top={top || undefined}
      style={{ '--f': Math.max(0, Math.min(1, frac)) } as CSSProperties}
    >
      <i />
    </span>
  );
}

/**
 * ON YOUR PASS and its 6 slots (computer: in the tab bar). With `asking`, a
 * stamp waits to go on and the slots are what comes off for it.
 */
export function PassStrip({
  pass,
  asking,
  onSlot,
}: {
  pass: TrailPass;
  asking: StampId | null;
  onSlot(id: StampId): void;
}) {
  const shown = shownStamps(pass);
  return (
    <div className={styles.strip} data-stamp-strip>
      <span className={`${styles.pix} ${styles.stripLabel}`}>ON YOUR PASS</span>
      {Array.from({ length: ON_PASS }, (_, i) => {
        const id = shown[i];
        if (!id) {
          return (
            <span key={i} className={styles.slot} data-empty aria-hidden="true">
              +
            </span>
          );
        }
        const def = STAMP_BY_ID.get(id)!;
        return (
          <button
            key={id}
            type="button"
            className={styles.slot}
            data-ask={asking ? true : undefined}
            aria-label={asking ? `Take ${def.name} off` : def.name}
            onClick={() => onSlot(id)}
          >
            <StampArt def={def} tier={tierOf(pass, id)} size={40} badge={false} />
          </button>
        );
      })}
      <span className={`${styles.pix} ${styles.stripCount}`}>
        {shown.length} OF {ON_PASS}
      </span>
    </div>
  );
}

function collectAll(pass: TrailPass) {
  collectSound();
  passStore.collectAllStamps(pass.id);
}

function CollectAll({ pass, phone }: { pass: TrailPass; phone?: boolean }) {
  const n = collectCount(pass);
  if (!n) return null;
  return (
    <button
      type="button"
      className={styles.collectAll}
      data-collect-all
      onClick={() => collectAll(pass)}
    >
      <Cap kind="gold" size={phone ? 26 : 32} />
      {phone ? `COLLECT ${n}` : `COLLECT ALL · ${n}`}
    </button>
  );
}

function Tile({
  pass,
  id,
  picked,
  phone,
  onPick,
}: {
  pass: TrailPass;
  id: StampId;
  picked: boolean;
  phone: boolean;
  onPick(): void;
}) {
  const def = STAMP_BY_ID.get(id)!;
  const tier = tierOf(pass, id);
  const bar = tileBar(pass, id);
  const plus = badgeOf(pass, id);
  const onPass = shownStamps(pass).includes(id);
  return (
    <button
      type="button"
      className={styles.tile}
      aria-pressed={picked}
      data-stamp-tile={id}
      onClick={onPick}
    >
      {onPass && <span className={`${styles.pix} ${styles.passTag}`}>PASS</span>}
      {plus > 0 && (
        <span className={styles.plus} aria-label={`${plus} caps to collect`}>
          <Cap kind="gold" size={phone ? 18 : 22} />+{plus}
        </span>
      )}
      <StampArt def={def} tier={tier} size={phone ? 92 : 104} />
      <span className={styles.tileName}>{def.name}</span>
      <span className={styles.tileBar}>
        <Bar frac={bar.frac} toward={tier > 0 && !bar.top} top={bar.top} />
        <span className={`${styles.pix} ${styles.tileFoot}`}>
          <span>{bar.label}</span>
          <span>{bar.count}</span>
        </span>
      </span>
    </button>
  );
}

function Detail({ pass, page, phone }: { pass: TrailPass; page: StampsPageState; phone: boolean }) {
  const id = page.picked;
  const def = STAMP_BY_ID.get(id)!;
  const tier = tierOf(pass, id);
  const shown = shownStamps(pass);
  const on = shown.includes(id);
  const asking = page.asking === id;
  const press = () => {
    if (on) {
      passStore.takeStampOff(pass.id, id);
      return;
    }
    if (shown.length < ON_PASS) {
      passStore.putStampOnPass(pass.id, id);
      return;
    }
    page.setAsking(asking ? null : id);
  };
  return (
    <div className={styles.detail} data-stamp-detail={id}>
      <div className={styles.head}>
        <StampArt def={def} tier={tier} size={phone ? 70 : 104} />
        <div className={styles.headText}>
          <div className={`${styles.pix} ${styles.kicker}`}>{tierKicker(tier)}</div>
          <h3 className={styles.name}>{def.name}</h3>
          <p className={styles.line}>{def.line}</p>
        </div>
        <button
          type="button"
          className={styles.passBtn}
          data-on={on || undefined}
          data-pass-button
          disabled={tier === 0}
          onClick={press}
        >
          {on
            ? phone
              ? 'ON PASS ✓'
              : 'ON YOUR PASS ✓'
            : phone
              ? 'PUT ON PASS'
              : 'PUT ON YOUR PASS'}
        </button>
      </div>
      {asking && (
        <div className={styles.ask} role="status" data-stamp-ask>
          <span>Your pass shows 6. Tap one to take off.</span>
          {shown.map((s) => (
            <button
              key={s}
              type="button"
              className={styles.slot}
              data-ask
              aria-label={`Take ${STAMP_BY_ID.get(s)!.name} off`}
              onClick={() => slotTapped(pass, page, s)}
            >
              <StampArt def={STAMP_BY_ID.get(s)!} tier={tierOf(pass, s)} size={40} badge={false} />
            </button>
          ))}
        </div>
      )}
      <div className={styles.rows}>
        {tierRows(pass, id).map((r) => (
          <div
            key={r.tier}
            className={styles.row}
            data-earned={r.end.kind === 'earned' || r.end.kind === 'collect' || undefined}
            data-current={r.current || undefined}
            data-tier-row={r.tier}
          >
            <TierCircle tier={r.tier} size={phone ? 34 : 46} />
            <div className={styles.rowMid}>
              <div className={styles.need}>{r.need}</div>
              <div className={styles.rowBar}>
                <Bar frac={r.of ? r.have / r.of : 0} toward={!r.met} top={r.tier === 5 && r.met} />
                <span className={`${styles.pix} ${styles.rowCount}`}>
                  {countWords(r.have, r.of)}
                </span>
              </div>
            </div>
            <RowEnd pass={pass} end={r.end} phone={phone} />
          </div>
        ))}
      </div>
      {!phone && (
        <p className={styles.note}>
          Tiers come in order. Everything counts toward every tier, but a tier waits for the one
          below it.
        </p>
      )}
    </div>
  );
}

function RowEnd({
  pass,
  end,
  phone,
}: {
  pass: TrailPass;
  end: ReturnType<typeof tierRows>[number]['end'];
  phone: boolean;
}) {
  const cap = phone ? 20 : 24;
  return (
    <span className={`${styles.pix} ${styles.rowEnd}`}>
      {end.kind === 'earned' && <span className={styles.earned}>EARNED ✓</span>}
      {end.kind === 'waits' && <span className={styles.waits}>DONE · EARN {end.first} FIRST</span>}
      {end.kind === 'collect' && (
        <button
          type="button"
          className={styles.collect}
          data-collect={end.key}
          aria-label={`Collect ${end.gold} golden caps${end.prism ? ` and ${end.prism} prismatic caps` : ''}`}
          onClick={() => {
            collectSound();
            passStore.collectStamp(pass.id, end.key);
          }}
        >
          <Cap kind="gold" size={cap} />+{end.gold}
          {end.prism > 0 && (
            <>
              <Cap kind="prism" size={cap} />+{end.prism}
            </>
          )}
        </button>
      )}
      {end.kind === 'reward' && (
        <span className={styles.reward}>
          <Cap kind="gold" size={cap} /> {end.gold}
          {end.prism > 0 && (
            <>
              {' '}
              <Cap kind="prism" size={cap} /> {end.prism}
            </>
          )}
        </span>
      )}
    </span>
  );
}

/** The grid and the detail (both layouts). */
function StampsBody({
  pass,
  page,
  phone,
}: {
  pass: TrailPass;
  page: StampsPageState;
  phone: boolean;
}) {
  const list = filtered(pass, page.filter);
  return (
    <div className={styles.body}>
      <div className={styles.grid} data-stamp-grid>
        {list.map((s) => (
          <Tile
            key={s.id}
            pass={pass}
            id={s.id}
            phone={phone}
            picked={page.picked === s.id}
            onPick={() => page.setPicked(s.id)}
          />
        ))}
      </div>
      <Detail pass={pass} page={page} phone={phone} />
    </div>
  );
}

/** The computer's STAMPS tab, under the Gallery window's tab bar (the strip is in the bar). */
export function StampsTab({ pass, page }: { pass: TrailPass; page: StampsPageState }) {
  return (
    <div className={styles.page} data-stamps-page>
      <div className={styles.filters}>
        {STAMP_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={styles.filter}
            aria-pressed={page.filter === f.id}
            onClick={() => page.setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
        <span className={`${styles.pix} ${styles.count}`}>
          {earnedCount(pass)} OF {STAMPS.length} EARNED
        </span>
        <CollectAll pass={pass} />
      </div>
      <StampsBody pass={pass} page={page} phone={false} />
    </div>
  );
}

/**
 * The phone stage's Stamps page: its own stage over the menu's, in the
 * phone layout (portaled out of the menu's stage so its fit is its own).
 */
export function StampsPhonePage({
  pass,
  onBack,
}: {
  pass: TrailPass;
  /** BACK (or Esc): back to the Gallery's chooser. */
  onBack(): void;
}) {
  const page = useStampsPage();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onBack]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <Stage layout="phone">
      <div className={styles.phoneSheet} data-phone data-stamps-page>
        <div className={styles.phoneTop}>
          <button type="button" className={styles.phoneBack} data-gallery-back onClick={onBack}>
            <Tri dir="left" /> BACK
          </button>
          <div>
            <div className={`${styles.pix} ${styles.phoneKicker}`}>
              GALLERY · {pass.name.toUpperCase()}
            </div>
            <h2 className={styles.phoneTitle}>Stamps</h2>
          </div>
          <span className={`${styles.pix} ${styles.count}`}>
            {earnedCount(pass)} OF {STAMPS.length} EARNED
          </span>
          <CollectAll pass={pass} phone />
        </div>
        <StampsBody pass={pass} page={page} phone />
      </div>
    </Stage>,
    document.body,
  );
}
