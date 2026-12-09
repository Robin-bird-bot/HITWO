import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { createGame } from '../../engine';
import { addCondition } from '../../engine/conditions';
import { fixtureGame, fixtureHiker, hiker, place, toNight } from '../../engine/test/fixtures';
import {
  energizedNote,
  actionStates,
  conditionChips,
  hikerBars,
  simpleActions,
  statNote,
  statusTag,
} from './hikerInfo';

const byId = (s: ReturnType<typeof fixtureGame>, id: string) =>
  Object.fromEntries(actionStates(s, hiker(s, id)).map((a) => [a.id, a]));

describe('action grid', () => {
  it('Sit by the Fire is ready any phase, free (Phase 12c)', () => {
    expect(byId(fixtureGame(), 'ash').fire).toMatchObject({ status: 'ready', sub: 'Free' });
    expect(byId(toNight(fixtureGame()), 'ash').fire).toMatchObject({ status: 'ready' });
  });

  it('makes Craft ready while the hiker has their action, and says why not', () => {
    const s = fixtureGame();
    expect(byId(s, 'ash').craft).toMatchObject({ status: 'ready', sub: '−1 Energy' });
    s.hikers[0]!.acted = true;
    expect(byId(s, 'ash').craft).toMatchObject({
      status: 'blocked',
      reason: 'Ash has already acted this morning.',
    });
  });

  it('makes Watch ready at night only', () => {
    expect(byId(fixtureGame(), 'ash').watch).toMatchObject({ status: 'blocked', sub: 'Night' });
    expect(byId(toNight(fixtureGame()), 'ash').watch).toMatchObject({
      status: 'ready',
      sub: 'Guards tile',
    });
  });

  it('marks actions stopped by a status red, and keeps them in Simple mode (Nov 5)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L', { appetite: 2 });
    const a = byId(s, 'ash');
    expect(a.move).toMatchObject({ status: 'status', reason: expect.stringMatching(/^Famished/) });
    expect(a.scavenge?.status).toBe('status');
    expect(a.sleep?.status).toBe('blocked'); // daytime: a normal reason
    const simple = simpleActions(s, hiker(s, 'ash')).map((x) => x.id);
    expect(simple).toContain('move');
    expect(simple).toContain('tend');
    expect(simple).not.toContain('sleep');
  });

  it('makes Scavenge ready on a tile with nodes, with its cost', () => {
    const s = fixtureGame();
    expect(byId(s, 'ash').scavenge).toMatchObject({
      status: 'blocked',
      reason: 'There’s nothing to scavenge on this tile.',
    });
    place(s, 'ash', 'L');
    expect(byId(s, 'ash').scavenge).toMatchObject({ status: 'ready', sub: '−1 Energy' });
    place(s, 'ash', 'L', { appetite: 2 });
    expect(byId(s, 'ash').scavenge?.reason).toMatch(/^Famished/);
  });

  it('gives the engine’s reason for actions not allowed right now', () => {
    const s = fixtureGame();
    expect(byId(s, 'ash').sleep).toMatchObject({
      status: 'blocked',
      reason: 'Hikers sleep at night.',
    });
    place(s, 'ash', 'T', { appetite: 2 });
    expect(byId(s, 'ash').move?.reason).toMatch(/^Famished/);
    expect(byId(s, 'ash').moveAll?.reason).toMatch(/^Famished/);
  });

  it('readies Sleep at night, showing the Energy it gives', () => {
    // In the open it gives none (36-phase-12b.md, section 16); in a shelter it gives some.
    expect(byId(toNight(fixtureGame()), 'ash').sleep).toMatchObject({
      status: 'ready',
      sub: 'No Energy lost',
    });
    const sheltered = toNight(fixtureGame());
    place(sheltered, 'ash', 'R');
    expect(byId(sheltered, 'ash').sleep).toMatchObject({
      sub: `+${BALANCE.sleep.campsiteEnergy} Energy`,
    });
  });

  it('readies Move All only when someone here can come along', () => {
    const s = fixtureGame();
    expect(byId(s, 'ash').moveAll?.status).toBe('ready');
    for (const id of ['birch', 'cedar', 'dot']) place(s, id, 'L');
    expect(byId(s, 'ash').moveAll?.reason).toBe('Nobody else on this tile can come along.');
  });

  it('shows a Cat’s moves as free', () => {
    const game = createGame({ seed: 1, hikers: STARTING_PARTY });
    expect(byId(game, 'hiker-4').move?.sub).toBe('No Appetite');
    expect(byId(game, 'hiker-1').move?.sub).toMatch(/^−\d Appetite$/);
  });
});

