/**
 * Lucky Trail Outfitters as a look for the packing screen: its CSS for the
 * shared parts, how it draws chips, slots and resources, and its words.
 */
import type { CSSProperties } from 'react';
import { ASSETS } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { DeviceWords } from '../../app/DeviceWords';
import { itemPool } from '../../../packing/logic';
import type { Paint, Skin, SkinText } from '../machine';
import { CabinetMachine, CabinetSymbol, ItemArt, ThumbArt } from './Cabinet';
import { CAB_TYPE } from './colors';
import styles from './Cabinet.module.css';

const P = BALANCE.packing;

const paint: Paint = {
  typeVars: (t) => ({ '--c1': CAB_TYPE[t][0], '--c2': CAB_TYPE[t][1] }) as CSSProperties,
  sizeVars: (n) =>
    ({ '--sz': n >= 5 ? 'linear-gradient(#fff2b0, #e8c55a)' : '#e4c9a0' }) as CSSProperties,
  capVars: () => ({ background: 'linear-gradient(#fff2b0, #e8c55a)' }) as CSSProperties,
  typeChip: (t) => (
    <div className={styles.chip}>
      <ThumbArt itemId={itemPool(t, 1)[0] ?? ''} />
    </div>
  ),
  sizeChip: (n) => (
    <div
      className={styles.chip}
      style={{ background: n >= 5 ? 'linear-gradient(#fff2b0, #e8c55a)' : '#e4c9a0' }}
    >
      ×{n}
    </div>
  ),
  slotArt: (itemId) => <ItemArt itemId={itemId} />,
  resourceIcon: (id, name) => (
    <img
      src={id === 'cap' ? ASSETS.icons.acornCaps : ASSETS.resources[id]}
      alt={name}
      title={name}
    />
  ),
};

const text: SkinText = {
  oddsItems: 'WHAT’S ON THE REELS',
  oddsNote: (pct) => (
    <>
      Tier I items. Each reel has a rare <b>{pct}</b> chance to land on a <b>Tier II</b>.
    </>
  ),
  payItems: 'PAYTABLE · SIDE BY SIDE',
  payBundles: 'PAYTABLE · ALL 3 REELS',
  pay: {
    row3: ['3 IN A ROW', '1 TURNS TIER II + BONUS SPIN'],
    row4: ['4 IN A ROW', 'ALL 4 TURN TIER II + FREE SPIN'],
    jackpot: ['ALL 5 · JACKPOT', 'ALL TIER III · TAKE 1 + FREE SPIN'],
    ones: ['ALL ×1', 'BONUS SPIN'],
    twos: ['ALL ×2', '1 GROWS TO ×3 + BONUS SPIN'],
    threes: ['ALL ×3', '1 GROWS TO ×5 + BONUS SPIN'],
  },
  payCapBonus: ['A CAP ON ALL 3', `+${P.caps.allThreeBonus} CAPS`],
  rulesItems: 'Same type, on reels next to each other. A dark reel breaks a row.',
  rulesBundles: 'Only while all 3 reels are lit: take a bundle and the row is broken.',
  help: {
    items: (
      <>
        <b>Pull the hiking pole</b> to spin. <b>Drag an item onto a hiker</b>,{' '}
        <DeviceWords computer="click it and then the hiker, or click a hiker and then the item," />{' '}
        to pack it: its reel goes dark until the next spin. A respin spins <b>every lit reel</b>, so
        anything you leave is gone. Each respin feeds the squirrel an acorn. There are always at
        least as many reels lit as items still to pack.
      </>
    ),
    resources: (
      <>
        <b>Each hiker takes {P.bundlesEach} bundles.</b>{' '}
        <DeviceWords computer="Click a bundle to take it for the hiker whose turn it is." /> A
        bundle holds 1 to 3 random resources (rarely 5).{' '}
        <DeviceWords
          computer="Hover one to see what’s inside."
          phone="Press and hold one to see what’s inside."
        />{' '}
        Bundles open into resources when the hike starts.
      </>
    ),
    done: (
      <>
        <b>Packed!</b> The bundles opened into resources. The hike starts on the trailhead.
      </>
    ),
  },
};

export const CABINET: Skin = {
  reelWord: 'REEL',
  cx: styles,
  paint,
  text,
  Backdrop: () => <div className={styles.backdrop} />,
  Machine: CabinetMachine,
  Symbol: CabinetSymbol,
};
