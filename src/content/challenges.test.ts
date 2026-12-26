import { describe, expect, it } from 'vitest';
import doc04 from '../../docs/design/04-challenges.md?raw';
import doc24 from '../../docs/design/24-challenges-reset.md?raw';
import type { Amount, CardDef, ChallengeDef, Effect, TextPart } from '../engine/challenges/types';
import { MINIGAME_BY_ID } from '../minigames/catalog';
import { CARDS, CHALLENGES, OPPORTUNITIES, TRIALS, slug } from './challenges';
import { CONDITIONS } from './conditions';
import { MINIGAME_CHALLENGES } from './minigameChallenges';
import { hasPoster } from './posters';

/** File names in a folder, from Vite's glob (keys only: nothing is loaded). */
const fileNames = (glob: Record<string, unknown>) =>
  Object.keys(glob).map((path) => path.slice(path.lastIndexOf('/') + 1));
const MASTERS = fileNames(import.meta.glob('/assets/challenges/*.jpg'));
const COPIES = fileNames(import.meta.glob('/public/assets/challenges/*.jpg'));
const WONDER_ART = fileNames(import.meta.glob('/assets/wonders/*.jpg'));
const PUBLIC_WONDER_ART = fileNames(import.meta.glob('/public/assets/wonders/*.jpg'));
const OPPORTUNITY_ART = fileNames(import.meta.glob('/assets/opportunities/*.jpg'));
const PUBLIC_OPPORTUNITY_ART = fileNames(import.meta.glob('/public/assets/opportunities/*.jpg'));

const TIER_WORD: Record<string, number> = { I: 1, II: 2, III: 3 };
const NODE_WORD: Record<string, string> = {
  Forest: 'forest',
  River: 'river',
  Wildlife: 'wildlife',
  Mountain: 'mountain',
};

/** The rows of 24-challenges-reset.md, section 4: minigame tables and the cost cards. */
function listRows() {
  const rows: {
    name: string;
    cost: boolean;
    nodes: string[] | 'any';
    snow: boolean;
    from: number;
    art: string[];
  }[] = [];
  const section = doc24.slice(doc24.indexOf('## 4. The challenge list'), doc24.indexOf('## 5.'));
  let cost = false;
  for (const line of section.split('\n')) {
    if (line.startsWith('### ')) cost = line.startsWith('### Cost cards');
    if (!line.startsWith('| ') || line.startsWith('| ---') || line.startsWith('| Challenge'))
      continue;
    const cells = line.split('|').map((c) => c.trim());
    const nodeCell = cells[cost ? 3 : 3] ?? '';
    const from = cells[cost ? 4 : 4] ?? '';
    const art = cells.at(-2) ?? '';
    rows.push({
      name: cells[1] ?? '',
      cost,
      nodes: nodeCell.startsWith('Any')
        ? 'any'
        : nodeCell
            .replace(/\(.*\)/, '')
            .split(',')
            .map((w) => NODE_WORD[w.trim()] ?? w.trim()),
      snow: /snow only/.test(nodeCell) || /snow only/.test(cells[2] ?? ''),
      from: TIER_WORD[from] ?? 0,
      art:
        art === 'none yet'
          ? []
          : art
              .replace(/\(.*\)/, '')
              .split(',')
              .map((a) => a.trim()),
    });
  }
  return rows;
}

/** Rows of 24 that left the challenge lists: Firefly Catch is an opportunity now (48, section 6.13). */
const NOW_OPPORTUNITIES = ['Firefly Catch'];

/**
 * The cards renamed to their posters' titles, by their kept ids
 * (49-tutorial-gallery-and-rewards.md, section 8.2; Pile Dive from
 * 62-posters-covers-and-colors.md, section 2).
 */
const RENAMED_49: Readonly<Record<string, string>> = {
  'line-off': 'Ants Line-Off',
  whackoon: 'Whaccoon!',
  'size-up': 'Size-Match Challenge',
  'broken-trail-signs': 'Broken Trail Sign',
  'hot-springs': 'Hotsprings',
  'snowgirl-attack': 'Abominable Snowgirl Attack!',
  'pile-jump': 'Pile Dive',
};

