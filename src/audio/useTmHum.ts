/**
 * The TrailMate hum (36-phase-12b.md, section 3): Wyatt's computer-hum
 * recording, `ui.tmHum`, very quiet under every TrailMate screen (loading,
 * the challenge pop-up's minigame preview, and the TrailMate looks for
 * crafting and packing). Only one plays: each screen that wants it claims
 * it, and it fades out when the last one lets go.
 */
import { useEffect } from 'react';
import { BALANCE } from '../config/balance';
import { loop, type LoopHandle } from './engine';

const FADE = BALANCE.audio.tmHum.fadeSec;
let claims = 0;
let hum: LoopHandle | null = null;

export function useTmHum(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    claims += 1;
    if (claims === 1) hum = loop('ui.tmHum', { fadeIn: FADE });
    return () => {
      claims -= 1;
      if (claims > 0) return;
      hum?.fadeOut(FADE);
      hum = null;
    };
  }, [on]);
}
