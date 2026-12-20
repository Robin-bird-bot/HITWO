/**
 * The Gallery's Art wall (49-tutorial-gallery-and-rewards.md, section 1.2):
 * a poster for each card with a real poster file (section 8.1), its name
 * (the version's name for a version poster), kind and tiers, and whether the
 * pass has seen it. Pure, so it can be tested without a page.
 */
import { CARDS } from '../../content/challenges';
import { POSTER_KEYS, versionKey } from '../../content/posters';
import { nameFor } from '../../engine/challenges/minigame';
import type { ChallengeDef } from '../../engine/challenges/types';
import { tierLabel } from '../../minigames/types';
import { posterFile } from '../reveal/posterPath';

export type ArtChip = 'all' | 'challenge' | 'opportunity';

export const ART_CHIPS: readonly { id: ArtChip; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'challenge', label: 'CHALLENGES' },
  { id: 'opportunity', label: 'OPPORTUNITIES' },
];

export interface ArtPoster {
  /** The poster's key: the card's id, or `<id>--<version>`. */
  key: string;
  cardId: string;
  name: string;
  kind: 'challenge' | 'opportunity';
  /** The tiers it plays at, lowest and highest. */
  tiers: readonly [number, number];
  /** The full poster, for the big view. */
  file: string;
  /** Its 400 × 600 thumb, for the wall's tiles (71-phone-select-and-audit.md, section 2). */
  thumb: string;
}

const TOP = 5;

/** Does this version play at this tier? A version tied to nodes can; else the first that fits. */
function playsAt(card: ChallengeDef, index: number, tier: number): boolean {
  const versions = card.minigame?.versions ?? [];
  const fits = (i: number) => {
    const v = versions[i]!;
    return (v.fromTier ?? 1) <= tier && tier <= (v.upToTier ?? TOP);
  };
  if (!fits(index)) return false;
  if (versions[index]!.nodes) return true;
  return !versions.slice(0, index).some((v, i) => !v.nodes && fits(i));
}

/** The tiers a card (or one of its versions) plays at, from its own tier to V. */
export function tierRange(card: ChallengeDef, version?: number): readonly [number, number] {
  const from = card.kind === 'opportunity' ? 1 : card.tier;
  const tiers = Array.from({ length: TOP - from + 1 }, (_, i) => from + i).filter(
    (t) => version === undefined || playsAt(card, version, t),
  );
  return [tiers[0] ?? from, tiers.at(-1) ?? from];
}

/** "TIER I–V", "TIER II". */
export const tierWords = ([lo, hi]: readonly [number, number]): string =>
  `TIER ${tierLabel(lo)}${hi > lo ? `–${tierLabel(hi)}` : ''}`;

function posterOf(key: string): ArtPoster | undefined {
  const [cardId = ''] = key.split('--');
  const card = CARDS[cardId];
  if (!card || card.kind === 'trial') return undefined;
  const versions = card.minigame?.versions ?? [];
  const index = key.includes('--')
    ? versions.findIndex((_, i) => versionKey(card, i) === key)
    : undefined;
  const version = index !== undefined && index >= 0 ? index : undefined;
  return {
    key,
    cardId,
    name: nameFor(card, version),
    kind: card.kind,
    tiers: tierRange(card, version),
    file: posterFile(key),
    thumb: posterFile(key, 'thumb'),
  };
}

/** Every poster on the wall: challenges, then opportunities, each by name. */
export const ART_POSTERS: readonly ArtPoster[] = POSTER_KEYS.map(posterOf)
  .filter((p): p is ArtPoster => !!p)
  .sort((a, b) =>
    a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'challenge' ? -1 : 1,
  );

export interface ArtWall {
  posters: readonly (ArtPoster & { seen: boolean })[];
  /** Seen across the whole wall, and how many there are. */
  seen: number;
  total: number;
}

/** The wall for a chip: which posters, and which the pass has seen (dev mode sees all). */
export function artWall(chip: ArtChip, seenCards: readonly string[], dev: boolean): ArtWall {
  const seenSet = new Set(seenCards);
  const isSeen = (p: ArtPoster) => dev || seenSet.has(p.key);
  return {
    posters: ART_POSTERS.filter((p) => chip === 'all' || p.kind === chip).map((p) => ({
      ...p,
      seen: isSeen(p),
    })),
    seen: ART_POSTERS.filter(isSeen).length,
    total: ART_POSTERS.length,
  };
}

/** How many posters each chip holds. */
export const artChipCount = (chip: ArtChip): number =>
  ART_POSTERS.filter((p) => chip === 'all' || p.kind === chip).length;
