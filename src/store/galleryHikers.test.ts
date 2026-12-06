/**
 * Who's Playing?'s picks, kept on the pass (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.1): read leniently, so passes from before them still load.
 */
import { describe, expect, it } from 'vitest';
import { createPassStore } from './passStore';
import { normalizePass, setGalleryHikers } from './passes';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-06T15:00:00.000Z';

describe('the Gallery’s hikers on the pass', () => {
  it('a pass from before them has none', () => {
    const old = normalizePass({ id: 'p_abcdefghij', name: 'Old', record: { hikes: 2 } });
    expect(old?.record.galleryHikers).toEqual([]);
  });

  it('reads leniently: strings only, each once, up to 4', () => {
    const odd = normalizePass({
      id: 'p_abcdefghij',
      name: 'Odd',
      record: { galleryHikers: ['mom', 3, 'finn', 'mom', null, 'gdog', 'ellie', 'wyatt'] },
    });
    expect(odd?.record.galleryHikers).toEqual(['mom', 'finn', 'gdog', 'ellie']);
    const junk = normalizePass({ id: 'p_abcdefghij', name: 'J', record: { galleryHikers: 'x' } });
    expect(junk?.record.galleryHikers).toEqual([]);
  });

  it('saves through the pass store on that pass only, and comes back', () => {
    const storage = memoryStorage();
    // A rand that moves on, so the two passes get different ids.
    let x = 0.1;
    const rand = () => (x = (x * 7.31 + 0.137) % 1);
    const store = createPassStore({ storage, now: () => NOW, rand });
    const a = store.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    const b = store.make({ name: 'Other', color: 'red', favorite: 'mom' });
    if (!a.ok || !b.ok) throw new Error('pass');
    store.setGalleryHikers(a.pass.id, ['wyatt', 'mom']);
    const again = createPassStore({ storage, now: () => NOW, rand });
    const passes = again.getSnapshot().list.passes;
    expect(passes.find((p) => p.id === a.pass.id)!.record.galleryHikers).toEqual(['wyatt', 'mom']);
    expect(passes.find((p) => p.id === b.pass.id)!.record.galleryHikers).toEqual([]);
    expect(setGalleryHikers(a.pass, ['finn']).record.galleryHikers).toEqual(['finn']);
  });
});
