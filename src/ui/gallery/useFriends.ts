/** Who a game in the Gallery starts for, with PLAY TOGETHER on: everyone's names (88, section 8). */
import { useMemo, useSyncExternalStore } from 'react';
import { onlineStore } from '../online/onlineStore';
import { playerName } from '../together/togetherWords';

/** The names as one text, so a new ping redraws nothing. */
const names = (): string =>
  JSON.stringify(onlineStore.state()?.seats.map((x, i) => playerName(x.card, i + 1)) ?? []);

export function useFriends(on: boolean): readonly string[] | null {
  const all = useSyncExternalStore(onlineStore.subscribe, names, names);
  return useMemo(() => (on ? (JSON.parse(all) as string[]) : null), [on, all]);
}
