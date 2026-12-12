/**
 * The Memory and luck games and the Opportunities on a phone
 * (60-phone-controls.md, section 8; words from 59-60-game-text.md): each
 * has its PHONE scheme with the strips and the gestures its table row
 * lists, and the pop-up's phone rows.
 */
import { describe, expect, it } from 'vitest';
import { POPUPS, type PhoneRow, type TouchInput } from '../../../minigames/popups';
import { LIGHT_SWITCH } from '../../../minigames/popups/puzzle';
import { phoneRowsFor } from '../../../minigames/popups/types';
import type { MinigameSettings } from '../../../minigames/types';
import { PHONE as BIRDSONG } from '../birdsong/phoneBirdsong';
import { PHONE as CAIRN_STACKER } from '../cairnStacker/phoneCairnStacker';
import { PHONE as SING_ALONG } from '../campfireSingAlong/phoneCampfireSingAlong';
import { PHONE as CITRO_TUB } from '../citroTub/phoneCitroTub';
import { PHONE as COCOA_COUNTER } from '../cocoaCounter/phoneCocoaCounter';
import { PHONE as GONE_FISHIN } from '../goneFishin/phoneGoneFishin';
import { PHONE as HIKER_DICE } from '../hikerDice/phoneHikerDice';
import { PHONE as MEMORY } from '../memory/phoneMemory';
import { PHONE as PLINKO } from '../pineconePlinko/phonePineconePlinko';
import { PHONE as FIREFLY_CATCH } from '../quick/phoneFireflyCatch';
import { PHONE as RACCOON_SHUFFLE } from '../quick/phoneRaccoonShuffle';
import { PHONE as SAFARI, PHONE_NIGHT as SAFARI_NIGHT } from '../quick/phoneSafari';
import { PHONE as RACCOON_CARDS } from '../raccoonCards/phoneRaccoonCards';
import { PHONE as REMEMBER_PATH } from '../rememberPath/phoneRememberPath';
import {
  PHONE as RESOURCE_MEMORY,
  PHONE_DARK as RESOURCE_MEMORY_DARK,
} from '../resourceMemory/phoneResourceMemory';
import { PHONE as ROCCO } from '../roccoShellGame/phoneRoccoShellGame';
import { PHONE as CROSSROADS, PHONE_HINT as CROSSROADS_HINT } from '../signsTrails/phoneCrossroads';
import { PHONE as SNAKE_SLOTS } from '../snakeSlots/phoneSnakeSlots';
import { PHONE_BOUNTIFUL } from '../station/phoneStation';
import { controlsFor, type PhoneControl, type PhoneScheme } from './scheme';

/** A strip's controls in a few words: `stick WALK`, `button MUG`. */
const said = (cs: readonly PhoneControl[]) =>
  cs.map((c) =>
    c.kind === 'toggle'
      ? `toggle ${c.halves.join('/')}`
      : c.kind === 'note'
        ? `note ${c.text}`
        : `${c.kind} ${c.label}`,
  );
const strips = (p: PhoneScheme, choice = '') => ({
  left: said(controlsFor(p.left, choice)),
  right: said(controlsFor(p.right, choice)),
  game: (p.onGame ?? []).filter((g) => !g.when || g.when === choice).map((g) => g.gesture),
});
const TAP = { left: [], right: [], game: ['tap'] };

/** A phone row as the game text writes it: `MUG: MUG`. */
const word = (i: TouchInput) =>
  i === 'or'
    ? 'or'
    : 'stick' in i
      ? `${i.stick === 'LEFT' ? 'Left' : 'Right'} stick`
      : 'button' in i
        ? i.button
        : 'swipe' in i
          ? `Swipe ${i.swipe}`
          : 'gesture' in i
            ? i.gesture
            : i.finger;
const rows = (id: string, choice = '', settings?: MinigameSettings) =>
  phoneRowsFor(POPUPS[id]!.phoneControls ?? [], choice, settings).map(
    (r: PhoneRow) => `${r.action}: ${r.inputs.map(word).join(' ')}`,
  );
const key = (p: PhoneScheme, id: string) =>
  [...(p.left ?? []), ...(p.right ?? [])].find((c) => 'id' in c && c.id === id);

