/**
 * A Dodge creature's head (52-gallery-dodge-biome-games-and-muffin.md,
 * section 1.3): its portrait from the fight (`Portraits.tsx`'s solid + red
 * heads), still, for the CREATURE picker and the Woods Monster's tile.
 */
import { asset } from '../../config/assets';
import { PORTRAITS } from '../../minigames/dodge/animals';

type Head = keyof typeof PORTRAITS;

/** The head's picture file. */
const headSrc = (head: string): string =>
  asset(
    `minigames/dodge/portraits/solid-red/${(PORTRAITS[head as Head] ?? PORTRAITS.bees).file}.png`,
  );

export function CreatureHead({ head, className }: { head: string; className?: string }) {
  const p = PORTRAITS[head as Head] ?? PORTRAITS.bees;
  return (
    <img
      className={className}
      src={headSrc(head)}
      alt=""
      draggable={false}
      style={{ aspectRatio: `${p.w} / ${p.h}`, imageRendering: 'pixelated' }}
    />
  );
}
