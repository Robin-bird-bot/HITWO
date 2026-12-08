/**
 * Opening one pack (55-medium-fixes-caps-and-the-shop.md, section 14; mock-
 * ups `pack-rip.png` and `pack-reveal.png`): the pack, rip it, the rays, the
 * cards, turning and choosing, and taking. `scene.ts` moves it all; this
 * draws it, says the words and keeps the pass (`passStore.ripPack` when it
 * tears, `passStore.keepHikers` on TAKE).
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
import { cardOf, type PackCard } from '../../../store/packOpening';
import type { KeptPack } from '../../../store/packOpening';
import { passStore } from '../../app/gameStore';
import { useReducedMotion } from '../../app/useReducedMotion';
import { CARD_W, HikerCard } from '../../hikers/HikerCard';
import { Cap } from '../../parchment/Cap';
import { Key } from '../../parchment/Key';
import { PackFront } from '../packs/PackArt';
import { useShop } from '../shopContext';
import { CardBack } from './CardBack';
import {
  BACK_TO_PACKS,
  BACK_TO_SHOP,
  CHOOSE_LINE,
  CHOOSE_TITLE,
  completeLine,
  FOOT,
  hikerName,
  LAST_REPEAT,
  leaves,
  MINI_TITLE,
  NEW,
  packLine,
  RARITY_TAGS,
  repeatOf,
  REVEAL_ALL,
  RIP_LINE,
  RIP_OR,
  SOLD_OUT,
  SOLD_OUT_LINE,
  take,
  TAKE_BOTH,
  TURN_LINE,
  typeBanner,
  UNLOCKED,
  youHave,
} from './openingWords';
import styles from './PackOpening.module.css';
import { hexRgb } from './rays';
import { cardLayout, PACK, Scene, TEAR, zigzag, type CardEls, type ScenePhase } from './scene';

const O = BALANCE.ui.shop.opening;

interface Drawn {
  pack: PackId;
  type?: string;
  cards: PackCard[];
}

/** The pack's three moments for the Trading Post: the wallet comes back for the end. */
export type RipStage = 'pack' | 'cards' | 'end';

const stageOf = (p: ScenePhase): RipStage =>
  p === 'take' || p === 'gone'
    ? 'end'
    : p === 'idle' || p === 'shake' || p === 'autorip'
      ? 'pack'
      : 'cards';

/** A rarity's edge glow on the card's outline (14.1): none for Common. */
function rimOf(rarity: PackCard['rarity']): string {
  const g = O.glow[rarity];
  if (!g) return 'none';
  const c = RARITY_COLORS[rarity];
  const rim = `drop-shadow(0 0 ${g.rim * 0.5}px ${c}) drop-shadow(0 0 ${g.rim}px ${c})`;
  return rarity === 'legendary' ? `${rim} drop-shadow(0 0 ${g.rim * 1.6}px ${c})` : rim;
}

