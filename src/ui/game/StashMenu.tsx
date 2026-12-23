/**
 * The menu for a bag item the player clicked in the turn panel, when its use
 * needs a choice (42-phase-12e.md, section 7): which hiker, which condition or
 * stat, and so on. A click on one does it at once: no "Are you sure?". Giving,
 * dropping and returning to nature are drags now (onto a frame, or over the
 * map). Worn clothes still open here to take them off. Closes on click-away or
 * Esc.
 */
import { useState } from 'react';
import { ITEMS } from '../../content';
import { CONDITIONS } from '../../content/conditions';
import { RESOURCES } from '../../content/resources';
import { WEATHERS } from '../../content/weather';
import { ASSETS } from '../../config/assets';
import { insideOf } from '../../content/items/presents';
import {
  bagSlots,
  biteAppetite,
  clothesOf,
  fullDurability,
  hikersOnTile,
  itemText,
  mapTargets,
  negativeConditions,
  nodeChoices,
  qualityOf,
  resourceChoices,
  statMax,
  choiceOfUse,
  WEATHER_CHOICES,
  keepsItemsReason,
  openCost,
  copyChoices,
  readCopy,
  workingTrait,
  targetOfUse,
  validateAction,
  deploymentsOf,
  type Action,
  type EquipSlot,
  type GameState,
  type Hiker,
  type ItemUse,
  type StatName,
  type UseChoice,
} from '../../engine';
import { Icon } from '../icons/Icon';
import { NODE_IMAGE, NODE_NAME } from '../map/looks';
import { Popout } from '../panels/Popout';
import type { StashPick } from '../panels/TurnPanel';
import { itemVerbs, SLOT_WORDS, whatItDoes } from '../items/whatItDoes';
import { ItemCard as CardFace } from '../items/ItemCard';
import { useStageSize } from '../stage/StageContext';
import styles from './StashMenu.module.css';

interface StashMenuProps {
  state: GameState;
  hiker: Hiker;
  pick: StashPick;
  onDispatch(action: Action): void;
  onClose(): void;
  /** A map tool: pick its tile on the map. */
  onMapTool?(itemUid: string): void;
}

const WIDTH = 260;
/** It stays this far inside the stage's edges. */
const EDGE = 16;

/**
 * Left of the turn panel (at 1240), and kept on the stage: the phone stage is
 * narrower (70-phone-hike.md, section 9.2).
 */
const menuLeft = (stageWidth: number): number =>
  Math.min(1240 - WIDTH - 12, stageWidth - WIDTH - EDGE);

/** Using an item: who it's for, what to pick (a condition, a stat…), then a confirm. */
type UseStep = { targetId: string; value?: string; picking?: UseChoice };

export function StashMenu(props: StashMenuProps) {
  return props.pick.kind === 'equipped' ? (
    <WornMenu {...props} slot={props.pick.slot} top={props.pick.top} />
  ) : (
    <PackMenu {...props} />
  );
}

/** Clothes a hiker has on: take them off (or, for a passed-out hiker, someone here takes them). */
function WornMenu({
  state,
  hiker,
  slot,
  top,
  onDispatch,
  onClose,
}: StashMenuProps & { slot: EquipSlot; top: number }) {
  const stage = useStageSize();
  const item = hiker.inventory.equipped[slot];
  if (!item) return null;
  const name = ITEMS[item.itemId]?.name ?? 'Clothes';
  const act = (action: Action) => {
    onDispatch(action);
    onClose();
  };
  const choices: { label: string; action: Action }[] =
    hiker.status === 'active'
      ? [{ label: 'Take off', action: { type: 'takeOff', hikerId: hiker.id, slot } }]
      : hikersOnTile(state, hiker.tileId)
          .filter((h) => h.id !== hiker.id)
          .map((h) => ({
            label: `${h.name} takes it off`,
            action: { type: 'takeOff', hikerId: hiker.id, slot, toId: h.id },
          }));
  return (
    <Popout
      label={`${name}: take off`}
      dragId="inventory"
      focusFirst
      className={styles.menu}
      style={{
        left: menuLeft(stage.width),
        top: Math.max(EDGE, Math.min(top - 20, stage.height - 280)),
        width: WIDTH,
      }}
      onClose={onClose}
    >
      <div className={styles.preview}>
        <CardFace itemId={item.itemId} item={item} width={180} />
      </div>
      <span className={styles.head} data-drag-handle>
        {name.toUpperCase()}
      </span>
      {choices.length === 0 && (
        <span className={styles.none}>No one is here to take it off them.</span>
      )}
      {choices.map((c) => {
        const reason = validateAction(state, c.action);
        return (
          <button
            key={c.label}
            type="button"
            className={styles.option}
            disabled={!!reason}
            title={reason ?? undefined}
            onClick={() => act(c.action)}
          >
            <Icon name="shirt" size={16} />
            {c.label}
            {reason && (
              <span className={styles.full}>{reason.includes('full') ? 'Bag full' : ''}</span>
            )}
          </button>
        );
      })}
    </Popout>
  );
}

