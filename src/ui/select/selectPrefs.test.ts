/**
 * Hiker Select's choices between the pass and the screen (71-phone-select-
 * and-audit.md, section 8): the device's values as a pass's, and a pass's as
 * the screen's (an id it doesn't know is its default).
 */
import { describe, expect, it } from 'vitest';
import { choicesOf, hiddenOf, selectFrom } from './selectPrefs';
import { hiddenFor, toggleHidden } from './sorting';

describe('71 section 8: the choices', () => {
  it('the device’s values become a pass’s', () => {
    expect(
      selectFrom({
        order: 'difficulty',
        group: 'class',
        perPath: 'on',
        showLocked: 'off',
        hidden: '{"class":["leader"]}',
      }),
    ).toEqual({
      order: 'difficulty',
      group: 'class',
      perPath: true,
      showLocked: false,
      hidden: { class: ['leader'] },
    });
  });

  it('a pass’s become the screen’s, its hidden rows as the JSON the screen toggles', () => {
    const c = choicesOf({
      order: 'az',
      group: 'family',
      perPath: false,
      showLocked: true,
      hidden: { family: ['plush'] },
    });
    expect(c).toMatchObject({ order: 'az', group: 'family', perPath: false, showLocked: true });
    expect([...hiddenFor(c.hiddenJson, 'family')]).toEqual(['plush']);
    expect(hiddenOf(toggleHidden(c.hiddenJson, 'family', 'plush'))).toEqual({ family: [] });
  });

  it('an id the screen doesn’t know is its default; unreadable hidden rows are none', () => {
    const c = choicesOf({ order: 'zz', group: 'zz', perPath: false, showLocked: true, hidden: {} });
    expect(c.order).toBe('unlock');
    expect(c.group).toBe('none');
    expect(hiddenOf('not json')).toEqual({});
    expect(hiddenOf('[1,2]')).toEqual({});
  });
});
