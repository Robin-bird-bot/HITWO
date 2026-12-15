/**
 * The hike on the phone stage (70-phone-hike.md): its sizes as plain
 * functions of the stage's width (the phone stage is [440] tall, its width
 * the phone's: 868 on an iPhone 15).
 */
import { BALANCE } from '../../config/balance';
import type { View } from '../map/mapLayout';

/**
 * The free area (section 8): the stage less the party strip, the top row and
 * the bottom row. The camera frames it (section 10), and the wheel opens in it.
 */
export function freeArea(stageWidth: number): View {
  const F = BALANCE.phone.hike.free;
  return { x: F.left, y: F.top, w: stageWidth - F.rightGap - F.left, h: F.bottom - F.top };
}
