/**
 * What the hike's phone drawers hold (70-phone-hike.md, sections 5–7): the
 * bag drawer's turn, a hiker's details and the trail log. Each reuses
 * today's pieces (TurnPanel's, SimpleTurn's, the frames' and TrailLog's),
 * laid out for a drawer about 400 wide.
 */
import { artOf } from '../../content/items/artOf';
import { useMemo, type ComponentProps, type CSSProperties } from 'react';
import { injuryLimit, injuryRaiseTo } from '../../config/difficulty';
import { ASSETS } from '../../config/assets';
import { ITEMS } from '../../content';
import { hikerColor } from '../../content/characters';
import { abilitiesFor, type GameState, type Hiker } from '../../engine';
import { ConditionPill } from '../conditions/ConditionBadges';
import { thresholdLooks, timedLooks } from '../conditions/hikerConditions';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';
import { Icon } from '../icons/Icon';
import { SLOT_NAME } from '../items/itemLook';
import type { LogLine } from '../log/describeLog';
import { LOST_CARD, lostShows } from '../panels/frameParts';
import { STAT_META, energizedNote, hikerBars, statNote } from '../panels/hikerInfo';
import type { PartyFramesProps } from '../panels/PartyFrames';
import {
  Abilities,
  ActionGrid,
  Bag,
  CarryCard,
  Equipped,
  OutCard,
  Resources,
  TileCard,
} from '../panels/TurnPanel';
import { ItemText } from '../preview/ItemText';
import { SimpleActions } from '../simple/SimpleTurn';
import type { SimpleTurn } from '../simple/SimpleTurn';
import { TraitButtons } from '../traits/TraitButtons';
import { TraitBadgeRow } from '../traits/TraitBadge';
import { traitBadges } from '../traits/badges';
import { useTraitView } from '../traits/forecastView';
import { MoraleTypeMark } from '../trails/MoraleTypeMark';
import { TrailsButton } from '../trails/TrailsButton';
import { TradeButton } from '../trade/TradeButton';
import { shownProgress } from '../trails/partyProgress';
import { BALANCE } from '../../config/balance';
import styles from './DrawerBodies.module.css';

const D = BALANCE.phone.hike.drawer;
const PHASE_NAME = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

/** The bag drawer's header: the portrait, `MITCHELL’S TURN` and the phase. */
export function BagHeader({ state, hiker }: { state: GameState; hiker: Hiker }) {
  return (
    <>
      <span className={styles.headPic} style={{ '--c': hikerColor(hiker) } as CSSProperties}>
        <HikerPortrait art="list" hikerId={hiker.id} className={styles.headFace} />
      </span>
      <b className={styles.headTitle} data-long={hiker.name.length > 12 || undefined}>
        {hiker.name.toUpperCase()}’S TURN
      </b>
      <small className={styles.headSmall}>{PHASE_NAME[state.phase]}</small>
    </>
  );
}

type TurnProps = Omit<ComponentProps<typeof SimpleTurn>, 'hiker'>;

/**
 * The bag drawer's body, in its order: the trait buttons, what they carry,
 * (the grid look only) the actions, why line, note and Abilities, then BAG,
 * RESOURCES, EQUIPPED and the tile card.
 */