function PackMenu({ state, hiker, pick, onDispatch, onClose, onMapTool }: StashMenuProps) {
  const [useStep, setUseStep] = useState<UseStep | null>(null);
  const stage = useStageSize();
  // A passed-out hiker can't act: others here can only take things from them (by a drag).
  const out = hiker.status !== 'active';
  const resource = pick.kind === 'resource' ? RESOURCES.find((r) => r.id === pick.id) : undefined;
  const item =
    pick.kind === 'item' ? hiker.inventory.bag.find((i) => i.uid === pick.uid) : undefined;
  const count = resource ? (hiker.inventory.resources[resource.id] ?? 0) : 1;
  if ((!resource || count < 1) && !item) return null;

  const name = resource?.name ?? ITEMS[item?.itemId ?? '']?.name ?? 'Item';
  const usable = !!item && !!ITEMS[item.itemId]?.use && hiker.status === 'active';
  const act = (action: Action) => {
    onDispatch(action);
    onClose();
  };
  const keeps = item && !out ? keepsItemsReason(state, hiker, item) : undefined;

  return (
    <Popout
      label={`${name}: ${out ? 'take it' : itemVerbs(item?.itemId ?? '')}`}
      dragId="inventory"
      focusFirst
      className={styles.menu}
      style={{
        left: menuLeft(stage.width),
        // A usable item lists everyone here, so it needs more room below.
        top: Math.max(EDGE, Math.min(pick.top - 20, stage.height - (usable ? 520 : 300))),
        width: WIDTH,
      }}
      onClose={onClose}
    >
      {item && (
        // The whole card, beside the menu, so its effect and Quality are easy to read.
        <div className={styles.preview}>
          <CardFace itemId={item.itemId} item={item} width={180} />
        </div>
      )}
      <span className={styles.head} data-drag-handle>
        {resource && <img src={ASSETS.resources[resource.id]} alt="" width={28} height={28} />}
        {name.toUpperCase()}
        {resource && count > 1 && <span className={styles.count}>×{count}</span>}
      </span>

      {item && !out && !useStep && (
        <>
          <OpenSection state={state} hiker={hiker} itemUid={item.uid} onOpen={act} />
          <EatSection state={state} hiker={hiker} itemUid={item.uid} onEat={act} />
          <PutOn state={state} hiker={hiker} itemUid={item.uid} onPutOn={act} />
          <PlaceSection state={state} hiker={hiker} itemUid={item.uid} onPlace={act} />
          {ITEMS[item.itemId]?.notYet && (
            <span className={styles.none}>{ITEMS[item.itemId]?.notYet}</span>
          )}
        </>
      )}

      {item && usable && (
        <UseSection
          state={state}
          hiker={hiker}
          itemUid={item.uid}
          name={name}
          step={useStep}
          setStep={setUseStep}
          onUse={act}
          {...(onMapTool ? { onMapTool } : {})}
        />
      )}

      {item && hiker.inventory.bag.length > bagSlots(state, hiker).total && (
        <span className={styles.over}>
          {hiker.name} has more items than fit (Weak). Give one away or drop one.
        </span>
      )}
      {/* Two Sizes Too Small: her items stay with her. */}
      {item && !out && keeps && <span className={styles.none}>{keeps}</span>}
      {out && (
        <span className={styles.none}>Drag it onto a hiker here to take it from {hiker.name}.</span>
      )}
      {item && !usable && !out && !ITEMS[item.itemId]?.notYet && (
        <span className={styles.none}>Works while carried. Drag it out to the map to drop it.</span>
      )}
    </Popout>
  );
}

