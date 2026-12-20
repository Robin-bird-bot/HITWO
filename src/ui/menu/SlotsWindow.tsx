/**
 * Pick a Trail Slot (46-menu-and-trail-passes.md, sections 5.2 and 5.3):
 * the pass's 3 slots as full trail art.
 * - **Continue:** only an unfinished hike can be picked; the last played
 *   starts selected; Continue Hike ▶ (or a double-click) opens it.
 * - **New hike:** any slot. Start Here ▶ on an empty or finished one;
 *   Replace ▶ on an unfinished one asks first. The old save goes only when
 *   the new hike starts.
 * - **Delete** (47-opportunities-and-new-challenges.md, section 15.3): a
 *   filled slot's DELETE, in both modes, asks first; the pass's record stays.
 *
 * Each slot's map loads and decodes as the window opens; one that wasn't in
 * yet fades in when it is, rather than popping (63-phone-patch.md, section 8).
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { asset } from '../../config/assets';
import { DIFFICULTY, readDifficulty } from '../../config/difficulty';
import { hikerColor } from '../../content/characters';
import { biome } from '../../content/biomes';
import type { SlotIndex, TrailPass } from '../../store/passes';
import { CUSTOM_GREY } from '../../content/customRules';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { Icon } from '../icons/Icon';
import { LevelMark } from '../levels/LevelMark';
import { portraitSrc } from '../who/passWords';
import { possessive } from '../who/passActions';
import { FADE_IN, fadeStyle } from '../loading/fade';
import { loadPicture, MENU_STILLS, pictureReady } from './menuMaps';
import {
  canPick,
  LOAD_NOTICES,
  mainAction,
  MODES,
  slotArtBiome,
  slotCard,
  slotFootLine,
  startSlot,
  type SlotMode,
  type SlotView,
  customTag,
  levelTag,
  slotHardness,
} from './menuFlow';
import type { MapMeta } from './menuPlan';
import styles from './menuWindows.module.css';
import { usePasses } from '../app/gameStore';

/** Pass and play's kicker (the menu's Multiplayer purple). */
const COOP_PURPLE = '#7A5AA6';

const WIN = { left: 120, top: 70, width: 1360, height: 860 };
/** A slot's box (stage px): the window's inside, in three with the gaps. */
const SLOT_W = (WIN.width - 68 - 6 - 2 * 28) / 3;
const SLOT_H = 610;
const ART_W = 1050;
const STANDARD = MODES[0].color;

/** The still's mean tile under the middle of the slot's art. */
function artPosition(meta: MapMeta | undefined): string {
  if (!meta?.tiles.length) return '50% 50%';
  const k = ART_W / meta.width;
  const mx = meta.tiles.reduce((a, t) => a + t[0], 0) / meta.tiles.length;
  const my = meta.tiles.reduce((a, t) => a + t[1], 0) / meta.tiles.length;
  return `${(SLOT_W / 2 - mx * k).toFixed(0)}px ${(SLOT_H * 0.42 - my * k).toFixed(0)}px`;
}

