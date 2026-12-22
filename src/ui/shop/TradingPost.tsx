/**
 * The Trading Post (55-medium-fixes-caps-and-the-shop.md, section 10;
 * mock-ups `shop-packs-v2.png`, `shop-family.png`, `shop-art.png`): its own
 * mode, like the Minigame Gallery. The menu is gone while it's up; EXIT (top
 * right, or Esc) goes back to it through the spotlight.
 *
 * - **Top left:** `SHOP · {PASS NAME}` and **Trading Post**.
 * - **Top right:** the wallet's four chips (golden caps, prismatic caps,
 *   golden keys, prismatic keys), then EXIT.
 * - **Left:** the three tabs in the menu buttons' style, and YOUR HIKERS.
 * - **Right:** the tab's pane.
 *
 * Buying anywhere in it goes through one confirm (10.4): a tab asks with
 * `useShop().buy(...)`, and BUY pays and hands it over in one change.
 *
 * A pass's one-time notices (56-custom-black-diamond-and-shop.md, section
 * 19.2: token rings paid back; 58, section 13: something unlocked) show over
 * the pane on the next visit, and are cleared from the pass as it opens.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from 'react';
import { audio, sfx } from '../../audio/engine';
import type { KeyKind } from '../../content/packs';
import { passStore } from '../app/gameStore';
import { useReducedMotion } from '../app/useReducedMotion';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { MenuIcon } from '../menu/menuIcons';
import type { MenuIconName } from '../menu/menuIconNames';
import { Cap } from '../parchment/Cap';
import { Key } from '../parchment/Key';
import type { PassNotice, TrailPass } from '../../store/passes';
import type { Cost } from '../../store/shop';
import { BuyConfirm } from './BuyConfirm';
import { OPENING_SOUNDS } from './opening/openingSounds';
import { PackOpening, type OpeningPhase } from './opening/PackOpening';
import { CardArtPane } from './cardArt/CardArtPane';
import { CosmeticsPane } from './cosmetics/CosmeticsPane';
import { PacksPane } from './packs/PacksPane';
import { ShopContext, type Purchase, type ShopApi, type WalletChip } from './shopContext';
import {
  capsEarnedLine,
  choicePacksLine,
  completeLine,
  hikersOf,
  NOTICE_OK,
  packsOpenedLine,
  ringRefundLine,
  SHOP_EXIT,
  SHOP_TABS,
  SHOP_TITLE,
  shopKicker,
  YOUR_HIKERS,
  type CosmeticCategory,
  type ShopTab,
} from './shopWords';
import { FADE_IN, fadeStyle } from '../loading/fade';
import styles from './TradingPost.module.css';
import { UnlockMark } from './LockMarks';
import { unlockNotice } from './unlockWords';
import { yourHikers } from './yourHikers';
import { type Box, fromScreenBox } from '../app/fromScreen';

/** Each tab's pane, a file of its own. */
const PANES: Record<ShopTab, ComponentType> = {
  packs: PacksPane,
  art: CardArtPane,
  cosmetics: CosmeticsPane,
};

const TAB_ICON: Record<ShopTab, MenuIconName> = {
  packs: 'packs',
  art: 'cardArt',
  cosmetics: 'cosmetics',
};

const count = (n: number) => n.toLocaleString('en-US');

const NO_HELD: Record<WalletChip, number> = {
  'gold-caps': 0,
  'prism-caps': 0,
  'gold-keys': 0,
  'prism-keys': 0,
};

const keysChip = (kind: KeyKind): WalletChip => (kind === 'gold' ? 'gold-keys' : 'prism-keys');

