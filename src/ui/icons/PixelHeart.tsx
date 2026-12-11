/**
 * The pixel heart (9 × 8 pixels): Prepare's hearts in the challenge pop-up,
 * and the hearts on the GPS games' bottom bars (Dodge, Crossing, Train!), in
 * place of the ♥ character an iPhone can draw as an emoji
 * (63-phone-patch.md, section 5).
 */

const HEART = 'M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z';
const HEART_IN = 'M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1z';

/**
 * Prepare's look: a red heart with a dark outline; a new one (from Prepare)
 * pops in with a gold outline. `flat`: one color, the text's, sized to it
 * (0.9em × 0.8em) for the GPS screens' lit and unlit hearts.
 */
export function PixelHeart({
  fresh = false,
  flat = false,
  className,
}: {
  fresh?: boolean;
  flat?: boolean;
  className?: string;
}) {
  return (
    <svg
      className={className}
      data-new={fresh || undefined}
      data-heart=""
      viewBox="0 0 9 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      {...(flat ? { width: '0.9em', height: '0.8em', style: { display: 'block' } } : {})}
    >
      {flat ? (
        <path d={HEART} fill="currentColor" />
      ) : (
        <>
          <path d={HEART} fill={fresh ? '#E9B44C' : '#2A2420'} />
          <path d={HEART_IN} fill="#C8423A" />
        </>
      )}
    </svg>
  );
}
