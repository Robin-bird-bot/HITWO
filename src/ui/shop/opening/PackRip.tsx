/**
 * Opening one pack (55-medium-fixes-caps-and-the-shop.md, section 14; mock-
 * ups `pack-rip.png` and `pack-reveal.png`): the pack, rip it, the rays, the
 * cards, turning and choosing, and taking. `scene.ts` moves it all; this
 * draws it, says the words and keeps the pass (`passStore.ripPack` when it
 * tears, `passStore.collectRepeat` as each repeat turns, `passStore.keepHikers`
 * on TAKE or COLLECT; the booklet's pack has its own `keeper`).
 *
 * Repeats pay a little as they turn (56-custom-black-diamond-and-shop.md,
 * section 23; 59-injuries-slots-and-black-diamond.md, section 11): the card
 * shows `REPEAT n OF 3 · +5` and, under it, `CASH IN: 20`; what it paid flies
 * to the wallet. Choosing is a new hiker or a repeat to cash in (`CASH IN ▶`);
 * a pack of only repeats cashes one in. The Mini Pack cashes in both as they
 * turn (`CASHED IN`).
 *
 * Lighter effects (63-phone-patch.md, section 3; `data-lighter` on the room,
 * read once as the pack opens): the dust and light canvases at half size, and
 * no moving filters. The pack's shadow is a soft ellipse under it and its
 * colored glow a gradient behind it; the cards lose their rims and their
 * glow's blur (a gradient that only changes opacity); the cards not chosen
 * dim under a dark layer. With it off, the look is today's.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { PACKS, RARITY_COLORS, type PackId } from '../../../content/packs';
import {
  drawnCards,
  type Collected,
  type KeptPack,
  type PackCard,
  type Reward,
  type Ripped,
} from '../../../store/packOpening';
import { passStore } from '../../app/gameStore';
import { deviceLine, lighter, useIsPhone } from '../../app/device';
import { useReducedMotion } from '../../app/useReducedMotion';
import { CARD_W, HikerCard } from '../../hikers/HikerCard';
import { cardArtFor } from '../../hikers/cardData';
import { portraitArt } from '../../hikers/portraitArt';
import { loadImages } from '../../loading/decode';
import { FADE_IN, fadeStyle, useLate } from '../../loading/fade';
import { LoadingMark } from '../../loading/FadeIn';
import { useTooltip } from '../../layout/Tooltip';
import { Cap } from '../../parchment/Cap';
import { Key } from '../../parchment/Key';
import { Tri } from '../../icons/Tri';
import { PackFront } from '../packs/PackArt';
import { useShop } from '../shopContext';
import { CardBack } from './CardBack';
import {
  BACK_TO_PACKS,
  BACK_TO_SHOP,
  CASH_IN,
  CASH_IN_LINE,
  CASH_IN_TIP,
  CASHED_IN,
  completeLine,
  FOOT,
  hikerName,
  LAST_REPEAT,
  NEW,
  packLine,
  RARITY_TAGS,
  repeatOf,
  REVEAL_ALL,
  revealWords,
  RIP_LINE,
  RIP_OR,
  SOLD_OUT,
  SOLD_OUT_LINE,
  typeBanner,
  UNLOCKED,
  youHave,
} from './openingWords';
import styles from './PackOpening.module.css';
import { cardLook } from './cardLook';
import { hexRgb } from './rays';
import {
  canvasSize,
  cardLayout,
  PACK,
  Scene,
  TEAR,
  zigzag,
  type CardEls,
  type ScenePhase,
} from './scene';

const O = BALANCE.ui.shop.opening;

/**
 * What keeps the pass as a pack opens: the pass store, or a made-up pass's
 * (the booklet's pack, 81-booklet-second-edition.md, section 7).
 */
export interface PackKeeper {
  ripPack(passId: string, index: number, inner?: number): Ripped | null;
  collectRepeat(passId: string, index: number, id: string): Collected | null;
  keepHikers(passId: string, index: number, chosen: readonly string[]): KeptPack | null;
}

interface Drawn {
  pack: PackId;
  type?: string;
  cards: PackCard[];
}

/**
 * The pack's moments for the Trading Post: the wallet comes back once the
 * cards can be turned (a repeat pays as it turns, 56 section 23), and stays
 * for the end.
 */
export type RipStage = 'pack' | 'cards' | 'turn' | 'end';

