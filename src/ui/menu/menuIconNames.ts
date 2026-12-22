/** The menu's icons by name (`menuIcons.tsx` draws them; the booklet's headings name them). */
export const MENU_ICON_NAMES = [
  'continue',
  'single',
  'multi',
  'shop',
  'gallery',
  'settings',
  'standard',
  'endless',
  'tutorial',
  'custom',
  'daily',
  'boot',
  'compass',
  'map',
  'minigames',
  'stamps',
  'art',
  'packs',
  'cosmetics',
  'cardArt',
  'past',
] as const;

export type MenuIconName = (typeof MENU_ICON_NAMES)[number];

export const isMenuIcon = (name: string): name is MenuIconName =>
  (MENU_ICON_NAMES as readonly string[]).includes(name);
