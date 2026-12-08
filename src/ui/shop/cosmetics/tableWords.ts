/** The TABLE SKINS category's words (55-game-text.md, "Table skins"). */

/** Over the big bench: `PREVIEW · FUTURISTIC`. */
export const previewOf = (skin: string): string => `PREVIEW · ${skin.toUpperCase()}`;

/** Under it. */
export const BOTH_BENCHES =
  'THE CRAFT TAB’S BENCH AND THE RANGER STATION’S WORKBENCH BOTH USE THE EQUIPPED SKIN.';

/** What buying one is called in the confirm: "Buy the Futuristic skin for 150 golden caps?" */
export const skinThing = (name: string): string => `the ${name} skin`;

/** The bench's own buttons, drawn faintly in the preview as on the craft tab. */
export const BENCH_CRAFT = 'CRAFT';
export const BENCH_CLEAR = 'Clear';
