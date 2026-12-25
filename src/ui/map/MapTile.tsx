import { memo, type CSSProperties } from 'react';
import { propsEqual } from '../app/propsEqual';
import { tierLabel } from '../../minigames/types';
import { tileLabel } from '../../content/tileLabels';
import { ASSETS, asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { isAccomplished, isRevealed, type Tile, type TileNode } from '../../engine';
import { nameFor } from '../../engine/challenges/minigame';
import { pairOn } from '../../engine/challenges/pairs';
import { CARDS, ITEMS } from '../../content';
import { WONDER_BY_ID } from '../../content/wonders';
import { Icon } from '../icons/Icon';
import { deviceLine, isPhone } from '../app/device';
import { MAP_STYLE, u } from '../../config/mapStyle';
import { CHECKPOINT_HEX, HEX, type Point } from './mapLayout';
import type { DropProps } from '../drag/drag';
import type { ShopIconLook } from '../trail/popupLook';
import styles from './MapView.module.css';
import smogStyles from './NightmareLayers.module.css';
import { PAIR_TIP, pairNames, shownTierWords } from './looks';
import { tipProps } from './tipProps';
import {
  FEATURE_LOOK,
  NODE_IMAGE,
  NODE_NAME,
  SPECIAL_LOOK,
  TILE_LOOK,
  type TileLookName,
} from './looks';

/**
 * A ring on a tile: a Trial, Rocco's target, one just made easier, one the
 * Infoboard found, or where the Merchant's pop-up just popped up (51, section 2.3).
 */
export type TileMark = 'trial' | 'target' | 'easier' | 'found' | 'popup';

interface MapTileProps {
  tile: Tile;
  at: Point;
  /** Its size on the Illustrated map (1 on the grid). */
  scale?: number;
  look: TileLookName;
  /** Edge color for the current tile (the selected hiker's color). */
  currentColor?: string;
  /** A connected tile the selected hiker can move to ('ok', gold ring) or can't ('blocked'). */
  reach?: 'ok' | 'blocked';
  /** Under the storm (54, section 6.4): its tip says what that does. */
  stormy?: boolean;
  /**
   * Covered by smog (56-custom-black-diamond-and-shop.md, section 14.2): only
   * its dim hex outline shows, and its tooltip says so.
   */
  smog?: boolean;
  /** What clicking a reachable tile does ("Move here", "Use the Scanner here"). */
  reachLabel?: string;
  /**
   * The handlers get the tile's id, so the map can pass the same function to
   * every tile and the tiles skip re-rendering (68, section 2).
   */
  onClick?(tileId: string): void;
  /** Simple mode: the checkpoint's label shows only on hover. */
  checkpointLabelOnHover?: boolean;
  /**
   * A Trial's tile (orange ring), Rocco's red tile, a tile that just got
   * easier (blue), or one the Trail Infoboard just found (a pin drops on it).
   */
  mark?: TileMark | undefined;
  /** A card revealed early here: its icon opens the card. */
  onRevealed?(tileId: string): void;
  /** A Wonder found here: its icon opens the Wonder. */
  onWonder?(tileId: string): void;
  /**
   * The Merchant's pop-up or the Traveling Trader here (51, section 4): big
   * icons in the tile's row, with their tooltips.
   */
  shops?: readonly ShopIconLook[];
  /** One of this turn's active hikers stands here: a shop icon opens its window. */
  onShop?(tileId: string): void;
  /** The trailhead's kiosk: opens the Trail Infoboard. */
  onInfoboard?(): void;
  /** Binoculars looked here: the mark opens their window again, look only (42, section 5). */
  onGuess?(tileId: string): void;
  /** Settings → Testing → Show placed cards: show the card placed here, still hidden. */
  showPlaced?: boolean;
  /** Goggle Maps (48, section 5): the card picked here shows this phase, as if revealed. */
  goggles?: boolean;
  /**
   * A Trail Sign shows this tile's card while a hiker stands on it (51, section
   * 6): its turn among the sign's tiles, for the pop and the bounce.
   */
  signShown?: number;
  /** A Trail Sign in use: hovering its tile brings its banner back (51, section 6.2). */
  onSignHover?(on: boolean, tileId: string): void;
  /**
   * Traveller II (44-phase-12g.md, section 13): the card here waits for this
   * hiker, by name; it opens if they stay. Its icon shows with a WAITING tag.
   */
  waiting?: string;
  /** The checkpoint: its number (1, 2…), whether it's the summit, and who has checked in. */
  checkpoint?: CheckpointInfo;
  /** A drop spot for a dragged hiker (see ui/drag): marks whether it would take them. */
  drop?: DropProps;
  /**
   * The illustrated map's tile (Phase 10.5): dark glass once revealed, pencil
   * before. Icons only, no words.
   */
  /** On the water (Lake Country, 43-phase-12f.md section 7): its glass takes the water's color. */
  illustrated?: { revealed: boolean; water?: string };
}

export interface CheckpointInfo {
  number: number;
  summit: boolean;
  checkedIn: number;
  /** Everyone still on the hike. */
  total: number;
  /** What Insider Trading has shown so far: "The next station wants: Wood, Berries" (55, section 30). */
  wants?: string;
  /** Endless's loop: its end tile starts the next loop (56, section 15). */
  loop?: number;
}

/** A covered tile's tip line (54-game-text.md). */
export const STORM_TIP = 'In the storm: Lost goes up and costs Energy each phase.';
/** A tile under the smog (56-game-text.md, "Smog"). */
export const SMOG_TIP = 'Covered by smog.';

/**
 * A tile. Memoised (68, section 2): with the same props (a fresh point or
 * drop object with the same contents counts as the same), it doesn't
 * re-render when the map does.
 */
export const MapTile = memo(function MapTile({
  tile,
  at,
  scale = 1,
  look,
  currentColor,
  reach,
  stormy = false,
  smog = false,
  reachLabel = 'Move here',
  onClick: clickTile,
  checkpointLabelOnHover,
  mark,
  onRevealed: revealedOn,
  onWonder: wonderOn,
  shops = NO_SHOPS,
  onShop: shopOn,
  onInfoboard,
  onGuess: guessOn,
  showPlaced,
  goggles = false,
  signShown,
  onSignHover: signHoverOn,
  waiting,
  checkpoint = { number: 1, summit: false, checkedIn: 0, total: 4 },
  drop,
  illustrated,
}: MapTileProps) {
  const id = tile.id;
  const onClick = clickTile && (() => clickTile(id));
  const onRevealed = revealedOn && (() => revealedOn(id));
  const onWonder = wonderOn && (() => wonderOn(id));
  const onShop = shopOn && (() => shopOn(id));
  const onGuess = guessOn && (() => guessOn(id));
  const onSignHover = signHoverOn && ((on: boolean) => signHoverOn(on, id));
  if (tile.kind === 'checkpoint') {
    return (
      <CheckpointTile
        at={at}
        info={checkpoint}
        reach={reach}
        reachLabel={reachLabel}
        onClick={onClick}
        labelOnHover={checkpointLabelOnHover}
        drop={drop}
        illustrated={illustrated}
      />
    );
  }
  if (smog) {
    return (
      <div
        className={styles.tile}
        data-smog=""
        style={{
          left: at.x - HEX.w / 2,
          top: at.y - HEX.h / 2,
          width: HEX.w,
          height: HEX.h,
          ...(scale !== 1 ? { transform: `scale(${scale})` } : {}),
        }}
        {...tipProps(SMOG_TIP, undefined, stormy ? STORM_TIP : undefined)}
        data-tip-kind="tile"
        data-reach={reach}
        {...drop}
        {...clickable(onClick, reach === 'ok' ? `${reachLabel}: ${SMOG_TIP}` : SMOG_TIP)}
      >
        {reach === 'ok' && <div className={`${styles.hex} ${styles.reachRing}`} />}
        <div className={smogStyles.smogHex} />
      </div>
    );
  }
  const pencil = !!illustrated && !illustrated.revealed;

  const colors = TILE_LOOK[look];
  const edge = look === 'current' && currentColor ? currentColor : colors.edge;
  const special = tile.special ? SPECIAL_LOOK[tile.special] : null;
  // The special icon sits in the centre until a hiker has landed here, then moves to the corner.
  const specialCentered = special && !tile.visited;
  const allKnown = tile.nodes.length > 0 && tile.nodes.every((n) => n.revealed);
  const label = tile.kind === 'trailhead' ? 'START' : allKnown ? tileLabel(tile.nodes) : null;
  // A hidden Wonder shows unknown node badges, like any tile nobody has reached.
  const wonder = tile.wonder;
  const wonderName = wonder && isRevealed(wonder) ? WONDER_BY_ID[wonder.id]?.name : undefined;
  const wonderDone = isAccomplished(wonder);
  const nodes: TileNode[] =
    wonder && !wonderName
      ? Array.from({ length: wonder.decoys }, () => ({ type: 'forest', revealed: false }))
      : tile.nodes;

  const describe = wonderName
    ? `Wonder: ${wonderName}${wonderDone ? ' (accomplished)' : ''}`
    : describeTile({ ...tile, nodes }, label);
  // A popup's second line when the tile's card is known (39-phase-12c.md, #3).
  // A Trail Sign's tile says so instead (51, section 6.2); its icon names the card.
  const bySign = signShown !== undefined;
  const known = knownCard(tile, goggles || bySign);
  const paired = !!pairOn(tile);
  const cardOut = !!tile.revealedCard && (!tile.revealedCard.hidden || goggles || bySign);
  // The centred row (51, section 4): the special (until visited), the Wonder, the shops.
  const rowCount = (specialCentered ? 1 : 0) + (wonderName ? 1 : 0) + shops.length;
  const small = rowCount >= 3;
  const caption = specialCentered ? special.name : (wonderName ?? (shops.length ? label : null));
  const specialTip = special
    ? tile.special === 'narrowPath'
      ? `Narrow Path: only ${tile.narrowCapacity ?? 'a few'} hikers fit at once.`
      : tile.special === 'geoCache' && tile.geoCacheOpened
        ? 'Geocache (opened)'
        : special.tip
    : '';
  return (
    <div
      className={styles.tile}
      style={{
        left: at.x - HEX.w / 2,
        top: at.y - HEX.h / 2,
        width: HEX.w,
        height: HEX.h,
        ...(scale !== 1 ? { transform: `scale(${scale})` } : {}),
      }}
      {...tipProps(
        describe,
        bySign ? 'SHOWN BY THE TRAIL SIGN' : known,
        stormy ? STORM_TIP : undefined,
      )}
      data-tip-kind="tile"
      data-reach={reach}
      {...(onSignHover
        ? {
            onPointerEnter: () => onSignHover(true),
            onPointerLeave: () => onSignHover(false),
          }
        : {})}
      {...drop}
      {...clickable(onClick, reach === 'ok' ? `${reachLabel}: ${describe}` : describe)}
    >
      {bySign && <SignRing />}
      {mark && <div className={`${styles.hex} ${styles.markRing}`} data-mark={mark} />}
      {mark === 'found' && <div className={styles.foundPin} aria-hidden />}
      {reach === 'ok' && <div className={`${styles.hex} ${styles.reachRing}`} />}
      {illustrated ? (
        <GlassHex
          w={HEX.w}
          h={HEX.h}
          revealed={illustrated.revealed}
          visited={!!tile.visited}
          {...(illustrated.water ? { water: illustrated.water } : {})}
          {...(look === 'current' && currentColor ? { edge: currentColor } : {})}
        />
      ) : (
        <>
          <div className={styles.hex} style={{ inset: 0, background: edge }} />
          <div className={styles.hex} style={{ inset: 5, background: colors.fill }} />
        </>
      )}

      {rowCount > 0 && (
        <div
          className={styles.special}
          data-small={small || undefined}
          style={{ opacity: look === 'fog' && !illustrated ? 0.8 : 1 }}
        >
          <div className={styles.iconRow}>
            {specialCentered && (
              <div
                className={styles.specialIcon}
                {...tipProps(specialTip, known)}
                data-pencil={pencil || undefined}
                style={
                  pencil
                    ? { background: '#EEE5CB', color: '#5E5648', boxShadow: '0 0 0 2px #5E5648' }
                    : illustrated
                      ? {
                          background: special.bg,
                          color: special.fg,
                          boxShadow: '0 0 0 2px #F7F1E4',
                        }
                      : { background: special.bg, color: special.fg }
                }
              >
                {tile.special === 'narrowPath' ? (
                  <span className={styles.capacity}>{tile.narrowCapacity}</span>
                ) : (
                  <Icon
                    name={special.icon}
                    size={small ? 17 : 22}
                    halo={pencil ? '#EEE5CB' : special.bg}
                  />
                )}
              </div>
            )}
            {wonderName && (
              <div className={styles.wonderEmblem} data-done={wonderDone}>
                <Icon name="sparkles" size={small ? 19 : 24} strokeWidth={2.25} />
              </div>
            )}
            {shops.map((shop) => (
              <ShopIcon key={shop.kind} look={shop} small={small} onOpen={onShop} />
            ))}
          </div>
          {!illustrated && caption && (
            <span className={styles.specialName} style={{ color: colors.text }}>
              {caption}
            </span>
          )}
        </div>
      )}

      {!illustrated && rowCount === 0 && label && (
        <div className={styles.label} style={{ color: colors.text }}>
          {label}
        </div>
      )}

      {special && !specialCentered && (
        <div
          className={styles.corner}
          style={{ right: -4, background: special.bg, color: special.fg }}
          {...tipProps(specialTip, known)}
        >
          {tile.special === 'narrowPath' ? (
            <span className={styles.cornerNumber}>{tile.narrowCapacity}</span>
          ) : (
            <Icon name={special.icon} size={14} strokeWidth={2.5} halo={special.bg} />
          )}
        </div>
      )}

      {/* A pair tile's two hikers, even before it's scouted (89, section 1). */}
      {paired && (
        <div className={styles.pair} data-pair-tile {...tipProps(PAIR_TIP)}>
          <Icon name="users" size={16} strokeWidth={2.5} />
        </div>
      )}

      {tile.scan && !tile.visited && !(tile.scan.seeker && cardOut) && (
        <ScanBadge scan={tile.scan} pair={paired} />
      )}
      {/* Red Nose: a red ! until the challenge is known, where its poster's icon would be, or on
          the edge when the tile has another icon there (85, section 5.2). */}
      {tile.challengeSensed && !tile.visited && !cardOut && !tile.scan?.has && (
        <div
          className={rowCount > 0 ? styles.scan : styles.sensed}
          data-sensed=""
          data-has="true"
          style={{ background: SCAN_LOOK.challenge.bg }}
          {...tipProps('Red Nose: a challenge here.')}
        >
          <span className={styles.scanBang}>!</span>
        </div>
      )}

      {tile.shelters?.length && illustrated ? (
        // Illustrated: a small tent stamp beside the hex (Phase 10.6).
        <img
          className={styles.shelterStamp}
          src={TENT_STAMP}
          alt=""
          {...tipProps(shelterWords(tile))}
          draggable={false}
        />
      ) : tile.shelters?.length ? (
        <div className={styles.shelter} {...tipProps(shelterWords(tile))}>
          <Icon name="tent" size={13} strokeWidth={2.5} />
          <span className={styles.shelterNights}>{tile.shelters[0]?.deploymentsLeft ?? 0}</span>
        </div>
      ) : null}

      {/* A card Tiny left waiting on a reached tile shows too (58, section 3). */}
      {tile.revealedCard && cardOut && (!tile.visited || waiting || tile.revealedCard.waits) && (
        <RevealedIcon
          cardId={tile.revealedCard.cardId}
          known={known}
          onOpen={onRevealed}
          {...(waiting ? { waiting } : {})}
          {...(bySign ? { signTurn: signShown } : {})}
        />
      )}
      {showPlaced && !cardOut && tile.revealedCard?.hidden && !tile.visited && (
        <PlacedName
          cardId={tile.revealedCard.cardId}
          alternative={tile.revealedCard.alternative}
          version={tile.revealedCard.version}
          together={pairOn(tile)?.cardId}
        />
      )}

      {tile.guess?.length && !tile.visited && onGuess ? (
        <button
          type="button"
          className={styles.guessMark}
          {...tipProps(
            `Binoculars: one of ${tile.guess.length} challenges. ${deviceLine('Click to see them.', isPhone())}`,
          )}
          aria-label="See what Binoculars saw here"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onGuess();
          }}
        >
          <Icon name="binoculars" size={14} strokeWidth={2.5} />
        </button>
      ) : null}

      {onInfoboard && (
        <button
          type="button"
          className={styles.revealed}
          data-kind="kiosk"
          {...tipProps('Trail Infoboard: see this biome’s challenges.')}
          aria-label="Open the Trail Infoboard"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onInfoboard();
          }}
        >
          <Icon name="sign" size={18} strokeWidth={2.5} />
        </button>
      )}

      {wonderName && (
        <button
          type="button"
          className={styles.revealed}
          data-kind={wonderDone ? 'wonderDone' : 'wonder'}
          {...tipProps('Wonder: tap to open it.', wonderName)}
          aria-label={`Wonder here: ${wonderName}. Open it`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onWonder?.();
          }}
        >
          <Icon name="sparkles" size={18} strokeWidth={2.5} />
        </button>
      )}

      <div className={styles.nodes}>
        {nodes.map((n, i) => (
          <NodeBadge key={i} node={n} hiddenBg={colors.hiddenBg} pencil={pencil} />
        ))}
      </div>
    </div>
  );
}, propsEqual);

