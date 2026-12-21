/**
 * The words and looks of the trail's two shops (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * sections 2 to 4; words in 51-game-text.md):
 * - the Merchant's pop-up: its ranger, its sign, its days tag and its goods
 *   as the station's hanging tags, filtered by ALL / ITEMS / BLUEPRINTS /
 *   BUNDLES (only the kinds it has);
 * - the Traveling Trader's sign and trade cards;
 * - both shops' big icons on a tile, with their tooltips.
 */
import { TRADER_ID } from '../../content/artGallery';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { STATION_THEME_BY_ID } from '../../content/stations';
import type {
  GameState,
  PopupState,
  Section,
  StationTheme,
  Tile,
  TileId,
  TraderTrade,
  TrailShop,
} from '../../engine';
import { TYPE_LOOK } from '../items/itemLook';
import { shelfGoods, type Good } from '../station/shelf';

export type Merchant = Extract<TrailShop, { kind: 'merchant' }>;
export type Trader = Extract<TrailShop, { kind: 'trader' }>;

/** The pop-up on this tile: its ranger and its days (none for a Merchant without one). */
export function popupOn(
  section: Pick<Section, 'popup'>,
  tileId: TileId,
): { theme: StationTheme; popup: PopupState } | null {
  const popup = section.popup;
  if (!popup || popup.tileId !== tileId) return null;
  const theme = STATION_THEME_BY_ID[popup.themeId];
  return theme ? { theme, popup } : null;
}

/** The plank sign's small line: TRAIL POP-UP · FASHION. */
export const signSub = (theme: StationTheme): string => `TRAIL POP-UP · ${theme.popup.specialty}`;

/** The paper tag under the lantern: its days, or its last day. */
export function daysTag(day: number, popup: PopupState): { big: string; small: string } {
  return day >= popup.until
    ? { big: 'LAST DAY HERE', small: 'PACKS UP TONIGHT' }
    : { big: `HERE THROUGH DAY ${popup.until}`, small: 'THEN IT PACKS UP' };
}

export type PopupTab = 'all' | 'items' | 'blueprints' | 'bundles';
const TAB_OF: Record<Good['tab'], Exclude<PopupTab, 'all'>> = {
  items: 'items',
  blueprints: 'blueprints',
  resources: 'bundles',
};
const TAB_NAME: Record<PopupTab, string> = {
  all: 'ALL',
  items: 'ITEMS',
  blueprints: 'BLUEPRINTS',
  bundles: 'BUNDLES',
};

/** The pop-up's goods as the station's tags (items, then bundles, then blueprints). */
export function popupGoods(shop: Merchant, biomeTier: number): Good[] {
  const items = shop.offers.flatMap((o) => (o.kind === 'item' ? [o] : []));
  const bundles = shop.offers.flatMap((o) => (o.kind === 'bundle' ? [o] : []));
  const blueprints = shop.offers.flatMap((o) => (o.kind === 'blueprint' ? [o] : []));
  return shelfGoods({ items, bundles, blueprints }, biomeTier).map((g) => {
    // A blueprint's tag says what it makes: BLUEPRINT · TOOL.
    const def = g.kind === 'blueprint' && !g.hidden && g.itemId ? ITEMS[g.itemId] : undefined;
    return def ? { ...g, label: `BLUEPRINT · ${TYPE_LOOK[def.type].label.toUpperCase()}` } : g;
  });
}

/** The footer's chips: ALL first, then only the kinds it has, with their counts. */
export function popupTabs(goods: readonly Good[]): { tab: PopupTab; text: string }[] {
  const counts = new Map<PopupTab, number>();
  for (const g of goods) {
    const tab = TAB_OF[g.tab];
    counts.set(tab, (counts.get(tab) ?? 0) + 1);
  }
  const order: Exclude<PopupTab, 'all'>[] = ['items', 'blueprints', 'bundles'];
  return [
    { tab: 'all', text: `${TAB_NAME.all} ${goods.length}` },
    ...order.flatMap((tab) =>
      counts.has(tab) ? [{ tab, text: `${TAB_NAME[tab]} ${counts.get(tab)}` }] : [],
    ),
  ];
}

