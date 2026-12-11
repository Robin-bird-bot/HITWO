/**
 * Lighter effects (63-phone-patch.md, section 1): a browser setting
 * (`hitwo.lighter`), AUTO by default, on in Phone mode and off on a computer;
 * ON and OFF hold whatever the device. Never on a pass or in a save (18).
 */
import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import { LIGHTER_SETTING, lighter, lighterOn, setDevice } from './device';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

describe('63 §1: Lighter effects', () => {
  it('is kept on this browser as hitwo.lighter, AUTO by default', () => {
    expect(LIGHTER_SETTING.key).toBe('hitwo.lighter');
    const values: Record<string, string> = {};
    const s = storage(values);
    expect(LIGHTER_SETTING.read(s)).toBe('auto');
    LIGHTER_SETTING.write(s, 'on');
    expect(values['hitwo.lighter']).toBe('on');
    expect(LIGHTER_SETTING.read(s)).toBe('on');
    // Anything else stored reads as AUTO.
    values['hitwo.lighter'] = 'sometimes';
    expect(LIGHTER_SETTING.read(s)).toBe('auto');
  });

  it('AUTO follows Phone mode; ON and OFF hold on either device', () => {
    expect(lighterOn('auto', 'phone')).toBe(true);
    expect(lighterOn('auto', 'computer')).toBe(false);
    expect(lighterOn('on', 'computer')).toBe(true);
    expect(lighterOn('on', 'phone')).toBe(true);
    expect(lighterOn('off', 'phone')).toBe(false);
    expect(lighterOn('off', 'computer')).toBe(false);
  });

  it('reads the setting and the device as they are now', () => {
    // Nothing stored (no window): AUTO on a computer.
    expect(lighter()).toBe(false);
    setDevice('phone');
    expect(lighter()).toBe(true);
    LIGHTER_SETTING.set('off');
    expect(lighter()).toBe(false);
    setDevice('computer');
    LIGHTER_SETTING.set('on');
    expect(lighter()).toBe(true);
    LIGHTER_SETTING.set('auto');
    expect(lighter()).toBe(false);
  });
});