describe('Memory and luck, and the Opportunities, on a phone (section 8)', () => {
  it('every game’s scheme is its own id', () => {
    const ids = [
      [MEMORY, 'memory'],
      [BIRDSONG, 'birdsong'],
      [CROSSROADS, 'crossroads'],
      [REMEMBER_PATH, 'rememberPath'],
      [SAFARI, 'safari'],
      [SAFARI_NIGHT, 'safari'],
      [HIKER_DICE, 'hikerDice'],
      [RACCOON_SHUFFLE, 'raccoonShuffle'],
      [PHONE_BOUNTIFUL, 'abandonedStation'],
      [CAIRN_STACKER, 'cairnStacker'],
      [SING_ALONG, 'campfireSingAlong'],
      [CITRO_TUB, 'citroTub'],
      [COCOA_COUNTER, 'cocoaCounter'],
      [FIREFLY_CATCH, 'fireflyCatch'],
      [GONE_FISHIN, 'goneFishin'],
      [PLINKO, 'pineconePlinko'],
      [RACCOON_CARDS, 'raccoonCards'],
      [RESOURCE_MEMORY, 'resourceMemory'],
      [RESOURCE_MEMORY_DARK, 'resourceMemory'],
      [ROCCO, 'roccoShellGame'],
      [SNAKE_SLOTS, 'snakeSlots'],
    ] as const;
    for (const [scheme, id] of ids) expect(scheme.game).toBe(id);
  });

  it('Memory and luck: the strips and the game, as the table says', () => {
    for (const p of [MEMORY, BIRDSONG, CROSSROADS, REMEMBER_PATH, HIKER_DICE, RACCOON_SHUFFLE])
      expect(strips(p)).toEqual(TAP);
    // Safari: a tap answers; at night the light, left and right (FINGER or STICK).
    expect(strips(SAFARI)).toEqual(TAP);
    expect(strips(SAFARI_NIGHT, 'finger')).toEqual({ left: [], right: [], game: ['drag', 'tap'] });
    expect(strips(SAFARI_NIGHT, 'stick')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap'],
    });
  });

  it('Opportunities: the strips and the game, as the table says', () => {
    // STICKS (64, section 5: today's).
    expect(strips(PHONE_BOUNTIFUL, 'sticks')).toEqual({
      left: ['stick WALK'],
      right: ['button SEARCH', 'stick LOOK'],
      game: ['tap'],
    });
    expect(strips(CAIRN_STACKER).right).toEqual(['button DROP']);
    expect(strips(CAIRN_STACKER).game).toContain('tap');
    for (const p of [SING_ALONG, CITRO_TUB, PLINKO, RACCOON_CARDS, ROCCO, SNAKE_SLOTS])
      expect(strips(p)).toEqual(TAP);
    // MOVE: TAP · STICK (64-touch-reworks.md, section 6): STICK is today's; TAP has nothing in the strips.
    expect(strips(COCOA_COUNTER, 'stick')).toEqual({
      left: ['stick WALK'],
      right: ['button MUG'],
      game: [],
    });
    expect(strips(COCOA_COUNTER, 'tap')).toEqual({
      left: [],
      right: [],
      game: ['tap', 'swipe', 'hold'],
    });
    expect(strips(FIREFLY_CATCH)).toEqual({
      left: ['stick MOVE THE RING'],
      right: ['button CATCH'],
      game: [],
    });
    expect(key(FIREFLY_CATCH, 'catch')).toMatchObject({ size: 'catch' });
    // Gone Fishin’: one finger, as now: the hook follows it, holding drops and reels.
    expect(strips(GONE_FISHIN)).toEqual({ left: [], right: [], game: ['drag', 'hold'] });
    // Resource Memory: a tap; in the dark the FINGER or STICK light.
    expect(strips(RESOURCE_MEMORY)).toEqual(TAP);
    expect(strips(RESOURCE_MEMORY_DARK, 'stick')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap'],
    });
    expect(strips(RESOURCE_MEMORY_DARK, 'finger').game).toEqual(['drag', 'tap']);
  });

  it('buttons and sticks on games built on keys hold the game’s keys', () => {
    expect(key(PHONE_BOUNTIFUL, 'search')).toMatchObject({ key: 'e' });
    expect(key(CAIRN_STACKER, 'drop')).toMatchObject({ key: ' ' });
    expect(key(COCOA_COUNTER, 'mug')).toMatchObject({ key: 'e' });
    expect(key(COCOA_COUNTER, 'walk')).toMatchObject({ keys: true });
    expect(key(FIREFLY_CATCH, 'catch')).toMatchObject({ key: ' ' });
    expect(key(FIREFLY_CATCH, 'move')).toMatchObject({ keys: true });
  });

  it('the phone hints from the game text, and where a hint named keys, the phone’s way', () => {
    expect(COCOA_COUNTER.hint).toBe('STICK WALKS · MUG POURS AND SLIDES');
    expect(FIREFLY_CATCH.hint).toBe('STICK MOVES THE RING · CATCH WHEN A FIREFLY’S IN IT');
    // Claude's words (section 5: say the phone's way the same way).
    for (const h of [SING_ALONG.hint, PLINKO.hint, CROSSROADS_HINT])
      expect(h).not.toMatch(/ARROW|WASD|PRESS|CLICK|SPACE|SLIDE/);
  });
});