/** The hikers here who can be helped: everyone on the tile, passed out included. */
function onTile(state: GameState, hiker: Hiker): Hiker[] {
  return state.hikers.filter(
    (h) => h.tileId === hiker.tileId && (h.status === 'active' || h.status === 'passedOut'),
  );
}

const STAT_NAME: Record<StatName, string> = {
  appetite: 'Appetite',
  energy: 'Energy',
  morale: 'Morale',
};

interface PickOption {
  value: string;
  label: string;
  image?: string;
}

/** What the player can pick for this use on this hiker (a condition, a stat, a node…). */
function pickOptions(
  state: GameState,
  user: Hiker,
  target: Hiker,
  kind: UseChoice,
  use: ItemUse,
): PickOption[] {
  switch (kind) {
    case 'slotType':
      return (use.addSlot ?? []).map((t) => ({ value: t, label: SLOT_WORDS[t] }));
    case 'traitSlot':
      return target.slots.flatMap((slot, i) => {
        const trait = workingTrait(state, slot);
        return trait ? [{ value: String(i), label: trait.name }] : [];
      });
    case 'copy':
      return copyChoices(state, target).map((value) => {
        const copy = readCopy(state, value);
        return { value, label: copy ? `${copy.def.name} (from ${copy.from.name})` : value };
      });
    case 'condition':
      return negativeConditions(target).map((c) => ({
        value: c.id,
        label: CONDITIONS[c.id]?.name ?? c.id,
      }));
    case 'stat':
      return (['appetite', 'energy', 'morale'] as const).map((stat) => ({
        value: stat,
        label: `${STAT_NAME[stat]} ${target.stats[stat]}/${statMax(state, target, stat)}`,
      }));
    case 'clothes':
      return clothesOf(target).map((c) => {
        const def = ITEMS[c.itemId];
        const full = def ? fullDurability(def, qualityOf(c)) : 0;
        return {
          value: c.uid,
          label: `${def?.name ?? 'Clothes'} ${c.durability ?? full}/${full}`,
        };
      });
    case 'node':
      return nodeChoices(state, user).map((n) => ({
        value: n,
        label: NODE_NAME[n],
        image: NODE_IMAGE[n],
      }));
    case 'tile':
      // Map tools pick their tile on the map itself (the game screen's tool mode).
      return [];
    case 'resource':
      return resourceChoices(state, user).map((r) => ({
        value: r,
        label: RESOURCES.find((x) => x.id === r)?.name ?? r,
        image: ASSETS.resources[r],
      }));
    case 'weather':
      return WEATHER_CHOICES.map((w) => ({ value: w, label: WEATHERS[w]?.name ?? w }));
  }
}

const PICK_QUESTION: Record<UseChoice, string> = {
  condition: 'Which condition should it cure?',
  stat: 'Which stat?',
  weather: 'Which weather?',
  clothes: 'Which clothing item?',
  node: 'Which node should it add?',
  resource: 'Which resource?',
  tile: 'Which tile?',
  slotType: 'Which kind of slot?',
  traitSlot: 'Which trait should it replace?',
  copy: 'Which trait should it copy?',
};

