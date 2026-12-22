/**
 * Dec 21, part 2 (77-new-hikers-citro-tub-and-sounds.md, sections 1 and 2;
 * the words from 77-game-text.md): the Skill Trails of Showqueen Gdog and
 * Modern Art Erin. Their effects are in effectsDec21.ts, their numbers in
 * BALANCE.trails.showqueenGdog and .modernArtErin.
 *
 * An upgrade is written out: the steps it builds on at the levels the hiker
 * has learned them (58, section 11), then what's new, in `changed`.
 */
import {
  at,
  B,
  lv,
  pct,
  ROMAN,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
  type StepLevel,
  type Words,
} from './treeKit';

const SQ = B.showqueenGdog;
const MA = B.modernArtErin;

const sqAcademic = step('showqueenGdog-academic');
const sqChef = step('showqueenGdog-chef');
const sqEntertainer = step('showqueenGdog-entertainer');
const maScout = step('modernArtErin-scout');
const maMoneymaker = step('modernArtErin-moneymaker');
const maCrafter = step('modernArtErin-crafter');

/** The step ids the words read (and effectsDec21.ts uses). */
export const DEC21 = {
  showgirl: 'showqueenGdog-academic-t1',
  victoryDance: 'showqueenGdog-academic-t2',
  showgirlII: 'showqueenGdog-academic-t3',
  showgirlIII: 'showqueenGdog-academic-t4',
  splitIt: 'showqueenGdog-chef-t1',
  splitItII: 'showqueenGdog-chef-t2',
  splitItIII: 'showqueenGdog-chef-t3',
  splitItIV: 'showqueenGdog-chef-t4',
  tableDancer: 'showqueenGdog-entertainer-t1',
  tableDancerII: 'showqueenGdog-entertainer-t2',
  ladyYummyLuck: 'showqueenGdog-entertainer-t3',
  ladyYummyLuckII: 'showqueenGdog-entertainer-t4',
  beautifulView: 'modernArtErin-scout-t1',
  beautifulViewII: 'modernArtErin-scout-t2',
  gorgeousView: 'modernArtErin-scout-t3',
  gorgeousViewII: 'modernArtErin-scout-t4',
  artGallery: 'modernArtErin-moneymaker-t1',
  artAuction: 'modernArtErin-moneymaker-t2',
  artAuctionII: 'modernArtErin-moneymaker-t3',
  artGalleryII: 'modernArtErin-moneymaker-t4',
  upToInterpretation: 'modernArtErin-crafter-t1',
  upToInterpretationII: 'modernArtErin-crafter-t2',
  upToInterpretationIII: 'modernArtErin-crafter-t3',
  upToInterpretationIV: 'modernArtErin-crafter-t4',
} as const;
const S = DEC21;

// ── Helpers ────────────────────────────────────────────────────────────────

/** How many levels a BALANCE list gives a step. */
const counts = (list: readonly unknown[]) => list.length;

/**
 * Levels 2 to n of a step: its words at each level and what changed, each
 * read with the hiker's learned levels.
 */
const levelsFrom = (
  count: number,
  words: (l: number) => Words,
  changed: (l: number) => Words | readonly Words[],
): StepLevel[] =>
  Array.from({ length: count - 1 }, (_, i) => {
    const l = i + 2;
    const c = changed(l);
    return { text: words(l), changed: (Array.isArray(c) ? c : [c]) as readonly Words[] };
  });

/** Words read from the learned levels of the steps below. */
const below =
  (ids: readonly string[], words: (levels: number[]) => string): Words =>
  (lvOf: LevelOf) =>
    words(ids.map((id) => lvOf(id)));

