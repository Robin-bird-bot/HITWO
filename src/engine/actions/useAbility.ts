import {
  abilitiesFor,
  abilityPeriod,
  effectContext,
  offTraitHas,
  queryContext,
  type AbilityDef,
} from '../effects';
import { traitsOffReason } from '../thresholds';
import { RESOURCE_BY_ID } from '../../content/resources';
import { pushEvent } from '../log';
import type { Action, GameState, Hiker } from '../types';
import {
  findHiker,
  mustFindHiker,
  notActiveReason,
  phaseActionReason,
  spendAction,
} from './common';

type UseAbilityAction = Extract<Action, { type: 'useAbility' }>;

const PERIOD_WORDS = { day: 'today', phase: 'this phase', biome: 'this section' } as const;

/** Does using it now take the hiker's action? */
const takesAction = (state: GameState, hiker: Hiker, ability: AbilityDef): boolean =>
  !!ability.usesAction || !!ability.usesActionNow?.(queryContext(state, hiker));

/** Using an ability is a free action: it doesn't use the hiker's phase. */
export function validateUseAbility(state: GameState, action: UseAbilityAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;

  const found = abilitiesFor(state, hiker).find((a) => a.ability.id === action.abilityId);
  // A plush's trait ability at Very low Stuffing (56, section 24).
  if (!found && offTraitHas(state, hiker, (s) => s.ability?.id === action.abilityId)) {
    return traitsOffReason(hiker);
  }
  if (!found) return `${hiker.name} doesn’t have that ability.`;
  const { ability, usesLeft, choices, limit } = found;
  // One that takes the action, like crafting (Fur Trade), or only at some levels (Psychologist II).
  if (takesAction(state, hiker, ability)) {
    const busy = phaseActionReason(state, hiker, action);
    if (busy) return busy;
  }
  if (ability.scavengeReroll) return `${ability.label} is used from the scavenge window.`;
  if (usesLeft <= 0) return `${ability.label} is used up ${PERIOD_WORDS[limit.per]}.`;
  if (found.unavailable) return found.unavailable;
  // A resource pick rides after the choice: "choice|wood,fish" (Spare Parts).
  const [base, picked] = (action.choice ?? '').split('|');
  if (ability.resourcePick) {
    const ids = (picked ?? '').split(',').filter(Boolean);
    if (ids.length !== ability.resourcePick || !ids.every((id) => RESOURCE_BY_ID.has(id))) {
      return `Pick ${ability.resourcePick} resources.`;
    }
  }
  const chosen = ability.resourcePick || ability.optionsFor ? base : action.choice;
  if (choices && !choices.some((c) => c.id === chosen)) {
    return choices.length
      ? `Choose ${choices.map((c) => c.label).join(' or ')}.`
      : `There’s nothing for ${ability.label} to do right now.`;
  }
  // A choice shown greyed says why (LAH!: someone who hasn't had their turn yet).
  const greyed = choices?.find((c) => c.id === chosen)?.reason;
  if (greyed) return greyed;
  // An option picked after the choice rides after it too: "choice|option" (Rule Changer).
  if (ability.optionsFor && chosen) {
    const options = ability.optionsFor(queryContext(state, hiker), chosen);
    if (options.length && !options.some((o) => o.id === picked)) {
      return `Pick ${options.map((o) => o.label).join(' or ')}.`;
    }
  }
  return ability.validate?.(queryContext(state, hiker), action.choice);
}

export function applyUseAbility(state: GameState, action: UseAbilityAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const found = abilitiesFor(state, hiker).find((a) => a.ability.id === action.abilityId);
  if (!found) throw new Error('applyUseAbility: no such ability');
  const { ability } = found;

  const period = abilityPeriod(state, found.limit.per);
  const use = hiker.abilityUses[ability.id];
  hiker.abilityUses[ability.id] = {
    period,
    count: use && use.period === period ? use.count + 1 : 1,
  };
  pushEvent(state, {
    kind: 'ability',
    hikerId: hiker.id,
    abilityId: ability.id,
    ...(action.choice === undefined ? {} : { choice: action.choice }),
  });
  if (takesAction(state, hiker, ability)) spendAction(state, hiker);
  ability.apply(effectContext(state, hiker), action.choice);
}
