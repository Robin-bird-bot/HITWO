/**
 * The Dec 5 hikers' Skill Trails (48-hikers-games-and-gallery.md, section 4;
 * the words from 48-game-text.md, "New hikers' paths"): Madeline, Ben and Coco.
 * Their steps' effects are in effectsDec5c.ts, their numbers in BALANCE.trails.
 *
 * An upgrade is written out (42-phase-12e.md, section 11): the step it builds
 * on at its top level, then what's new, with the new part in `changed`.
 */
import { at, B, crafts, lv, pct, step, tree, type HikerTrees } from './treeKit';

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

// ── Madeline ────────────────────────────────────────────────────────────────

const therapyCost = (l: number) =>
  `for ${at(M.therapist.morale, l)} Morale, everyone on her tile gains ${at(M.therapist.gain, l)} Morale`;
const therapyText = (l: number) => `Once a day, ${therapyCost(l)}.`;
const THERAPY_TOP = top(M.therapist.morale);
const shortenText = (l: number) => {
  const chance = at(M.therapistII.chance, l);
  return chance < 1
    ? `A ${pct(chance)} chance it shortens every bad condition on her tile by a phase.`
    : 'It also shortens every bad condition on her tile by a phase.';
};
const SHORTEN_TOP = shortenText(top(M.therapistII.chance));
const therapyII = (l: number) => `${therapyText(THERAPY_TOP)} ${shortenText(l)}`;
const therapyIII = (happy: boolean) =>
  `Every ${M.therapistIII.everyPhases} phases, ${therapyCost(THERAPY_TOP)}${
    happy ? ` and is Happy for ${M.therapistIII.happyPhases} phase` : ''
  }. ${SHORTEN_TOP}`;

const psychXp = (l: number) => `${at(M.psychologist.xp, l)} XP for each hiker on her tile`;
const PSYCH_XP_TOP = psychXp(top(M.psychologist.xp));
const psychText = (l: number) =>
  `Once a day, for ${M.psychologist.energy} Energy and her turn, ${psychXp(l)}.`;
const psychII = (l: number) =>
  l >= M.psychologistII.freeFrom
    ? `Once a day, for ${at(M.psychologistII.energy, l)} Energy, ${PSYCH_XP_TOP}. It doesn’t use her turn.`
    : `Once a day, for ${at(M.psychologistII.energy, l)} Energy and her turn, ${PSYCH_XP_TOP}.`;
const inspiredFor = (l: number) => {
  const t = M.psychologistIII.inspired[Math.min(l, M.psychologistIII.inspired.length) - 1];
  if (!t) return '';
  if (t.unit === 'days') return t.n === 1 ? 'a day' : `${t.n} days`;
  return t.n === 1 ? '1 phase' : `${t.n} phases`;
};
const psychIII = (l: number) =>
  `Once a day, for ${at(M.psychologistII.energy, top(M.psychologistII.energy))} Energy, ${PSYCH_XP_TOP}, and they’re Inspired for ${inspiredFor(l)}. It doesn’t use her turn.`;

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
const tripII = (l: number) =>
  `Bringing Madeline in a Move All ${tripWith(top(M.familyTrip.others))} costs the mover ${M.familyTrip.discount} less Appetite, and ${tripGain(l)}.`;
const TRIP_II_TOP = tripII(top(M.familyTripII.more));
const tripIII = (l: number) =>
  `${TRIP_II_TOP} ${l >= M.familyTripIII.perPhaseFrom ? 'Once a phase' : 'Once a day'}, that Move All doesn’t use the leader’s turn.`;

// ── Ben ─────────────────────────────────────────────────────────────────────

const daredevilWho = (l: number) => {
  const chance = at(BEN.dareDevil.chance, l);
  return chance < 1 ? `a ${pct(chance)} chance Ben is Motivated` : 'Ben is Motivated';
};
const OFTEN = { day: 'once a day', 1: 'once a phase', 2: 'twice a phase' } as const;
const daredevilText = (l: number) =>
  `After beating a Tier III or higher challenge, ${daredevilWho(l)} for a day (once a day).`;
const DD_WHO_TOP = daredevilWho(top(BEN.dareDevil.chance));
const turnWho = (everyone: boolean) =>
  everyone ? 'and he and everyone who passed with him get' : 'and he gets';
const daredevilII = (everyone: boolean, often: string) =>
  `After beating a Tier III or higher challenge, ${DD_WHO_TOP} for a day, ${turnWho(everyone)} another turn (${often}).`;
const FREE_SLOT = 'Tier III or higher challenges give him a free Prepare slot.';
const daredevilIII = `${daredevilII(true, OFTEN.day)} ${FREE_SLOT}`;
const daredevilIV = (l: number) =>
  `${daredevilII(true, at(BEN.dareDevilIV.perPhase, l) >= 2 ? OFTEN[2] : OFTEN[1])} ${FREE_SLOT}`;

const bratWith = (others: number) => (others === 1 ? 'with 1 other' : `with ${others} others`);
const bratText = (l: number, others: number = BEN.brat.others) =>
  `At the start of each phase, if Ben is on a tile ${bratWith(others)}, their Morale −${at(BEN.brat.loss, l)} and his +${at(BEN.brat.gain, l)}.`;
