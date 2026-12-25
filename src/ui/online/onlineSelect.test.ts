/**
 * Hiker Select online, the screen's side (87-online-co-op.md, section 3): its
 * words are 87-89-game-text.md's, whose spot is whose, and what the button
 * says and does.
 */
import { describe, expect, it } from 'vitest';
import gameText from '../../../docs/design/87-89-game-text.md?raw';
import { BALANCE } from '../../config/balance';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { applySelect, newSelect, type SelectShared } from '../../net/selectRules';
import {
  dimSpotsLine,
  hasThem,
  mergeStarts,
  mineOp,
  onlineButton,
  READY,
  START_HIKE,
  takenName,
  theirEmpty,
  theirName,
  waitingForName,
} from './onlineSelect';

const [A, B, C, D] = BALANCE.keys.openFromStart as [string, string, string, string];
const treeOf = (id: string) => TREES_BY_HIKER.get(id)!.trees[0]!.id;
const players = ['Wyatt', 'Mom', 'Ellie'].map((name) => ({
  name,
  colorId: 'orange' as const,
  owned: [],
}));
/** A player puts these hikers in their own spots, each with a path. */
const put = (s: SelectShared, seat: number, ...ids: string[]) => {
  const party = [...s.party];
  let n = 0;
  s.owners.forEach((o, i) => {
    if (o === seat) party[i] = ids[n++] ?? null;
  });
  const starts = Object.fromEntries(ids.map((id) => [id, treeOf(id)]));
  return applySelect(s, seat, { op: 'mine', party, starts }, []);
};
const ready = (s: SelectShared, seat: number) =>
  applySelect(s, seat, { op: 'ready', on: true }, []);

describe('the words (87-89-game-text.md, "Hiker Select")', () => {
  it('are used exactly', () => {
    for (const w of [hasThem('{NAME}'), waitingForName('{NAME}'), READY, START_HIKE]) {
      expect(gameText).toContain(`\`${w}\``);
    }
  });

  it('the hint names the other player, or all of them', () => {
    const plain = (w: string) => w.replaceAll('’', "'");
    expect(gameText).toContain(plain(dimSpotsLine(['{NAME}'])));
    expect(gameText).toContain(plain(dimSpotsLine(['Mom', 'Ellie'])));
    expect(dimSpotsLine(['Mom'])).toContain('The dim spots are Mom’s');
  });
});

describe('whose spots, and who has whom', () => {
  const s = put(put(newSelect(['orange', 'blue', 'yellow']), 1, A), 2, B);

  it('another player’s spot and hiker carry their name; my own don’t', () => {
    expect(theirName({ seat: 0, players, shared: s }, 2)).toBe('Mom');
    expect(theirName({ seat: 1, players, shared: s }, 2)).toBeNull();
    expect(takenName({ seat: 0, players, shared: s }, A)).toBe('Mom');
    expect(takenName({ seat: 0, players, shared: s }, C)).toBeNull();
    expect(takenName({ seat: 1, players, shared: s }, A)).toBeNull();
  });

  it('the spots are the settings board’s boxes; an empty box is nobody’s', () => {
    const boxes = newSelect(['orange', 'blue'], [0, 1, 1, null]);
    const mom = { seat: 1, players, shared: boxes };
    expect([0, 1, 2, 3].map((i) => theirName(mom, i))).toEqual(['Wyatt', null, null, '']);
    expect(theirEmpty('Mom')).toBe('WAITING FOR MOM…');
    const full = put(boxes, 1, A, B);
    expect(full.party).toEqual([null, A, B, null]);
    // Nobody fills a spot that isn't there.
    const op = { op: 'mine' as const, party: [C, null, null, D], starts: {} };
    expect(applySelect(full, 0, op, []).party).toEqual([C, A, B, null]);
  });

  it('sends only my own spots, and only when something changed', () => {
    const party = [C, A, D, null];
    const op = mineOp(s, 0, party, { [C]: treeOf(C) });
    // Mom's and Ellie's spots stay as the host has them.
    expect(op).toEqual({ op: 'mine', party: [C, A, A, B], starts: { [C]: treeOf(C) } });
    expect(mineOp(s, 0, s.party, {})).toBeNull();
  });

  it('the others’ paths are the room’s, mine are my picks', () => {
    expect(mergeStarts(s, 0, { [C]: treeOf(C), [A]: 'mine-for-later' })).toEqual({
      [C]: treeOf(C),
      [A]: treeOf(A),
      [B]: treeOf(B),
    });
  });
});

describe('the button', () => {
  const open = newSelect(['orange', 'blue', 'yellow']);
  const at = (shared: SelectShared, seat: number) => onlineButton({ seat, players, shared });

  it('a joiner’s READY waits for a hiker, then says who’s left; again takes it back', () => {
    expect(at(open, 1)).toEqual({ label: 'READY', act: null });
    let s = put(open, 1, A);
    expect(at(s, 1)).toEqual({ label: 'READY', act: 'ready' });
    s = ready(s, 1);
    expect(at(s, 1)).toEqual({ label: 'WAITING FOR ELLIE…', act: 'unready' });
    s = ready(put(s, 2, B), 2);
    expect(at(s, 1)).toEqual({ label: 'WAITING FOR WYATT…', act: 'unready' });
  });

  it('the host’s START HIKE goes once they’ve picked and everyone is ready', () => {
    let s = put(open, 0, C);
    expect(at(open, 0)).toEqual({ label: 'START HIKE', act: null });
    expect(at(s, 0)).toEqual({ label: 'WAITING FOR MOM…', act: null });
    s = ready(put(ready(put(s, 1, A), 1), 2, B), 2);
    expect(at(s, 0)).toEqual({ label: 'START HIKE', act: 'go' });
  });
});