const NO_SHOPS: readonly ShopIconLook[] = [];

/**
 * A shop's big icon (51, section 4): a cream canvas circle with a brown rim,
 * an awning band across its top (the ranger's color, or the Trader's teal)
 * and its glyph. With `onOpen` it's a button; otherwise its tooltip only,
 * and a click goes on to the tile.
 */
function ShopIcon({
  look,
  small,
  onOpen,
}: {
  look: ShopIconLook;
  small: boolean;
  onOpen?: (() => void) | undefined;
}) {
  const size = small ? 34 : 44;
  const style = {
    width: size,
    height: size,
    color: look.ink,
    '--band': look.band,
    '--bandH': `${Math.round(size * 0.27)}px`,
  } as CSSProperties;
  const inner = (
    <>
      <span className={styles.shopBand} aria-hidden="true" />
      <Icon
        name={look.kind === 'merchant' ? 'popup' : 'swap'}
        size={small ? 16 : 20}
        strokeWidth={2.3}
      />
    </>
  );
  const tip = tipProps(look.tip, look.tip2);
  if (!onOpen) {
    return (
      <div className={styles.shopIcon} data-empty={look.empty || undefined} style={style} {...tip}>
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={styles.shopIcon}
      data-empty={look.empty || undefined}
      style={style}
      {...tip}
      aria-label={`${look.tip}. Open it`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      {inner}
    </button>
  );
}

function NodeBadge({
  node,
  hiddenBg,
  pencil = false,
}: {
  node: TileNode;
  hiddenBg: string;
  /** An unrevealed tile on the illustrated map: a pencil hex with "?". */
  pencil?: boolean;
}) {
  const name = `${NODE_NAME[node.type]} node${node.bounty ? ' (Bounty)' : ''}`;
  return (
    <div className={styles.node} {...tipProps(node.revealed ? name : 'Unknown node')}>
      {node.revealed && node.bounty && <div className={styles.bounty} />}
      {!node.revealed ? (
        <div
          className={styles.nodeHidden}
          data-pencil={pencil || undefined}
          style={{ background: pencil ? 'rgba(238,229,203,0.7)' : hiddenBg }}
        >
          ?
        </div>
      ) : node.type === 'caps' ? (
        <div className={styles.nodeCaps}>
          <img src={ASSETS.icons.acornCaps} alt={name} draggable={false} />
        </div>
      ) : (
        <img className={styles.nodeImg} src={NODE_IMAGE[node.type]} alt={name} draggable={false} />
      )}
    </div>
  );
}

/** Makes a tile a keyboard-friendly button when it can be clicked. */
function clickable(onClick: (() => void) | undefined, label: string) {
  if (!onClick) return {};
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      onClick();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    },
  } as const;
}

