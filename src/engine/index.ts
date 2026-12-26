/**
 * The rules engine: pure TypeScript with no React, no DOM and no Math.random
 * (ESLint enforces this).
 *
 * - The whole game is one serializable GameState, and every change goes
 *   through applyAction(state, action).
 * - All randomness comes from the seeded RNG stored in the state.
 * - Every tunable number comes from src/config/balance.ts.
 * - Traits, conditions and items plug in through hooks (see effects.ts).
 *
 * See CLAUDE.md, "Architecture rules".
 */
export * from './types';
export { applyAction, validateAction, InvalidActionError } from './applyAction';
export { createGame, type HikerSetup, type NewGameOptions } from './newGame';
export { hikersWhoHaventActed } from './dayLoop';
export { moveCost, moveAllCost, type HikerCost } from './costs';
export {
  abilitiesFor,
  offTraitHas,
  traitSourcesFor,
  abilityOptions,
  workingTrait,
  type AvailableAbility,
  type TraitDef,
  type WorkingTrait,
} from './effects';
export {
  canAddSlot,
  familyCanHave,
  familyVersion,
  fitsSlot,
  slotReason,
  typesFor,
} from './traits/slots';
export {
  copyChoices,
  emptySlotsFor,
  offerShape,
  optionSource,
  readCopy,
  replaceableSlots,
} from './traits/levelUp';
export { levelForXp, levelReached, onXpRow, partyOf, xpForLevel } from './xp';
export {
  bonusXpFor,
  hasBagRoom,
  leastLifts,
  leastPoints,
  lastRoll,
  peekLevelRoll,
  rollOutcomes,
  rollReason,
  waitingRoll,
  type LevelRollEvent,
  type RollOutcome,
} from './levelRoll';
export {
  nextRoller,
  owedRoll,
  playersOn,
  pointsFor,
  pointsOf,
  rollersFor,
  rollsOf,
  shareOf,
  trinketOf,
  WHOLE,
  type Share,
} from './points';
export { moraleForecast, type MoraleForecast as MoraleTypeForecast } from './morale';
export {
  canSpendNow,
  hasLearned,
  heldTraits,
  holdsToggle,
  learnReason,
  levelCost,
  rootStep,
  SPEND_WHEN,
  stepCost,
  toggleOn,
  treesOf,
  unlockLevel,
} from './trails';
export { dailyPickName } from './traits/daily';
export {
  actionLosses,
  forecastAction,
  forecastStartOfDay,
  lossesIn,
  workingNow,
  type ActionForecast,
  type MoraleForecast,
  type MoraleForecasts,
  type MoraleLoss,
  type MoralePart,
} from './traits/forecast';
export {
  isExhausted,
  isFamished,
  isFatigued,
  isHungry,
  thresholdStates,
  traitsOff,
  traitsOffReason,
  type ThresholdState,
} from './thresholds';
export { adjacentTileIds, hikersOnTile, isAlone, lineBetween } from './map';
export { farMoveTargets, offTrailTargets, rideTargets } from './offTrail';
export { isSheltered } from './actions/sleep';
export { sleepEnergyFor } from './items/shelters';
export { SAVE_VERSION, serialize, deserialize, type LoadResult, type LoadFailure } from './save';
export {
  STORM_CAUSE,
  checkpointRow,
  inStorm,
  stormCovers,
  stormInSection,
  stormFast,
  stormRowsADay,
  stormTomorrow,
} from './storm';
export { endlessOpen, loopRows, onLoop, summitReached } from './endless';
export { generateSection, type SectionOptions } from './trail/generate';
export { checkSection } from './trail/check';
export { seedRng, nextFloat, shuffle } from './rng';
export {
  bagSlots,
  packingPicks,
  resourceCount,
  resourceLimit,
  type BagSlots,
  type ItemSlots,
} from './inventory';
export type { ItemDef, ItemType, ItemUse, FamilyDef, AbilityDef } from './effects';
export {
  clothesOf,
  nodeChoices,
  resourceChoices,
  choiceOfUse,
  targetOfUse,
  WEATHER_CHOICES,
  type UseChoice,
} from './actions/useItem';
export { biteAppetite } from './actions/eat';
export { flipsOf } from './actions/craft';
export { fireLitOn, sittersOn } from './actions/fire';
export { firesFree, hasFireCompany } from './effects';
export { tradesAnywhere } from './effects';
export {
  QUALITIES,
  hasQuality,
  qualityScale,
  valueAt,
  type Quality,
  type QualityValues,
} from './items/quality';
export {
  counterRange,
  itemRangeText,
  itemText,
  itemTextParts,
  nodeOfItem,
  rangeWords,
  valueRange,
  type NumberChange,
  type NumberChanges,
  type ItemTextPart,
} from './items/text';
export {
  effectiveNumbers,
  numberChanges,
  whyLine,
  type EffectiveNumber,
  type EffectiveNumbers,
  type NumberWhy,
} from './items/effective';
export { recipeSize, type Recipe, type RecipePart } from './items/recipe';
export {
  durabilityLeft,
  maxDurabilityOf,
  usesLeftOf,
  fullCounters,
  fullDurability,
  fullMana,
  hasMana,
  makeItem,
  qualityOdds,
  qualityOf,
  rollQuality,
  withDefaults,
} from './items/make';
export { isHikeOver } from './health';
export { closeSection, mapOf, noteMove, recordSection, sectionOfRecord } from './trailRecord';
export {
  atLastSection,
  checkInPreview,
  isCheckpoint,
  type CheckInPreview,
} from './station/checkIn';
export {
  blueprintPrice,
  buyPrice,
  itemPrice,
  itemSaleCaps,
  leftShare,
  marketMult,
  offerKind,
  resourceSellPrice,
  restockCostAt,
  saleCaps,
  sellPrice,
} from './station/prices';
export { biomeTier, knownInDemand, stationItemCount, stationTheme } from './station/stock';
export { findOffer } from './actions/station';
export { tradeable } from './station/trail';
export type { StationFocus, StationTheme, StationThemeId } from './station/types';
export { canDeal, dealCard, dealCards, isResourceCard, type DealInput } from './scavenge/deal';
export { clampLuck, moraleLuck, rarityOdds } from './scavenge/rarity';
export { scavengeCost, scavengeSetup } from './scavenge/setup';
export { bonusTaken, cardGains, pickOptions, rerollAbility, rerollsLeft } from './actions/scavenge';
export { emptyChance } from './abundance';
export { tendAmount, tendCost, tendableNodes } from './actions/tend';
export { blockedByStatus, withoutStatus } from './status';
export { amount, rangeAt, rollCard, scaledRange, type CardRolls } from './challenges/rolls';
export { notPlayableYet, pickForTile, type Picked } from './challenges/pick';
export { hasCondition, negativeConditions, spendableEnergy, stackEnergy } from './conditions';
export type * from './challenges/types';
export {
  challengeHikers,
  challengeSections,
  giftCount,
  giftFits,
  harnessFor,
  judgedIds,
  openCardDef,
  optionShortfall,
  paidCause,
  requirementNeed,
  resourceFits,
} from './challenges/resolve';
export { foodCarried } from './challenges/applyEffects';
export type { MinigameOutcome, PrepSpend } from './challenges/minigame';
export { riskReading, riskSpendFits, type RiskReading } from './challenges/risk';
export { deadlineOf, phaseIndex, timeLeft } from './challenges/trials';
export { pressKey, pressesLeft, revealableFrom, unrevealedTiles } from './challenges/buttons';
export { immovable } from './challenges/applyEffects';
export { revealCardOn } from './challenges/reveal';
export { statMax } from './stats';
export type * from './wonders/types';
export {
  GOALS_SHOWN,
  isAccomplished,
  isRevealed,
  levelOf,
  pickProblem,
  scaledNumber,
  wonderProgress,
  wonderTile,
  type GoalProgress,
  type WonderProgress,
} from './wonders/wonders';
export { weatherDaysLeft } from './weather';
export { canHandOver, overBag, stackGiveCount } from './actions/give';
export { canTrade, isEmptySide, swapReason } from './actions/swap';
export { tilesAhead } from './traits/reveal';
export { bringReach, craftsAnyTier } from './effects';
export { tileDistance } from './map';
export {
  autoPay,
  basicKey,
  basicRecipe,
  blueprintKey,
  craftPool,
  craftRecipe,
  craftSetup,
  atWorkbench,
  baseCraftTier,
  canUseBlueprint,
  craftTier,
  fitsPart,
  knowsBlueprint,
  ownCraftTier,
  paymentReason,
  spaceParts,
  starredRecipe,
  CRAFT_TYPES,
  type CraftSetup,
} from './items/craft';
export { craftCost, craftOpenReason, teachCost } from './actions/craft';
export { craftedAt, learnedCraftTier, TIER_TYPES } from './items/learnTier';
export { farMoveAll, giveTag, moraleLuckOf, keepsItemsReason, presentRecipesFor } from './effects';
// Dec 5 (Truffle Food, Speed Racer).
export {
  dodgeSpeeds,
  recipeSubs,
  stepRecipesFor,
  type RecipeSubs,
  type StepRecipe,
} from './effects';
export { stepRecipeKey, swapRecipe, swapRecipeKey } from './items/craft';
export type { PresentRecipe } from './effects';
export type { PresentPicks } from './items/presents';
export {
  flipQuality,
  greenCost,
  greenSources,
  isPresent,
  noPicksReason,
  oneNodeChoices,
  presentParts,
  presentRecipe,
  presentSlots,
  sameResourceChoices,
} from './items/presents';
export { openCost } from './actions/presents';
export type { CraftModifier } from './effects';
export { mapTargets } from './items/scout';
export { deploymentsOf, shelterDeployments, shelterOn } from './items/shelters';
export { foodAppetiteEstimate } from './items/foodValue';
export { sleepAllHikers } from './actions/sleep';
export * from './online';
