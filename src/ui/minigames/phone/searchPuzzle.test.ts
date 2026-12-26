/**
 * The Search and Puzzle games on a phone (60-phone-controls.md, section 8;
 * words from 59-60-game-text.md): each has its PHONE scheme with the strips
 * and the gestures its table row lists, and the pop-up's phone rows.
 */
import { describe, expect, it } from 'vitest';
import { POPUPS, type PhoneRow, type TouchInput } from '../../../minigames/popups';
import { LIGHT_SWITCH } from '../../../minigames/popups/puzzle';
import { phoneRowsFor } from '../../../minigames/popups/types';
import type { MinigameSettings } from '../../../minigames/types';
import { PHONE as CRACKED_POTS } from '../crackedPots/phoneCrackedPots';
import {
  PHONE as FIND_OBJECT,
  PHONE_DARK as FIND_OBJECT_DARK,
} from '../findObject/phoneFindObject';
import { PHONE as FIND_PATH } from '../findPath/phoneFindPath';
import { PHONE as LEAF_SEARCH } from '../leafSearch/phoneLeafSearch';
import { PHONE as LOGJAM } from '../logjam/phoneLogjam';
import { PHONE as MINEFIELD } from '../minefield/phoneMinefield';
import { PHONE as PACK_IT_UP } from '../packItUp/phonePackItUp';
import { PHONE as PICTURE_PUZZLE } from '../picturePuzzle/phonePicturePuzzle';
import { PHONE as SNAGGED_PACK } from '../quick/phoneSnaggedPack';
import { PHONE as FAKE_SIGNS } from '../signsTrails/phoneFakeSigns';
import { PHONE as SPOOKY_GHOST } from '../spookyGhost/phoneSpookyGhost';
import { PHONE_CREEPY } from '../station/phoneStation';
import { PHONE as SUN_SPARK } from '../sunSpark/phoneSunSpark';
import { PHONE as TUMBLE_BOX } from '../tumbleBox/phoneTumbleBox';
import { PHONE as CLEAR_TRAIL } from '../clearTrail/phoneClearTrail';
import { PHONE as WATER_FILTER } from '../waterFilter/phoneWaterFilter';
import { PHONE as THIN_ICE } from '../thinIce/phoneThinIce';
import { PHONE as TRAIL_MAP } from '../trailMap/phoneTrailMap';
import { PHONE as TRAILDLE } from '../traildle/phoneTraildle';
import { controlsFor, type PhoneControl, type PhoneScheme } from './scheme';

/** A strip's controls in a few words: `stick LIGHT`, `button SEARCH`, `toggle MOW/BAG IT`. */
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

/** A phone row as the game text writes it: `LIGHT: Right stick`. */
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