const stageOf = (p: ScenePhase): RipStage =>
  p === 'take' || p === 'gone'
    ? 'end'
    : p === 'idle' || p === 'shake' || p === 'autorip'
      ? 'pack'
      : p === 'turn' || p === 'choose'
        ? 'turn'
        : 'cards';

export function PackRip({
  passId,
  index,
  inner,
  pack,
  inBundle,
  forceLighter = false,
  keeper = passStore,
  closeLabel = BACK_TO_SHOP,
  onStage,
  onBack,
  onClose,
}: {
  passId: string;
  /** The pack's place in the tray (`pass.unopened`). */
  index: number;
  /** In a bundle: its pack's place in `inside` (undefined: the one already ripped). */
  inner?: number | undefined;
  /** The pack shown until it tears. */
  pack: PackId;
  inBundle: boolean;
  /** The crash guard: Lighter whatever the setting (68-hike-lag-and-crashes.md, section 5). */
  forceLighter?: boolean;
  /** Who keeps what it gives (the pass store). */
  keeper?: PackKeeper;
  /** The button at the end, for a pack on its own. */
  closeLabel?: string;
  onStage(s: RipStage): void;
  /** BACK TO THE PACKS (a bundle's pack is done). */
  onBack(kept: KeptPack | null): void;
  onClose(): void;
}) {
  const shop = useShop();
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  // Lighter effects, as the pack opens: the canvases keep their size for the whole pack.
  const [light] = useState(() => lighter() || forceLighter);
  const [phase, setPhase] = useState<ScenePhase>('idle');
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [kept, setKept] = useState<KeptPack | null>(null);
  const [refund, setRefund] = useState<number | null>(null);
  const [banner, setBanner] = useState(false);
  const [done, setDone] = useState(false);

  // The drawn hikers' card art loads as the pack rips: the mark if it's late (63, section 8).
  const [artIn, setArtIn] = useState<PackCard[] | null>(null);
  useEffect(() => {
    if (!drawn) return;
    let live = true;
    void loadImages(drawn.cards.flatMap((c) => hikerCardArt(c.id))).then(
      () => live && setArtIn(drawn.cards),
    );
    return () => {
      live = false;
    };
  }, [drawn]);
  const artLate = useLate(!drawn || artIn === drawn.cards);

  const room = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const packEl = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const prog = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const cardEls = useRef<Partial<CardEls>[]>([]);
  const scene = useRef<Scene | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, sec: number) => {
    timers.current.push(window.setTimeout(fn, sec * 1000));
  };

  /** The drawn hikers, in their places (for paying a repeat as it turns). */
  const ids = useRef<string[]>([]);

  /**
   * A repeat turned over: counted and paid now, once (56, section 23). Its
   * reward flies from the card to the wallet as the turn ends.
   */
  const collect = (i: number) => {
    const id = ids.current[i];
    const out = id ? keeper.collectRepeat(passId, index, id) : null;
    if (!out) return;
    setDrawn((d) =>
      d ? { ...d, cards: d.cards.map((c, k) => (k === i ? { ...out.card, paid: true } : c)) } : d,
    );
    payOut(i, out.card.reward ?? {}, reduced ? 0 : O.turnSec);
  };

  /** A reward held back from the wallet, then flown there from card `i` after `sec`. */
  const payOut = (i: number, r: Reward, sec: number) => {
    const paid = { gold: r.gold ?? 0, prism: r.prism ?? 0, keys: r.keys ?? 0 };
    const s = live.current.shop;
    s.hold('gold-caps', paid.gold);
    s.hold('prism-caps', paid.prism);
    s.hold('gold-keys', paid.keys);
    later(() => {
      const from = cardEls.current[i]?.box ?? room.current;
      if (reduced) sfx('res.caps');
      if (!from) return;
      live.current.shop.fly('gold-caps', paid.gold, from);
      live.current.shop.fly('prism-caps', paid.prism, from);
      live.current.shop.fly('gold-keys', paid.keys, from);
    }, sec);
  };

  // What the scene asks of React, always the latest.
  const live = useRef({ onStage, onClose, shop, collect });
  useEffect(() => {
    live.current = { onStage, onClose, shop, collect };
  });

  useEffect(() => {
    const need = [room, world, dim, dust, fx, packEl, lid, halo, line, prog, dot];
    if (need.some((r) => !r.current)) return;
    const s = new Scene(
      {
        room: room.current!,
        world: world.current!,
        dim: dim.current!,
        dust: dust.current!,
        fx: fx.current!,
        pack: packEl.current!,
        lid: lid.current!,
        halo: halo.current!,
        line: line.current!,
        prog: prog.current!,
        dot: dot.current!,
      },
      {
        rip: () => {
          const r = keeper.ripPack(passId, index, inner);
          if (!r) {
            live.current.onClose();
            return null;
          }
          if ('refund' in r) {
            live.current.shop.hold('gold-caps', r.refund);
            setRefund(r.refund);
            later(() => {
              if (packEl.current) live.current.shop.fly('gold-caps', r.refund, packEl.current);
              setDone(true);
            }, 0.5);
            return null;
          }
          // Repeats paid before the pack was closed come back turned and paid.
          const cards = drawnCards(r.pass, r.draw, !!PACKS[r.draw.pack ?? pack].keepAll);
          ids.current = r.draw.cards;
          setDrawn({
            pack: r.draw.pack ?? pack,
            ...(r.draw.type ? { type: r.draw.type } : {}),
            cards,
          });
          return { rarities: cards.map((c) => c.rarity), turned: cards.map((c) => !!c.paid) };
        },
        phase: (p) => {
          setPhase(p);
          live.current.onStage(stageOf(p));
        },
        card: (i) => {
          const c = cardEls.current[i];
          return c?.box && c.flip ? { box: c.box, flip: c.flip, glow: c.glow ?? null } : null;
        },
        turned: (i) => live.current.collect(i),
      },
      { packColor: hexRgb(PACKS[pack].color), reduced, lighter: light },
    );
    scene.current = s;
    packEl.current?.focus({ preventScroll: true });
    const t = timers.current;
    return () => {
      s.stop();
      scene.current = null;
      for (const id of t) clearTimeout(id);
    };
    // The scene lives as long as the pack does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mini = !!drawn && !!PACKS[drawn.pack].keepAll;
  /** The new hikers' places (56, section 23.1). */
  const fresh = drawn ? drawn.cards.flatMap((c, i) => (c.have ? [] : [i])) : [];
  /**
   * The repeats that can be cashed in instead (59, section 11): turned here
   * and not cashed in yet. Never in the Mini Pack: it cashes in both as they turn.
   */
  const cashable =
    drawn && !mini ? drawn.cards.flatMap((c, i) => (c.have && c.step && !c.cashed ? [i] : [])) : [];
  const choosable = mini ? [] : [...fresh, ...cashable];
  // The Mini Pack has no choosing: both are kept once turned (with no new one, nothing is).
  const picked =
    mini && drawn && fresh.length && (phase === 'choose' || phase === 'take')
      ? drawn.cards.map((_, i) => i)
      : chosen;

  const onCard = (i: number) => {
    if (phase === 'turn') scene.current?.flip(i);
    else if (phase === 'choose' && choosable.includes(i)) {
      setChosen([i]);
      sfx('ui.click');
    }
  };

  /**
   * TAKE (the chosen new hiker; the Mini Pack's both), CASH IN (the chosen
   * repeat), or COLLECT / DONE with nothing to choose.
   */
  const takeIt = () => {
    if (!drawn || phase !== 'choose') return;
    const none = choosable.length === 0 && !(mini && fresh.length);
    if (!none && !picked.length) return;
    // Every repeat has paid as it turned; one that somehow hasn't pays now.
    drawn.cards.forEach((c, i) => {
      if (c.have && c.step && !c.paid) collect(i);
    });
    const out = keeper.keepHikers(
      passId,
      index,
      picked.filter((i) => mini || choosable.includes(i)).map((i) => drawn.cards[i]!.id),
    );
    if (!out) {
      onClose();
      return;
    }
    setKept(out);
    // A repeat cashed in: the rest of its full pay flies from it, and it shows CASHED IN.
    const cashedAt = out.cashed ? drawn.cards.findIndex((c) => c.id === out.cashed!.card.id) : -1;
    if (out.cashed && cashedAt >= 0) {
      const card = out.cashed.card;
      setDrawn((d) =>
        d ? { ...d, cards: d.cards.map((c, k) => (k === cashedAt ? card : c)) } : d,
      );
      payOut(cashedAt, out.cashed.paid, reduced ? 0 : 0.7);
    }
    scene.current?.take(none ? [] : picked);
    later(
      () => {
        setBanner(true);
        if (out.kept.length) sfx('levelUp');
      },
      reduced ? 0 : 0.65,
    );
    later(() => setDone(true), reduced ? 0.2 : 1.5);
  };

  const onPackKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    sfx('shop.crinkle');
    scene.current?.ripByKey();
  };

  // The words for the moment.
  const turning = phase === 'turn';
  const choosing = phase === 'choose';
  const ripping = phase === 'idle' || phase === 'shake' || phase === 'autorip';
  const chosenCard = picked.length === 1 && drawn ? drawn.cards[picked[0]!] : null;
  const words =
    (turning || choosing) && drawn
      ? revealWords({
          phase,
          mini,
          fresh: fresh.length,
          cashable: cashable.length,
          chosen: chosenCard ? hikerName(chosenCard.id) : null,
          chosenRepeat: !!chosenCard?.have,
        })
      : null;
  const cashing = !!chosenCard?.have && !mini;
  const title = ripping ? PACKS[pack].name : refund !== null ? SOLD_OUT : (words?.title ?? '');
  const sub = ripping
    ? RIP_LINE
    : refund !== null
      ? SOLD_OUT_LINE
      : deviceLine(words?.sub ?? '', phone);
  const type = drawn ? typeBanner(drawn.pack, drawn.type) : null;
  const showLine = !!drawn && !ripping && phase !== 'rays' && phase !== 'take';

  const layout = drawn ? cardLayout(drawn.cards.length) : [];
  const canvas = canvasSize(light);
  const packStyle = {
    left: PACK.x,
    top: PACK.y,
    width: PACK.w,
    height: PACK.h,
    '--c': PACKS[pack].color,
  } as CSSProperties;

  return (
    <div
      ref={room}
      className={`${styles.room} ${FADE_IN}`}
      style={fadeStyle()}
      data-pack-opening={pack}
      data-phase={phase}
      data-picked={(choosing && !mini && chosen.length > 0) || undefined}
      data-still={reduced || undefined}
      data-lighter={light || undefined}
    >
      <div ref={dim} className={styles.dim} />
      <canvas ref={dust} className={styles.dust} width={canvas.w} height={canvas.h} />
      <div ref={world} className={styles.world}>
        <div
          ref={halo}
          className={styles.halo}
          style={
            {
              left: PACK.x + PACK.w / 2 - 340,
              top: PACK.y + PACK.h / 2 - 340,
              '--c': PACKS[pack].color,
            } as CSSProperties
          }
        />
        <div
          ref={packEl}
          className={styles.pack}
          style={packStyle}
          role="button"
          tabIndex={ripping ? 0 : -1}
          aria-label={`${PACKS[pack].name}. ${RIP_LINE}`}
          data-pack={pack}
          onKeyDown={onPackKey}
        >
          {light && <PackLight />}
          <div className={styles.half} style={{ clipPath: zigzag(false, TEAR * 100) }}>
            <PackFront pack={pack} height={PACK.h} size="full" />
          </div>
          <div
            ref={lid}
            className={styles.half}
            data-lid=""
            style={{ clipPath: zigzag(true, TEAR * 100) }}
          >
            <PackFront pack={pack} height={PACK.h} size="full" />
          </div>
        </div>
        <div
          ref={line}
          className={styles.tearLine}
          style={{ left: PACK.x + 12, width: PACK.w - 24, top: PACK.y + PACK.h * TEAR - 2 }}
        />
        <div
          ref={prog}
          className={styles.tearProg}
          style={{ top: PACK.y + PACK.h * TEAR - 3, width: 0 }}
        />
        <div ref={dot} className={styles.dot} />

        {drawn?.cards.map((c, i) => {
          const L = layout[i]!;
          const look = cardLook(c.rarity, light);
          const keptThis = !!kept && picked.includes(i);
          return (
            <div
              key={c.id}
              ref={(el) => {
                cardEls.current[i] = { ...cardEls.current[i], box: el ?? undefined };
              }}
              className={styles.card}
              role="button"
              tabIndex={turning || choosing ? 0 : -1}
              aria-label={`${RARITY_TAGS[c.rarity]} card`}
              aria-disabled={(choosing && !mini && !choosable.includes(i)) || undefined}
              data-hiker-card={c.id}
              data-rarity={c.rarity}
              data-repeat={c.have || undefined}
              data-choosable={(!mini && choosable.includes(i)) || undefined}
              data-paid={c.paid || undefined}
              data-cashed={c.cashed || undefined}
              data-last={c.last || undefined}
              data-chosen={picked.includes(i) || undefined}
              data-kept={keptThis || undefined}
              style={{ width: L.w, height: L.h, opacity: 0 }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerEnter={() => {
                if (turning && !cardEls.current[i]?.box?.dataset.done) sfx('card.hover');
              }}
              onClick={() => onCard(i)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                onCard(i);
              }}
            >
              {look.glow && (
                <div
                  ref={(el) => {
                    cardEls.current[i] = { ...cardEls.current[i], glow: el ?? undefined };
                  }}
                  className={styles.glow}
                  style={look.glow}
                />
              )}
              <div className={styles.ring} />
              <div
                ref={(el) => {
                  cardEls.current[i] = { ...cardEls.current[i], flip: el ?? undefined };
                }}
                className={styles.flip}
              >
                <div className={`${styles.face} ${styles.back}`} style={look.back}>
                  <CardBack scale={L.w / CARD_W} />
                </div>
                <div className={`${styles.face} ${styles.front}`} style={look.front}>
                  {/* Card art shows for a hiker the pass had (55, 15.4). */}
                  <HikerCard hikerId={c.id} scale={L.w / CARD_W} side="front" />
                  {c.have && <RepeatFace card={c} />}
                </div>
              </div>
              {/* Lighter: a card not chosen dims under this, not a brightness filter. */}
              {light && <div className={styles.shade} />}
              {!c.have && <span className={styles.newTab}>{NEW}</span>}
              <span
                className={styles.tag}
                data-before={O.glowBeforeTurn || undefined}
                style={{ background: RARITY_COLORS[c.rarity] }}
              >
                {RARITY_TAGS[c.rarity]}
              </span>
            </div>
          );
        })}
      </div>
      <canvas ref={fx} className={styles.fx} width={canvas.w} height={canvas.h} />

      <div className={styles.ui}>
        <h2 className={styles.title} data-off={!title || undefined}>
          {title}
        </h2>
        <p className={styles.sub} data-off={!sub || undefined}>
          {sub}
        </p>
        {showLine && drawn && <p className={styles.line}>{packLine(drawn.pack, drawn.type)}</p>}
        {phase === 'rays' && type && <p className={styles.banner}>{type}</p>}
        {kept && banner && kept.kept.length > 0 && <TakeBanner kept={kept} />}
        <div className={styles.btns}>
          {turning && (
            <Btn ghost onClick={() => scene.current?.revealAll()} data="reveal-all">
              {REVEAL_ALL}
            </Btn>
          )}
          {choosing && words?.button && cashing && <CashInBtn onClick={takeIt} />}
          {choosing && words?.button && !cashing && (
            <Btn onClick={takeIt} data={fresh.length ? 'take' : 'collect'}>
              {words.button} <Tri dir="right" />
            </Btn>
          )}
          {done && (
            <Btn
              onClick={() => (inBundle ? onBack(kept) : onClose())}
              data={inBundle ? 'back-to-packs' : 'back-to-shop'}
            >
              {inBundle ? BACK_TO_PACKS : closeLabel}
            </Btn>
          )}
        </div>
        {ripping && <p className={styles.foot}>{deviceLine(RIP_OR, phone)}</p>}
        {(turning || choosing) && drawn && <p className={styles.foot}>{FOOT}</p>}
      </div>
      {artLate && <LoadingMark />}
    </div>
  );
}

