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
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../../audio/engine';
import { passStore } from '../app/gameStore';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { MenuIcon, type MenuIconName } from '../menu/menuIcons';
import { Cap } from '../parchment/Cap';
import { Key } from '../parchment/Key';
import type { TrailPass } from '../../store/passes';
import type { Cost } from '../../store/shop';
import { BuyConfirm } from './BuyConfirm';
import { ShopContext, type Purchase, type ShopApi } from './shopContext';
import {
  CARD_ART_LINE,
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

const TAB_ICON: Record<ShopTab, MenuIconName> = {
  packs: 'packs',
  art: 'cardArt',
  cosmetics: 'cosmetics',
};

const count = (n: number) => n.toLocaleString('en-US');

export function TradingPost({
  pass,
  start = 'packs',
  onExit,
  panes = {},
}: {
  pass: TrailPass;
  /** The tab it opens on (tests, and GO TO THE SHOP). */
  start?: ShopTab;
  onExit(): void;
  /** Each tab's pane; a tab without one shows its heading. */
  panes?: Partial<Record<ShopTab, ReactNode>>;
}) {
  const [tab, setTab] = useState<ShopTab>(start);
  const [asking, setAsking] = useState<Purchase | null>(null);

  // Esc: CANCEL while the confirm is up, else EXIT.
  const live = useRef({ asking, onExit });
  useEffect(() => {
    live.current = { asking, onExit };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (live.current.asking) {
        sfx('ui.cancel');
        setAsking(null);
      } else live.current.onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const api: ShopApi = useMemo(() => ({ pass, buy: (p) => setAsking(p) }), [pass]);

  const bought = (p: Purchase, cost: Cost) => {
    const ok = passStore.spend(pass.id, cost, p.give);
    setAsking(null);
    if (!ok) {
      sfx('ui.error');
      return;
    }
    sfx('station.buy');
    p.onBought?.(cost);
  };

  const shown = SHOP_TABS.find((t) => t.id === tab) ?? SHOP_TABS[0]!;
  return (
    <ShopContext.Provider value={api}>
      <div className={styles.screen} data-trading-post="" data-tab={tab}>
        <header className={styles.head}>
          <p className={styles.kicker}>{shopKicker(pass.name)}</p>
          <h1 className={styles.title}>{SHOP_TITLE}</h1>
        </header>

        <div className={styles.topRight}>
          <Wallet pass={pass} />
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
              onClick={() => setTab(t.id)}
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
          {panes[tab] ?? <PaneHeading tab={tab} />}
        </section>

        {asking && (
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

/** A tab's heading on its cream pane, for the tabs still to be filled. */
function PaneHeading({ tab }: { tab: ShopTab }) {
  const t = SHOP_TABS.find((x) => x.id === tab) ?? SHOP_TABS[0]!;
  return (
    <div className={styles.cream} data-pane={tab}>
      <h2>{t.name}</h2>
      {tab === 'art' && <p>{CARD_ART_LINE}</p>}
    </div>
  );
}

/** The four chips: golden caps, prismatic caps, golden keys, prismatic keys. */
function Wallet({ pass }: { pass: TrailPass }) {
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
      n: pass.keys.gold,
      label: 'golden keys',
    },
    {
      key: 'prism-keys',
      icon: <Key kind="prism" size={32} />,
      n: pass.keys.prism,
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