function CheckpointTile({
  at,
  info,
  reach,
  reachLabel,
  onClick,
  labelOnHover,
  drop,
  illustrated,
}: {
  at: Point;
  info: CheckpointInfo;
  reach?: 'ok' | 'blocked';
  reachLabel: string;
  onClick?(): void;
  labelOnHover?: boolean;
  drop?: DropProps;
  illustrated?: { revealed: boolean } | undefined;
}) {
  const { w, h } = CHECKPOINT_HEX;
  const name = info.loop
    ? `The end of loop ${info.loop}`
    : info.summit
      ? 'The summit'
      : `Checkpoint ${info.number}: the ranger station`;
  const describe = `${name} · ${info.checkedIn} of ${info.total} checked in`;
  return (
    <div className={styles.checkpointGroup} data-label={labelOnHover ? 'hover' : 'always'}>
      <div
        className={styles.tile}
        style={{ left: at.x - w / 2, top: at.y - h / 2, width: w, height: h }}
        {...tipProps(
          info.loop
            ? `${name}: everyone checks in, and the next loop starts in the morning.`
            : info.summit
              ? 'The summit: check in to finish the hike.'
              : `${name}: check in here.`,
          `${info.checkedIn} of ${info.total} checked in`,
          info.summit || info.loop ? undefined : info.wants,
        )}
        data-reach={reach}
        {...drop}
        {...clickable(
          onClick,
          reach === 'ok'
            ? `${reachLabel === 'Move here' ? 'Check in here' : reachLabel}: ${describe}`
            : describe,
        )}
      >
        {reach === 'ok' && <div className={`${styles.hex} ${styles.reachRing}`} />}
        {illustrated ? (
          <>
            <GlassHex w={w} h={h} revealed={illustrated.revealed} visited={false} />
            <div className={styles.special}>
              <Icon name="tower" size={42} color={illustrated.revealed ? '#F7F1E4' : '#5E5648'} />
            </div>
          </>
        ) : (
          <>
            <div className={styles.hex} style={{ inset: 0, background: '#F7F1E4' }} />
            <div className={`${styles.hex} ${styles.checkpointFill}`} style={{ inset: 6 }}>
              <Icon name="tower" size={46} color="#F7F1E4" />
            </div>
          </>
        )}
      </div>
      <div className={styles.checkpointCard} style={{ left: at.x - w / 2 - 184, top: at.y - 34 }}>
        <span className={styles.cardTitle}>
          {info.loop
            ? `LOOP ${info.loop} · THE END`
            : info.summit
              ? 'THE SUMMIT'
              : `CHECKPOINT ${info.number}`}
        </span>
        <span className={styles.cardText}>
          {info.checkedIn > 0
            ? `${info.checkedIn} of ${info.total} checked in`
            : `${info.loop ? 'The Blaze goes on' : info.summit ? 'Summit' : 'Ranger Station'} · all ${info.total} check in`}
        </span>
      </div>
    </div>
  );
}

