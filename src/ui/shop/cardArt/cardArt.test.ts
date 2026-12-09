/**
 * Card art (55-medium-fixes-caps-and-the-shop.md, sections 15 and 23): the
 * golden and prismatic looks render (the data attribute is set), the
 * medallion's tier, the postmark's month, and buying and showing.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { openHikerIds } from '../../../content/hikerLocks';
import {
  emptyPassList,
  makePass,
  PASS_VERSION,
  PASSES_KEY,
  type Foil,
  type TrailPass,
} from '../../../store/passes';
import { createPassStore } from '../../../store/passStore';
import { ownArt, showArt } from '../../../store/shop';
import { memoryStorage } from '../../../store/test/memoryStorage';
import { postmarkLines, tierNumeral } from '../../hikers/foilWords';
import { HikerCard } from '../../hikers/HikerCard';
import css from '../../hikers/HikerCard.module.css?raw';
import {
  foilLook,
  HikerLooksContext,
  looksOf,
  shownFoil,
  shownLook,
} from '../../hikers/hikerLooks';
import { ShopContext } from '../shopContext';
import { artHikers, artPrice, buyArt, versionState } from './cardArt';
import { CardArtPane } from './CardArtPane';
import { cardThing, underCards } from './cardArtWords';
import { cardUnlockId } from '../../../content/unlocks';
import { shopApiFor } from '../test/shopApi';

const NOW = '2026-12-08T15:00:00.000Z';
const DEC = '2026-12-07T10:00:00.000Z';

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const input = { name: 'Claude', color: 'blue', favorite: 'finn' } as const;
  const made = makePass(emptyPassList(), input, { now: NOW, rand: () => 0.3 });
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

/** A pass that owns Finn's golden card (bought in December) and shows it. */
const goldFinn = (over: Partial<TrailPass> = {}) => {
  const p = newPass(over);
  return showArt(ownArt(p, 'finn', 'gold', DEC), 'finn', 'gold');
};

const card = (props: Parameters<typeof HikerCard>[0], pass?: TrailPass) => {
  const el: ReactNode = createElement(HikerCard, props);
  return renderToStaticMarkup(
    pass ? createElement(HikerLooksContext.Provider, { value: looksOf(pass) }, el) : el,
  );
};

const shop = (pass: TrailPass) =>
  renderToStaticMarkup(
    createElement(ShopContext.Provider, { value: shopApiFor(pass) }, createElement(CardArtPane)),
  );

/** The paper's data-foil, if any. */
const paperFoil = (html: string) => /class="_paper_[^"]*"[^>]*data-foil="(\w+)"/.exec(html)?.[1];

