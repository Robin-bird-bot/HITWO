/**
 * The Trail Infoboard (docs/design/25-challenges-on-the-map.md, section 2),
 * with its Phase 12c look (39-phase-12c.md, #2; mockups/phase-12c/infoboard):
 * a trailhead kiosk over the blurred trail map, with the biome's challenge
 * pool as posters around a laminated map, and two park fee boxes.
 *
 * - **PIN ONE MORE** ([1] cap): an acorn cap arcs from the purse into the
 *   box's slot, the box jiggles, and a face-down poster flips up with its pin popping in.
 * - **WHERE IS IT?** ([3] caps): the acorn flies, the face-up posters glow,
 *   and picking one finds its nearest tile. The "found" card shows where;
 *   then the board closes, the map pans there and a pin drops. Caps leave
 *   the purse only when a poster is picked, so CANCEL loses nothing.
 * - **Not enough caps:** the box shakes and its price turns red.
 *
 * The clink plays as the acorn lands (`infoboard.clink`); the shake rattles.
 * Every part is CSS or SVG over the 8 textures in `public/assets/infoboard/`.
 */
import { CARDS } from '../../content/challenges';
import { useOpenSound } from '../../audio/uiSounds';
import { sfx } from '../../audio/engine';
import { useIsPhone } from '../app/device';
import { boxOf, type Box } from '../app/fromScreen';
import { PhonePosterRead } from './PhonePosterRead';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { Action, BiomeId, GameState, TileId } from '../../engine';
import { boardOf, posterIds, tilesLeft } from '../../engine/challenges/infoboard';
import { useReducedMotion } from '../app/useReducedMotion';
import styles from './InfoboardWindow.module.css';
import { Icon } from '../icons/Icon';
import { pairNames, SPECIAL_LOOK } from '../map/looks';
import { signShown } from '../../engine/challenges/trailSign';
import {
  CAP_ICON,
  POSTER,
  hexPoints,
  miniMap,
  posterOf,
  spotsFor,
  stepsTo,
  type Poster,
} from './posters';
import { BIOMES, type BaseBiome } from '../../content/biomes';
import { runnerColors } from '../loading/runner';
import { useFit } from '../hikers/fitText';

const IB = BALANCE.challenges.infoboard;
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
/** The printed map's land colors, by biome. */
const BASE_LAND: Record<BaseBiome, [string, string, string]> = {
  meadow: ['#e8e0c4', '#cfd8a8', '#c4d09a'],
  borealForest: ['#e2e0c4', '#b9cc9c', '#a9c08e'],
  alpine: ['#e9e6dc', '#d4d6cc', '#c7ccc6'],
};
/**
 * The printed map's three tones: the first three biomes' as before, and each
 * new biome's loading screen color and its two light colors (43-phase-12f.md,
 * section 6).
 */
function landTones(biome: BiomeId): [string, string, string] {
  if (biome === 'meadow' || biome === 'borealForest' || biome === 'alpine') return BASE_LAND[biome];
  const c = runnerColors(biome);
  return [c.screen, c.light, c.light2];
}
/** The printed map's trees (the prototype's). */
const TREES: readonly [number, number][] = [
  [40, 60],
  [58, 52],
  [76, 62],
  [250, 48],
  [268, 58],
  [30, 240],
  [48, 250],
  [240, 238],
  [258, 246],
  [276, 236],
  [36, 300],
  [54, 310],
];
/** The 8 textures (512 px tiles that repeat). */
const TEXTURES = [
  'wood-plank',
  'wood-sign',
  'bark',
  'cork',
  'steel-green',
  'paper',
  'kraft',
  'shingle',
] as const;
const TEX_VARS = Object.fromEntries(
  TEXTURES.map((t) => [`--tex-${t}`, `url("${asset(`infoboard/${t}.webp`)}")`]),
) as CSSProperties;
/** Pushpin colors, in turn. */
const PIN_COLORS = ['red', 'yellow', 'blue', 'green'] as const;
/** The cork's corner on the stage (the frame's corner plus its 24 px border). */
const CORK = { x: 236 + 24, y: 190 + 24 };
const BOXES = { pin: 582, find: 812 } as const;
const BOX_TOP = 688;
const BOX_W = 206;
type BoxId = keyof typeof BOXES;
/** Where the acorn starts: the purse's acorn. */
const PURSE_ACORN = [64, 892] as const;

