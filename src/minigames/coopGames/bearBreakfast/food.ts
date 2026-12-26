/**
 * Bear Breakfast's food (docs/design/98-new-games.md, section 7.2): what's in
 * the crates, what chopping and cooking make of it, and the dishes. Pure.
 */
import { BALANCE } from '../../../config/balance';
import type { Tier } from '../../types';

/** What the pantry's crates hold. */
export type Raw = 'fish' | 'berries' | 'honey' | 'bread' | 'egg' | 'batter';
/** What goes on a plate. */
export type Ready = 'cutBerries' | 'cookedFish' | 'friedEgg' | 'toast' | 'pancakes' | 'honey';
export type Food = Raw | Ready | 'cutFish' | 'burnt';

/** Chopping makes this of it. */
export const CHOPS: Readonly<Partial<Record<Food, Food>>> = {
  fish: 'cutFish',
  berries: 'cutBerries',
};
/** The pan makes this of it. */
export const COOKS: Readonly<Partial<Record<Food, Food>>> = {
  cutFish: 'cookedFish',
  egg: 'friedEgg',
  bread: 'toast',
  batter: 'pancakes',
};
/** Where each ready food starts. */
export const FROM: Readonly<Record<Ready, Raw>> = {
  cutBerries: 'berries',
  cookedFish: 'fish',
  friedEgg: 'egg',
  toast: 'bread',
  pancakes: 'batter',
  honey: 'honey',
};
const READY: ReadonlySet<Food> = new Set(Object.keys(FROM) as Ready[]);
export const isReady = (food: Food): food is Ready => READY.has(food);

/** What it ends up as, chopped and cooked. */
export function becomes(food: Food): Ready | null {
  let now: Food = food;
  while (!isReady(now)) {
    const next: Food | undefined = CHOPS[now] ?? COOKS[now];
    if (!next) return null;
    now = next;
  }
  return now;
}

/** Its name on the screen (98-game-text.md, section 8.2). */
export const FOOD_NAMES: Readonly<Record<Food, string>> = {
  fish: 'FISH',
  cutFish: 'FISH',
  cookedFish: 'FISH',
  berries: 'BERRIES',
  cutBerries: 'BERRIES',
  honey: 'HONEY',
  bread: 'BREAD',
  toast: 'TOAST',
  egg: 'EGG',
  friedEgg: 'EGG',
  batter: 'BATTER',
  pancakes: 'PANCAKES',
  burnt: 'BURNT',
};

export type DishId =
  | 'berryBowl'
  | 'grilledFish'
  | 'fishBerries'
  | 'honeyToast'
  | 'friedEgg'
  | 'pancakes'
  | 'bigBreakfast';

export interface Dish {
  name: string;
  /** What goes on the plate. */
  foods: readonly Ready[];
  /** The first tier a bear asks for it. */
  from: Tier;
}
export const DISHES: Readonly<Record<DishId, Dish>> = {
  berryBowl: { name: 'BERRY BOWL', foods: ['cutBerries'], from: 1 },
  grilledFish: { name: 'GRILLED FISH', foods: ['cookedFish'], from: 1 },
  fishBerries: { name: 'FISH AND BERRIES', foods: ['cookedFish', 'cutBerries'], from: 2 },
  honeyToast: { name: 'HONEY TOAST', foods: ['toast', 'honey'], from: 2 },
  friedEgg: { name: 'FRIED EGG', foods: ['friedEgg'], from: 2 },
  pancakes: { name: 'PANCAKES', foods: ['pancakes', 'cutBerries', 'honey'], from: 3 },
  bigBreakfast: { name: 'BIG BREAKFAST', foods: ['friedEgg', 'toast', 'cookedFish'], from: 3 },
};
export const DISH_IDS = Object.keys(DISHES) as DishId[];

/** What bears ask for at this tier. */
export const dishesFor = (tier: Tier): DishId[] => DISH_IDS.filter((id) => DISHES[id].from <= tier);
/** The crates that are open at this tier: what its dishes need. */
export const cratesFor = (tier: Tier): ReadonlySet<Raw> =>
  new Set(dishesFor(tier).flatMap((id) => DISHES[id].foods.map((f) => FROM[f])));

/** The most foods a plate holds: the biggest dish's. */
export const PLATE_ROOM = Math.max(...DISH_IDS.map((id) => DISHES[id].foods.length));

/** Exactly this dish, whatever order it went on in. */
export const isDish = (foods: readonly Food[], dish: DishId): boolean =>
  foods.length === DISHES[dish].foods.length && DISHES[dish].foods.every((f) => foods.includes(f));

/** Its tier's numbers. */
export const tierOf = (tier: Tier) => BALANCE.coopGames.bearBreakfast.tiers[tier];
