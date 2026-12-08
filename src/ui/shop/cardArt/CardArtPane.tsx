/**
 * The Card Art tab (55-medium-fixes-caps-and-the-shop.md, section 15.4;
 * shop-art.png): the pass's hikers on the left, the picked hiker's three
 * versions on the right. Filled in by the card-art branch.
 */
import { ShopPane } from '../ShopPane';
import { CARD_ART, CARD_ART_LINE } from '../shopWords';

export function CardArtPane() {
  return <ShopPane heading={CARD_ART} line={CARD_ART_LINE} pane="art" />;
}