export function BagBody({
  hiker,
  simple,
  turn,
}: {
  hiker: Hiker;
  /** Simple mode: SimpleTurn's actions; else TurnPanel's grid. */
  simple: boolean;
  turn: TurnProps;
}) {
  const { state, onPick, onFree, onAbandon, onFeature, onInfoboard, note, slot, group } = turn;
  const grid = !turn.wheel;
  const active = hiker.status === 'active';
  const abilities = active && grid && abilitiesFor(state, hiker).length > 0;
  return (
    <>
      <TradeButton hikerId={hiker.id} />
      {active && (
        <TraitButtons
          state={state}
          hiker={hiker}
          {...(turn.onUseTrait ? { onUse: turn.onUseTrait } : {})}
          {...(turn.onToggleTrait ? { onToggle: turn.onToggleTrait } : {})}
        />
      )}
      {!active && <OutCard state={state} hiker={hiker} {...(onAbandon ? { onAbandon } : {})} />}
      {onFree && <CarryCard state={state} hiker={hiker} onFree={onFree} />}
      {active && grid && (
        <>
          {simple ? (
            <>
              <SimpleActions
                state={state}
                hiker={hiker}
                {...(group ? { group } : {})}
                slot={slot}
                activeAction={turn.activeAction}
                onAction={turn.onAction}
              />
              {note && <p className={styles.note}>{note}</p>}
            </>
          ) : (
            <ActionGrid
              state={state}
              hiker={hiker}
              onAction={turn.onAction}
              note={note}
              slot={slot}
              {...(group ? { group } : {})}
            />
          )}
          {abilities && (
            <Abilities
              key={turn.focusAbility?.at ?? 0}
              state={state}
              hiker={hiker}
              onAbility={turn.onAbility}
              focus={turn.focusAbility}
            />
          )}
        </>
      )}
      <Bag state={state} hiker={hiker} compact onPick={onPick} cardPx={D.bagCard} />
      <Resources state={state} hiker={hiker} compact onPick={onPick} />
      <Equipped hiker={hiker} compact {...(onPick ? { onPick } : {})} cardPx={D.equippedSlot} />
      <TileCard
        state={state}
        hiker={hiker}
        {...(onFeature ? { onFeature } : {})}
        {...(onInfoboard ? { onInfoboard } : {})}
        {...(onFree ? { onFree } : {})}
      />
    </>
  );
}

/** The details drawer's ribbon: the name and the three injury diamonds. */
export function DetailsHeader({ state, hiker }: { state: GameState; hiker: Hiker }) {
  const limit = injuryLimit(state);
  return (
    <>
      <b className={styles.ribbonName}>{hiker.name.toUpperCase()}</b>
      <InjuryDiamonds
        className={styles.ribbonInjuries}
        taken={hiker.injuries}
        limit={limit}
        size={14}
        title={`Injuries: ${hiker.injuries} of ${limit}`}
      />
    </>
  );
}

type DetailsActions = Pick<
  PartyFramesProps,
  'onAbandon' | 'onInjure' | 'onUseTrait' | 'onTrails' | 'onToggleTrait'
>;

/**
 * A hiker's details: what today's frame shows when opened with ▾, laid out
 * for 404 wide. The portrait at [92] beside each stat (its icon, `n/max`, a
 * bar and its threshold line); condition chips; trait badges with their
 * names; the party's level and XP; what they wear; and the frame's buttons.
 */