describe('the challenge list matches docs/design/24-challenges-reset.md (Nov 26 evening)', () => {
  const rows = listRows();
  const kept = rows.filter((r) => !NOW_OPPORTUNITIES.includes(r.name));

  // 45 and 22 until Nov 27, when four cost cards became quick minigames (30-quick-minigames.md).
  it('has 49 minigame challenges and 18 cost cards, plus 47’s ten and 48’s six, and nothing else', () => {
    expect(rows.filter((r) => !r.cost)).toHaveLength(49);
    expect(rows.filter((r) => r.cost)).toHaveLength(18);
    // December 4 (47-opportunities-and-new-challenges.md, sections 8 and 9.1; 47-game-text.md).
    const dec4 = [
      'rope-swing',
      'honey-beekout',
      'line-off',
      'abandoned-ranger-station',
      'rock-skipping',
      'coastal-cliff',
      'floor-is-lava',
      'rattlesnake',
      'mosquito-swatter',
      'fossil-dig',
    ];
    // December 5 (48-hikers-games-and-gallery.md, section 9; 48-game-text.md). Trail Gauntlet went
    // (57-minigame-changes.md, section 11).
    const dec5 = ['berry-patch', 'ember-watch', 'hailstorm', 'corral', 'logjam'];
    // December 6, evening (52-gallery-dodge-biome-games-and-muffin.md, section 4; 52-game-text.md).
    const dec6evening = ['leaf-search', 'beach-glass', 'pile-jump', 'cliff-dive', 'leaf-raker'];
    // December 26 (98-new-games.md, section 10; 98-game-text.md, section 7).
    const dec26 = ['sun-spark', 'tumble-box', 'water-filter', 'clear-the-trail', 'tlc-needed'];
    expect(CHALLENGES).toHaveLength(86 + dec26.length);
    expect(MINIGAME_CHALLENGES).toHaveLength(68 + dec26.length);
    expect(CHALLENGES.map((c) => c.id).sort()).toEqual(
      [...kept.map((r) => slug(r.name)), ...dec4, ...dec5, ...dec6evening, ...dec26].sort(),
    );
    // No risk cards for now (Wyatt).
    expect(CHALLENGES.some((c) => c.risk)).toBe(false);
  });

  it('Firefly Catch left the challenge lists and is an opportunity card now (48, section 6.13)', () => {
    const card = CARDS['firefly-catch'] as ChallengeDef;
    expect(card.kind).toBe('opportunity');
    expect(card.minigame?.game).toBe('fireflyCatch');
    expect(CHALLENGES.some((c) => c.id === 'firefly-catch')).toBe(false);
    expect(MINIGAME_CHALLENGES.some((c) => c.id === 'firefly-catch')).toBe(false);
  });

  it.each(kept.map((r) => [r.name, r] as const))('%s', (_, row) => {
    const card = CARDS[slug(row.name)] as ChallengeDef;
    expect(card?.kind).toBe('challenge');
    // Cards renamed to their posters' titles keep their ids (49, section 8.2).
    expect(card.name).toBe(RENAMED_49[card.id] ?? row.name.replace(/'/g, '’'));
    expect(card.tier).toBe(row.from);
    expect(!!card.minigame).toBe(!row.cost);
    if (row.nodes === 'any') expect(card.nodes).toBe('any');
    else expect([...(card.nodes as readonly string[])].sort()).toEqual([...row.nodes].sort());
    expect((card.gates ?? []).includes('snow')).toBe(row.snow);
    // Art for now: the first file named; none yet means a plain panel.
    expect(card.art).toBe(row.art.length > 0);
    if (row.art.length) expect(card.artFile ?? card.id).toBe(row.art[0]);
    // Failing always costs something (the minigames whose game takes it are the exception).
    if (!card.minigame?.keepsPays) expect(card.penalty.length).toBeGreaterThan(0);
    expect(card.backup).toBe(true);
    if (card.minigame)
      expect(MINIGAME_BY_ID.get(card.minigame.game), card.minigame.game).toBeDefined();
  });

  it('every card renamed to its poster’s title keeps its id (49 section 8.2, 62 section 2)', () => {
    for (const [id, name] of Object.entries(RENAMED_49)) {
      expect(CARDS[id]?.name, id).toBe(name);
      expect(CARDS[slug(name)], name).toBeUndefined();
    }
  });

  it('has the picture for every card with art (old pictures stay for later)', () => {
    for (const c of Object.values(CARDS)) {
      if (!c.art || c.kind === 'opportunity') continue;
      expect(MASTERS, c.id).toContain(`${c.artFile ?? c.id}.jpg`);
    }
    for (const c of MINIGAME_CHALLENGES) {
      for (const v of c.minigame?.versions ?? []) {
        if (v.artFile) expect(MASTERS, `${c.id}: ${v.artFile}`).toContain(`${v.artFile}.jpg`);
      }
    }
  });

  it('has the shrunk copy of every picture in public/assets', () => {
    expect([...COPIES].sort()).toEqual([...MASTERS].sort());
    expect([...PUBLIC_OPPORTUNITY_ART].sort()).toEqual([...OPPORTUNITY_ART].sort());
    expect([...PUBLIC_WONDER_ART].sort()).toEqual([...WONDER_ART].sort());
  });
});

describe('opportunities, Wonders and Trials still match docs/design/04-challenges.md', () => {
  /** Rows of 04's Wonders, Opportunities and Trials tables. */
  function docRows() {
    const out: { name: string; table: 'trials' | 'wonders' | 'opportunities' }[] = [];
    let table: 'trials' | 'wonders' | 'opportunities' | null = null;
    for (const line of doc04.split('\n')) {
      if (line.startsWith('## ')) table = null;
      if (line.startsWith('## Trials')) table = 'trials';
      if (line.startsWith('## Wonders')) table = 'wonders';
      if (line.startsWith('## Opportunities')) table = 'opportunities';
      if (!table || !line.startsWith('| ') || line.startsWith('| ---')) continue;
      const name = line.split('|')[1]?.trim() ?? '';
      if (['Trial', 'Wonder', 'Opportunity'].includes(name)) continue;
      out.push({ name, table });
    }
    return out;
  }

  it('has 25 Trials, 7 Wonders and 17 opportunities, each with its picture (and 47’s four new ones)', () => {
    const rows = docRows();
    expect(TRIALS).toHaveLength(25);
    expect(rows.filter((r) => r.table === 'trials')).toHaveLength(25);
    const wonders = rows.filter((r) => r.table === 'wonders').map((r) => `${slug(r.name)}.jpg`);
    const opportunities = rows
      .filter((r) => r.table === 'opportunities')
      .map((r) => `${slug(r.name)}.jpg`);
    expect(wonders).toHaveLength(7);
    expect(opportunities).toHaveLength(17);
    expect([...WONDER_ART].sort()).toEqual([...wonders].sort());
    expect([...OPPORTUNITY_ART].sort()).toEqual([...opportunities].sort());
    // 47 (December 4) adds four with no picture yet, 48 (December 5) Citro Tub, Firefly
    // Catch and the four new games, and 49 Hiker Dice: they show the placeholder poster.
    // 77 (December 21, section 8): three got their posters and lost `art: false`.
    const dec21 = ['cocoa-counter', 'raccoon-cards', 'roccos-shell-game'];
    expect(
      OPPORTUNITIES.filter((o) => o.art && !dec21.includes(o.id))
        .map((o) => `${o.artFile ?? o.id}.jpg`)
        .sort(),
    ).toEqual([...opportunities].sort());
    for (const id of dec21) {
      expect(OPPORTUNITIES.find((o) => o.id === id)?.art, id).toBe(true);
      expect(hasPoster(id), id).toBe(true);
    }
    expect(
      OPPORTUNITIES.filter((o) => !o.art)
        .map((o) => o.id)
        .sort(),
    ).toEqual([
      'cairn-stacker',
      'campfire-sing-along',
      'firefly-catch',
      'hiker-dice',
      'hot-springs',
      'pinecone-plinko',
      'resource-memory',
    ]);
    // Trials that share a name with a new card keep "-trial" on their id (and their art).
    for (const t of TRIALS) expect(t.artFile ?? t.id).toBe(slug(t.name));
  });
});

describe('every card is wired up', () => {
  const cards = Object.values(CARDS);

  const amountNames = (a: Amount | undefined): string[] => {
    if (a === undefined || typeof a === 'number') return [];
    if (typeof a === 'string') return a === 'risk' ? [] : [a];
    return amountNames(a.base);
  };

  const effectNames = (e: Effect): string[] => {
    const out: string[] = [];
    for (const key of ['duration', 'delta', 'count'] as const) {
      out.push(...amountNames((e as Record<string, Amount | undefined>)[key]));
    }
    if (typeof e.chance === 'string') out.push(e.chance);
    if (e.op === 'loseEachResource' && typeof e.chance === 'string') out.push(e.chance);
    if (e.op === 'condition' && e.then) out.push(...amountNames(e.then.duration));
    return out;
  };

  function namesUsed(card: CardDef): string[] {
    const effects: Effect[] = [...card.penalty, ...(card.reward ?? [])];
    if (card.kind === 'trial') {
      for (const r of card.stagedRewards ?? []) effects.push(...r.effects);
      if ('phases' in card.deadline) effects.push({ op: 'xp', delta: card.deadline.phases });
      if ('days' in card.deadline) effects.push({ op: 'xp', delta: card.deadline.days });
      if (card.goal.kind === 'abundanceRise') effects.push({ op: 'xp', delta: card.goal.by });
      if (card.goal.kind === 'rangerRequest') effects.push({ op: 'xp', delta: card.goal.pay });
    } else {
      for (const option of card.cost) {
        for (const req of option) {
          if ('count' in req) effects.push({ op: 'xp', delta: req.count });
          if (req.kind === 'resources' && req.filter?.randomOf) {
            effects.push({ op: 'xp', delta: req.filter.randomOf });
          }
        }
      }
      if (card.risk) effects.push(...card.risk.outcome);
      const m = card.risk?.measure;
      if (m?.kind === 'threshold') effects.push({ op: 'xp', delta: m.carriedAtLeast });
      if (m?.kind === 'loss') effects.push({ op: 'xp', delta: m.base });
      if (m?.kind === 'chance') {
        for (const p of m.perCarried ?? [])
          if (typeof p.points === 'string') effects.push({ op: 'xp', delta: p.points });
      }
    }
    return effects.flatMap(effectNames);
  }

  const textNames = (parts: readonly TextPart[] = []) =>
    parts.flatMap((p) =>
      [...(typeof p === 'string' ? p : p.text).matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ''),
    );

  it.each(cards.map((c) => [c.name, c] as const))('%s', (_, card) => {
    const rolls = Object.keys(card.rolls ?? {});
    for (const name of namesUsed(card)) expect(rolls, `${card.name} uses ${name}`).toContain(name);
    const texts =
      card.kind === 'trial'
        ? [...card.goalText, ...card.penaltyText, ...(card.rewardText ?? [])]
        : [...card.costText, ...card.penaltyText, ...(card.rewardText ?? [])];
    // {fall} and {flies} are filled from the tier, not a roll (47, sections 1.3 and 2);
    // Hot Springs' {soaks} from its spring (7.8).
    for (const name of textNames(texts).filter(
      (n) => !['fall', 'flies', 'soaks', 'burning'].includes(n),
    ))
      expect(rolls, `${card.name} shows {${name}}`).toContain(name);
    for (const e of [
      ...card.penalty,
      ...(card.reward ?? []),
      ...(card.kind !== 'trial' ? (card.risk?.outcome ?? []) : []),
    ]) {
      if (e.op === 'condition') {
        expect(CONDITIONS[e.id], `${card.name}: ${e.id}`).toBeDefined();
        if (e.then) expect(CONDITIONS[e.then.id]).toBeDefined();
      }
      if (e.onlyIf) expect(Object.keys(card.includes ?? {})).toContain(e.onlyIf);
    }
  });

  it('has unique ids', () => {
    const ids = cards.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
