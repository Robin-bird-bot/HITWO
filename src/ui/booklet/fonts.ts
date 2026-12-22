/**
 * The booklet's fonts (78-the-booklet.md, section 4.5): Poppins for the
 * words and Archivo Black for headings, tabs and buttons, named apart from
 * the game's own fonts in fonts.css. The trail recap uses them too.
 */
import './fonts.css';

let fontsAsked = false;

/**
 * Loads the booklet's fonts ahead (section 4.5), when the Modes window or
 * Settings opens, so its first page doesn't flash in the fallback font.
 */
export function preloadBookletFonts(): void {
  if (fontsAsked || typeof document === 'undefined' || !document.fonts?.load) return;
  fontsAsked = true;
  for (const face of [
    "400 16px 'Booklet Poppins'",
    "italic 400 16px 'Booklet Poppins'",
    "500 16px 'Booklet Poppins'",
    "700 16px 'Booklet Poppins'",
    "16px 'Booklet Archivo'",
  ]) {
    document.fonts.load(face).catch(() => {});
  }
}
