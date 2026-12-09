/**
 * Player colors (56-custom-black-diamond-and-shop.md, section 19.1): the
 * colors of the four spots (Player 1 to 4), bought in the Trading Post and
 * picked on each spot's tag in Hiker Select. They took the place of token
 * rings.
 *
 * In order: the four everyone owns (today's spot colors), the solids, the
 * animated ones, then Gold, Holographic and Prismatic, the three with a
 * shine. Every color has a still shade, used wherever a color is drawn small
 * or as a line (graphs, map paths, tables, logs). The animated ones move
 * where a color shows big (`ui/cosmetics/PlayerColor.module.css`); under
 * reduced motion they hold a still look.
 *
 * Prices are in `BALANCE.cosmetics.colors.price`.
 */

export type PlayerColorId =
  | 'orange'
  | 'blue'
  | 'yellow'
  | 'purple'
  | 'lightBlue'
  | 'pink'
  | 'red'
  | 'green'
  | 'mint'
  | 'teal'
  | 'lime'
  | 'coral'
  | 'lavender'
  | 'navy'
  | 'brown'
  | 'white'
  | 'charcoal'
  | 'fiery'
  | 'frost'
  | 'galaxy'
  | 'toxic'
  | 'lavaLamp'
  | 'electric'
  | 'neon'
  | 'ocean'
  | 'aurora'
  | 'trippy'
  | 'gold'
  | 'holo'
  | 'prismatic';

/** How an animated color moves (the preview's CSS classes). */
export type ColorLook =
  | 'fiery'
  | 'frost'
  | 'galaxy'
  | 'toxic'
  | 'lavaLamp'
  | 'electric'
  | 'neon'
  | 'ocean'
  | 'aurora'
  | 'trippy'
  | 'gold'
  | 'holo'
  | 'prism';

export interface PlayerColor {
  id: PlayerColorId;
  name: string;
  /** The still shade: lines, graphs, small marks, and the hike's `color`. */
  shade: string;
  /** An animated color's look. */
  look?: ColorLook;
  /** Gold, Holographic and Prismatic: a glint, sparkles and a gleam. */
  shine?: true;
  /** A light color: words on it are dark ink. */
  light?: true;
}

export const PLAYER_COLORS: readonly PlayerColor[] = [
  { id: 'orange', name: 'Orange', shade: '#E2683C' },
  { id: 'blue', name: 'Blue', shade: '#4A8FD4' },
  { id: 'yellow', name: 'Yellow', shade: '#EBC04A', light: true },
  { id: 'purple', name: 'Purple', shade: '#A06CC9' },
  { id: 'lightBlue', name: 'Light Blue', shade: '#8CCBF2', light: true },
  { id: 'pink', name: 'Pink', shade: '#F08DB8' },
  { id: 'red', name: 'Red', shade: '#D64545' },
  { id: 'green', name: 'Green', shade: '#4FA35A' },
  { id: 'mint', name: 'Mint', shade: '#7DDDB4', light: true },
  { id: 'teal', name: 'Teal', shade: '#2A9D9A' },
  { id: 'lime', name: 'Lime', shade: '#A8D84E', light: true },
  { id: 'coral', name: 'Coral', shade: '#F48A6E' },
  { id: 'lavender', name: 'Lavender', shade: '#C3A8EE' },
  { id: 'navy', name: 'Navy', shade: '#2E4A8C' },
  { id: 'brown', name: 'Brown', shade: '#8A5A3A' },
  { id: 'white', name: 'White', shade: '#F4F1EA', light: true },
  { id: 'charcoal', name: 'Charcoal', shade: '#3A3A42' },
  { id: 'fiery', name: 'Fiery', shade: '#F0602A', look: 'fiery' },
  { id: 'frost', name: 'Frost', shade: '#7CC6EA', look: 'frost', light: true },
  { id: 'galaxy', name: 'Galaxy', shade: '#4B3C8C', look: 'galaxy' },
  { id: 'toxic', name: 'Toxic', shade: '#6EE01A', look: 'toxic' },
  { id: 'lavaLamp', name: 'Lava Lamp', shade: '#E0457A', look: 'lavaLamp' },
  { id: 'electric', name: 'Electric', shade: '#2F6FE0', look: 'electric' },
  { id: 'neon', name: 'Neon', shade: '#C43BFF', look: 'neon' },
  { id: 'ocean', name: 'Ocean', shade: '#1A6FB8', look: 'ocean' },
  { id: 'aurora', name: 'Aurora', shade: '#2BC4A0', look: 'aurora' },
  { id: 'trippy', name: 'Trippy', shade: '#FF2BD6', look: 'trippy' },
  { id: 'gold', name: 'Gold', shade: '#E2B33C', look: 'gold', shine: true },
  { id: 'holo', name: 'Holographic', shade: '#C9C3E8', look: 'holo', shine: true, light: true },
  { id: 'prismatic', name: 'Prismatic', shade: '#B48CFF', look: 'prism', shine: true },
];

export const PLAYER_COLOR_BY_ID: Readonly<Record<PlayerColorId, PlayerColor>> = Object.fromEntries(
  PLAYER_COLORS.map((c) => [c.id, c]),
) as Record<PlayerColorId, PlayerColor>;

export const isPlayerColorId = (id: unknown): id is PlayerColorId =>
  typeof id === 'string' && Object.hasOwn(PLAYER_COLOR_BY_ID, id);

/** The four spots' colors on a new pass, and the four everyone owns: Player 1 to 4. */
export const DEFAULT_PLAYER_COLORS: readonly PlayerColorId[] = [
  'orange',
  'blue',
  'yellow',
  'purple',
];

/** How many spots a party has. */
export const PLAYER_SPOTS = 4;

/** Everyone owns the default four. */
export const ownedByAll = (id: PlayerColorId): boolean => DEFAULT_PLAYER_COLORS.includes(id);

/** A color by id; an unknown one is the first spot's orange. */
export const playerColor = (id: string | undefined): PlayerColor =>
  (id && isPlayerColorId(id) ? PLAYER_COLOR_BY_ID[id] : undefined) ?? PLAYER_COLORS[0]!;

/** A color's cosmetic id on the pass: `color:pink`. */
export const colorCosmetic = (id: PlayerColorId): string => `color:${id}`;

/** The still shade of each spot's color. */
export const shadesOf = (ids: readonly PlayerColorId[]): string[] =>
  ids.map((id) => playerColor(id).shade);