/** Using a tool: who it's for, anything to pick, then a confirm (it can't be undone). */
function UseSection({
  state,
  hiker,
  itemUid,
  name,
  step,
  setStep,
  onUse,
  onMapTool,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  name: string;
  step: UseStep | null;
  setStep(step: UseStep | null): void;
  onUse(action: Action): void;
  onMapTool?(itemUid: string): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  const use = item && ITEMS[item.itemId]?.use;
  if (!item || !use) return null;
  const kind = choiceOfUse(use);
  // A map tool: the tile is picked on the map, with its own confirm there.
  if (kind === 'tile' && use.map) {
    const tiles = mapTargets(state, hiker, use.map);
    const reasons = tiles.map((tileId) =>
      validateAction(state, {
        type: 'useItem',
        hikerId: hiker.id,
        itemUid,
        targetId: hiker.id,
        choice: tileId,
      }),
    );
    const ready = reasons.some((r) => r === null);
    const why = ready ? null : (reasons.find(Boolean) ?? 'There’s nowhere to use it from here.');
    return (
      <button
        type="button"
        className={`${styles.option} ${styles.tall}`}
        disabled={!ready || !onMapTool}
        title={why ?? undefined}
        onClick={() => onMapTool?.(itemUid)}
      >
        <Icon name="crosshair" size={16} />
        <span className={styles.useText}>
          Pick a tile on the map
          <span className={styles.effect}>
            {why ?? itemText(ITEMS[item.itemId]!, qualityOf(item))}
          </span>
        </span>
      </button>
    );
  }
  const mode = targetOfUse(use);
  const icon =
    use.injuries || use.cures || use.pickCondition || use.allNegative ? 'medical' : 'sparkles';
  const action = (targetId: string, value?: string): Action => ({
    type: 'useItem',
    hikerId: hiker.id,
    itemUid,
    targetId,
    ...(value !== undefined
      ? kind === 'condition'
        ? { conditionId: value }
        : { choice: value }
      : {}),
  });
  /** The picks that work for this hiker, or none when there's nothing to pick. */
  const workingPicks = (h: Hiker) => {
    const all = kind ? pickOptions(state, hiker, h, kind, use) : [];
    return all.filter((o) => !validateAction(state, action(h.id, o.value)));
  };
  /** Why using it on this hiker wouldn't work, if it wouldn't. */
  const reasonFor = (h: Hiker): string | null => {
    const all = kind ? pickOptions(state, hiker, h, kind, use) : [];
    if (!all.length) return validateAction(state, action(h.id));
    if (workingPicks(h).length) return null;
    return validateAction(state, action(h.id, all[0]?.value));
  };
  // No "Are you sure?" (42-phase-12e.md, section 7): with nothing to pick, it's used at once.
  const begin = (h: Hiker) => {
    const picks = workingPicks(h);
    if (kind && picks.length > 1) setStep({ targetId: h.id, picking: kind });
    else onUse(action(h.id, picks[0]?.value));
  };

  const target = step && state.hikers.find((h) => h.id === step.targetId);

  // Picking a condition, stat, clothing item, node or resource.
  if (step?.picking && target) {
    return (
      <div className={styles.confirm}>
        <span className={styles.none}>{PICK_QUESTION[step.picking]}</span>
        {pickOptions(state, hiker, target, step.picking, use).map((o, i, all) => {
          const reason = validateAction(state, action(target.id, o.value));
          const first = all.findIndex((x) => !validateAction(state, action(target.id, x.value)));
          return (
            <button
              key={o.value}
              type="button"
              className={styles.option}
              disabled={!!reason}
              data-autofocus={i === first || undefined}
              title={reason ?? undefined}
              onClick={() => onUse(action(target.id, o.value))}
            >
              {o.image ? (
                <img src={o.image} alt="" width={20} height={20} />
              ) : (
                <Icon name={icon} size={16} />
              )}
              {o.label}
            </button>
          );
        })}
        <button type="button" className={styles.option} onClick={() => setStep(null)}>
          Back
        </button>
      </div>
    );
  }

  // For the user or the whole tile: one button.
  if (mode !== 'hiker') {
    const reason = reasonFor(hiker);
    const words = reason ? [] : whatItDoes(state, item, hiker);
    return (
      <button
        type="button"
        className={`${styles.option} ${styles.tall}`}
        disabled={!!reason}
        title={reason ?? undefined}
        onClick={() => begin(hiker)}
      >
        <Icon name={icon} size={16} />
        <span className={styles.useText}>
          {mode === 'tile' ? 'Use for everyone here' : `Use the ${name}`}
          <span className={styles.effect}>
            {reason ?? (kind ? '' : capitalize(words.join(', ')))}
          </span>
        </span>
      </button>
    );
  }

  return (
    <>
      <span className={styles.label}>USE ON</span>
      {onTile(state, hiker).map((h) => {
        const reason = reasonFor(h);
        const picks = reason ? [] : workingPicks(h);
        const many = !!kind && picks.length > 1;
        const words = reason
          ? []
          : whatItDoes(
              state,
              item,
              h,
              kind === 'condition' ? { conditionId: picks[0]?.value } : { choice: picks[0]?.value },
            );
        return (
          <button
            key={h.id}
            type="button"
            className={`${styles.option} ${styles.tall}`}
            disabled={!!reason}
            title={reason ?? undefined}
            onClick={() => begin(h)}
          >
            <Icon name={icon} size={16} />
            <span className={styles.useText}>
              {h.id === hiker.id ? `${h.name} (self)` : h.name}
              <span className={styles.effect}>
                {reason
                  ? 'Wouldn’t help right now'
                  : many
                    ? `Pick 1 of ${picks.length}`
                    : capitalize(words.join(', '))}
              </span>
            </span>
          </button>
        );
      })}
    </>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A Present: Open it (the hiker's action, and its Energy for this hiker).
 */
function OpenSection({
  state,
  hiker,
  itemUid,
  onOpen,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  onOpen(action: Action): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  if (!item || ITEMS[item.itemId]?.type !== 'present') return null;
  const action: Action = { type: 'openPresent', hikerId: hiker.id, itemUid };
  const reason = validateAction(state, action);
  const energy = openCost(state, hiker, insideOf(item));

  return (
    <button
      type="button"
      className={`${styles.option} ${styles.tall}`}
      disabled={!!reason}
      title={reason ?? undefined}
      onClick={() => onOpen(action)}
    >
      <Icon name="package" size={16} />
      <span className={styles.useText}>
        Open
        <span className={styles.effect}>
          {reason ?? (energy ? `Your action and ${energy} Energy.` : 'Your action.')}
        </span>
      </span>
    </button>
  );
}

function EatSection({
  state,
  hiker,
  itemUid,
  onEat,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  onEat(action: Action): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  if (!item || ITEMS[item.itemId]?.type !== 'food') return null;
  const action: Action = { type: 'eat', hikerId: hiker.id, itemUid };
  const reason = validateAction(state, action);
  const bites = item.bitesLeft ?? 1;
  // Drinks are sipped (29-core-loop.md, section 3).
  const drink = !!ITEMS[item.itemId]?.drink;
  const mod = biteAppetite(item, 0);
  const note =
    mod !== 0 ? `This card gives ${Math.abs(mod)} ${mod > 0 ? 'more' : 'less'} Appetite.` : '';

  return (
    <button
      type="button"
      className={`${styles.option} ${styles.tall}`}
      disabled={!!reason}
      title={reason ?? undefined}
      onClick={() => onEat(action)}
    >
      <Icon name="utensils" size={16} />
      <span className={styles.useText}>
        {bites > 1
          ? `${drink ? 'Drink a sip' : 'Eat a bite'} (${bites} left)`
          : drink
            ? 'Drink it'
            : 'Eat it'}
        {(reason || note) && <span className={styles.effect}>{reason ?? note}</span>}
      </span>
    </button>
  );
}

/** A shelter: place it on this tile. */
function PlaceSection({
  state,
  hiker,
  itemUid,
  onPlace,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  onPlace(action: Action): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  const def = item && ITEMS[item.itemId];
  if (!item || def?.type !== 'shelter') return null;
  const action: Action = { type: 'setUpShelter', hikerId: hiker.id, itemUid };
  const reason = validateAction(state, action);
  const left = deploymentsOf(item);

  return (
    <button
      type="button"
      className={`${styles.option} ${styles.tall}`}
      disabled={!!reason}
      title={reason ?? undefined}
      onClick={() => onPlace(action)}
    >
      <Icon name="tent" size={16} />
      <span className={styles.useText}>
        Set up here
        <span className={styles.effect}>{reason ?? `Free. ${left} left`}</span>
      </span>
    </button>
  );
}

/** Clothes in the bag: put them on (swapping out whatever is in that slot). */
function PutOn({
  state,
  hiker,
  itemUid,
  onPutOn,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  onPutOn(action: Action): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  const def = item && ITEMS[item.itemId];
  if (def?.type !== 'clothes' || !def.slot) return null;
  const old = hiker.inventory.equipped[def.slot];
  const action: Action = { type: 'putOn', hikerId: hiker.id, itemUid };
  const reason = validateAction(state, action);
  return (
    <button
      type="button"
      className={styles.option}
      disabled={!!reason}
      title={reason ?? undefined}
      onClick={() => onPutOn(action)}
    >
      <Icon name="shirt" size={16} />
      {old ? `Put on (for the ${ITEMS[old.itemId]?.name ?? 'old one'})` : 'Put on'}
    </button>
  );
}