/** A hiker card's pictures: its art and its portrait. */
const hikerCardArt = (id: string): string[] => {
  const p = portraitArt(id);
  return [cardArtFor(id).src, ...(p.kind === 'icon' ? [] : [p.src])];
};

/**
 * Lighter effects: a pack's shadow and colored glow drawn once, in place of
 * its moving drop-shadow filters (63, section 3): a gradient in the pack's
 * color behind it, and a soft dark ellipse under it. They move with the pack.
 */
export function PackLight() {
  return (
    <>
      <span className={styles.packGlow} aria-hidden="true" data-pack-light="glow" />
      <span className={styles.packShadow} aria-hidden="true" data-pack-light="shadow" />
    </>
  );
}

function Btn({
  children,
  onClick,
  ghost = false,
  data,
}: {
  children: ReactNode;
  onClick(): void;
  ghost?: boolean;
  data: string;
}) {
  return (
    <button
      type="button"
      className={styles.btn}
      data-ghost={ghost || undefined}
      data-opening-button={data}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * CASH IN ▶ (59, section 11), with its tooltip on hover or a long-press. The
 * tap that ends a long-press doesn't cash in.
 */
function CashInBtn({ onClick }: { onClick(): void }) {
  const t = useTooltip(CASH_IN_TIP, { className: styles.tip });
  const timer = useRef<number | undefined>(undefined);
  const long = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const stop = () => window.clearTimeout(timer.current);
  return (
    <>
      <button
        type="button"
        className={styles.btn}
        data-opening-button="cash-in"
        {...(t.inline ? { title: CASH_IN_TIP } : t.anchor)}
        // The tooltip's own handlers run too (its long-press in Phone mode: 60, section 9).
        onPointerDown={(e) => {
          if (!t.inline) t.anchor.onPointerDown?.(e);
          e.stopPropagation();
          stop();
          long.current = false;
          if (e.pointerType === 'mouse') return;
          timer.current = window.setTimeout(() => {
            long.current = true;
          }, BALANCE.ui.longPressMs);
        }}
        onPointerUp={() => {
          if (!t.inline) t.anchor.onPointerUp?.();
          stop();
        }}
        onPointerCancel={() => {
          if (!t.inline) t.anchor.onPointerCancel?.();
          stop();
        }}
        onClick={() => {
          const wasLong = long.current;
          long.current = false;
          if (!wasLong) onClick();
        }}
      >
        {CASH_IN} <Tri dir="right" />
      </button>
      {t.tip}
    </>
  );
}

/** What a repeat pays, as icons and numbers: `+20`, or with `plus` off `20` (`CASH IN: 20`). */
export function RewardLine({ reward, plus = true }: { reward: Reward | null; plus?: boolean }) {
  const r = reward;
  if (!r) return null;
  const sign = plus ? '+' : '';
  return (
    <b className={styles.reward}>
      {r.gold ? (
        <span>
          <Cap kind="gold" size={26} />
          {sign}
          {r.gold}
        </span>
      ) : null}
      {r.keys ? (
        <span>
          <Key kind="gold" size={26} />
          {sign}
          {r.keys}
        </span>
      ) : null}
      {r.prism ? (
        <span>
          <Cap kind="prism" size={26} />
          {sign}
          {r.prism}
        </span>
      ) : null}
    </b>
  );
}

/**
 * A repeat, turned over (56, section 23.1; 59, section 11): darkened, its pip
 * filled, `REPEAT n OF 3 · +5` (its turn pay) and under it `CASH IN: 20` (its
 * full pay); cashed in (the Mini Pack's, or the one chosen), `REPEAT n OF 3 ·
 * CASHED IN +20`. A last repeat keeps its gold edge and `LAST REPEAT`, and
 * says the hiker is complete.
 */
export function RepeatFace({ card }: { card: PackCard }) {
  const name = hikerName(card.id);
  const paid = !!card.paid;
  const cashed = !!card.cashed;
  return (
    <div
      className={styles.rep}
      data-last={card.last || undefined}
      data-paid={paid || undefined}
      data-cashed={cashed || undefined}
    >
      <span>{youHave(name)}</span>
      <span className={styles.pips}>
        {[1, 2, 3].map((k) => (
          <i
            key={k}
            data-on={k <= card.counted || (paid && k === card.step) || undefined}
            data-new={(paid && k === card.step) || undefined}
            data-next={(!paid && k === card.step) || undefined}
          />
        ))}
      </span>
      {card.step > 0 && card.last && <span className={styles.repStep}>{LAST_REPEAT}</span>}
      {card.step > 0 && (
        // On set lines, each kept whole (one line is wider than a card); the dots are read aloud.
        <span className={styles.repStep} data-collected="">
          <span className={styles.repLine}>{repeatOf(card.step)}</span>
          {cashed && (
            <>
              <span className={styles.sep}> · </span>
              <span className={styles.repLine}>{CASHED_IN}</span>
            </>
          )}
        </span>
      )}
      {card.step > 0 && <span className={styles.sep}>{cashed ? ' ' : ' · '}</span>}
      <RewardLine reward={card.reward} />
      {paid && !cashed && card.cashIn && (
        <span className={styles.cashIn} data-cash-in="">
          {CASH_IN_LINE} <RewardLine reward={card.cashIn} plus={false} />
        </span>
      )}
      {card.last && paid && <span className={styles.completeCard}>{completeLine(name)}</span>}
    </div>
  );
}

/** After TAKE: UNLOCKED! and the new hikers' names (repeats paid as they turned). */
function TakeBanner({ kept }: { kept: KeptPack }) {
  return (
    <div className={styles.banner} data-take="">
      {UNLOCKED}
      <small>{kept.kept.map((c) => hikerName(c.id).toUpperCase()).join(' AND ')}</small>
    </div>
  );
}
