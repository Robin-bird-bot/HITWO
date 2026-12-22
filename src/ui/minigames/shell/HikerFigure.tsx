/**
 * The little pixel hiker (Sleeping Bear's sprite, 10 × 13) in a hiker's
 * color, for the December 4 games' SVG scenes. `HikerSprites` tints the
 * frames once per color, and once per keyframe of an animated party color
 * (58-hikers-unlocks-and-crafters.md, section 19), kept; `HikerFigure` draws
 * one with its feet at (x, y), in the hiker's color this frame.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { asset } from '../../../config/assets';
import { hikerColorFrames } from '../../../minigames/hikerColor';
import type { MinigameHiker } from '../../../minigames/types';
import { useLighter } from '../../app/device';
import { useReducedMotion } from '../../app/useReducedMotion';
import { tintKey, useTintedArt } from '../tintArt';
import { useMinigameColor } from '../useMinigameColor';

const FILES = ['hiker-stand.png', 'hiker-walk-1.png', 'hiker-walk-2.png'].map(
  (f) => `minigames/sleeping-bear/${f}`,
);
export type Pose = 'stand' | 'walk1' | 'walk2';
const POSE: Readonly<Record<Pose, number>> = { stand: 0, walk1: 1, walk2: 2 };

type Sprites = (pose: Pose, color: string) => string;
const SpriteContext = createContext<Sprites>((pose) => asset(FILES[POSE[pose]]!));

/** Tints the hiker frames in every hiker's color, for the figures inside. */
export function HikerSprites({
  hikers,
  children,
}: {
  hikers: readonly MinigameHiker[];
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const light = useLighter();
  const tints = useTintedArt(
    FILES,
    hikers.flatMap((h) => hikerColorFrames(h, reduced, light)),
  );
  const sprites: Sprites = (pose, color) =>
    tints[tintKey(FILES[POSE[pose]]!, color)] ?? asset(FILES[POSE[pose]]!);
  return <SpriteContext.Provider value={sprites}>{children}</SpriteContext.Provider>;
}

/** A hiker standing (or walking) with their feet at (x, y), `scale` times the sprite's size. */
export function HikerFigure({
  hiker,
  x,
  y,
  pose = 'stand',
  scale = 1.4,
  flip = false,
  opacity = 1,
}: {
  hiker: MinigameHiker;
  x: number;
  y: number;
  pose?: Pose;
  scale?: number;
  flip?: boolean;
  opacity?: number;
}) {
  const sprites = useContext(SpriteContext);
  const color = useMinigameColor(hiker);
  const w = 10 * scale;
  const h = 13 * scale;
  return (
    <image
      href={sprites(pose, color)}
      x={flip ? -x - w / 2 : x - w / 2}
      y={y - h}
      width={w}
      height={h}
      opacity={opacity}
      transform={flip ? 'scale(-1 1)' : undefined}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
