/**
 * Opening a ranger station and stocking it (docs/design/06-ranger-stations.md,
 * "Stock each visit" and "The stations"). All of it from the seeded RNG.
 *
 * - The theme: a random one not used yet this run (the two Rocco shops are
 *   separate themes, so both can come up).
 * - Items: 6 at the first station, +1 at each later one, at most 10. Each slot
 *   has an 8% chance to be a trinket; otherwise the first 4 come from the
 *   theme's focus and the rest from anything. Featured items are 3× as likely,
 *   and the tier is rolled by biome, except that the first slots roll one tier
 *   above it until [3] items are (51-past-hikes-pop-up-shops-and-trail-signs.md,
 *   section 5). Every shop item has Quality 3 to 5.
 * - Rocco's "Borrowed" Boutique stocks the party's used-or-lost items first.
 * - Rocco's Random Resale sells everything face-down.
 * - Blueprints for sale, free temporary ones for the Workbench, resource
 *   bundles, one shared special, and this visit's market.
 * - The next section is made now, so Preview Next Trail can show it.
 */
import { BALANCE } from '../../config/balance';
import { ITEMS, offeredItems, type ItemsView } from '../../content/items';
import { RESOURCES } from '../../content/resources';
import { STATION_THEME_BY_ID, STATION_THEMES } from '../../content/stations';
import { marketHighExtra, type ItemDef } from '../effects';
import { makeItem, qualityOf } from '../items/make';
import { hasQuality, type Quality } from '../items/quality';
import { hashText, pick, roll, seedRng, shuffle, weightedPick } from '../rng';
import { generateSection } from '../trail/generate';
import { biomeStage } from '../areas';
import type {
  BlueprintOffer,
  BundleOffer,
  GameState,
  ItemId,
  ItemOffer,
  ResourceId,
  SpecialOffer,
  StationSpecialId,
  StationVisit,
} from '../types';
import { blueprintPrice, itemPrice, shopPrice } from './prices';
import type { StationFocus, StationTheme } from './types';
import { biomeOfSection, runBiomes, sectionShape } from '../run';
import { customTwist } from '../custom';
import { redrawForecast } from '../weather';

const S = BALANCE.station;

/** The resource packs Rocco's Random Resale can put in its bundles. */
const PACKS: readonly ItemId[] = [
  'forestPack',
  'wildlifePack',
  'riverPack',
  'mountainPack',
  'resourcePack',
];

/** Item cards at this station (1 is the first checkpoint). */
export function stationItemCount(checkpoint: number): number {
  return Math.min(S.items.max, S.items.base + S.items.step * Math.max(0, checkpoint - 1));
}

/** A random theme not used yet this run (or the debug panel's pick). */
function pickTheme(state: GameState): StationTheme {
  const forced = state.debugNextTheme;
  delete state.debugNextTheme;
  if (forced && STATION_THEME_BY_ID[forced]) return STATION_THEME_BY_ID[forced];
  const used = new Set(state.stationThemes ?? []);
  const left = STATION_THEMES.filter((t) => !used.has(t.id));
  return pick(state.rng, left.length ? left : STATION_THEMES);
}

/**
 * Every station sells from the doc's tables; Puked Nuggets only where featured
 * (Chef Bear). Never Tier V or an item that isn't sold.
 */
const sellable = (theme: StationTheme, state?: ItemsView) =>
  // A Custom hike's items switched off are never sold (56, section 9.6).
  offeredItems(state).filter(
    (d) =>
      (!d.notFound || theme.featured.includes(d.id)) &&
      !d.notSold &&
      d.tier <= BALANCE.items.craft.maxTier,
  );

/** The items a focus (or a blueprint pool) stands for. Trinkets only come from the trinket chance. */
export function poolOf(theme: StationTheme, focus: StationFocus, state?: ItemsView): ItemDef[] {
  const all = sellable(theme, state).filter((d) => d.type !== 'trinket');
  if ('type' in focus) return all.filter((d) => d.type === focus.type);
  if ('items' in focus) return all.filter((d) => focus.items.includes(d.id));
  return all;
}

/**
 * What the biome's place in the hike is read from: the section, or the area
 * reached on a one-biome trail (without a run's biomes, the classic three).
 */
type StageView = Pick<GameState, 'sectionIndex'> & Partial<Pick<GameState, 'runBiomes' | 'stage'>>;
const stageOf = (state: StageView): number =>
  state.runBiomes ? biomeStage({ ...state, runBiomes: state.runBiomes }) : state.sectionIndex;

/**
 * The biome's tier weights for this section (the one a station ends): its
 * shops' and its finds' (37-item-tiers.md, section 2). On a one-biome trail
 * the area reached stands in for the biome (`biomeStage`; 56, section 18.2),
 * so Black Diamond's The Blaze rolls as a third biome did.
 */