/** The goods a chip shows. */
export const goodsOn = (goods: readonly Good[], tab: PopupTab): Good[] =>
  tab === 'all' ? [...goods] : goods.filter((g) => TAB_OF[g.tab] === tab);

/** The Trader's chalkboard: TRAVELING TRADER / SWAPS ONLY · NO CAPS / 3 TRADES TODAY. */
export const traderSign = (shop: Trader): string[] => [
  'TRAVELING TRADER',
  'SWAPS ONLY · NO CAPS',
  `${shop.trades.length} ${shop.trades.length === 1 ? 'TRADE' : 'TRADES'} TODAY`,
];

export const TRADER_GREET = 'Something of yours for something of mine. Fair’s fair.';
export const TRADER_EMPTY = 'The Trader’s all traded out.';
export const POPUP_FOOT = 'Click a tag to buy. Anyone on this tile can shop here.';

/** The Merchant's pop-up buying and selling new stock (53-game-text.md, "The Merchant's pop-up"). */
export const POPUP_CRATE = 'DROP HERE TO SELL';
export const popupSoldWords = (caps: number) => `SOLD FOR ${caps} CAP${caps === 1 ? '' : 'S'}`;
// A free one (Knows a Guy; 58, section 2): FREE in place of the caps (Claude's words).
export const popupRestockLabel = (caps: number) =>
  caps > 0 ? `NEW STOCK · ${caps} CAPS` : 'NEW STOCK · FREE';
export const popupRerollTip = (caps: number) =>
  caps > 0
    ? `Swap this one for something new: ${caps} cap${caps === 1 ? '' : 's'}.`
    : 'Swap this one for something new: free.';
export const POPUP_POOR = 'Not enough caps.';

const WANTS_WORD: Record<TraderTrade['wants'], string> = {
  tool: 'TOOL',
  food: 'FOOD',
  clothes: 'CLOTHES',
};

/** What a trade wants: ANY 1 CLOTHES / BAG OR WORN. */
export const wantsWords = (trade: TraderTrade): { what: string; from: string } => ({
  what: `ANY 1 ${WANTS_WORD[trade.wants]}`,
  from: trade.wants === 'clothes' ? 'BAG OR WORN' : 'FROM A BAG',
});

/** The trade card's button, after an item is picked: GIVE FLANNEL FOR TENT. */
export const giveWords = (yours: string, theirs: string): string =>
  `GIVE ${yours.toUpperCase()} FOR ${theirs.toUpperCase()}`;

/** A made trade's button: MOM TRADED. */
export const tradedWords = (name: string): string => `${name.toUpperCase()} TRADED`;

/** How many trades are still open. */
export const tradesLeft = (shop: Trader): number => shop.trades.filter((t) => !t.traded).length;

/** A shop's big icon on its tile (section 4). */
export interface ShopIconLook {
  kind: 'merchant' | 'trader';
  /** The awning band: the ranger's color, or the Trader's teal. */
  band: string;
  /** The glyph: the band's color, darker. */
  ink: string;
  tip: string;
  tip2: string;
  /** The Trader is all traded out: the icon greys. */
  empty?: true;
}

const TRADER_TEAL = '#2F7F70';
const MERCHANT_RED = '#C8403A';

