/** The settings board's levels (87-online-co-op.md, section 2.3): How Hard?'s four, and Custom. */
import { DIFFICULTY_IDS, type DifficultyId } from '../config/difficulty';

/** How Hard?'s four levels, and Custom, the fifth online. */
export type BoardLevel = DifficultyId | 'custom';

export const isLevel = (v: unknown): v is BoardLevel =>
  v === 'custom' || (DIFFICULTY_IDS as readonly unknown[]).includes(v);
