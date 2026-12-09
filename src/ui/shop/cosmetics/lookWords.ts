/**
 * The DEVICE COLORS and PASS COVERS categories' words (55-game-text.md,
 * "Token rings, device colors, pass covers"), and PLAYER COLORS' (56). The
 * looks' names are in their content files.
 */

/** The cover card everyone owns: today's, the pass's own color. */
export const PASS_COLOR_COVER = 'Pass Color';

/** What buying one is called in the confirm: "Buy the Glacier color for 60 golden caps?" */
export const deviceThing = (name: string): string => `the ${name} color`;
export const coverThing = (name: string): string => `the ${name} cover`;

/**
 * The PLAYER COLORS category's words (56-game-text.md, "Player colors").
 * "Buy the Pink player color for 40 golden caps?"
 */
export const colorThing = (name: string): string => `the ${name} player color`;
export const tryIt = (name: string): string => `TRY IT · ${name.toUpperCase()}`;
export const tryOnPlayer = (n: number): string => `TRY ON PLAYER ${n}`;
/** `USE FOR PLAYER {n}` (not named `use…`: it isn't a hook). */
export const forPlayer = (n: number): string => `USE FOR PLAYER ${n}`;