/** Something flying to its wallet chip: a bought key, a repeat's reward. */
interface Flight {
  id: number;
  chip: WalletChip;
  n: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/** A notice's words. */
const noticeLine = (n: PassNotice): string =>
  n.kind === 'rings'
    ? ringRefundLine(n.gold, n.prism)
    : n.kind === 'unlock'
      ? unlockNotice(n.id, n.level, n.step)
      : choicePacksLine(n.gold);

export function TradingPost({
  pass,
  start = 'packs',
  cosmetic,
  onExit,
}: {
  pass: TrailPass;
  /** The tab it opens on (tests, and GO TO THE SHOP). */
  start?: ShopTab;
  /** The Cosmetics category it opens on (Hiker Select's MORE IN THE SHOP: PLAYER COLORS). */
  cosmetic?: CosmeticCategory;
  onExit(): void;
}) {
  const [tab, setTab] = useState<ShopTab>(start);
  // The pass's notices, shown this visit and cleared from the pass at once (56, section 19.2).
  const [notices] = useState<readonly PassNotice[]>(() => pass.notices ?? []);
  const [seen, setSeen] = useState(0);
  const notice = notices[seen];
  useEffect(() => {
    if (notices.length) passStore.clearNotices(pass.id);
  }, [notices, pass.id]);
  const [asking, setAsking] = useState<Purchase | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  /** Keys and caps on their way to the wallet (each chip counts them as they land). */
  const [held, setHeld] = useState<Record<WalletChip, number>>(NO_HELD);
  const [flights, setFlights] = useState<Flight[]>([]);
  /** The tray's pack being opened (14), and how far along it is. */
  const [opening, setOpening] = useState<number | null>(null);
  const [phase, setPhase] = useState<OpeningPhase>('pack');
  const closeOpening = useCallback(() => {
    setOpening(null);
    setPhase('pack');
    setHeld(NO_HELD);
    setFlights([]);
  }, []);

  // Opening a pack's sounds are fetched and decoded now, so none waits on a download (14.1).
  useEffect(() => {
    void audio.preload(OPENING_SOUNDS);
  }, []);

  // Esc: CANCEL while the confirm is up, closes a pack being opened (it's kept), else EXIT.
  const esc = useRef({ asking, onExit, opening, closeOpening });
  useEffect(() => {
    esc.current = { asking, onExit, opening, closeOpening };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (esc.current.asking) {
        sfx('ui.cancel');
        setAsking(null);
      } else if (esc.current.opening !== null) {
        sfx('ui.cancel');
        esc.current.closeOpening();
      } else esc.current.onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hold = useCallback((chip: WalletChip, n: number) => {
    if (n > 0) setHeld((h) => ({ ...h, [chip]: h[chip] + n }));
  }, []);
  const release = (chip: WalletChip, n: number) =>
    setHeld((h) => ({ ...h, [chip]: Math.max(0, h[chip] - n) }));

  const bought = (p: Purchase, cost: Cost) => {
    const ok = passStore.spend(pass.id, cost, p.give);
    setAsking(null);
    if (!ok) {
      sfx('ui.error');
      return;
    }
    sfx('station.buy');
    if (p.key && !reduced) hold(keysChip(p.key), 1);
    p.onBought?.(cost);
  };
  const live = useRef({ bought });
  useEffect(() => {
    live.current = { bought };
  });

  /** A flight: from `from` to its wallet chip, in stage pixels. */
  const flightIds = useRef(0);
  const fly = useCallback(
    (chipId: WalletChip, n: number, from: Element) => {
      if (n <= 0) return;
      const root = rootRef.current;
      const chip = root?.querySelector(`[data-wallet="${chipId}"]`);
      if (!root || !chip || reduced) {
        release(chipId, n);
        return;
      }
      const box = fromScreenBox(root.getBoundingClientRect());
      const scale = box.width / (root.offsetWidth || 1);
      const mid = (r: Box) => ({
        x: (r.left + r.width / 2 - box.left) / scale,
        y: (r.top + r.height / 2 - box.top) / scale,
      });
      const id = ++flightIds.current;
      setFlights((f) => [
        ...f,
        {
          id,
          chip: chipId,
          n,
          from: mid(fromScreenBox(from.getBoundingClientRect())),
          to: mid(fromScreenBox(chip.getBoundingClientRect())),
        },
      ]);
    },
    [reduced],
  );
  const flyKey = useCallback((kind: KeyKind, from: Element) => fly(keysChip(kind), 1, from), [fly]);
  const landed = (f: Flight) => {
    setFlights((all) => all.filter((x) => x.id !== f.id));
    release(f.chip, f.n);
    sfx(f.chip.endsWith('keys') ? 'infoboard.clink' : 'res.caps');
  };

  const api: ShopApi = useMemo(
    () => ({
      pass,
      buy: (p) => setAsking(p),
      asking,
      answer: (cost) => {
        if (!asking) return;
        if (cost) live.current.bought(asking, cost);
        else setAsking(null);
      },
      flyKey,
      hold,
      fly,
      opening,
      openPack: (index) => {
        setOpening(index);
        setPhase('pack');
      },
    }),
    [pass, asking, flyKey, hold, fly, opening],
  );

  const showTab = (t: ShopTab) => {
    setTab(t);
    // A tab change ends the machine's drop: whatever was held lands at once.
    setHeld(NO_HELD);
    setFlights([]);
  };

  const shown = SHOP_TABS.find((t) => t.id === tab) ?? SHOP_TABS[0]!;
  const Pane = PANES[tab];
  return (
    <ShopContext.Provider value={api}>
      {/* It fades in as it opens (63-phone-patch.md, section 8). */}
      <div
        ref={rootRef}
        className={`${styles.screen} ${FADE_IN}`}
        style={fadeStyle()}
        data-trading-post=""
        data-tab={tab}
        data-opening={opening !== null ? phase : undefined}
      >
        <header className={styles.head}>
          <p className={styles.kicker}>{shopKicker(pass.name)}</p>
          <h1 className={styles.title}>{SHOP_TITLE}</h1>
        </header>

        <div className={styles.topRight}>
          <Wallet pass={pass} held={held} />
          <button type="button" className={styles.exit} onClick={onExit} data-shop-exit="">
            {SHOP_EXIT}
          </button>
        </div>

        <nav className={styles.tabs} role="tablist" aria-label={SHOP_TITLE}>
          {SHOP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab}
              data-open={t.id === tab || undefined}
              data-shop-tab={t.id}
              data-sound="ui.tab"
              className={styles.tab}
              style={{ '--c': t.color } as CSSProperties}
              onClick={() => showTab(t.id)}
            >
              <span className={styles.ic}>
                <MenuIcon name={TAB_ICON[t.id]} size={44} />
              </span>
              <span>
                <b>{t.name}</b>
                <small>{t.line}</small>
              </span>
            </button>
          ))}
        </nav>

        <YourHikersPanel pass={pass} />

        <section className={styles.pane} role="tabpanel" aria-label={shown.name}>
          {tab === 'cosmetics' && cosmetic ? <CosmeticsPane start={cosmetic} /> : <Pane />}
        </section>

        {notice && (
          <div className={styles.notice} role="status" data-shop-notice={notice.kind}>
            {notice.kind === 'unlock' ? <UnlockMark /> : <Cap kind="gold" size={22} />}
            <p>{noticeLine(notice)}</p>
            <button type="button" onClick={() => setSeen((n) => n + 1)}>
              {NOTICE_OK}
            </button>
          </div>
        )}

        {flights.map((f) => (
          <span
            key={f.id}
            className={styles.flyX}
            style={
              {
                '--fx': `${f.from.x}px`,
                '--tx': `${f.to.x}px`,
                '--fy': `${f.from.y}px`,
                '--ty': `${f.to.y}px`,
              } as CSSProperties
            }
          >
            <span className={styles.flyY} onAnimationEnd={() => landed(f)}>
              {f.chip.endsWith('keys') ? (
                <Key kind={f.chip.startsWith('gold') ? 'gold' : 'prism'} size={46} />
              ) : (
                <Cap kind={f.chip.startsWith('gold') ? 'gold' : 'prism'} size={46} />
              )}
              {f.n > 1 && <b className={styles.flyN}>+{count(f.n)}</b>}
            </span>
          </span>
        ))}

        {opening !== null && (
          <PackOpening
            key={opening}
            pass={pass}
            index={opening}
            onPhase={setPhase}
            onClose={closeOpening}
          />
        )}

        {asking && !asking.inPlace && (
          <div className={styles.confirmLayer}>
            <BuyConfirm
              purchase={asking}
              caps={pass.caps}
              onBuy={(cost) => bought(asking, cost)}
              onCancel={() => setAsking(null)}
            />
          </div>
        )}
      </div>
    </ShopContext.Provider>
  );
}

