/**
 * The Minigame Gallery's grid (48-hikers-games-and-gallery.md, section 10.2;
 * 50-gallery-mode-fixes-and-new-looks.md, section 1.2): the type chips, and a
 * tile for every card and every version that plays differently, [5] across.
 *
 * - The single tiles come first, then the big families (DODGE, CROSSING,
 *   TRAILS, TRAIL BLOCKED) under small headers.
 * - A tile is its game's still, played with the tile's settings and the
 *   picked hikers, its name, and its poster pinned in the corner.
 * - A still is drawn when it scrolls into view.
 * - A locked tile (not seen yet) is a dark silhouette with "???", no poster.
 * - Hovering a still (a mouse) for [0.4 s] plays its demo there, muted, its
 *   bot playing; one at a time. Not with reduced motion.
 * - Coming back to it puts back its scroll and focuses the tile last opened
 *   (52-gallery-dodge-biome-games-and-muffin.md, section 1.2).
 * - Dodge's one tile shows the creature picked last (Bees at first); the
 *   Woods Monster has no poster yet, so his tile shows his portrait (52,
 *   section 1.3).
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { BALANCE } from '../../config/balance';
import { defaultSettings } from '../../minigames/catalog';
import {
  creatureTile,
  DODGE_CREATURES,
  DODGE_KEY,
  firstCreature,
  tileSettings,
  WOODS_MONSTER_KEY,
  type GalleryTile,
  type TileRecord,
} from '../../minigames/galleryTiles';
import { TIERS, TIER_LABELS, type MinigameHiker, type Tier } from '../../minigames/types';
import { isPhone } from '../app/device';
import { useNearIn } from '../app/useNearIn';
import { useReducedMotion } from '../app/useReducedMotion';
import { DemoRunner } from '../minigames/DemoRunner';
import { PREVIEWS } from '../minigames/runners';
import { ScaledScreen } from '../minigames/ScaledScreen';
import { FADE_IN, fadeStyle } from '../loading/fade';
import { Poster } from '../reveal/Poster';
import { CreatureHead } from './CreatureHead';
import {
  chips,
  GRID_TILES,
  gridSections,
  tilePoster,
  TOGETHER_TO_TRY,
  type Chip,
  type GridTile,
} from './gallery';
import { inertRef } from './inert';
import styles from './Gallery.module.css';

const G = BALANCE.ui.gallery;
const GAP_PX = 16;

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

export function MinigameGrid({
  record,
  dev,
  chip,
  tier,
  hikers,
  gridPx,
  creature = null,
  scrollTop = 0,
  focusKey = null,
  onScroll,
  onChip,
  onPick,
  together = false,
  aside,
}: {
  record: TileRecord;
  dev: boolean;
  chip: Chip;
  tier: Tier;
  /** The picked hikers: the stills and demos play with them. */
  hikers: readonly MinigameHiker[];
  /** The grid's width inside the window, less its scrollbar. */
  gridPx: number;
  /** Dodge's creature picked last: its tile plays and shows it. */
  creature?: string | null;
  /** Where the grid was scrolled, and the tile last opened (section 1.2). */
  scrollTop?: number;
  focusKey?: string | null;
  onScroll?(top: number): void;
  onChip(c: Chip): void;
  onPick(tile: GalleryTile): void;
  /** PLAY TOGETHER is on, with a link up: the co-op games open (88, section 8). */
  together?: boolean;
  /** At the chips' right end: the tier mode. */
  aside?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const sections = gridSections(chip, record, dev, GRID_TILES, together);
  const tilePx = Math.floor((gridPx - (G.columns - 1) * GAP_PX) / G.columns);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Back where it was, before it paints; then the tile last opened takes the
  // focus (after the window's own focus on opening).
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = scrollTop;
    if (!focusKey || !el) return;
    const raf = window.requestAnimationFrame(() =>
      el
        .querySelector<HTMLButtonElement>(`[data-tile="${CSS.escape(focusKey)}"]`)
        ?.focus({ preventScroll: true }),
    );
    return () => window.cancelAnimationFrame(raf);
    // Only as it opens: from then on the player scrolls it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Dodge's tile plays the creature picked last.
  const dodgeFace = useMemo(() => {
    const c = DODGE_CREATURES.find((x) => x.id === creature) ?? firstCreature(record, dev);
    return creatureTile(c);
  }, [creature, record, dev]);
  // One demo at a time: the hovered still's, after [0.4 s].
  const [demo, setDemo] = useState<string | null>(null);
  const hoverTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  const hover = (key: string | null) => {
    window.clearTimeout(hoverTimer.current);
    if (key === null) {
      setDemo(null);
      return;
    }
    hoverTimer.current = window.setTimeout(() => setDemo(key), G.hoverSec * 1000);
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
            onClick={() => {
              // A new chip starts at the top.
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
              onChip(c.id);
            }}
          >
            {c.label}
            <b>{c.count}</b>
          </button>
        ))}
        {aside}
      </div>
      {dev && <p className={`${styles.pix} ${styles.devNote}`}>DEV MODE: EVERY GAME IS UNLOCKED</p>}
      <div
        ref={scrollRef}
        className={styles.scroll}
        data-gallery-grid
        onScroll={(e) => onScroll?.(e.currentTarget.scrollTop)}
      >
        {sections.map((section) => (
          <section key={section.label ?? 'games'} className={styles.section}>
            {section.label && (
              <h3 className={`${styles.pix} ${styles.sectionHead}`} data-section={section.label}>
                {section.label}
              </h3>
            )}
            <div
              className={styles.grid}
              style={{ '--cols': G.columns, '--tile': `${tilePx}px` } as CSSProperties}
            >
              {section.tiles.map((g) => (
                <Tile
                  key={g.tile.key}
                  grid={g}
                  face={g.tile.key === DODGE_KEY ? dodgeFace : g.tile}
                  tier={tier}
                  hikers={hikers}
                  innerPx={tilePx - 6}
                  root={scrollRef}
                  demo={demo === g.tile.key && !reduced}
                  onHover={(on) => {
                    if (reduced || !g.unlocked) return;
                    hover(on ? g.tile.key : null);
                  }}
                  onPick={() => g.unlocked && !g.needsFriends && onPick(g.tile)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

/** One tile: its still (or its demo), its poster and its name; locked, a silhouette and ???. */
function Tile({
  grid,
  face,
  tier,
  hikers,
  innerPx,
  root,
  demo,
  onHover,
  onPick,
}: {
  grid: GridTile;
  /** What it shows and plays: the tile, or Dodge's creature picked last. */
  face: GalleryTile;
  tier: Tier;
  hikers: readonly MinigameHiker[];
  /** The still inside its 3 px frame. */
  innerPx: number;
  root: RefObject<HTMLDivElement | null>;
  demo: boolean;
  onHover(on: boolean): void;
  onPick(): void;
}) {
  const { tile, unlocked, needsFriends } = grid;
  const ref = useRef<HTMLButtonElement>(null);
  // Drawn while it's near the view, and dropped again further away
  // (71-phone-select-and-audit.md, section 3).
  const seen = useNearIn(ref, root);
  const settings = useMemo(
    () => tileSettings(face, tier, defaultSettings(face.info)),
    [face, tier],
  );
  const Still = PREVIEWS[tile.game];

  return (
    <button
      ref={ref}
      type="button"
      className={styles.tile}
      data-locked={!unlocked || undefined}
      data-tile={tile.key}
      data-needs-friends={needsFriends}
      disabled={!unlocked || !!needsFriends}
      aria-label={
        needsFriends
          ? `${tile.name}: ${TOGETHER_TO_TRY.toLowerCase()}`
          : unlocked
            ? tile.name
            : 'A game not met yet'
      }
      // No hover demos in Phone mode: the game's page has its demo (60, section 10).
      onPointerEnter={(e) => e.pointerType === 'mouse' && !isPhone() && onHover(true)}
      onPointerLeave={() => onHover(false)}
      onClick={onPick}
    >
      <span className={styles.still} ref={inertRef} aria-hidden="true">
        {/* Drawn as it scrolls into view: it fades in, not pops (63-phone-patch.md, section 8). */}
        {seen && (
          <ScaledScreen width={innerPx} className={FADE_IN} style={fadeStyle()}>
            {demo ? (
              <DemoRunner gameId={tile.game} settings={settings} hikers={hikers} />
            ) : (
              Still && <Still settings={settings} hikers={hikers} />
            )}
          </ScaledScreen>
        )}
        {unlocked && seen && face.cardId && (
          <span className={styles.tilePoster}>
            <Poster
              src={tilePoster(face, tier, 'thumb')}
              id={face.cardId}
              name={face.name}
              kind={face.kind === 'opportunity' ? 'opportunity' : 'challenge'}
              tier={tier}
            />
          </span>
        )}
        {unlocked && face.key === WOODS_MONSTER_KEY && (
          <span className={`${styles.tilePoster} ${styles.headPoster}`} data-head-poster>
            <CreatureHead head="monster" />
          </span>
        )}
        {needsFriends && (
          <span className={`${styles.pix} ${styles.friendsOnly}`}>{TOGETHER_TO_TRY}</span>
        )}
        {!unlocked && (
          <span className={styles.lock} aria-hidden="true">
            ?
          </span>
        )}
      </span>
      <span className={styles.name}>{unlocked ? tile.name : '???'}</span>
    </button>
  );
}
