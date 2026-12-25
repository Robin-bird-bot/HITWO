/** Two windows of one browser, each with its own pass (87, section 9: how online play is tried). */
import { describe, expect, it } from 'vitest';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-24T10:00:00.000Z';

describe('two windows of one browser', () => {
  it('neither writes its older passes over the other’s once it has read them again', () => {
    const storage = memoryStorage();
    let n = 0;
    const open = () => createPassStore({ storage, now: () => NOW, rand: () => (n += 0.137) % 1 });
    const one = open();
    const wyatt = one.make({ name: 'Wyatt', color: 'orange', favorite: 'finn' });
    const mom = one.make({ name: 'Mom', color: 'blue', favorite: 'finn' }, { activate: false });
    if (!wyatt.ok || !mom.ok) throw new Error('no passes');
    const two = open();
    two.pick(mom.pass.id);
    let told = 0;
    two.subscribe(() => (told += 1));

    // Wyatt changes theirs; Mom's window hears of it, then changes its own.
    one.reload();
    one.edit(wyatt.pass.id, { name: 'Wyatt E', color: 'orange', favorite: 'finn' });
    two.reload();
    expect(told).toBe(1);
    expect(two.getSnapshot().active?.name).toBe('Mom');
    two.edit(mom.pass.id, { name: 'Mama', color: 'blue', favorite: 'finn' });

    const names = () =>
      open()
        .getSnapshot()
        .list.passes.map((p) => p.name);
    expect(names()).toEqual(['Wyatt E', 'Mama']);
    // With the passes gone, it keeps what it has.
    storage.removeItem('hike-in-the-woods/passes');
    two.reload();
    expect(two.getSnapshot().active?.name).toBe('Mama');
  });
});
