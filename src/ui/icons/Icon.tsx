import { ICON_LAYERS, ICON_PATHS, type IconName } from './paths';

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Stroke width in the 24-unit icon grid. */
  strokeWidth?: number;
  /** Fill instead of stroke (the mockups' "solid" icons, like the injury cross). */
  solid?: boolean;
  /**
   * A layered icon's gap between its layers: the color behind the icon (the
   * tile look's `bg`). It can come from a parent's `--icon-halo` too.
   */
  halo?: string;
  /** Position when the icon sits inside another SVG. */
  x?: number;
  y?: number;
  className?: string;
}

/** The back, then the front twice: wide in the halo's color, then as it is. */
function Layers({
  name,
  halo,
  strokeWidth,
}: {
  name: keyof typeof ICON_LAYERS;
  halo: string;
  strokeWidth: number;
}) {
  const { back, front } = ICON_LAYERS[name];
  return (
    <>
      <path d={ICON_PATHS[back]} />
      <path d={ICON_PATHS[front]} style={{ stroke: halo }} strokeWidth={strokeWidth + 3} />
      <path d={ICON_PATHS[front]} />
    </>
  );
}

/** A stroke icon from the mockups' set. Decorative: give its button or parent the label. */
export function Icon({
  name,
  size = 24,
  color = 'currentColor',
  strokeWidth = 2,
  solid = false,
  halo = 'var(--icon-halo, transparent)',
  x,
  y,
  className,
}: IconProps) {
  return (
    <svg
      className={className}
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={solid ? color : 'none'}
      stroke={solid ? 'none' : color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flex: 'none' }}
    >
      {name in ICON_LAYERS ? (
        <Layers name={name as keyof typeof ICON_LAYERS} halo={halo} strokeWidth={strokeWidth} />
      ) : (
        <path d={ICON_PATHS[name as keyof typeof ICON_PATHS]} />
      )}
    </svg>
  );
}