/** ×1.5, ×1.75, ×2. */
const times = (n: number) => `×${n}`;
/** "a 25%", "an 85%". */
const aPct = (n: number) => `${/^(8|11|18)/.test(pct(n)) ? 'an' : 'a'} ${pct(n)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ── Showqueen Gdog: Academic (Showgirl, Victory Dance, II, III) ─────────────

const showgirl = (l: number) =>
  `When Gdog passes a challenge, she earns ${times(at(SQ.showgirl.times, l))} its XP.`;

const vdTier = (l: number) => {
  const t = at(SQ.victoryDance.fromTier, l);
  return t <= 1 ? 'any challenge' : `Tier ${ROMAN[t]}`;
};
const vdChallenge = (l: number) =>
  at(SQ.victoryDance.fromTier, l) <= 1 ? 'any challenge' : `a ${vdTier(l)} or higher challenge`;
const vdLong = (l: number) => {
  const p = at(SQ.victoryDance.phases, l);
  return p <= 0 ? 'the rest of the day' : plural(p, 'phase', 'phases');
};
const victoryDance = (l: number) =>
  `When Gdog passes ${vdChallenge(l)}, she and every hiker on her tile who passed it are Inspired for ${vdLong(l)}.`;
const vdChanged = (l: number): string[] => {
  const out: string[] = [];
  const V = SQ.victoryDance;
  if (at(V.fromTier, l) !== at(V.fromTier, l - 1)) out.push(vdTier(l));
  if (at(V.phases, l) !== at(V.phases, l - 1)) out.push(vdLong(l));
  return out;
};

const SG_WHO: Readonly<Record<'tile' | 'party', string>> = {
  tile: 'Every hiker on Gdog’s tile',
  party: 'Every hiker',
};
const sgWho = (l: number) => SG_WHO[SQ.showgirlII.reach[l - 1] ?? 'tile'];
const showgirlReach = (reach: number, x: number) =>
  `${sgWho(reach)} who passes a challenge earns ${times(x)} its XP.`;

// ── Showqueen Gdog: Chef (We’ll Split It, II, III, IV) ──────────────────────

const shareWho = (n: number, stat: string) =>
  n <= 0
    ? `every hiker on her tile with less than ${SQ.splitIt.below} ${stat} gains ${SQ.splitIt.gain} ${stat}`
    : n === 1
      ? `a random hiker on her tile with less than ${SQ.splitIt.below} ${stat} gains ${SQ.splitIt.gain} ${stat}`
      : `${n} random hikers on her tile with less than ${SQ.splitIt.below} ${stat} gain ${SQ.splitIt.gain} ${stat}`;
const shareCount = (n: number) => (n <= 0 ? 'every hiker' : `${n} random hikers`);
const splitIt = (l: number) =>
  `When Gdog eats food, ${shareWho(at(SQ.splitIt.count, l), 'Appetite')}.`;
const sipLine = (l: number) => `When she drinks, ${shareWho(at(SQ.splitItII.count, l), 'Energy')}.`;
const splitItII = (l1: number, l2: number) => `${splitIt(l1)} ${sipLine(l2)}`;
const SPLIT_III = [
  '',
  'If the food or drink gave her more than 1, they gain 1 more.',
  'If it gave her more than 1, they gain 1 more; more than 2, 2 more.',
  'If it gave her more than 1, they gain 2 more.',
  'They gain 2 more.',
] as const;
const SPLIT_III_CHANGED = [
  '',
  SPLIT_III[1],
  'more than 2, 2 more',
  'they gain 2 more',
  SPLIT_III[4],
] as const;
const splitIII = (l: number) => SPLIT_III[Math.min(l, SPLIT_III.length - 1)]!;
const splitItIII = (l1: number, l2: number, l3: number) => `${splitItII(l1, l2)} ${splitIII(l3)}`;
const SPLIT_IV = 'Food and drinks both share Appetite and Energy.';

// ── Showqueen Gdog: Entertainer (Table Dancer, II, Lady Yummy Luck, II) ─────

const tableDancer = (below: number, morale: number) =>
  `When Gdog drinks, every hiker on her tile with less than ${below} Morale gains ${morale} Morale.`;
const ladyYummyLuck = (chance: number, appetite: number) =>
  `At the start of each day, each hiker on Gdog’s tile with ${SQ.ladyYummyLuck.atLeast} Morale or more has ${aPct(chance)} chance to gain ${appetite} Appetite.`;

// ── Modern Art Erin: Scout (Beautiful View, II, Gorgeous View, II) ──────────

const BINOCULARS = 'Erin knows how to make Binoculars.';
const bvShows = (l: number) => {
  const n = at(MA.beautifulView.options, l);
  if (n <= 0) return '';
  return n === 1
    ? ' Binoculars she uses show the challenge a tile has.'
    : ` Binoculars she uses show ${n} challenges a tile could be, 1 of them right.`;
};
const bvShowsChanged = (l: number) => {
  const n = at(MA.beautifulView.options, l);
  return n === 1 ? 'the challenge' : `${n} challenges`;
};
const beautifulView = (l: number) => `${BINOCULARS}${bvShows(l)}`;
const moreUses = (n: number) => plural(n, 'more use', 'more uses');
const beautifulViewII = (l1: number, l2: number) =>
  `${beautifulView(l1)} Binoculars Erin crafts have ${moreUses(at(MA.beautifulViewII.uses, l2))}.`;
const gvLess = (l: number) => {
  const n = at(MA.gorgeousView.drops, l);
  return plural(n, 'space less', 'spaces less');
};
const gorgeousView = (l: number) =>
  at(MA.gorgeousView.drops, l) > 0
    ? `Erin knows how to make a Linescan, with ${gvLess(l)} in its recipe.`
    : 'Erin knows how to make a Linescan.';
const gvUses = (l: number) => {
  const n = at(MA.gorgeousViewII.uses, l);
  return `A Linescan Erin crafts has ${moreUses(n)}.`;
};
const gorgeousViewII = (l1: number, l2: number) => `${gorgeousView(l1)} ${gvUses(l2)}`;

// ── Modern Art Erin: Moneymaker (Art Gallery, Art Auction, II, Art Gallery II) ──

/** Art Gallery's chance with Art Gallery II's on top (0 without), never above 100%. */
const agChance = (l1: number, l2 = 0) =>
  Math.min(1, at(MA.artGallery.chance, l1) + (l2 > 0 ? at(MA.artGalleryII.chance, l2) : 0));
const artGallery = (l1: number, l2 = 0) =>
  `When Erin crafts, each card in the deal has ${aPct(agChance(l1, l2))} chance to start face up. A face-up card doesn’t use a flip.`;
const artGalleryII = (l1: number, l2: number) =>
  `${artGallery(l1, l2)} Face-up cards are +${at(MA.artGalleryII.quality, l2)} Quality.`;
/** What changed at Art Gallery II's level l: the chance (read with Art Gallery's level), the Quality, or both. */
const agIIChanged = (l: number): Words[] => {
  const G = MA.artGalleryII;
  const out: Words[] = [];
  if (at(G.chance, l) !== at(G.chance, l - 1)) {
    out.push((lvOf: LevelOf) => `${pct(agChance(lvOf(S.artGallery), l))} chance`);
  }
  if (at(G.quality, l) !== at(G.quality, l - 1)) out.push(`+${at(G.quality, l)} Quality`);
  return out;
};

const TYPE_WORDS: Readonly<Record<string, string>> = {
  clothes: 'clothes',
  shelter: 'shelters',
  food: 'food',
  tool: 'tools',
};
/** "Clothes", "Clothes and shelters", "Clothes, shelters and food". */
const auctionTypes = (l: number) => {
  const words = MA.artAuction.types.slice(0, l).map((t) => TYPE_WORDS[t] ?? t);
  const list =
    words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? '');
  return list.charAt(0).toUpperCase() + list.slice(1);
};
const capsMore = (n: number) => `${n} more cap${n === 1 ? '' : 's'}`;
const artAuction = (l: number, caps: number = MA.artAuction.caps) =>
  `${auctionTypes(l)} Erin crafted sell for ${capsMore(caps)}.`;
const aaChanged = (l: number) => `and ${TYPE_WORDS[MA.artAuction.types[l - 1] ?? ''] ?? ''}`;

// ── Modern Art Erin: Crafter (Up to Interpretation, II, III, IV) ────────────

const utiQuality = (l: number) => {
  const q = at(MA.upToInterpretation.quality, l);
  return q < 0 ? `, at ${-q} less Quality` : '';
};
const upToInterpretation = (l: number) =>
  `When Erin crafts, 1 random card in the deal is another item type${utiQuality(l)}. Its back shows its type.`;
const utiCount = (l: number) => `${at(MA.upToInterpretationII.count, l)} random cards`;
const upToInterpretationII = (l1: number, l2: number) =>
  `When Erin crafts, ${utiCount(l2)} in the deal are another item type${utiQuality(l1)}. Their backs show their type.`;
const utiHigher = (l: number) => `${pct(at(MA.upToInterpretationIII.higher, l))} better chance`;
const upToInterpretationIII = (l1: number, l2: number, l3: number) =>
  `${upToInterpretationII(l1, l2)} Each card that isn’t changed has a ${utiHigher(l3)} to be a tier higher.`;
const UTI_IV = [
  'Changed cards are a tier higher.',
  'Changed cards are a tier higher, at Quality 5.',
];

export const TREES_DEC21: readonly HikerTrees[] = [
  {
    hikerId: 'showqueenGdog',
    // TODO(wyatt): 77 §1, Claude's call: Gdog's morale type (Ambivert), as Prepared Wink has Grandpa Wink's.
    moraleType: 'ambivert',
    trees: [
      tree('showqueenGdog-academic', 'academic', [
        sqAcademic(1, 'Showgirl', {
          step: 'new',
          kind: 'passive',
          text: showgirl(1),
          levels: levelsFrom(counts(SQ.showgirl.times), showgirl, (l) =>
            times(at(SQ.showgirl.times, l)),
          ),
        }),
        sqAcademic(2, 'Victory Dance', {
          step: 'new',
          kind: 'passive',
          text: victoryDance(1),
          levels: levelsFrom(counts(SQ.victoryDance.phases), victoryDance, vdChanged),
        }),
        sqAcademic(3, 'Showgirl II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.showgirl,
          text: below([S.showgirl], ([l1]) => showgirlReach(1, at(SQ.showgirl.times, l1!))),
          changed: [SG_WHO.tile],
          levels: [
            lv(
              below([S.showgirl], ([l1]) => showgirlReach(2, at(SQ.showgirl.times, l1!))),
              SG_WHO.party,
            ),
          ],
        }),
        sqAcademic(4, 'Showgirl III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.showgirlII,
          text: below([S.showgirlII], ([l3]) => showgirlReach(l3!, at(SQ.showgirlIII.times, 1))),
          changed: [times(at(SQ.showgirlIII.times, 1))],
          levels: levelsFrom(
            counts(SQ.showgirlIII.times),
            (l) => below([S.showgirlII], ([l3]) => showgirlReach(l3!, at(SQ.showgirlIII.times, l))),
            (l) => times(at(SQ.showgirlIII.times, l)),
          ),
        }),
      ]),
      tree('showqueenGdog-chef', 'chef', [
        sqChef(1, 'We’ll Split It', {
          step: 'new',
          kind: 'passive',
          text: splitIt(1),
          levels: levelsFrom(counts(SQ.splitIt.count), splitIt, (l) =>
            shareCount(at(SQ.splitIt.count, l)),
          ),
        }),
        sqChef(2, 'We’ll Split It II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.splitIt,
          text: below([S.splitIt], ([l1]) => splitItII(l1!, 1)),
          changed: [sipLine(1)],
          levels: levelsFrom(
            counts(SQ.splitItII.count),
            (l) => below([S.splitIt], ([l1]) => splitItII(l1!, l)),
            (l) => `When she drinks, ${shareCount(at(SQ.splitItII.count, l))}`,
          ),
        }),
        sqChef(3, 'We’ll Split It III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.splitItII,
          text: below([S.splitIt, S.splitItII], ([l1, l2]) => splitItIII(l1!, l2!, 1)),
          changed: [SPLIT_III_CHANGED[1]],
          levels: levelsFrom(
            counts(SQ.splitItIII.bonus),
            (l) => below([S.splitIt, S.splitItII], ([l1, l2]) => splitItIII(l1!, l2!, l)),
            (l) => SPLIT_III_CHANGED[l]!,
          ),
        }),
        sqChef(4, 'We’ll Split It IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.splitItIII,
          text: below(
            [S.splitIt, S.splitItII, S.splitItIII],
            ([l1, l2, l3]) => `${splitItIII(l1!, l2!, l3!)} ${SPLIT_IV}`,
          ),
          changed: [SPLIT_IV],
        }),
      ]),
      tree('showqueenGdog-entertainer', 'entertainer', [
        sqEntertainer(1, 'Table Dancer', {
          step: 'new',
          kind: 'passive',
          text: tableDancer(at(SQ.tableDancer.below, 1), SQ.tableDancer.morale),
          levels: levelsFrom(
            counts(SQ.tableDancer.below),
            (l) => tableDancer(at(SQ.tableDancer.below, l), SQ.tableDancer.morale),
            (l) => `less than ${at(SQ.tableDancer.below, l)}`,
          ),
        }),
        sqEntertainer(2, 'Table Dancer II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.tableDancer,
          text: below([S.tableDancer], ([l1]) =>
            tableDancer(at(SQ.tableDancer.below, l1!), at(SQ.tableDancerII.morale, 1)),
          ),
          changed: [`${at(SQ.tableDancerII.morale, 1)} Morale.`],
          levels: levelsFrom(
            counts(SQ.tableDancerII.morale),
            (l) =>
              below([S.tableDancer], ([l1]) =>
                tableDancer(at(SQ.tableDancer.below, l1!), at(SQ.tableDancerII.morale, l)),
              ),
            (l) => `${at(SQ.tableDancerII.morale, l)} Morale.`,
          ),
        }),
        sqEntertainer(3, 'Lady Yummy Luck', {
          step: 'new',
          kind: 'passive',
          text: ladyYummyLuck(SQ.ladyYummyLuck.chance, at(SQ.ladyYummyLuck.appetite, 1)),
          levels: levelsFrom(
            counts(SQ.ladyYummyLuck.appetite),
            (l) => ladyYummyLuck(SQ.ladyYummyLuck.chance, at(SQ.ladyYummyLuck.appetite, l)),
            (l) => `${at(SQ.ladyYummyLuck.appetite, l)} Appetite`,
          ),
        }),
        sqEntertainer(4, 'Lady Yummy Luck II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.ladyYummyLuck,
          text: below([S.ladyYummyLuck], ([l3]) =>
            ladyYummyLuck(at(SQ.ladyYummyLuckII.chance, 1), at(SQ.ladyYummyLuck.appetite, l3!)),
          ),
          changed: [pct(at(SQ.ladyYummyLuckII.chance, 1))],
          levels: levelsFrom(
            counts(SQ.ladyYummyLuckII.chance),
            (l) =>
              below([S.ladyYummyLuck], ([l3]) =>
                ladyYummyLuck(at(SQ.ladyYummyLuckII.chance, l), at(SQ.ladyYummyLuck.appetite, l3!)),
              ),
            (l) => pct(at(SQ.ladyYummyLuckII.chance, l)),
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'modernArtErin',
    // TODO(wyatt): 77 §2, Claude's call: Erin's morale type (Extrovert).
    moraleType: 'extrovert',
    trees: [
      tree('modernArtErin-scout', 'scout', [
        maScout(1, 'Beautiful View', {
          step: 'new',
          kind: 'passive',
          text: beautifulView(1),
          levels: levelsFrom(counts(MA.beautifulView.options), beautifulView, bvShowsChanged),
        }),
        maScout(2, 'Beautiful View II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.beautifulView,
          text: below([S.beautifulView], ([l1]) => beautifulViewII(l1!, 1)),
          changed: [moreUses(at(MA.beautifulViewII.uses, 1))],
          levels: levelsFrom(
            counts(MA.beautifulViewII.uses),
            (l) => below([S.beautifulView], ([l1]) => beautifulViewII(l1!, l)),
            (l) => moreUses(at(MA.beautifulViewII.uses, l)),
          ),
        }),
        maScout(3, 'Gorgeous View', {
          step: 'new',
          kind: 'passive',
          text: gorgeousView(1),
          levels: levelsFrom(counts(MA.gorgeousView.drops), gorgeousView, gvLess),
        }),
        maScout(4, 'Gorgeous View II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.gorgeousView,
          text: below([S.gorgeousView], ([l3]) => gorgeousViewII(l3!, 1)),
          changed: [moreUses(at(MA.gorgeousViewII.uses, 1))],
          levels: levelsFrom(
            counts(MA.gorgeousViewII.uses),
            (l) => below([S.gorgeousView], ([l3]) => gorgeousViewII(l3!, l)),
            (l) => moreUses(at(MA.gorgeousViewII.uses, l)),
          ),
        }),
      ]),
      tree('modernArtErin-moneymaker', 'moneymaker', [
        maMoneymaker(1, 'Art Gallery', {
          step: 'new',
          kind: 'passive',
          text: artGallery(1),
          levels: levelsFrom(
            counts(MA.artGallery.chance),
            (l) => artGallery(l),
            (l) => pct(at(MA.artGallery.chance, l)),
          ),
        }),
        maMoneymaker(2, 'Art Auction', {
          step: 'new',
          kind: 'passive',
          text: artAuction(1),
          levels: levelsFrom(counts(MA.artAuction.types), (l) => artAuction(l), aaChanged),
        }),
        maMoneymaker(3, 'Art Auction II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.artAuction,
          text: below([S.artAuction], ([l2]) => artAuction(l2!, at(MA.artAuctionII.caps, 1))),
          changed: [capsMore(at(MA.artAuctionII.caps, 1))],
          levels: levelsFrom(
            counts(MA.artAuctionII.caps),
            (l) => below([S.artAuction], ([l2]) => artAuction(l2!, at(MA.artAuctionII.caps, l))),
            (l) => capsMore(at(MA.artAuctionII.caps, l)),
          ),
        }),
        maMoneymaker(4, 'Art Gallery II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.artGallery,
          text: below([S.artGallery], ([l1]) => artGalleryII(l1!, 1)),
          changed: [`+${at(MA.artGalleryII.quality, 1)} Quality`],
          levels: Array.from({ length: counts(MA.artGalleryII.quality) - 1 }, (_, i) => {
            const l = i + 2;
            return {
              text: below([S.artGallery], ([l1]) => artGalleryII(l1!, l)),
              changed: agIIChanged(l),
            };
          }),
        }),
      ]),
      tree('modernArtErin-crafter', 'crafter', [
        maCrafter(1, 'Up to Interpretation', {
          step: 'new',
          kind: 'passive',
          text: upToInterpretation(1),
          levels: levelsFrom(counts(MA.upToInterpretation.quality), upToInterpretation, (l) =>
            at(MA.upToInterpretation.quality, l) < 0
              ? `${-at(MA.upToInterpretation.quality, l)} less Quality`
              : 'another item type',
          ),
        }),
        maCrafter(2, 'Up to Interpretation II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.upToInterpretation,
          text: below([S.upToInterpretation], ([l1]) => upToInterpretationII(l1!, 1)),
          changed: [utiCount(1)],
          levels: levelsFrom(
            counts(MA.upToInterpretationII.count),
            (l) => below([S.upToInterpretation], ([l1]) => upToInterpretationII(l1!, l)),
            utiCount,
          ),
        }),
        maCrafter(3, 'Up to Interpretation III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.upToInterpretationII,
          text: below([S.upToInterpretation, S.upToInterpretationII], ([l1, l2]) =>
            upToInterpretationIII(l1!, l2!, 1),
          ),
          changed: [utiHigher(1)],
          levels: levelsFrom(
            counts(MA.upToInterpretationIII.higher),
            (l) =>
              below([S.upToInterpretation, S.upToInterpretationII], ([l1, l2]) =>
                upToInterpretationIII(l1!, l2!, l),
              ),
            utiHigher,
          ),
        }),
        maCrafter(4, 'Up to Interpretation IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.upToInterpretationIII,
          text: below(
            [S.upToInterpretation, S.upToInterpretationII, S.upToInterpretationIII],
            ([l1, l2, l3]) => `${upToInterpretationIII(l1!, l2!, l3!)} ${UTI_IV[0]}`,
          ),
          changed: [UTI_IV[0]!],
          levels: [
            lv(
              below(
                [S.upToInterpretation, S.upToInterpretationII, S.upToInterpretationIII],
                ([l1, l2, l3]) => `${upToInterpretationIII(l1!, l2!, l3!)} ${UTI_IV[1]}`,
              ),
              'at Quality 5',
            ),
          ],
        }),
      ]),
    ],
  },
];