describe('Search and Puzzle on a phone (section 8)', () => {
  it('every game’s scheme is its own id', () => {
    const ids = [
      [LEAF_SEARCH, 'leafSearch'],
      [SPOOKY_GHOST, 'spookyGhost'],
      [PHONE_CREEPY, 'creepyStation'],
      [FIND_OBJECT, 'findObject'],
      [FIND_OBJECT_DARK, 'findObject'],
      [TRAILDLE, 'traildle'],
      [FIND_PATH, 'findPath'],
      [TRAIL_MAP, 'trailMap'],
      [PICTURE_PUZZLE, 'picturePuzzle'],
      [CRACKED_POTS, 'crackedPots'],
      [MINEFIELD, 'minefield'],
      [THIN_ICE, 'thinIce'],
      [PACK_IT_UP, 'packItUp'],
      [FAKE_SIGNS, 'fakeSigns'],
      [SNAGGED_PACK, 'snaggedPack'],
      [LOGJAM, 'logjam'],
      [SUN_SPARK, 'sunSpark'],
      [TUMBLE_BOX, 'tumbleBox'],
      [WATER_FILTER, 'waterFilter'],
      [CLEAR_TRAIL, 'clearTrail'],
    ] as const;
    for (const [scheme, id] of ids) expect(scheme.game).toBe(id);
  });

  it('Search: the strips and the game, as the table says', () => {
    expect(strips(LEAF_SEARCH)).toEqual({ left: [], right: [], game: ['drag'] });
    // Spooky Ghost!: FINGER on the game, or the right strip's LIGHT stick; a tap finds.
    expect(strips(SPOOKY_GHOST, 'finger')).toEqual({
      left: [],
      right: [],
      game: ['drag', 'tap'],
    });
    expect(strips(SPOOKY_GHOST, 'stick')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap'],
    });
    // The station with STICKS (64, section 5: today's): WALK (ALL THE WAY: RUN) left,
    // SEARCH above LOOK right, a tap too. TAP: the LIGHT stick, taps and double taps.
    expect(strips(PHONE_CREEPY, 'sticks')).toEqual({
      left: ['stick WALK'],
      right: ['button SEARCH', 'stick LOOK'],
      game: ['tap'],
    });
    expect(strips(PHONE_CREEPY, 'tap')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap', 'double tap'],
    });
    expect(PHONE_CREEPY.left![0]).toMatchObject({ sub: 'ALL THE WAY: RUN' });
    // Find the Object: a tap; the dark modes add the light.
    expect(strips(FIND_OBJECT)).toEqual({ left: [], right: [], game: ['tap'] });
    expect(strips(FIND_OBJECT_DARK, 'stick')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap'],
    });
    expect(strips(FIND_OBJECT_DARK, 'finger').game).toEqual(['drag', 'tap']);
  });

  it('Puzzle: the strips and the game, as the table says', () => {
    expect(strips(TRAILDLE)).toEqual({ left: [], right: [], game: ['tap'] });
    expect(strips(FIND_PATH)).toEqual({ left: [], right: [], game: ['tap'] });
    expect(strips(TRAIL_MAP).right).toEqual(['toggle TURN/TURN BACK']);
    expect(strips(PICTURE_PUZZLE)).toEqual({ left: [], right: [], game: ['drag'] });
    expect(strips(CRACKED_POTS)).toEqual({ left: [], right: [], game: ['drag'] });
    expect(strips(MINEFIELD).right).toEqual(['toggle MOW/BAG IT']);
    expect(strips(THIN_ICE).right).toEqual(['toggle STEP/FLAG']);
    // The toggles' games: a tap, and a long-press does the second half.
    for (const p of [TRAIL_MAP, MINEFIELD, THIN_ICE])
      expect(strips(p)).toMatchObject({ left: [], game: ['tap', 'hold'] });
    // 64, section 12: a second finger's swipe (anywhere, the strips too) turns the piece held.
    expect(strips(PACK_IT_UP)).toEqual({
      left: [],
      right: ['button TURN'],
      game: ['drag', 'tap', 'swipe'],
    });
    expect(PACK_IT_UP.screen).toBe(true);
    expect(strips(FAKE_SIGNS)).toEqual({
      left: ['button REAL'],
      right: ['button FAKE'],
      game: ['tap'],
    });
    expect(strips(SNAGGED_PACK)).toEqual({ left: [], right: [], game: ['drag', 'tap'] });
    expect(strips(LOGJAM)).toEqual({ left: [], right: [], game: ['drag'] });
  });

  it('buttons on games built on keys hold the game’s key: SEARCH is E, TURN is R, REAL and FAKE are R and F', () => {
    const key = (p: PhoneScheme, id: string) =>
      [...(p.left ?? []), ...(p.right ?? [])].find((c) => 'id' in c && c.id === id);
    expect(key(PHONE_CREEPY, 'search')).toMatchObject({ key: 'e' });
    expect(key(PACK_IT_UP, 'turn')).toMatchObject({ key: 'r' });
    expect(key(FAKE_SIGNS, 'real')).toMatchObject({ key: 'r' });
    expect(key(FAKE_SIGNS, 'fake')).toMatchObject({ key: 'f' });
  });

  it('the phone hints from the game text', () => {
    expect(MINEFIELD.hint).toBe('TAP TO MOW · SET BAG IT TO BAG A PILE');
    expect(TRAIL_MAP.hint).toBe('TAP A TILE TO TURN IT · SET TURN BACK TO TURN IT THE OTHER WAY');
  });
});

