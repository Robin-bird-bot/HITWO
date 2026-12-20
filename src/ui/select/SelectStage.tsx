/**
 * Hiker Select's stage (71-phone-select-and-audit.md, section 10): in Phone
 * mode with Phone layout NEW it's the phone stage, as the hike's is
 * (70-phone-hike.md, section 13); otherwise today's 1600 × 1000 stage. The
 * swirl fills the whole window behind either.
 */
import type { ReactNode } from 'react';
import { usePhoneLayout } from '../app/device';
import { Stage } from '../stage/Stage';
import { SelectBackground } from './background/SelectBackground';

export function SelectStage({ children }: { children: ReactNode }) {
  const phone = usePhoneLayout();
  return (
    <Stage backdrop={<SelectBackground />} layout={phone ? 'phone' : 'computer'}>
      {children}
    </Stage>
  );
}
