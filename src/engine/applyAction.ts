/**
 * The one way the game changes (CLAUDE.md rule 1): applyAction(state, action)
 * returns a new state and never touches the one passed in.
 */
import {
  anyoneBusy,
  applyEndTurn,
  applyPassDevice,
  applyPlayOnAlone,
  coopAfter,
  isOnline,
  turnReason,
  validateEndTurn,
  validatePlayOnAlone,
} from './coop';
import { applyCashOut, validateCashOut } from './actions/cashOut';
import { applyEndHike, applyKeepGoing, validateEndHike, validateKeepGoing } from './endless';
import { smogAfterAction } from './smog';
import { scoreCaps } from './score';
import { capsShares, countAction } from './totals';
import { applyDebug } from './actions/debug';
import { applyChoose, applyResolve, validateChoose, validateResolve } from './challenges/resolve';
import { applyAccept, validateAccept } from './challenges/trials';
import { applyPress, validatePress } from './challenges/buttons';
import {
  applyCloseOpportunity,
  applyResolveOpportunity,
  applySoak,
  validateCloseOpportunity,
  validateResolveOpportunity,
  validateSoak,
} from './challenges/opportunity';
import { applyTakeMonsterGift, validateTakeMonsterGift } from './challenges/woodsMonsterGift';
import { applyMove, validateMove } from './actions/move';
import {
  applyDrop,
  applyGive,
  applyReturn,
  validateDrop,
  validateGive,
  validateReturn,
} from './actions/give';
import { applySwap, validateSwap } from './actions/swap';
import { applyMoveAll, validateMoveAll } from './actions/moveAll';
import {
  applyCancel,
  applyFlip,
  applyScavenge,
  applyReroll,
  applyTake,
  validateCancel,
  validateFlip,
  validateReroll,
  validateScavenge,
  validateTake,
} from './actions/scavenge';
import { applySleep, applySleepAll, validateSleep, validateSleepAll } from './actions/sleep';
import { applyTend, validateTend } from './actions/tend';
import { applyWatch, validateWatch } from './actions/watch';
import { applySitByFire, validateSitByFire } from './actions/fire';
import { applyUse, validateUse } from './actions/useItem';
import { applyEat, validateEat } from './actions/eat';
import {
  applyPackUpShelter,
  applySetUpShelter,
  validatePackUpShelter,
  validateSetUpShelter,
} from './actions/shelter';
import {
  applyCraft,
  applyCraftTake,
  applyCraftFlip,
  applyTeach,
  validateCraft,
  validateCraftTake,
  validateCraftFlip,
  validateTeach,
} from './actions/craft';
import { applyAbandon, validateAbandon } from './actions/abandon';
import { applyFound, validateFound } from './actions/found';
import { applyOpen, applyWrap, validateOpen, validateWrap } from './actions/presents';
import { applyTactical, validateTactical } from './actions/tactical';
import { scoutAround } from './traits/reveal';
import { applyPick, pickReason } from './traits/levelUp';
import { noteXpRows } from './xp';
import {
  applyGiveRollTrinket,
  applyRollLevel,
  giveRollTrinketReason,
  lastRoll,
  rollerOf,
  rollReason,
} from './levelRoll';
import { applySubmitToInjury, validateSubmitToInjury } from './actions/injure';
import { applyPutOn, applyTakeOff, validatePutOn, validateTakeOff } from './actions/dress';
import { applyPickUp, applyPutDown, validatePickUp, validatePutDown } from './actions/carry';
import { applyUseAbility, validateUseAbility } from './actions/useAbility';
import { applyLearn, applyToggle, validateLearn, validateToggle } from './actions/trails';
import { syncExtraUses } from './items/properWay';
import { fireNoRoomSince } from './effects';
import { noteTraitsOff } from './thresholds';
import { endPhase } from './dayLoop';
import { isHikeOver } from './health';
import { snapPhase } from './history';
import { closeSection, noteSection } from './trailRecord';
import { applyMerchantBuy, applyTrade, validateMerchantBuy, validateTrade } from './station/trail';
import {
  applyRerollPopupCard,
  applyRestockPopup,
  validateRerollPopupCard,
  validateRestockPopup,
} from './station/popup';
import {
  applyBuy,
  applyRestAndGo,
  applySell,
  validateBuy,
  validateRestAndGo,
  validateSell,
} from './actions/station';
import { finishSection, readyToLeave } from './station/checkIn';
import { pushEvent } from './log';
import { applyAccomplish, validateAccomplish } from './wonders/wonders';
import type { Action, GameState } from './types';
import {
  applyResolveMinigame,
  passIfMastered,
  validateResolveMinigame,
} from './challenges/minigame';
import { applyInfoboard, validateInfoboard } from './challenges/infoboard';
import { openNext } from './challenges/reveal';
import {
  applyClaimCrates,
  applyPickCrate,
  validateClaimCrates,
  validatePickCrate,
} from './challenges/crates';
import {
  applyCloseGeoCache,
  applyGiveCapsule,
  applyOpenGeoCache,
  applyPickCapsule,
  validateCloseGeoCache,
  validateGiveCapsule,
  validateOpenGeoCache,
  validatePickCapsule,
} from './challenges/geoCache';
import { pickUpWaiting } from './items/waiting';

