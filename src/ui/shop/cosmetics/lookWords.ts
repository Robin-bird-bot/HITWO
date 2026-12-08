/**
 * The TOKEN RINGS, DEVICE COLORS and PASS COVERS categories' words
 * (55-game-text.md, "Token rings, device colors, pass covers"). The looks'
 * names are in their content files.
 */

/** The ring card everyone owns: no ring round the tokens. */
export const NO_RING = 'No Ring';

/** The cover card everyone owns: today's, the pass's own color. */
export const PASS_COLOR_COVER = 'Pass Color';

/** What buying one is called in the confirm: "Buy the Campfire ring for 60 golden caps?" */
export const ringThing = (name: string): string => `the ${name} ring`;
export const deviceThing = (name: string): string => `the ${name} color`;
export const coverThing = (name: string): string => `the ${name} cover`;
