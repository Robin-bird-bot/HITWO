/** Which trait badges are buttons, and what each says (TraitButtons; 39-phase-12c.md, #9). */
import type { GameState, Hiker } from '../../engine';
import { traitBadges, type BadgeInfo } from './badges';

/** The badges that are buttons: toggles and usable traits. */
export function buttonBadges(state: GameState, hiker: Hiker): BadgeInfo[] {
  return traitBadges(state, hiker).filter((b) => b.toggle || b.abilityId);
}

/** What the button says on its right: ON or OFF, or the uses left. */
export function buttonNote(b: BadgeInfo): string {
  if (b.toggle) return b.toggle.on ? 'ON' : 'OFF';
  if (b.state === 'used') return 'USED';
  if (b.state === 'during') return b.during ?? '';
  if (b.usesLeft !== undefined) return `${b.usesLeft} LEFT`;
  return 'USE';
}