/** What can happen while a scavenge is open (plus the debug tools). */
const SCAVENGE_STEPS = new Set<Action['type']>([
  'scavengeFlip',
  'scavengeCancel',
  'scavengeTake',
  'scavengeReroll',
  'debug',
]);

/** What can happen at a ranger station (plus the debug tools). */
const STATION_STEPS = new Set<Action['type']>([
  'buy',
  'sell',
  'give',
  'swap',
  'craft',
  'craftTake',
  'craftFlip',
  'wrapPresent',
  'teach',
  'restAndGo',
  'learnStep',
  // Crates opened just as the last hiker checked in.
  'pickCrate',
  'claimCrates',
  'debug',
]);

/** What can happen while reward crates wait (49, section 6): the picks, CONTINUE, a level-up's pick. */
const CRATE_STEPS = new Set<Action['type']>(['pickCrate', 'claimCrates', 'pickTrait', 'debug']);

/** What can happen while a Geocache is open (76, section 3.4): its picks, gifts and CONTINUE. */
const GEO_STEPS = new Set<Action['type']>([
  'pickCapsule',
  'giveCapsule',
  'closeGeoCache',
  'pickTrait',
  'debug',
]);

/** Online co-op's planning, windows and votes (87, section 4): `engine/online/` takes them. */
const ONLINE_ONLY = new Set<Action['type']>([
  'planMove',
  'cancelPlan',
  'done',
  'undone',
  'requestMove',
  'answerRequest',
  'cancelRequest',
  'partyContinue',
  'vote',
  'playFor',
  'handBack',
  'leaveHike',
  'resumeOnline',
]);

export class InvalidActionError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = 'InvalidActionError';
    this.reason = reason;
  }
}