const SCAN_LOOK = {
  challenge: { bg: '#E5624A', word: 'Challenge' },
  opportunity: { bg: '#7FC29B', word: 'Opportunity' },
  trial: { bg: '#CDA6EE', word: 'Trial' },
} as const;

/**
 * What scouting found: a red ! for a card (its kind's color and tier when a
 * Security Camera looked), or a quiet check for nothing there. Wywee's
 * Seeker marks nothing there with a dash (58, section 5).
 */
function ScanBadge({ scan, pair }: { scan: NonNullable<Tile['scan']>; pair: boolean }) {
  if (!scan.has && scan.seeker) {
    return (
      <div className={styles.scan} data-has="false" {...tipProps('Seeker: no challenge here.')}>
        <span className={styles.scanBang}>–</span>
      </div>
    );
  }
  if (!scan.has) {
    return (
      <div
        className={styles.scan}
        data-has="false"
        {...tipProps(`${scan.sensed ? 'Red Nose' : 'Scouted'}: no challenge here.`)}
      >
        <Icon name="check" size={13} strokeWidth={3} />
      </div>
    );
  }
  const look = scan.kind ? SCAN_LOOK[scan.kind] : SCAN_LOOK.challenge;
  // Its kind and tier are known, and it's a pair tile (89, section 1).
  const pairScan = pair && scan.kind === 'challenge' && !!scan.tier;
  const tier = scan.tier ? ' ' + tierLabel(scan.tier) : '';
  return (
    <div
      className={styles.scan}
      data-has="true"
      style={{ background: look.bg }}
      {...tipProps(
        `${scan.seeker ? 'Seeker' : 'Scouted'}: ${
          scan.kind ? `a Tier${tier} ${look.word.toLowerCase()} here.` : 'a challenge here.'
        }`,
        pairScan ? `CHALLENGE · TIER${tier} · PAIR` : undefined,
      )}
    >
      <span className={styles.scanBang}>!</span>
      {scan.kind && <span className={styles.scanTier}>{tier.trim()}</span>}
    </div>
  );
}

