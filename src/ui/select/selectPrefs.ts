/**
 * Hiker Select's sort choices live on the trail pass (71-phone-select-and-
 * audit.md, section 8): ORDER, GROUP BY, ONE CARD PER PATH, SHOW LOCKED and
 * the hidden rows. A new pass starts with no groups; a pass from before takes
 * this device's choices once, the first time Hiker Select opens on it. From
 * then on the device's own keys are only read, never written, while a pass is
 * active. Without one (a test, a screen opened on its own), the device's keys
 * are used as before.
 */
import { useCallback, useEffect, useMemo } from 'react';
import type { SelectPrefs } from '../../store/passes';
import { useDeviceSetting } from '../app/deviceSetting';
import { passStore, usePasses } from '../app/gameStore';
import {
  GROUPS,
  HIDDEN_GROUPS,
  HIKER_GROUP,
  HIKER_ORDER,
  ONE_CARD_PER_PATH,
  ORDERS,
  SHOW_LOCKED,
  type GroupId,
  type OrderId,
} from './sorting';

/** The choices as Hiker Select uses them. */
export interface SortChoices {
  order: OrderId;
  group: GroupId;
  perPath: boolean;
  showLocked: boolean;
  /** The hidden rows as the JSON `hiddenFor` and `toggleHidden` read. */
  hiddenJson: string;
}

const ORDER_IDS: readonly string[] = ORDERS.map(([id]) => id);
const GROUP_IDS: readonly string[] = GROUPS.map(([id]) => id);

/** The hidden rows from their JSON: anything unreadable is none. */
export function hiddenOf(json: string): Record<string, string[]> {
  try {
    const all: unknown = JSON.parse(json);
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    const out: Record<string, string[]> = {};
    for (const [group, keys] of Object.entries(all as Record<string, unknown>)) {
      if (Array.isArray(keys)) out[group] = keys.filter((k): k is string => typeof k === 'string');
    }
    return out;
  } catch {
    return {};
  }
}

/** These device values as a pass's choices. */
export function selectFrom(device: {
  order: string;
  group: string;
  perPath: string;
  showLocked: string;
  hidden: string;
}): SelectPrefs {
  return {
    order: device.order,
    group: device.group,
    perPath: device.perPath === 'on',
    showLocked: device.showLocked !== 'off',
    hidden: hiddenOf(device.hidden),
  };
}

/** Today's choices on this device, as a pass's (what a pass from before takes once). */
export const selectFromDevice = (): SelectPrefs =>
  selectFrom({
    order: HIKER_ORDER.get(),
    group: HIKER_GROUP.get(),
    perPath: ONE_CARD_PER_PATH.get(),
    showLocked: SHOW_LOCKED.get(),
    hidden: HIDDEN_GROUPS.get(),
  });

/** A pass's choices as Hiker Select uses them: an id it doesn't know is its default. */
export function choicesOf(p: SelectPrefs): SortChoices {
  return {
    order: (ORDER_IDS.includes(p.order) ? p.order : 'unlock') as OrderId,
    group: (GROUP_IDS.includes(p.group) ? p.group : 'none') as GroupId,
    perPath: p.perPath,
    showLocked: p.showLocked,
    hiddenJson: JSON.stringify(p.hidden),
  };
}

/** Hiker Select's choices, and how to change them: on the active pass, else this device. */
export function useSelectPrefs(): {
  choices: SortChoices;
  set(change: Partial<SelectPrefs>): void;
  /** The hidden rows changed, as `toggleHidden`'s JSON. */
  setHidden(json: string): void;
} {
  const { active } = usePasses();
  const device = {
    order: useDeviceSetting(HIKER_ORDER),
    group: useDeviceSetting(HIKER_GROUP),
    perPath: useDeviceSetting(ONE_CARD_PER_PATH),
    showLocked: useDeviceSetting(SHOW_LOCKED),
    hidden: useDeviceSetting(HIDDEN_GROUPS),
  };
  const passId = active?.id;
  const saved = active?.select;
  // A pass from before: it takes this device's choices, once.
  useEffect(() => {
    if (passId && !saved) passStore.setSelect(passId, selectFromDevice());
  }, [passId, saved]);
  const prefs = saved ?? selectFrom(device);
  const key = JSON.stringify(prefs);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const choices = useMemo(() => choicesOf(prefs), [key]);
  const set = useCallback(
    (change: Partial<SelectPrefs>) => {
      if (passId) {
        passStore.setSelect(passId, change);
        return;
      }
      if (change.order !== undefined) HIKER_ORDER.set(change.order as OrderId);
      if (change.group !== undefined) HIKER_GROUP.set(change.group as GroupId);
      if (change.perPath !== undefined) ONE_CARD_PER_PATH.set(change.perPath ? 'on' : 'off');
      if (change.showLocked !== undefined) SHOW_LOCKED.set(change.showLocked ? 'on' : 'off');
      if (change.hidden !== undefined) HIDDEN_GROUPS.set(JSON.stringify(change.hidden));
    },
    [passId],
  );
  const setHidden = useCallback((json: string) => set({ hidden: hiddenOf(json) }), [set]);
  return { choices, set, setHidden };
}
