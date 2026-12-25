/**
 * The packing screen (docs/design/27-packing-screen.md): between hiker select
 * and the hike, the party packs on a slot machine. The first spin is free;
 * drag a reel's item (or bundle) onto a hiker, click it and then the hiker,
 * or click a hiker and then the item; a click on a bundle takes it for the
 * hiker whose turn it is (59-injuries-slots-and-black-diamond.md, section 8).
 * Pull the lever, press the button or Space to respin. The look (TrailMate
 * or the cabinet) is a setting; the rules are the same.
 *
 * Online every player packs at once, each on their own device
 * (PackingOnline.tsx): the same screen, on the room's packing.
 *
 * Shared by both looks: the hiker cards, the drawers, the card preview
 * (the game's own ItemCard, unrolled), and the drag and click controls.
 * Nothing is saved mid-pack: Back (or a reload) starts the packing over.
 */
import { useTmHum } from '../../audio/useTmHum';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { RESOURCE_BY_ID } from '../../content/resources';
import { ASSETS } from '../../config/assets';
import type { HikerSetup } from '../../engine';
import type { CustomRules } from '../../engine/custom';
import {
  FORCE_BUNDLES,
  FORCE_ITEMS,
  bundleParts,
  canSpin,
  canTake,
  newPacking,
  targets,
  type ForceSpin,
  type Packed,
  type PackingState,
  type ReelSymbol,
  type KitPicks,
} from '../../packing/logic';
import { seatsFor } from '../../packing/seats';
import { useReducedMotion } from '../app/useReducedMotion';
import { debugEnabled } from '../debug/debugEnabled';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { ItemCard } from '../items/ItemCard';
import { MenuButton } from '../panels/TopBar';
import { useStage } from '../stage/StageContext';
import type { Kit, MachineView, Rect, ReelHandlers, Skin, SkinFx } from './machine';
import { usePackingLook, type PackingLook } from './packingSettings';
import { MUTE_SETTING, useMuted } from '../../audio/settings';
import { Particles } from './particles';
import { Drawers, Header, PartyRow } from './parts';
import { clickHiker, clickReel, dropRefused, pickedHiker } from './claim';
import { CABINET } from './cabinet/skin';
import { TRAILMATE } from './trailmate/skin';
import { helpOnline, isTheirs, type Together } from './together';
import { PackingDirector, useDirector } from './useDirector';
import { LEAVE } from '../online/onlineWords';
import { FADE_IN, fadeStyle } from '../loading/fade';
import styles from './PackingScreen.module.css';
import { boxOf, fromScreen, fromScreenBox, type Box } from '../app/fromScreen';
import { useDevice } from '../app/device';
import { PhonePreview } from '../preview/PhonePreview';

const SKINS: Readonly<Record<PackingLook, Skin>> = {
  trailmate: TRAILMATE,
  cabinet: CABINET,
};

/** The look's background, behind the whole window. */
export function PackingBackdrop({ look }: { look?: PackingLook }) {
  const chosen = usePackingLook();
  const Backdrop = SKINS[look ?? chosen].Backdrop;
  return <Backdrop />;
}

type Preview =
  | {
      kind: 'item';
      itemId: string;
      at: Rect;
      hint: boolean;
      /** The held symbol's box in the app's frame, for the phone preview's ring. */
      held: Box | null;
    }
  | { kind: 'bundle'; parts: string[]; capsOnly: boolean; at: Rect };

interface Drag {
  reel: number;
  x0: number;
  y0: number;
  lastX: number;
  from: Rect;
  moved: boolean;
  longPress: number | null;
  previewed: boolean;
  /** Which spin its symbol is from. */
  spun: number;
}

const CARD_W = 230;
const CARD_H = Math.round(CARD_W * 1.4);

