/**
 * The Packs & Keys tab (55-medium-fixes-caps-and-the-shop.md, sections 11 to
 * 14): the vending machine. A pack in its tray opens over the Trading Post.
 */
import { useShop } from '../shopContext';
import { VendingMachine } from './VendingMachine';

export function PacksPane() {
  const { openPack } = useShop();
  return <VendingMachine onOpen={openPack} />;
}
