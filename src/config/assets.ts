/**
 * Paths to the art and fonts the game loads from public/assets/ (copied from
 * the /assets masters). Always build URLs with asset() so the GitHub Pages base
 * path (/HITWO/) is applied.
 */
const BASE = import.meta.env.BASE_URL;

/**
 * Item art with its own version for the greens, by `art` name: the files in
 * public/assets/items/pixel/ (59, section 15). Kept by hand, so nothing is
 * looked up at run time; a test checks it matches the folder.
 */
export const PIXEL_ART: readonly string[] = ['fire-flower'];

export function asset(path: string): string {
  return `${BASE}assets/${path}`;
}

export const ASSETS = {
  backgrounds: {
    forestMisty: asset('backgrounds/239-forest-misty.webp'),
  },
  /** Land layers for each biome's backdrop, back to front (docs/ASSETS.md). */
  land: {
    blueMountains: asset('backgrounds/241-mountains-blue.webp'),
    greenRidge: asset('backgrounds/240-ridge-green-with-trees.webp'),
    grassHills: asset('backgrounds/247-grass-hills-foreground.webp'),
    /** The title screen's nearer rows (35-ui-overhaul.md, section 8). */
    pineForest: asset('backgrounds/266-pine-forest-dense.webp'),
    pineRow: asset('backgrounds/265-pine-row-bright.webp'),
  },
  sky: {
    sun: asset('sky/sun.png'),
    moon: asset('sky/moon.png'),
  },
  portraits: {
    placeholder: asset('portraits/placeholder.png'),
  },
  textures: {
    halftone: asset('textures/pixel-halftone.png'),
  },
  /** Hex node badges for tiles and card backs. */
  nodes: {
    forest: asset('nodes/forest.png'),
    river: asset('nodes/river.png'),
    wildlife: asset('nodes/wildlife.png'),
    mountain: asset('nodes/mountain.png'),
  },
  /** Weather node states (Phase 6): cropped to the hex from assets/nodes, clipped to a hex in CSS. */
  nodeStates: {
    fire: asset('nodes/fire.png'),
    frozen: asset('nodes/frozen.png'),
    flooded: asset('nodes/flooded.png'),
  },
  /** The same art as squares (128px), for the weather change screen's cards. */
  nodeStateSquares: {
    fire: asset('nodes/fire-square.png'),
    frozen: asset('nodes/frozen-square.png'),
    flooded: asset('nodes/flooded-square.png'),
  },
  icons: {
    acornCaps: asset('icons/acorn-caps.png'),
  },
  /**
   * The hiker card's portrait window (Phase 10b): the forest backdrop and the
   * pixel pattern over it. Trait icons are in src/ui/traits/traitIcons.ts and
   * family icons in src/ui/hikers/portraitArt.ts.
   */
  cards: {
    forest: asset('cards/forest.png'),
    pattern: asset('cards/pixel-pattern.png'),
  },
  /** Night event creatures (Phase 6), by creature id, shrunk from assets/night-events. */
  nightEvent: (creatureId: string) => asset(`night-events/${creatureId}.jpg`),
  /** Resource icons by resource id (all 16). */
  resources: Object.fromEntries(
    [
      'wood',
      'moss',
      'mushroom',
      'grass',
      'fish',
      'clay',
      'shell',
      'seaweed',
      'meat',
      'fur',
      'oil',
      'stone',
      'metal',
      'bones',
      'flint',
      'salt',
    ].map((id) => [id, asset(`resources/${id}.png`)]),
  ) as Record<string, string>,
  itemCards: {
    clothesGradient: asset('item-cards/gradients/clothes.png'),
    clothesIcon: asset('item-cards/type-icons/clothes.png'),
    /** White type icons, already placed on a full 5:7 card canvas. */
    typeIcons: byItemType((t) => asset(`item-cards/type-icons/${t}.png`)),
    rays: byItemType((t) => asset(`item-cards/rays/${t}.png`)),
    /** The card front (Nov 7): the cloud window for the art above, the text below. Opaque. */
    front: asset('item-cards/front.jpg'),
    /** The drink's cup (31-trailmate-item-cards.md, section 4), white, 40 × 56. */
    drinkIcon: asset('item-cards/drink-cup.svg'),
  },
  /** The UI overhaul's art (Phase 12, public/assets/ui/). */
  ui: {
    logo: asset('ui/logo-4-mint-grown-over.png'),
    workbench: asset('ui/workbench.svg'),
    /** The deer on the Wildlife poster (from the prototype). */
    deer: asset('ui/deer.png'),
    /** A token's lantern at night (36-phase-12b.md, section 4), 20 × 28. */
    lantern: asset('ui/lantern.svg'),
  },
  /** Item art (Nov 7), 384 px copies of assets/items, by the item's `art` name. */
  itemArt: (art: string) => asset(`items/${art}.png`),
  /**
   * The art the greens are made from (59-injuries-slots-and-black-diamond.md,
   * section 15): its pixel version in items/pixel/ when it has one (`PIXEL_ART`),
   * else the painting. The full-color card art keeps the painting.
   */
  itemPixelSource: (art: string) =>
    asset(PIXEL_ART.includes(art) ? `items/pixel/${art}.png` : `items/${art}.png`),
  /**
   * The same art cropped to its drawing with a small margin (44-phase-12g.md,
   * section 9.1; tools/art/trim_icons.py), so a fixed box shows every item at
   * about the same size. The station's shelf and buy dialog use these.
   */
  itemTrim: (art: string) => asset(`items/trim/${art}.png`),
  /** A resource icon, trimmed the same way. */
  resourceTrim: (id: string) => asset(`resources/trim/${id}.png`),
  /** A ranger station shopkeeper (465×800, anchored at the bottom). */
  shopkeeper: (name: string) => asset(`shopkeepers/${name}.png`),
  /** Scavenge card layers (docs/ASSETS.md, "Scavenge card layers"). */
  scavenge: {
    /** Blank card backgrounds, no rays. */
    backdrops: {
      forest: asset('scavenge/backdrops/forest.jpg'),
      river: asset('scavenge/backdrops/river.jpg'),
      wildlife: asset('scavenge/backdrops/wildlife.jpg'),
      mountain: asset('scavenge/backdrops/mountain.jpg'),
      any: asset('scavenge/backdrops/any-node.jpg'),
      caps: asset('scavenge/backdrops/caps.jpg'),
      items: asset('scavenge/backdrops/items.jpg'),
    },
    rays: {
      forest: asset('scavenge/rays/forest.png'),
      river: asset('scavenge/rays/river.png'),
      wildlife: asset('scavenge/rays/wildlife.png'),
      mountain: asset('scavenge/rays/mountain.png'),
      any: asset('scavenge/rays/any-node-cream.png'),
      caps: asset('scavenge/rays/caps.png'),
      items: asset('scavenge/rays/items-white.png'),
    },
    /** Hex icons on a full card canvas, for the caps and item card backs. */
    backs: {
      caps: asset('scavenge/backs/caps-back-icon.png'),
      items: asset('scavenge/backs/item-back-icon.png'),
    },
  },
} as const;

/**
 * A card's picture, named by its id (16:9, 960×540): challenges and Trials in
 * challenges/, opportunities in opportunities/.
 */
export function cardArt(card: { id: string; kind: string; artFile?: string }): string {
  const folder = card.kind === 'opportunity' ? 'opportunities' : 'challenges';
  // The Nov 26 list reuses old art for now (artFile).
  return asset(`${folder}/${card.artFile ?? card.id}.jpg`);
}

/** A Wonder's banner picture (16:9, 1600×900). */
export function wonderArt(id: string): string {
  return asset(`wonders/${id}.jpg`);
}

function byItemType(path: (type: string) => string) {
  return Object.fromEntries(
    // A Present has no rays or icon of its own: it borrows the trinket's (it's never face down).
    ['tool', 'food', 'clothes', 'shelter', 'trinket', 'present'].map((t) => [
      t,
      path(t === 'present' ? 'trinket' : t),
    ]),
  ) as Record<'tool' | 'food' | 'clothes' | 'shelter' | 'trinket' | 'present', string>;
}
