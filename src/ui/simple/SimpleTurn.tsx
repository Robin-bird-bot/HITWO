/**
 * Simple mode's turn panel: only the actions the selected hiker can take
 * right now, as big buttons; abilities only when there are some; the tile;
 * and the same Equipped, Bag and Resources slot grids as Informative mode,
 * with short labels and counts. Fewer words, not fewer visuals.
 */
import { panelHeader } from '../coop/coopWords';
import { memo, useState, type CSSProperties, type ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { abilitiesFor, type Action, type GameState, type Hiker, type HikerId } from '../../engine';
import { Icon } from '../icons/Icon';
import { TraitButtons } from '../traits/TraitButtons';
import { TradeButton } from '../trade/TradeButton';
import { nothingToDoReason, type ActionId } from '../panels/hikerInfo';
import { simpleActionsFor } from '../panels/actionLists';
import { Panel } from '../panels/Panel';
import {
  Abilities,
  CarryCard,
  OutCard,
  Bag,
  EndButton,
  Equipped,
  Resources,
  TileCard,
  type AbilityFocus,
  type StashPick,
} from '../panels/TurnPanel';
import styles from './Simple.module.css';

const PHASE_NAME = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

interface SimpleTurnProps {
  state: GameState;
  hiker: Hiker;
  onAction(id: ActionId): void;
  onAbility(abilityId: string, choice?: string): void;
  /** A free action (picking up or putting down a passed-out hiker). */
  onFree?(action: Action): void;
  /** Asks to confirm abandoning the hike for this hiker. */
  onAbandon?(id: HikerId): void;
  onEndPhase(): void;
  note?: string;
  slot?: ReactNode;
  /** The action in progress, highlighted. */
  activeAction?: ActionId | null;
  /** A resource or bag item was clicked: open its give / return menu. */
  onPick?(pick: StashPick): void;
  /** Opens the Merchant or Traveling Trader on the hiker's tile. */
  onFeature?(): void;
  /** Opens the Trail Infoboard (on the trailhead tile, when the biome has one). */
  onInfoboard?(): void;
  /** The hikers picked together (multi-select), in turn order. */
  group?: readonly HikerId[];
  /** A tapped usable badge: the Abilities panel opens at it. */
  focusAbility?: AbilityFocus | undefined;
  /** The action wheel is on: the actions and abilities are on the wheel (35, section 4). */
  wheel?: boolean;
  /** A usable trait's button: open the Abilities panel at it (39-phase-12c.md, #9). */
  onUseTrait?(abilityId: string): void;
  /** A toggle trait's button: switch it. */
  onToggleTrait?(traitId: string): void;
}

/**
 * Simple mode's action buttons, and why a red one is stopped after tapping it
 * (shown only while that action is still red for this hiker); `slot` (the
 * Move All picker, the Sleep confirm) in their place. Also the phone layout's
 * bag drawer with the grid look (70-phone-hike.md, section 5).
 */
export function SimpleActions({
  state,
  hiker,
  group,
  slot,
  activeAction,
  onAction,
}: Pick<SimpleTurnProps, 'state' | 'hiker' | 'group' | 'slot' | 'activeAction' | 'onAction'>) {
  const actions = simpleActionsFor(state, hiker, group);
  const [why, setWhy] = useState<{ hikerId: string; action: ActionId } | null>(null);
  const whyText =
    why?.hikerId === hiker.id
      ? actions.find((a) => a.id === why.action && a.status === 'status')?.reason
      : undefined;
  return (
    <>
      {slot ??
        (actions.length ? (
          <div
            className={styles.actions}
            style={{ '--grid-scale': BALANCE.ui.sideGridScale } as CSSProperties}
          >
            {actions.map((a) => {
              const red = a.status === 'status';
              return (
                <button
                  key={a.id}
                  type="button"
                  className={styles.action}
                  data-status={a.status}
                  data-night-energy={(a.status === 'ready' && a.nightEnergy) || undefined}
                  aria-pressed={red ? undefined : activeAction === a.id}
                  aria-disabled={red || undefined}
                  title={red ? a.reason : undefined}
                  onClick={() =>
                    red ? setWhy({ hikerId: hiker.id, action: a.id }) : onAction(a.id)
                  }
                >
                  <Icon name={a.icon} size={Math.round(22 * BALANCE.ui.sideGridScale)} />
                  {a.label.toUpperCase()}
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.nothing}>{nothingToDoReason(state, hiker)}</p>
        ))}
      {!slot && whyText && <p className={styles.why}>{whyText}</p>}
    </>
  );
}

/** Memoised (68, section 2): the game screen passes steady props, so a pan's end doesn't redo it. */
export const SimpleTurn = memo(function SimpleTurn({
  state,
  hiker,
  onAction,
  onAbility,
  onEndPhase,
  note,
  slot,
  activeAction,
  onPick,
  onFree,
  onAbandon,
  onFeature,
  onInfoboard,
  group,
  focusAbility,
  wheel = false,
  onUseTrait,
  onToggleTrait,
}: SimpleTurnProps) {
  // With the wheel on, the buttons are on the wheel: nothing to work out here.
  const hasAbilities = abilitiesFor(state, hiker).length > 0;

  return (
    <>
      <Panel
        id="turn"
        movable
        as="aside"
        paper
        label="selected hiker's turn"
        style={{ left: 1240, top: 72, width: 344, maxHeight: 832 }}
        title={<span className={styles.heading}>{panelHeader(state, hiker.name)}</span>}
        aside={<span>{PHASE_NAME[state.phase]}</span>}
      >
        <div className={styles.scroll}>
          <TradeButton hikerId={hiker.id} />
          {hiker.status === 'active' && (
            <TraitButtons
              state={state}
              hiker={hiker}
              {...(onUseTrait ? { onUse: onUseTrait } : {})}
              {...(onToggleTrait ? { onToggle: onToggleTrait } : {})}
            />
          )}
          {hiker.status !== 'active' ? (
            <OutCard state={state} hiker={hiker} {...(onAbandon ? { onAbandon } : {})} />
          ) : wheel ? null : (
            <SimpleActions
              state={state}
              hiker={hiker}
              {...(group ? { group } : {})}
              slot={slot}
              activeAction={activeAction}
              onAction={onAction}
            />
          )}
          {!wheel && note && <p className={styles.note}>{note}</p>}
          {!wheel && hiker.status === 'active' && hasAbilities && (
            <Abilities
              key={focusAbility?.at ?? 0}
              state={state}
              hiker={hiker}
              onAbility={onAbility}
              focus={focusAbility}
            />
          )}
          {onFree && <CarryCard state={state} hiker={hiker} onFree={onFree} />}
          <TileCard
            state={state}
            hiker={hiker}
            {...(onFeature ? { onFeature } : {})}
            {...(onInfoboard ? { onInfoboard } : {})}
            {...(onFree ? { onFree } : {})}
          />
          <Equipped hiker={hiker} compact {...(onPick ? { onPick } : {})} />
          <Bag state={state} hiker={hiker} compact onPick={onPick} />
          <Resources state={state} hiker={hiker} compact onPick={onPick} />
        </div>
      </Panel>
      <div className={styles.end}>
        <EndButton
          state={state}
          onEndPhase={onEndPhase}
          {...(onFree ? { onDispatch: onFree } : {})}
        />
      </div>
    </>
  );
});
