/**
 * Pick a Trail Slot (46-menu-and-trail-passes.md, sections 5.2 and 5.3):
 * the pass's 3 slots as full trail art.
 * - **Continue:** only an unfinished hike can be picked; the last played
 *   starts selected; Continue Hike ▶ (or Enter, or a double-click) opens it.
 *   The daily slot's unfinished try is a fourth card, TODAY'S DAILY
 *   (82-woods-monster-citro-tub-and-fixes.md, section 5).
 * - **New hike:** any slot. Start Here ▶ on an empty or finished one;
 *   Replace ▶ on an unfinished one asks first. The old save goes only when
 *   the new hike starts.
 * - **Cash out** (95-injuries-and-cash-out.md, section 3): an unfinished hike's
 *   gold button says what it pays now, and asks first.
 * - **Delete** (47-opportunities-and-new-challenges.md, section 15.3): a
 *   filled slot's DELETE, in both modes, asks first; the pass's record stays.
 *
 * Each slot's map loads and decodes as the window opens; one that wasn't in
 * yet fades in when it is, rather than popping (63-phone-patch.md, section 8).
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { asset } from '../../config/assets';
import { DIFFICULTY, readDifficulty } from '../../config/difficulty';
import { hikerColor } from '../../content/characters';
import { biome } from '../../content/biomes';
import { DAILY_LEVEL_WORDS } from '../../content/dailies';
import type { GameState } from '../../engine';
import { cashOutCaps } from '../../store/cashOut';
import type { CapsAmount } from '../../store/goldenCaps';
import type { SlotIndex, SlotPlace, TrailPass } from '../../store/passes';
import {
  CASH_OUT,
  KEEP_HIKING,
  cashOutButton,
  cashOutLine,
  cashOutTitle,
} from '../cashOut/cashOutWords';
import { Cap } from '../parchment/Cap';
import { CUSTOM_GREY } from '../../content/customRules';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { DAILY_PURPLE, LEVEL_CHIP, type DailyTry } from '../daily/dailyWords';
import { Tri } from '../icons/Tri';
import { Icon } from '../icons/Icon';
import { LevelMark } from '../levels/LevelMark';
import { portraitSrc } from '../who/passWords';
import { andNames } from '../../engine/coop';
import { possessive } from '../who/passActions';
import { FADE_IN, fadeStyle } from '../loading/fade';
import { loadPicture, MAP_STILLS, pictureReady } from './menuMaps';
import {
  canPick,
  continuePlace,
  dailyCard,
  dailyFootLine,
  dailyTag,
  LOAD_NOTICES,
  mainAction,
  onlineNames,
  MODES,
  slotArtBiome,
  slotCard,
  slotFootLine,
  startSlot,
  type SlotCard,
  type SlotMode,
  type OnlineReopen,
  type SlotView,
  customTag,
  levelTag,
  slotHardness,
} from './menuFlow';
import type { MapMeta } from './menuPlan';
import { REOPEN } from '../online/onlineWords';
import styles from './menuWindows.module.css';
import { usePasses } from '../app/gameStore';

/** Pass and play's kicker (the menu's Multiplayer purple). */
const COOP_PURPLE = '#7A5AA6';

const WIN = { left: 120, top: 70, width: 1360, height: 860 };
/** With the Daily's card beside the 3 slots, the window is wider (Claude's call). */
const WIN_FOUR = { ...WIN, left: 40, width: 1520 };
/** A slot's box (stage px): the window's inside, in three with the gaps (or four). */
const SLOT_W = (WIN.width - 68 - 6 - 2 * 28) / 3;
const SLOT_W_FOUR = (WIN_FOUR.width - 68 - 6 - 3 * 20) / 4;
const SLOT_H = 610;
const ART_W = 1050;
const STANDARD = MODES[0].color;

/** The still's mean tile under the middle of the slot's art. */
function artPosition(meta: MapMeta | undefined, slotW: number): string {
  if (!meta?.tiles.length) return '50% 50%';
  const k = ART_W / meta.width;
  const mx = meta.tiles.reduce((a, t) => a + t[0], 0) / meta.tiles.length;
  const my = meta.tiles.reduce((a, t) => a + t[1], 0) / meta.tiles.length;
  return `${(slotW / 2 - mx * k).toFixed(0)}px ${(SLOT_H * 0.42 - my * k).toFixed(0)}px`;
}

