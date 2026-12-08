/**
 * The crafting table skin the picked pass has on (55, section 19), for the
 * craft tab's bench and the ranger station's Workbench. No pass: Classic.
 */
import type { TableSkin } from '../../content/tableSkins';
import { usePasses } from '../app/gameStore';
import { equippedTableSkin } from './tableSkin';

export function useTableSkin(): TableSkin {
  return equippedTableSkin(usePasses().active);
}
