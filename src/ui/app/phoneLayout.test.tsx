/**
 * The Phone layout setting (70-phone-hike.md, section 1): kept on this
 * browser as hitwo.phoneLayout, NEW by default; on only in Phone mode; its
 * row in Settings → Controls only in Phone mode.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import { ControlsSettings } from '../panels/ControlsSettings';
import { PHONE_LAYOUT_SETTING, phoneLayoutOn, setDevice, usePhoneLayout } from './device';

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (cb: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

function Probe() {
  return createElement('p', null, usePhoneLayout() ? 'phone layout' : 'computer layout');
}
const layout = () => renderToStaticMarkup(createElement(Probe));
const controls = () => renderToStaticMarkup(createElement(ControlsSettings));

describe('the Phone layout setting (section 1)', () => {
  it('is kept as hitwo.phoneLayout, NEW unless OLD was picked', () => {
    expect(PHONE_LAYOUT_SETTING.key).toBe('hitwo.phoneLayout');
    const values: Record<string, string> = {};
    const s = storage(values);
    expect(PHONE_LAYOUT_SETTING.read(s)).toBe('new');
    PHONE_LAYOUT_SETTING.write(s, 'old');
    expect(values['hitwo.phoneLayout']).toBe('old');
    expect(PHONE_LAYOUT_SETTING.read(s)).toBe('old');
    values['hitwo.phoneLayout'] = 'sideways';
    expect(PHONE_LAYOUT_SETTING.read(s)).toBe('new');
  });

  it('is on only in Phone mode with NEW', () => {
    expect(phoneLayoutOn('new', 'phone')).toBe(true);
    expect(phoneLayoutOn('old', 'phone')).toBe(false);
    expect(phoneLayoutOn('new', 'computer')).toBe(false);
    expect(phoneLayoutOn('old', 'computer')).toBe(false);
  });

  it('usePhoneLayout(): Phone + NEW yes; Phone + OLD no; Computer no', () => {
    setDevice('phone');
    PHONE_LAYOUT_SETTING.set('new');
    expect(layout()).toContain('phone layout');
    PHONE_LAYOUT_SETTING.set('old');
    expect(layout()).toContain('computer layout');
    setDevice('computer');
    PHONE_LAYOUT_SETTING.set('new');
    expect(layout()).toContain('computer layout');
  });

  it('has its row in Settings → Controls in Phone mode only, with the spec’s words', () => {
    setDevice('computer');
    expect(controls()).not.toContain('PHONE LAYOUT');
    setDevice('phone');
    PHONE_LAYOUT_SETTING.set('new');
    const html = controls();
    expect(html).toContain('PHONE LAYOUT');
    expect(html).toContain('>NEW<');
    expect(html).toContain('>OLD<');
    expect(html).toContain(
      'The hike laid out for a phone. OLD shows the computer layout, smaller.',
    );
    setDevice('computer');
  });
});
