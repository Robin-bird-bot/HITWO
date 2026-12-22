/** The action wheel's buttons as the booklet's headings show them (81, section 5.3). */
import { wheelActions, type WheelAction, type WheelId } from '../game/wheel';
import { atNight, demoHiker, workingGame } from './demos/demoState';

let night: readonly WheelAction[] | null = null;

/** The wheel's button for an action, as Wyatt has it on the demos' trail at night: its icon and cost. */
export function nightAction(id: WheelId): WheelAction {
  if (!night) {
    const s = atNight(workingGame());
    night = wheelActions(s, demoHiker(s, 'wyatt'));
  }
  const found = night.find((a) => a.id === id) ?? wheelActionsByDay().find((a) => a.id === id);
  if (!found) throw new Error(`The action wheel has no "${id}" button.`);
  return found;
}

/** Abilities is only on the day's ring. */
const wheelActionsByDay = (): readonly WheelAction[] => {
  const s = workingGame();
  return wheelActions(s, demoHiker(s, 'wyatt'));
};
