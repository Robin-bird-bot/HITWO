/**
 * The Dec 5 hikers' Skill Trails (48-hikers-games-and-gallery.md, section 4;
 * the words from 48-game-text.md, "New hikers' paths"): Madeline, Ben and Coco.
 * Their steps' effects are in effectsDec5c.ts, their numbers in BALANCE.trails.
 *
 * An upgrade is written out (42-phase-12e.md, section 11): the step it builds
 * on at the level the hiker has learned it (58-hikers-unlocks-and-crafters.md,
 * section 11; Level 1 with no hiker), then what's new, with the new part in
 * `changed`. Madeline's Therapist steps still read Therapist's top level until
 * they're reworked (58, section 6).
 */
import {
  at,
  B,
  crafts,
  fromLevel,
  lv,
  pct,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
} from './treeKit';

const M = B.madeline;
const BEN = B.ben;
const C = B.coco;

const madelineSupport = step('madeline-support');
const madelineAcademic = step('madeline-academic');
const madelineFollower = step('madeline-follower');
const benChallenger = step('ben-challenger');
const benHardy = step('ben-hardy');
const benSmith = step('ben-smith');
const cocoHardy = step('coco-hardy');
const cocoSupport = step('coco-support');

const top = (values: readonly number[]) => values.length;

/** The steps whose learned level an upgrade's words read. */
const PSYCH = 'madeline-academic-t1';
const PSYCH_II = 'madeline-academic-t2';
const TRIP = 'madeline-follower-t1';
const TRIP_II = 'madeline-follower-t2';
const DD = 'ben-challenger-t1';
const DD_II = 'ben-challenger-t2';
const BRAT = 'ben-hardy-t1';
const WILL = 'ben-hardy-t2';
const NOCTURNAL = 'coco-hardy-t1';
const NOCTURNAL_II = 'coco-hardy-t2';
const MOUSER = 'coco-support-t1';
const MOUSER_II = 'coco-support-t2';

// ── Madeline ────────────────────────────────────────────────────────────────

// Therapist, reworked (58-hikers-unlocks-and-crafters.md, section 6): one
// chance a phase for each hiker on her tile, raised by Therapist II's levels.
const T1 = M.therapist;
const T2 = M.therapistII;
const T3 = M.therapistIII;
const THERAPIST = 'madeline-support-t1';
const THERAPIST_II = 'madeline-support-t2';
const therapy = (chance: number) =>
  `Each phase, every hiker on Madeline’s tile has a ${pct(chance)} chance not to lose Morale to their Morale type.`;
/** The chance with Therapist at `one` and Therapist II at `two` (II's levels 2 and 3 raise it). */
const therapyChance = (one: number, two: number) =>
  two >= 2 ? Math.max(at(T1.chance, one), at(T2.chance, two - 1)) : at(T1.chance, one);
const ALSO = `At the same chance, each also gains ${T2.morale} Morale`;
const INSPIRED = 'and they’re Inspired';
const therapyII = (two: number, one: number) =>
  `${therapy(therapyChance(one, two))} ${ALSO}${two >= T2.inspiredFrom ? `, ${INSPIRED}` : ''}.`;
const shorter = (l: number) => {
  const n = at(T3.phases, l);
  return `${n} phase${n === 1 ? '' : 's'} shorter`;
};
const SHORTER = 'At the same chance, each bad condition on them (not Bleeding) is';
/** Therapist III at a level, read with the levels Madeline has Therapist and Therapist II at. */
const therapyIII =
  (three: number) =>
  (lv: LevelOf): string =>
    `${therapyII(lv(THERAPIST_II), lv(THERAPIST))} ${SHORTER} ${shorter(three)}.`;

const psychXp = (l: number) => `${at(M.psychologist.xp, l)} XP for each hiker on her tile`;
const psychText = (l: number) =>
  `Once a day, for ${M.psychologist.energy} Energy and her turn, ${psychXp(l)}.`;
/** Psychologist II's words at a level, Psychologist II's own `free` level deciding her turn. */
const psychFor = (energy: number, free: boolean, rest: string) =>
  free
    ? `Once a day, for ${energy} Energy, ${rest}. It doesn’t use her turn.`
    : `Once a day, for ${energy} Energy and her turn, ${rest}.`;