/** A card's name on a tile: its version's own name when it has one (49, section 8.2). */
function cardName(id: string, version?: number): string {
  const card = CARDS[id];
  return card ? nameFor(card, version) : id;
}

/**
 * A tile's known card: "Bear Country · Tier II" (or both of a Choice's), when
 * it's revealed, or picked and Goggle Maps is on.
 */
function knownCard(tile: Tile, goggles: boolean): string | undefined {
  const c = tile.revealedCard;
  if (!c || (c.hidden && !goggles)) return undefined;
  const pair = pairNames(tile);
  if (pair) return `${pair.alone} · ${pair.together} · Tier ${shownTierWords(tile)}`;
  const names = [c.cardId, c.alternative]
    .filter((id): id is string => !!id)
    .map((id) => cardName(id, id === c.cardId ? c.version : undefined));
  return `${names.join(' or ')} · Tier ${shownTierWords(tile)}`;
}

/** "Tent set up here · 3 left" (Phase 10.6: the times it can still be set up). */
function shelterWords(tile: Tile): string {
  return (tile.shelters ?? [])
    .map((s) => `${ITEMS[s.itemId]?.name ?? 'Shelter'} set up here · ${s.deploymentsLeft} left`)
    .join(' · ');
}

const TENT_STAMP = asset('map/stamps/tent.png');

