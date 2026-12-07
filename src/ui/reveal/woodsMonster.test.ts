/**
 * The Woods Monster on screen (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 17): the reveal's extra beat (the card he replaced deals, waits,
 * turns into his black card; his sting, then Big Trouble; a plain swap under
 * Reduced Motion), his Dodge pop-up, the trail log, and his seen key for the
 * Gallery and the Art wall.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  WOODS_MONSTER_ID,
  WOODS_MONSTER_LINE,
  WOODS_MONSTER_REVEAL,
} from '../../content/minigameChallenges';
import { fixtureGame, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { TILE_BY_KEY, tileOpen, WOODS_MONSTER_KEY } from '../../minigames/galleryTiles';
import { revealedKeys } from '../../store/metGames';
import { popupFor } from '../challenge/minigameOnTile';
import { describeLog } from '../log/describeLog';
import { CardReveal, MonsterCard } from './CardReveal';
import { passedAsOpened, revealCardsFor } from './revealFor';
import {
  cuesOnSkip,
  faceUpAt,
  MONSTER_STING,
  monsterTurnAt,
  revealCues,
  revealFrame,
  stingFor,
} from './revealTimeline';

const R = BALANCE.ui.cardReveal;
const M = R.monster;

/** Ash and Birch land on L, whose card (not seen) the Woods Monster takes. */
function metHim(cardId = 'bee-attack', shownTier = 2): GameState {
  const s = fixtureGame({ seed: 5, challenges: true });
  s.section.tiles.L!.revealedCard = {
    cardId,
    tier: Math.min(3, shownTier) as 1 | 2 | 3,
    scale: shownTier > 3 ? BALANCE.challenges.tierScale ** (shownTier - 3) : 1,
    shownTier,
    hidden: true,
  };
  s.debugMonster = true;
  return run(s, { type: 'moveAll', hikerId: 'ash', toTileId: 'L', bring: ['birch'] });
}

describe('53 section 17: the card the reveal deals', () => {
  it('his card, at his tier, dealt as the card he replaced, with Big Trouble', () => {
    const s = metHim('bee-attack', 2);
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    const [card, ...rest] = revealCardsFor(s.challenge!);
    expect(rest).toEqual([]);
    expect(card).toMatchObject({
      cardId: WOODS_MONSTER_ID,
      kind: 'challenge',
      tier: 3,
      monster: { dealTier: 2 },
      music: { place: 'minigame', game: 'dodge', tier: 3, boss: true },
    });
    // His poster: the placeholder until Wyatt's file is there.
    expect(card!.poster).toMatch(/posters\/woods-monster\.webp$/);
  });

  it('a Minigame Master pass plays his beat too', () => {
    const s = metHim('bee-attack', 4);
    const opened = s.log.findLast((e) => e.kind === 'challengeOpened')!;
    const passed = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash', 'birch'] },
      spent: [],
    });
    expect(passed.challenge).toBeUndefined();
    const [p] = passedAsOpened(passed, opened.id);
    expect(p?.card).toMatchObject({ cardId: WOODS_MONSTER_ID, tier: 5, monster: { dealTier: 4 } });
  });
});

