/**
 * TrailMate as a look for the packing screen: its CSS for the shared parts,
 * how it draws chips, slots and resources, and its words.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { DeviceWords } from '../../app/DeviceWords';
import { asset } from '../../../config/assets';
import { itemPool } from '../../../packing/logic';
import { SelectBackground } from '../../select/background/SelectBackground';
import type { Paint, Skin, SkinText } from '../machine';
import { GOLD, sizeColor, TYPE_COLOR } from './colors';
import { GreenCap, GreenItem, TrailMateMachine, TrailMateSymbol } from './TrailMate';
import styles from './TrailMate.module.css';

const P = BALANCE.packing;

const greenResource = (id: string) => asset(`resources-green/${id}.png`);

const paint: Paint = {
  typeVars: (t) => ({ '--tc': TYPE_COLOR[t] }) as CSSProperties,
  sizeVars: (n) => ({ '--tc': sizeColor(n) }) as CSSProperties,
  capVars: () => ({ '--tc': GOLD }) as CSSProperties,
  typeChip: (t) => (
    <div className={styles.chip}>
      <GreenItem itemId={itemPool(t, 1)[0] ?? ''} />
    </div>
  ),
  sizeChip: (n) => (
    <div className={styles.chip}>
      <b>×{n}</b>
    </div>
  ),
  slotArt: (itemId) => <GreenItem itemId={itemId} />,
  resourceIcon: (id, name) =>
    id === 'cap' ? <GreenCap /> : <img src={greenResource(id)} alt={name} title={name} />,
};

const text: SkinText = {
  oddsItems: 'WHAT’S ON THE SCREENS',
  oddsNote: (pct) => (
    <>
      Tier I items. Each screen has a rare <b>{pct}</b> chance to land on a <b>Tier II</b>.
    </>
  ),
  payItems: 'PAYTABLE · SIDE BY SIDE',
  payBundles: 'PAYTABLE · ALL 3 SCREENS',
  pay: {
    row3: ['3 IN A ROW', '1 TURNS TIER II + BONUS SCAN'],
    row4: ['4 IN A ROW', 'ALL 4 TURN TIER II + FREE SCAN'],
    jackpot: ['ALL 5 · JACKPOT', 'ALL TIER III · TAKE 1 + FREE SCAN'],
    ones: ['ALL ×1', 'BONUS SCAN'],
    twos: ['ALL ×2', '1 GROWS TO ×3 + BONUS SCAN'],
    threes: ['ALL ×3', '1 GROWS TO ×5 + BONUS SCAN'],
  },
  payCapBonus: ['A CAP ON ALL 3', `+${P.caps.allThreeBonus} CAPS`],
  rulesItems: 'Same type, on screens next to each other. An offline screen breaks a row.',
  rulesBundles: 'Only while all 3 screens are on: take a bundle and the row is broken.',
  help: {
    items: (
      <>
        <b>Press SCAN</b> (or pull the antenna) to spin. <b>Drag an item onto a hiker</b>,{' '}
        <DeviceWords computer="click it and then the hiker, or click a hiker and then the item," />{' '}
        to pack it: its screen goes offline until the next scan. A rescan spins{' '}
        <b>every screen still on</b>, so anything you leave is gone. Each rescan uses a battery
        cell. There are always at least as many screens on as items still to pack.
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
        <b>Packed!</b> The bundles downloaded into resources. The hike starts on the trailhead.
      </>
    ),
  },
};

export const TRAILMATE: Skin = {
  reelWord: 'SCREEN',
  cx: styles,
  paint,
  text,
  Backdrop: () => <SelectBackground preset="dark" />,
  Machine: TrailMateMachine,
  Symbol: TrailMateSymbol,
};
