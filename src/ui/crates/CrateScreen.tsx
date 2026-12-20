/**
 * The reward crates after a challenge space (49-tutorial-gallery-and-rewards.md,
 * section 6; the words are 49-game-text.md's "Reward crates").
 *
 * - The trail stays behind, blurred and darkened.
 * - The crates drop in one after another and land with a small bounce and a
 *   thud. Each shows only its stenciled label.
 * - A chip says whose pick it is. Clicking a crate picks it: an outline and
 *   glow in the hiker's color, with their portrait on it.
 * - When everyone has picked, the picked crates open together: the lids pop,
 *   a golden glow pours out and the reward rises out. The rest stay shut.
 * - CONTINUE gives each hiker their crate (the engine's `claimCrates`).
 *
 * A rough build: plain CSS crates, timings from balance.ts.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { ASSETS } from '../../config/assets';
import { hikerColor } from '../../content/characters';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import type { Action, Crate, CrateLabel, GameState } from '../../engine';
import { nextPicker } from '../../engine/challenges/crates';
import { useReducedMotion } from '../app/useReducedMotion';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { ItemCard } from '../items/ItemCard';
import { BAR_COLOR, STAT_META } from '../panels/hikerInfo';
import styles from './CrateScreen.module.css';

const T = BALANCE.ui.crates;

/** The stencil on each crate (49-game-text.md, `crates:labels`). */
const LABEL: Record<CrateLabel, string> = {
  resources: 'RESOURCES',
  energy: 'ENERGY',
  appetite: 'APPETITE',
  morale: 'MORALE',
  item: 'ITEM',
};

export function CrateScreen({
  state,
  onAction,
}: {
  state: GameState;
  onAction(action: Action): unknown;
}) {
  const offer = state.crates;
  const reduced = useReducedMotion();
  const next = offer ? nextPicker(offer) : undefined;
  const allPicked = !!offer && !next;
  const [opened, setOpened] = useState(false);
  const [canContinue, setCanContinue] = useState(false);
  const count = offer?.crates.length ?? 0;

  // A thud as each crate lands.
  useEffect(() => {
    if (reduced) {
      sfx('ui.crateDrop');
      return;
    }
    const timers = Array.from({ length: count }, (_, i) =>
      window.setTimeout(() => sfx('ui.crateDrop'), i * T.dropGapMs + T.dropMs * 0.7),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [count, reduced]);

  // Everyone has picked: a short wait, then the picked crates open together.
  useEffect(() => {
    if (!allPicked) return;
    const landed = reduced ? 0 : (count - 1) * T.dropGapMs + T.dropMs;
    const openAt = reduced ? 0 : Math.max(T.openDelayMs, landed);
    const a = window.setTimeout(() => {
      setOpened(true);
      sfx('ui.crateOpen');
    }, openAt);
    const b = window.setTimeout(
      () => setCanContinue(true),
      openAt + (reduced ? 0 : T.continueAfterMs),
    );
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [allPicked, count, reduced]);

  if (!offer) return null;
  const nameOf = (id: string) => state.hikers.find((h) => h.id === id)?.name ?? id;
  const colorOf = (id: string) => hikerColor(state.hikers.find((h) => h.id === id));
  const pickerOf = (index: number) => Object.entries(offer.picks).find(([, i]) => i === index)?.[0];
  const vars = {
    '--blur': `${T.blurPx}px`,
    '--dim': T.dim,
    '--drop': `${T.dropMs}ms`,
    '--lid': `${T.lidMs}ms`,
    '--rise': `${T.riseMs}ms`,
  } as CSSProperties;

  return (
    <div
      className={styles.screen}
      style={vars}
      role="dialog"
      aria-modal="true"
      aria-label="Reward crates"
      data-reduced={reduced || undefined}
    >
      <div className={styles.veil} />
      <h2 className={styles.title} data-extreme={offer.extreme || undefined}>
        <span data-tut="crates">
          {offer.extreme ? 'EXTREME CHALLENGE CLEARED!' : 'CHALLENGE CLEARED!'}
        </span>
      </h2>
      <div className={styles.chipRow}>
        {next && (
          <span
            key={next}
            className={styles.chip}
            data-tut="crates"
            style={{ '--hiker': colorOf(next) } as CSSProperties}
          >
            <HikerPortrait art="list" hikerId={next} view="face" className={styles.chipFace} />
            {nameOf(next)}: PICK A CRATE
          </span>
        )}
      </div>
      <div className={styles.row}>
        {offer.crates.map((crate, i) => {
          const by = pickerOf(i);
          const open = opened && !!by;
          return (
            <button
              key={i}
              type="button"
              className={styles.crate}
              data-tut="crates"
              style={
                {
                  '--delay': `${i * T.dropGapMs}ms`,
                  ...(by ? { '--hiker': colorOf(by) } : {}),
                } as CSSProperties
              }
              data-picked={by ? '' : undefined}
              data-open={open || undefined}
              data-shut={(opened && !by) || undefined}
              disabled={!next || !!by}
              aria-label={by ? `${LABEL[crate.label]} crate, ${nameOf(by)}’s` : LABEL[crate.label]}
              onClick={() => next && onAction({ type: 'pickCrate', hikerId: next, index: i })}
            >
              <span className={styles.glow} aria-hidden="true" />
              {open && <Reward crate={crate} />}
              <span className={styles.box}>
                <span className={styles.label}>{LABEL[crate.label]}</span>
              </span>
              <span className={styles.lid} aria-hidden="true" />
              {by && <HikerPortrait art="list" hikerId={by} view="face" className={styles.badge} />}
            </button>
          );
        })}
      </div>
      <div className={styles.foot}>
        {canContinue && (
          <button
            type="button"
            className={styles.continue}
            data-tut="crates"
            autoFocus
            onClick={() => onAction({ type: 'claimCrates' })}
          >
            CONTINUE
          </button>
        )}
      </div>
    </div>
  );
}

/** What rises out of an open crate: "+4 Energy", "3 × Wood", or the item's card. */
function Reward({ crate }: { crate: Crate }) {
  if (crate.label === 'item' && crate.itemId) {
    return (
      <span className={styles.reward} data-item="">
        <ItemCard
          itemId={crate.itemId}
          width={112}
          {...(crate.quality ? { quality: crate.quality } : {})}
        />
        <span className={styles.rewardText}>{ITEMS[crate.itemId]?.name ?? crate.itemId}</span>
      </span>
    );
  }
  if (crate.label === 'resources' && crate.resource) {
    const name = RESOURCES.find((r) => r.id === crate.resource)?.name ?? crate.resource;
    return (
      <span className={styles.reward}>
        <img className={styles.rewardIcon} src={ASSETS.resources[crate.resource]} alt="" />
        <span className={styles.rewardText}>
          {crate.amount} × {name}
        </span>
      </span>
    );
  }
  if (crate.label === 'resources' || crate.label === 'item') return null;
  const meta = STAT_META[crate.label];
  return (
    <span className={styles.reward}>
      <Icon name={meta.icon} size={30} color={BAR_COLOR[crate.label]} strokeWidth={2.5} />
      <span className={styles.rewardText}>
        +{crate.amount} {meta.label}
      </span>
    </span>
  );
}