function describeTile(tile: Tile, label: string | null): string {
  if (tile.kind === 'trailhead') return 'Trailhead';
  const parts = [label ?? 'Trail tile'];
  if (tile.special) parts.push(SPECIAL_LOOK[tile.special].name);
  if (tile.feature) parts.push(FEATURE_LOOK[tile.feature].name);
  if (tile.shelters?.length) parts.push(`Shelter: ${shelterWords(tile)}`);
  const known = tile.nodes.filter((n) => n.revealed).map((n) => NODE_NAME[n.type]);
  const hidden = tile.nodes.length - known.length;
  parts.push(
    `${tile.nodes.length} node${tile.nodes.length === 1 ? '' : 's'}` +
      (known.length ? `: ${known.join(', ')}` : '') +
      (hidden ? ` (${hidden} unknown)` : ''),
  );
  return parts.join(' · ');
}

/** A card revealed early on this tile (Old Firewatch Tower): tap it to read the card. */
/** Settings → Testing → Show placed cards: the hidden card's name on its tile. */
function PlacedName({
  cardId,
  alternative,
  version,
  together,
}: {
  cardId: string;
  alternative?: string | undefined;
  version?: number | undefined;
  /** A pair tile's co-op game. */
  together?: string | undefined;
}) {
  const names = [cardId, alternative, together]
    .filter((id): id is string => !!id)
    .map((id) => cardName(id, id === cardId ? version : undefined));
  return (
    <span className={styles.placedName} {...tipProps(`Placed here: ${names.join(' or ')}`)}>
      {names.join(' / ')}
    </span>
  );
}

