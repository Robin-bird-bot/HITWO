/**
 * How map things look: lines and their cost badges, special spaces, side
 * features, tile states and node badges. Shared by the game map and the
 * debug map. Colors come from docs/mockups/Main.dc.html and Kit.dc.html.
 */
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type {
  LineKind,
  NodeKind,
  Section,
  SideFeature,
  SpecialSpace,
  Tile,
  TileId,
} from '../../engine';
import { CARDS } from '../../content/challenges';
import { adjacentTileIds } from '../../engine';
import { nameFor } from '../../engine/challenges/minigame';
import { pairOn } from '../../engine/challenges/pairs';
import type { IconName } from '../icons/paths';
import { tierLabel } from '../../minigames/types';

export interface LineLook {
  /** SVG stroke layers drawn in order. */
  strokes: { color: string; width: number; dash?: string; opacity?: number }[];
  /** The cost badge at the line's middle. Stats count down, so badges show −1. */
  badge?: { icon: IconName; text: string; bg: string; fg: string };
  tooltip: string;
}

export const LINE_LOOK: Record<LineKind, LineLook> = {
  normal: {
    strokes: [{ color: '#F7F1E4', width: 3, dash: '1 10', opacity: 0.85 }],
    tooltip: 'Normal path: −1 Appetite to cross',
  },
  paved: {
    strokes: [
      { color: '#ECE5D6', width: 10 },
      { color: '#8D877A', width: 1.5, dash: '6 6' },
    ],
    badge: { icon: 'road', text: 'FREE', bg: '#ECE5D6', fg: '#1D2220' },
    tooltip: 'Paved: free to cross, no Appetite',
  },
  steep: {
    strokes: [{ color: '#E9B44C', width: 4, dash: '6 7' }],
    badge: { icon: 'zap', text: '-1', bg: '#E9B44C', fg: '#1D2220' },
    tooltip: 'Steep: −1 extra Energy to cross',
  },
  muddy: {
    strokes: [{ color: '#9A7650', width: 5, dash: '3 7' }],
    badge: { icon: 'utensils', text: '-1', bg: '#9A7650', fg: '#F7F1E4' },
    tooltip: 'Muddy: −1 extra Appetite to cross',
  },
  rough: {
    strokes: [{ color: '#CDA6EE', width: 3, dash: '2 8', opacity: 0.9 }],
    badge: { icon: 'heart', text: '-1', bg: '#CDA6EE', fg: '#1D2220' },
    tooltip: 'Rough: −1 extra Morale to cross',
  },
};

/** A line both of whose tiles have been visited is drawn solid. */
export const VISITED_LINE = { color: '#F7F1E4', width: 4 };

/**
 * A walked line in Classic (Phase 10.5): its own solid visited look, in the
 * party color of the first hiker to cross it. Paved keeps its wide road.
 */
export function walkedStrokes(kind: LineKind, color: string): LineLook['strokes'] {
  return kind === 'paved'
    ? [
        { color: '#ECE5D6', width: 10 },
        { color, width: 3 },
      ]
    : [{ ...VISITED_LINE, color }];
}

export interface SpecialLook {
  name: string;
  icon: IconName;
  bg: string;
  fg: string;
  /** Its popup's line (39-phase-12c.md, #3): what it is, in a few words. */
  tip: string;
}

export const SPECIAL_LOOK: Record<SpecialSpace, SpecialLook> = {
  opportunity: {
    name: 'Opportunity',
    icon: 'star',
    bg: '#4F8A63',
    fg: '#F7F1E4',
    tip: 'Opportunity: something good waits here.',
  },
  challenge: {
    name: 'Challenge',
    icon: 'swords',
    bg: '#C8553D',
    fg: '#F7F1E4',
    tip: 'Challenge space: a tier harder, with a bonus for passing.',
  },
  // 49-tutorial-gallery-and-rewards.md, section 7: dark crimson; three swords (80, section 2).
  extreme: {
    name: 'Extreme Challenge',
    icon: 'swordsTriple',
    bg: BALANCE.extreme.color,
    fg: '#F7F1E4',
    tip: 'Extreme challenge space: a challenge 2 or more tiers higher, with better rewards.',
  },
  choice: {
    name: 'Choice',
    icon: 'split',
    bg: '#4E6A80',
    fg: '#F7F1E4',
    tip: 'Choice: pick one of two challenges.',
  },
  // 51-past-hikes-pop-up-shops-and-trail-signs.md, section 6: the doc's sentence.
  trailSign: {
    name: 'Trail Sign',
    icon: 'sign',
    bg: '#8A6A3E',
    fg: '#F7F1E4',
    tip: 'Trail Sign: reveals the challenges on certain tiles, visible only while a hiker stands on it.',
  },
  // 76-daily-paths-geocache-and-gallery.md, section 3 (Claude's words for the tip; opened: 76-game-text).
  geoCache: {
    name: 'Geocache',
    icon: 'package',
    bg: '#E9B44C',
    fg: '#1D2220',
    tip: 'Geocache: capsules of items. Fewer hikers, better finds.',
  },
  campsite: {
    name: 'Campsite',
    icon: 'campfire',
    bg: '#2F4A42',
    fg: '#F7F1E4',
    tip: 'Campsite: a sheltered place to sleep.',
  },
  // 51, section 6.3: the doc's sentence.
  overlook: {
    name: 'Overlook',
    icon: 'binoculars',
    bg: '#3E7FA8',
    fg: '#F7F1E4',
    tip: 'Overlook: reveals every tile connected to it.',
  },
  narrowPath: {
    name: 'Narrow Path',
    icon: 'users',
    bg: '#1D2220',
    fg: '#F7F1E4',
    tip: 'Narrow Path: only a few hikers fit at once.',
  },
  mystery: {
    name: 'Mystery',
    icon: 'help',
    bg: '#7A5AA6',
    fg: '#F7F1E4',
    tip: 'Mystery: contains either a challenge or opportunity of a random tier.',
  },
};