const BRAT_TOP = top(BEN.brat.loss);

const willTrade = (l: number) => {
  const W = BEN.willpower;
  const appetite = at(W.appetite, l);
  return `${at(W.morale, l)} Morale for ${at(W.energy, l)} Energy${appetite ? ` and ${appetite} Appetite` : ''}`;
};
const willText = (l: number) =>
  `Once a phase, Ben trades ${willTrade(l)}. It doesn’t use his turn.`;
const WILL_TOP = willText(top(BEN.willpower.morale));
const willII = (l: number) => {
  const W = BEN.willpowerII;
  const luck = `+${at(W.luck, l)} Luck while at ${W.atMorale} Morale`;
  const who = l >= W.everyoneFrom ? 'everyone on his tile is' : 'he’s';
  const motivated =
    l >= W.motivatedFrom
      ? ` After Willpower, ${who} Motivated for ${W.motivatedPhases === 1 ? 'a phase' : `${W.motivatedPhases} phases`}.`
      : '';
  return `${WILL_TOP} ${luck}.${motivated}`;
};

// ── Coco ────────────────────────────────────────────────────────────────────

const nightLuck = (l: number) => `Coco has +${at(C.nocturnal.luck, l)} Luck at night`;
const NIGHT_LUCK_TOP = nightLuck(top(C.nocturnal.luck));
const noSleep = (l: number) => {
  const chance = at(C.nocturnalII.chance, l);
  return chance < 1
    ? `a ${pct(chance)} chance a night without sleep costs her no Energy`
    : 'a night without sleep costs her no Energy';
};
const NOCTURNAL_II_TOP = `${NIGHT_LUCK_TOP}, and ${noSleep(top(C.nocturnalII.chance))}.`;
const NOCTURNAL_III = `${NOCTURNAL_II_TOP} She’s Motivated at night.`;

const mouserText = (items: boolean, injuries: boolean, conditions: boolean, near: boolean) => {
  const take = items ? 'resources or items' : 'resources';
  const where = near ? 'Coco’s tile or the tiles next to it' : 'Coco’s tile';
  const give = conditions ? 'injuries or conditions' : 'injuries';
  return injuries
    ? `Night events can’t take ${take} on ${where}, or give ${give} there.`
    : `Night events can’t take ${take} on ${where}.`;
};
const MOUSER_III = mouserText(true, true, true, true);
const mouserIV = (l: number) => {
  const energy = at(C.mouserIV.energy, l);
  const saved = at(C.mouserIV.saved, l);
  return saved > 0
    ? `${MOUSER_III} When Mouser stops one, Coco and the hiker it saved gain ${energy} Energy each.`
    : `${MOUSER_III} When Mouser stops one, Coco gains ${energy} Energy.`;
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
          kind: 'usable',
          uses: '1 per day',
          text: therapyText(1),
          levels: [
            lv(therapyText(2), `for ${at(M.therapist.morale, 2)} Morale`),
            lv(therapyText(3), `gains ${at(M.therapist.gain, 3)} Morale`),
          ],
        }),
        madelineSupport(2, 'Therapist II', {
          step: 'upgrade',
          kind: 'usable',
          uses: '1 per day',
          upgrades: 'madeline-support-t1',
          text: therapyII(1),
          changed: [shortenText(1)],
          levels: [2, 3, 4].map((l) =>
            lv(
              therapyII(l),
              at(M.therapistII.chance, l) < 1
                ? pct(at(M.therapistII.chance, l))
                : 'It also shortens',
            ),
          ),
        }),
        madelineSupport(3, 'Therapist III', {
          step: 'upgrade',
          kind: 'usable',
          uses: `Every ${M.therapistIII.everyPhases} phases`,
          upgrades: 'madeline-support-t2',
          text: therapyIII(false),
          changed: [`Every ${M.therapistIII.everyPhases} phases`],
          levels: [lv(therapyIII(true), 'and is Happy')],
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
          text: bratText(BRAT_TOP, at(BEN.bratII.others, 1)),
          changed: [bratWith(at(BEN.bratII.others, 1))],
          levels: [
            lv(bratText(BRAT_TOP, at(BEN.bratII.others, 2)), bratWith(at(BEN.bratII.others, 2))),
          ],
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
          text: `${NIGHT_LUCK_TOP}, and ${noSleep(1)}.`,
          changed: [noSleep(1)],
          levels: [2, 3, 4].map((l) =>
            lv(
              `${NIGHT_LUCK_TOP}, and ${noSleep(l)}.`,
              at(C.nocturnalII.chance, l) < 1 ? pct(at(C.nocturnalII.chance, l)) : noSleep(l),
            ),
          ),
        }),
        cocoHardy(3, 'Nocturnal III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-hardy-t2',
          text: NOCTURNAL_III,
          changed: ['She’s Motivated at night.'],
        }),
        cocoHardy(4, 'Nocturnal IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-hardy-t3',
          text: `${NOCTURNAL_III} She gets another turn at night.`,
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
          text: mouserText(true, true, false, false),
          changed: ['or give injuries there'],
          levels: [lv(mouserText(true, true, true, false), 'or conditions')],
        }),
        cocoSupport(3, 'Mouser III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'coco-support-t2',
          text: MOUSER_III,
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