describe('the pop-up’s phone rows (59-60-game-text.md)', () => {
  it('Search', () => {
    expect(rows('leafSearch')).toEqual(['CLEAR: Drag']);
    expect(rows('spookyGhost', 'finger')).toEqual([
      'LIGHT: Drag',
      'FIND: Tap a mitten in the light',
    ]);
    expect(rows('spookyGhost', 'stick')).toEqual([
      'LIGHT: Right stick',
      'FIND: Tap a mitten in the light',
    ]);
    expect(rows('creepyStation', 'sticks')).toEqual([
      'MOVE: Left stick Right stick',
      'WALK: Left stick',
      'RUN: Left stick all the way',
      'LOOK: Right stick',
      'SEARCH, HIDE: SEARCH or tap it',
    ]);
    // Find the Object: LIGHT only in the dark modes.
    expect(rows('findObject', 'finger', { tier: 1, mode: 'still' })).toEqual(['FIND: Tap']);
    expect(rows('findObject', 'finger', { tier: 1, mode: 'dark' })).toEqual([
      'FIND: Tap',
      'LIGHT: Drag',
    ]);
    expect(rows('findObject', 'stick', { tier: 1, mode: 'darkWindy' })).toEqual([
      'FIND: Tap',
      'LIGHT: Right stick',
    ]);
  });

  it('Puzzle', () => {
    expect(rows('traildle')).toEqual(['SET: Tap ▲ ▼', 'GUESS: Tap GO']);
    expect(rows('findPath')).toEqual(['STEP: Tap a tile']);
    expect(rows('trailMap')).toEqual(['TURN: Tap a tile', 'TURN BACK: Set TURN BACK, then tap']);
    expect(rows('picturePuzzle', '', { tier: 3 })).toEqual(['MOVE: Drag a piece']);
    // Tiers IV and V: pieces start turned (94, section 3.4).
    expect(rows('picturePuzzle', '', { tier: 4 })).toEqual([
      'MOVE: Drag a piece',
      'TURN: the TURN button',
    ]);
    expect(rows('crackedPots')).toEqual(['MOVE: Drag a shard']);
    expect(rows('minefield')).toEqual(['MOW: Tap', 'BAG IT: Set BAG IT, then tap']);
    expect(rows('thinIce')).toEqual([
      'STEP: Tap next to you',
      'PICK: Tap 2 away',
      'FLAG: Set FLAG, then tap',
    ]);
    expect(rows('packItUp')).toEqual([
      'MOVE: Drag a piece',
      'TURN: Tap it, TURN, or swipe with a second finger',
    ]);
    expect(rows('fakeSigns')).toEqual(['REAL: REAL', 'FAKE: FAKE']);
    expect(rows('snaggedPack')).toEqual(['DRAG: Drag', 'CLEAR: Tap a rope']);
    expect(rows('logjam')).toEqual(['SLIDE A LOG: Drag']);
    // 98-game-text.md, section 1.1.
    expect(rows('sunSpark')).toEqual([
      'MOVE A PIECE: Tap near a side',
      'FLIP A MIRROR: Tap its middle',
      'UNDO: Tap UNDO',
    ]);
    expect(rows('tumbleBox')).toEqual(['TILT: Swipe', 'UNDO: Tap UNDO', 'RESTART: Tap RESTART']);
    expect(rows('waterFilter')).toEqual([
      'POUR: Tap a canteen, then where it pours',
      'UNDO: Tap UNDO',
    ]);
    expect(rows('clearTrail')).toEqual([
      'WALK AND PUSH: Left stick or Swipe',
      'UNDO: Tap UNDO',
      'RESTART: Tap RESTART',
    ]);
  });

  it('the flashlights’ switch: LIGHT, FINGER first', () => {
    expect(LIGHT_SWITCH).toEqual({
      action: 'LIGHT',
      picks: [
        { id: 'finger', word: 'FINGER', line: 'Drag: the light sits just above your finger.' },
        { id: 'stick', word: 'STICK', line: 'The right stick moves the light.' },
      ],
    });
    expect(POPUPS.spookyGhost!.phoneSwitch).toBe(LIGHT_SWITCH);
    expect(POPUPS.findObject!.phoneSwitch).toBe(LIGHT_SWITCH);
  });

  it('the computer’s rows have no finger: the rows are by device, never both', () => {
    for (const id of [
      'leafSearch',
      'spookyGhost',
      'creepyStation',
      'findObject',
      'traildle',
      'findPath',
      'trailMap',
      'picturePuzzle',
      'crackedPots',
      'minefield',
      'thinIce',
      'packItUp',
      'fakeSigns',
      'snaggedPack',
      'logjam',
      'sunSpark',
      'tumbleBox',
      'waterFilter',
      'clearTrail',
    ]) {
      const inputs = POPUPS[id]!.controls.flatMap((c) => c.inputs);
      expect(inputs.some((i) => i !== 'or' && 'finger' in i)).toBe(false);
    }
  });
});
