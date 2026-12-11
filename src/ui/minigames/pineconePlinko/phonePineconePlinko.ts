/**
 * Pinecone Plinko on a phone (60-phone-controls.md, sections 8 and 8.7): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, sections 8 and 8.7; words from 59-60-game-text.md): a tap aims and drops. */
export const PHONE: PhoneScheme = {
  game: 'pineconePlinko',
  onGame: [{ gesture: 'tap', does: 'drop the pinecone there' }],
  // The game's hint says to slide first: on a phone a tap does both (Claude's words, section 5).
  hint: 'TAP WHERE TO DROP THE PINECONE. EACH SLOT SHOWS ITS PRIZE.',
};
