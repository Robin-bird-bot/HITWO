/** Is this a touch screen (a phone or tablet)? On-screen buttons show then. */
export const coarsePointer = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