function RevealedIcon({
  cardId,
  known,
  onOpen,
  waiting,
  signTurn,
}: {
  cardId: string;
  known: string | undefined;
  onOpen: (() => void) | undefined;
  waiting?: string;
  /** Shown by a Trail Sign: gold, popping in on its turn, then bouncing (51, section 6.2). */
  signTurn?: number;
}) {
  const card = CARDS[cardId];
  const kind = card?.kind ?? 'challenge';
  const name = card?.name ?? 'A card';
  const what = kind === 'opportunity' ? 'Opportunity' : kind === 'trial' ? 'Trial' : 'Challenge';
  const tip = waiting
    ? `${what} waiting: it happens if ${waiting} stays here.`
    : `${what} found here: tap to read it.`;
  return (
    <button
      type="button"
      className={styles.revealed}
      data-kind={kind}
      data-waiting={waiting ? true : undefined}
      {...(signTurn !== undefined
        ? { 'data-sign': '', style: signTiming(signTurn) as React.CSSProperties }
        : {})}
      {...tipProps(tip, known ?? name)}
      aria-label={
        waiting ? `Waiting here: ${name}. Read the card` : `Revealed here: ${name}. Read the card`
      }
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onOpen?.();
      }}
    >
      <Icon
        name={kind === 'opportunity' ? 'star' : kind === 'trial' ? 'flag' : 'swords'}
        size={17}
        strokeWidth={2.5}
      />
      {waiting && <span className={styles.waitingTag}>WAITING</span>}
    </button>
  );
}

