/**
 * The picked pass's looks for every screen under it (hikerLooks.ts): the
 * golden or prismatic card each hiker shows.
 */
import { useMemo, type ReactNode } from 'react';
import { usePasses } from '../app/gameStore';
import { HikerLooksContext, looksOf } from './hikerLooks';

export function PassLooks({ children }: { children: ReactNode }) {
  const { active } = usePasses();
  const looks = useMemo(() => (active ? looksOf(active) : null), [active]);
  return <HikerLooksContext.Provider value={looks}>{children}</HikerLooksContext.Provider>;
}
