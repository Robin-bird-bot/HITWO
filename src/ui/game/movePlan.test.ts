import { describe, expect, it } from 'vitest';
import { addCondition } from '../../engine/conditions';
import {
  fixtureGame,
  fixtureHiker,
  hiker,
  place,
  toNight,
  trailGame,
} from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import { DEC22 } from '../../content/trails/treesDec22';
import {
  bringChoices,
  bringOptions,
  bringWithout,
  dragCostText,
  movePreview,
  moveTargets,
  nextReadyHiker,
  shortWhy,
  theirBring,
} from './movePlan';

describe('move targets', () => {
  it('lists every connected tile with whether the hiker can go there', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    const targets = moveTargets(s, hiker(s, 'ash'), { kind: 'move' });
    expect(targets.map((t) => t.tileId).sort()).toEqual(['C', 'M', 'T']);
    expect(targets.find((t) => t.tileId === 'C')?.reason).toBeNull();
    expect(targets.find((t) => t.tileId === 'M')?.reason).toBeNull();
  });

  it('a move onto the checkpoint previews the check-in and anyone left behind', () => {
    const s = fixtureGame();
    for (const id of ['ash', 'birch', 'cedar', 'dot']) place(s, id, 'L');
    hiker(s, 'dot').status = 'passedOut';
    const p = movePreview(s, hiker(s, 'ash'), { kind: 'moveAll', bring: ['birch', 'cedar'] }, 'C');
    expect(p?.checkIn).toEqual({ last: true, summit: false, leftBehind: ['Dot'] });
    const alone = movePreview(s, hiker(s, 'ash'), { kind: 'move' }, 'C');
    expect(alone?.checkIn).toEqual({ last: false, summit: false, leftBehind: [] });
  });

  it('blocks every tile once the hiker has acted', () => {
    const s = fixtureGame();
    hiker(s, 'ash').acted = true;
    const targets = moveTargets(s, hiker(s, 'ash'), { kind: 'move' });
    expect(targets.every((t) => t.reason === 'Ash has already acted this morning.')).toBe(true);
  });
});

describe('move preview', () => {
  it('shows each stat before and after, and what the move reveals', () => {
    const s = fixtureGame();
    s.section.tiles.M!.nodes = [{ type: 'forest', revealed: false }];
    const p = movePreview(s, hiker(s, 'ash'), { kind: 'move' }, 'M');
    expect(p?.rows).toEqual([
      {
        hikerId: 'ash',
        name: 'Ash',
        injury: false,
        changes: [
          { stat: 'energy', from: 10, to: 9 },
          { stat: 'appetite', from: 10, to: 9 },
        ],
      },
    ]);
    expect(p?.reveals).toBe(1);
    expect(p?.title).toBe('MOVE');
    expect(p?.reason).toBeNull();
  });

  it('names sideways moves and warns when a stat would hit 0', () => {
    const s = fixtureGame();
    place(s, 'ash', 'M', { morale: 1 });
    const p = movePreview(s, hiker(s, 'ash'), { kind: 'move' }, 'R');
    expect(p?.title).toBe('SIDEWAYS MOVE');
    expect(p?.rows[0]?.injury).toBe(true);
  });

  it('notes the night’s extra cost', () => {
    const p = movePreview(
      toNight(fixtureGame()),
      hiker(fixtureGame(), 'ash'),
      { kind: 'move' },
      'L',
    );
    expect(p?.night).toBe(true);
  });

  it('lists each hiker’s cost for Move All', () => {
    const s = fixtureGame();
    const p = movePreview(s, hiker(s, 'ash'), { kind: 'moveAll', bring: ['birch'] }, 'M');
    expect(
      p?.rows.map((r) => [r.name, r.changes.map((c) => `${c.stat} ${c.from}→${c.to}`)]),
    ).toEqual([
      ['Ash', ['energy 10→9', 'appetite 10→8']],
      ['Birch', ['energy 10→9']],
    ]);
  });
});

describe('bringing hikers along', () => {
  it('offers everyone on the tile, saying why someone can’t come', () => {
    const s = fixtureGame();
    place(s, 'cedar', 'T');
    addCondition(s, hiker(s, 'cedar'), 'frozen', 1, 'phases', 'test');
    hiker(s, 'dot').acted = true;
    const options = bringOptions(s, hiker(s, 'ash'));
    expect(options.map((o) => [o.hiker.id, o.reason?.split('.')[0] ?? null])).toEqual([
      ['birch', null],
      ['cedar', 'Cedar can’t come along'],
      ['dot', 'Dot has already acted this morning'],
    ]);
  });
});

describe('after a hiker acts', () => {
  it('selects the next hiker who still has their action', () => {
    const s = fixtureGame({
      hikers: ['a', 'b', 'c'].map((id) => fixtureHiker(id)),
    });
    hiker(s, 'b').acted = true;
    expect(nextReadyHiker(s, 'a')?.id).toBe('c');
    hiker(s, 'c').acted = true;
    expect(nextReadyHiker(s, 'a')?.id).toBe('a');
    hiker(s, 'a').acted = true;
    expect(nextReadyHiker(s, 'a')).toBeUndefined();
  });
});

