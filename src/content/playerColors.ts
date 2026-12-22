/**
 * Player colors (56-custom-black-diamond-and-shop.md, section 19.1): the
 * colors of the four spots (Player 1 to 4), bought in the Trading Post and
 * picked on each spot's tag in Hiker Select. They took the place of token
 * rings.
 *
 * In order: the four everyone owns (today's spot colors), the solids (eight
 * brighter ones after Charcoal, 59-injuries-slots-and-black-diamond.md,
 * section 14), the animated ones (the weather colors after Aurora, 59
 * section 14, with Thunderstorm after Rain, 62-posters-covers-and-colors.md,
 * section 5.2), the eight gems (58-hikers-unlocks-and-crafters.md, section
 * 18), then Gold, Holographic and Prismatic. The gems and the last three have
 * a shine. Every color has a still shade, used wherever a color is drawn
 * small or as a line (graphs, map paths, tables, logs). The animated ones
 * move where a color shows big (`ui/cosmetics/PlayerColor.module.css`);
 * under reduced motion they hold a still look.
 *
 * In minigames (58, section 19) a hiker in an animated color steps through
 * its `keys`, and a shine color flashes its light facet (`flash`, or a gem's
 * first facet): `minigames/hikerColor.ts`.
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
  | 'cherry'
  | 'cobalt'
  | 'kelly'
  | 'hotPink'
  | 'tangerine'
  | 'sunflower'
  | 'violet'
  | 'aqua'
  | 'fiery'
  | 'frost'
  | 'galaxy'
  | 'toxic'
  | 'lavaLamp'
  | 'electric'
  | 'neon'
  | 'ocean'
  | 'aurora'
  | 'rain'
  | 'thunderstorm'
  | 'heatWave'
  | 'snow'
  | 'wind'
  | 'trippy'
  | 'diamond'
  | 'emerald'
  | 'ruby'
  | 'sapphire'
  | 'amethyst'
  | 'topaz'
  | 'opal'
  | 'onyx'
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
  | 'rain'
  | 'thunderstorm'
  | 'heatwave'
  | 'snow'
  | 'wind'
  | 'trippy'
  | 'gem'
  | 'opal'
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
  /** The gems, Gold, Holographic and Prismatic: a glint, sparkles and a gleam. */
  shine?: true;
  /** A light color: words on it are dark ink. */
  light?: true;
  /** A gem's five facets, light to dark (58, section 18): its cut look. */
  facets?: readonly [string, string, string, string, string];
  /** An animated color's keyframes in a minigame (58, section 19), stepped through in turn. */
  keys?: readonly string[];
  /** A shine color's light facet, faded to now and then in a minigame (a gem's: its first facet). */
  flash?: string;
  /** A weather color (Rain, Thunderstorm, Heat Wave, Snow, Wind): its keys are pulled harder toward the shade in a minigame (76, section 4). */
  weather?: true;
}

type GemRow = [
  id: PlayerColorId,
  name: string,
  shade: string,
  facets: NonNullable<PlayerColor['facets']>,
  light?: true,
];

