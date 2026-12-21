/**
 * The Daily window's paths (76-daily-paths-geocache-and-gallery.md, sections
 * 1.2 and 1.3; words in 76-game-text.md, "Daily Challenge: paths"): what
 * each hiker's badge and pop-up show. Pure.
 */
import { CLASS_COLORS, CLASS_NAMES } from '../../content/classes';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import type { Tree } from '../../content/trails/treeKit';
import type { ClassId } from '../../engine';
import { chosenPath, pathKind, type Daily, type DailyPathKind } from '../../store/daily';

/** Random's badge and band: brown-grey. */
export const RANDOM_BROWN = '#6b5f52';

/** A row in the pop-up: one of the hiker's paths. */
export interface PathChoice {
  treeId: string;
  cls: ClassId;
  /** `Hardy`. */
  className: string;
  color: string;
}

export interface PathView {
  hikerId: string;
  kind: Exclude<DailyPathKind, 'surprise'>;
  /** The path shown (Set and Pick); none for Random. */
  tree?: Tree;
  /** Pick and Random: every path the hiker has. Set: none. */
  choices: PathChoice[];
  /** Pick: the picked path (or the first, until one is picked). */
  picked?: string;
}

const choiceOf = (t: Tree): PathChoice => ({
  treeId: t.id,
  cls: t.cls,
  className: CLASS_NAMES[t.cls],
  color: CLASS_COLORS[t.cls],
});

/**
 * A hiker's badge and pop-up in today's window, or null when there's none:
 * a Surprise theme (New Faces), or a hiker without paths.
 */
export function pathView(
  daily: Pick<Daily, 'theme'>,
  hikerId: string,
  picks: Readonly<Record<string, string>> = {},
): PathView | null {
  const kind = pathKind(daily.theme.path);
  const trees = TREES_BY_HIKER.get(hikerId)?.trees ?? [];
  if (kind === 'surprise' || trees.length === 0) return null;
  if (kind === 'random') return { hikerId, kind, choices: trees.map(choiceOf) };
  const shown = chosenPath(daily.theme, hikerId, picks);
  const tree = trees.find((t) => t.id === shown) ?? trees[0]!;
  if (kind === 'set') return { hikerId, kind, tree, choices: [] };
  return { hikerId, kind, tree, choices: trees.map(choiceOf), picked: tree.id };
}

/** The badge's and the band's color: the path's class, or Random's brown-grey. */
export const pathColor = (view: PathView): string =>
  view.tree ? CLASS_COLORS[view.tree.cls] : RANDOM_BROWN;

/** The badge's label, for screen readers. */
export const badgeLabel = (name: string): string => `${name}’s path`;

const KICKERS: Readonly<Record<PathView['kind'], string>> = {
  set: 'SET BY TODAY’S THEME',
  pick: 'PICK A PATH',
  random: 'PICKED AT RANDOM WHEN YOU START',
};

/** The pop-up's kicker: `NATHAN · SET BY TODAY'S THEME`. */
export const pathKicker = (view: PathView, name: string): string =>
  `${name.toUpperCase()} · ${KICKERS[view.kind]}`;

/** The pop-up's title: the tree's name, or Random's `One of these paths`. */
export const pathTitle = (view: PathView): string => view.tree?.name ?? 'One of these paths';

/** The pop-up's button. */
export const pathButton = (view: PathView): string =>
  view.kind === 'random' ? 'VIEW THE TREES' : 'VIEW WHOLE TREE';

/** A step's tier numeral. */
export const TIER_NUMERALS = ['I', 'II', 'III', 'IV'] as const;