/** A color, darker: each channel times `by`. */
export function shade(hex: string, by = 0.7): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * by));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** The tooltip's two lines, and the look, of the shop icon on this tile (none without a shop feature). */
export function shopIconOf(section: Pick<Section, 'popup'>, tile: Tile): ShopIconLook | null {
  if (tile.feature === 'merchant') {
    const here = popupOn(section, tile.id);
    const band = here?.theme.popup.color ?? MERCHANT_RED;
    return {
      kind: 'merchant',
      band,
      ink: shade(band),
      tip: here ? `Merchant: ${here.theme.popup.name}` : 'Merchant',
      tip2: here
        ? `${here.theme.shopkeeper.name.toUpperCase()} · HERE THROUGH DAY ${here.popup.until}`
        : 'BUY ITEMS FOR CAPS',
    };
  }
  if (tile.feature === 'trader') {
    const shop = tile.shop?.kind === 'trader' ? tile.shop : null;
    const total = shop?.trades.length ?? 3;
    const left = shop ? tradesLeft(shop) : total;
    return {
      kind: 'trader',
      band: TRADER_TEAL,
      ink: shade(TRADER_TEAL, 0.77),
      tip: 'Traveling Trader',
      tip2: left
        ? `${left} OF ${total} ${total === 1 ? 'TRADE' : 'TRADES'} LEFT`
        : TRADER_EMPTY.toUpperCase(),
      ...(left ? {} : { empty: true as const }),
    };
  }
  return null;
}

/** The turn panel's Merchant or Trader button: what the tile icon's tooltip says. */
export function shopButtonTip(state: Pick<GameState, 'section'>, tile: Tile): string {
  const look = shopIconOf(state.section, tile);
  return look ? `Visit the ${look.tip} · ${look.tip2} (free)` : 'Visit (free)';
}

/** A trade's item, for its card: its name, its tier and its Quality pips. */
export function tradeItem(trade: TraderTrade): { name: string; tier: number; quality?: number } {
  const def = ITEMS[trade.item.itemId];
  return {
    name: def?.name ?? 'Item',
    tier: def?.tier ?? 1,
    ...(trade.item.quality ? { quality: trade.item.quality } : {}),
  };
}

/**
 * Where the pop-up's ranger stands (section 2.1): their station portrait at
 * about 0.85× their station size, grown from the bottom right like the
 * station's (feet at the table, right edge put), in the window's pixels.
 */
const KEEPER = { scale: 0.85, right: 1080, bottom: 468 };
/** The bubble's right edge stays this far left of the ranger, and it's never narrower than this. */
const BUBBLE = { left: 400, gap: 20, minWidth: 360 };

export function popupKeeperBox(scale: number): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const { width, height } = BALANCE.ui.overhaul.station.keeper;
  const w = Math.round(width * scale * KEEPER.scale);
  const h = Math.round(height * scale * KEEPER.scale);
  return { left: KEEPER.right - w, top: KEEPER.bottom - h, width: w, height: h };
}

export function popupBubbleBox(scale: number): { left: number; width: number } {
  const right = popupKeeperBox(scale).left - BUBBLE.gap;
  const left = Math.min(BUBBLE.left, right - BUBBLE.minWidth);
  return { left, width: right - left };
}

/** The sign's name size: long names step down so they fit on the plank. */
export const signSize = (name: string): 'l' | 'm' | 's' =>
  name.length <= 16 ? 'l' : name.length <= 24 ? 'm' : 's';

const NO_ICONS: readonly ShopIconLook[] = [];

/** The shop icons in a tile's row: its Merchant's pop-up or its Trader (a tile has one at most). */
export function shopIcons(section: Pick<Section, 'popup'>, tile: Tile): readonly ShopIconLook[] {
  const look = shopIconOf(section, tile);
  return look ? [look] : NO_ICONS;
}

/**
 * Who keeps the shop on this tile, for the Art gallery's RANGERS
 * (76-daily-paths-geocache-and-gallery.md, section 5.6): a pop-up Merchant's
 * station theme, or the Traveling Trader. Null with no shop.
 */
export function shopRanger(
  section: Pick<Section, 'popup' | 'tiles'>,
  tileId: TileId,
): string | null {
  const shop = section.tiles[tileId]?.shop;
  if (!shop) return null;
  if (shop.kind === 'trader') return TRADER_ID;
  return popupOn(section, tileId)?.theme.id ?? null;
}
