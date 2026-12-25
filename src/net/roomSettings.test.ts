/** The settings board's rules (87-online-co-op.md, section 2.3). */
import { describe, expect, it } from 'vitest';
import { CUSTOM_MEDIUM } from '../engine/custom';
import {
  boxesAfterJoin,
  boxesAfterLeave,
  changeBoard,
  cycleBox,
  DEFAULT_SETUP,
  newSettings,
  parseNews,
  parseSettings,
  usualSplit,
  withoutHiker,
  type RoomSettings,
} from './roomSettings';

const settings = (over: Partial<RoomSettings> = {}): RoomSettings => ({
  ...newSettings({ ...DEFAULT_SETUP, presets: ['Rain', 'Big one'], black: false }, 2),
  ...over,
});

describe('the hiker boxes', () => {
  it('start at the usual split', () => {
    expect(usualSplit(1)).toEqual([0, 0, null, null]);
    expect(usualSplit(2)).toEqual([0, 0, 1, 1]);
    expect(usualSplit(3)).toEqual([0, 0, 1, 2]);
    expect(usualSplit(4)).toEqual([0, 1, 2, 3]);
  });

  it('a click goes through the players in spot order, then empty, then the first again', () => {
    let boxes = usualSplit(3);
    const seen = [];
    for (let i = 0; i < 4; i++) {
      boxes = cycleBox(boxes, 0, 3);
      seen.push(boxes[0]);
    }
    expect(seen).toEqual([1, 2, null, 0]);
  });

  it('follow the usual split until the host changes one', () => {
    const s = settings();
    expect(boxesAfterJoin(s, 3)).toEqual([0, 0, 1, 2]);
    expect(boxesAfterLeave({ ...s, boxes: [0, 0, 1, 2] }, 1, 2)).toEqual([0, 0, 1, 1]);
  });

  it('after that, a player who joins takes the first empty box', () => {
    const s = settings({ touched: true, boxes: [0, null, 1, null] });
    expect(boxesAfterJoin(s, 3)).toEqual([0, 2, 1, null]);
  });

  it('or else the last box of whoever has the most', () => {
    const s = settings({ touched: true, boxes: [0, 1, 1, 1] });
    expect(boxesAfterJoin(s, 3)).toEqual([0, 1, 1, 2]);
  });

  it('a player who leaves leaves their boxes empty, and the ones after them move up', () => {
    const s = settings({ touched: true, boxes: [0, 1, 1, 2] });
    expect(boxesAfterLeave(s, 1, 2)).toEqual([0, null, null, 1]);
  });

  it('every player needs a hiker', () => {
    expect(withoutHiker([0, 0, 1, null], 3)).toEqual([2]);
    expect(withoutHiker([0, 1, 2, 3], 4)).toEqual([]);
  });
});

describe('the host’s changes', () => {
  it('say what they were', () => {
    const s = settings();
    expect(changeBoard(s, { set: 'level', level: 'hard' }, ['a', 'b']).news).toEqual({
      kind: 'level',
      level: 'hard',
    });
    expect(changeBoard(s, { set: 'length', length: 'full' }, ['a', 'b']).settings.length).toBe(
      'full',
    );
    const box = changeBoard(s, { set: 'box', box: 2 }, ['a', 'b']);
    expect(box.settings.boxes).toEqual([0, 0, null, 1]);
    expect(box.settings.touched).toBe(true);
    expect(box.news).toEqual({ kind: 'box', box: 2, to: null });
  });

  it('nothing new says nothing', () => {
    const s = settings();
    expect(changeBoard(s, { set: 'level', level: 'medium' }, ['a', 'b'])).toEqual({
      settings: s,
      news: null,
    });
  });

  it('Black Diamond waits until the host’s pass has it', () => {
    const s = settings();
    expect(changeBoard(s, { set: 'level', level: 'blackDiamond' }, ['a', 'b']).settings.level).toBe(
      'medium',
    );
    expect(
      changeBoard({ ...s, black: true }, { set: 'level', level: 'blackDiamond' }, ['a', 'b'])
        .settings.level,
    ).toBe('blackDiamond');
  });

  it('a preset brings its rules, and keeps its place when the list changes', () => {
    const rules = { ...CUSTOM_MEDIUM, tilesPerBiome: 9 };
    const { settings: s, news } = changeBoard(settings(), { set: 'preset', preset: 1, rules }, [
      'a',
      'b',
    ]);
    expect(s.rules.tilesPerBiome).toBe(9);
    expect(news).toEqual({ kind: 'preset', name: 'Big one' });
    const fewer = changeBoard(s, { set: 'presets', presets: ['Big one'] }, ['a', 'b']).settings;
    expect(fewer.preset).toBe(0);
    expect(
      changeBoard(s, { set: 'presets', presets: ['Rain'] }, ['a', 'b']).settings.preset,
    ).toBeNull();
  });
});

describe('over the network', () => {
  it('come through whole', () => {
    const s = settings({ level: 'custom', preset: 1, touched: true, boxes: [0, null, 1, 1] });
    expect(parseSettings(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(parseNews({ kind: 'box', box: 3, to: 1 })).toEqual({ kind: 'box', box: 3, to: 1 });
  });

  it('drop what they aren’t', () => {
    const s = settings();
    expect(parseSettings({ ...s, boxes: [0, 0, 1] })).toBeNull();
    expect(parseSettings({ ...s, boxes: [0, 0, 1, 7] })).toBeNull();
    expect(parseSettings({ ...s, level: 'impossible' })).toBeNull();
    expect(parseSettings(null)).toBeNull();
    expect(parseNews({ kind: 'box', box: 9, to: 1 })).toBeNull();
  });
});
