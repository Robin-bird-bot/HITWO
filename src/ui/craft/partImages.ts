/** The pictures for a recipe slot: every resource or node it takes (39-phase-12c.md, #13). */
import { ASSETS } from '../../config/assets';
import type { RecipePart } from '../../engine/items/recipe';
import { NODE_IMAGE } from '../map/looks';

export function partImages(part: RecipePart | undefined): string[] {
  if (!part) return [];
  if (part.ids?.length) return part.ids.flatMap((id) => ASSETS.resources[id] ?? []);
  if (part.nodes?.length) return part.nodes.flatMap((n) => NODE_IMAGE[n] ?? []);
  return [];
}