export function PackRip({
  passId,
  index,
  inner,
  pack,
  inBundle,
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
  onStage(s: RipStage): void;
  /** BACK TO THE PACKS (a bundle's pack is done). */
  onBack(kept: KeptPack | null): void;
  onClose(): void;
}) {
  const shop = useShop();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<ScenePhase>('idle');
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [kept, setKept] = useState<KeptPack | null>(null);
  const [refund, setRefund] = useState<number | null>(null);
  const [banner, setBanner] = useState(false);
  const [done, setDone] = useState(false);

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

  // What the scene asks of React, always the latest.
  const live = useRef({ onStage, onClose, shop });
  useEffect(() => {
    live.current = { onStage, onClose, shop };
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
          const r = passStore.ripPack(passId, index, inner);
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
          const cards = r.draw.cards.map((id) => cardOf(r.pass, id));
          setDrawn({
            pack: r.draw.pack ?? pack,
            ...(r.draw.type ? { type: r.draw.type } : {}),
            cards,
          });
          return { rarities: cards.map((c) => c.rarity) };
        },
        phase: (p) => {
          setPhase(p);
          live.current.onStage(stageOf(p));
        },
        card: (i) => {
          const c = cardEls.current[i];
          return c?.box && c.flip ? { box: c.box, flip: c.flip, glow: c.glow ?? null } : null;
        },
      },
      { packColor: hexRgb(PACKS[pack].color), reduced },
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
  // The Mini Pack has no choosing: both are kept once turned.
  const picked =
    mini && drawn && (phase === 'choose' || phase === 'take')
      ? drawn.cards.map((_, i) => i)
      : chosen;

  const onCard = (i: number) => {
    if (phase === 'turn') scene.current?.flip(i);
    else if (phase === 'choose' && !mini) {
      setChosen([i]);
      sfx('ui.click');
    }
  };

  const takeIt = () => {
    if (!drawn || !picked.length || phase !== 'choose') return;
    const ids = picked.map((i) => drawn.cards[i]!.id);
    // The wallet holds the rewards back until they fly in.
    const before = ids.map((id) => cardOf(shop.pass, id));
    const sum = (k: 'gold' | 'prism' | 'keys') =>
      before.reduce((n, c) => n + (c.reward?.[k] ?? 0), 0);
    const gold = sum('gold');
    const prism = sum('prism');
    const keys = sum('keys');
    shop.hold('gold-caps', gold);
    shop.hold('prism-caps', prism);
    shop.hold('gold-keys', keys);
    const out = passStore.keepHikers(passId, index, ids);
    if (!out) {
      onClose();
      return;
    }
    setKept(out);
    scene.current?.take(picked);
    later(
      () => {
        setBanner(true);
        if (out.kept.some((c) => !c.have)) sfx('levelUp');
        else if (reduced) sfx('res.caps');
        const from = cardEls.current[picked[0]!]?.box;
        if (from) {
          shop.fly('gold-caps', gold, from);
          shop.fly('prism-caps', prism, from);
          shop.fly('gold-keys', keys, from);
        }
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
  const title = ripping
    ? PACKS[pack].name
    : refund !== null
      ? SOLD_OUT
      : choosing
        ? mini
          ? MINI_TITLE
          : CHOOSE_TITLE
        : turning && !mini
          ? CHOOSE_TITLE
          : '';
  const sub = ripping
    ? RIP_LINE
    : refund !== null
      ? SOLD_OUT_LINE
      : turning
        ? mini
          ? ''
          : TURN_LINE
        : choosing && !mini
          ? CHOOSE_LINE
          : '';
  const type = drawn ? typeBanner(drawn.pack, drawn.type) : null;
  const showLine = !!drawn && !ripping && phase !== 'rays' && phase !== 'take';
  const chosenCard = picked.length === 1 && drawn ? drawn.cards[picked[0]!] : null;

  const layout = drawn ? cardLayout(drawn.cards.length) : [];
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
      className={styles.room}
      data-pack-opening={pack}
      data-phase={phase}
      data-still={reduced || undefined}
    >
      <div ref={dim} className={styles.dim} />
      <canvas ref={dust} className={styles.dust} width={1600} height={1000} />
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
          <div className={styles.half} style={{ clipPath: zigzag(false, TEAR * 100) }}>
            <PackFront pack={pack} height={PACK.h} />
          </div>
          <div
            ref={lid}
            className={styles.half}
            data-lid=""
            style={{ clipPath: zigzag(true, TEAR * 100) }}
          >
            <PackFront pack={pack} height={PACK.h} />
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
          const g = O.glow[c.rarity];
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
              data-hiker-card={c.id}
              data-rarity={c.rarity}
              data-repeat={c.have || undefined}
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
              {g && (
                <div
                  ref={(el) => {
                    cardEls.current[i] = { ...cardEls.current[i], glow: el ?? undefined };
                  }}
                  className={styles.glow}
                  style={{
                    left: `${-30 * g.spread}%`,
                    top: `${-22 * g.spread}%`,
                    width: `${100 + 60 * g.spread}%`,
                    height: `${100 + 44 * g.spread}%`,
                    filter: `blur(${g.blur}px)`,
                    background: `radial-gradient(circle, ${RARITY_COLORS[c.rarity]}, transparent 65%)`,
                  }}
                />
              )}
              <div className={styles.ring} />
              <div
                ref={(el) => {
                  cardEls.current[i] = { ...cardEls.current[i], flip: el ?? undefined };
                }}
                className={styles.flip}
              >
                <div
                  className={`${styles.face} ${styles.back}`}
                  style={{ filter: O.glowBeforeTurn ? rimOf(c.rarity) : 'none' }}
                >
                  <CardBack scale={L.w / CARD_W} />
                </div>
                <div
                  className={`${styles.face} ${styles.front}`}
                  style={{ filter: rimOf(c.rarity) }}
                >
                  {/* Card art shows for a hiker the pass had; hats never here (55, 15.4 and 17.2). */}
                  <HikerCard hikerId={c.id} scale={L.w / CARD_W} side="front" hat={null} />
                  {c.have && <RepeatFace card={c} taken={keptThis} />}
                </div>
              </div>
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
      <canvas ref={fx} className={styles.fx} width={1600} height={1000} />

      <div className={styles.ui}>
        <h2 className={styles.title} data-off={!title || undefined}>
          {title}
        </h2>
        <p className={styles.sub} data-off={!sub || undefined}>
          {sub}
        </p>
        {showLine && drawn && <p className={styles.line}>{packLine(drawn.pack, drawn.type)}</p>}
        {phase === 'rays' && type && <p className={styles.banner}>{type}</p>}
        {kept && banner && <TakeBanner kept={kept} />}
        <div className={styles.btns}>
          {turning && (
            <Btn ghost onClick={() => scene.current?.revealAll()} data="reveal-all">
              {REVEAL_ALL}
            </Btn>
          )}
          {choosing && picked.length > 0 && (
            <Btn onClick={takeIt} data="take">
              {mini ? TAKE_BOTH : chosenCard ? take(hikerName(chosenCard.id)) : ''}
            </Btn>
          )}
          {done && (
            <Btn
              onClick={() => (inBundle ? onBack(kept) : onClose())}
              data={inBundle ? 'back-to-packs' : 'back-to-shop'}
            >
              {inBundle ? BACK_TO_PACKS : BACK_TO_SHOP}
            </Btn>
          )}
        </div>
        {ripping && <p className={styles.foot}>{RIP_OR}</p>}
        {(turning || choosing) && drawn && <p className={styles.foot}>{FOOT}</p>}
      </div>
    </div>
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

/** What a repeat pays, as icons and numbers. */
export function RewardLine({ card }: { card: PackCard }) {
  const r = card.reward;
  if (!r) return null;
  return (
    <b className={styles.reward}>
      {r.gold ? (
        <span>
          <Cap kind="gold" size={26} />+{r.gold}
        </span>
      ) : null}
      {r.keys ? (
        <span>
          <Key kind="gold" size={26} />+{r.keys}
        </span>
      ) : null}
      {r.prism ? (
        <span>
          <Cap kind="prism" size={26} />+{r.prism}
        </span>
      ) : null}
    </b>
  );
}

/** A repeat, turned over: darkened, with its count and what choosing it pays (13.4). */
function RepeatFace({ card, taken }: { card: PackCard; taken: boolean }) {
  const name = hikerName(card.id);
  return (
    <div className={styles.rep} data-last={card.last || undefined}>
      <span>{youHave(name)}</span>
      <span className={styles.pips}>
        {[1, 2, 3].map((k) => (
          <i
            key={k}
            data-on={k <= card.counted || (taken && k === card.step) || undefined}
            data-next={(!taken && k === card.step) || undefined}
          />
        ))}
      </span>
      {card.step > 0 && (
        <span className={styles.repStep}>{card.last ? LAST_REPEAT : repeatOf(card.step)}</span>
      )}
      <RewardLine card={card} />
      {card.last && <span className={styles.leaves}>{leaves(name)}</span>}
    </div>
  );
}

/** After TAKE: UNLOCKED! for a new hiker, else the repeat's count; and who's complete. */
function TakeBanner({ kept }: { kept: KeptPack }) {
  const fresh = kept.kept.filter((c) => !c.have);
  const repeats = kept.kept.filter((c) => c.have && c.step);
  const big = fresh.length
    ? UNLOCKED
    : repeats.map((c, k) => (k ? `${c.step} OF 3` : repeatOf(c.step))).join(' · ');
  const small = fresh.length ? fresh.map((c) => hikerName(c.id).toUpperCase()).join(' AND ') : '';
  return (
    <div className={styles.banner} data-take="">
      {big}
      {small && <small>{small}</small>}
      {kept.kept
        .filter((c) => c.last)
        .map((c) => (
          <em key={c.id} className={styles.complete}>
            {completeLine(hikerName(c.id))}
          </em>
        ))}
    </div>
  );
}