describe('the pop-up’s phone rows (59-60-game-text.md)', () => {
  it('Memory and luck', () => {
    expect(rows('memory')).toEqual(['FLIP: Tap a card']);
    expect(rows('birdsong')).toEqual(['PICK: Tap a color']);
    expect(rows('crossroads')).toEqual(['WALK: Tap a way']);
    expect(rows('rememberPath')).toEqual(['STEP: Tap a tile']);
    // Safari: LIGHT only at night.
    expect(rows('safari', 'finger', { tier: 1, version: 'day' })).toEqual(['ANSWER: Tap a sign']);
    expect(rows('safari', 'finger', { tier: 1, version: 'night' })).toEqual([
      'LIGHT: Drag',
      'ANSWER: Tap a sign',
    ]);
    expect(rows('safari', 'stick', { tier: 1, version: 'night' })).toEqual([
      'LIGHT: Right stick',
      'ANSWER: Tap a sign',
    ]);
    expect(rows('hikerDice')).toEqual(['ROLL: Tap ROLL', 'STOP: Tap STOP']);
    expect(rows('raccoonShuffle')).toEqual(['PICK: Tap a bin']);
  });

  it('Opportunities', () => {
    expect(rows('abandonedStation', 'sticks')).toEqual([
      'MOVE: Left stick Right stick',
      'WALK: Left stick',
      'LOOK: Right stick',
      'SEARCH: SEARCH or tap it',
    ]);
    expect(rows('cairnStacker')).toEqual(['DROP: DROP or tap', 'TAKE IT: Tap TAKE IT']);
    expect(rows('campfireSingAlong')).toEqual(['SING: Tap the lane as the note reaches the fire']);
    expect(rows('citroTub')).toEqual(['PICK A BOTTLE: Tap it', 'ANOTHER PICK, DONE: Tap them']);
    expect(rows('cocoaCounter', 'stick')).toEqual([
      'MOVE: Left stick',
      'WALK: Left stick',
      'MUG: MUG',
    ]);
    expect(rows('cocoaCounter', 'tap')).toEqual([
      'MOVE: Tap a brewer or a counter',
      'GO: Tap a brewer or a counter',
      'TAKE A MUG: Swipe down at a brewer',
      'SLIDE A MUG: Swipe left at a counter',
      'BREW FASTER: Hold at an empty brewer',
    ]);
    expect(rows('fireflyCatch')).toEqual(['MOVE THE RING: Left stick', 'CATCH: CATCH']);
    expect(rows('goneFishin')).toEqual([
      'SLIDE THE HOOK: Drag',
      'DROP, REEL: Hold',
      'EASE OFF: Let go',
    ]);
    expect(rows('pineconePlinko')).toEqual(['DROP: Tap where']);
    expect(rows('raccoonCards')).toEqual(['HIGHER, LOWER, TAKE THE POT: Tap them']);
    // Resource Memory: the flashlight rows only in the dark (from Tier IV, or Dark on).
    expect(rows('resourceMemory', 'finger', { tier: 1 })).toEqual(['FLIP: Tap']);
    expect(rows('resourceMemory', 'finger', { tier: 4 })).toEqual([
      'FLIP: Tap',
      'FLASHLIGHT: Drag',
    ]);
    expect(rows('resourceMemory', 'stick', { tier: 1, dark: 'on' })).toEqual([
      'FLIP: Tap',
      'FLASHLIGHT: Right stick',
    ]);
    expect(rows('roccoShellGame')).toEqual(['PICK: Tap a bin']);
    expect(rows('snakeSlots')).toEqual(['SPIN, CASH OUT: Tap them']);
  });

  it('the flashlights’ switch: Safari’s LIGHT, Resource Memory’s on its FLASHLIGHT row', () => {
    expect(POPUPS.safari!.phoneSwitch).toBe(LIGHT_SWITCH);
    expect(POPUPS.resourceMemory!.phoneSwitch).toEqual({ ...LIGHT_SWITCH, action: 'FLASHLIGHT' });
  });

  it('the computer’s rows have no finger: the rows are by device, never both', () => {
    for (const id of [
      'memory',
      'birdsong',
      'crossroads',
      'rememberPath',
      'safari',
      'hikerDice',
      'raccoonShuffle',
      'abandonedStation',
      'cairnStacker',
      'campfireSingAlong',
      'citroTub',
      'cocoaCounter',
      'fireflyCatch',
      'goneFishin',
      'pineconePlinko',
      'raccoonCards',
      'resourceMemory',
      'roccoShellGame',
      'snakeSlots',
    ]) {
      const inputs = POPUPS[id]!.controls.flatMap((c) => c.inputs);
      expect(inputs.some((i) => i !== 'or' && 'finger' in i)).toBe(false);
    }
  });
});