/** Psychologist II, with Psychologist's XP at its learned level. */
const psychII = (l: number) => (lvOf: LevelOf) =>
  psychFor(at(M.psychologistII.energy, l), l >= M.psychologistII.freeFrom, psychXp(lvOf(PSYCH)));
const inspiredFor = (l: number) => {
  const t = M.psychologistIII.inspired[Math.min(l, M.psychologistIII.inspired.length) - 1];
  if (!t) return '';
  if (t.unit === 'days') return t.n === 1 ? 'a day' : `${t.n} days`;
  return t.n === 1 ? '1 phase' : `${t.n} phases`;
};
/** Psychologist III, with Psychologist's XP and Psychologist II's Energy and turn at their learned levels. */
const psychIII = (l: number) => (lvOf: LevelOf) => {
  const two = lvOf(PSYCH_II);
  return psychFor(
    at(M.psychologistII.energy, two),
    two >= M.psychologistII.freeFrom,
    `${psychXp(lvOf(PSYCH))}, and they’re Inspired for ${inspiredFor(l)}`,
  );
};

const tripWith = (l: number) => {
  const n = at(M.familyTrip.others, l);
  return l > 1 ? `with ${n} or more others` : `with ${n} others`;
};
const tripText = (l: number) =>
  `Bringing Madeline in a Move All ${tripWith(l)} costs the mover ${M.familyTrip.discount} less Appetite.`;
const tripGain = (l: number) => {
  const more = at(M.familyTripII.more, l);
  const base = `the others brought along gain ${M.familyTripII.appetite} Appetite`;
  return more > 0 ? `${base}, with a ${pct(more)} chance of 1 more` : base;
};
/** Family Trip II, with Family Trip's group size at its learned level. */
const tripII = (l: number) => (lvOf: LevelOf) =>
  `Bringing Madeline in a Move All ${tripWith(lvOf(TRIP))} costs the mover ${M.familyTrip.discount} less Appetite, and ${tripGain(l)}.`;
const tripIII = (l: number) => (lvOf: LevelOf) =>
  `${tripII(lvOf(TRIP_II))(lvOf)} ${l >= M.familyTripIII.perPhaseFrom ? 'Once a phase' : 'Once a day'}, that Move All doesn’t use the leader’s turn.`;

// ── Ben ─────────────────────────────────────────────────────────────────────

const daredevilWho = (l: number) => {
  const chance = at(BEN.dareDevil.chance, l);
  return chance < 1 ? `a ${pct(chance)} chance Ben is Motivated` : 'Ben is Motivated';
};
const OFTEN = { day: 'once a day', 1: 'once a phase', 2: 'twice a phase' } as const;
const daredevilText = (l: number) =>
  `After beating a Tier III or higher challenge, ${daredevilWho(l)} for a day (once a day).`;
const turnWho = (everyone: boolean) =>
  everyone ? 'and he and everyone who passed with him get' : 'and he gets';
/** Dare Devil II, with Dare Devil's chance at its learned level. */
const daredevilII = (everyone: boolean, often: string) => (lvOf: LevelOf) =>
  `After beating a Tier III or higher challenge, ${daredevilWho(lvOf(DD))} for a day, ${turnWho(everyone)} another turn (${often}).`;
const FREE_SLOT = 'Tier III or higher challenges give him a free Prepare slot.';
/** Dare Devil III and IV: everyone who passed gets the turn from Dare Devil II's level 2. */
const everyoneTurns = (lvOf: LevelOf) => lvOf(DD_II) >= 2;
const daredevilIII = (lvOf: LevelOf) =>
  `${daredevilII(everyoneTurns(lvOf), OFTEN.day)(lvOf)} ${FREE_SLOT}`;
const daredevilIV = (l: number) => (lvOf: LevelOf) =>
  `${daredevilII(everyoneTurns(lvOf), at(BEN.dareDevilIV.perPhase, l) >= 2 ? OFTEN[2] : OFTEN[1])(lvOf)} ${FREE_SLOT}`;