export function SlotsWindow({
  pass,
  views,
  mode,
  newMode = 'standard',
  daily = null,
  metas,
  now,
  onBack,
  onClose,
  onContinue,
  onStart,
  onDelete,
  onCashOut,
}: {
  pass: TrailPass;
  views: readonly SlotView[];
  mode: SlotMode;
  /** A new hike's mode, for the kicker: Standard, or Custom (56, section 1). */
  newMode?: 'standard' | 'custom' | 'coop' | 'online';
  /** Continue: the daily slot's unfinished try, a card of its own (82, section 5). */
  daily?: DailyTry | null;
  /** The map stills' tile centers, to place each slot's art. */
  metas: ReadonlyMap<string, MapMeta>;
  now: Date;
  onBack(): void;
  onClose(): void;
  /** `online`: an online hike's, alone or with its room open for the others. */
  onContinue(slot: SlotPlace, online?: OnlineReopen): void;
  /** A new hike in this slot (after Replace's question, if it asked). */
  onStart(slot: SlotIndex): void;
  /** Deletes this slot's hike (after its question). */
  onDelete(slot: SlotIndex): void;
  /** Ends this slot's hike where it is, for its caps (after its question). */
  onCashOut?(slot: SlotIndex): void;
}) {
  const open = mode === 'continue' ? daily : null;
  const [sel, setSel] = useState<SlotPlace | null>(() =>
    mode === 'continue' ? continuePlace(pass, views, daily) : startSlot(pass, views, mode),
  );
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState<SlotView | null>(null);
  const [cashing, setCashing] = useState<{ slot: SlotIndex; caps: CapsAmount } | null>(null);
  // What each unfinished hike would pay now.
  const pays = views.map((v) => (v.kind === 'hike' && v.state ? cashOutCaps(pass, v.state) : null));
  /** An online hike picked: wait for the others, or play on alone? */
  const [reopen, setReopen] = useState<SlotView | null>(null);
  const dailyOn = sel === 'daily' && !!open;
  const view = sel === null || sel === 'daily' ? undefined : views[sel];
  const action = dailyOn ? 'continue' : mainAction(view, mode);
  const name = possessive(pass.name).toUpperCase();

  // Continue: the picked hike has the keyboard, so Enter opens it.
  const list = useRef<HTMLDivElement>(null);
  const focusOn = (place: SlotPlace | null) =>
    list.current
      ?.querySelector<HTMLElement>(`[role="radio"][data-place="${place}"]`)
      ?.focus({ preventScroll: true });
  const [first] = useState(sel);
  useEffect(() => {
    if (mode === 'continue') focusOn(first);
  }, [mode, first]);

  const go = (v: SlotView | undefined = view) => {
    if (dailyOn && !v) return onContinue('daily');
    const what = mainAction(v, mode);
    if (!v || !what) return;
    // An online hike (87, section 7).
    if (what === 'continue' && onlineNames(v)) setReopen(v);
    else if (what === 'continue') onContinue(v.slot);
    else if (what === 'start') onStart(v.slot);
    else setAsking(true);
  };

  const onKeys = (e: ReactKeyboardEvent) => {
    const onCard = (e.target as HTMLElement).getAttribute('role') === 'radio';
    if (e.key === 'Enter' && mode === 'continue' && onCard) {
      e.preventDefault();
      if (action && !e.repeat) go();
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const order: SlotPlace[] = views.filter((v) => canPick(v, mode)).map((v) => v.slot);
    if (open) order.push('daily');
    const at = sel === null ? -1 : order.indexOf(sel);
    const next = order[(at + dir + order.length) % order.length];
    if (next === undefined) return;
    setSel(next);
    focusOn(next);
  };

  return (
    <>
      <ParchWindow
        kicker={
          mode === 'continue'
            ? `CONTINUE · ${name} HIKES`
            : `NEW HIKE · ${newMode === 'custom' ? 'CUSTOM' : newMode === 'coop' ? 'PASS AND PLAY' : newMode === 'online' ? 'ONLINE' : 'STANDARD'} · ${name} SLOTS`
        }
        kickerColor={
          mode === 'continue'
            ? '#C1502E'
            : newMode === 'custom'
              ? CUSTOM_GREY
              : newMode === 'coop' || newMode === 'online'
                ? COOP_PURPLE
                : STANDARD
        }
        title="Pick a Trail Slot"
        box={open ? WIN_FOUR : WIN}
        onClose={onClose}
        holdEscape={asking || !!deleting || !!cashing || !!reopen}
      >
        <div
          ref={list}
          className={styles.slots}
          data-four={open ? '' : undefined}
          role="radiogroup"
          aria-label="Trail slots"
          onKeyDown={onKeys}
        >
          {views.map((v) => (
            <div key={v.slot} className={styles.slotBox} data-on={sel === v.slot || undefined}>
              <SlotTile
                view={v}
                pass={pass}
                mode={mode}
                selected={sel === v.slot}
                slotW={open ? SLOT_W_FOUR : SLOT_W}
                meta={metas.get(slotArtBiome(v, MAP_STILLS))}
                onPick={() => canPick(v, mode) && setSel(v.slot)}
                onGo={() => mode === 'continue' && canPick(v, mode) && go(v)}
              />
              {v.kind !== 'empty' && (
                <span className={styles.slotButtons}>
                  <button
                    type="button"
                    className={`${styles.pix} ${styles.delete}`}
                    aria-label={`Delete Slot ${v.slot + 1}`}
                    onClick={() => setDeleting(v)}
                  >
                    <Icon name="trash" size={14} strokeWidth={2.5} color="currentColor" />
                    DELETE
                  </button>
                  {pays[v.slot] && (
                    <button
                      type="button"
                      className={`${styles.pix} ${styles.delete} ${styles.cashOut}`}
                      aria-label={`Cash out Slot ${v.slot + 1} for ${pays[v.slot]!.gold} golden caps`}
                      onClick={() => setCashing({ slot: v.slot, caps: pays[v.slot]! })}
                    >
                      <Cap kind="gold" size={16} />
                      {cashOutButton(pays[v.slot]!)}
                    </button>
                  )}
                </span>
              )}
            </div>
          ))}
          {open && (
            <div className={styles.slotBox} data-on={dailyOn || undefined}>
              <DailyTile
                daily={open}
                last={pass.lastSlot === 'daily'}
                selected={dailyOn}
                metas={metas}
                onPick={() => setSel('daily')}
                onGo={() => onContinue('daily')}
              />
            </div>
          )}
        </div>
        <div className={styles.foot}>
          <button type="button" className={parch.btn} onClick={onBack}>
            <Tri dir="left" /> Back
          </button>
          <span className={`${styles.pix} ${styles.footLine}`}>
            {dailyOn && open ? dailyFootLine(open, pass, now) : slotFootLine(view, pass, now)}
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
      {reopen && (
        <ParchConfirm
          title={REOPEN.title}
          message={REOPEN.message((onlineNames(reopen) ?? []).slice(1))}
          confirmLabel={REOPEN.wait}
          more={{ label: REOPEN.alone, onPick: () => onContinue(reopen.slot, 'alone') }}
          cancelLabel={REOPEN.back}
          onConfirm={() => onContinue(reopen.slot, 'wait')}
          onCancel={() => setReopen(null)}
        />
      )}
      {cashing && (
        <ParchConfirm
          title={cashOutTitle(cashing.slot)}
          message={cashOutLine(cashing.caps)}
          confirmLabel={CASH_OUT}
          cancelLabel={KEEP_HIKING}
          confirmColor="#8a5f12"
          onConfirm={() => {
            setCashing(null);
            onCashOut?.(cashing.slot);
          }}
          onCancel={() => setCashing(null)}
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

/** A biome's map behind a card, once decoded; one that comes later fades in (63, section 8). */
function SlotArt({ art, meta, slotW }: { art: string; meta: MapMeta | undefined; slotW: number }) {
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
  if (!artIn) return null;
  return (
    <span
      className={late ? `${styles.art} ${FADE_IN}` : styles.art}
      style={{
        backgroundImage: `url('${asset(`menu/maps/${art}.webp`)}')`,
        backgroundPosition: artPosition(meta, slotW),
        ...(late ? fadeStyle() : {}),
      }}
    />
  );
}

/** The party's tokens over a card's corner. */
function Party({ state }: { state: GameState }): ReactNode {
  return (
    <span className={styles.party}>
      {state.hikers
        .filter((h) => h.status !== 'abandoned')
        .map((h) => (
          <span key={h.id} className={styles.tok} style={{ '--c': hikerColor(h) } as CSSProperties}>
            <img src={portraitSrc(h.id)} alt="" draggable={false} />
          </span>
        ))}
    </span>
  );
}

/** BIOME 2 OF 3, with a mark for each. */
function Progress({ of: p }: { of: NonNullable<SlotCard['progress']> }) {
  return (
    <span className={`${styles.pix} ${styles.prog}`}>
      {Array.from({ length: p.of }, (_, i) => (
        <i key={i} data-done={i < p.done || undefined} data-here={i === p.done || undefined} />
      ))}
      {p.word ?? 'BIOME'} {p.done + 1} OF {p.of}
    </span>
  );
}

/**
 * The daily slot's unfinished try, beside the 3 slots in Continue (82,
 * section 5), in the Daily window's purple with its level's chip.
 */
function DailyTile({
  daily,
  last,
  selected,
  metas,
  onPick,
  onGo,
}: {
  daily: DailyTry;
  last: boolean;
  selected: boolean;
  metas: ReadonlyMap<string, MapMeta>;
  onPick(): void;
  onGo(): void;
}) {
  const s = daily.state;
  const card = dailyCard(daily);
  const level = s.daily?.level ?? 'medium';
  const art = slotArtBiome({ slot: 0, state: s }, MAP_STILLS);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${dailyTag(daily)}: ${card.title}`}
      className={styles.slot}
      data-kind="hike"
      data-daily=""
      data-place="daily"
      data-on={selected || undefined}
      style={{ '--c': DAILY_PURPLE } as CSSProperties}
      onClick={onPick}
      onDoubleClick={onGo}
    >
      <SlotArt art={art} meta={metas.get(art)} slotW={SLOT_W_FOUR} />
      <span className={styles.band} />
      <span className={`${styles.pix} ${styles.no}`}>{dailyTag(daily)}</span>
      {last && <span className={`${styles.pix} ${styles.ribbon}`}>LAST PLAYED</span>}
      <span className={styles.card}>
        <Party state={s} />
        <b>{card.title}</b>
        <span className={`${styles.pix} ${styles.meta}`}>{card.line}</span>
        <span className={styles.chips}>
          <span className={`${styles.pix} ${styles.chip}`}>DAILY</span>
          <span
            className={`${styles.pix} ${styles.chip}`}
            data-level={level}
            style={{ '--c': LEVEL_CHIP[level] } as CSSProperties}
          >
            {DAILY_LEVEL_WORDS[level]}
          </span>
        </span>
        {card.progress && <Progress of={card.progress} />}
      </span>
    </button>
  );
}

/** One of a pass's slots (the booklet draws them too: 81, section 7, `pass`). */
export function SlotTile({
  view,
  pass,
  mode,
  selected,
  slotW,
  meta,
  onPick,
  onGo,
}: {
  view: SlotView;
  pass: TrailPass;
  mode: SlotMode;
  selected: boolean;
  slotW: number;
  meta: MapMeta | undefined;
  onPick(): void;
  onGo(): void;
}) {
  const pickable = canPick(view, mode);
  const art = slotArtBiome(view, MAP_STILLS);
  const card = slotCard(view);
  const s = view.state;
  const level = readDifficulty(view.info?.difficulty ?? s?.difficulty);
  const hardness = slotHardness(view);
  // Pass and play (72, section 1.5): player 2's pass, and whether it's still on this device.
  const { list } = usePasses();
  // Online co-op (87, section 7): ONLINE, and every player's name.
  const online = onlineNames(view);
  const partner = online ? undefined : (view.info?.coop ?? s?.coop?.players[1]);
  const partnerGone = !!partner && !list.passes.some((p) => p.id === partner.passId);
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
      data-place={view.slot}
      data-on={selected || undefined}
      style={{ '--c': STANDARD } as CSSProperties}
      onClick={onPick}
      onDoubleClick={onGo}
    >
      <SlotArt art={art} meta={meta} slotW={slotW} />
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
            {s && <Party state={s} />}
            <b>{view.kind === 'broken' ? 'Can’t Be Read' : card.title}</b>
            {partner && (
              <span className={`${styles.pix} ${styles.meta}`} data-coop-with="">
                CO-OP WITH {partner.name.toUpperCase()}
              </span>
            )}
            {online && (
              <span className={`${styles.pix} ${styles.meta}`} data-online="">
                ONLINE · {andNames(online).toUpperCase()}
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
            {card.progress && <Progress of={card.progress} />}
          </span>
        </>
      )}
    </button>
  );
}
