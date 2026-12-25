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

  it('both keep a change made in the same instant, before either hears of the other’s', () => {
    const storage = memoryStorage();
    let n = 0;
    const open = () => createPassStore({ storage, now: () => NOW, rand: () => (n += 0.137) % 1 });
    const one = open();
    const wyatt = one.make({ name: 'Wyatt', color: 'orange', favorite: 'finn' });
    const mom = one.make({ name: 'Mom', color: 'blue', favorite: 'finn' }, { activate: false });
    if (!wyatt.ok || !mom.ok) throw new Error('no passes');
    const two = open();

    // No reload in between: the `storage` event hasn't come yet.
    one.meetRanger(wyatt.pass.id, 'chefBear');
    two.meetRanger(mom.pass.id, 'pirate');

    const met = open()
      .getSnapshot()
      .list.passes.map((p) => p.record.metRangers);
    expect(met).toEqual([['chefBear'], ['pirate']]);
  });

  it('keeps its own changes when the browser refuses to save', () => {
    const storage = memoryStorage();
    const one = createPassStore({ storage, now: () => NOW, rand: () => 0.4 });
    const made = one.make({ name: 'Wyatt', color: 'orange', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    storage.setItem = () => {
      throw new Error('full');
    };
    one.meetRanger(made.pass.id, 'chefBear');
    one.meetRanger(made.pass.id, 'pirate');
    expect(one.getSnapshot().list.passes[0]?.record.metRangers).toEqual(['chefBear', 'pirate']);
  });
});