describe('hiker card details', () => {
  it('names the next threshold', () => {
    expect(statNote('energy', 8)).toBe('Fatigued at 6');
    expect(statNote('energy', 5)).toBe('Exhausted at 3');
    expect(statNote('appetite', 2)).toBe('Famished');
    expect(statNote('morale', 8)).toBe('Luck +1.2');
    expect(statNote('morale', 0)).toBe('Luck −2');
  });

  it('shows threshold states and injuries as condition icons', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 4, energy: 3 });
    hiker(s, 'ash').injuries = 2;
    expect(conditionChips(hiker(s, 'ash')).map((c) => c.key)).toEqual([
      'hungry',
      'exhausted',
      'injury',
    ]);
  });

  it('lists timed conditions with their time left (Phase 5)', () => {
    const s = fixtureGame();
    const ash = hiker(s, 'ash');
    addCondition(s, ash, 'frozen', 1, 'phases', 'test');
    addCondition(s, ash, 'lucky', 2, 'days', 'test');
    addCondition(s, ash, 'allergies', 3, 'days', 'test', { node: 'river' });
    expect(conditionChips(ash).map((c) => [c.kind, c.label])).toEqual([
      ['negative', 'Frozen: 1 more phase'],
      ['positive', 'Lucky: 2 more days'],
      ['negative', 'Allergies (River): 3 more days'],
    ]);
  });

  it('tags hikers as acting, ready, acted or passed out', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    expect(statusTag(h, true)).toBe('ACTING');
    expect(statusTag(h, false)).toBe('READY');
    h.acted = true;
    expect(statusTag(h, false)).toBe('ACTED');
    h.status = 'passedOut';
    expect(statusTag(h, false)).toBe('PASSED OUT');
  });
});

describe('a Plush hiker’s card', () => {
  const plush = () =>
    fixtureGame({ hikers: [{ ...fixtureHiker('ash'), family: 'plush' }, fixtureHiker('birch')] });

  it('shows one Stuffing bar in place of Energy and Appetite', () => {
    const s = plush();
    expect(hikerBars(s, hiker(s, 'ash'))).toEqual([
      { stat: 'stuffing', value: 12, max: 12 },
      { stat: 'morale', value: hiker(s, 'ash').stats.morale, max: 10 },
    ]);
    expect(hikerBars(s, hiker(s, 'birch')).map((b) => b.stat)).toEqual([
      'energy',
      'appetite',
      'morale',
    ]);
  });

  it('names the Plush limits', () => {
    const s = plush();
    const ash = hiker(s, 'ash');
    ash.stats.energy = ash.stats.appetite = 7;
    expect(conditionChips(ash).map((c) => c.key)).toEqual(['lowStuffing']);
    // Very low was 3; it's 5 now (56-custom-black-diamond-and-shop.md, section 24).
    expect(statNote('stuffing', 7)).toBe('Very low at 5');
    ash.stats.energy = ash.stats.appetite = 2;
    expect(conditionChips(ash).map((c) => c.key)).toEqual(['veryLowStuffing']);
    expect(statNote('stuffing', 2)).toBe('Very low: can only sleep');
  });
});

describe('the Energy bar with Energized stacks (48-hikers-games-and-gallery.md, section 3)', () => {
  it('the Energy bar carries the stacks, and the details say they pay first', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 7 });
    addCondition(s, hiker(s, 'ash'), 'energized', 1, 'days', 'test', { stacks: 2 });
    const bars = hikerBars(s, hiker(s, 'ash'));
    expect(bars.find((b) => b.stat === 'energy')).toMatchObject({ value: 7, stacks: 2 });
    expect(bars.find((b) => b.stat === 'appetite')?.stacks).toBeUndefined();
    expect(energizedNote(2)).toBe('ENERGIZED ×2 (pays first)');
    // Without it, no stacks.
    expect(
      hikerBars(s, hiker(s, 'birch')).find((b) => b.stat === 'energy')?.stacks,
    ).toBeUndefined();
  });
});
