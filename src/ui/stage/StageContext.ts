import { createContext, useContext, useMemo } from 'react';
import {
  STAGE_BOX,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  windowOnStage,
  type StageBox,
  type StageFit,
} from './fitStage';

export const StageContext = createContext<StageFit>({
  scale: 1,
  left: 0,
  top: 0,
  width: STAGE_WIDTH,
  height: STAGE_HEIGHT,
});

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
 * The stage's size in stage pixels (70-phone-hike.md, section 2): 1600 × 1000,
 * or the phone stage's (its width × [440]). Inside a `ComputerBox`, 1600 × 1000.
 */
export function useStageSize(): { width: number; height: number } {
  const { width, height } = useContext(StageContext);
  return useMemo(() => ({ width, height }), [width, height]);
}

/** Which stage this is: the 1600 × 1000 one, or the phone stage (70, section 2). */
export type StageLayout = 'computer' | 'phone';

export const StageLayoutContext = createContext<StageLayout>('computer');

/** On the phone stage? (Not inside a `ComputerBox` on it, nor on the 1600 × 1000 stage.) */
export function usePhoneStage(): boolean {
  return useContext(StageLayoutContext) === 'phone';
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

/**
 * Where the map draws, in stage px (70-phone-hike.md, section 2): on the
 * phone stage, the whole window (it bleeds under the notch and the home
 * bar); elsewhere the 1600 × 1000 stage, as always.
 */
export function useMapBox(): StageBox {
  const phone = usePhoneStage();
  const w = useWindowBox();
  const box = phone ? w : STAGE_BOX;
  const { left, top, right, bottom } = box;
  return useMemo(() => ({ left, top, right, bottom }), [left, top, right, bottom]);
}