export const biomeTierWeights = (state: StageView) =>
  S.tierWeights[Math.min(stageOf(state), S.tierWeights.length - 1)] ?? { 1: 1 };
const tierWeights = biomeTierWeights;

/**
 * The biome's main tier, its heaviest in the tier weights: Biome 1 is Tier
 * I, Biome 2 Tier II, Biome 3 Tier III.
 */
export function biomeTier(state: StageView): number {
  const [main] = Object.entries(tierWeights(state)).reduce((a, b) => (b[1] > a[1] ? b : a));
  return Number(main);
}

/**
 * One tier over the biome's main tier, never past the highest tier shops
 * sell (51-past-hikes-pop-up-shops-and-trail-signs.md, section 5).
 */
export const aboveTier = (state: StageView): number =>
  Math.min(BALANCE.items.craft.maxTier, biomeTier(state) + 1);

/** Weighted by featured or favored, as every shop pick is. */
const pickFavored = (state: GameState, choices: readonly ItemDef[], favored: readonly ItemId[]) =>
  weightedPick(
    state.rng,
    choices.map((d) => ({ item: d.id, weight: favored.includes(d.id) ? S.featuredWeight : 1 })),
  );

/**
 * One item from a pool: a tier rolled by biome (falling back to the biome's
 * other tiers, then any), featured or favored items more likely, no repeats
 * while others are left.
 *
 * With `above`, it's rolled above the biome's tier (51, section 5): that
 * tier, or the nearest tier below it that still beats the biome's, else as
 * usual.
 */
export function pickFrom(
  state: GameState,
  pool: readonly ItemDef[],
  favored: readonly ItemId[],
  taken: ReadonlySet<ItemId>,
  above = false,
): ItemId | undefined {
  if (above) {
    const fresh = pool.filter((d) => !taken.has(d.id));
    for (let t = aboveTier(state); t > biomeTier(state); t--) {
      const at = fresh.filter((d) => d.tier === t);
      if (at.length) return pickFavored(state, at, favored);
    }
  }
  const weights = tierWeights(state);
  const tier = weightedPick(
    state.rng,
    Object.entries(weights).map(([t, w]) => ({ item: Number(t), weight: w })),
  );
  const fresh = pool.filter((d) => !taken.has(d.id));
  const choices = [
    fresh.filter((d) => d.tier === tier),
    fresh.filter((d) => (weights[d.tier] ?? 0) > 0),
    fresh,
    [...pool],
  ].find((c) => c.length);
  if (!choices) return undefined;
  return pickFavored(state, choices, favored);
}

/** Rocco's log: all of it if it fits, otherwise the least used or lost (ties at random). */
export function fromUsedOrLost(state: GameState, slots: number): ItemId[] {
  // Never a Present or a chocolate (only the holiday hikers make them), even from an older log.
  const log = Object.entries(state.usedOrLost ?? {}).filter(
    ([id]) =>
      !!ITEMS[id] &&
      ITEMS[id]?.type !== 'present' &&
      !ITEMS[id]?.notSold &&
      !state.custom?.itemsOff.includes(id),
  );
  // Shuffled first, so the stable sort breaks ties at random.
  const order = shuffle(state.rng, log).sort((a, b) => a[1] - b[1]);
  return order.slice(0, slots).map(([id]) => id);
}

/** Shop Quality: the plain curve, the same at every station (Luck doesn't change it). */
function shopQuality(state: GameState): Quality {
  return weightedPick(
    state.rng,
    S.qualityOdds.map((weight, i) => ({ item: (i + 1) as Quality, weight })),
  );
}

/** A fresh shop copy: the plain Quality curve, full uses, bites or durability. */
export function makeShopItem(state: GameState, itemId: ItemId) {
  const def = ITEMS[itemId];
  const quality = def && hasQuality(def) ? shopQuality(state) : undefined;
  return makeItem(state, itemId, { prefix: 'shop', ...(quality ? { quality } : {}) });
}

/** A shop copy of an item on sale: face-down at Rocco's Random Resale. */
export function stockItem(
  state: GameState,
  theme: StationTheme,
  itemId: ItemId,
  id: string,
): ItemOffer {
  const item = makeShopItem(state, itemId);
  // A Mystery Item costs its tier's Quality 3 price, whatever is inside.
  const base = theme.mystery ? itemPrice(itemId, 3) : itemPrice(itemId, qualityOf(item));
  const price = shopPrice(state, base);
  return { kind: 'item', id, item, price, ...(theme.mystery ? { hidden: true } : {}) };
}

