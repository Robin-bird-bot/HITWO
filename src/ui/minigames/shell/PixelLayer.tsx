/**
 * A PNG art layer in a scene (50-gallery-mode-fixes-and-new-looks.md, section
 * 10): drawn one pixel to a scene unit by `tools/art/dec6/`, kept crisp with
 * `image-rendering: pixelated`.
 */
export function PixelLayer({
  href,
  x = 0,
  y = 0,
  width,
  height,
  opacity,
}: {
  href: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
  opacity?: number;
}) {
  return (
    <image
      href={href}
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="none"
      opacity={opacity}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
