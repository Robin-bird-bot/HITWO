/** The tutorial's look: its color (How Do You Hike?'s Tutorial row) and each lesson's icon. */
import type { IconName } from '../icons/paths';

export const TUTORIAL_COLOR = '#D99A2B';

export const LESSON_ICONS: Readonly<Record<string, IconName>> = {
  'getting-started': 'users',
  goals: 'flag',
  screen: 'eye',
  movement: 'footprints',
  actions: 'hammer',
  bars: 'heart',
  challenges: 'swords',
  night: 'moon',
  leveling: 'sparkles',
  stations: 'tower',
};