function rollItems(state: GameState, theme: StationTheme, checkpoint: number): ItemOffer[] {
  const count = stationItemCount(checkpoint);
  const boutique = 'usedOrLost' in theme.focus;
  const fixed = boutique ? fromUsedOrLost(state, count) : [];
  const focus = poolOf(theme, theme.focus, state);
  const anything = poolOf(theme, { any: true }, state);
  const trinkets = sellable(theme, state).filter((d) => d.type === 'trinket');
  const taken = new Set<ItemId>(fixed);
  const out: ItemOffer[] = [];
  // Above the biome's tier: the first slots roll there until enough are (51, section 5).
  let above = 0;
  const canRise = aboveTier(state) > biomeTier(state);
  for (let i = 0; i < count; i++) {
    let itemId = fixed[i];
    // The last slots still owed above the biome's tier aren't given to a trinket.
    const owed = canRise ? Math.max(0, S.aboveTier.station - above) : 0;
    // The 8% trinket chance only applies to slots the log doesn't fill.
    if (!itemId && count - i > owed && roll(state.rng, S.trinketChance)) {
      itemId = pickFrom(state, trinkets, theme.favoredTrinkets ?? [], taken);
    } else if (!itemId) {
      const fromFocus = !boutique && i < S.focusSlots;
      const up = above < S.aboveTier.station;
      itemId = pickFrom(state, fromFocus ? focus : anything, theme.featured, taken, up);
    }
    if (!itemId) continue;
    taken.add(itemId);
    if (isAboveTier(state, itemId)) above++;
    out.push(stockItem(state, theme, itemId, `item-${i}`));
  }
  return out;
}

/** An item over the biome's main tier: its tag gets the gold TIER {n} ↑. */
export const isAboveTier = (state: StageView, itemId: ItemId): boolean =>
  (ITEMS[itemId]?.tier ?? 0) > biomeTier(state);

export function rollBlueprints(
  state: GameState,
  theme: StationTheme,
  count: number,
  not: ReadonlySet<ItemId>,
): ItemId[] {
  const pool = poolOf(theme, theme.blueprints, state).filter((d) => !!d.recipe && !not.has(d.id));
  const taken = new Set<ItemId>();
  for (let i = 0; i < count; i++) {
    const id = pickFrom(state, pool, [], taken);
    if (!id || taken.has(id)) break;
    taken.add(id);
  }
  return [...taken];
}

/** The resource bundles: each a different resource (44-phase-12g.md, section 9.2), or a pack at Rocco's. */
function rollBundles(state: GameState, theme: StationTheme): BundleOffer[] {
  const count = theme.bundles?.count ?? S.bundles;
  const resources = shuffle(state.rng, RESOURCES).map((r) => r.id);
  return Array.from({ length: count }, (_, i) =>
    makeBundle(state, theme, `bundle-${i}`, resources[i % resources.length] ?? 'wood'),
  );
}

/** One bundle of a resource, or (sometimes, at Rocco's) a resource pack. */
export function makeBundle(
  state: GameState,
  theme: StationTheme,
  id: string,
  resource: ResourceId,
): BundleOffer {
  // A Custom hike's packs switched off aren't sold (56, section 9.6).
  const packs = PACKS.filter((p) => !state.custom?.itemsOff.includes(p));
  if (theme.bundles?.packs && packs.length && roll(state.rng, S.packChance)) {
    const item = makeItem(state, pick(state.rng, packs), { prefix: 'shop' });
    return { kind: 'bundle', id, item, price: shopPrice(state, S.bundlePrice) };
  }
  return {
    kind: 'bundle',
    id,
    resource,
    count: S.bundleSize,
    price: shopPrice(state, S.bundlePrice),
  };
}

function rollSpecial(state: GameState): SpecialOffer | undefined {
  const ids = Object.keys(S.specials) as StationSpecialId[];
  if (!ids.length) return undefined;
  const special = pick(state.rng, ids);
  return {
    kind: 'special',
    id: 'special',
    special,
    price: shopPrice(state, S.specials[special] ?? 0),
  };
}

/**
 * This visit's market: 4 resources sell for ×2 and 4 others for ×½, and the
 * ×2 list is longer with Supply and Demand II in the party (55, section 30).
 * When Insider Trading looked ahead this section, it's the market it saw.
 */
function rollMarket(state: GameState): StationVisit['market'] {
  const extra = marketHighExtra(state);
  if (state.nextMarket?.section === state.sectionIndex) {
    return marketFrom(state.nextMarket.order, extra);
  }
  const ids = shuffle(
    state.rng,
    RESOURCES.map((r) => r.id),
  );
  return marketFrom(ids, extra);
}

/**
 * A market from its resources in order: the first ones in demand, the next
 * ones not wanted, then any more in demand after those.
 */
