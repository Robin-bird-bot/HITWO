/**
 * The Geocache's capsules (76-daily-paths-geocache-and-gallery.md, section
 * 3.3; words in 76-game-text.md, "The Geocache"). Built like the reward
 * crates: the trail blurred behind, everything else waiting.
 *
 * - The capsules drop in one after another: screw-top canisters with a cap
 *   in their type's color, a sticker with the type, and the tier on a tag.
 * - The chip says whose pick it is. Clicking a capsule opens it: the cap
 *   twists off, a glow comes out and the item's card rises.
 * - Then the opener gives the item to a hiker on the tile (a full bag can't
 *   take it; every bag full: LEAVE IT), and the next opener picks.
 * - CONTINUE when every capsule is open.
 *
 * On the phone: the phone stage itself, capsules at [0.62] scale, and while
 * giving the line hides and the give panel sits under the capsules.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { hikerColor } from '../../content/characters';
import { ITEMS } from '../../content';
import type { Action, GameState, GeoCacheCapsule, GeoCacheOffer, Hiker } from '../../engine';
import {
  bagFull,
  everyBagFull,
  geoCacheDone,
  givingIndex,
  nextOpener,
} from '../../engine/challenges/geoCache';
import { bagSlots } from '../../engine/inventory';
import { useReducedMotion } from '../app/useReducedMotion';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { ItemCard } from '../items/ItemCard';
import { TYPE_ICON, TYPE_LOOK } from '../items/itemLook';
import { useMapBox } from '../stage/StageContext';
import { geoCacheLine, openerWord } from './geoCacheWords';
import styles from './GeoCacheScreen.module.css';

const T = BALANCE.ui.crates;
const G = BALANCE.rewards.geoCache;
const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];

export function GeoCacheScreen({
  state,
  phone,
  onAction,
}: {
  state: GameState;
  phone: boolean;
  onAction(action: Action): unknown;
}) {
  const offer = state.geoCache;
  const reduced = useReducedMotion();
  // On a phone the blur runs under the notch and the home bar, as the map does.
  const map = useMapBox();
  const count = offer?.capsules.length ?? 0;
  const opened = offer?.capsules.filter((c) => c.openedBy).length ?? 0;
  const seenOpen = useRef(opened);

  // A thud as each capsule lands.
  useEffect(() => {
    if (reduced) {
      if (count) sfx('ui.crateDrop');
      return;
    }
    const timers = Array.from({ length: count }, (_, i) =>
      window.setTimeout(() => sfx('ui.crateDrop'), i * T.dropGapMs + T.dropMs * 0.7),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [count, reduced]);

  // A cap pops each time one more opens.
  useEffect(() => {
    if (opened > seenOpen.current) sfx('ui.crateOpen');
    seenOpen.current = opened;
  }, [opened]);

  if (!offer) return null;
  const hiker = (id: string) => state.hikers.find((h) => h.id === id);
  const nameOf = (id: string) => hiker(id)?.name ?? id;
  const colorOf = (id: string) => hikerColor(hiker(id));
  const next = nextOpener(offer);
  const giving = givingIndex(offer);
  const givingCapsule = giving === undefined ? undefined : offer.capsules[giving];
  const done = geoCacheDone(offer);
  const vars = {
    '--blur': `${T.blurPx}px`,
    '--dim': T.dim,
    '--drop': `${T.dropMs}ms`,
    '--lid': `${T.lidMs}ms`,
    '--rise': `${T.riseMs}ms`,
    '--scale': phone ? G.phone.scale : 1,
    '--name-px': `${G.phone.namePx}px`,
  } as CSSProperties;
  const veil: CSSProperties = {
    left: map.left,
    top: map.top,
    width: map.right - map.left,
    height: map.bottom - map.top,
  };
  const chipId = givingCapsule?.openedBy ?? next;

  return (
    <div
      className={styles.screen}
      style={vars}
      role="dialog"
      aria-modal="true"
      aria-label="Geocache"
      data-phone={phone || undefined}
      data-giving={givingCapsule ? '' : undefined}
      data-reduced={reduced || undefined}
    >
      <div className={styles.veil} style={veil} />
      <h2 className={styles.title}>GEOCACHE FOUND!</h2>
      <p className={styles.line} data-geo-line>
        {geoCacheLine(offer)}
      </p>
      <div className={styles.chipRow}>
        {chipId && (
          <span
            key={`${chipId}-${givingCapsule ? 'give' : 'pick'}`}
            className={styles.chip}
            style={{ '--hiker': colorOf(chipId) } as CSSProperties}
            data-geo-chip
          >
            <HikerPortrait art="list" hikerId={chipId} view="face" className={styles.chipFace} />
            {givingCapsule
              ? `${(ITEMS[givingCapsule.itemId]?.name ?? givingCapsule.itemId).toUpperCase()}: WHO GETS IT?`
              : `${nameOf(chipId).toUpperCase()}: PICK A CAPSULE`}
          </span>
        )}
      </div>
      <div className={styles.row}>
        {offer.capsules.map((capsule, i) => (
          <Capsule
            key={i}
            capsule={capsule}
            index={i}
            byColor={capsule.openedBy ? colorOf(capsule.openedBy) : undefined}
            canPick={!!next}
            onPick={() => next && onAction({ type: 'pickCapsule', hikerId: next, index: i })}
          />
        ))}
      </div>
      {givingCapsule && giving !== undefined ? (
        <GivePanel
          state={state}
          offer={offer}
          opener={givingCapsule.openedBy!}
          onGive={(to) => onAction({ type: 'giveCapsule', index: giving, to })}
        />
      ) : (
        <div className={styles.foot}>
          <ul className={styles.openers} aria-label="Who opens a capsule">
            {offer.openers.map((id) => {
              const word = openerWord(offer, id);
              return (
                <li
                  key={id}
                  className={styles.opener}
                  data-word={word}
                  style={{ '--hiker': colorOf(id) } as CSSProperties}
                >
                  <HikerPortrait
                    art="list"
                    hikerId={id}
                    view="face"
                    className={styles.openerFace}
                  />
                  <span>{word}</span>
                </li>
              );
            })}
          </ul>
          {done && (
            <button
              type="button"
              className={styles.continue}
              autoFocus
              data-geo-continue
              onClick={() => onAction({ type: 'closeGeoCache' })}
            >
              CONTINUE
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A screw-top canister: its cap in the type's color, a sticker, and the tier on a tag. */
function Capsule({
  capsule,
  index,
  byColor,
  canPick,
  onPick,
}: {
  capsule: GeoCacheCapsule;
  index: number;
  byColor: string | undefined;
  canPick: boolean;
  onPick(): void;
}) {
  const look = TYPE_LOOK[capsule.type];
  const open = !!capsule.openedBy;
  return (
    <button
      type="button"
      className={styles.capsule}
      data-capsule={capsule.type}
      data-open={open || undefined}
      disabled={!canPick || open}
      style={
        {
          '--delay': `${index * T.dropGapMs}ms`,
          '--accent': look.accent,
          ...(byColor ? { '--hiker': byColor } : {}),
        } as CSSProperties
      }
      aria-label={`${look.label} capsule, tier ${NUMERAL[capsule.tier]}`}
      onClick={onPick}
    >
      <span className={styles.glow} aria-hidden="true" />
      {open && (
        <span className={styles.card}>
          <ItemCard itemId={capsule.itemId} width={112} quality={capsule.quality} />
        </span>
      )}
      <span className={styles.cap} aria-hidden="true" />
      <span className={styles.body}>
        <span className={styles.sticker}>
          <span className={styles.typeIcon}>
            <Icon name={TYPE_ICON[capsule.type]} size={30} strokeWidth={2.4} />
          </span>
          <span className={styles.typeName}>{look.label.toUpperCase()}</span>
        </span>
        <span className={styles.tier}>{NUMERAL[capsule.tier]}</span>
      </span>
      {capsule.openedBy && (
        <HikerPortrait art="list" hikerId={capsule.openedBy} view="face" className={styles.badge} />
      )}
    </button>
  );
}

