/**
 * What the shopkeeper says (docs/BUILD_PLAN.md Phase 9, "Shopkeeper dialogue"):
 * a greeting, "What's selling?" (this visit's market as ×2 and ×½ chips) and
 * "What's ahead?" (the corkboard shows it now, 43-phase-12f.md, section 3;
 * Preview Next Trail still lists the next biome's tier and common nodes).
 */
import { ASSETS } from '../../config/assets';
import { STATION_THEME_BY_ID } from '../../content/stations';
import { RESOURCES } from '../../content/resources';
import type { GameState, NodeType } from '../../engine';
import { NODE_NAME } from '../map/looks';

export type Talk = 'greet' | 'selling' | 'ahead';

export interface TalkChip {
  key: string;
  text: string;
  tone: 'info' | 'good' | 'bad';
  /** A resource's picture, or an icon name. */
  img?: string;
  icon?: 'star' | 'sprout';
  label: string;
}

const NUMERAL = ['', 'I', 'II', 'III', 'IV'];
const resName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** The shopkeeper's line for this talk. Greetings take turns by checkpoint. */
export function talkLine(state: GameState, talk: Talk): string {
  const station = state.station;
  if (!station) return '';
  const lines = STATION_THEME_BY_ID[station.themeId].lines;
  if (talk === 'selling') return lines.selling;
  if (talk === 'ahead') return lines.ahead;
  return lines.greet[(station.checkpoint - 1) % lines.greet.length] ?? '';
}

/** "What's selling?": ×2 for this visit's high resources, ×½ for its low ones. */
export function marketChips(state: GameState): TalkChip[] {
  const market = state.station?.market;
  if (!market) return [];
  const chip = (id: string, tone: 'good' | 'bad'): TalkChip => ({
    key: `${tone}-${id}`,
    img: ASSETS.resources[id],
    text: tone === 'good' ? '×2' : '×½',
    tone,
    label: `${resName(id)} sells for ${tone === 'good' ? 'double' : 'half'}`,
  });
  return [...market.high.map((id) => chip(id, 'good')), ...market.low.map((id) => chip(id, 'bad'))];
}

/** Preview Next Trail: the next section's tier and its two most common nodes. */
export function aheadChips(state: GameState): TalkChip[] {
  const next = state.station?.next;
  if (!next) return [];
  const counts = new Map<NodeType, number>();
  for (const t of Object.values(next.tiles)) {
    for (const n of t.nodes) {
      if (n.type !== 'caps') counts.set(n.type, (counts.get(n.type) ?? 0) + 1);
    }
  }
  const common = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([node]) => NODE_NAME[node].toUpperCase());
  const chips: TalkChip[] = [
    {
      key: 'tier',
      icon: 'star',
      text: `TIER ${NUMERAL[next.tier] ?? next.tier}`,
      tone: 'info',
      label: `Tier ${next.tier}`,
    },
  ];
  if (common.length) {
    chips.push({
      key: 'nodes',
      icon: 'sprout',
      text: `${common.join(' + ')} COMMON`,
      tone: 'good',
      label: `${common.join(' and ')} nodes are common`,
    });
  }
  return chips;
}
