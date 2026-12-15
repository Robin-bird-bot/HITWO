/**
 * Pop-ups on the phone stage (70-phone-hike.md, section 3): how far a card
 * preview or the area banner is scaled down to fit the stage.
 */
import { BALANCE } from '../../config/balance';

const R = BALANCE.phone.hike.popups;

/**
 * A card preview's scale on the phone stage: 1, or less when it's taller or
 * wider than the stage less [16] px.
 */
export function previewScale(
  size: { w: number; h: number },
  stage: { width: number; height: number },
): number {
  const k = Math.min(
    (stage.height - R.previewRoom) / size.h,
    (stage.width - R.previewRoom) / size.w,
  );
  return size.w > 0 && size.h > 0 && k < 1 ? Math.max(0, k) : 1;
}

/**
 * The area banner's scale on the phone stage: 1, or less when it's wider
 * than the stage less [32] px.
 */
export function bannerScale(width: number, stageWidth: number): number {
  const room = stageWidth - R.bannerRoom;
  return width > room && width > 0 ? room / width : 1;
}
