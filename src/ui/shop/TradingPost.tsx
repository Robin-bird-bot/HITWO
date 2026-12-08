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
import { sfx } from '../../audio/engine';
import type { KeyKind } from '../../content/packs';
import { passStore } from '../app/gameStore';
import { useReducedMotion } from '../app/useReducedMotion';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { MenuIcon, type MenuIconName } from '../menu/menuIcons';
import { Cap } from '../parchment/Cap';
import { Key } from '../parchment/Key';
import type { TrailPass } from '../../store/passes';
import type { Cost } from '../../store/shop';
import { BuyConfirm } from './BuyConfirm';
import { CardArtPane } from './cardArt/CardArtPane';
import { CosmeticsPane } from './cosmetics/CosmeticsPane';
import { PacksPane } from './packs/PacksPane';
import { ShopContext, type Purchase, type ShopApi } from './shopContext';
import {
  capsEarnedLine,
  completeLine,
  hikersOf,
  packsOpenedLine,
  SHOP_EXIT,
  SHOP_TABS,
  SHOP_TITLE,
  shopKicker,
  YOUR_HIKERS,
  type ShopTab,
} from './shopWords';
import styles from './TradingPost.module.css';
import { yourHikers } from './yourHikers';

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

const NO_KEYS: Record<KeyKind, number> = { gold: 0, prism: 0 };

interface KeyFlight {
  id: number;
  kind: KeyKind;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export function TradingPost({
  pass,
  start = 'packs',
  onExit,
}: {
  pass: TrailPass;
  /** The tab it opens on (tests, and GO TO THE SHOP). */
  start?: ShopTab;
  onExit(): void;
}) {
  const [tab, setTab] = useState<ShopTab>(start);
  const [asking, setAsking] = useState<Purchase | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  /** Keys bought and still on their way to the wallet (the chip counts them as they land). */
  const [held, setHeld] = useState<Record<KeyKind, number>>(NO_KEYS);
  const [flights, setFlights] = useState<KeyFlight[]>([]);

  // Esc: CANCEL while the confirm is up, else EXIT.
  const esc = useRef({ asking, onExit });
  useEffect(() => {
    esc.current = { asking, onExit };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (esc.current.asking) {
        sfx('ui.cancel');
        setAsking(null);
      } else esc.current.onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const bought = (p: Purchase, cost: Cost) => {
    const ok = passStore.spend(pass.id, cost, p.give);
    setAsking(null);
    if (!ok) {
      sfx('ui.error');
      return;
    }
    sfx('station.buy');
    if (p.key && !reduced) setHeld((h) => ({ ...h, [p.key!]: h[p.key!] + 1 }));
    p.onBought?.(cost);
  };
  const live = useRef({ bought });
  useEffect(() => {
    live.current = { bought };
  });

  /** A key's flight: from `from` to its wallet chip, in stage pixels. */
  const flightIds = useRef(0);
  const flyKey = useCallback(
    (kind: KeyKind, from: Element) => {
      const root = rootRef.current;
      const chip = root?.querySelector(`[data-wallet="${kind}-keys"]`);
      if (!root || !chip || reduced) {
        setHeld((h) => ({ ...h, [kind]: Math.max(0, h[kind] - 1) }));
        return;
      }
      const box = root.getBoundingClientRect();
      const scale = box.width / (root.offsetWidth || 1);
      const mid = (r: DOMRect) => ({
        x: (r.left + r.width / 2 - box.left) / scale,
        y: (r.top + r.height / 2 - box.top) / scale,
      });
      const id = ++flightIds.current;
      setFlights((f) => [
        ...f,
        {
          id,
          kind,
          from: mid(from.getBoundingClientRect()),
          to: mid(chip.getBoundingClientRect()),
        },
      ]);
    },
    [reduced],
  );
  const landed = (f: KeyFlight) => {
    setFlights((all) => all.filter((x) => x.id !== f.id));
    setHeld((h) => ({ ...h, [f.kind]: Math.max(0, h[f.kind] - 1) }));
    sfx('infoboard.clink');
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
    }),
    [pass, asking, flyKey],
  );

  const showTab = (t: ShopTab) => {
    setTab(t);
    // A tab change ends the machine's drop: whatever was held lands at once.
    setHeld(NO_KEYS);
    setFlights([]);
  };

  const shown = SHOP_TABS.find((t) => t.id === tab) ?? SHOP_TABS[0]!;
  const Pane = PANES[tab];
  return (
    <ShopContext.Provider value={api}>
      <div ref={rootRef} className={styles.screen} data-trading-post="" data-tab={tab}>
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
          <Pane />
        </section>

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
              <Key kind={f.kind} size={46} />
            </span>
          </span>
        ))}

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
function Wallet({ pass, held }: { pass: TrailPass; held: Record<KeyKind, number> }) {
  const chips = [
    {
      key: 'gold-caps',
      icon: <Cap kind="gold" size={32} />,
      n: pass.caps.gold,
      label: 'golden caps',
    },
    {
      key: 'prism-caps',
      icon: <Cap kind="prism" size={32} />,
      n: pass.caps.prism,
      label: 'prismatic caps',
    },
    {
      key: 'gold-keys',
      icon: <Key kind="gold" size={32} />,
      n: Math.max(0, pass.keys.gold - held.gold),
      label: 'golden keys',
    },
    {
      key: 'prism-keys',
      icon: <Key kind="prism" size={32} />,
      n: Math.max(0, pass.keys.prism - held.prism),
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
            <HikerPortrait hikerId={f.id} className={styles.face} />
          </li>
        ))}
      </ul>
      <p className={styles.line}>{packsOpenedLine(pass.packsOpened)}</p>
      <p className={styles.line}>{capsEarnedLine(pass.capsEarned.gold)}</p>
      <p className={styles.line}>{completeLine(y.complete)}</p>
    </aside>
  );
}
