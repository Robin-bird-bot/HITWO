/**
 * A still is a real game screen, with its own buttons. Inert, Tab skips
 * them, a screen reader reads the tile's label instead, and a click lands on
 * the tile around it. (React 18 doesn't know the `inert` prop, so a ref sets it.)
 */
export const inertRef = (el: HTMLElement | null): void => {
  el?.setAttribute('inert', '');
};