export const FEATURE_LOOK: Record<SideFeature, { name: string; icon: IconName; tip: string }> = {
  merchant: { name: 'Merchant', icon: 'bag', tip: 'Merchant: buy items for caps.' },
  trader: {
    name: 'Traveling Trader',
    icon: 'backpack',
    tip: 'Traveling Trader: swap one of your items for theirs.',
  },
};

export const NODE_IMAGE: Record<Exclude<NodeKind, 'caps'>, string> = ASSETS.nodes;
export const NODE_NAME: Record<NodeKind, string> = {
  forest: 'Forest',
  river: 'River',
  wildlife: 'Wildlife',
  mountain: 'Mountain',
  caps: 'Cap',
};

/** Tile looks from Kit.dc.html. */
export type TileLookName = 'visited' | 'current' | 'revealed' | 'fog';

export const TILE_LOOK: Record<
  TileLookName,
  { fill: string; edge: string; hiddenBg: string; text: string }
> = {
  visited: { fill: '#E4D8BF', edge: '#F7F1E4', hiddenBg: '#5F7A70', text: '#2C3A35' },
  current: { fill: '#FFF8EA', edge: '#E2683C', hiddenBg: '#5F7A70', text: '#2C3A35' },
  revealed: { fill: '#C3D5C5', edge: '#F7F1E4', hiddenBg: '#5F7A70', text: '#2C3A35' },
  fog: {
    fill: 'rgba(40,60,53,0.82)',
    edge: 'rgba(247,241,228,0.35)',
    hiddenBg: 'rgba(241,234,219,0.2)',
    text: '#D8D1C2',
  },
};

/**
 * Which look a tile gets: the selected hiker's tile is "current"; visited
 * tiles are "visited"; tiles next to a visited one, or with a node shown, are
 * "revealed"; the rest are in fog.
 */
export function tileLook(section: Section, tile: Tile, currentTileId: TileId | null): TileLookName {
  if (tile.id === currentTileId) return 'current';
  if (tile.visited) return 'visited';
  if (tile.nodes.some((n) => n.revealed)) return 'revealed';
  const nearVisited = adjacentTileIds(section, tile.id).some((id) => section.tiles[id]?.visited);
  return nearVisited ? 'revealed' : 'fog';
}

/** The badge a pair tile wears, even before it's scouted (89-co-op-games.md, section 1). */
export const PAIR_TIP = 'A pair tile: land here with another player’s hiker for a co-op game.';

/**
 * A pair tile's two games, once its card is known (89, section 1): "ALONE:
 * ROCK CLIMB · TOGETHER: SORT RESOURCE". Nothing on any other tile.
 */
export function pairNames(tile: Tile): { alone: string; together: string } | undefined {
  const pair = pairOn(tile);
  const solo = tile.revealedCard && CARDS[tile.revealedCard.cardId];
  const coop = pair && CARDS[pair.cardId];
  if (!solo || !coop) return undefined;
  return {
    alone: `ALONE: ${nameFor(solo, tile.revealedCard!.version).toUpperCase()}`,
    together: `TOGETHER: ${nameFor(coop, pair.version).toUpperCase()}`,
  };
}

/**
 * A known card's tier as the map and its card show it (58, section 4): "?"
 * when it was shown without it (Always Prepared), and a small down arrow
 * once lowered.
 */
export function shownTierWords(tile: Tile): string {
  const c = tile.revealedCard;
  if (!c) return '';
  const tier = c.tierHidden ? '?' : tierLabel(c.shownTier ?? c.tier);
  return tile.lowered ? `${tier} ↓` : tier;
}