/** Why the action isn't allowed right now, for the UI to show, or null when it is. */
export function validateAction(state: GameState, action: Action): string | null {
  // The illustrated map finding a place is only a look: nothing waits on it, and it waits on nothing.
  if (action.type === 'foundPlace') return validateFound(state, action) ?? null;
  // Stars are favorites, any time: they change no rules.
  if (action.type === 'star') return null;
  // Handing the device over is only a look (72, section 4).
  if (action.type === 'passDevice')
    return state.coop && !isOnline(state) ? null : 'Only in pass and play.';
  // Online co-op's own actions go through `applyAs` (87, section 4).
  if (ONLINE_ONLY.has(action.type)) return 'Only in online co-op.';
  if (action.type === 'openLanded') {
    return state.coop?.flow === 'open' && state.challengeQueue?.length
      ? null
      : 'Nothing is waiting to open.';
  }
  // PLAY ON ALONE (87, section 7), as the hike reopens.
  if (action.type === 'playOnAlone') return validatePlayOnAlone(state) ?? null;
  // The camp recap only marks what the party bar showed.
  if (action.type === 'campRecap') return null;
  // The storm's notice only marks that it was shown.
  if (action.type === 'stormNotice') return null;
  if (action.type === 'smogNotice') return null;
  // The level-up reel rolls for the party (at night, or checking in at a station).
  if (action.type === 'rollLevel') {
    const p = rollerOf(state, action);
    if (action.after !== undefined && action.after !== lastRoll(state, p))
      return 'It’s rolled already.';
    return rollReason(state, p) ?? null;
  }
  if (action.type === 'giveRollTrinket')
    return giveRollTrinketReason(state, action.hikerId) ?? null;
  // Nobody can act any more (the debug panel still works).
  if (action.type !== 'debug' && isHikeOver(state)) return 'The hike is over.';
  // Cashing out ends it whatever is open (95, section 3).
  if (action.type === 'cashOut') return validateCashOut(state) ?? null;
  // Black Diamond's summit waits for its choice (56, section 15.1).
  if (
    state.summitChoice &&
    action.type !== 'keepGoing' &&
    action.type !== 'endHike' &&
    action.type !== 'pickTrait' &&
    action.type !== 'debug'
  ) {
    return 'Keep going, or end the hike, first.';
  }
  // An open scavenge waits for a card before anything else happens.
  if (state.scavenge && !SCAVENGE_STEPS.has(action.type)) return 'Finish scavenging first.';
  // At a ranger station: shopping, the Workbench, and Rest & Go to leave.
  if (state.station && !STATION_STEPS.has(action.type)) {
    return 'The party is at the ranger station: Rest & Go to move on.';
  }
  // A level-up (or an Old Photo) waits for its pick, even with a challenge open.
  if (state.traitPick && action.type !== 'pickTrait' && action.type !== 'debug') {
    return state.traitPick.source === 'levelUp'
      ? 'Pick from the level-up first.'
      : 'Pick a trait for the Old Photo first.';
  }
  // Reward crates wait for every pick and CONTINUE.
  if (state.crates && !CRATE_STEPS.has(action.type)) return 'Pick a crate first.';
  // So does an open Geocache.
  if (state.geoCache && !GEO_STEPS.has(action.type)) return 'Finish the Geocache first.';
  // So does an open challenge.
  const challengeSteps: Action['type'][] = [
    'pickTrait',
    'pickCrate',
    'claimCrates',
    'resolveChallenge',
    'resolveMinigameChallenge',
    'resolveMinigameOpportunity',
    'closeOpportunity',
    'takeMonsterGift',
    'soak',
    'chooseChallenge',
    'acceptTrial',
    'pressButton',
    'debug',
  ];
  if (state.challenge && !challengeSteps.includes(action.type)) {
    return 'Finish the challenge first.';
  }
  // A basic craft waits for its pick.
  if (
    state.crafting &&
    action.type !== 'craftTake' &&
    action.type !== 'craftFlip' &&
    action.type !== 'debug'
  ) {
    return state.crafting.present
      ? 'Finish opening the Present first: keep one of the cards.'
      : 'Finish crafting first: keep one of the cards.';
  }
  // Pass and play (72, section 3.4): only the hikers who are up act.
  const turn = turnReason(state, action);
  if (turn) return turn;
  switch (action.type) {
    case 'learnStep':
      return validateLearn(state, action) ?? null;
    case 'toggleTrait':
      return validateToggle(state, action) ?? null;
    case 'move':
      return validateMove(state, action) ?? null;
    case 'moveAll':
      return validateMoveAll(state, action) ?? null;
    case 'sleep':
      return validateSleep(state, action) ?? null;
    case 'sleepAll':
      return validateSleepAll(state) ?? null;
    case 'keepWatch':
      return validateWatch(state, action) ?? null;
    case 'sitByFire':
      return validateSitByFire(state, action) ?? null;
    case 'useAbility':
      return validateUseAbility(state, action) ?? null;
    case 'scavenge':
      return validateScavenge(state, action) ?? null;
    case 'scavengeFlip':
      return validateFlip(state, action) ?? null;
    case 'scavengeCancel':
      return validateCancel(state) ?? null;
    case 'scavengeTake':
      return validateTake(state, action) ?? null;
    case 'scavengeReroll':
      return validateReroll(state, action) ?? null;
    case 'tend':
      return validateTend(state, action) ?? null;
    case 'give':
      return validateGive(state, action) ?? null;
    case 'swap':
      return validateSwap(state, action) ?? null;
    case 'returnToNature':
      return validateReturn(state, action) ?? null;
    case 'dropItem':
      return validateDrop(state, action) ?? null;
    case 'useItem':
      return validateUse(state, action) ?? null;
    case 'eat':
      return validateEat(state, action) ?? null;
    case 'setUpShelter':
      return validateSetUpShelter(state, action) ?? null;
    case 'packUpShelter':
      return validatePackUpShelter(state, action) ?? null;
    case 'craft':
      return validateCraft(state, action) ?? null;
    case 'craftTake':
      return validateCraftTake(state, action) ?? null;
    case 'craftFlip':
      return validateCraftFlip(state, action) ?? null;
    case 'teach':
      return validateTeach(state, action) ?? null;
    case 'wrapPresent':
      return validateWrap(state, action) ?? null;
    case 'openPresent':
      return validateOpen(state, action) ?? null;
    case 'buy':
      return validateBuy(state, action) ?? null;
    case 'sell':
      return validateSell(state, action) ?? null;
    case 'restAndGo':
      return validateRestAndGo(state) ?? null;
    case 'merchantBuy':
      return validateMerchantBuy(state, action) ?? null;
    case 'restockPopup':
      return validateRestockPopup(state, action) ?? null;
    case 'rerollPopupCard':
      return validateRerollPopupCard(state, action) ?? null;
    case 'trade':
      return validateTrade(state, action) ?? null;
    case 'pickUp':
      return validatePickUp(state, action) ?? null;
    case 'abandon':
      return validateAbandon(state, action) ?? null;
    case 'submitToInjury':
      return validateSubmitToInjury(state, action) ?? null;
    case 'putOn':
      return validatePutOn(state, action) ?? null;
    case 'takeOff':
      return validateTakeOff(state, action) ?? null;
    case 'putDown':
      return validatePutDown(state, action) ?? null;
    case 'resolveChallenge':
      return validateResolve(state, action) ?? null;
    case 'resolveMinigameChallenge':
      return validateResolveMinigame(state, action) ?? null;
    case 'resolveMinigameOpportunity':
      return validateResolveOpportunity(state, action) ?? null;
    case 'closeOpportunity':
      return validateCloseOpportunity(state) ?? null;
    case 'takeMonsterGift':
      return validateTakeMonsterGift(state, action) ?? null;
    case 'soak':
      return validateSoak(state, action) ?? null;
    case 'infoboardPin':
    case 'infoboardFind':
      return validateInfoboard(state, action) ?? null;
    case 'chooseChallenge':
      return validateChoose(state, action) ?? null;
    case 'acceptTrial':
      return validateAccept(state) ?? null;
    case 'pressButton':
      return validatePress(state, action) ?? null;
    case 'accomplishWonder':
      return validateAccomplish(state, action) ?? null;
    case 'tactical':
      return validateTactical(state, action) ?? null;
    case 'pickTrait':
      return pickReason(state, action) ?? null;
    case 'pickCrate':
      return validatePickCrate(state, action) ?? null;
    case 'claimCrates':
      return validateClaimCrates(state) ?? null;
    case 'openGeoCache':
      return validateOpenGeoCache(state, action) ?? null;
    case 'pickCapsule':
      return validatePickCapsule(state, action) ?? null;
    case 'giveCapsule':
      return validateGiveCapsule(state, action) ?? null;
    case 'closeGeoCache':
      return validateCloseGeoCache(state) ?? null;
    case 'keepGoing':
      return validateKeepGoing(state) ?? null;
    case 'endHike':
      return validateEndHike(state) ?? null;
    case 'endTurn':
      return validateEndTurn(state) ?? null;
    case 'endPhase':
    case 'debug':
      return null;
    default:
      return 'Only in online co-op.';
  }
}

