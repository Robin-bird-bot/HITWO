/**
 * A click on an item in the pack (42-phase-12e.md, section 7): it does the
 * item's one thing at once, with no "Are you sure?". Eat a bite, put on
 * clothes, open a Present, set up a shelter, use a tool or a trinket.
 *
 * A choice that's part of the use still shows (which hiker, which condition,
 * which tile): the menu opens on it, or the map waits for a tile. Pure, so
 * it's tested.
 */
import { ITEMS } from '../../content';
import { insideOf, presentName } from '../../content/items/presents';
import {
  choiceOfUse,
  hikersOnTile,
  mapTargets,
  targetOfUse,
  validateAction,
  type Action,
  type GameState,
  type Hiker,
} from '../../engine';

export type PackClick =
  /** Do it now, and say so in a short line. */
  | { kind: 'do'; action: Action; line: string }
  /** A choice is part of the use: the menu opens on it. */
  | { kind: 'menu' }
  /** A map tool: pick its tile on the map (picking it uses it). */
  | { kind: 'tool' }
  /** Nothing to do with it: its card shows. */
  | { kind: 'look' }
  /** It can't be done right now, and why. */
  | { kind: 'blocked'; why: string };

const itemIn = (hiker: Hiker, uid: string) => hiker.inventory.bag.find((i) => i.uid === uid);

/** The use's word on a button: EAT, DRINK, PUT ON, OPEN, SET UP or USE. */
export function verbFor(hiker: Hiker, itemUid: string): string {
  const def = ITEMS[itemIn(hiker, itemUid)?.itemId ?? ''];
  if (def?.type === 'food') return def.drink ? 'DRINK' : 'EAT';
  if (def?.type === 'clothes') return 'PUT ON';
  if (def?.type === 'present') return 'OPEN';
  if (def?.type === 'shelter') return 'SET UP';
  return 'USE';
}

export function packClick(state: GameState, hiker: Hiker, itemUid: string): PackClick {
  const item = itemIn(hiker, itemUid);
  const def = item && ITEMS[item.itemId];
  if (!item || !def) return { kind: 'look' };
  if (hiker.status !== 'active') return { kind: 'look' };
  const now = (action: Action, line: string): PackClick => {
    const why = validateAction(state, action);
    return why ? { kind: 'blocked', why } : { kind: 'do', action, line };
  };
  const name = def.name;
  switch (def.type) {
    case 'present':
      return now(
        { type: 'openPresent', hikerId: hiker.id, itemUid },
        `Opened the ${presentName(insideOf(item))}.`,
      );
    case 'food': {
      const last = (item.bitesLeft ?? 1) <= 1;
      const line = def.drink
        ? last
          ? `Drank the ${name}.`
          : `Drank a sip of ${name}.`
        : last
          ? `Ate the ${name}.`
          : `Ate a bite of ${name}.`;
      return now({ type: 'eat', hikerId: hiker.id, itemUid }, line);
    }
    case 'clothes':
      return now({ type: 'putOn', hikerId: hiker.id, itemUid }, `Put on the ${name}.`);
    case 'shelter':
      return now({ type: 'setUpShelter', hikerId: hiker.id, itemUid }, `Set up the ${name}.`);
  }
  const use = def.use;
  if (!use) return { kind: 'look' };
  const choice = choiceOfUse(use);
  if (choice === 'tile' && use.map) {
    const tiles = mapTargets(state, hiker, use.map);
    const reasons = tiles.map((tileId) =>
      validateAction(state, {
        type: 'useItem',
        hikerId: hiker.id,
        itemUid,
        targetId: hiker.id,
        choice: tileId,
      }),
    );
    if (reasons.some((r) => r === null)) return { kind: 'tool' };
    return {
      kind: 'blocked',
      why: reasons.find(Boolean) ?? 'There’s nowhere to use it from here.',
    };
  }
  // Which hiker, or what to pick, is part of the use.
  const others = hikersOnTile(state, hiker.tileId).some((h) => h.id !== hiker.id);
  const passedOut = state.hikers.some(
    (h) => h.id !== hiker.id && h.tileId === hiker.tileId && h.status === 'passedOut',
  );
  if (choice || (targetOfUse(use) === 'hiker' && (others || passedOut))) return { kind: 'menu' };
  return now(
    { type: 'useItem', hikerId: hiker.id, itemUid, targetId: hiker.id },
    `Used the ${name}.`,
  );
}
