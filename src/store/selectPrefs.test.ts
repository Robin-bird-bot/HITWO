/**
 * Hiker Select's sort choices on the trail pass (71-phone-select-and-audit.md,
 * section 8): a new pass starts at NONE; a pass from before has none until
 * Hiker Select gives it this device's, once; each pass keeps its own; an
 * unreadable one is dropped, so the pass falls back to the device's.
 */
import { describe, expect, it } from 'vitest';
import { createPassStore } from './passStore';
import { NEW_PASS_SELECT, normalizePass, PASS_VERSION, readSelect, setSelect } from './passes';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-19T15:00:00.000Z';

function twoPasses() {
  const storage = memoryStorage();
  let x = 0.1;
  const rand = () => (x = (x * 7.31 + 0.137) % 1);
  const store = createPassStore({ storage, now: () => NOW, rand });
  const a = store.make({ name: 'Mom', color: 'blue', favorite: 'finn' });
  const b = store.make({ name: 'Wyatt', color: 'red', favorite: 'mom' });
  if (!a.ok || !b.ok) throw new Error('pass');
  return { storage, rand, store, a: a.pass, b: b.pass };
}

describe('71 section 8: sorting on the trail pass', () => {
  it('a new pass starts at unlock order, no groups, every card, locked ones shown, none hidden', () => {
    const { a } = twoPasses();
    expect(a.select).toEqual({
      order: 'unlock',
      group: 'none',
      perPath: false,
      showLocked: true,
      hidden: {},
    });
    expect(NEW_PASS_SELECT.group).toBe('none');
  });

  it('a pass from before has none, takes the device’s CLASS once, and keeps it', () => {
    const old = normalizePass({ id: 'p_abcdefghij', name: 'Old', record: { hikes: 2 } });
    expect(old).not.toBeNull();
    expect(old!.select).toBeUndefined();
    // Hiker Select opens: the device's choices, saved to the pass.
    const device = { order: 'az', group: 'class', perPath: true, showLocked: false, hidden: {} };
    const given = setSelect(old!, device);
    expect(given.select).toEqual(device);
    // The device changing later doesn't move it, and it comes back as saved.
    const back = normalizePass(JSON.parse(JSON.stringify(given)), PASS_VERSION);
    expect(back!.select).toEqual(device);
  });

  it('two passes on one device keep their own', () => {
    const { storage, rand, store, a, b } = twoPasses();
    store.setSelect(a.id, { group: 'class' });
    store.setSelect(b.id, { group: 'species', order: 'az' });
    store.setSelect(a.id, { hidden: { class: ['leader'] } });
    const again = createPassStore({ storage, now: () => NOW, rand });
    const of = (id: string) => again.getSnapshot().list.passes.find((p) => p.id === id)!.select;
    expect(of(a.id)).toMatchObject({
      group: 'class',
      order: 'unlock',
      hidden: { class: ['leader'] },
    });
    expect(of(b.id)).toMatchObject({ group: 'species', order: 'az', hidden: {} });
  });

  it('an unreadable one is dropped (the device’s choices again), and odd bits are read leniently', () => {
    for (const junk of ['class', 3, null, [], { order: 'az' }, { group: 7, order: 'az' }]) {
      const pass = normalizePass({ id: 'p_abcdefghij', name: 'Junk', select: junk });
      expect(pass!.select, JSON.stringify(junk)).toBeUndefined();
    }
    expect(
      readSelect({
        order: 'az',
        group: 'class',
        perPath: 'yes',
        hidden: { class: ['b', 3, 'a', 'a'], family: 'x' },
      }),
    ).toEqual({
      order: 'az',
      group: 'class',
      perPath: false,
      showLocked: true,
      hidden: { class: ['a', 'b'] },
    });
  });
});
