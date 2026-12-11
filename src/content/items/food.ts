/**
 * Food (docs/design/37-item-tiers.md, section 9; 03-items.md before it):
 * eaten as a free action, one bite at a time. Food gives Appetite and drinks
 * give Energy (Wyatt); bites change with Quality for most foods. Bracketed
 * first guesses are in BALANCE.itemNumbers. Quality 1 food is worse: plain food gets a chance of a negative
 * condition (usually Food Poisoning for 1 day), and food with a good extra
 * loses it. Both are values here, so the card shows them only at Quality 1:
 * a `poison` of 25 at Quality 1 and 0 above it, an extra of 0 at Quality 1.
 * Each food's `onEat` is what a bite does (src/engine/actions/eat.ts).
 */
import type { EatContext, ItemDef } from '../../engine/effects';
import { changeFoodAppetite } from '../../engine/items/foodChange';
import { NUM, each, item, q, qn, qnCost } from './build';

/**
 * Only these foods are switched on for now (Phase 10.6, 08-overhaul-plan.md).
 * Every other food has `enabled: false`: out of crafting, scavenging, shops,
 * rewards and starting kits, but one already in a pack still works. Puked
 * Nuggets stay (only the Nugget Puker makes them).
 */
export const FOODS_ON: readonly string[] = [
  'trailMix',
  'costcoSample',
  'dogFood',
  'mysteryMeat',
  'smores',
  'jerky',
  'fishAndChips',
  'rotisserieChicken',
  'dinTaiFung',
  // The drinks (29-core-loop.md, section 3).
  'coffee',
  'sevenUp',
  'citroDrink',
  'wine',
  'pinaColada',
  'venteCoffeeMisto',
  // Switched back on in Phase 12c (37-item-tiers.md, section 7).
  'khachapuri',
  'pelmeni',
  'butterfinger',
  'dillRolls',
  'popcorn',
  'meatballSoup',
  'oldSpaghettiFactory',
  'pumpkinPie',
  'smokedSalmon',
  'energyDrink',
  'cheeseSouffle',
  // New drinks in Phase 12c (their names are placeholders until Wyatt names them).
  'caprisun',
  'creekWater',
  'lacroix',
  'waterBottle',
  'hotCocoa',
  'thermos',
  'punchBowl',
];
const STAYS_ON = new Set([...FOODS_ON, 'pukedNuggets']);

const food = (def: Omit<Parameters<typeof item>[0], 'type'>): ItemDef => ({
  ...item({ ...def, type: 'food' }),
  ...(STAYS_ON.has(def.id) ? {} : { enabled: false as const }),
});

/**
 * Drinks restore Energy, food restores Appetite (Wyatt; 29-core-loop.md,
 * section 3). A drink is still food: it's sipped like a bite.
 */
const drink = (def: Omit<Parameters<typeof item>[0], 'type'>): ItemDef => ({
  ...food(def),
  drink: true,
});

/**
 * The same number at every Quality: a food's printed Appetite, as a value so
 * the card can show it changed (59, section 16).
 */
const same = (n: number) => q(n, n, n, n, n);

/** A chance of Food Poisoning at Quality 1 only. */
const poisonAtQ1 = (pct: number) => q(pct, 0, 0, 0, 0);
const POISON = '[ A {poison}% chance of Food Poisoning.]';

/** Quality 1's chance of Food Poisoning for 1 day. */
const poison = (e: EatContext) => {
  if (e.chance(e.v('poison'))) e.condition('foodPoisoning', 1, 'days');
};

/**
 * TODO(wyatt): how long food's random positive conditions last when the card
 * doesn't say (Chocolate Rose, Advent Calendar, Smoked Salmon): 1 day for now.
 */
const POSITIVE_DAYS = 1;

/** Quality 1 food loses its good extra (0 at Quality 1, the rest as given). */
const lose1 = (v: readonly number[]): [number, number, number, number, number] => [
  0,
  v[1] ?? 0,
  v[2] ?? 0,
  v[3] ?? 0,
  v[4] ?? 0,
];