interface Props {
  state: GameState;
  /** Applies an action; false when the game refused it. */
  dispatch(action: Action): boolean;
  onClose(): void;
  /** WHERE IS IT? found a tile: close the board, pan the map there and drop a pin. */
  onShow(tileId: TileId): void;
}

export function InfoboardWindow({ state, dispatch, onClose, onShow }: Props) {
  useOpenSound('infoboard.open');
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const board = boardOf(state);
  const pool = posterIds(state);
  const posters = pool.map((id) => posterOf(state, id)).filter((p): p is Poster => !!p);
  const spots = spotsFor(posters.length);

  const [tip, setTip] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  /** While an acorn flies: the posters to keep showing face up (the new one flips on landing). */
  const [shownUp, setShownUp] = useState<string[] | null>(null);
  const [popped, setPopped] = useState<string[]>([]);
  const [jiggle, setJiggle] = useState<BoxId | null>(null);
  const [no, setNoBox] = useState<BoxId | null>(null);
  // Not enough caps: the box shakes, with a rattle.
  const setNo = (box: SetStateAction<BoxId | null>) => {
    if (typeof box === 'string') sfx('infoboard.shake');
    setNoBox(box);
  };
  const [nope, setNope] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  /** WHERE IS IT? paid for in the purse but not spent yet (spent when a poster is picked). */
  const [owed, setOwed] = useState(0);
  const [flight, setFlight] = useState<{ box: BoxId; then(): void } | null>(null);
  /** The found card: which poster, and the found list's length before it. */
  const [reveal, setReveal] = useState<{ cardId: string; at: number } | null>(null);
  const acornRef = useRef<HTMLImageElement>(null);

  const faceUp = shownUp ?? board.faceUp;
  const allPosted = pool.every((id) => board.faceUp.includes(id));
  const nothingLeft = !board.faceUp.some((id) => tilesLeft(state, id).length > 0);

  // The acorn's arc from the purse to the box's slot (the prototype's path).
  useEffect(() => {
    if (!flight) return;
    const land = () => {
      sfx('infoboard.clink');
      setFlight(null);
      setJiggle(flight.box);
      window.setTimeout(flight.then, reduced ? 0 : 380);
    };
    const el = acornRef.current;
    if (reduced || !el?.animate) {
      land();
      return;
    }
    const [sx, sy] = PURSE_ACORN;
    // Into the lid's coin slot.
    const [bx, by] = [BOXES[flight.box] + BOX_W / 2 - 22, BOX_TOP + 11 - 22];
    const mid = [(sx + bx) / 2, Math.min(sy, by) - 120] as const;
    const steps: Keyframe[] = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const u = 1 - t;
      const x = u * u * sx + 2 * u * t * mid[0] + t * t * bx;
      const y = u * u * sy + 2 * u * t * mid[1] + t * t * (by - 50);
      steps.push({
        transform: `translate(${x}px, ${y}px) rotate(${t * 540}deg)`,
        offset: t * 0.72,
      });
    }
    steps.push({ transform: `translate(${bx}px, ${by - 50}px) rotate(540deg)`, offset: 0.78 });
    steps.push({
      transform: `translate(${bx}px, ${by + 6}px) rotate(540deg) scale(.7)`,
      opacity: 1,
      offset: 0.95,
    });
    steps.push({
      transform: `translate(${bx}px, ${by + 14}px) rotate(540deg) scale(.6)`,
      opacity: 0,
      offset: 1,
    });
    const anim = el.animate(steps, { duration: 1050, easing: 'ease-in-out', fill: 'forwards' });
    anim.onfinish = land;
    return () => anim.cancel();
  }, [flight, reduced]);

  // Escape: stop picking, or close the board.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || reveal) return;
      if (picking) {
        setPicking(false);
        setOwed(0);
      } else if (!busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picking, busy, reveal, onClose]);

  const pin = () => {
    if (busy || picking || allPosted) return;
    if (state.caps < IB.pinCaps) return setNo('pin');
    const before = board.faceUp;
    if (!dispatch({ type: 'infoboardPin' })) return setNo('pin');
    setBusy(true);
    setShownUp(before);
    setBump((b) => b + 1);
    setFlight({
      box: 'pin',
      then: () => {
        setShownUp(null);
        // The ones still down then: whichever just flipped up pops its pin in.
        setPopped((p) => [...p, ...pool.filter((id) => !before.includes(id))]);
        window.setTimeout(() => setBusy(false), reduced ? 0 : 1100);
      },
    });
  };

  const find = () => {
    if (busy || picking || nothingLeft) return;
    if (state.caps < IB.findCaps) return setNo('find');
    setBusy(true);
    setOwed(IB.findCaps);
    setBump((b) => b + 1);
    setFlight({
      box: 'find',
      then: () => {
        setBusy(false);
        setPicking(true);
      },
    });
  };

  const pick = (p: Poster) => {
    if (!picking || !faceUp.includes(p.id)) return;
    if (p.left === 0) return setNope(p.id);
    const at = board.found.length;
    if (!dispatch({ type: 'infoboardFind', cardId: p.id })) return;
    setPicking(false);
    setOwed(0);
    setTip(null);
    setReveal({ cardId: p.id, at });
  };

  const tipPoster = tip ? posters.find((p) => p.id === tip) : undefined;
  // The held pin's box, for its ring on a phone (read once, as it opens).
  const [held, setHeld] = useState<{ id: string; box: Box | null } | null>(null);
  const openTip = (id: string, el: Element) => {
    setTip(id);
    if (phone) setHeld({ id, box: boxOf(el) });
  };
  const heldBox = (id: string): Box | null => (held?.id === id ? held.box : null);
  const tipSpot = tipPoster ? spots[posters.indexOf(tipPoster)] : undefined;
  const foundTile = reveal ? board.found[reveal.at] : undefined;
  const biome = BIOMES[state.section.biome].caps;
  // A long biome's name shrinks to stay on the sign, clear of its two bolts.
  const signRef = useRef<HTMLHeadingElement>(null);
  useFit(signRef, biome, { mode: 'width', min: 28, pad: 104 });

  const notes = posters.length <= 6;
  return (
    <div
      className={styles.root}
      data-dim-on=""
      style={TEX_VARS}
      data-picking={picking || undefined}
      role="dialog"
      aria-label="Trail Infoboard"
      onClick={() => setTip(null)}
    >
      <div className={styles.scrim} />
      <div className={styles.post} style={{ left: 196 }} />
      <div className={styles.post} style={{ left: 1348 }} />
      <Roof />
      <div className={styles.fascia} />
      <div className={styles.frame}>
        <Bolt style={{ left: 7, top: 7 }} />
        <Bolt style={{ right: 7, top: 7 }} />
        <Bolt style={{ left: 7, bottom: 7 }} />
        <Bolt style={{ right: 7, bottom: 7 }} />
        <div className={styles.cork}>
          <PrintedMap state={state} biome={biome} />
          {notes && (
            <>
              <div className={styles.sticky} style={{ left: 252, top: 318, rotate: '-4deg' }}>
                PACK IT IN
                <br />
                PACK IT OUT
              </div>
              <span className={styles.tape} style={{ left: 278, top: 308, rotate: '-8deg' }} />
              <div className={styles.indexCard} style={{ left: 752, top: 372, rotate: '-5deg' }}>
                STAY ON
                <br />
                THE TRAIL
              </div>
              <Pin color="blue" style={{ left: 810, top: 366 }} />
            </>
          )}
          {posters.map((p, i) => {
            const s = spots[i]!;
            const up = faceUp.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={styles.poster}
                style={{
                  left: s.x,
                  top: s.y,
                  width: POSTER.w,
                  height: POSTER.h,
                  transform: `rotate(${s.r}deg)${s.scale !== 1 ? ` scale(${s.scale})` : ''}`,
                }}
                data-up={up || undefined}
                data-down={!up || undefined}
                data-found={(up && p.left === 0) || undefined}
                data-pop={(up && popped.includes(p.id)) || undefined}
                data-poster={p.id}
                data-nope={nope === p.id || undefined}
                aria-label={up ? `${p.name}, ${p.kind.toLowerCase()}` : 'A poster, face down'}
                onMouseEnter={(e) => up && openTip(p.id, e.currentTarget)}
                onMouseLeave={() => setTip((t) => (t === p.id ? null : t))}
                onFocus={() => up && setTip(p.id)}
                onBlur={() => setTip((t) => (t === p.id ? null : t))}
                onAnimationEnd={() => setNope((n) => (n === p.id ? null : n))}
                onClick={(e) => {
                  e.stopPropagation();
                  if (picking) pick(p);
                  else if (up) openTip(p.id, e.currentTarget);
                }}
              >
                <span className={styles.pin} data-color={PIN_COLORS[i % PIN_COLORS.length]} />
                <div className={styles.inner}>
                  <div className={styles.face}>
                    <div className={styles.art}>
                      {p.thumb ? (
                        <img src={p.thumb} alt="" draggable={false} />
                      ) : (
                        <div className={styles.noArt} />
                      )}
                    </div>
                    <div className={styles.posterName}>{p.name.toUpperCase()}</div>
                    <div className={styles.posterKind}>
                      <span>{p.kind}</span>
                      <span className={styles.posterTier}>{p.tier}</span>
                    </div>
                  </div>
                  <div className={styles.back}>
                    <b>?</b>
                    <i>{IB.pinCaps} CAP TO PIN</i>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.sign}>
        <h1 ref={signRef}>{biome} TRAILHEAD</h1>
        <p>TRAIL INFORMATION</p>
        <Bolt style={{ left: 20, top: 41 }} />
        <Bolt style={{ right: 20, top: 41 }} />
      </div>

      <div className={styles.ledge} />

      <TipBox
        id="pin"
        price={IB.pinCaps}
        what="PIN ONE MORE"
        closed={allPosted ? 'ALL POSTED' : undefined}
        jiggle={jiggle === 'pin'}
        no={no === 'pin'}
        chips={[
          { left: 30, bottom: 14, width: 14 },
          { right: 44, top: 30, width: 9 },
        ]}
        onClick={pin}
        onAnimationEnd={() => {
          setJiggle((j) => (j === 'pin' ? null : j));
          setNo((n) => (n === 'pin' ? null : n));
        }}
      />
      <TipBox
        id="find"
        price={IB.findCaps}
        what="WHERE IS IT?"
        closed={nothingLeft ? 'NOTHING LEFT' : undefined}
        jiggle={jiggle === 'find'}
        no={no === 'find'}
        chips={[
          { left: 120, bottom: 12, width: 12 },
          { left: 36, top: 32, width: 8 },
        ]}
        onClick={find}
        onAnimationEnd={() => {
          setJiggle((j) => (j === 'find' ? null : j));
          setNo((n) => (n === 'find' ? null : n));
        }}
      />

      <div className={styles.purse} data-bump={bump || undefined} key={bump}>
        <img src={CAP_ICON} alt="" />
        <span className={styles.purseLabel}>
          PARTY
          <br />
          PURSE
        </span>
        <span className={styles.purseCount}>{state.caps - owed}</span>
      </div>
      <div className={styles.help}>
        {/* A phone has no hover: a long-press reads it (60, sections 9 and 12). */}
        <b>{phone ? 'PRESS AND HOLD A POSTER' : 'HOVER A POSTER'}</b> to read it. Drop {IB.pinCaps}{' '}
        cap{IB.pinCaps === 1 ? '' : 's'} to pin up another, or {IB.findCaps} to find one on the map.
      </div>
      <button
        type="button"
        className={styles.close}
        aria-label="Back to the trail"
        title="Back to the trail"
        disabled={busy}
        onClick={onClose}
      >
        ✕
      </button>

      {picking && (
        <div className={styles.banner}>
          WHICH ONE? PICK A POSTER
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPicking(false);
              setOwed(0);
            }}
          >
            CANCEL
          </button>
        </div>
      )}
      {flight && <img ref={acornRef} className={styles.acorn} src={CAP_ICON} alt="" />}

      {/* In Phone mode, a held poster opens full size, its words beside it (71, sections 5 and 9). */}
      {tipPoster && tipSpot && !picking && phone && (
        <PhonePosterRead
          full={tipPoster.art}
          thumb={tipPoster.thumb}
          name={tipPoster.name}
          held={heldBox(tipPoster.id)}
          words={<TipWords poster={tipPoster} />}
        />
      )}
      {tipPoster && tipSpot && !picking && !phone && (
        <div
          className={styles.tip}
          style={{
            left:
              CORK.x + tipSpot.x + POSTER.w * tipSpot.scale + 14 + 320 > 1590
                ? CORK.x + tipSpot.x - 334
                : CORK.x + tipSpot.x + POSTER.w * tipSpot.scale + 14,
            top: Math.min(CORK.y + tipSpot.y, 1000 - 220),
          }}
        >
          <TipWords poster={tipPoster} />
        </div>
      )}

      {reveal && foundTile && (
        <FoundCard
          state={state}
          poster={posters.find((p) => p.id === reveal.cardId)}
          tileId={foundTile}
          onShow={() => onShow(foundTile)}
        />
      )}
    </div>
  );
}

