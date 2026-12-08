/**
 * The Packs & Keys tab (55-medium-fixes-caps-and-the-shop.md, sections 11 to
 * 14): the vending machine. Filled in by the vending-machine branch.
 */
import { ShopPane } from '../ShopPane';
import { PACKS_AND_KEYS } from '../shopWords';

export function PacksPane() {
  return <ShopPane heading={PACKS_AND_KEYS} pane="packs" />;
}