/** GIVE IT TO A HIKER ON THIS TILE: a button each, the opener first. */
function GivePanel({
  state,
  offer,
  opener,
  onGive,
}: {
  state: GameState;
  offer: GeoCacheOffer;
  opener: string;
  onGive(to: string | 'lost'): void;
}) {
  const hikers = offer.openers
    .map((id) => state.hikers.find((h) => h.id === id))
    .filter((h): h is Hiker => !!h && h.status === 'active');
  const ordered = [
    ...hikers.filter((h) => h.id === opener),
    ...hikers.filter((h) => h.id !== opener),
  ];
  const noRoom = everyBagFull(state, offer);
  return (
    <div className={styles.give} data-geo-give>
      <span className={styles.giveTitle}>
        {noRoom ? 'No room in any bag here.' : 'GIVE IT TO A HIKER ON THIS TILE'}
      </span>
      {noRoom ? (
        <button
          type="button"
          className={styles.leave}
          autoFocus
          data-geo-leave
          onClick={() => onGive('lost')}
        >
          LEAVE IT
        </button>
      ) : (
        <div className={styles.takers}>
          {ordered.map((h) => {
            const full = bagFull(state, h);
            const slots = bagSlots(state, h).total;
            return (
              <button
                key={h.id}
                type="button"
                className={styles.taker}
                data-opener={h.id === opener || undefined}
                data-taker={h.id}
                disabled={full}
                autoFocus={h.id === opener && !full}
                style={{ '--hiker': hikerColor(h) } as CSSProperties}
                onClick={() => onGive(h.id)}
              >
                <HikerPortrait art="list" hikerId={h.id} view="face" className={styles.takerFace} />
                <b className={styles.takerName}>{h.name.split(' ')[0]!.toUpperCase()}</b>
                <span className={styles.bag} data-full={full || undefined}>
                  {full ? 'Bag full' : `Bag ${h.inventory.bag.length}/${slots}`}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