const Bolt = ({ style }: { style: CSSProperties }) => (
  <span className={styles.bolt} style={style} />
);

const Pin = ({ color, style }: { color: (typeof PIN_COLORS)[number]; style: CSSProperties }) => (
  <span className={styles.loosePin} data-color={color} style={style} />
);

/** A fixed seed, so the roof's shingles never change between openings. */
function shingleRows(): { y: number; row: [number, number, string, number][] }[] {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const tones = [
    '#5b4532',
    '#664d37',
    '#6f553c',
    '#5f4834',
    '#76593f',
    '#634b36',
    '#6a5039',
    '#544030',
  ];
  const rows: { y: number; row: [number, number, string, number][] }[] = [];
  for (let r = 0; r < 7; r++) {
    const y = r * 24 - 8;
    let x = -20 - rnd() * 30;
    const row: [number, number, string, number][] = [];
    while (x < 1320) {
      const w = 30 + rnd() * 30;
      row.push([x, w, tones[Math.floor(rnd() * tones.length)]!, 0]);
      x += w;
    }
    rows.push({ y, row });
  }
  // Each shingle's small tilt, drawn last to first like the prototype.
  for (let r = rows.length - 1; r >= 0; r--) {
    for (const sh of rows[r]!.row) sh[3] = (rnd() - 0.5) * 2;
  }
  return rows;
}
const SHINGLES = shingleRows();
const ROW_H = 24;

