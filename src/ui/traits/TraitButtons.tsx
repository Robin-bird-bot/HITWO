/**
 * Traits you can switch or use, as buttons at the top of the hiker's
 * inventory panel (39-phase-12c.md, #9): Leash Puller, Alpha Dog II,
 * Beggar II, Singer, Agility Class, Minigame Master and the rest. A toggle
 * says ON or OFF and switches with a click; a usable trait says how many
 * uses it has left and opens the Abilities panel at it.
 */
import type { GameState, Hiker } from '../../engine';
import { buttonBadges, buttonNote } from './buttonBadges';
import { TraitBadge } from './TraitBadge';
import styles from './TraitButtons.module.css';

export function TraitButtons({
  state,
  hiker,
  onUse,
  onToggle,
}: {
  state: GameState;
  hiker: Hiker;
  onUse?(abilityId: string): void;
  onToggle?(traitId: string): void;
}) {
  const badges = buttonBadges(state, hiker);
  if (!badges.length) return null;
  return (
    <div
      className={styles.row}
      role="group"
      aria-label="Traits to switch or use"
      data-tut="trait-buttons"
    >
      {badges.map((b) => {
        const toggle = b.toggle;
        const can = toggle
          ? toggle.canSwitch && !!onToggle && !!b.traitId
          : b.state === 'ready' && !!onUse && !!b.abilityId;
        const note = buttonNote(b);
        return (
          <button
            key={b.slot}
            type="button"
            className={styles.button}
            data-on={toggle?.on || undefined}
            data-state={toggle ? (toggle.on ? 'on' : 'off') : b.state}
            disabled={!can}
            aria-pressed={toggle ? toggle.on : undefined}
            aria-label={`${b.name}: ${toggle ? (toggle.on ? 'on, switch it off' : 'off, switch it on') : note.toLowerCase()}`}
            title={b.status?.text ?? b.text}
            onClick={() => {
              if (!can) return;
              if (toggle && b.traitId) onToggle?.(b.traitId);
              else if (b.abilityId) onUse?.(b.abilityId);
            }}
          >
            <TraitBadge badge={b} as="span" />
            <span className={styles.name}>{b.name}</span>
            <span className={styles.note}>{note}</span>
          </button>
        );
      })}
    </div>
  );
}
