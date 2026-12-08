/**
 * The FLAGS category's words (55-game-text.md, "Flags"), and the switch's,
 * which Settings (Map) shares.
 */

export const WHERE_IT_FLIES = 'WHERE IT FLIES';
export const WHERE_IT_FLIES_LINE =
  'The leader plants it on the summit. With the switch on, the group also plants one on every tile where they beat a challenge.';

/** The switch, in the FLAGS category and in Settings (Map). */
export const PLANT_FLAGS = 'Plant a flag on every challenge we beat';
/** Under the switch, greyed, while Party Color is on. */
export const EQUIP_A_FLAG = 'Equip a flag to plant it on the map.';

/** What buying one is called in the confirm: "Buy the Jolly Roger flag for 60 golden caps?" */
export const flagThing = (name: string): string => `the ${name} flag`;