describe('Move all: who can come along', () => {
  it('lists a hiker too tired or hungry to move themselves as able to come', () => {
    const s = fixtureGame();
    place(s, 'birch', 'T', { energy: 3, appetite: 3 });
    const birch = bringOptions(s, hiker(s, 'ash')).find((o) => o.hiker.id === 'birch');
    expect(birch?.reason).toBeNull();
  });

  it('says why someone can’t come in a few words', () => {
    expect(shortWhy('Birch has already acted this morning.')).toBe('Already acted');
    expect(shortWhy('Birch can’t come along. Hungry: can’t move the group.')).toBe('Too hungry');
    expect(shortWhy('Birch can’t come along. Exhausted: can only sleep.')).toBe('Too tired');
    expect(shortWhy('Birch can’t come along. Frozen: can’t be moved for 1 more phase.')).toBe(
      'Frozen',
    );
    expect(shortWhy('Birch can’t come along. Shivering ×3: Frozen, can’t be moved.')).toBe(
      'Shivering ×3',
    );
  });
});

describe('Plush and Tank Butt in the move pop-up', () => {
  const plushParty = () =>
    fixtureGame({
      hikers: [
        { ...fixtureHiker('ash'), family: 'plush' },
        fixtureHiker('birch'),
        fixtureHiker('cedar'),
      ],
    });

  it('a Plush hiker’s costs show as Stuffing', () => {
    // T–M is steep: Ash pays 2 Appetite (own crossing and Birch) and 1 Energy.
    const s = plushParty();
    const p = movePreview(s, hiker(s, 'ash'), { kind: 'moveAll', bring: ['birch'] }, 'M');
    expect(p?.rows[0]?.changes).toEqual([{ stat: 'stuffing', from: 12, to: 9 }]);
    expect(p?.rows[1]?.changes.map((c) => c.stat)).toEqual(['energy']);
  });

  it('a Tank Butt leader can bring hikers who’ve already acted', () => {
    const s = fixtureGame({ hikers: [fixtureHiker('ash', ['tankButt']), fixtureHiker('birch')] });
    hiker(s, 'birch').acted = true;
    expect(bringOptions(s, hiker(s, 'ash'))).toEqual([{ hiker: hiker(s, 'birch'), reason: null }]);
    expect(bringOptions(s, hiker(s, 'birch'))[0]?.reason).toBe(
      'Birch has already acted this morning.',
    );
  });
});

describe('74 section 1.2: Move all with the other player’s hikers', () => {
  // ash, birch: Ana's; cedar, dot: Bo's.
  const coop = () => fixtureGame({ coop: { order: 'normal', owners: [0, 0, 1, 1] } });

  it('the list offers every hiker on the tile, either player’s, all able to come', () => {
    const s = coop();
    const choices = bringChoices(s, hiker(s, 'ash'), 'L');
    expect(choices.map((c) => [c.hiker.id, c.reason])).toEqual([
      ['birch', null],
      ['cedar', null],
      ['dot', null],
    ]);
    expect(bringOptions(s, hiker(s, 'ash')).map((o) => o.hiker.id)).toEqual([
      'birch',
      'cedar',
      'dot',
    ]);
  });

  it('their hikers are the ones asked about; none outside pass and play', () => {
    const s = coop();
    expect(theirBring(s, hiker(s, 'ash'), ['birch', 'cedar', 'dot'])).toEqual(['cedar', 'dot']);
    expect(theirBring(s, hiker(s, 'ash'), ['birch'])).toEqual([]);
    expect(theirBring(s, hiker(s, 'ash'), null)).toEqual([]);
    const solo = fixtureGame();
    expect(theirBring(solo, hiker(solo, 'ash'), ['cedar'])).toEqual([]);
  });

  it('No: the move goes without them, or as a plain Move when nobody’s left', () => {
    const s = coop();
    expect(bringWithout(hiker(s, 'ash'), 'L', ['birch', 'cedar'], ['cedar'])).toEqual({
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'L',
      bring: ['birch'],
    });
    expect(bringWithout(hiker(s, 'ash'), 'L', ['cedar', 'dot'], ['cedar', 'dot'])).toEqual({
      type: 'move',
      hikerId: 'ash',
      toTileId: 'L',
    });
  });
});

describe('the cost on a tile', () => {
  const others = ['mom', 'wyatt', 'finn'];
  const sleigh = () => {
    const s = trailGame([['redolf', 'redolf-leader'], ...others]);
    const r = hiker(s, 'redolf');
    for (const id of [DEC22.sleigh, DEC22.sleighII, DEC22.sleighIII, DEC22.sleighIV]) {
      learnStep(s, r, id);
    }
    for (const h of s.hikers) place(s, h.id, 'L', { energy: 9, appetite: 9, morale: 5 });
    return s;
  };
  const cost = (s: ReturnType<typeof sleigh>, tile: string, extra: { ride?: true } = {}) =>
    dragCostText(s, hiker(s, 'redolf'), tile, { kind: 'moveAll', bring: others, ...extra });
  const paid = (s: ReturnType<typeof sleigh>, tile: string, extra: { ride?: true } = {}) => {
    const mode = { kind: 'moveAll' as const, bring: others, ...extra };
    const change = movePreview(s, hiker(s, 'redolf'), mode, tile)!.rows[0]!.changes[0]!;
    expect(change.stat).toBe('appetite');
    return `−${change.from - change.to} Appetite`;
  };

  it('is what the pop-up will say, with no line between them and for a sleigh ride (85, 5.1)', () => {
    const s = sleigh();
    // R is beside L with no line: a plain walk there can't be made.
    expect(cost(s, 'R')).toBe(paid(s, 'R'));
    // 4 hikers, less 2 (Sleigh Puller at Level 2: the path's hiker starts with it).
    expect(cost(s, 'R')).toBe('−2 Appetite');
    expect(cost(s, 'R', { ride: true })).toBe(paid(s, 'R', { ride: true }));
  });
});