describe('55 §15: the golden and prismatic cards', () => {
  it('a foil sets data-foil on the paper, with its header, ribbon and footer', () => {
    const gold = card({ hikerId: 'finn', side: 'front', foil: 'gold' });
    expect(paperFoil(gold)).toBe('gold');
    expect(gold).toContain('★ HIKE IN THE WOODS ★');
    expect(gold).toMatch(/class="_ribbon_[^"]*" data-foil="gold"[^>]*>GOLDEN</);
    expect(gold).toContain('TRAIL POST · NO. 04 · GOLD');
    expect(gold).toMatch(/class="_sheen_/);
    expect(gold).toMatch(/class="_glare_/);

    const prism = card({ hikerId: 'finn', side: 'front', foil: 'prism' });
    expect(paperFoil(prism)).toBe('prism');
    expect(prism).toContain('◆ HIKE IN THE WOODS ◆');
    expect(prism).toMatch(/data-foil="prism"[^>]*>PRISMATIC</);
    expect(prism).toContain('TRAIL POST · NO. 04 · PRISM');
  });

  it('Standard has none of it, and a golden card doesn’t drift through the paths’ colors', () => {
    const plain = card({ hikerId: 'finn', side: 'front' });
    expect(plain).not.toContain('data-foil');
    expect(plain).toContain('>HIKE IN THE WOODS<');
    expect(plain).not.toMatch(/_ribbon_|_medal_|_sheen_|_glare_/);
    expect(plain).toMatch(/_eng_[^"]*" data-drift="true"/);
    const gold = card({ hikerId: 'finn', side: 'front', foil: 'gold' });
    expect(gold).not.toMatch(/_eng_[^"]*" data-drift/);
  });

  it('the stylesheet styles each look from the data attribute, and holds still under reduced motion', () => {
    for (const sel of [
      ".paper[data-foil='gold']",
      ".paper[data-foil='gold'] .eng",
      ".paper[data-foil='gold'] .band",
      ".paper[data-foil='prism']",
      ".paper[data-foil='prism'] .eng",
      ".paper[data-foil='prism'] .band",
      ".ribbon[data-foil='gold']",
      ".medal[data-foil='prism']",
    ]) {
      expect(css).toContain(`${sel} {`);
    }
    // Held still: no glare or sparkles (56, section 21.1).
    expect(css).toMatch(
      /\.paper\[data-still\] \.glare,\s*\.paper\[data-still\] \.spark,[^{]*\{\s*display: none;/,
    );
    expect(css).toContain('#4a3418'); // the golden panel
    expect(css).toContain('#f3d98a'); // its pale gold
    expect(css).toContain('#8fd0c4'); // the band's teal lines
    expect(css).toContain('#5b2d8a'); // the prismatic name
    // No class names reached into from outside: every foil rule starts from a data attribute.
    expect(css).not.toContain('[class*=');
    const still = card({ hikerId: 'finn', side: 'front', foil: 'gold' });
    expect(still).toContain(`--glare-s:${BALANCE.cardArt.glareSec}s`);
  });

  it('left out, a card shows what the pass shows; null is Standard; locked hikers never', () => {
    const pass = goldFinn();
    expect(paperFoil(card({ hikerId: 'finn', side: 'front' }, pass))).toBe('gold');
    expect(paperFoil(card({ hikerId: 'finn', side: 'front', foil: null }, pass))).toBeUndefined();
    expect(paperFoil(card({ hikerId: 'mom', side: 'front' }, pass))).toBeUndefined();
    // A silhouette (a Locked hiker) is a flat grey stamp, whatever's owned.
    expect(
      paperFoil(card({ hikerId: 'finn', side: 'front', silhouette: true }, pass)),
    ).toBeUndefined();
  });
});

describe('55 §15.3: the medallion and the postmark', () => {
  it('the medallion is the best tier reached on the pass, I before any hike', () => {
    expect([1, 2, 3, 4, 5].map(tierNumeral)).toEqual(['I', 'II', 'III', 'IV', 'V']);
    expect(tierNumeral(0)).toBe('I');
    expect(tierNumeral(Number.NaN)).toBe('I');

    const fresh = goldFinn();
    expect(card({ hikerId: 'finn', side: 'front' }, fresh)).toMatch(
      /class="_medal_[^"]*" data-foil="gold" data-tier="1"[^>]*>I</,
    );
    const climbed = goldFinn({ record: { ...newPass().record, bestTier: { finn: 3 } } });
    expect(shownLook(climbed, 'finn')?.tier).toBe(3);
    expect(card({ hikerId: 'finn', side: 'front' }, climbed)).toMatch(
      /data-foil="gold" data-tier="3"[^>]*>III</,
    );
  });

  it('the postmark is the household, then the month and year it was bought', () => {
    expect(postmarkLines('Elmers', DEC)).toEqual(['ELMERS', 'DEC', '2026']);
    expect(postmarkLines('Sherman', '2027-03-15T12:00:00.000Z')).toEqual([
      'SHERMAN',
      'MAR',
      '2027',
    ]);
    expect(postmarkLines('Elmers', 'not a date')).toBeNull();

    const html = card({ hikerId: 'finn', side: 'front' }, goldFinn());
    expect(html).toContain('data-postmark="ELMERS / DEC / 2026"');
    expect(html).toContain('ELMERS<br/>DEC<br/>2026');
    // A Standard card keeps OREGON.
    expect(card({ hikerId: 'finn', side: 'front' })).toContain('ELMERS<br/>OREGON<br/>2026');
  });

  it('a variant is stamped with its base hiker’s household', () => {
    const html = card({ hikerId: 'agilityFinn', side: 'front', foil: 'prism' }, newPass());
    expect(html).toMatch(/data-postmark="ELMERS \/ [A-Z]{3} \/ \d{4}"/);
  });
});

describe('55 §15.4: buying and showing', () => {
  it('a pass shows only a version it owns', () => {
    const pass = newPass();
    expect(shownFoil(pass, 'finn')).toBeNull();
    // Picking an unowned one does nothing; a hand-edited save that shows one isn't believed.
    expect(shownFoil(showArt(pass, 'finn', 'gold'), 'finn')).toBeNull();
    const forged = { ...pass, art: { ...pass.art, shown: { finn: 'gold' as Foil } } };
    expect(shownFoil(forged, 'finn')).toBeNull();
    expect(shownFoil(goldFinn(), 'finn')).toBe('gold');
    expect(foilLook(goldFinn(), 'finn', 'gold').bought).toBe(DEC);
    expect(foilLook(goldFinn(), 'finn', 'prism').bought).toBeUndefined();
  });

  it('buying owns it, dates it for the postmark and shows it; SHOW THIS switches', () => {
    // Earned first (58, section 14).
    let pass = newPass({ unlocks: [cardUnlockId('gold', 'finn'), cardUnlockId('prism', 'finn')] });
    expect(versionState(pass, 'finn', null)).toBe('showing');
    expect(versionState(pass, 'finn', 'gold')).toBe('buy');
    pass = buyArt('finn', 'gold')(pass, DEC);
    expect(pass.art.owned.finn).toEqual(['gold']);
    expect(pass.art.bought.finn).toEqual({ gold: DEC });
    expect(versionState(pass, 'finn', 'gold')).toBe('showing');
    expect(versionState(pass, 'finn', null)).toBe('owned');
    expect(versionState(pass, 'finn', 'prism')).toBe('buy');
    pass = showArt(pass, 'finn', null);
    expect(versionState(pass, 'finn', null)).toBe('showing');
    expect(versionState(pass, 'finn', 'gold')).toBe('owned');
  });

  it('through the store: pays the right caps, keeps it through a reload, and refuses without enough', () => {
    const pass = newPass({ caps: { gold: 130, prism: 4 } });
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: PASS_VERSION, passes: [pass], last: pass.id }),
    });
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    store.pick(pass.id);
    const gold = artPrice('gold');
    const prism = artPrice('prism');
    expect(gold).toEqual({ gold: 120 });
    expect(prism).toEqual({ prism: 10 });
    // Not enough prismatic caps: nothing spent, nothing owned.
    expect(store.spend(pass.id, { kind: 'prism', n: 10 }, buyArt('finn', 'prism'))).toBe(false);
    expect(store.getSnapshot().active!.art.owned.finn).toBeUndefined();
    expect(store.getSnapshot().active!.caps).toEqual({ gold: 130, prism: 4 });
    expect(store.spend(pass.id, { kind: 'gold', n: 120 }, buyArt('finn', 'gold'))).toBe(true);

    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const p = again.getSnapshot().list.passes.find((x) => x.id === pass.id)!;
    expect(p.caps).toEqual({ gold: 10, prism: 4 });
    expect(shownLook(p, 'finn')).toEqual({ foil: 'gold', tier: 1, bought: NOW });
    again.showArt(pass.id, 'finn', null);
    expect(again.getSnapshot().list.passes.find((x) => x.id === pass.id)!.art.shown).toEqual({});
  });

  it('the tab: the pass’s hikers only, with their dots and repeat pips', () => {
    const pass = goldFinn({
      record: { ...newPass().record, unlocked: ['pearl'] },
      repeats: { finn: 2, pearl: 3 },
    });
    const hikers = artHikers(pass);
    expect(hikers.map((h) => h.id)).toEqual(openHikerIds(['pearl'], false));
    expect(hikers.map((h) => h.id)).toContain('pearl');
    expect(hikers.map((h) => h.id)).not.toContain('scarlet');
    expect(hikers.find((h) => h.id === 'finn')).toMatchObject({ owned: ['gold'], repeats: 2 });

    const html = shop(pass);
    expect(html).toContain('data-pane="art"');
    expect(html).toContain('data-art-hiker="pearl"');
    expect(html).not.toContain('data-art-hiker="scarlet"');
    // Finn is the favorite: picked, with a gold dot and 2 of 3 pips.
    expect(html).toMatch(/data-on="true" data-art-hiker="finn"/);
    expect(html).toContain('aria-label="Finn, golden owned, 2 of 3 repeats"');
    expect(html).toContain('data-foil="gold"');
    expect(html).toContain('● GOLDEN OWNED · ◆ PRISMATIC OWNED · ▲ NIGHTMARE OWNED');
    expect(html).toContain(underCards('Finn'));
  });

  it('the versions: SHOWING, OWNED · SHOW THIS, or the price', () => {
    const html = shop(
      goldFinn({ caps: { gold: 0, prism: 12 }, unlocks: [cardUnlockId('prism', 'finn')] }),
    );
    expect(html).toMatch(/data-version="standard" data-state="owned"/);
    expect(html).toMatch(/data-version="gold" data-state="showing"/);
    expect(html).toMatch(/data-version="prism" data-state="buy"/);
    expect(html).toContain('OWNED · SHOW THIS');
    expect(html).toContain('SHOWING');
    expect(html).toContain(`aria-label="${cardThing('prism', 'Finn')}"`);
    // Each card in the tab is its own version, whatever the pass shows.
    expect(html.match(/class="_paper_[^"]*"[^>]*data-foil="gold"/g)).toHaveLength(1);
    expect(html.match(/class="_paper_[^"]*"[^>]*data-foil="prism"/g)).toHaveLength(1);
    expect(cardThing('gold', 'Finn')).toBe('a golden card for Finn');
  });
});