export function DetailsBody({
  state,
  hiker: h,
  onAbandon,
  onInjure,
  onUseTrait,
  onTrails,
  onToggleTrait,
}: { state: GameState; hiker: Hiker } & DetailsActions) {
  const traitView = useTraitView();
  const bars = useMemo(() => hikerBars(state, h), [state, h]);
  const looks = [...thresholdLooks(h), ...timedLooks(h)];
  const lostHere = lostShows(state, h);
  const party = shownProgress(state);
  const canInjure = onInjure && h.status === 'active';
  const canAbandon = onAbandon && (h.status === 'active' || h.status === 'passedOut');
  return (
    <>
      <TradeButton hikerId={h.id} />
      <div className={styles.statsRow}>
        <span className={styles.bigPic} style={{ '--c': hikerColor(h) } as CSSProperties}>
          <HikerPortrait hikerId={h.id} className={styles.bigFace} />
        </span>
        <div className={styles.stats}>
          {bars.map((b) => {
            const pct = `${Math.max(0, Math.min(100, (b.value / b.max) * 100))}%`;
            return (
              <div key={b.stat} className={styles.stat} data-stat={b.stat}>
                <Icon name={STAT_META[b.stat].icon} size={18} />
                <span className={styles.statNum}>
                  {b.value}/{b.max}
                </span>
                <span
                  className={styles.statBar}
                  role="img"
                  aria-label={`${STAT_META[b.stat].label} ${b.value}/${b.max}`}
                >
                  <i style={{ width: pct }} />
                </span>
                <small className={styles.statNote}>
                  {b.stacks ? energizedNote(b.stacks) : statNote(b.stat, b.value, b.luck)}
                </small>
              </div>
            );
          })}
        </div>
      </div>

      {(looks.length > 0 || lostHere) && (
        <div className={styles.chips}>
          {lostHere && (
            <span className={styles.lost} title={LOST_CARD}>
              LOST {h.lost}
            </span>
          )}
          {looks.map((l) => (
            <ConditionPill key={l.key} look={l} />
          ))}
        </div>
      )}
      {h.lost > 0 && !lostHere && (
        <span className={styles.quiet}>Lost {h.lost} (shows again if the storm catches them)</span>
      )}

      <div className={styles.label}>
        <span>TRAITS</span>
        {h.moraleType && <MoraleTypeMark type={h.moraleType} size={18} />}
      </div>
      <div
        className={styles.traits}
        style={{ '--badge-name-px': '12px', '--badge-name-width': '74px' } as CSSProperties}
      >
        <TraitBadgeRow
          badges={traitBadges(state, h, traitView.view ?? undefined)}
          showNames
          size="large"
          {...(onUseTrait ? { onUse: (abilityId: string) => onUseTrait(h.id, abilityId) } : {})}
          {...(onToggleTrait
            ? { onToggle: (traitId: string) => onToggleTrait(h.id, traitId) }
            : {})}
        />
      </div>

      <div className={styles.label}>
        <span>PARTY LV {party.level}</span>
        <span className={styles.xp} aria-label={`Party XP ${Math.round(party.fill * 100)}%`}>
          <i style={{ width: `${party.fill * 100}%` }} />
        </span>
      </div>

      <div className={styles.label}>
        <span>WEARING</span>
      </div>
      <div className={styles.wearing}>
        {(['body', 'feet', 'gear'] as const).map((slot) => {
          const item = h.inventory.equipped[slot];
          const def = item && ITEMS[item.itemId];
          return def ? (
            <span key={slot} className={styles.gear} data-full title={def.name}>
              <img src={ASSETS.itemArt(artOf(def, item) ?? def.id)} alt={def.name} />
            </span>
          ) : (
            <span key={slot} className={styles.gear} title={`${SLOT_NAME[slot]}: empty`}>
              <Icon
                name={slot === 'body' ? 'shirt' : slot === 'feet' ? 'boot' : 'backpack'}
                size={24}
              />
            </span>
          );
        })}
      </div>

      {((onTrails && h.trails) || canInjure || canAbandon) && (
        <div className={styles.buttons}>
          {onTrails && h.trails && <TrailsButton wide onClick={() => onTrails(h.id)} />}
          {canInjure && (
            <button
              type="button"
              className={styles.lastResort}
              onClick={() => onInjure(h.id)}
              title={`Take an injury: every stat below ${injuryRaiseTo(state)} rises to ${injuryRaiseTo(state)}.`}
            >
              Submit to injury…
            </button>
          )}
          {canAbandon && (
            <button type="button" className={styles.lastResort} onClick={() => onAbandon(h.id)}>
              Abandon the hike…
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** The trail log drawer's header: the book, `TRAIL LOG` and `6 NEW`. */
export function LogHeader({ unread }: { unread: number }) {
  return (
    <>
      <Icon name="book" size={24} />
      <b className={styles.headTitle}>TRAIL LOG</b>
      {unread > 0 && <small className={styles.headSmall}>{unread} NEW</small>}
    </>
  );
}

/**
 * Today's trail log entries, in today's order, in DM Sans: each hiker's face
 * where an entry is about one hiker; the day and phase lines as headings.
 */
export function LogBody({ state, lines }: { state: GameState; lines: readonly LogLine[] }) {
  return (
    <ol className={styles.log} aria-live="polite">
      {lines.length === 0 && <li className={styles.logEmpty}>Nothing yet. The hike begins!</li>}
      {lines.map((l) => {
        const h = l.hikerId ? state.hikers.find((x) => x.id === l.hikerId) : undefined;
        return l.tone === 'phase' ? (
          <li key={`${l.id}-${l.part ?? 0}`} className={styles.logHeading}>
            <ItemText text={l.text} />
          </li>
        ) : (
          <li key={`${l.id}-${l.part ?? 0}`} className={styles.logLine} data-tone={l.tone}>
            {h ? (
              <span className={styles.logFace} style={{ '--c': hikerColor(h) } as CSSProperties}>
                <HikerPortrait hikerId={h.id} className={styles.logFaceImg} small />
              </span>
            ) : (
              <span className={styles.logFace} data-none aria-hidden="true" />
            )}
            <span>
              <ItemText text={l.text} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The menu drawer's header. */
export function MenuHeader() {
  return <b className={styles.headTitle}>MENU</b>;
}