/** The four chips: golden caps, prismatic caps, golden keys, prismatic keys (less any still flying). */
function Wallet({ pass, held }: { pass: TrailPass; held: Record<WalletChip, number> }) {
  const chips = [
    {
      key: 'gold-caps',
      icon: <Cap kind="gold" size={32} />,
      n: Math.max(0, pass.caps.gold - held['gold-caps']),
      label: 'golden caps',
    },
    {
      key: 'prism-caps',
      icon: <Cap kind="prism" size={32} />,
      n: Math.max(0, pass.caps.prism - held['prism-caps']),
      label: 'prismatic caps',
    },
    {
      key: 'gold-keys',
      icon: <Key kind="gold" size={32} />,
      n: Math.max(0, pass.keys.gold - held['gold-keys']),
      label: 'golden keys',
    },
    {
      key: 'prism-keys',
      icon: <Key kind="prism" size={32} />,
      n: Math.max(0, pass.keys.prism - held['prism-keys']),
      label: 'prismatic keys',
    },
  ];
  return (
    <ul className={styles.wallet} aria-label="Wallet">
      {chips.map((c) => (
        <li
          key={c.key}
          className={styles.chip}
          data-wallet={c.key}
          aria-label={`${c.n} ${c.label}`}
        >
          {c.icon}
          <b>{count(c.n)}</b>
        </li>
      ))}
    </ul>
  );
}

/** YOUR HIKERS: how many the pass has, their faces, and its counts. */
function YourHikersPanel({ pass }: { pass: TrailPass }) {
  const y = useMemo(() => yourHikers(pass), [pass]);
  return (
    <aside className={styles.hikers} data-your-hikers="">
      <p className={styles.small}>{YOUR_HIKERS}</p>
      <p className={styles.count}>{hikersOf(y.have, y.total)}</p>
      <div className={styles.bar} aria-hidden="true">
        <span style={{ width: `${y.total ? (100 * y.have) / y.total : 0}%` }} />
      </div>
      <ul className={styles.faces}>
        {y.faces.map((f) => (
          <li key={f.id} data-have={f.have || undefined}>
            <HikerPortrait art="list" hikerId={f.id} className={styles.face} />
          </li>
        ))}
      </ul>
      <p className={styles.line}>{packsOpenedLine(pass.packsOpened)}</p>
      <p className={styles.line}>{capsEarnedLine(pass.capsEarned.gold)}</p>
      <p className={styles.line}>{completeLine(y.complete)}</p>
    </aside>
  );
}
