/**
 * Special Tiles (78-the-booklet.md, section 6.1, `tiles`): the real special
 * spaces on real map tiles, plus the Merchant's and the Trader's markers. A
 * tap shows the game's own tooltip line (`looks.ts`).
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import type { SideFeature, SpecialSpace, Tile } from '../../../engine';
import { FEATURE_LOOK, SPECIAL_LOOK } from '../../map/looks';
import { MapTile } from '../../map/MapTile';
import { shopIcons } from '../../trail/popupLook';
import { Board, DemoColumn, DemoLine } from './DemoParts';
import { demoGame } from './demoState';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

/** The spaces, in 6.1's order, then the two markers. */
const SPACES: readonly (SpecialSpace | SideFeature)[] = [
  'challenge',
  'extreme',
  'choice',
  'mystery',
  'opportunity',
  'trailSign',
  'overlook',
  'campsite',
  'narrowPath',
  'geoCache',
  'merchant',
  'trader',
];

const COLS = 4;
const STEP = { x: 150, y: 150 };
const BOARD = { w: COLS * STEP.x, h: 3 * STEP.y };

const isFeature = (s: SpecialSpace | SideFeature): s is SideFeature =>
  s === 'merchant' || s === 'trader';

/** A plain tile of the demo trail for each space, its nodes hidden behind the special. */
function demoTiles(): { tiles: Tile[]; section: ReturnType<typeof demoGame>['section'] } {
  const { section } = demoGame();
  const plain = Object.values(section.tiles).filter((t) => t.kind === 'normal');
  const tiles = SPACES.map((s, i): Tile => {
    const from = plain[i % plain.length]!;
    const tile: Tile = { ...structuredClone(from), id: `space-${s}`, special: null };
    delete tile.revealedCard;
    delete tile.visited;
    delete tile.feature;
    delete tile.shop;
    if (isFeature(s)) tile.feature = s;
    else tile.special = s;
    // The Narrow Path's number: the most it can hold (the trail's top).
    if (s === 'narrowPath') tile.narrowCapacity = BALANCE.trail.narrowCapacity.max;
    return tile;
  });
  return { tiles, section };
}

const tipOf = (s: SpecialSpace | SideFeature): { name: string; tip: string } =>
  isFeature(s) ? FEATURE_LOOK[s] : SPECIAL_LOOK[s];

export function TilesDemo({ phone }: DemoProps) {
  const { tiles, section } = useMemo(() => demoTiles(), []);
  const [picked, setPicked] = useState<SpecialSpace | SideFeature | null>(null);
  const pickedLook = picked ? tipOf(picked) : null;
  return (
    <DemoColumn phone={phone} side>
      <Board width={BOARD.w} height={BOARD.h} className={styles.map}>
        <div className={styles.world}>
          {tiles.map((tile, i) => {
            const space = SPACES[i]!;
            return (
              <MapTile
                key={tile.id}
                tile={tile}
                at={{
                  x: STEP.x / 2 + (i % COLS) * STEP.x,
                  y: STEP.y / 2 + Math.floor(i / COLS) * STEP.y,
                }}
                look={picked === space ? 'current' : 'revealed'}
                currentColor="#E9B44C"
                reach="ok"
                reachLabel={`Read: ${tipOf(space).name}`}
                shops={shopIcons(section, tile)}
                onClick={() => setPicked(space)}
              />
            );
          })}
        </div>
      </Board>
      <DemoLine>
        {pickedLook ? (
          <>
            <b>{pickedLook.tip.slice(0, pickedLook.tip.indexOf(':') + 1)}</b>
            {pickedLook.tip.slice(pickedLook.tip.indexOf(':') + 1)}
          </>
        ) : (
          'Tap a tile.'
        )}
      </DemoLine>
    </DemoColumn>
  );
}
