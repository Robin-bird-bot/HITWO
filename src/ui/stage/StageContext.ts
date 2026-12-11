import { createContext, useContext } from 'react';
import { STAGE_HEIGHT, STAGE_WIDTH, windowOnStage, type StageBox, type StageFit } from './fitStage';

export const StageContext = createContext<StageFit>({ scale: 1, left: 0, top: 0 });

/**
 * The stage's top layer (Phase 10.6): tooltips and hover windows render here,
 * above every window, so no parent window can cut them off. Null outside a
 * Stage (mockup pages), where they render in place.
 */
export const TopLayerContext = createContext<HTMLElement | null>(null);

export function useTopLayer(): HTMLElement | null {
  return useContext(TopLayerContext);
}

/** The current stage scale and letterbox, for converting pointer positions to stage pixels. */
export function useStage(): StageFit {
  return useContext(StageContext);
}

/**
 * The window behind the stage (63-phone-patch.md, section 7): a layer the
 * size of the window, letterbox included, under the stage, and the window's
 * size. Null outside a Stage (tests, mockup pages); `el` is null for the
 * moment before the layer mounts.
 */
export interface Bleed {
  el: HTMLElement | null;
  width: number;
  height: number;
}

export const BleedContext = createContext<Bleed | null>(null);

export function useBleed(): Bleed | null {
  return useContext(BleedContext);
}

/** The whole window on the stage (stage px): just the stage outside a Stage. */
export function useWindowBox(): StageBox {
  const bleed = useBleed();
  const fit = useStage();
  return bleed
    ? windowOnStage(bleed.width, bleed.height, fit)
    : { left: 0, top: 0, right: STAGE_WIDTH, bottom: STAGE_HEIGHT };
}