/** The state after the action. Throws InvalidActionError when it isn't allowed. */
export function applyAction(state: GameState, action: Action): GameState {
  const reason = validateAction(state, action);
  if (reason) throw new InvalidActionError(reason);

  const draft = structuredClone(state);
  switch (action.type) {
    case 'move':
      applyMove(draft, action);
      break;
    case 'moveAll':
      applyMoveAll(draft, action);
      break;
    case 'sleepAll':
      applySleepAll(draft);
      break;
    case 'sleep':
      applySleep(draft, action);
      break;
    case 'sitByFire':
      applySitByFire(draft, action);
      break;
    case 'keepWatch':
      applyWatch(draft, action);
      break;
    case 'useAbility':
      applyUseAbility(draft, action);
      break;
    case 'scavenge':
      applyScavenge(draft, action);
      break;
    case 'scavengeFlip':
      applyFlip(draft, action);
      break;
    case 'scavengeCancel':
      applyCancel(draft);
      break;
    case 'scavengeTake':
      applyTake(draft, action);
      break;
    case 'scavengeReroll':
      applyReroll(draft, action);
      break;
    case 'tend':
      applyTend(draft, action);
      break;
    case 'give':
      applyGive(draft, action);
      break;
    case 'swap':
      applySwap(draft, action);
      break;
    case 'returnToNature':
      applyReturn(draft, action);
      break;
    case 'dropItem':
      applyDrop(draft, action);
      break;
    case 'useItem':
      applyUse(draft, action);
      break;
    case 'eat':
      applyEat(draft, action);
      break;
    case 'setUpShelter':
      applySetUpShelter(draft, action);
      break;
    case 'packUpShelter':
      applyPackUpShelter(draft, action);
      break;
    case 'craft':
      applyCraft(draft, action);
      break;
    case 'craftTake':
      applyCraftTake(draft, action);
      break;
    case 'craftFlip':
      applyCraftFlip(draft, action);
      break;
    case 'teach':
      applyTeach(draft, action);
      break;
    case 'wrapPresent':
      applyWrap(draft, action);
      break;
    case 'openPresent':
      applyOpen(draft, action);
      break;
    case 'foundPlace':
      applyFound(draft, action);
      break;
    case 'star': {
      const starred = (draft.starred ??= { recipes: [], resources: [] });
      const list = action.what === 'recipe' ? starred.recipes : starred.resources;
      const at = list.indexOf(action.id);
      if (action.on && at < 0) list.push(action.id);
      if (!action.on && at >= 0) list.splice(at, 1);
      break;
    }
    case 'campRecap': {
      const party = (draft.party ??= { xp: 0, level: 0, points: 0 });
      party.recap = { xp: party.xp, level: party.level, eventId: draft.nextEventId };
      break;
    }
    case 'stormNotice':
      draft.stormNoticed = true;
      break;
    case 'smogNotice':
      draft.smogNoticed = true;
      break;
    case 'keepGoing':
      applyKeepGoing(draft);
      break;
    case 'endHike':
      applyEndHike(draft);
      break;
    case 'cashOut':
      applyCashOut(draft);
      break;
    case 'rollLevel':
      applyRollLevel(draft, rollerOf(draft, action));
      break;
    case 'giveRollTrinket':
      applyGiveRollTrinket(draft, action.hikerId);
      break;
    case 'buy':
      applyBuy(draft, action);
      break;
    case 'sell':
      applySell(draft, action);
      break;
    case 'restAndGo':
      applyRestAndGo(draft);
      break;
    case 'restockPopup':
      applyRestockPopup(draft, action);
      break;
    case 'rerollPopupCard':
      applyRerollPopupCard(draft, action);
      break;
    case 'merchantBuy':
      applyMerchantBuy(draft, action);
      break;
    case 'trade':
      applyTrade(draft, action);
      break;
    case 'pickUp':
      applyPickUp(draft, action);
      break;
    case 'abandon':
      applyAbandon(draft, action);
      break;
    case 'submitToInjury':
      applySubmitToInjury(draft, action);
      break;
    case 'putOn':
      applyPutOn(draft, action);
      break;
    case 'takeOff':
      applyTakeOff(draft, action);
      break;
    case 'putDown':
      applyPutDown(draft, action);
      break;
    case 'resolveChallenge':
      applyResolve(draft, action);
      break;
    case 'resolveMinigameChallenge':
      applyResolveMinigame(draft, action);
      break;
    case 'resolveMinigameOpportunity':
      applyResolveOpportunity(draft, action);
      break;
    case 'closeOpportunity':
      applyCloseOpportunity(draft);
      break;
    case 'takeMonsterGift':
      applyTakeMonsterGift(draft, action);
      break;
    case 'soak':
      applySoak(draft, action);
      break;
    case 'infoboardPin':
    case 'infoboardFind':
      applyInfoboard(draft, action);
      break;
    case 'chooseChallenge':
      applyChoose(draft, action);
      break;
    case 'acceptTrial':
      applyAccept(draft);
      break;
    case 'pressButton':
      applyPress(draft, action);
      break;
    case 'accomplishWonder':
      applyAccomplish(draft, action);
      break;
    case 'tactical':
      applyTactical(draft, action);
      break;
    case 'pickTrait':
      applyPick(draft, action);
      break;
    case 'pickCrate':
      applyPickCrate(draft, action);
      break;
    case 'claimCrates':
      applyClaimCrates(draft);
      break;
    case 'openGeoCache':
      applyOpenGeoCache(draft, action);
      break;
    case 'pickCapsule':
      applyPickCapsule(draft, action);
      break;
    case 'giveCapsule':
      applyGiveCapsule(draft, action);
      break;
    case 'closeGeoCache':
      applyCloseGeoCache(draft);
      break;
    case 'learnStep':
      applyLearn(draft, action);
      break;
    case 'toggleTrait':
      applyToggle(draft, action);
      break;
    case 'endPhase':
      endPhase(draft);
      break;
    case 'endTurn':
      if (applyEndTurn(draft)) endPhase(draft);
      break;
    case 'passDevice':
      applyPassDevice(draft, action.player);
      break;
    case 'playOnAlone':
      applyPlayOnAlone(draft);
      break;
    case 'openLanded':
      openNext(draft);
      break;
    case 'debug':
      applyDebug(draft, action.op);
      break;
  }
  // Resources that didn't fit, each gain once (Surplus Seller pays caps for them).
  fireNoRoomSince(draft, state.nextEventId);
  // A plush's traits going off or back on with its Stuffing (56, section 24).
  noteTraitsOff(state, draft);
  // The score counts every cap gained, not the purse at the end (the debug panel's aside).
  // In pass and play, whose they were (72, section 8).
  if (action.type !== 'debug') {
    const by = draft.coop ? capsShares(draft, state, action) : undefined;
    scoreCaps(draft, draft.caps - state.caps, by);
  }
  // The results table's running totals by hiker (55, section 7.3).
  countAction(draft, state, action);
  // Something left on a tile for want of room goes in a bag that has it now (85, section 2.2).
  pickUpWaiting(draft);
  // A minigame challenge that just opened: Minigame Master may pass it without playing.
  passIfMastered(draft);
  // Scouts see the nodes around wherever they are now.
  scoutAround(draft);
  // Smog (56, section 14.3): reveals of covered tiles show until the phase ends.
  smogAfterAction(draft, state);
  // The XP row rule: a hiker who moved forward starts their new row now.
  noteXpRows(draft);
  // The Proper Way: tools in that hiker's pack carry an extra use (Phase 10.7).
  syncExtraUses(draft);
  // Nobody left on the trail and someone checked in: the station opens (or the summit),
  // once any reward crates are claimed.
  if (!draft.crates && !draft.geoCache && !anyoneBusy(draft) && readyToLeave(draft)) {
    finishSection(draft);
  }
  // The trail record: a section the party just went on to (80, section 1.1).
  noteSection(draft);
  // The last active hiker passed out or abandoned, or the summit: the hike is over.
  if (!isHikeOver(state) && isHikeOver(draft)) {
    pushEvent(draft, { kind: 'hikeOver', day: draft.day });
    closeSection(draft);
    // The hike graph's last row (54, section 9.1). Ending a phase just took its own.
    if (action.type !== 'endPhase') snapPhase(draft);
  }
  // Pass and play (72, section 3.1): a new phase's turns, or a finished turn passing on.
  coopAfter(draft, action.type === 'endTurn');
  return draft;
}
