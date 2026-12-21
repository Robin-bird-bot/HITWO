/**
 * The Gallery's Art tab (49-tutorial-gallery-and-rewards.md, section 1.2):
 * a row of sections (76-daily-paths-geocache-and-gallery.md, section 5), then
 * the poster wall or a section's grid (`ArtSectionView`).
 *
 * The poster wall: chips along the top with SEEN n / total, then the posters,
 * 6 to a row. A seen poster shows in full and opens big; an unseen one is a
 * dark silhouette with ??? that only shakes. Each fades in as its picture
 * arrives (63-phone-patch.md, section 8).
 */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useDecodedSwap } from '../app/decodeFirst';
import { useNearIn } from '../app/useNearIn';
import type { TrailPass } from '../../store/passes';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import {
  ART_CHIPS,
  ART_POSTERS,
  artChipCount,
  artWall,
  tierWords,
  type ArtChip,
  type ArtPoster,
} from './art';
import { ArtBig, type ArtOpen } from './ArtBig';
import { ArtSectionView } from './ArtSections';
import { ART_SECTIONS, type ArtSection } from './artLists';
import styles from './Gallery.module.css';
import { ART_FADE, imgFadeRef } from '../loading/fade';
import art from './Art.module.css';

/** The grid's width inside the window, less its scrollbar. */
const GRID_PX = 1260;
const GAP_PX = 16;
/** Posters to a row (1.2). */
const COLUMNS = 6;
const TILE_PX = Math.floor((GRID_PX - (COLUMNS - 1) * GAP_PX) / COLUMNS);

const KIND_WORDS: Readonly<Record<ArtPoster['kind'], string>> = {
  challenge: 'CHALLENGE',
  opportunity: 'OPPORTUNITY',
};

export function ArtTab({
  pass,
  dev,
  open,
  onOpen,
}: {
  pass: TrailPass;
  dev: boolean;
  /** The entry open big, if any (the window holds Escape while it is). */
  open: ArtOpen | null;
  onOpen(o: ArtOpen | null): void;
}) {
  const [section, setSection] = useState<ArtSection>('posters');
  const [chip, setChip] = useState<ArtChip>('all');
  const [shake, setShake] = useState<{ key: string; n: number } | null>(null);
  const wall = artWall(chip, pass.record.seenCards, dev);
  const scrollRef = useRef<HTMLDivElement>(null);
  const poster =
    open?.section === 'posters' ? (ART_POSTERS.find((p) => p.key === open.key) ?? null) : null;
  // The big view shows the thumb until the full poster is decoded (71, section 2).
  const bigSrc = useDecodedSwap(poster?.file, poster?.thumb);

  // Esc or a click closes the big poster.
  const live = useRef(onOpen);
  useEffect(() => {
    live.current = onOpen;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      live.current(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const sections = (
    <div className={art.sections} role="group" aria-label="Sections" data-art-sections>
      {ART_SECTIONS.map((x) => (
        <button
          key={x.id}
          type="button"
          className={`${styles.pix} ${styles.chip} ${art.section}`}
          style={{ height: BALANCE.ui.artGallery.chipPx }}
          aria-pressed={section === x.id}
          data-section={x.id}
          onClick={() => setSection(x.id)}
        >
          <Icon name={x.icon} size={16} /> {x.label}
        </button>
      ))}
    </div>
  );

  if (section !== 'posters') {
    return (
      <>
        {sections}
        <ArtSectionView
          key={section}
          section={section}
          pass={pass}
          dev={dev}
          onOpen={(key) => onOpen({ section, key })}
        />
        {open && open.section !== 'posters' && (
          <ArtBig open={open} pass={pass} dev={dev} onClose={() => onOpen(null)} />
        )}
      </>
    );
  }

  return (
    <>
      {sections}
      <div className={styles.chips} role="group" aria-label="Kinds">
        {ART_CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${styles.pix} ${styles.chip}`}
            aria-pressed={chip === c.id}
            onClick={() => setChip(c.id)}
          >
            {c.label}
            <b>{artChipCount(c.id)}</b>
          </button>
        ))}
        <span className={`${styles.pix} ${art.count}`} data-art-count>
          SEEN {wall.seen} / {wall.total}
        </span>
      </div>
      {dev && <p className={`${styles.pix} ${styles.devNote}`}>DEV MODE: EVERY POSTER IS SEEN</p>}
      <div ref={scrollRef} className={styles.scroll}>
        <div
          className={styles.grid}
          style={{ '--cols': COLUMNS, '--tile': `${TILE_PX}px` } as CSSProperties}
        >
          {wall.posters.map((p) => (
            <ArtTile
              key={p.key}
              p={p}
              root={scrollRef}
              shake={shake?.key === p.key ? shake.n % 2 : undefined}
              onPress={() =>
                p.seen
                  ? onOpen({ section: 'posters', key: p.key })
                  : setShake((s) => ({ key: p.key, n: s?.key === p.key ? s.n + 1 : 0 }))
              }
            />
          ))}
        </div>
      </div>
      {poster && (
        <div
          className={art.big}
          role="dialog"
          aria-label={poster.name}
          data-art-big={poster.key}
          onClick={() => onOpen(null)}
        >
          <img src={bigSrc} alt={poster.name} draggable={false} />
          <div className={art.caption}>
            <span className={art.bigName}>{poster.name}</span>
            <span className={styles.pix}>
              {KIND_WORDS[poster.kind]} · {tierWords(poster.tiers)}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * One poster on the wall: its thumb, built only while it's near the view, and
 * only its frame further away (71-phone-select-and-audit.md, section 3).
 */
function ArtTile({
  p,
  root,
  shake,
  onPress,
}: {
  p: ArtPoster & { seen: boolean };
  root: RefObject<HTMLDivElement | null>;
  shake: number | undefined;
  onPress(): void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const near = useNearIn(ref, root);
  return (
    <button
      ref={ref}
      type="button"
      className={`${styles.tile} ${art.tile}`}
      data-poster={p.key}
      data-locked={p.seen ? undefined : true}
      data-shake={shake}
      data-sound={p.seen ? undefined : 'ui.error'}
      title={p.seen ? undefined : 'Find this card on the trail to see its poster.'}
      aria-label={p.seen ? p.name : 'Unseen poster'}
      onClick={onPress}
    >
      <span className={art.poster}>
        {near && (
          <img ref={imgFadeRef} className={ART_FADE} src={p.thumb} alt="" draggable={false} />
        )}
        {!p.seen && <span className={styles.lock}>???</span>}
      </span>
      <span className={styles.name}>{p.seen ? p.name : '???'}</span>
    </button>
  );
}
