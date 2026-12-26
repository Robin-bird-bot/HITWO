/** Bear Breakfast's words on the screen (98-game-text.md, section 8.2). Pure. */
import { CHOPS, COOKS, FOOD_NAMES } from './food';
import { stepsTo, type StationKind } from './kitchen';
import { kitchenOf, whoWants, working, type BreakfastState } from './logic';

/** What a hiker is doing, for the strip along the bottom ('' : nothing yet). */
export function doing(s: BreakfastState, place: number): string {
  const k = kitchenOf(s);
  const c = s.cooks[place]!;
  const at = working(s, place);
  if (at >= 0) {
    const on = s.on[at];
    if (k.stations[at]!.kind === 'wash') return 'WASHING';
    return on?.k === 'food' ? `CHOPPING ${FOOD_NAMES[on.food]}` : 'CHOPPING';
  }
  if (c.has?.k === 'plate') {
    if (c.has.dirty) return 'WASHING';
    return whoWants(s, c.has.foods) >= 0 ? 'SERVING' : 'PLATING';
  }
  if (c.has?.food === 'burnt') return 'AT THE FIRE';
  if (c.has) return `CARRYING ${FOOD_NAMES[c.has.food]}`;
  const by = (kind: string) =>
    k.stations.some((o, i) => o.kind === kind && stepsTo(k, i)[c.y * k.w + c.x] === 0);
  if (by('pan')) return 'AT THE FIRE';
  return by('crate') ? 'FETCHING' : '';
}

/**
 * Where what this hiker's holding goes next: its sign lights up for them. A
 * plate somebody asked for goes on the serving spot.
 */
export function nextFor(s: BreakfastState, place: number): StationKind | 'serve' | null {
  const { has } = s.cooks[place]!;
  if (!has) return null;
  if (has.k === 'plate')
    return has.dirty ? 'wash' : whoWants(s, has.foods) >= 0 ? 'serve' : 'table';
  if (has.food === 'burnt') return 'bucket';
  return CHOPS[has.food] ? 'stump' : COOKS[has.food] ? 'pan' : 'table';
}
