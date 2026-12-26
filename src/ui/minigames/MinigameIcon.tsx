/**
 * Each minigame's small line icon (the testing tab's list, the pop-up's
 * banner diamonds and "The game"), in the current color.
 */
import type { ReactNode } from 'react';

const PATHS: Readonly<Record<string, ReactNode>> = {
  // A cairn of three stones.
  cairnStacker: (
    <>
      <path d="M8 20h8l-1-3H9zM9 16h6l-1-3h-4zM10 12h4l-1-3h-2z" />
    </>
  ),
  // A die.
  hikerDice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01" />
    </>
  ),
  // Two cards, one turned up.
  raccoonCards: (
    <>
      <path d="M4 6h9v13H4zM11 4l8 2-3 13-3-1" />
      <path d="M7 10h3M8.5 8.5v3" />
    </>
  ),
  // A steaming mug.
  cocoaCounter: (
    <>
      <path d="M6 10h10v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM16 12h2a2 2 0 0 1 0 4h-2M9 7q1-2 0-4M13 7q1-2 0-4" />
    </>
  ),
  // A note over a fire.
  campfireSingAlong: (
    <>
      <path d="M8 20h8M10 20q-3-4 2-8q5 4 2 8M14 4v6a2 2 0 1 1-2-2" />
    </>
  ),
  // A thing dropping between two bins (Sort Resource).
  sortResource: (
    <>
      <path d="M3 13h7v7H3zM14 13h7v7h-7z" />
      <circle cx="12" cy="5" r="2.5" />
      <path d="M10 8l-3 3M14 8l3 3" />
    </>
  ),
  // A hand's shadow, like a rabbit's head (Shadow Puppets).
  shadowPuppets: (
    <>
      <path d="M9 21v-4c-3-1-4-3-4-6 0-1 2-2 3-1l2 2V4c0-1.500 2.500-1.500 2.500 0v6-5c0-1.500 2.500-1.500 2.500 0v7c2 0 3 1 3 3 0 3-2 4-3 4v2z" />
    </>
  ),
  // A pan with an egg in it (Bear Breakfast).
  bearBreakfast: (
    <>
      <circle cx="9.5" cy="13.5" r="7" />
      <circle cx="9.5" cy="13.5" r="2.5" />
      <path d="M14.500 8.500L21.500 2.500" />
    </>
  ),
  // A slingshot (Cover Me!).
  coverMe: (
    <>
      <path d="M12 21v-8M12 13C8 12 6 9 6 4M12 13c4-1 6-4 6-9" />
      <path d="M6 5l6 3 6-3" />
    </>
  ),
  // A canoe and its paddle (Canoe Carry).
  canoeCarry: (
    <>
      <path d="M2.5 11c2.5 6 16.5 6 19 0-4 2-15 2-19 0z" />
      <path d="M16 4l-6 14" />
    </>
  ),
  // A compass (Map & Compass).
  mapCompass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6l2.5 6-2.5 6-2.5-6z" />
    </>
  ),
  // A maze's walls (Lost in the Maze).
  lostMaze: (
    <>
      <path d="M3 3h18v18H7M3 21V7h10v4" />
      <path d="M7 17V11h6M17 7v10h-6v-2" />
    </>
  ),
  // A basket on a line (Supply Line).
  supplyLine: (
    <>
      <path d="M2 5l20-2M12 4v5M7 12l5-3 5 3" />
      <path d="M6 12h12l-2 8H8zM7 16h10" />
    </>
  ),
  // An axe and a pickaxe, crossed (Trail Crew).
  trailCrew: (
    <>
      <path d="M5 21L15 7M13 4l6 4-2 4-6-4z" />
      <path d="M19 21L9 7M3 9c1-4 5-6 9-5" />
    </>
  ),
  // A tent in a maze's walls (Build-a-Tent).
  buildTent: (
    <>
      <path d="M10 3H3v18h18V3h-7M7 7v4M17 7v4" />
      <path d="M7 17l5-7 5 7zM12 13v4" />
    </>
  ),
  // A maze corner with berries.
  berryPatch: (
    <>
      <path d="M4 4h16v16H4zM8 4v8h8M12 16v4" />
      <path d="M16 16.5h.01M8 16.5h.01" />
    </>
  ),
  // Embers over a tent.
  emberWatch: (
    <>
      <path d="M5 20l7-9 7 9zM12 11v9M8 4l-2 3M14 3l-1 3M18 5l-2 3" />
    </>
  ),
  // Hailstones.
  hailstorm: (
    <>
      <path d="M6 6l3-2 3 2-1 3H7zM14 12l3-2 3 2-1 3h-4zM5 16l2-1 2 1-1 2H6z" />
    </>
  ),
  // A roped-off corner.
  corral: (
    <>
      <path d="M4 4h16v16H4zM4 12h8v8" />
      <path d="M16 8l-2 2M18 8l-1 3" />
    </>
  ),
  // Logs and a canoe.
  logjam: (
    <>
      <path d="M3 10h12v4H3zM17 4h4v10h-4zM7 17h12" />
    </>
  ),

  // The sun, and its beam off a mirror (Sun Spark).
  sunSpark: (
    <>
      <circle cx="6" cy="8" r="3" />
      <path d="M6 1v2M6 13v2M1 8h1M2 4l1 1M2 12l1-1M10 8h8M14 4l7 7M18 8v13" />
    </>
  ),
  // An open TrailMate with a wire hanging out (TLC Needed).
  tlcNeeded: <path d="M7 2h8v20H7zM9.5 5h3v4h-3zM10 19h2M15 8q5 0 4 4t-3 5M13 12h-3l3 3h-3" />,
  // A boulder rolled up to its hole (Clear the Trail).
  clearTrail: (
    <path d="M4 9a5 5 0 1 0 10 0a5 5 0 1 0-10 0M7 7l2-1M2 19h9M21 19h1M11 19q5 4 10 0M17 8h5M20 6l2 2-2 2" />
  ),
  // A canteen with layers of water in it (Water Filter).
  waterFilter: <path d="M9 3h6v3H9zM10 6v2M14 6v2M6 8h12v13H6zM6 13h12M6 17h12" />,
  // A leaning box with something loose in it (Tumble Box).
  tumbleBox: (
    <>
      <path d="M3 8l13-4 5 13-13 4zM12 5.3l1 3M7 13l3-1" />
      <circle cx="14" cy="14" r="2" />
    </>
  ),

  // A key (Creepy Ranger Station).
  creepyStation: (
    <>
      <circle cx="7" cy="12" r="4" />
      <path d="M11 12h10M17 12v3M20 12v2" />
    </>
  ),
  // A headlamp's beam (Abandoned Ranger Station).
  abandonedStation: (
    <>
      <circle cx="6" cy="12" r="3" />
      <path d="M9 10l12-5v14l-12-5" />
    </>
  ),
  // Two lines facing off (Line-Off).
  lineOff: (
    <>
      <path d="M3 7h9v4" />
      <path d="M21 17h-9v-4" />
      <circle cx="12" cy="12" r="0" />
    </>
  ),
  // Comb blocks and a dipper (Beekout).
  beekout: (
    <>
      <path d="M3 4h5v3H3zM10 4h5v3h-5zM17 4h4v3h-4zM6 9h5v3H6zM13 9h5v3h-5z" />
      <path d="M7 21h10" />
      <circle cx="12" cy="16" r="1.5" />
    </>
  ),
  // Ledges over lava (Floor Is Lava).
  floorIsLava: (
    <>
      <path d="M4 6h6M13 10h7M5 14h6" />
      <path d="M2 20q2-3 4 0t4 0 4 0 4 0 4 0" />
    </>
  ),
  // A rope swinging from a branch (Rope Swing).
  ropeSwing: (
    <>
      <path d="M2 3h20M12 3l5 12" />
      <circle cx="17" cy="16" r="1.5" />
      <path d="M2 21q5-3 10 0t10 0" />
    </>
  ),
  // A leaf over a mitten (Leaf Search).
  leafSearch: (
    <>
      <path d="M3 21l7-7M10 14q-1-8 9-10q1 10-9 10" />
      <path d="M13 22v-4a2 2 0 0 1 4 0v4zM17 18l2-1" />
    </>
  ),
  // A hiker dropping past a branch into a pile (Pile Jump).
  pileJump: (
    <>
      <path d="M2 2h8v3M14 9h8" />
      <circle cx="9" cy="9" r="1.5" />
      <path d="M9 11v4M6 10l3 2l3-2M7 18l2-3l2 3" />
      <path d="M4 22q8-6 16 0z" />
    </>
  ),
  // A rake over a leaf (Leaf Raker).
  leafRaker: (
    <>
      <path d="M3 21l11-11M10.5 6.5l7 7" />
      <path d="M11 7l2-2M13.5 9.5l2-2M16 12l2-2" />
      <path d="M17 21q-1-4 4-5q1 5-4 5" />
    </>
  ),
  // A cliff's edge with a flag (Coastal Cliff).
  coastalCliff: (
    <>
      <path d="M2 12h14l2 10M16 12v-7l4 2-4 2" />
      <path d="M2 20q3-2 6 0t6 0" />
    </>
  ),
  // A stone skipping on water (Rock Skipping).
  rockSkipping: (
    <>
      <ellipse cx="5" cy="8" rx="2.5" ry="1.5" />
      <path d="M7 9q3-5 6 4q2-4 4 1q2-3 3 0M2 18h20" />
    </>
  ),
  // A hook on a line over the water, a chest below (Citro Tub, the game Gone Fishin’ was).
  goneFishin: (
    <>
      <path d="M12 2v9a2.5 2.5 0 1 1-2.5-2.5M2 13q2.5-2 5 0t5 0t5 0t5 0" />
      <path d="M8 17h8v4H8zM8 19h8" />
    </>
  ),
  // A pinecone over a row of knots (Pinecone Plinko).
  pineconePlinko: (
    <>
      <ellipse cx="12" cy="6" rx="3" ry="4" />
      <path d="M5 13h0M9 13h0M15 13h0M19 13h0M7 17h0M12 17h0M17 17h0M3 21h18" />
    </>
  ),
  // Three bins, one with a star under it (Rocco's Shell Game).
  roccoShellGame: (
    <>
      <path d="M2 18l2-8h4l2 8zM10 18l2-8h4l2 8z" />
      <path d="M20 14l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L17 16.3l2-.3z" />
    </>
  ),
  // A slot machine (Snake Slots).
  snakeSlots: (
    <>
      <rect x="4" y="5" width="14" height="15" rx="2" />
      <path d="M7 10h2M11 10h2M15 10h0M18 9h2v-4" />
      <circle cx="20" cy="4" r="1.5" />
    </>
  ),
  // Two cards with a log on each (Resource Memory).
  resourceMemory: (
    <>
      <rect x="3" y="5" width="8" height="14" rx="1.5" />
      <rect x="13" y="5" width="8" height="14" rx="1.5" />
      <path d="M5 12h4M15 12h4" />
    </>
  ),
  // A trail sign on a post.
  traildle: (
    <>
      <rect x="3" y="4" width="18" height="10" rx="2" />
      <path d="M12 14v7M8 9h2M12 9h4" />
    </>
  ),
  // An apple.
  findObject: (
    <>
      <path d="M12 7c-3-2-8-1-8 5 0 5 3 9 5 9 1.2 0 2-.6 3-.6s1.8.6 3 .6c2 0 5-4 5-9 0-6-5-7-8-5z" />
      <path d="M12 7c0-2 1-4 3-4" />
    </>
  ),
  // Footprints.
  rememberPath: (
    <>
      <ellipse cx="8" cy="15" rx="3" ry="4.5" />
      <ellipse cx="16" cy="8" rx="3" ry="4.5" />
      <path d="M8 21v0M16 14v0" />
    </>
  ),
  // A bee.
  dodge: (
    <>
      <ellipse cx="12" cy="14" rx="7" ry="5" />
      <path d="M9 9.5v9M12 9v10M15 9.5v9" />
      <path d="M10 9c-2-4-6-3-5 0M14 9c2-4 6-3 5 0" />
    </>
  ),
  // A map tile with a bending trail.
  trailMap: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 15h6c2 0 3-1 3-3V3" />
    </>
  ),
  // Two cards, one turned over.
  memory: (
    <>
      <rect x="3" y="5" width="9" height="13" rx="1.5" />
      <rect x="12" y="6" width="9" height="13" rx="1.5" transform="rotate(8 16.5 12.5)" />
      <circle cx="7.5" cy="11.5" r="2" />
    </>
  ),
  // A jigsaw piece.
  picturePuzzle: (
    <path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 0 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 1 0-4z" />
  ),
  // A backpack with a tear.
  packItUp: (
    <>
      <path d="M6 8h12v13H6z" />
      <path d="M9 8V5h6v3M6 13h12" />
      <path d="M14 16l2 2-1 2" />
    </>
  ),
  // A pot with a crack.
  crackedPots: (
    <>
      <path d="M9 3h6M10 3v3c-3 1-5 4-5 8 0 4 3 7 7 7s7-3 7-7c0-4-2-7-5-8V3" />
      <path d="M12 8l-2 4 3 2-2 4" />
    </>
  ),
  // A little ghost.
  spookyGhost: (
    <>
      <path d="M6 20V10a6 6 0 0 1 12 0v10l-2-2-2 2-2-2-2 2-2-2z" />
      <circle cx="10" cy="10.5" r="1" />
      <circle cx="14" cy="10.5" r="1" />
    </>
  ),
  // A music note and a little bird.
  birdsong: (
    <>
      <path d="M9 18V5l9-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="15.5" cy="15" r="2.5" />
    </>
  ),
  // An acorn, thrown.
  squirrelTheft: (
    <>
      <path d="M7 10h10c0 6-2 10-5 10s-5-4-5-10z" />
      <path d="M6 10c0-3 3-5 6-5s6 2 6 5M12 5V3" />
      <path d="M19 15l3-2M19 19l3 1" />
    </>
  ),
  // A pie in a ring of panels, with lanes running out.
  flyBlock: (
    <>
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M5 19l2-2" />
    </>
  ),
  // A rock falling onto a ledge, with its shadow.
  fallingRocks: (
    <>
      <path d="M8 4l5-1 3 3-1 4-5 1-3-3z" />
      <path d="M2 20h20M8 17h8" />
    </>
  ),
  // A rope bridge: two sagging ropes and hangers.
  sketchyBridge: (
    <>
      <path d="M2 8q10 7 20 0M2 14q10 7 20 0" />
      <path d="M7 11v5M12 12v6M17 11v5M2 6v10M22 6v10" />
    </>
  ),
  // A pile, three tiers high, with a stink line (Minefield, the Dog Waste Zone).
  minefield: (
    <>
      <path d="M4 20h16c0-2-1.5-3-3-3h-10c-1.5 0-3 1-3 3z" />
      <path d="M7 17c0-2 1.5-3 3-3h4c1.5 0 3 1 3 3" />
      <path d="M10 14c0-2 1-3 2-4 1 1 2 2 2 4" />
      <path d="M17 7c1-1 1-2 0-3" />
    </>
  ),
  // Cracked ice.
  thinIce: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M8 3l2 6-4 4 5 2 1 6M10 9l7-1M11 15l6 3" />
    </>
  ),
  // An axe in a stump.
  trailBlocks: (
    <>
      <path d="M4 20h16M7 20v-6h10v6" />
      <path d="M12 14l5-9M15 3l4 2-2 3" />
    </>
  ),
  // A sleeping bear: Zzz.
  sleepingBear: (
    <>
      <path d="M3 19c0-5 4-8 9-8s9 3 9 8z" />
      <circle cx="7" cy="12" r="1.5" />
      <path d="M14 3h4l-4 4h4" />
    </>
  ),
  // A trash can with its lid up.
  whackoon: (
    <>
      <path d="M6 9h12l-1 12H7z" />
      <path d="M5 7l13-3M10 13v5M14 13v5" />
    </>
  ),
  // A car between lane lines.
  crossing: (
    <>
      <path d="M3 4h18M3 20h18M3 12h3M9 12h3M15 12h3" />
      <rect x="6" y="14" width="10" height="4" rx="1" />
    </>
  ),
  // A train engine on a rail.
  train: (
    <>
      <path d="M3 20h18" />
      <path d="M5 17V9h7v-3h3v3h4v8z" />
      <circle cx="8" cy="18" r="1.5" />
      <circle cx="16" cy="18" r="1.5" />
    </>
  ),
  // A raft on waves.
  rafting: (
    <>
      <rect x="6" y="6" width="12" height="9" rx="1" />
      <path d="M9 6v9M12 6v9M15 6v9M3 19c3-2 6 2 9 0s6 2 9 0" />
    </>
  ),
  // Two trunks, each with a blaze.
  trailBlazes: (
    <>
      <path d="M6 3v18M10 3v18M14 3v18M18 3v18" />
      <path d="M7 13h2M15 8h2" />
    </>
  ),
  // A jar ring and a firefly.
  fireflyCatch: (
    <>
      <circle cx="10" cy="13" r="7" />
      <circle cx="17" cy="6" r="2" />
    </>
  ),
  // Arrows out from a corner: grow or shrink.
  sizeUp: (
    <>
      <rect x="3" y="13" width="8" height="8" rx="1" />
      <path d="M13 11l7-7M14 4h6v6" />
    </>
  ),
  // A fly swatter.
  flySwatter: (
    <>
      <rect x="7" y="3" width="10" height="10" rx="1.5" />
      <path d="M12 13v8M7 8h10M12 3v10" />
    </>
  ),
  // Binoculars.
  safari: (
    <>
      <circle cx="7" cy="16" r="4" />
      <circle cx="17" cy="16" r="4" />
      <path d="M11 16h2M4.5 13l2-8h3l1 7M19.5 13l-2-8h-3l-1 7" />
    </>
  ),
  // A line of three squares turning a corner, and a piece of trash.
  campCleanup: (
    <>
      <rect x="3" y="11" width="5" height="5" rx="1" />
      <rect x="9" y="11" width="5" height="5" rx="1" />
      <rect x="9" y="17" width="5" height="5" rx="1" />
      <path d="M18 4h3M18.5 4l.5 5h1l.5-5" />
    </>
  ),
  // A trash bin.
  raccoonShuffle: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />
    </>
  ),
  // A trail sign with a question mark.
  fakeSigns: (
    <>
      <path d="M4 5h14l3 4-3 4H4z" />
      <path d="M11 13v8M10 8.2a1.6 1.6 0 1 1 2.2 1.5c-.6.3-.9.6-.9 1.3" />
    </>
  ),
  // A winding trail with a flag.
  trails: (
    <>
      <path d="M8 21c0-4 6-5 6-9s-5-4-5-8" />
      <path d="M17 3v7M17 3h4l-1 1.5 1 1.5h-4" />
    </>
  ),
  // A 4-way crossing with an arrow.
  crossroads: (
    <>
      <path d="M12 3v18M3 12h18" />
      <path d="M9 6l3-3 3 3" />
    </>
  ),
  // A climbing hold and a hand reaching.
  rockClimb: (
    <>
      <ellipse cx="15" cy="6" rx="4" ry="2.5" />
      <path d="M6 21l3-8 4-3M13 10l2-2" />
    </>
  ),
  // A bike wheel and its handlebar.
  incomingBike: (
    <>
      <circle cx="12" cy="15" r="6" />
      <path d="M12 15V9M7 6h10M12 6v3" />
    </>
  ),
  // A compass: the dial and its needle.
  wrongTurn: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9l-5 1.5L9 15l5-1.5z" />
    </>
  ),
  // A log end-on, and the saw across it.
  fallenBranch: (
    <>
      <circle cx="12" cy="14" r="7" />
      <circle cx="12" cy="14" r="3" />
      <path d="M2 8h20" />
    </>
  ),
  // Two sockets and the rope between them.
  snaggedPack: (
    <>
      <circle cx="5" cy="6" r="2.5" />
      <circle cx="19" cy="18" r="2.5" />
      <path d="M7.5 6H14v12h2.5" />
    </>
  ),
  // A pine and a winding trail.
  findPath: (
    <>
      <path d="M8 3l-5 8h3l-3 5h10l-3-5h3z" />
      <path d="M8 16v5M16 21c0-3 4-3 4-6s-4-3-4-6" />
    </>
  ),
};

export function MinigameIcon({ id, size = 22 }: { id: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[id] ?? PATHS.dodge}
    </svg>
  );
}