const bratWith = (others: number) => (others === 1 ? 'with 1 other' : `with ${others} others`);
const bratText = (l: number, others: number = BEN.brat.others) =>
  `At the start of each phase, if Ben is on a tile ${bratWith(others)}, their Morale −${at(BEN.brat.loss, l)} and his +${at(BEN.brat.gain, l)}.`;
/** Brat II, with Brat's Morale at its learned level. */
const bratII = (others: number) => (lvOf: LevelOf) => bratText(lvOf(BRAT), others);

const willTrade = (l: number) => {
  const W = BEN.willpower;
  const appetite = at(W.appetite, l);
  return `${at(W.morale, l)} Morale for ${at(W.energy, l)} Energy${appetite ? ` and ${appetite} Appetite` : ''}`;
};
const willText = (l: number) =>
  `Once a phase, Ben trades ${willTrade(l)}. It doesn’t use his turn.`;
/** Willpower II, with Willpower's trade at its learned level. */
const willII = (l: number) => (lvOf: LevelOf) => {
  const W = BEN.willpowerII;
  const luck = `+${at(W.luck, l)} Luck while at ${W.atMorale} Morale`;
  const who = l >= W.everyoneFrom ? 'everyone on his tile is' : 'he’s';
  const motivated =
    l >= W.motivatedFrom
      ? ` After Willpower, ${who} Motivated for ${W.motivatedPhases === 1 ? 'a phase' : `${W.motivatedPhases} phases`}.`
      : '';
  return `${willText(lvOf(WILL))} ${luck}.${motivated}`;
};

// ── Coco ────────────────────────────────────────────────────────────────────

const nightLuck = (l: number) => `Coco has +${at(C.nocturnal.luck, l)} Luck at night`;
const noSleep = (l: number) => {
  const chance = at(C.nocturnalII.chance, l);
  return chance < 1
    ? `a ${pct(chance)} chance a night without sleep costs her no Energy`
    : 'a night without sleep costs her no Energy';
};
/** Nocturnal II, with Nocturnal's Luck at its learned level. */
const nocturnalII = (l: number) => (lvOf: LevelOf) =>
  `${nightLuck(lvOf(NOCTURNAL))}, and ${noSleep(l)}.`;
/** Nocturnal III, with Nocturnal and Nocturnal II at their learned levels. */
const nocturnalIII = (lvOf: LevelOf) =>
  `${nocturnalII(lvOf(NOCTURNAL_II))(lvOf)} She’s Motivated at night.`;

const mouserText = (items: boolean, injuries: boolean, conditions: boolean, near: boolean) => {
  const take = items ? 'resources or items' : 'resources';
  const where = near ? 'Coco’s tile or the tiles next to it' : 'Coco’s tile';
  const give = conditions ? 'injuries or conditions' : 'injuries';
  return injuries
    ? `Night events can’t take ${take} on ${where}, or give ${give} there.`
    : `Night events can’t take ${take} on ${where}.`;
};
/** Mouser II: items from Mouser's level 2. */
const mouserII = (conditions: boolean) => (lvOf: LevelOf) =>
  mouserText(lvOf(MOUSER) >= 2, true, conditions, false);
/** Mouser III: items from Mouser's level 2, conditions from Mouser II's. */
const mouserIII = (lvOf: LevelOf) =>
  mouserText(lvOf(MOUSER) >= 2, true, lvOf(MOUSER_II) >= 2, true);
const mouserIV = (l: number) => (lvOf: LevelOf) => {
  const energy = at(C.mouserIV.energy, l);
  const saved = at(C.mouserIV.saved, l);
  return saved > 0
    ? `${mouserIII(lvOf)} When Mouser stops one, Coco and the hiker it saved gain ${energy} Energy each.`
    : `${mouserIII(lvOf)} When Mouser stops one, Coco gains ${energy} Energy.`;
};