/**
 * A Trail Sign's shown icon pops in as the hiker arrives, a turn after the
 * one before, in step with its sound (51, section 6.2), then bounces in turn.
 */
function signTiming(turn: number): Record<string, string> {
  const T = BALANCE.ui.trailSign;
  const pop = BALANCE.audio.walkSec + T.popStartSec + turn * T.popGapSec;
  return {
    '--pop-delay': `${pop.toFixed(2)}s`,
    '--hop-delay': `${(pop + SIGN_POP_SEC).toFixed(2)}s`,
    '--hop-cycle': `${(SIGN_HOPS_SEC + T.restSec).toFixed(2)}s`,
    '--hop-px': `${-T.hopPx}px`,
  };
}

/** The pop-in, and the two hops before each rest (their share of the cycle is set in the CSS). */
const SIGN_POP_SEC = 0.32;
const SIGN_HOPS_SEC = 0.6;

/**
 * The ring around a tile a Trail Sign shows: a dashed cream-on-brown hex just
 * outside the tile, pulsing gently (51, section 6.2), not the gold reach ring.
 */
function SignRing() {
  const pad = 11;
  const w = HEX.w + pad * 2;
  const h = HEX.h + pad * 2;
  const R = HEX.h / 2 + pad - 3;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = ((-90 + 60 * i) * Math.PI) / 180;
    return `${(w / 2 + R * Math.cos(a)).toFixed(1)},${(h / 2 + R * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg
      className={styles.signRing}
      style={{ left: -pad, top: -pad }}
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
    >
      <polygon points={pts} fill="none" stroke="#8A6A3E" strokeWidth={6} strokeLinejoin="round" />
      <polygon
        points={pts}
        fill="none"
        stroke="#F7F1E4"
        strokeWidth={2.4}
        strokeDasharray="8 6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The illustrated map's hex (gen11.py → tile_svg, look A): dark see-through
 * glass with a cream edge and a faint inner line once revealed; before that,
 * pencil on paper with a dashed graphite edge.
 */
function GlassHex({
  w,
  h,
  revealed,
  visited,
  edge,
  water,
}: {
  w: number;
  h: number;
  revealed: boolean;
  visited: boolean;
  /** A tile on the water: the water's color over the glass. */
  water?: string;
  /** The selected hiker's tile: its edge in their color. */
  edge?: string;
}) {
  const T = MAP_STYLE.tiles;
  const k = u(1);
  const R = h / 2;
  const pts = (s: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((-90 + 60 * i) * Math.PI) / 180;
      return `${(w / 2 + R * s * Math.cos(a)).toFixed(1)},${(h / 2 + R * s * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  return (
    <svg className={styles.glass} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {revealed ? (
        <>
          <polygon
            points={pts(1)}
            fill={T.fill}
            fillOpacity={visited ? T.visitedOpacity : T.opacity}
            stroke={edge ?? T.edge}
            strokeOpacity={0.92}
            strokeWidth={T.edgeWidth * k * (edge ? 1.6 : 1)}
          />
          {water && (
            <polygon points={pts(1)} fill={water} fillOpacity={MAP_STYLE.water.ride.tint} />
          )}
          <polygon
            points={pts(0.9)}
            fill="none"
            stroke={T.edge}
            strokeOpacity={0.22}
            strokeWidth={k}
          />
        </>
      ) : (
        <polygon
          points={pts(1)}
          fill={T.paper}
          fillOpacity={T.paperOpacity}
          stroke={T.pencil}
          strokeWidth={1.7 * k}
          strokeDasharray={`${(6 * k).toFixed(1)} ${(4 * k).toFixed(1)}`}
        />
      )}
    </svg>
  );
}