export function marketFrom(order: readonly ResourceId[], extra: number): StationVisit['market'] {
  const { high, low } = S.market;
  return {
    high: [...order.slice(0, high), ...order.slice(high + low, high + low + extra)],
    low: order.slice(high, high + low),
  };
}

/**
 * The next station's market, ahead of time (Insider Trading; 55, section
 * 30): rolled from the hike's seed and this section, so it's the same
 * whenever it's looked at, and nothing else in the hike changes for it.
 */
export function nextMarketOrder(state: GameState): ResourceId[] {
  if (state.nextMarket?.section === state.sectionIndex) return [...state.nextMarket.order];
  const rng = seedRng(hashText(`${state.seed}|${state.sectionIndex}|market`));
  return shuffle(
    rng,
    RESOURCES.map((r) => r.id),
  );
}

/** What the next station will want, as the party stands now (its ×2 list). */
export const nextInDemand = (state: GameState): ResourceId[] =>
  marketFrom(nextMarketOrder(state), marketHighExtra(state)).high;

/** The next station's in-demand resources Insider Trading has shown so far. */
export function knownInDemand(state: GameState): ResourceId[] {
  const shown = state.nextMarket?.section === state.sectionIndex ? state.nextMarket.shown : 0;
  return shown > 0 ? nextInDemand(state).slice(0, shown) : [];
}

/**
 * Shows one more of them (Insider Trading): the market is kept from now on,
 * so the station opens with it. The one shown, or none when all are known.
 */
export function showNextInDemand(state: GameState): ResourceId | undefined {
  const all = nextInDemand(state);
  const shown = knownInDemand(state).length;
  const next = all[shown];
  if (!next) return undefined;
  state.nextMarket = {
    section: state.sectionIndex,
    order: nextMarketOrder(state),
    shown: shown + 1,
  };
  return next;
}

/** Everything on the counter, rolled fresh (a new visit, or the debug panel's reroll). */
export function rollStock(
  state: GameState,
  theme: StationTheme,
  checkpoint: number,
): Pick<
  StationVisit,
  'items' | 'blueprints' | 'bundles' | 'special' | 'market' | 'tempBlueprints'
> {
  // Custom's Closed Shops (56, section 9.7): nothing for sale; the Workbench's
  // free blueprints and the market (selling) stay.
  if (customTwist(state, 'closedShops')) {
    const tempBlueprints = rollBlueprints(state, theme, S.tempBlueprints, new Set());
    return { items: [], blueprints: [], bundles: [], market: rollMarket(state), tempBlueprints };
  }
  const items = rollItems(state, theme, checkpoint);
  const forSale = rollBlueprints(state, theme, S.blueprints, new Set());
  const blueprints = forSale.map((itemId, i): BlueprintOffer => ({
    kind: 'blueprint',
    id: `blueprint-${i}`,
    itemId,
    price: shopPrice(state, blueprintPrice(itemId)),
    ...(theme.mystery ? { hidden: true } : {}),
  }));
  const tempBlueprints = rollBlueprints(state, theme, S.tempBlueprints, new Set(forSale));
  const bundles = rollBundles(state, theme);
  const special = rollSpecial(state);
  const market = rollMarket(state);
  return { items, blueprints, bundles, ...(special ? { special } : {}), market, tempBlueprints };
}

/** Everyone is in: this checkpoint's station, with the next section made ahead of time. */
export function openStation(state: GameState): StationVisit {
  const checkpoint = state.sectionIndex + 1;
  const theme = pickTheme(state);
  state.stationThemes = [...(state.stationThemes ?? []), theme.id];
  // This biome's Wonder is used: the next one gets a different one.
  const wonder = Object.values(state.section.tiles).find((t) => t.wonder)?.wonder?.id;
  if (wonder && !(state.usedWonders ?? []).includes(wonder)) {
    state.usedWonders = [...(state.usedWonders ?? []), wonder];
  }
  const nextIndex = state.sectionIndex + 1;
  const nextBiome = biomeOfSection(state, nextIndex);
  // The station's forecast is the next biome's (43-phase-12f.md, section 5).
  redrawForecast(state, nextBiome);
  const next = generateSection(state.rng, {
    biome: nextBiome,
    // Tiers go by the biome's place in the hike (54, section 3.1).
    tier: Math.min(nextIndex + 1, runBiomes(state).length),
    usedWonders: state.usedWonders ?? [],
    ...sectionShape(state),
  });
  const stock = rollStock(state, theme, checkpoint);
  // The market Insider Trading looked at is used now; it's done with.
  delete state.nextMarket;
  return { checkpoint, themeId: theme.id, ...stock, next };
}

/** The station's theme. */
export const stationTheme = (state: GameState): StationTheme | undefined =>
  state.station ? STATION_THEME_BY_ID[state.station.themeId] : undefined;
