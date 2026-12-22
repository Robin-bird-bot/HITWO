/**
 * Stroke icon paths (24×24 viewBox), copied from docs/mockups/Ic.dc.html.
 * Used by the Icon component on the map, the panels and the debug map.
 */
export const ICON_PATHS = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41',
  sunrise:
    'M12 2v6 M5 10.5l1.4 1.4 M2 18h2 M20 18h2 M19 10.5l-1.4 1.4 M22 22H2 M8 6l4-4 4 4 M16 18a4 4 0 0 0-8 0',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  cloud: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z',
  rain: 'M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2 M16 14v6 M8 14v6 M12 16v6',
  zap: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',
  heart:
    'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z',
  utensils:
    'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2 M7 2v20 M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3z M21 15v7',
  footprints:
    'M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0z M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0z M16 17h4 M4 13h4',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3',
  hammer:
    'M15 12l-8.5 8.5a2.12 2.12 0 0 1-3-3L12 9 M17.64 15 22 10.64 M20.91 11.7l-1.25-1.25a3.2 3.2 0 0 1-.93-2.25v-.86L16.01 4.6A5.56 5.56 0 0 0 12.07 3H9l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h2.47l2.26 1.91',
  flame:
    'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  sprout:
    'M7 20h10 M10 20c5.5-2.5.8-6.4 3-10 M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z',
  eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  bag: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z M3 6h18 M16 10a4 4 0 0 1-8 0',
  book: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20',
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M18 15l-6-6-6 6',
  /** Two chevrons up: an extreme challenge space (49, section 7). */
  chevronsUp: 'M17 11l-5-5-5 5 M17 18l-5-5-5 5',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  trash: 'M3 6h18 M8 6V4h8v2 M6 6l1 15h10l1-15 M10 11v6 M14 11v6',
  star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  alert:
    'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01',
  split: 'M16 3h5v5 M8 3H3v5 M12 22v-8.3a4 4 0 0 0-1.2-2.8L3 3 M15 9l6-6',
  sign: 'M12 13v8 M12 3v3 M18 6a2 2 0 0 1 1.4.6l2.3 2.3a1.4 1.4 0 0 1 0 2l-2.3 2.3a2 2 0 0 1-1.4.6H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z',
  package: 'M21 8 12 3 3 8v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8 M7.5 5.5l9 5',
  tent: 'M3.5 21 14 3 M20.5 21 10 3 M15.5 21 12 15l-3.5 6 M2 21h20',
  /** Phase 12c (39, #3): clearer tile icons. */
  swords:
    'M14.5 17.5 3 6V3h3l11.5 11.5 M13 19l6-6 M16 16l4 4 M19 21l2-2 M14.5 6.5 18 3h3v3l-3.5 3.5 M5 14l4 4 M7 17l-3 3 M3 19l2 2',
  /** The Extreme Challenge's three swords (80, section 2): the crossed pair, a little lower… */
  swordsTripleBack:
    'M14.5 19 3 7.5V4.5h3l11.5 11.5 M13 20.5l6-6 M16 17.5l4 4 M19 22.5l2-2 M14.5 8 18 4.5h3v3l-3.5 3.5 M5 15.5l4 4 M7 18.5l-3 3 M3 20.5l2 2',
  /** …and the upright sword in front of them. */
  swordsTripleFront: 'M12 1.2l1.7 2.3v10.5h-3.4V3.5z M8.6 14h6.8 M12 14v5 M10.6 21.6h2.8',
  campfire:
    'M12 2c1 3 2.5 3.5 3.5 4.5A5 5 0 0 1 17 10a5 5 0 1 1-10 0c0-.3 0-.6.1-.9a2 2 0 1 0 3.3-2C8 4.5 11 2 12 2z M5 22l14-4 M5 18l14 4',
  binoculars:
    'M10 10h4 M19 7V4a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3 M20 21a2 2 0 0 0 2-2v-3.85c0-1.39-2-2.96-2-4.83V8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v11a2 2 0 0 0 2 2z M22 16H2 M4 21a2 2 0 0 1-2-2v-3.85c0-1.39 2-2.96 2-4.83V8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2z M9 7V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v3',
  flag: 'M4 22V4 M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3 M12 17h.01',
  tower: 'M8 22l1.5-10h5L16 22 M6 12h12 M5 8h14l-2 4H7z M12 8V2 M12 2h4l-1 1.5 1 1.5h-4',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  crosshair: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M12 2v3 M12 19v3 M2 12h3 M19 12h3',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  check: 'M20 6 9 17l-5-5',
  medical: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  sparkles:
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z M5 3v4 M3 5h4 M19 17v4 M17 19h4',
  droplet:
    'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z',
  battery:
    'M3 7h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M22 11v2 M5 10v4',
  acorn: 'M4 9c0-3 3.6-5 8-5s8 2 8 5H4z M6 9c0 6 3 10.5 6 12 3-1.5 6-6 6-12 M12 4V2',
  backpack:
    'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2 M8 21v-5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v5 M8 10h8',
  shirt:
    'M20.4 3.5 16 2a4 4 0 0 1-8 0L3.6 3.5a2 2 0 0 0-1.3 2.2l.6 3.5a1 1 0 0 0 1 .8H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.2a1 1 0 0 0 1-.8l.6-3.5a2 2 0 0 0-1.4-2.2z',
  boot: 'M5 3h6v8l7 3a3 3 0 0 1 2 2.8V19H4V4z M4 15h16',
  x: 'M18 6 6 18 M6 6l12 12',
  paw: 'M11 4a2 2 0 1 0-4 0 2 2 0 0 0 4 0z M18 8a2 2 0 1 0-4 0 2 2 0 0 0 4 0z M20 16a2 2 0 1 0-4 0 2 2 0 0 0 4 0z M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.05Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10z',
  user: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  road: 'M4 19 8 5 M16 5l4 14 M12 6v2 M12 11v2 M12 16v2',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 8h.01 M16 8h.01 M12 12h.01 M8 16h.01 M16 16h.01',
  shield:
    'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
  /** Added in Phase 10.6 for Wind: three gusts, in the same stroke style. */
  wind: 'M12.8 19.6A2 2 0 1 0 14 16H2 M17.5 8a2.5 2.5 0 1 1 2 4H2 M9.8 4.4A2 2 0 1 1 11 8H2',
  /** Added in Phase 6 for Frozen and Shivering, in the same stroke style. */
  snowflake:
    'M12 2v20 M3.3 7l17.4 10 M3.3 17l17.4-10 M9.5 3.5 12 6l2.5-2.5 M9.5 20.5 12 18l2.5 2.5 M3.6 10.4l3.4-1-1-3.4 M20.4 13.6l-3.4 1 1 3.4 M3.6 13.6l3.4 1-1 3.4 M20.4 10.4l-3.4-1 1-3.4',
  /** Added in Phase 6 for Ringing Ears. */
  ear: 'M6 8.5a6 6 0 0 1 12 0c0 3.5-2.5 4.5-3.5 6.5S13 19 10.5 20 6 19 6 16.5 M15 8.5a3 3 0 0 0-6 0c0 1.5 1 2 2 2.5',
  /**
   * Added Dec 6 for the Merchant's pop-up on a tile (51, section 4): a roof,
   * a scalloped awning, two poles and a counter.
   */
  popup:
    'M4 9 L6 4 H18 L20 9 M4 9 q1.33 2.4 2.67 0 q1.33 2.4 2.66 0 q1.34 2.4 2.67 0 q1.33 2.4 2.67 0 q1.33 2.4 2.66 0 q1.34 2.4 2.67 0 M6 11.5 V20 M18 11.5 V20 M5 15.5 H19',
  /** Added Dec 6 for the Traveling Trader (51, section 4): ⇄. */
  /** ↻: the pop-up's new stock (53-dec-7, section 7). */
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36L21 8 M21 3v5h-5',
  swap: 'M8 4 L4 8 L8 12 M4 8 H17 M16 12 L20 16 L16 20 M20 16 H7',
  /** Added Dec 10 for How are you playing? (60, section 1): a laptop (lucide). */
  laptop:
    'M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16',
  /** A phone held sideways: the round button on the left, the camera on the right. */
  phone:
    'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M18 12h.01 M7 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  /** Safari's Share (the Safari tip, 60 section 4): a box with an arrow up out of it. */
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M16 6l-4-4-4 4 M12 2v13',
} as const;

/**
 * Icons drawn in two layers (80, section 2): `front` sits over `back`, with a
 * halo in the color behind the icon, so its lines don't tangle with the ones
 * under them.
 */
export const ICON_LAYERS = {
  swordsTriple: { back: 'swordsTripleBack', front: 'swordsTripleFront' },
} as const satisfies Record<string, { back: PathName; front: PathName }>;

type PathName = keyof typeof ICON_PATHS;
export type IconName = PathName | keyof typeof ICON_LAYERS;
