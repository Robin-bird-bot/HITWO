/**
 * The phone controls kit (60-phone-controls.md, sections 5–7). In Phone
 * mode a minigame plays on the phone layer (`PhoneGameLayer`, which
 * MinigameFlow puts up), with a strip each side for the controls.
 *
 * How a game adds its scheme (Dodge is the worked example):
 *
 * 1. Next to the component, export what it needs on a phone:
 *
 *      export const PHONE: PhoneScheme = {
 *        game: 'floorIsLava',
 *        left: [{ kind: 'stick', id: 'run', label: 'RUN', keys: true }],
 *        right: [{ kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ' }],
 *        onGame: [{ gesture: 'tap', does: 'throw a rock there' }],
 *        hint: 'STICK RUNS · JUMP · TAP TO THROW A ROCK',
 *      };
 *
 *    A stick with `keys` (true for the arrows, or the game's own key set)
 *    and a button with `key` reach a game built on keys as real key
 *    events: nothing else to change. `when: 'stick'` shows a control only
 *    with that pick of the pop-up's switch.
 *
 * 2. In the component: `const phone = usePhoneInput(PHONE, { active })`
 *    (`active`: the hiker playing now, for the knob's color). Read it in
 *    the frame loop: `phone.stick('run')` ({ x, y, push, full, used }),
 *    `phone.held('jump')`, `phone.takeToggle('mode')`; light a button with
 *    `phone.show('search', { lit: true, label: 'HIDE' })`. `phone.on` is
 *    false on a computer, so the call can stay in.
 *
 * 3. Taps, swipes, holds and drags on the game itself:
 *    `{...useGameGestures(sceneRef, { onTap, onSwipe, onDrag }, { on: phone.on && !demo })}`
 *    on the play area (points in scene units). With `screen: true` in the
 *    scheme (or for some picks) and in the hook's options, a finger on a
 *    strip, off its controls, reaches them too, at its scene position (x
 *    below 0 or above 320); a tap that picks a spot checks `inScene`
 *    (64-touch-reworks.md, section 4).
 *
 * 4. In the pop-up's demo, let the bot show the controls it would use:
 *    `phone.mirror('run', vector)` or `phone.mirror('jump', true)`.
 *
 * 5. The hint: a game whose hint names a key puts its phone words in
 *    `PHONE.hint`; GameShell games move their hint to the left strip by
 *    themselves (`usePhoneHint`).
 *
 * 6. The pop-up: add `phoneControls` (and `phoneSwitch` for a game with
 *    a choice of controls, read with `usePhoneChoice(gameId)` or
 *    `phone.choice`) to the game's `GamePopup`, with the words from
 *    59-60-game-text.md.
 *
 * Every number is in `BALANCE.phone`. The math is plain functions
 * (`phoneLayout`, `stickVector`, `stickToKeys`, `classifyGesture`…), tested
 * in phone.test.ts.
 */
export { usePhoneChoice, phoneChoiceSetting, picksOf } from './choice';
export {
  classifyGesture,
  grab,
  holding,
  holdNow,
  isDoubleTap,
  letGo,
  NO_FINGERS,
  swipeNow,
  wayOf,
  type Fingers,
  type Gesture,
  type Sample,
  type Way,
  type Way4,
} from './gestures';
export { phoneLayout, NO_SAFE_AREA, type PhoneLayout, type SafeArea } from './layout';
export { PhoneButton } from './PhoneButton';
export { PhoneControls, PhoneGameLayer } from './PhoneGameLayer';
export { PhoneToggle } from './PhoneToggle';
export {
  buttonSize,
  controlsFor,
  screenFor,
  type ButtonControl,
  type NoteControl,
  type OnGame,
  type PhoneControl,
  type PhoneScheme,
  type StickControl,
  type ToggleControl,
} from './scheme';
export { inScene, onControl, stripTouch } from './screenTouch';
export { Stick } from './Stick';
export {
  ARROW_KEYS,
  heldKeys,
  keyChanges,
  knobAt,
  STICK_STILL,
  stickToKeys,
  stickVector,
  type HeldWays,
  type StickMode,
  type StickVector,
  type WayKeys,
} from './stickMath';
export {
  createPhoneStore,
  PhoneStoreContext,
  type PhoneLook,
  type PhoneStore,
  type ScreenTouch,
  type StickState,
  useStoreVersion,
} from './store';
export { useGameGestures, type GameGestures, type ScenePoint } from './useGameGestures';
export { usePhoneHint, usePhoneInput, type PhoneInput } from './usePhoneInput';
export { sendKey, useVirtualKeys } from './useVirtualKeys';
