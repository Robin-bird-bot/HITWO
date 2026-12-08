/** A Trading Post's shop context for tests: a pass and buttons that do nothing unless given. */
import type { TrailPass } from '../../../store/passes';
import type { ShopApi } from '../shopContext';

export const shopApiFor = (pass: TrailPass, over: Partial<ShopApi> = {}): ShopApi => ({
  pass,
  buy: () => undefined,
  asking: null,
  answer: () => undefined,
  flyKey: () => undefined,
  hold: () => undefined,
  fly: () => undefined,
  opening: null,
  openPack: () => undefined,
  ...over,
});