/** Ranges rolled fresh each bite or sip ("[[1–4]]"). */
const CREEK = each(NUM.creekWater?.energyEach);
const MYSTERY = each(NUM.mysteryMeat?.appetiteEach);
const VENTE_E = each(NUM.venteCoffeeMisto?.energyEach);
const VENTE_M = each(NUM.venteCoffeeMisto?.moraleEach);

export const FOOD: readonly ItemDef[] = [
  food({
    id: 'pelmeni',
    name: 'Pelmeni',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 1,
    bites: qn(NUM.pelmeni?.bites),
    values: { appetite: same(1), poison: poisonAtQ1(25) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Meat 2, Grass 1, Salt 1',
  }),
  food({
    id: 'khachapuri',
    name: 'Khachapuri',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 1,
    bites: qn(NUM.khachapuri?.bites),
    values: { appetite: qn(NUM.khachapuri?.appetite), poison: poisonAtQ1(25) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Grass 2, Meat 1, Oil 1, Salt 1, any 1',
  }),
  food({
    id: 'dinTaiFung',
    name: 'Din Tai Fung',
    onEat: (e) => {
      e.appetite(e.bitesLeft);
      poison(e);
    },
    tier: 4,
    bites: qn(NUM.dinTaiFung?.bites),
    values: { poison: poisonAtQ1(20) },
    text: `Appetite equal to the bites left, counting this one.${POISON}`,
    recipe: 'Meat 2, Grass 2, Fish 1, Mushroom 1, Salt 1, any 1',
  }),
  food({
    id: 'popcorn',
    name: 'Popcorn',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.stat('morale', e.v('morale'));
    },
    tier: 2,
    bites: qn(NUM.popcorn?.bites),
    values: { appetite: same(1), morale: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite[, +{morale} Morale].',
    recipe: 'Grass 2, Oil 1, Salt 1',
  }),
  food({
    id: 'stinkyFeetPopcorn',
    name: 'Stinky Feet Popcorn',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.stat('morale', e.v('morale'));
      // TODO(wyatt): how long Nauseous lasts (1 day for now).
      if (e.chance(e.v('nauseous'))) e.condition('nauseous', 1, 'days');
    },
    tier: 2,
    bites: 1,
    values: { appetite: same(1), morale: q(0, 2, 2, 2, 3), nauseous: q(25, 0, 0, 0, 0) },
    text: '+{appetite} Appetite[, +{morale} Morale].[ A {nauseous}% chance of Nauseous.]',
    recipe: 'Grass 2, Oil 1, Salt 1, Mushroom 1',
  }),
  drink({
    id: 'coffee',
    name: 'Coffee',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.condition('energized', e.v('phases'), 'phases');
    },
    tier: 1,
    bites: qn(NUM.coffee?.bites),
    values: { energy: qn(NUM.coffee?.energy), phases: q(0, 1, 1, 1, 2) },
    text: '+{energy} Energy[, Energized for {phases} phase{phases:s}].',
    recipe: 'Grass 2, Clay 1, any 1',
  }),
  food({
    id: 'butterfinger',
    name: 'Butterfinger',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      // The first bite only (54, section 1).
      if (!e.firstOfCard) return;
      e.condition('lucky', e.v('phases'), 'phases');
      e.condition('butterfingers', e.v('butterfingers'), 'phases');
    },
    // Tier II → I in the food audit (54, section 1).
    tier: 1,
    bites: qn(NUM.butterfinger?.bites),
    remembersEaters: true,
    values: {
      appetite: qn(NUM.butterfinger?.appetite),
      phases: lose1(qn(NUM.butterfinger?.lucky)),
      butterfingers: q(1, 1, 0, 0, 0),
    },
    text: '+{appetite} Appetite.[phases? First bite: Lucky for {phases} phase{phases:s}.][butterfingers? Also Butterfingers for {butterfingers} phase.]',
    recipe: 'Grass 1, Oil 1, Salt 1, any 1',
  }),
  food({
    id: 'hotlipsPizzaStick',
    name: 'Hotlips Pizza Stick',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 2,
    bites: 1,
    values: { appetite: q(2, 3, 3, 3, 4), poison: poisonAtQ1(30) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Grass 2, Meat 1, Salt 1, Oil 1',
  }),
  food({
    id: 'butteredNoodles',
    name: 'Buttered Noodles',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.condition('happy', e.v('happy'), 'phases');
    },
    tier: 2,
    bites: 1,
    values: { appetite: q(1, 2, 2, 2, 3), happy: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite[, Happy for {happy} phase].',
    recipe: 'Grass 2, Oil 1, Salt 1, any 1',
  }),
  drink({
    id: 'sevenUp',
    name: '7-Up',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.cureRandomNegative(e.v('cure'));
    },
    tier: 2,
    bites: qn(NUM.sevenUp?.bites),
    values: { energy: qn(NUM.sevenUp?.energy), cure: q(0, 1, 1, 1, 1) },
    text: '+{energy} Energy[, and remove {cure} random negative condition].',
    recipe: 'Grass 1, Salt 1, Shell 1, any 1',
  }),
  drink({
    // Also from the Gone Fishin’ opportunity.
    id: 'citroDrink',
    name: 'Citro Drink',
    onEat: (e) => {
      e.stat('energy', 2);
      e.condition('energized', e.v('phases'), 'phases', { stacks: 2 });
    },
    tier: 2,
    bites: qn(NUM.citroDrink?.bites),
    values: { phases: lose1(qn(NUM.citroDrink?.phases)) },
    text: '+2 Energy[, 2 stacks of Energized for {phases} phase{phases:s}].',
    recipe: 'Grass 1, Salt 1, Seaweed 1, any 2',
  }),
  food({
    id: 'costcoSample',
    name: 'Costco Sample',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      if (e.chance(e.v('keep'))) e.keepBite();
      if (e.chance(e.v('positive'))) e.randomPositive(1, 1, 'phases');
      poison(e);
    },
    tier: 1,
    bites: qn(NUM.costcoSample?.bites),
    values: {
      appetite: same(1),
      keep: qn(NUM.costcoSample?.keep),
      positive: q(0, 15, 15, 15, 15),
      poison: poisonAtQ1(20),
    },
    text: `+{appetite} Appetite. A {keep}% chance not to use up the bite[, and a {positive}% chance of a random positive condition for 1 phase].${POISON}`,
    recipe: 'Meat 1, Salt 1, any 2',
  }),
  food({
    id: 'dominosPizza',
    name: 'Domino’s Pizza',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 3,
    bites: 1,
    values: { appetite: q(3, 4, 4, 4, 5), poison: poisonAtQ1(30) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Grass 2, Meat 1, Mushroom 1, Salt 1, Oil 1, any 1',
  }),
  food({
    // Reworked (Wyatt): each bite feeds everyone on the tile.
    id: 'rotisserieChicken',
    name: 'Rotisserie Chicken',
    onEat: (e) => {
      for (const h of e.everyoneHere()) e.appetiteFor(h, 3);
      poison(e);
    },
    tier: 4,
    bites: qn(NUM.rotisserieChicken?.bites),
    values: { poison: poisonAtQ1(30) },
    text: `+3 Appetite to every hiker on this tile.${POISON}`,
    recipe: 'Meat 3, Salt 1, Oil 1, Grass 1, any 1',
  }),
  drink({
    id: 'wine',
    name: 'Wine',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.condition(e.chance(e.v('good')) ? 'lucky' : 'unlucky', 1, 'days');
    },
    tier: 2,
    bites: qn(NUM.wine?.bites),
    values: { energy: qn(NUM.wine?.energy), good: qn(NUM.wine?.good) },
    text: '+{energy} Energy, then [Lucky ({good}%) or ]Unlucky for 1 day.',
    recipe: 'Grass 2, Clay 1, any 2',
  }),
  drink({
    id: 'pinaColada',
    name: 'Piña Colada',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.condition(e.chance(e.v('good')) ? 'energized' : 'buzzed', 1, 'days');
    },
    tier: 2,
    bites: qn(NUM.pinaColada?.bites),
    values: { energy: qn(NUM.pinaColada?.energy), good: qn(NUM.pinaColada?.good) },
    text: '+{energy} Energy, then [Energized ({good}%) or ]Buzzed for 1 day.',
    recipe: 'Grass 1, Shell 1, Salt 1, any 2',
  }),
  food({
    id: 'trailMix',
    name: 'Trail Mix',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      if (e.v('lucky')) e.condition('lucky', 1, 'phases', { thisPhase: true });
    },
    tier: 1,
    bites: qn(NUM.trailMix?.bites),
    values: { appetite: same(2), lucky: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite[lucky?, and Lucky this phase].',
    recipe: 'Grass 1, Salt 1, Mushroom 1, any 1',
  }),
  food({
    id: 'cheeseSouffle',
    name: 'Cheese Soufflé',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.condition('full', e.v('full'), 'days');
    },
    tier: 4,
    bites: 1,
    values: {
      appetite: qn(NUM.cheeseSouffle?.appetite),
      // Full for 1 day now (was 3–4 phases); none at Quality 1.
      full: q(0, 1, 1, 1, 1),
    },
    text: '+{appetite} Appetite[full?, Full for 1 day].',
    recipe: 'Meat 1, Oil 1, Grass 1, Salt 1, Mushroom 1, any 2',
  }),
  food({
    id: 'dillRolls',
    name: 'Dill Rolls',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.condition('full', e.v('full'), 'phases');
    },
    tier: 2,
    bites: qn(NUM.dillRolls?.bites),
    values: { appetite: same(2), full: lose1(qn(NUM.dillRolls?.full)) },
    text: '+{appetite} Appetite[ and Full for {full} phase{full:s}].',
    recipe: 'Grass 3, Oil 1, Salt 1',
  }),
  food({
    id: 'chocolateRose',
    name: 'Chocolate Rose',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.randomPositive(e.v('positive'), POSITIVE_DAYS, 'days');
    },
    tier: 3,
    bites: 1,
    values: { appetite: same(1), positive: q(0, 2, 2, 2, 3) },
    text: '+{appetite} Appetite[ and {positive} random positive conditions].',
    recipe: 'Grass 2, Oil 1, any 4',
  }),
  food({
    id: 'dogFood',
    name: 'Dog Food',
    // The number a bite gives this eater (59, section 16: the card colors it).
    appetiteKey: (eater) => (eater.family === 'dog' ? 'dogs' : 'others'),
    onEat: (e) => {
      const dog = e.hiker.family === 'dog';
      e.appetite(dog ? e.v('dogs') : e.v('others'));
      if (!e.firstBite) return;
      if (dog) e.stat('morale', e.v('dogMorale'));
      else e.stat('morale', -1);
    },
    tier: 1,
    bites: 2,
    values: {
      dogs: qn(NUM.dogFood?.dogs),
      others: qn(NUM.dogFood?.others),
      dogMorale: q(0, 1, 1, 1, 1),
    },
    text: 'Dogs: +{dogs} Appetite[, and +{dogMorale} Morale on the first bite]. Anyone else: +{others} Appetite, and −1 Morale on the first bite.',
    recipe: 'Meat 2, Bones 1, any 1',
  }),
  food({
    id: 'pukedNuggets',
    name: 'Puked Nuggets',
    onEat: (e) => e.appetite(e.v('appetite')),
    tier: 1,
    bites: 1,
    fixedQuality: 1,
    values: { appetite: same(1) },
    text: '+{appetite} Appetite.',
    notCrafted: true,
    // Only from the Nugget Puker.
    notFound: true,
    // The ones a Nugget Puker made stay in the bag (58, section 2: keyed off the kind).
    staysWithMaker: true,
  }),
  food({
    id: 'adventCalendar',
    name: 'Advent Calendar',
    oneBiteADay: true,
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      if (e.chance(e.v('positive'))) e.randomPositive(1, POSITIVE_DAYS, 'days');
    },
    tier: 2,
    bites: q(3, 4, 4, 4, 5),
    values: { appetite: q(1, 1, 2, 2, 2), positive: q(0, 25, 25, 25, 25) },
    text: '+{appetite} Appetite[ and a {positive}% chance of a random positive condition]. Only 1 bite a day.',
    recipe: 'Grass 2, Salt 1, Oil 1, any 2',
  }),
  food({
    id: 'oldSpaghettiFactory',
    name: 'Old Spaghetti Factory',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      // Each hiker's first bite of this card (54, section 1): good to pass around.
      if (e.firstForHiker) e.condition('happy', e.v('happy'), 'days');
    },
    tier: 3,
    bites: qn(NUM.oldSpaghettiFactory?.bites),
    remembersEaters: true,
    values: { appetite: qn(NUM.oldSpaghettiFactory?.appetite), happy: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite.[happy? Each hiker’s first bite: Happy for 1 day.]',
    recipe: 'Grass 2, Meat 1, Salt 1, any 1',
  }),
  food({
    id: 'salmon',
    name: 'Salmon',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 2,
    bites: 1,
    values: { appetite: q(2, 3, 3, 3, 4), poison: poisonAtQ1(35) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Fish 3, Salt 1',
  }),
  food({
    id: 'smokedSalmon',
    name: 'Smoked Salmon',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.randomPositive(e.v('positive'), POSITIVE_DAYS, 'days');
    },
    tier: 3,
    bites: qn(NUM.smokedSalmon?.bites),
    values: { appetite: qn(NUM.smokedSalmon?.appetite), positive: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite[positive? and 1 random positive condition].',
    recipe: 'Fish 3, Wood 1, Salt 1, Oil 1',
  }),
  food({
    id: 'talentiIceCream',
    name: 'Talenti Ice Cream',
    onEat: (e) => {
      // TODO(wyatt): how long Sated lasts (1 day for now).
      e.condition('sated', 1, 'days', { stacks: e.v('sated') });
      e.condition('weak', e.v('weak'), 'phases');
    },
    tier: 2,
    bites: 1,
    values: { sated: q(2, 3, 3, 3, 4), weak: q(2, 1, 1, 1, 0) },
    text: '{sated} stacks of Sated[, and Weak for {weak} phase{weak:s}].',
    recipe: 'Salt 2, Grass 1, any 2',
  }),
  food({
    id: 'pumpkinPie',
    name: 'Pumpkin Pie',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      e.condition('motivated', e.v('motivated'), 'days');
    },
    tier: 3,
    bites: qn(NUM.pumpkinPie?.bites),
    values: { appetite: qn(NUM.pumpkinPie?.appetite), motivated: q(0, 1, 1, 1, 1) },
    text: '+{appetite} Appetite[motivated?, and Motivated for 1 day].',
    recipe: 'Grass 2, Mushroom 1, Oil 1, any 1',
  }),
  food({
    id: 'salad',
    name: 'Salad',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 2,
    bites: 1,
    values: { appetite: q(2, 3, 3, 3, 4), poison: poisonAtQ1(30) },
    text: `+{appetite} Appetite.${POISON}`,
    recipe: 'Grass 2, Mushroom 1, Seaweed 1, any 1',
  }),
  drink({
    id: 'energyDrink',
    name: 'Kirkland Energy Drink',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      // Buzzed afterwards only at Quality 1–2 (54, section 1).
      const buzzed = e.v('buzzed');
      if (e.v('energized') > 0) {
        e.condition('energized', 1, 'days', {
          stacks: e.v('energized'),
          ...(buzzed ? { then: { id: 'buzzed', n: buzzed, unit: 'days' as const } } : {}),
        });
      } else if (buzzed) {
        e.condition('buzzed', buzzed, 'days');
      }
    },
    tier: 3,
    bites: qn(NUM.energyDrink?.bites),
    values: {
      energy: qn(NUM.energyDrink?.energy),
      // Stacks of Energized for 1 day; none at Quality 1.
      energized: lose1(qn(NUM.energyDrink?.stacks)),
      buzzed: q(1, 1, 0, 0, 0),
    },
    text: '+{energy} Energy[energized?, and {energized} stacks of Energized for 1 day].[buzzed? Then Buzzed for {buzzed} day{buzzed:s}.]',
    recipe: 'Grass 1, Salt 1, Metal 1, any 2',
  }),
  drink({
    // Full name: Vente Non-Fat Coffee Misto with Sugar-Free Vanilla.
    id: 'venteCoffeeMisto',
    name: 'Vente Coffee Misto',
    onEat: (e) => {
      // Each rolled separately, fresh each sip. Quality 1 loses the Morale.
      e.stat('energy', e.rollY(VENTE_E.lo, VENTE_E.hi));
      if (e.v('morale')) e.stat('morale', e.rollY(VENTE_M.lo, VENTE_M.hi));
    },
    tier: 3,
    bites: 1,
    values: { morale: q(0, 1, 1, 1, 1) },
    text: `+${VENTE_E.lo}–${VENTE_E.hi} Energy[morale? and +${VENTE_M.lo}–${VENTE_M.hi} Morale, each rolled separately].`,
    recipe: 'Grass 2, Clay 2, Salt 1, Oil 1, Mushroom 1, any 2',
  }),
  food({
    id: 'meatballSoup',
    name: 'Meatball Soup',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      // The first bite only (54, section 1): the card remembers it has given it.
      if (!e.firstOfCard) return;
      for (const other of e.otherFood(e.v('others') ? 'tile' : 'own')) {
        changeFoodAppetite(other, 1, 'Meatball Soup');
      }
    },
    tier: 3,
    bites: qn(NUM.meatballSoup?.bites),
    remembersEaters: true,
    values: {
      appetite: qn(NUM.meatballSoup?.appetite),
      others: q(0, 1, 1, 1, 1),
      own: q(1, 0, 0, 0, 0),
    },
    text: '+{appetite} Appetite. First bite: [others?every other food card carried by hikers on this tile][own?every other food card this hiker carries] gives +1 Appetite for good.',
    recipe: 'Meat 2, Mushroom 1, Salt 1, Clay 1',
  }),
  food({
    id: 'mysteryMeat',
    name: 'Mystery Meat',
    onEat: (e) => {
      e.appetite(e.rollY(MYSTERY.lo, MYSTERY.hi));
      if (e.chance(e.v('pct'))) e.randomNegative(e.v('phases'), 'phases');
    },
    tier: 2,
    bites: 1,
    values: { pct: qnCost(NUM.mysteryMeat?.pct), phases: qnCost(NUM.mysteryMeat?.phases) },
    text: `+${MYSTERY.lo}–${MYSTERY.hi} Appetite, and a {pct}% chance of a random negative condition for {phases} phase{phases:s}.`,
    recipe: 'Meat 1, Bones 1, any 2',
  }),
  food({
    id: 'jerky',
    name: 'Jerky',
    keepsValue: true,
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      poison(e);
    },
    tier: 2,
    bites: qn(NUM.jerky?.bites),
    values: { appetite: same(2), poison: poisonAtQ1(20) },
    text: `+{appetite} Appetite. Never loses Appetite value (Flies, night events).${POISON}`,
    recipe: 'Meat 2, Salt 2, any 1',
  }),
  food({
    id: 'smores',
    name: 'S’mores',
    onEat: (e) => {
      e.appetite(e.v('appetite') + (e.night ? e.v('night') : 0));
      if (e.night) e.stat('morale', e.v('morale'));
    },
    tier: 2,
    bites: 2,
    values: { appetite: same(2), night: q(0, 2, 2, 2, 2), morale: q(0, 2, 2, 2, 2) },
    text: '+{appetite} Appetite.[ At night: +{night} more Appetite and +{morale} Morale.]',
    recipe: 'Grass 2, Wood 1, any 1',
  }),
  food({
    id: 'fishAndChips',
    name: 'Fish and Chips',
    onEat: (e) => {
      e.appetite(e.v('appetite'));
      if (e.firstBite) e.stat('morale', e.v('morale'));
      poison(e);
    },
    tier: 2,
    bites: 2,
    values: {
      appetite: qn(NUM.fishAndChips?.appetite),
      morale: q(0, 1, 1, 1, 1),
      poison: poisonAtQ1(25),
    },
    text: `+{appetite} Appetite[, and +{morale} Morale on the first bite].${POISON}`,
    recipe: 'Fish 2, Grass 1, Oil 1, Salt 1',
  }),
  // ── New drinks (Phase 12c). Their names are placeholders until Wyatt names them. ──
  drink({
    id: 'caprisun',
    name: 'Caprisun',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.appetite(e.v('appetite'));
    },
    tier: 1,
    bites: qn(NUM.caprisun?.bites),
    values: { energy: qn(NUM.caprisun?.energy), appetite: qn(NUM.caprisun?.appetite) },
    text: '+{energy} Energy and +{appetite} Appetite.',
    recipe: 'Grass 2, Shell 1, any 1',
  }),
  drink({
    id: 'creekWater',
    name: 'Creek Water',
    onEat: (e) => {
      e.stat('energy', e.rollY(CREEK.lo, CREEK.hi));
      // TODO(wyatt): how long Nauseous lasts (1 day, as Stinky Feet Popcorn's).
      if (e.chance(e.v('nauseous'))) e.condition('nauseous', 1, 'days');
    },
    tier: 1,
    bites: 1,
    values: { nauseous: qn(NUM.creekWater?.nauseous) },
    text: `+${CREEK.lo}–${CREEK.hi} Energy, and a {nauseous}% chance of Nauseous.`,
    recipe: 'Seaweed 2, Grass 1, any 1',
  }),
  drink({
    id: 'lacroix',
    name: 'LaCroix',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.later('energy', -e.v('after'));
    },
    tier: 1,
    bites: 1,
    values: { energy: qn(NUM.lacroix?.energy), after: qn(NUM.lacroix?.after) },
    text: '+{energy} Energy now, then −{after} Energy next phase.',
    recipe: 'Salt 1, Shell 1, Grass 1, any 1',
  }),
  drink({
    id: 'waterBottle',
    name: 'Water Bottle',
    onEat: (e) => e.stat('energy', 1),
    tier: 1,
    bites: qn(NUM.waterBottle?.bites),
    text: '+1 Energy.',
    recipe: 'Seaweed 1, Clay 1, Grass 1, any 1',
  }),
  drink({
    id: 'hotCocoa',
    name: 'Hot Cocoa',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      e.stat('morale', e.v('morale'));
    },
    tier: 2,
    bites: qn(NUM.hotCocoa?.bites),
    values: { energy: qn(NUM.hotCocoa?.energy), morale: lose1(qn(NUM.hotCocoa?.morale)) },
    text: '+{energy} Energy[, +{morale} Morale].',
    recipe: 'Grass 2, Clay 1, Salt 1, Mushroom 1, any 1',
  }),
  drink({
    id: 'thermos',
    name: 'Thermos',
    onEat: (e) => {
      e.stat('energy', e.v('energy'));
      // Quality 1 loses its good extra: the share for everyone else here.
      if (!e.v('share')) return;
      for (const h of e.everyoneHere()) {
        if (h !== e.hiker && e.chance(e.v('share'))) e.statFor(h, 'energy', 2);
      }
    },
    tier: 3,
    bites: qn(NUM.thermos?.bites),
    values: { energy: qn(NUM.thermos?.energy), share: q(0, 50, 50, 50, 50) },
    text: '+{energy} Energy[, and each other hiker on this tile has a {share}% chance to gain 2 Energy].',
    recipe: 'Metal 2, Grass 2, Clay 1, Salt 1, any 2',
  }),
  drink({
    id: 'punchBowl',
    name: 'Punch Bowl',
    onEat: (e) => {
      for (const h of e.everyoneHere()) {
        e.statFor(h, 'energy', e.v('energy'));
        e.statFor(h, 'morale', e.v('morale'));
      }
    },
    tier: 4,
    bites: qn(NUM.punchBowl?.bites),
    values: { energy: qn(NUM.punchBowl?.energy), morale: qn(NUM.punchBowl?.morale) },
    text: 'Every hiker on this tile gains {energy} Energy and {morale} Morale.',
    recipe: 'Grass 3, Shell 2, Salt 2, Clay 1, any 2',
  }),
];