export function SlotsWindow({
  pass,
  views,
  mode,
  newMode = 'standard',
  metas,
  now,
  onBack,
  onClose,
  onContinue,
  onStart,
  onDelete,
}: {
  pass: TrailPass;
  views: readonly SlotView[];
  mode: SlotMode;
  /** A new hike's mode, for the kicker: Standard, or Custom (56, section 1). */
  newMode?: 'standard' | 'custom' | 'coop';
  /** The map stills' tile centers, to place each slot's art. */
  metas: ReadonlyMap<string, MapMeta>;
  now: Date;
  onBack(): void;
  onClose(): void;
  onContinue(slot: SlotIndex): void;
  /** A new hike in this slot (after Replace's question, if it asked). */
  onStart(slot: SlotIndex): void;
  /** Deletes this slot's hike (after its question). */
  onDelete(slot: SlotIndex): void;
}) {
  const [sel, setSel] = useState<SlotIndex | null>(() => startSlot(pass, views, mode));
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState<SlotView | null>(null);
  const view = sel === null ? undefined : views[sel];
  const action = mainAction(view, mode);
  const name = possessive(pass.name).toUpperCase();

  const go = (v: SlotView | undefined = view) => {
    const what = mainAction(v, mode);
    if (!v || !what) return;
    if (what === 'continue') onContinue(v.slot);
    else if (what === 'start') onStart(v.slot);
    else setAsking(true);
  };

  return (
    <>
      <ParchWindow
        kicker={
          mode === 'continue'
            ? `CONTINUE · ${name} HIKES`
            : `NEW HIKE · ${newMode === 'custom' ? 'CUSTOM' : newMode === 'coop' ? 'PASS AND PLAY' : 'STANDARD'} · ${name} SLOTS`
        }
        kickerColor={
          mode === 'continue'
            ? '#C1502E'
            : newMode === 'custom'
              ? CUSTOM_GREY
              : newMode === 'coop'
                ? COOP_PURPLE
                : STANDARD
        }
        title="Pick a Trail Slot"
        box={WIN}
        onClose={onClose}
        holdEscape={asking || !!deleting}
      >
        <div
          className={styles.slots}
          data-tut="slots"
          role="radiogroup"
          aria-label="Trail slots"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const dir = e.key === 'ArrowRight' ? 1 : -1;
            const order = views.filter((v) => canPick(v, mode)).map((v) => v.slot);
            const at = sel === null ? -1 : order.indexOf(sel);
            const next = order[(at + dir + order.length) % order.length];
            if (next !== undefined) setSel(next);
          }}
        >
          {views.map((v) => (
            <div key={v.slot} className={styles.slotBox} data-on={sel === v.slot || undefined}>
              <SlotTile
                view={v}
                pass={pass}
                mode={mode}
                selected={sel === v.slot}
                meta={metas.get(slotArtBiome(v, MENU_STILLS))}
                onPick={() => canPick(v, mode) && setSel(v.slot)}
                onGo={() => mode === 'continue' && canPick(v, mode) && go(v)}
              />
              {v.kind !== 'empty' && (
                <button
                  type="button"
                  className={`${styles.pix} ${styles.delete}`}
                  aria-label={`Delete Slot ${v.slot + 1}`}
                  onClick={() => setDeleting(v)}
                >
                  <Icon name="trash" size={14} strokeWidth={2.5} color="currentColor" />
                  DELETE
                </button>
              )}
            </div>
          ))}
        </div>
        <div className={styles.foot}>
          <button type="button" className={parch.btn} onClick={onBack}>
            <Tri dir="left" /> Back
          </button>
          <span className={`${styles.pix} ${styles.footLine}`}>
            {slotFootLine(view, pass, now)}
          </span>
          <button
            type="button"
            className={`${parch.btn} ${parch.go}`}
            style={{ '--c': action === 'start' ? STANDARD : '#C1502E' } as CSSProperties}
            disabled={!action}
            // A new hike's start sound plays on How Hard?'s START (54, section 5.1).
            data-sound={action === 'continue' ? 'title.start' : undefined}
            onClick={() => go()}
          >
            {action === 'start' ? 'Start Here' : action === 'replace' ? 'Replace' : 'Continue Hike'}{' '}
            <Tri dir="right" />
          </button>
        </div>
      </ParchWindow>
      {asking && view?.state && (
        <ParchConfirm
          title="Replace this hike?"
          message={`Your hike in Slot ${view.slot + 1} (${biome(view.state.section.biome).name}, Day ${view.state.day}) will be gone when the new one starts. This can’t be undone.`}
          confirmLabel="Replace it"
          cancelLabel="Keep my hike"
          onConfirm={() => {
            setAsking(false);
            onStart(view.slot);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
      {deleting && (
        <ParchConfirm
          title={`Delete Slot ${deleting.slot + 1}?`}
          message={`${
            deleting.state ? `${slotCard(deleting).title}, Day ${deleting.state.day}. ` : ''
          }It’s gone for good.`}
          confirmLabel="DELETE"
          cancelLabel="KEEP IT"
          confirmColor="#A8322A"
          onConfirm={() => {
            const slot = deleting.slot;
            setDeleting(null);
            if (sel === slot) setSel(null);
            onDelete(slot);
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function SlotTile({
  view,
  pass,
  mode,
  selected,
  meta,
  onPick,
  onGo,
}: {
  view: SlotView;
  pass: TrailPass;
  mode: SlotMode;
  selected: boolean;
  meta: MapMeta | undefined;
  onPick(): void;
  onGo(): void;
}) {
  const pickable = canPick(view, mode);
  const art = slotArtBiome(view, MENU_STILLS);
  const card = slotCard(view);
  const s = view.state;
  const level = readDifficulty(view.info?.difficulty ?? s?.difficulty);
  const hardness = slotHardness(view);
  // Pass and play (72, section 1.5): player 2's pass, and whether it's still on this device.
  const { list } = usePasses();
  const partner = view.info?.coop ?? (s?.coop ? s.coop.players[1] : undefined);
  const partnerGone = !!partner && !list.passes.some((p) => p.id === partner.passId);
  // The map, once decoded; one that comes later fades in (63, section 8).
  const [artIn, setArtIn] = useState(() => pictureReady(art));
  const [late] = useState(() => !pictureReady(art));
  useEffect(() => {
    if (artIn) return;
    let live = true;
    void loadPicture(art).then(() => live && setArtIn(true));
    return () => {
      live = false;
    };
  }, [art, artIn]);
  const artStyle = {
    backgroundImage: `url('${asset(`menu/maps/${art}.webp`)}')`,
    backgroundPosition: artPosition(meta),
    ...(late ? fadeStyle() : {}),
  };
  const label = `Slot ${view.slot + 1}: ${view.kind === 'empty' ? 'empty' : card.title}`;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={!pickable || undefined}
      aria-label={label}
      className={styles.slot}
      data-kind={view.kind}
      data-on={selected || undefined}
      style={{ '--c': STANDARD } as CSSProperties}
      onClick={onPick}
      onDoubleClick={onGo}
    >
      {artIn && (
        <span className={late ? `${styles.art} ${FADE_IN}` : styles.art} style={artStyle} />
      )}
      {view.kind === 'empty' ? (
        <>
          <span className={`${styles.pix} ${styles.no}`}>SLOT {view.slot + 1}</span>
          <span className={styles.empty}>
            <span className={styles.plus}>+</span>
            <b>Start Here</b>
            <span className={`${styles.pix} ${styles.meta}`}>AN EMPTY SLOT</span>
          </span>
        </>
      ) : (
        <>
          <span className={styles.band} />
          <span className={`${styles.pix} ${styles.no}`}>SLOT {view.slot + 1}</span>
          {pass.lastSlot === view.slot && (
            <span className={`${styles.pix} ${styles.ribbon}`}>LAST PLAYED</span>
          )}
          {mode === 'new' && selected && view.kind === 'hike' && (
            <span className={`${styles.pix} ${styles.ribbon}`} data-replace="">
              REPLACE?
            </span>
          )}
          <span className={styles.card}>
            {s && (
              <span className={styles.party}>
                {s.hikers
                  .filter((h) => h.status !== 'abandoned')
                  .map((h) => (
                    <span
                      key={h.id}
                      className={styles.tok}
                      style={{ '--c': hikerColor(h) } as CSSProperties}
                    >
                      <img src={portraitSrc(h.id)} alt="" draggable={false} />
                    </span>
                  ))}
              </span>
            )}
            <b>{view.kind === 'broken' ? 'Can’t Be Read' : card.title}</b>
            {partner && (
              <span className={`${styles.pix} ${styles.meta}`} data-coop-with="">
                CO-OP WITH {partner.name.toUpperCase()}
              </span>
            )}
            <span className={`${styles.pix} ${styles.meta}`}>{card.line}</span>
            {partnerGone && mode === 'continue' && view.kind === 'hike' && (
              <span className={styles.broken} data-partner-gone="">
                {partner.name}’s pass isn’t on this device, so only your pass gets this hike.
              </span>
            )}
            {view.kind === 'broken' ? (
              <span className={styles.broken}>
                {view.problem ? LOAD_NOTICES[view.problem] : ''}
              </span>
            ) : (
              <span className={styles.chips}>
                {hardness !== null ? (
                  // A Custom hike: its gear, grey, and its hardness (56, section 8).
                  <span
                    className={`${styles.pix} ${styles.chip}`}
                    data-level="custom"
                    style={{ '--c': CUSTOM_GREY } as CSSProperties}
                  >
                    <LevelMark level="custom" size={11} /> {customTag(hardness)}
                  </span>
                ) : (
                  <>
                    <span className={`${styles.pix} ${styles.chip}`}>STANDARD</span>
                    <span
                      className={`${styles.pix} ${styles.chip}`}
                      data-level={level}
                      style={{ '--c': DIFFICULTY[level].color } as CSSProperties}
                    >
                      {levelTag(level, view.info?.length ?? s?.length, !!s?.endless)}
                    </span>
                  </>
                )}
              </span>
            )}
            {card.progress && (
              <span className={`${styles.pix} ${styles.prog}`}>
                {Array.from({ length: card.progress.of }, (_, i) => (
                  <i
                    key={i}
                    data-done={i < card.progress!.done || undefined}
                    data-here={i === card.progress!.done || undefined}
                  />
                ))}
                {card.progress.word ?? 'BIOME'} {card.progress.done + 1} OF {card.progress.of}
              </span>
            )}
          </span>
        </>
      )}
    </button>
  );
}
