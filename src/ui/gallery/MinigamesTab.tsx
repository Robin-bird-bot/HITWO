/**
 * The Gallery's Minigames tab (48-hikers-games-and-gallery.md, section 10.2):
 * the type chips, and a grid of stills with names, [5] across.
 *
 * - A still is drawn when it scrolls into view.
 * - A locked game (not met yet) is a dark silhouette with "???".
 * - Hovering a still (a mouse) for [0.4 s] plays its demo there, muted, its
 *   bot playing; one at a time. Not with reduced motion.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { BALANCE } from '../../config/balance';
import { defaultSettings } from '../../minigames/catalog';
import { TIERS, TIER_LABELS, type MinigameHiker, type Tier } from '../../minigames/types';
import type { TrailPass } from '../../store/passes';
import { useReducedMotion } from '../app/useReducedMotion';
import { DemoRunner } from '../minigames/DemoRunner';
import { PREVIEWS } from '../minigames/runners';
import { ScaledScreen } from '../minigames/ScaledScreen';
import { chips, gridGames, partyHikers, type Chip, type GridGame } from './gallery';
import { inertRef } from './inert';
import styles from './Gallery.module.css';

const G = BALANCE.ui.gallery;
/** The grid's width inside the window, less its scrollbar. */
const GRID_PX = 1260;
const GAP_PX = 16;
/** A still's width: `columns` across. */
const TILE_PX = Math.floor((GRID_PX - (G.columns - 1) * GAP_PX) / G.columns);
/** The still inside its 3 px frame. */
const INNER_PX = TILE_PX - 6;

/** The segmented TIER I–V: every game opened plays at this tier. */
export function TierMode({ tier, onTier }: { tier: Tier; onTier(t: Tier): void }) {
  return (
    <div className={styles.tierMode}>
      <span className={styles.pix}>TIER</span>
      <div className={styles.segments} role="radiogroup" aria-label="Tier">
        {TIERS.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={tier === t}
            onClick={() => onTier(t)}
          >
            {TIER_LABELS[t]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MinigamesTab({
  pass,
  dev,
  chip,
  tier,
  onChip,
  onPick,
}: {
  pass: TrailPass;
  dev: boolean;
  chip: Chip;
  tier: Tier;
  onChip(c: Chip): void;
  onPick(gameId: string): void;
}) {
  const reduced = useReducedMotion();
  const games = gridGames(chip, pass.record.metGames, dev);
  const hikers = useMemo(() => partyHikers(pass), [pass]);
  const scrollRef = useRef<HTMLDivElement>(null);
  // One demo at a time: the hovered still's, after [0.4 s].
  const [demo, setDemo] = useState<string | null>(null);
  const hoverTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  const hover = (id: string | null) => {
    window.clearTimeout(hoverTimer.current);
    if (id === null) {
      setDemo(null);
      return;
    }
    hoverTimer.current = window.setTimeout(() => setDemo(id), G.hoverSec * 1000);
  };

  return (
    <>
      <div className={styles.chips} role="group" aria-label="Types">
        {chips().map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${styles.pix} ${styles.chip}`}
            aria-pressed={chip === c.id}
            onClick={() => onChip(c.id)}
          >
            {c.label}
            <b>{c.count}</b>
          </button>
        ))}
      </div>
      {dev && <p className={`${styles.pix} ${styles.devNote}`}>DEV MODE: EVERY GAME IS UNLOCKED</p>}
      <div ref={scrollRef} className={styles.scroll}>
        <div
          className={styles.grid}
          style={{ '--cols': G.columns, '--tile': `${TILE_PX}px` } as CSSProperties}
        >
          {games.map((g) => (
            <GameTile
              key={g.info.id}
              game={g}
              tier={tier}
              hikers={hikers}
              root={scrollRef}
              demo={demo === g.info.id && !reduced}
              onHover={(on) => {
                if (reduced || !g.unlocked) return;
                hover(on ? g.info.id : null);
              }}
              onPick={() => g.unlocked && onPick(g.info.id)}
            />
          ))}
        </div>
      </div>
    </>
  );
}

/** One game in the grid: its still (or its demo) and its name; locked, a silhouette and ???. */
function GameTile({
  game,
  tier,
  hikers,
  root,
  demo,
  onHover,
  onPick,
}: {
  game: GridGame;
  tier: Tier;
  hikers: readonly MinigameHiker[];
  root: RefObject<HTMLDivElement | null>;
  demo: boolean;
  onHover(on: boolean): void;
  onPick(): void;
}) {
  const { info, unlocked } = game;
  const ref = useRef<HTMLButtonElement>(null);
  // Drawn when it scrolls into view (and kept after).
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (seen || !el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { root: root.current, rootMargin: '120px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, root]);
  const settings = useMemo(() => ({ ...defaultSettings(info), tier }), [info, tier]);
  const Still = PREVIEWS[info.id];

  return (
    <button
      ref={ref}
      type="button"
      className={styles.tile}
      data-locked={!unlocked || undefined}
      disabled={!unlocked}
      aria-label={unlocked ? info.name : 'A game not met yet'}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={() => onHover(false)}
      onClick={onPick}
    >
      <span className={styles.still} ref={inertRef} aria-hidden="true">
        {seen && (
          <ScaledScreen width={INNER_PX}>
            {demo ? (
              <DemoRunner gameId={info.id} settings={settings} hikers={hikers} />
            ) : (
              Still && <Still settings={settings} hikers={hikers} />
            )}
          </ScaledScreen>
        )}
        {!unlocked && (
          <span className={styles.lock} aria-hidden="true">
            ?
          </span>
        )}
      </span>
      <span className={styles.name}>{unlocked ? info.name : '???'}</span>
    </button>
  );
}