describe('53 section 17: the reveal’s extra beat', () => {
  const monster = { faceUp: false, reduced: false, monster: true };
  const calm = { faceUp: false, reduced: true, monster: true };
  const plain = { faceUp: false, reduced: false };

  it('deals as usual, waits, then turns: his card is face up after the usual card would be', () => {
    const turnAt = R.dealAtSec + R.dealSec + M.holdSec;
    expect(monsterTurnAt(monster)).toBeCloseTo(turnAt);
    expect(faceUpAt(monster)).toBeCloseTo(turnAt + M.turnSec);
    expect(faceUpAt(monster)).toBeGreaterThan(faceUpAt(plain));
  });

  it('the card’s "!" and sting, its deal, then his sting, then Big Trouble (no flip)', () => {
    const settled = faceUpAt(monster);
    expect(revealCues(monster)).toEqual([
      { at: R.bangAtSec, cue: 'sting' },
      { at: R.bangAtSec, cue: 'musicStop' },
      { at: R.dealAtSec, cue: 'deal' },
      { at: settled, cue: 'monsterSting' },
      { at: settled + M.musicAfterSec, cue: 'musicStart' },
    ]);
    expect(MONSTER_STING).toBe(stingFor('challenge', 5));
  });

  it('the back stays down while it waits and trembles, then turns into his card', () => {
    const turnAt = monsterTurnAt(monster);
    const dealt = revealFrame(R.dealAtSec + R.dealSec + 0.01, monster);
    expect(dealt.card).toMatchObject({ front: false, scaleX: 1, turn: 0, opacity: 1 });
    const waits = Array.from({ length: 40 }, (_, i) =>
      revealFrame(R.dealAtSec + R.dealSec + (M.holdSec * i) / 40, monster),
    );
    const shakes = waits.map((f) => Math.abs(f.card.shakeX ?? 0));
    expect(Math.max(...shakes)).toBeGreaterThan(0);
    expect(Math.max(...shakes)).toBeLessThanOrEqual(M.shakePx);
    expect(waits.every((f) => f.card.turn === 0 && !f.settled)).toBe(true);
    const half = revealFrame(turnAt + M.turnSec / 2, monster);
    expect(half.card.turn).toBeGreaterThan(0);
    expect(half.card.turn).toBeLessThan(1);
    expect(half.card.shakeX).toBe(0);
    const done = revealFrame(turnAt + M.turnSec, monster);
    expect(done.card.turn).toBe(1);
    expect(done.settled).toBe(true);
    expect(done.bang).toBeNull();
  });

  it('Reduced Motion: the back fades in, then a plain swap to his card', () => {
    const turnAt = monsterTurnAt(calm);
    expect(faceUpAt(calm)).toBe(turnAt);
    expect(revealFrame(turnAt - 0.01, calm).card).toMatchObject({ turn: 0, front: false });
    expect(revealFrame(turnAt, calm).card.turn).toBe(1);
    expect(revealFrame(turnAt, calm).card.shakeX).toBeUndefined();
    expect(revealCues(calm).map((c) => c.cue)).toEqual([
      'sting',
      'musicStop',
      'monsterSting',
      'musicStart',
    ]);
  });

  it('a skip jumps to his card with his sting (not the card’s), then Big Trouble', () => {
    expect(cuesOnSkip(monster, new Set())).toEqual(['monsterSting', 'musicStart']);
    expect(cuesOnSkip(monster, new Set(['sting', 'monsterSting']))).toEqual(['musicStart']);
  });

  it('other cards keep their timeline', () => {
    const f = revealFrame(1, plain);
    expect('turn' in f.card).toBe(false);
    expect(revealCues(plain).map((c) => c.cue)).not.toContain('monsterSting');
  });

  it('draws the back he replaced, then a black card with two eyes and the words', () => {
    const back = renderToStaticMarkup(createElement(MonsterCard, { back: 'b.webp', turn: 0 }));
    expect(back).toContain('b.webp');
    const turned = renderToStaticMarkup(createElement(MonsterCard, { back: 'b.webp', turn: 1 }));
    expect(turned).not.toContain('b.webp');
    expect(turned).toContain(WOODS_MONSTER_REVEAL);
    expect(WOODS_MONSTER_REVEAL).toBe('IT’S THE WOODS MONSTER!');
    // The reveal deals the replaced card's back (Tier II), not his (Tier III).
    const html = renderToStaticMarkup(
      createElement(CardReveal, {
        cards: revealCardsFor(metHim('bee-attack', 2).challenge!),
        faceUp: false,
        landDelaySec: 1,
        onOpen() {},
        onDone() {},
      }),
    );
    expect(html).toContain('cards/backs/challenge-2.webp');
    expect(html).not.toContain('cards/backs/challenge-3.webp');
    expect(html).toContain(`aria-label="${WOODS_MONSTER_REVEAL} Click to open."`);
  });
});

describe('53 section 17: his pop-up', () => {
  it('Dodge with the monster, his words, and the replaced card’s punishment', () => {
    const s = metHim('bear-attack', 2);
    const pop = popupFor(s, s.challenge!)!;
    expect(pop).toMatchObject({
      id: WOODS_MONSTER_ID,
      name: 'The Woods Monster',
      tier: 3,
      minigame: 'dodge',
      flavor: 'Something big was waiting where the challenge should have been.',
      note: WOODS_MONSTER_LINE,
    });
    expect(pop.settings).toMatchObject({ animal: 'monster', tier: 3 });
    expect(pop.ifHit).toEqual([
      {
        who: 'each',
        label: 'Each hiker who fails:',
        value: expect.stringMatching(
          /^Bleeding for \d+ phases; at Tier III and up, 1 injury too\.$/,
        ),
      },
    ]);
    expect(WOODS_MONSTER_LINE).toBe('Dodge’s boss, one tier higher than the card it replaced.');
  });

  it('a card’s own fail words become plain ones', () => {
    const s = metHim('leaf-search', 1);
    expect(popupFor(s, s.challenge!)!.ifHit[0]).toMatchObject({
      label: 'Each hiker who fails:',
      value: expect.stringMatching(/^Lose \d+ Appetite\.$/),
    });
  });
});

describe('53 section 17: the log, the Gallery and the Art wall', () => {
  it('the trail log says what he replaced', () => {
    const lines = describeLog(metHim('bee-attack', 2), 20).map((l) => l.text);
    expect(lines).toContain('The Woods Monster was waiting where Bee Attack! should have been.');
  });

  it('his key counts as seen once met; the card he replaced doesn’t', () => {
    const s = metHim('bee-attack', 2);
    const keys = revealedKeys(s, 0);
    expect(keys).toContain(WOODS_MONSTER_ID);
    expect(keys).not.toContain('bee-attack');
  });

  it('his Gallery tile opens once he’s been met', () => {
    const tile = TILE_BY_KEY.get(WOODS_MONSTER_KEY)!;
    expect(tileOpen(tile, { seenCards: [], metGames: [] }, false)).toBe(false);
    expect(tileOpen(tile, { seenCards: [WOODS_MONSTER_ID], metGames: [] }, false)).toBe(true);
    // His card has no tile of its own: Dodge's Woods Monster tile is his.
    expect(TILE_BY_KEY.get(WOODS_MONSTER_ID)).toBeUndefined();
  });
});
