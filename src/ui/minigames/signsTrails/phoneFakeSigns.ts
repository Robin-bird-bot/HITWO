/**
 * Fake Trail Signs on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md): REAL is R, FAKE is F. */
export const PHONE: PhoneScheme = {
  game: 'fakeSigns',
  left: [{ kind: 'button', id: 'real', label: 'REAL', key: 'r' }],
  right: [{ kind: 'button', id: 'fake', label: 'FAKE', key: 'f' }],
  onGame: [{ gesture: 'tap', does: 'its own REAL and FAKE too' }],
};