export const TREES_DEC5_C: readonly HikerTrees[] = [
  {
    hikerId: 'madeline',
    // Claude's call: her old Morale trait was Extrovert.
    moraleType: 'extrovert',
    trees: [
      tree('madeline-support', 'support', [
        madelineSupport(1, 'Therapist', {
          step: 'new',
          kind: 'passive',
          text: therapy(at(T1.chance, 1)),
          levels: [2, 3, 4].map((l) => lv(therapy(at(T1.chance, l)), pct(at(T1.chance, l)))),
        }),
        madelineSupport(2, 'Therapist II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: THERAPIST,
          text: fromLevel(THERAPIST, (one) => therapyII(1, one)),
          changed: [ALSO],
          levels: [2, 3, 4].map((l) =>
            lv(
              fromLevel(THERAPIST, (one) => therapyII(l, one)),
              l >= T2.inspiredFrom
                ? INSPIRED
                : fromLevel(THERAPIST, (one) => pct(therapyChance(one, l))),
            ),
          ),
        }),
        madelineSupport(3, 'Therapist III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: THERAPIST_II,
          text: therapyIII(1),
          changed: [`${SHORTER} ${shorter(1)}`],
          levels: [lv(therapyIII(2), shorter(2))],
        }),
      ]),
      tree('madeline-academic', 'academic', [
        madelineAcademic(1, 'Psychologist', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: psychText(1),
          levels: [2, 3].map((l) => lv(psychText(l), `${at(M.psychologist.xp, l)} XP`)),
        }),
        madelineAcademic(2, 'Psychologist II', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per day',
          upgrades: 'madeline-academic-t1',
          text: psychII(1),
          changed: [`${at(M.psychologistII.energy, 1)} Energy`],
          levels: [
            lv(psychII(2), `${at(M.psychologistII.energy, 2)} Energy`),
            lv(psychII(3), 'It doesn’t use her turn.'),
          ],
        }),
        madelineAcademic(3, 'Psychologist III', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per day',
          upgrades: 'madeline-academic-t2',
          text: psychIII(1),
          changed: [`and they’re Inspired for ${inspiredFor(1)}`],
          levels: [2, 3].map((l) => lv(psychIII(l), `Inspired for ${inspiredFor(l)}`)),
        }),
      ]),
      tree('madeline-follower', 'follower', [
        madelineFollower(1, 'Family Trip', {
          step: 'new',
          kind: 'passive',
          text: tripText(1),
          levels: [lv(tripText(2), tripWith(2))],
        }),
        madelineFollower(2, 'Family Trip II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'madeline-follower-t1',
          text: tripII(1),
          changed: [tripGain(1)],
          levels: [2, 3].map((l) => lv(tripII(l), pct(at(M.familyTripII.more, l)))),
        }),
        madelineFollower(3, 'Family Trip III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'madeline-follower-t2',
          text: tripIII(1),
          changed: ['Once a day, that Move All doesn’t use the leader’s turn.'],
          levels: [lv(tripIII(2), 'Once a phase')],
        }),
      ]),
    ],
  },
  {
    hikerId: 'ben',
    // Claude's call: the Daredevil, so Energetic.
    moraleType: 'energetic',
    trees: [
      tree('ben-challenger', 'challenger', [
        benChallenger(1, 'Dare Devil', {
          step: 'new',
          kind: 'passive',
          text: daredevilText(1),
          levels: [
            lv(daredevilText(2), pct(at(BEN.dareDevil.chance, 2))),
            lv(daredevilText(3), 'Ben is Motivated'),
          ],
        }),
        benChallenger(2, 'Dare Devil II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ben-challenger-t1',
          text: daredevilII(false, OFTEN.day),
          changed: ['and he gets another turn'],
          levels: [lv(daredevilII(true, OFTEN.day), 'he and everyone who passed with him')],
        }),
        benChallenger(3, 'Dare Devil III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ben-challenger-t2',
          text: daredevilIII,
          changed: [FREE_SLOT],
        }),
        benChallenger(4, 'Dare Devil IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ben-challenger-t3',
          text: daredevilIV(1),
          changed: [OFTEN[1]],
          levels: [lv(daredevilIV(2), OFTEN[2])],
        }),
      ]),
      tree('ben-hardy', 'hardy', [
        benHardy(1, 'Brat', {
          step: 'new',
          kind: 'passive',
          text: bratText(1),
          levels: [
            lv(bratText(2), `his +${at(BEN.brat.gain, 2)}`),
            lv(bratText(3), `their Morale −${at(BEN.brat.loss, 3)}`),
            lv(bratText(4), `his +${at(BEN.brat.gain, 4)}`),
          ],
        }),
        benHardy(2, 'Willpower', {
          step: 'new',
          kind: 'usable',
          uses: '1 per phase',
          text: willText(1),
          levels: [
            lv(willText(2), `and ${at(BEN.willpower.appetite, 2)} Appetite`),
            lv(willText(3), `${at(BEN.willpower.morale, 3)} Morale`),
            lv(willText(4), `${at(BEN.willpower.energy, 4)} Energy`),
            lv(willText(5), `${at(BEN.willpower.appetite, 5)} Appetite`),
          ],
        }),
        benHardy(3, 'Willpower II', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per phase',
          upgrades: 'ben-hardy-t2',
          text: willII(1),
          changed: [
            `+${at(BEN.willpowerII.luck, 1)} Luck while at ${BEN.willpowerII.atMorale} Morale`,
          ],
          levels: [
            lv(willII(2), 'After Willpower, he’s Motivated'),
            lv(willII(3), `+${at(BEN.willpowerII.luck, 3)} Luck`),
            lv(willII(4), 'everyone on his tile'),
          ],
        }),
        benHardy(4, 'Brat II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ben-hardy-t1',
          text: bratII(at(BEN.bratII.others, 1)),
          changed: [bratWith(at(BEN.bratII.others, 1))],
          levels: [lv(bratII(at(BEN.bratII.others, 2)), bratWith(at(BEN.bratII.others, 2)))],
        }),
      ]),
      tree(
        'ben-smith',
        'smith',
        crafts(benSmith, 'Ben', 'tools', ['Artisan Smith', 'Experienced Smith', 'Master Smith']),
      ),
    ],
  },
  {
    hikerId: 'coco',
    // Claude's call: her old Morale trait was Aloof.
    moraleType: 'introvert',
    trees: [
      tree('coco-hardy', 'hardy', [
        cocoHardy(1, 'Nocturnal', {
          step: 'new',
          kind: 'passive',
          text: `${nightLuck(1)}.`,
          levels: [lv(`${nightLuck(2)}.`, `+${at(C.nocturnal.luck, 2)} Luck`)],
        }),
        cocoHardy(2, 'Nocturnal II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-hardy-t1',
          text: nocturnalII(1),
          changed: [noSleep(1)],
          levels: [2, 3, 4].map((l) =>
            lv(
              nocturnalII(l),
              at(C.nocturnalII.chance, l) < 1 ? pct(at(C.nocturnalII.chance, l)) : noSleep(l),
            ),
          ),
        }),
        cocoHardy(3, 'Nocturnal III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-hardy-t2',
          text: nocturnalIII,
          changed: ['She’s Motivated at night.'],
        }),
        cocoHardy(4, 'Nocturnal IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-hardy-t3',
          text: (lvOf) => `${nocturnalIII(lvOf)} She gets another turn at night.`,
          changed: ['She gets another turn at night.'],
        }),
      ]),
      tree('coco-support', 'support', [
        cocoSupport(1, 'Mouser', {
          step: 'new',
          kind: 'passive',
          text: mouserText(false, false, false, false),
          levels: [lv(mouserText(true, false, false, false), 'or items')],
        }),
        cocoSupport(2, 'Mouser II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-support-t1',
          text: mouserII(false),
          changed: ['or give injuries there'],
          levels: [lv(mouserII(true), 'or conditions')],
        }),
        cocoSupport(3, 'Mouser III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-support-t2',
          text: mouserIII,
          changed: ['or the tiles next to it'],
        }),
        cocoSupport(4, 'Mouser IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-support-t3',
          text: mouserIV(1),
          changed: [`When Mouser stops one, Coco gains ${at(C.mouserIV.energy, 1)} Energy.`],
          levels: [
            lv(mouserIV(2), 'Coco and the hiker it saved'),
            lv(mouserIV(3), `${at(C.mouserIV.energy, 3)} Energy each`),
          ],
        }),
      ]),
    ],
  },
];