/** The eight gems (58, section 18): cut facets with a shine, Opal's hues turning. */
const gems = (rows: readonly GemRow[]): PlayerColor[] =>
  rows.map(([id, name, shade, facets, light]) => ({
    id,
    name,
    shade,
    look: id === 'opal' ? 'opal' : 'gem',
    shine: true,
    ...(light ? { light } : {}),
    facets,
  }));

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
  // Brighter solids (59 §14).
  { id: 'cherry', name: 'Cherry', shade: '#E3192E' },
  { id: 'cobalt', name: 'Cobalt', shade: '#1E5BFF' },
  { id: 'kelly', name: 'Kelly Green', shade: '#14A83A' },
  { id: 'hotPink', name: 'Hot Pink', shade: '#FF2E93' },
  { id: 'tangerine', name: 'Tangerine', shade: '#FF7A00' },
  { id: 'sunflower', name: 'Sunflower', shade: '#FFC400', light: true },
  { id: 'violet', name: 'Violet', shade: '#8A3CFF' },
  { id: 'aqua', name: 'Aqua', shade: '#00C2DC' },
  {
    id: 'fiery',
    name: 'Fiery',
    shade: '#F0602A',
    look: 'fiery',
    keys: ['#a8201a', '#e04a1e', '#ff8a2a', '#ffd257', '#ff8a2a', '#e04a1e'],
  },
  {
    id: 'frost',
    name: 'Frost',
    shade: '#7CC6EA',
    look: 'frost',
    light: true,
    keys: ['#a9e2f5', '#5fb4e0', '#bfeeff', '#6cbbe3', '#e9fbff'],
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    shade: '#4B3C8C',
    look: 'galaxy',
    keys: ['#3a2a8a', '#7a3fa8', '#24185a', '#cfc6ff', '#3a2a8a'],
  },
  {
    id: 'toxic',
    name: 'Toxic',
    shade: '#6EE01A',
    look: 'toxic',
    keys: ['#2a7a00', '#6ee01a', '#c6ff3a', '#eaff7a', '#6ee01a'],
  },
  {
    id: 'lavaLamp',
    name: 'Lava Lamp',
    shade: '#E0457A',
    look: 'lavaLamp',
    keys: ['#c22a6e', '#ff4fa3', '#ff7a2e', '#ffb02e', '#8f2380'],
  },
  {
    id: 'electric',
    name: 'Electric',
    shade: '#2F6FE0',
    look: 'electric',
    keys: ['#1f4aa8', '#2F6FE0', '#bef0ff', '#1f4aa8', '#0a1a4a'],
  },
  {
    id: 'neon',
    name: 'Neon',
    shade: '#C43BFF',
    look: 'neon',
    keys: ['#ff2bd6', '#7a2bff', '#00e5ff', '#7a2bff'],
  },
  {
    id: 'ocean',
    name: 'Ocean',
    shade: '#1A6FB8',
    look: 'ocean',
    keys: ['#0b3d78', '#1a6fb8', '#3fa9e0', '#bfe9ff', '#3fa9e0', '#1a6fb8'],
  },
  {
    id: 'aurora',
    name: 'Aurora',
    shade: '#2BC4A0',
    look: 'aurora',
    keys: ['#19c48a', '#2be0c8', '#6a5cff', '#d16bff', '#6a5cff', '#2be0c8'],
  },
  // The weather colors (59 §14): `keys` are what a hiker in the color steps through in a minigame.
  // Rain is Downpour and Thunderstorm is new (62 §5.1–5.2): its white step is the lightning.
  {
    id: 'rain',
    name: 'Rain',
    shade: '#4E6E91',
    look: 'rain',
    weather: true,
    keys: ['#24384f', '#3c5a7c', '#e4f0ff', '#587da3'],
  },
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    shade: '#31506F',
    look: 'thunderstorm',
    weather: true,
    keys: ['#1b2a3c', '#31506f', '#e4f0ff', '#4c7096', '#ffffff'],
  },
  {
    id: 'heatWave',
    name: 'Heat Wave',
    shade: '#F0642A',
    look: 'heatwave',
    weather: true,
    keys: ['#b8301a', '#f0642a', '#ffb347', '#ffd27a', '#f0642a'],
  },
  {
    id: 'snow',
    name: 'Snow',
    shade: '#BBD9EF',
    look: 'snow',
    weather: true,
    light: true,
    keys: ['#8fbadc', '#d9ecf8', '#ffffff', '#bbd9ef'],
  },
  {
    id: 'wind',
    name: 'Wind',
    shade: '#5FA6A0',
    look: 'wind',
    weather: true,
    keys: ['#3f8580', '#69b3aa', '#eefaf6', '#5fa6a0'],
  },
  {
    id: 'trippy',
    name: 'Trippy',
    shade: '#FF2BD6',
    look: 'trippy',
    keys: ['#ff2bd6', '#ffe600', '#00f0ff', '#7cff00', '#8a2bff'],
  },
  ...gems([
    [
      'diamond',
      'Diamond',
      '#d8f3ff',
      ['#ffffff', '#e6f8ff', '#b9e3f7', '#8cc4e2', '#5f9cc4'],
      true,
    ],
    ['emerald', 'Emerald', '#2bb673', ['#b9f5d4', '#4fd08f', '#1f9d5c', '#127443', '#0a4d2c']],
    ['ruby', 'Ruby', '#d6203f', ['#ffc2cc', '#f2506a', '#d6203f', '#a0122c', '#62091b']],
    ['sapphire', 'Sapphire', '#2a5fd6', ['#c4d8ff', '#5b8cf2', '#2a5fd6', '#1a3fa0', '#0d2463']],
    ['amethyst', 'Amethyst', '#9a4fd6', ['#ecd3ff', '#c08af2', '#9a4fd6', '#6f2aa8', '#431a6b']],
    ['topaz', 'Topaz', '#f2a33a', ['#fff1c4', '#ffd27a', '#f2a33a', '#c9761c', '#8a4a0e'], true],
    // Opal: milky white with pink, blue, green and gold flecks, its hues turning (`look: 'opal'`).
    ['opal', 'Opal', '#e8eef6', ['#ffffff', '#ffe3f1', '#dff6ff', '#e8ffe6', '#f3e6ff'], true],
    ['onyx', 'Onyx', '#2a2730', ['#8a8494', '#4a4552', '#2a2730', '#18161c', '#0b0a0d']],
  ]),
  { id: 'gold', name: 'Gold', shade: '#E2B33C', look: 'gold', shine: true, flash: '#fff1b0' },
  {
    id: 'holo',
    name: 'Holographic',
    shade: '#C9C3E8',
    look: 'holo',
    shine: true,
    light: true,
    keys: ['#f4f6fa', '#ffb3e6', '#b3f0ff', '#fff3b0', '#c9b3ff'],
    flash: '#ffffff',
  },
  {
    id: 'prismatic',
    name: 'Prismatic',
    shade: '#B48CFF',
    look: 'prism',
    shine: true,
    keys: ['#ff6b9e', '#ffb347', '#ffe66b', '#7be08a', '#5cc8ff', '#8f7bff', '#e07bff'],
    flash: '#ffffff',
  },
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