/** Cedar shingles on a gabled roof, with a ridge cap and dark barge boards. */
function Roof() {
  const bark = asset('infoboard/bark.webp');
  const parts: ReactNode[] = [];
  for (let r = SHINGLES.length - 1; r >= 0; r--) {
    const { y, row } = SHINGLES[r]!;
    parts.push(
      <rect
        key={`s${r}`}
        x={-20}
        y={y + ROW_H + 6}
        width={1340}
        height={7}
        fill="rgba(0,0,0,.42)"
      />,
    );
    row.forEach(([x, w, c, tilt], k) => {
      parts.push(
        <g key={`${r}-${k}`}>
          <rect x={x + 1} y={y + tilt} width={w - 2.5} height={ROW_H + 6} rx={1.5} fill={c} />
          <rect
            x={x + 1}
            y={y + tilt}
            width={w - 2.5}
            height={ROW_H + 6}
            fill="url(#ib-grain)"
            opacity={0.55}
            style={{ mixBlendMode: 'overlay' }}
          />
          <rect
            x={x + 1}
            y={y + ROW_H + 3 + tilt}
            width={w - 2.5}
            height={2}
            fill="rgba(255,225,180,.16)"
          />
        </g>,
      );
    });
  }
  return (
    <div className={styles.roof}>
      <svg width="1300" height="140" viewBox="0 0 1300 140" aria-hidden>
        <defs>
          <clipPath id="ib-roof">
            <path d="M118 0 H1182 L1300 128 H0 Z" />
          </clipPath>
          <pattern id="ib-grain" width="256" height="256" patternUnits="userSpaceOnUse">
            <image href={bark} width="256" height="256" />
          </pattern>
          <linearGradient id="ib-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".10" />
            <stop offset="1" stopColor="#000" stopOpacity=".28" />
          </linearGradient>
        </defs>
        <g clipPath="url(#ib-roof)">{parts}</g>
        <path d="M118 0 H1182 L1300 128 H0 Z" fill="url(#ib-light)" />
        <rect x={110} y={-2} width={1080} height={12} rx={4} fill="#3a2b20" />
        <path
          d="M118 0 L0 128 M1182 0 L1300 128"
          stroke="#2a1e15"
          strokeWidth={12}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function TipBox({
  id,
  price,
  what,
  closed,
  jiggle,
  no,
  chips,
  onClick,
  onAnimationEnd,
}: {
  id: BoxId;
  price: number;
  what: string;
  closed: string | undefined;
  jiggle: boolean;
  no: boolean;
  /** A few paint chips on the steel (where, and how wide). */
  chips: CSSProperties[];
  onClick(): void;
  onAnimationEnd(): void;
}) {
  return (
    <button
      type="button"
      className={styles.box}
      style={{ left: BOXES[id] }}
      disabled={!!closed}
      data-jiggle={jiggle || undefined}
      data-no={no || undefined}
      aria-label={closed ? `${what} ${closed.toLowerCase()}` : `${what}: ${price} caps`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onAnimationEnd={onAnimationEnd}
    >
      <div className={styles.boxBody} />
      <div className={styles.lid}>
        <div className={styles.slot} />
      </div>
      <span className={styles.rivet} style={{ left: 10, top: 28 }} />
      <span className={styles.rivet} style={{ right: 10, top: 28 }} />
      <span className={styles.rivet} style={{ left: 10, bottom: 10 }} />
      <span className={styles.rivet} style={{ right: 10, bottom: 10 }} />
      {chips.map((c, k) => (
        <span key={k} className={styles.chip} style={c} />
      ))}
      <div className={styles.plate}>
        <div className={styles.price}>
          <img src={CAP_ICON} alt="" />
          {price}
        </div>
        <div className={styles.what}>{what}</div>
      </div>
      {closed && <div className={styles.stamp}>{closed}</div>}
    </button>
  );
}

/**
 * The laminated map in the middle of the cork: this biome's land, river and
 * trees, its tiles and trail, YOU ARE HERE, the checkpoint, found tiles and a
 * compass, under a white border, a gloss streak and 4 silver tacks.
 */
function PrintedMap({ state, biome }: { state: GameState; biome: string }) {
  const [paper, low, high] = landTones(state.section.biome);
  // The prototype's map: 306 wide, its art 338 tall squeezed into 304.
  const { tiles, r, lines } = miniMap(state.section, 306, 338, 30, signShown(state));
  const at = (y: number) => y + 6;
  const found = new Set(boardOf(state).found);
  /** "Sketchy Bridge, Bee Trouble or Lost Trail" where Binoculars looked. */
  const guessOf = (id: string) => {
    const tile = state.section.tiles[id];
    if (!tile?.guess?.length || tile.visited) return undefined;
    const names = tile.guess.map((c) => CARDS[c]?.name ?? c);
    return names.length > 1
      ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
      : (names[0] ?? '');
  };
  return (
    <>
      <div className={styles.map}>
        <svg viewBox="0 6 306 338" preserveAspectRatio="none" aria-hidden>
          <rect y="0" width="306" height="350" fill={paper} />
          <path d="M0 70 C60 50 110 95 170 80 S260 40 306 60 L306 0 L0 0Z" fill={high} />
          <path d="M0 260 C70 240 120 280 190 262 S270 230 306 250 L306 350 L0 350Z" fill={low} />
          <path
            d="M0 175 C80 160 140 200 220 182 S290 170 306 176 L306 214 C260 206 220 224 160 222 S40 196 0 210Z"
            fill={high}
            opacity=".55"
          />
          <g fill="none" stroke="#9c8f6a" strokeWidth="1" opacity=".55">
            <path d="M0 110 C70 92 130 132 200 116 S280 92 306 102" />
            <path d="M0 132 C70 116 140 152 210 138 S280 118 306 126" />
            <path d="M0 296 C80 276 140 312 210 296 S280 272 306 282" />
            <path d="M0 316 C80 300 150 330 220 318 S286 298 306 304" />
          </g>
          <path
            d="M196 0 C186 60 212 110 194 170 S172 260 198 350"
            fill="none"
            stroke="#7fb0c8"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M196 0 C186 60 212 110 194 170 S172 260 198 350"
            fill="none"
            stroke="#a7cddd"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g fill="#4f7a3a">
            {TREES.map(([x, y]) => (
              <path key={`${x},${y}`} d={`M${x} ${y}l7 14h-14z`} />
            ))}
          </g>
          {tiles.map((t) => (
            <polygon
              key={t.id}
              points={hexPoints(t.x, at(t.y), r * 0.8)}
              fill={t.seen ? 'rgba(250,246,232,.55)' : 'none'}
              stroke="#6b5c3c"
              strokeWidth="0.8"
              opacity=".45"
            />
          ))}
          {lines.map(([a, b]) => (
            <line
              key={`${a.id}-${b.id}`}
              x1={a.x}
              y1={at(a.y)}
              x2={b.x}
              y2={at(b.y)}
              stroke="#a8332a"
              strokeWidth="2.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />
          ))}
          {/* Challenge and extreme spaces, marked at the tile's corner (49, section 7). */}
          {tiles.map((t) => {
            const special = state.section.tiles[t.id]?.special;
            if (special !== 'challenge' && special !== 'extreme') return null;
            const look = SPECIAL_LOOK[special];
            const x = t.x + r * 0.5;
            const y = at(t.y) - r * 0.45;
            return (
              <g key={`space-${t.id}`}>
                <title>{look.tip}</title>
                <circle cx={x} cy={y} r="6.5" fill={look.bg} stroke="#f1eadb" strokeWidth="1.3" />
                <Icon
                  name={look.icon}
                  size={9}
                  color={look.fg}
                  strokeWidth={3}
                  halo={look.bg}
                  x={x - 4.5}
                  y={y - 4.5}
                />
              </g>
            );
          })}
          <g
            fontFamily="Pixelify Sans"
            fontWeight="600"
            fontSize="10"
            letterSpacing="1.5"
            fill="#2c2a24"
          >
            {tiles.map((t) =>
              t.kind === 'trailhead' ? (
                <g key={t.id}>
                  <circle
                    cx={t.x}
                    cy={at(t.y)}
                    r="7"
                    fill="#c43a2c"
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text x={t.x + 12} y={at(t.y) + 4}>
                    YOU ARE HERE
                  </text>
                </g>
              ) : t.kind === 'checkpoint' ? (
                <g key={t.id} transform={`translate(${t.x - 2} ${at(t.y) - 22})`}>
                  <rect x="0" y="6" width="22" height="13" fill="#2c2a24" />
                  <rect x="0" y="0" width="2.5" height="30" fill="#2c2a24" />
                  <text x="28" y="12">
                    CHECKPOINT
                  </text>
                </g>
              ) : guessOf(t.id) ? (
                // Binoculars looked here (42-phase-12e.md, section 5): the options, on hover.
                <g key={t.id}>
                  <title>{`Binoculars: one of ${guessOf(t.id)}`}</title>
                  <circle
                    cx={t.x}
                    cy={at(t.y)}
                    r="6.5"
                    fill="#2f4a3a"
                    stroke="#f1eadb"
                    strokeWidth="1.5"
                  />
                  <text x={t.x - 2.6} y={at(t.y) + 3.4} fill="#f1eadb" fontSize="9">
                    ?
                  </text>
                </g>
              ) : found.has(t.id) ? (
                <circle
                  key={t.id}
                  cx={t.x}
                  cy={at(t.y)}
                  r="5"
                  fill="#c8423a"
                  stroke="#7a1d17"
                  strokeWidth="1.5"
                />
              ) : null,
            )}
          </g>
          <g transform="translate(284 318)" fill="#2c2a24">
            <path d="M0 -14 L5 0 L0 -3 L-5 0Z" />
            <text x="-3" y="12" fontFamily="Pixelify Sans" fontSize="9">
              N
            </text>
          </g>
        </svg>
        <div className={styles.mapCap}>
          <span>
            {biome} · BIOME {ROMAN[state.sectionIndex] ?? state.sectionIndex + 1}
          </span>
          <span>1 TILE ≈ ¼ MI</span>
        </div>
        <div className={styles.gloss} />
      </div>
      <span className={styles.tack} style={{ left: 402, top: 60 }} />
      <span className={styles.tack} style={{ left: 716, top: 60 }} />
      <span className={styles.tack} style={{ left: 402, top: 398 }} />
      <span className={styles.tack} style={{ left: 716, top: 398 }} />
    </>
  );
}

/** FOUND ON YOUR MAP: where the tile is, with a pin dropping on it. */
function FoundCard({
  state,
  poster,
  tileId,
  onShow,
}: {
  state: GameState;
  poster: Poster | undefined;
  tileId: TileId;
  onShow(): void;
}) {
  const { tiles, r, lines } = miniMap(state.section, 708, 420, 30, signShown(state));
  const steps = stepsTo(state.section, tileId);
  const name = poster?.name ?? 'That challenge';
  // A pair tile shows both its games (89-co-op-games.md, section 1).
  const found = state.section.tiles[tileId];
  const pair = found && pairNames(found);
  return (
    <div className={styles.reveal} onClick={(e) => e.stopPropagation()}>
      <div className={styles.revealCard}>
        <h2>FOUND ON YOUR MAP</h2>
        <p>
          {name} is {steps} {steps === 1 ? 'step' : 'steps'} from the trailhead. That tile is
          revealed now, and its challenge is face up.
          {poster?.left === 0 ? ' That was the last one: the poster is ALL FOUND.' : ''}
        </p>
        {pair && (
          <p className={styles.pairLine} data-pair-names>
            {pair.alone} · {pair.together}
          </p>
        )}
        <svg viewBox="0 0 708 420" aria-hidden>
          {lines.map(([a, b]) => (
            <line
              key={`${a.id}-${b.id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#8a7a55"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          ))}
          {tiles.map((t) => {
            const here = t.id === tileId;
            return (
              <g key={t.id}>
                <polygon
                  points={hexPoints(t.x, t.y, r)}
                  fill={here ? '#f2ebd8' : t.seen || t.kind !== 'normal' ? '#cfd8a8' : '#b9ad86'}
                  stroke="#6b5c3c"
                  strokeWidth="2"
                />
                {!here && !t.seen && t.kind === 'normal' && (
                  <text
                    x={t.x}
                    y={t.y + r * 0.2}
                    textAnchor="middle"
                    fontFamily="EditUndo"
                    fontSize={Math.max(10, r * 0.55)}
                    fill="#8a7a55"
                  >
                    ?
                  </text>
                )}
                {here && poster?.thumb && (
                  <image
                    href={poster.thumb}
                    x={t.x - r * 0.75}
                    y={t.y - r * 0.5}
                    width={r * 1.5}
                    height={r}
                    preserveAspectRatio="xMidYMid slice"
                  />
                )}
                {here && (
                  <g className={styles.dropPin}>
                    <line
                      x1={t.x}
                      y1={t.y - r * 1.5}
                      x2={t.x}
                      y2={t.y - r * 0.5}
                      stroke="#4a2c17"
                      strokeWidth="3"
                    />
                    <circle
                      cx={t.x}
                      cy={t.y - r * 1.6}
                      r="11"
                      fill="#C8423A"
                      stroke="#7a1d17"
                      strokeWidth="2"
                    />
                  </g>
                )}
                {t.kind === 'trailhead' && (
                  <text
                    x={t.x}
                    y={t.y + r + 16}
                    textAnchor="middle"
                    fontFamily="EditUndo"
                    fontSize="14"
                    fill="#3a3020"
                  >
                    TRAILHEAD
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <button type="button" onClick={onShow}>
          SEE IT ON THE MAP
        </button>
      </div>
    </div>
  );
}

/** A poster's words: its name and tier, what it says, and its minigame or what it takes. */
function TipWords({ poster }: { poster: Poster }) {
  return (
    <>
      <div className={styles.tipName}>
        {poster.name.toUpperCase()} · {poster.tier}
      </div>
      {poster.description && <div className={styles.tipText}>{poster.description}</div>}
      <div className={styles.tipMore}>
        {poster.game ? (
          <>
            MINIGAME: <b>{poster.game.toUpperCase()}</b>
            {poster.takes && (
              <>
                <br />
                PREPARE: <b>{poster.takes.toUpperCase()}</b>
              </>
            )}
          </>
        ) : (
          <>
            COST CARD
            <br />
            PAYS WITH: <b>{poster.takes.toUpperCase()}</b>
          </>
        )}
      </div>
    </>
  );
}
