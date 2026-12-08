/**
 * Crafting table skins (55-medium-fixes-caps-and-the-shop.md, section 19;
 * shop-tables.png): a skin is the bench's surface art (an SVG the size of
 * `ui/workbench.svg`, 1140 × 200) and its slots' look. The craft tab's bench
 * and the ranger station's Workbench both use the equipped one. Crafting
 * itself doesn't change. Prices are in `BALANCE.cosmetics.tables.price`.
 *
 * The surfaces are made by `tools/art/dec7c/bench_skins.mjs` (Classic is
 * today's `workbench.svg`). Colors are CSS values.
 */

export type TableSkinId = 'classic' | 'stump' | 'rangerSteel' | 'futuristic';

export interface TableSkin {
  id: TableSkinId;
  name: string;
  /** The surface art, under `public/assets/`. */
  art: string;
  /** A slot sunk into the surface: its fill, the ring round its edge, its depth, and a glow. */
  slot: { fill: string; ring: string; depth: string; glow?: string };
  /**
   * The words and marks drawn on the bench: the text and its shadow, the
   * arrow, and the well the result sits in.
   */
  ink: { text: string; shadow: string; arrow: string; well: string };
  /** Resources on it glow (Futuristic). */
  glow?: string;
}

/** The skin everyone owns: today's workbench. */
export const DEFAULT_TABLE_SKIN: TableSkinId = 'classic';

export const TABLE_SKINS: readonly TableSkin[] = [
  {
    id: 'classic',
    name: 'Classic Workbench',
    art: 'ui/workbench.svg',
    slot: {
      fill: 'linear-gradient(180deg, rgba(38, 20, 6, 0.62), rgba(60, 32, 12, 0.45))',
      ring: 'rgba(255, 222, 175, 0.18)',
      depth: 'inset 0 5px 8px rgba(0, 0, 0, 0.55)',
    },
    ink: {
      text: '#fbecd2',
      shadow: '0 1px 1px rgba(0, 0, 0, 0.5)',
      arrow: '#fbe2b8',
      well: 'rgba(40, 22, 8, 0.42)',
    },
  },
  {
    id: 'stump',
    name: 'Campsite Stump',
    art: 'ui/bench-stump.svg',
    slot: {
      fill: 'rgba(60, 35, 15, 0.28)',
      ring: 'rgba(255, 230, 190, 0.25)',
      depth: 'inset 0 3px 6px rgba(0, 0, 0, 0.45)',
    },
    ink: {
      text: '#3d2614',
      shadow: '0 1px 0 rgba(255, 236, 205, 0.55)',
      arrow: '#6b4426',
      well: 'rgba(60, 35, 15, 0.22)',
    },
  },
  {
    id: 'rangerSteel',
    name: 'Ranger Steel',
    art: 'ui/bench-rangerSteel.svg',
    slot: {
      fill: 'linear-gradient(#9aa3ab, #6e767d)',
      ring: '#2b2520',
      depth: 'inset 0 3px 0 rgba(255, 255, 255, 0.35)',
    },
    ink: {
      text: '#1d2220',
      shadow: '0 1px 0 rgba(255, 255, 255, 0.45)',
      arrow: '#2e6b45',
      well: 'rgba(30, 36, 40, 0.18)',
    },
  },
  {
    id: 'futuristic',
    name: 'Futuristic',
    art: 'ui/bench-futuristic.svg',
    slot: {
      fill: 'rgba(40, 255, 230, 0.07)',
      ring: '#39f3dc',
      depth: 'inset 0 0 10px rgba(57, 243, 220, 0.18)',
      glow: 'rgba(57, 243, 220, 0.55)',
    },
    ink: {
      text: '#bff9f2',
      shadow: '0 0 6px rgba(57, 243, 220, 0.6)',
      arrow: '#39f3dc',
      well: 'rgba(57, 243, 220, 0.08)',
    },
    glow: 'rgba(57, 243, 220, 0.7)',
  },
];

export const TABLE_SKIN_BY_ID: Readonly<Record<TableSkinId, TableSkin>> = Object.fromEntries(
  TABLE_SKINS.map((s) => [s.id, s]),
) as Record<TableSkinId, TableSkin>;

export const isTableSkinId = (id: string): id is TableSkinId => id in TABLE_SKIN_BY_ID;
