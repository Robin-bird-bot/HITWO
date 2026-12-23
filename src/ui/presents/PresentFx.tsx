/**
 * Opening a Yellow or Black Present (85-holiday-hikers-skill-trails.md,
 * section 2.2), whose item comes at once: the box shakes, the lid pops, and
 * the item card (or cards) flips in. A click skips to the end. NICE! closes
 * it. The others deal their cards in crafting's own window.
 *
 * Under reduced motion the cards just appear. It watches the trail log for
 * what happened, so a reload never replays an old opening.
 */
import { useState, type CSSProperties } from 'react';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { presentArt, presentName } from '../../content/items/presents';
import type { GameEvent, GameState } from '../../engine';
import { useReducedMotion } from '../app/useReducedMotion';
import { ItemCard } from '../items/ItemCard';
import { usePhoneStage, useWindowBox } from '../stage/StageContext';
import counter from '../station/Counter.module.css';
import styles from './PresentFx.module.css';

const FX = BALANCE.ui.presentOpen;
/** The cards' width, one and more than one: smaller on the phone stage, which is 440 tall. */
const CARD = { computer: [260, 230], phone: [185, 185] } as const;

type Opened = Extract<GameEvent, { kind: 'presentOpened' }>;

/** The newest opening with its items given at once after `after`, if there is one. */
function latest(state: GameState, after: number): Opened | undefined {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i];
    if (!e || e.id <= after) return undefined;
    if (e.kind === 'presentOpened' && e.items?.length) return e;
  }
  return undefined;
}

export function PresentFx({ state }: { state: GameState }) {
  const reduce = useReducedMotion();
  // Only what happens from here on: a reload doesn't replay old openings.
  const [done, setDone] = useState(state.nextEventId - 1);
  const shown = latest(state, done);
  if (!shown) return null;
  return (
    <Opening
      key={shown.id}
      state={state}
      opened={shown}
      reduce={reduce}
      onClose={() => setDone(shown.id)}
    />
  );
}

/** The box, its lid, and the cards flipping in. */
function Opening({
  state,
  opened,
  reduce,
  onClose,
}: {
  state: GameState;
  opened: Opened;
  reduce: boolean;
  onClose(): void;
}) {
  const [skipped, setSkipped] = useState(false);
  const still = reduce || skipped;
  // The dark behind it covers the whole window, past the stage's edges.
  const win = useWindowBox();
  const phone = usePhoneStage();
  const hiker = state.hikers.find((h) => h.id === opened.hikerId);
  const title = `${hiker?.name ?? 'They'} opened a ${presentName(opened)}!`;
  const { color, tier, quality } = opened;
  const art = ASSETS.itemArt(presentArt({ present: { color, tier, quality } }));
  const cards = opened.items ?? [];
  const names = cards.map((c) => ITEMS[c.itemId]?.name ?? 'Item').join(' and ');
  // One that didn't fit says so.
  const left = state.log.some(
    (e) => e.kind === 'leftHere' && e.id > opened.id && e.hikerId === opened.hikerId,
  );
  const reveal = FX.shakeMs + FX.popMs;
  const times = {
    '--shake': `${FX.shakeMs}ms`,
    '--pop': `${FX.popMs}ms`,
    '--reveal': `${reveal}ms`,
    '--after': `${reveal + FX.flipMs + FX.dealGapMs * (cards.length - 1)}ms`,
  } as CSSProperties;

  return (
    <div
      className={styles.screen}
      style={times}
      data-still={still || undefined}
      data-phone={phone || undefined}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      // A click while it plays skips to the end (and does nothing else).
      onClickCapture={(e) => {
        if (still) return;
        e.stopPropagation();
        setSkipped(true);
      }}
    >
      <div
        className={styles.veil}
        style={{
          left: win.left,
          top: win.top,
          width: win.right - win.left,
          height: win.bottom - win.top,
        }}
      />
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.stack}>
        {!still && (
          <div className={styles.box} aria-hidden="true">
            <img className={styles.base} src={art} alt="" draggable={false} />
            <img className={styles.lid} src={art} alt="" draggable={false} />
            <span className={styles.glow} />
          </div>
        )}
        <div className={styles.cards}>
          {cards.map((c, i) => (
            <div
              key={i}
              className={still ? '' : counter.flipIn}
              style={
                still
                  ? {}
                  : {
                      animationDelay: `${reveal + FX.dealGapMs * i}ms`,
                      animationDuration: `${FX.flipMs}ms`,
                      animationFillMode: 'both',
                    }
              }
            >
              <ItemCard
                itemId={c.itemId}
                {...(c.quality ? { item: { quality: c.quality } } : {})}
                width={CARD[phone ? 'phone' : 'computer'][cards.length > 1 ? 1 : 0]}
              />
            </div>
          ))}
        </div>
      </div>
      {/* Its fade-in is the last thing to play: from then on, a click is a click. */}
      <div
        className={styles.footer}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) setSkipped(true);
        }}
      >
        <span className={styles.hint}>
          {left ? 'The pack is full: what didn’t fit waits on the tile.' : `In the pack: ${names}.`}
        </span>
        <button type="button" className={styles.nice} onClick={onClose} autoFocus>
          NICE!
        </button>
      </div>
    </div>
  );
}
