/**
 * For tests: the game's triangle (`ui/icons/Tri.tsx`) read back as ◀ and ▶
 * in rendered markup, so a test can look for `PLAY ▶` where the screen shows
 * PLAY and the triangle (63-phone-patch.md, section 5.1). Only a real `Tri`
 * becomes a symbol, so the test still checks the triangle is drawn. React's
 * marks between two pieces of text (`<!-- -->`, as in `{words} <Tri />`)
 * go too, so the words read as the player sees them.
 */
export const triMarks = (html: string): string =>
  html
    .replace(/<svg[^>]*data-tri="(left|right)"[^>]*>.*?<\/svg>/g, (_, dir: string) =>
      dir === 'left' ? '◀' : '▶',
    )
    .replace(/<!-- -->/g, '');

/** The plain-text mark (U+FE0E) that follows ◀, ▶ and ♥ in strings, taken out. */
export const unmarked = (text: string): string => text.replace(/\uFE0E/g, '');