/** One player packs, for the whole party. */
export function PackingScreen({
  seed,
  hikers,
  levelKit,
  custom,
  ...rest
}: {
  seed: number;
  hikers: readonly HikerSetup[];
  /** The hike's level packing (54, section 2): Easy +1 item, Black Diamond at most 3. */
  levelKit?: KitPicks;
  /** A Custom hike's rules: Heavy and Bigger Packs change the bags (56, section 9.7). */
  custom?: CustomRules | undefined;
  onBack(): void;
  onTitle(): void;
  onDone(packed: Packed[]): void;
  /** One look whatever the setting (the tutorial's words are for the TrailMate). */
  look?: PackingLook;
}) {
  const make = () =>
    new PackingDirector(
      newPacking({
        seed,
        seats: seatsFor(seed, hikers, custom),
        ...(levelKit ? { kit: levelKit } : {}),
      }),
    );
  return <PackingTable make={make} {...rest} />;
}

/** The screen itself, on whatever packing its director has. */
export function PackingTable({
  make,
  onBack,
  onTitle,
  onDone,
  look: fixedLook,
  together,
  strip,
  over: above,
}: {
  /** Its director, made once. */
  make(): PackingDirector;
  onBack(): void;
  onTitle(): void;
  onDone(packed: Packed[]): void;
  look?: PackingLook;
  /** Online: everyone at the machine. */
  together?: Together;
  /** …who has pressed SCAN, by the antenna. */
  strip?(state: PackingState, view: MachineView, skin: Skin): ReactNode;
  /** …and what's said over the machine. */
  over?(state: PackingState, view: MachineView): ReactNode;
}) {
  const chosenLook = usePackingLook();
  const look = fixedLook ?? chosenLook;
  const skin = SKINS[look];
  // The TrailMate machine hums (36-phase-12b.md, section 3; Claude's idea).
  useTmHum(look === 'trailmate');
  const fit = useStage();
  const reduced = useReducedMotion();
  const muted = useMuted();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particles | null>(null);
  const fxRef = useRef<SkinFx | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const force = useRef<ForceSpin | null>(null);
  const [forced, setForced] = useState<ForceSpin | null>(null);
  const [ghost, setGhost] = useState<{ value: ReelSymbol; from: Rect } | null>(null);
  const [chosen, setChosen] = useState<{ reel: number; spun: number } | null>(null);
  // The hiker clicked first, and a hiker whose bag is full (the plate says so for a moment).
  const [hikerPick, setHikerPick] = useState<number | null>(null);
  const [full, setFull] = useState<{ hiker: number; id: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [drawers, setDrawers] = useState({ odds: false, pay: false });
  const [leaving, setLeaving] = useState<'back' | 'title' | null>(null);

  const rectOf = (el: Element): Rect => {
    const r = fromScreenBox(el.getBoundingClientRect());
    const box = boxOf(root.current);
    const s = fit.scale || 1;
    return {
      x: (r.left - (box?.left ?? 0)) / s,
      y: (r.top - (box?.top ?? 0)) / s,
      w: r.width / s,
      h: r.height / s,
    };
  };
  const toStage = (e: { clientX: number; clientY: number }) => {
    const box = boxOf(root.current);
    const s = fit.scale || 1;
    const p = fromScreen(e.clientX, e.clientY);
    return { x: (p.x - (box?.left ?? 0)) / s, y: (p.y - (box?.top ?? 0)) / s };
  };
  const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector) ?? null;

  const kit: Kit = {
    rectOf,
    find,
    shake(px, ms) {
      if (!reduced && root.current) shake(root.current, px, ms);
    },
    burst: (x, y, kind, count, o) => particles.current?.burst(x, y, kind, count, o),
    reduced,
  };

  const director = useDirector(make, {
    fx: () => fxRef.current,
    slotRect(hiker, slot, bundle) {
      const el = find(
        `[data-hiker="${hiker}"] ${bundle ? `[data-bundle-slot="${slot}"]` : `[data-slot="${slot}"]`}`,
      );
      return el ? rectOf(el) : null;
    },
    onDone,
    takeForce() {
      const f = force.current;
      force.current = null;
      if (f) setForced(null);
      return f;
    },
  });
  const { state, view } = director;
  // Online another player can take what's picked, or set off the scan everyone pressed for.
  const selected =
    chosen && chosen.spun === view.spun && canTake(state, chosen.reel) ? chosen.reel : null;
  const setSelected = (reel: number | null) =>
    setChosen(reel === null ? null : { reel, spun: view.spun });

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const p = new Particles(c, reduced);
    particles.current = p;
    return () => {
      p.stop();
      particles.current = null;
    };
  }, [reduced]);

  const takeable = (reel: number) => !view.busy && canTake(state, reel);
  const picked = pickedHiker(state, hikerPick);
  const glowing = dragging || selected !== null ? targets(state) : [];

  // The full-bag words leave the plate after a moment.
  useEffect(() => {
    if (!full) return;
    const t = window.setTimeout(
      () => setFull((f) => (f?.id === full.id ? null : f)),
      BALANCE.packing.claim.fullNoteMs,
    );
    return () => clearTimeout(t);
  }, [full]);

  /** A hiker with no room: their card shakes and the plate says their bag is full. */
  const refuse = (hiker: number) => {
    const el = find(`[data-hiker="${hiker}"]`);
    const { shakePx: px, shakeMs } = BALANCE.packing.claim;
    if (el && !reduced) {
      el.animate(
        [0, -px, px, -px * 0.7, px * 0.7, -px * 0.35, 0].map((x) => ({ translate: `${x}px 0` })),
        { duration: shakeMs, easing: 'ease-out' },
      );
    }
    fxRef.current?.sounds.sad();
    setFull({ hiker, id: (full?.id ?? 0) + 1 });
  };
  const leverOff =
    state.step === 'done' ||
    !state.reels.some((r) => r.lit) ||
    (!state.freeSpin && state.respins <= 0) ||
    (!!together && !canSpin(state));

  const symbolRect = (reel: number): Rect | null => {
    const el = find(`[data-reel="${reel}"] [data-sym="mid"] > *`);
    return el ? rectOf(el) : null;
  };

  const showPreview = (reel: number, hint = true) => {
    const rv = view.reels[reel];
    const el = find(`[data-reel="${reel}"]`);
    const v = rv?.shown;
    if (!rv || !el || !v || !rv.lit || rv.spin) return;
    const at = rectOf(el);
    setPreview(
      v.kind === 'item'
        ? {
            kind: 'item',
            itemId: v.itemId,
            at,
            hint,
            held: boxOf(el.querySelector('[data-sym="mid"] > *') ?? el),
          }
        : { kind: 'bundle', parts: bundleParts(v), capsOnly: !!v.capsOnly, at },
    );
  };

  /** Packs the reel for the hiker, the symbol flying from where it is. Nothing stays picked. */
  const pack = async (reel: number, hiker: number, from: Rect) => {
    setSelected(null);
    setHikerPick(null);
    setPreview(null);
    const ok = await director.takeTo(reel, hiker, ghostRef.current, from);
    if (!ok) {
      // It can't go there: it slides back.
      const g = ghostRef.current;
      if (g) {
        await g.animate([{ transform: g.style.transform || 'none' }, { transform: 'none' }], {
          duration: 260,
          easing: 'ease-out',
        }).finished;
      }
    }
    setGhost(null);
  };

  /** Packs a reel for a hiker after a click: the symbol flies from its reel. */
  const give = (reel: number, hiker: number) => {
    const from = symbolRect(reel);
    const v = view.reels[reel]?.shown;
    if (!from || !v || !takeable(reel)) return;
    flushSync(() => setGhost({ value: v, from }));
    void pack(reel, hiker, from);
  };

  // Dragging a symbol: lift it out of its reel, tilt it as it moves, drop it on a hiker.
  useEffect(() => {
    const hikerAt = (e: PointerEvent): number | null => {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hiker]');
      const hiker = el instanceof HTMLElement ? Number(el.dataset.hiker) : null;
      return hiker === null || isTheirs(state, hiker) ? null : hiker;
    };
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const p = toStage(e);
      if (!d.moved && Math.hypot(p.x - d.x0, p.y - d.y0) > 6) {
        if (d.longPress !== null) clearTimeout(d.longPress);
        d.longPress = null;
        const v = director.view.reels[d.reel]?.shown;
        if (!v || !takeable(d.reel)) {
          drag.current = null;
          return;
        }
        d.moved = true;
        flushSync(() => {
          setGhost({ value: v, from: d.from });
          setDragging(true);
          setPreview(null);
        });
        fxRef.current?.sounds.pop();
      }
      if (!d.moved) return;
      const vx = p.x - d.lastX;
      d.lastX = p.x;
      const tilt = Math.max(-18, Math.min(18, vx * 1.5));
      const g = ghostRef.current;
      if (g) {
        g.style.transform = `translate(${p.x - d.x0}px, ${p.y - d.y0}px) rotate(${tilt}deg) scale(1.12)`;
      }
      setOver(hikerAt(e));
    };
    const onUp = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      if (d.longPress !== null) clearTimeout(d.longPress);
      if (!d.moved) {
        // A tap or click takes it (a bundle, or an item for the hiker picked first) or picks
        // it (again to put it back); a long-press only showed its card.
        if (!d.previewed && takeable(d.reel)) {
          const c = clickReel(state, d.reel, { reel: selected, hiker: picked });
          if (c.kind === 'take') give(c.reel, c.hiker);
          else if (c.kind === 'pickReel') {
            setSelected(c.reel);
            setHikerPick(null);
            fxRef.current?.sounds.pop();
          }
        }
        return;
      }
      setDragging(false);
      setOver(null);
      // The reels have spun under it: it's not there to take any more.
      const h = d.spun === view.spun ? hikerAt(e) : null;
      if (h !== null && dropRefused(state, h)) refuse(h);
      void pack(d.reel, h ?? -1, d.from);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  });

  // Space spins, like the lever.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || leaving) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [role="dialog"]')) return;
      e.preventDefault();
      director.pull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [director, leaving]);

  const reel = (i: number): ReelHandlers => ({
    onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const from = symbolRect(i);
      if (!from) return;
      e.preventDefault();
      const p = toStage(e);
      const d: Drag = {
        reel: i,
        x0: p.x,
        y0: p.y,
        lastX: p.x,
        from,
        moved: false,
        longPress: null,
        previewed: false,
        spun: view.spun,
      };
      // On touch, a long-press shows the card.
      if (e.pointerType !== 'mouse') {
        d.longPress = window.setTimeout(() => {
          d.previewed = true;
          showPreview(i);
        }, BALANCE.ui.longPressMs);
      }
      drag.current = d;
    },
    onPointerEnter() {
      if (!drag.current) showPreview(i);
    },
    onPointerLeave() {
      setPreview(null);
    },
  });

  const onHiker = (hiker: number) => {
    if (isTheirs(state, hiker)) return;
    const c = clickHiker(state, hiker, { reel: selected, hiker: picked });
    if (c.kind === 'full') refuse(hiker);
    else if (c.kind === 'take') give(c.reel, c.hiker);
    else if (c.kind === 'pickHiker') {
      setHikerPick(c.hiker);
      setSelected(null);
      fxRef.current?.sounds.pop();
    }
  };

  const pull = () => {
    setSelected(null);
    setPreview(null);
    director.pull();
  };

  const joiner = !!together && together.me !== 0;
  // (A joiner is always asked: leaving is for good.)
  const packedAny = joiner || state.packs.some((p) => p.items.length || p.bundles.length);
  const leave = (to: 'back' | 'title') => {
    if (packedAny && !view.leaving) setLeaving(to);
    else (to === 'back' ? onBack : onTitle)();
  };

  const card = preview && previewSpot(preview.at, preview.kind === 'item');
  // In Phone mode an item's card shows in the phone's own layer, as big as half the
  // screen, while it's held (71-phone-select-and-audit.md, section 9).
  const phoneMode = useDevice() === 'phone';
  const Machine = skin.Machine;
  const Symbol = skin.Symbol;
  const forces = state.step === 'items' ? FORCE_ITEMS : FORCE_BUNDLES;
  const cx = skin.cx;

  return (
    // The machines make their own sounds (in code), so its buttons don't click.
    // It fades in as it opens (63-phone-patch.md, section 8): the device boots on its own clock.
    <div
      ref={root}
      className={`${styles.screen} ${cx.screen ?? ''} ${FADE_IN}`}
      style={fadeStyle()}
      data-look={look}
      data-sound="none"
    >
      <Header
        skin={skin}
        step={state.step}
        help={together && helpOnline(state, together, skin.reelWord)}
      />
      <Drawers
        skin={skin}
        state={state}
        view={view}
        open={drawers}
        onToggle={(which) => {
          fxRef.current?.sounds.whoosh();
          setDrawers((d) => {
            const next = { ...d, [which]: !d[which] };
            director.setPayOpen(next.pay);
            return next;
          });
        }}
      />
      <Machine
        fxRef={fxRef}
        kit={kit}
        state={state}
        view={view}
        selected={selected}
        plate={{ picked, full: full?.hiker ?? null }}
        leverOff={leverOff}
        onPull={pull}
        reel={reel}
        together={together}
        strip={strip?.(state, view, skin)}
      />
      {view.next && (
        <button type="button" className={cx.next} onClick={() => director.next()}>
          {view.next === 'resources' ? 'NEXT: RESOURCES ▸' : 'START THE HIKE ▸'}
        </button>
      )}
      <PartyRow
        skin={skin}
        state={state}
        view={view}
        glowing={glowing}
        over={over}
        picked={picked}
        onHiker={onHiker}
        onSlotEnter={(el, itemId) => {
          if (!drag.current) {
            setPreview({ kind: 'item', itemId, at: rectOf(el), hint: false, held: boxOf(el) });
          }
        }}
        onSlotLeave={() => setPreview(null)}
      />
      <canvas ref={canvas} className={styles.fx} width={1600} height={1000} />
      {above?.(state, view)}
      {ghost && (
        <div
          ref={ghostRef}
          className={`${styles.ghost} ${cx.ghost ?? ''}`}
          style={{
            left: ghost.from.x,
            top: ghost.from.y,
            width: ghost.from.w,
            height: ghost.from.h,
          }}
        >
          <Symbol value={ghost.value} />
        </div>
      )}
      {phoneMode && preview?.kind === 'item' && ITEMS[preview.itemId] && (
        <PhonePreview
          card={<ItemCard itemId={preview.itemId} width={CARD_W} unrolled />}
          notes={
            preview.hint ? (
              <div className={`${styles.hint} ${styles.phoneHint}`}>
                DRAG ONTO A HIKER TO PACK IT
              </div>
            ) : null
          }
          trait={false}
          pinned={false}
          held={preview.held}
          label={ITEMS[preview.itemId]!.name}
          measureKey={preview}
        />
      )}
      {!phoneMode && preview?.kind === 'item' && card && ITEMS[preview.itemId] && (
        <div className={styles.card} style={{ left: card.x, top: card.y }}>
          <ItemCard itemId={preview.itemId} width={CARD_W} unrolled />
          {preview.hint && (
            <div className={`${styles.hint} ${cx.hint ?? ''}`}>DRAG ONTO A HIKER TO PACK IT</div>
          )}
        </div>
      )}
      {preview?.kind === 'bundle' && card && (
        <div className={cx.tip} style={{ left: card.x, top: card.y }}>
          <div className={cx.tipTitle}>
            {preview.capsOnly ? `${preview.parts.length} CAPS` : `BUNDLE ×${preview.parts.length}`}
          </div>
          <div className={cx.tipBody}>
            {preview.parts.map((r, k) => (
              <span key={k}>
                {k > 0 && ', '}
                <img src={r === 'cap' ? ASSETS.icons.acornCaps : ASSETS.resources[r]} alt="" />
                {r === 'cap' ? 'Cap' : (RESOURCE_BY_ID.get(r)?.name ?? r)}
              </span>
            ))}
            <br />
            <span className={cx.tipNote}>
              {preview.capsOnly
                ? 'Goes into the party purse when the hike starts.'
                : preview.parts.includes('cap')
                  ? 'Opens when the hike starts. Caps go into the party purse.'
                  : 'Opens into resources when the hike starts.'}
            </span>
          </div>
        </div>
      )}
      <div className={styles.corner}>
        <button
          type="button"
          className={styles.cornerButton}
          onClick={() => leave('back')}
          data-sound="ui.cancel"
        >
          ◂ BACK
        </button>
        <button
          type="button"
          className={styles.cornerButton}
          aria-pressed={!muted}
          onClick={() => MUTE_SETTING.set(muted ? 'off' : 'on')}
        >
          {muted ? 'SOUND OFF' : 'SOUND ON'}
        </button>
      </div>
      <MenuButton
        onTitle={() => leave('title')}
        list="all"
        note="Packing isn’t saved: a reload starts it over."
        {...(debugEnabled()
          ? {
              moreTesting: (
                <div className={styles.force}>
                  <span>Force next spin</span>
                  <div className={styles.forceRow}>
                    {forces.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={forced === f.id}
                        onClick={() => {
                          const next = forced === f.id ? null : f.id;
                          force.current = next;
                          setForced(next);
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              ),
            }
          : {})}
      />
      {leaving && joiner && (
        <ConfirmDialog
          title={LEAVE.title(together.players[0]?.name ?? '')}
          message=""
          confirmLabel={LEAVE.leave}
          cancelLabel={LEAVE.stay}
          focusCancel
          onCancel={() => setLeaving(null)}
          onConfirm={() => (leaving === 'back' ? onBack : onTitle)()}
        />
      )}
      {leaving && !joiner && (
        <ConfirmDialog
          title="Leave packing?"
          message="What the party packed goes back on the shelf."
          confirmLabel={leaving === 'back' ? 'Back to hikers' : 'Main menu'}
          cancelLabel="Keep packing"
          focusCancel
          onCancel={() => setLeaving(null)}
          onConfirm={() => (leaving === 'back' ? onBack : onTitle)()}
        />
      )}
    </div>
  );
}

/** Shakes an element a few pixels this way and that. */
function shake(el: HTMLElement, px: number, ms: number): void {
  const keys: Keyframe[] = [];
  for (let i = 0; i < 8; i++) {
    const x = (Math.random() - 0.5) * px * 2;
    const y = (Math.random() - 0.5) * px * 2;
    keys.push({ transform: `translate(${x}px, ${y}px)` });
  }
  keys.push({ transform: 'none' });
  el.animate(keys, { duration: ms });
}

/**
 * Beside the reel (or slot), kept on the stage and flipped to the left near
 * the right edge: an item card centered on it, a bundle's tip near its top.
 */
function previewSpot(at: Rect, card: boolean): { x: number; y: number } {
  const width = card ? CARD_W : 300;
  let x = at.x + at.w + 14;
  if (x + width + 2 > 1590) x = at.x - width - 14;
  const y = card
    ? Math.max(20, Math.min(at.y + at.h / 2 - CARD_H / 2, 1000 - CARD_H - 40))
    : Math.min(at.y + 30, 1000 - 140);
  return { x, y };
}
