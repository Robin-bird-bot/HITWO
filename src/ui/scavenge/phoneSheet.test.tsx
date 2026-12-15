/**
 * Scavenging on the phone stage (70-phone-hike.md, sections 9.1 and 14): the
 * cards' size and the sideways scroll, the sheet's pieces, and TAKE, REROLL,
 * FLIP ALL and the chips doing what they do by tap. Rendered ahead of time;
 * each element's props are kept as it's made, so its handlers can be called.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { GameState, ScavengeCard } from '../../engine';
import { fixtureGame, place, run } from '../../engine/test/fixtures';
import { setDevice } from '../app/device';
import { StageContext, StageLayoutContext } from '../stage/StageContext';
import { phoneCardRow } from './phoneSheet';
import { FootButtons, ItemChips, PickChips, ScavengeWindow } from './ScavengeWindow';

const rec = vi.hoisted(() => ({
  hosts: [] as { type: string; props: Record<string, unknown> }[],
}));

// Keeps every DOM element's props as it's made (the handlers included).
function recording(rt: Record<string, unknown>, names: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...rt };
  for (const name of names) {
    const make = rt[name] as
      ((type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => unknown) | undefined;
    if (!make) continue;
    out[name] = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => {
      if (typeof type === 'string') rec.hosts.push({ type, props });
      return make(type, props, ...rest);
    };
  }
  return out;
}
vi.mock('react/jsx-dev-runtime', async (original) =>
  recording(await original<Record<string, unknown>>(), ['jsxDEV']),
);
vi.mock('react/jsx-runtime', async (original) =>
  recording(await original<Record<string, unknown>>(), ['jsx', 'jsxs']),
);
// Settings read through useSyncExternalStore: ahead of time, use the client's value.
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (cb: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const PHONE = { scale: 0.893, left: 59, top: 0, width: 868, height: 440 };

/** Renders on the phone stage (or the 1600 × 1000 one), keeping the elements' props. */
function render(node: ReactElement, phone = true) {
  rec.hosts.length = 0;
  const html = phone
    ? renderToStaticMarkup(
        createElement(
          StageContext.Provider,
          { value: PHONE },
          createElement(StageLayoutContext.Provider, { value: 'phone' }, node),
        ),
      )
    : renderToStaticMarkup(node);
  return { html, hosts: [...rec.hosts] };
}

/** The text inside an element's children. */
function text(children: unknown): string {
  if (children === null || children === undefined || typeof children === 'boolean') return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(text).join('');
  const props = (children as { props?: { children?: unknown } }).props;
  return props ? text(props.children) : '';
}

const button = (hosts: typeof rec.hosts, has: (p: Record<string, unknown>) => boolean) =>
  hosts.find((h) => h.type === 'button' && has(h.props))?.props;

/** A scavenge open for Ash with four cards dealt face down. */
function dealt(): GameState {
  const s = fixtureGame();
  place(s, 'ash', 'L');
  const open = run(s, { type: 'scavenge', hikerId: 'ash' });
  if (!open.scavenge) throw new Error('no deal');
  const card = (c: Partial<ScavengeCard>): ScavengeCard => ({
    type: 'resource',
    rarity: 'common',
    node: 'forest',
    resources: ['wood'],
    flipped: false,
    ...c,
  });
  open.scavenge.cards = [
    card({ type: 'x2', rarity: 'uncommon', resources: ['wood', 'wood'] }),
    card({ resources: ['moss'] }),
    card({ node: 'river', resources: ['fish'] }),
    card({ node: 'mountain', resources: ['stone'] }),
  ];
  return open;
}

const handlers = () => ({
  onFlip: vi.fn(),
  onCancel: vi.fn(),
  onReroll: vi.fn(),
  onTake: vi.fn(),
});

beforeEach(() => {
  setDevice('phone');
});

describe('the cards’ size on the phone (section 9.1)', () => {
  it('4 cards at [150], [12] apart, on an iPhone 15 (868 wide)', () => {
    expect(phoneCardRow(4, 868)).toEqual({ size: 150, scroll: false });
  });

  it('5 and 6 shrink to fit the width, between [104] and [150]', () => {
    for (const n of [4, 5, 6]) {
      const { size, scroll } = phoneCardRow(n, 868);
      expect(scroll).toBe(false);
      expect(size).toBeGreaterThanOrEqual(104);
      expect(size).toBeLessThanOrEqual(150);
      // The row (each card 20 wider with its caption room) fits inside the stage's edges.
      expect(n * (size + 20) + (n - 1) * 12).toBeLessThanOrEqual(868 - 16);
    }
    expect(phoneCardRow(5, 868).size).toBe(140);
    expect(phoneCardRow(6, 868).size).toBe(112);
  });

  it('7 don’t fit at [104]: they stay at [104] and the row scrolls sideways', () => {
    expect(phoneCardRow(7, 868)).toEqual({ size: 104, scroll: true });
    expect(phoneCardRow(9, 1000)).toEqual({ size: 104, scroll: true });
    // On the narrowest phone stage (760) 6 already scroll.
    expect(phoneCardRow(6, 760)).toEqual({ size: 104, scroll: true });
    expect(phoneCardRow(5, 760).scroll).toBe(false);
  });

  it('the numbers are spec 70’s', () => {
    const S = BALANCE.phone.hike.scavenge;
    expect([S.card, S.minCard, S.gap, S.cardsTop, S.chipsTop]).toEqual([150, 104, 12, 70, 304]);
    expect([S.headerHeight, S.footerHeight, S.takeHeight, S.pickHeight]).toEqual([58, 72, 56, 48]);
  });
});

describe('the scavenge sheet on the phone stage (section 9.1)', () => {
  it('is the sheet: SCAVENGE, the node icons, the hiker, the book, the cards at 150, the footer’s words; no ✕', () => {
    const state = dealt();
    const { html } = render(<ScavengeWindow state={state} simple={false} {...handlers()} />);
    expect(html).toContain('data-phone');
    expect(html).toContain('>SCAVENGE<');
    expect(html).toContain('aria-label="Recipe book"');
    expect(html).toContain('>ASH<');
    expect(html).toContain('Tap a card to flip it.');
    expect(html).toContain('PICK A CARD');
    expect(html).toContain('Flip all');
    // Four cards at 150 (their wraps 170 wide), in one row that doesn't scroll.
    expect(html.match(/width:170px/g)?.length).toBe(4);
    expect(html).not.toContain('data-scroll');
    // A card has to be taken: no ✕, no close.
    expect(html).not.toContain('aria-label="Close"');
    expect(html).not.toContain('>Close<');
  });

  it('a tap on a face-down card flips it; FLIP ALL flips them all; TAKE waits for a pick', () => {
    const state = dealt();
    const h = handlers();
    const { hosts } = render(<ScavengeWindow state={state} simple={false} {...h} />);
    const second = button(hosts, (p) => p['data-scav-card'] === 1);
    expect(second).toBeDefined();
    (second?.onClick as () => void)();
    expect(h.onFlip).toHaveBeenLastCalledWith([1]);
    const all = button(hosts, (p) => text(p.children) === 'Flip all');
    (all?.onClick as () => void)();
    expect(h.onFlip).toHaveBeenLastCalledWith([0, 1, 2, 3]);
    const take = button(hosts, (p) => p['data-sound'] === 'card.take');
    expect(take?.disabled).toBe(true);
    (take?.onClick as () => void)();
    expect(h.onTake).not.toHaveBeenCalled();
  });

  it('7 cards: 104 each, and the row scrolls', () => {
    const state = dealt();
    const one = state.scavenge!.cards[0]!;
    state.scavenge!.cards = Array.from({ length: 7 }, () => ({ ...one }));
    const { html } = render(<ScavengeWindow state={state} simple={false} {...handlers()} />);
    expect(html.match(/width:124px/g)?.length).toBe(7);
    expect(html).toContain('data-scroll');
  });

  it('on the 1600 × 1000 stage it’s today’s window, with no phone pieces', () => {
    setDevice('computer');
    const { html } = render(
      <ScavengeWindow state={dealt()} simple={false} {...handlers()} />,
      false,
    );
    expect(html).not.toContain('data-phone');
    expect(html).not.toContain('aria-label="Recipe book"');
    expect(html).toContain('RECIPE BOOK');
    expect(html).toContain('Click a card to flip it.');
  });
});

describe('the footer’s buttons by tap (section 9.1)', () => {
  const take = { type: 'scavengeTake' as const, card: 2 };
  const base = {
    reroll: { left: 1, label: 'Glasses' } as Parameters<typeof FootButtons>[0]['reroll'],
    flipped: true,
    selected: 2,
    stuck: false,
    canFinish: false,
    anyDown: true,
    brush: false,
    take,
    takeReason: null,
    takeText: 'TAKE 2 WOOD',
  };

  it('TAKE takes the picked card; REROLL rerolls it; FLIP ALL flips the rest', () => {
    const h = { onReroll: vi.fn(), onCancel: vi.fn(), onFlipAll: vi.fn(), onTake: vi.fn() };
    const { html, hosts } = render(<FootButtons {...base} {...h} />);
    expect(html).toContain('Reroll · 1');
    expect(html).toContain('TAKE 2 WOOD');
    (button(hosts, (p) => p['data-sound'] === 'card.take')?.onClick as () => void)();
    expect(h.onTake).toHaveBeenCalledWith(take);
    (button(hosts, (p) => String(p.title).includes('reroll'))?.onClick as () => void)();
    expect(h.onReroll).toHaveBeenCalledWith(2);
    (button(hosts, (p) => text(p.children) === 'Flip all')?.onClick as () => void)();
    expect(h.onFlipAll).toHaveBeenCalled();
  });

  it('a take that can’t happen is greyed with its reason, and does nothing', () => {
    const h = { onReroll: vi.fn(), onCancel: vi.fn(), onFlipAll: vi.fn(), onTake: vi.fn() };
    const { hosts } = render(
      <FootButtons {...base} takeReason="The bag is full." reroll={undefined} {...h} />,
    );
    const btn = button(hosts, (p) => p['data-sound'] === 'card.take');
    expect(btn?.disabled).toBe(true);
    (btn?.onClick as () => void)();
    expect(h.onTake).not.toHaveBeenCalled();
    expect(button(hosts, (p) => String(p.title).includes('reroll'))).toBeUndefined();
  });

  it('a Sack’s second take: DONE closes it', () => {
    const h = { onReroll: vi.fn(), onCancel: vi.fn(), onFlipAll: vi.fn(), onTake: vi.fn() };
    const { hosts } = render(<FootButtons {...base} canFinish anyDown={false} {...h} />);
    (button(hosts, (p) => text(p.children) === 'Done')?.onClick as () => void)();
    expect(h.onCancel).toHaveBeenCalled();
  });
});

describe('the chips by tap (section 9.1)', () => {
  const choice: ScavengeCard = {
    type: 'choice',
    rarity: 'rare',
    node: 'forest',
    flipped: true,
    pick: { count: 1, from: 'forest', each: 1 },
  };

  it('a Choice card: `Pick one:`, then a chip per resource with its picture; a tap picks it', () => {
    const onPicks = vi.fn();
    const { html, hosts } = render(
      <div>
        <PickChips card={choice} picks={[]} simple={false} onPicks={onPicks} phone />
      </div>,
    );
    expect(html).toContain('Pick one:');
    const chips = hosts.filter((x) => x.type === 'button' && 'aria-pressed' in x.props);
    expect(chips.length).toBeGreaterThan(1);
    expect(hosts.filter((x) => x.type === 'img').length).toBe(chips.length);
    (chips[0]?.props.onClick as () => void)();
    expect(onPicks).toHaveBeenCalledTimes(1);
    expect(onPicks.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it('two to pick: today’s prompt, a − to take one back and CLEAR', () => {
    const onPicks = vi.fn();
    const two = { ...choice, pick: { count: 2, from: 'forest' as const, each: 1 } };
    const first = render(
      <div>
        <PickChips card={two} picks={[]} simple={false} onPicks={onPicks} phone />
      </div>,
    );
    expect(first.html).toContain('Pick 2 resources, the same or different');
    const chip = first.hosts.find((x) => x.type === 'button' && 'aria-pressed' in x.props);
    (chip?.props.onClick as () => void)();
    const picked = onPicks.mock.calls[0]?.[0] as string[];
    expect(picked).toHaveLength(1);
    const again = render(
      <div>
        <PickChips card={two} picks={picked as never} simple={false} onPicks={onPicks} phone />
      </div>,
    );
    (
      button(again.hosts, (p) => String(p['aria-label']).startsWith('Take back 1'))
        ?.onClick as () => void
    )();
    expect(onPicks).toHaveBeenLastCalledWith([]);
    (button(again.hosts, (p) => text(p.children) === 'CLEAR')?.onClick as () => void)();
    expect(onPicks).toHaveBeenLastCalledWith([]);
  });

  it('a Choice item card: `Pick one:`, a tap picks the item', () => {
    const onItem = vi.fn();
    const items: ScavengeCard = {
      type: 'choiceTool',
      rarity: 'veryRare',
      node: 'forest',
      flipped: true,
      items: ['hikingCrocs', 'workBoots'],
    };
    const { html, hosts } = render(
      <div>
        <ItemChips card={items} item={null} onItem={onItem} phone />
      </div>,
    );
    expect(html).toContain('Pick one:');
    const chips = hosts.filter((x) => x.type === 'button' && 'aria-pressed' in x.props);
    expect(chips).toHaveLength(2);
    (chips[1]?.props.onClick as () => void)();
    expect(onItem).toHaveBeenCalledWith('workBoots');
  });
});

describe('the sheet’s sizes (section 9.1, from the CSS)', () => {
  const css = import.meta.glob<string>('./ScavengeWindow.module.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  })['./ScavengeWindow.module.css']!;
  const rule = (selector: string) => {
    const m = new RegExp(
      `${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`,
    ).exec(css);
    return m?.[1] ?? '';
  };

  it('TAKE 56 tall at 16 px; REROLL and FLIP ALL 48; the chips 48 at 14 px; the book 48', () => {
    expect(rule('.sheet[data-phone] .take')).toMatch(/\bheight: 56px/);
    expect(rule('.sheet[data-phone] .take')).toMatch(/font-size: 16px/);
    expect(rule('.sheet[data-phone] .secondary')).toMatch(/\bheight: 48px/);
    expect(rule('.sheet[data-phone] .chip')).toMatch(/\bheight: 48px/);
    expect(rule('.sheet[data-phone] .chip')).toMatch(/font-size: 14px/);
    expect(rule('.sheet[data-phone] .bookTap')).toMatch(/\bwidth: 48px/);
    expect(rule('.sheet[data-phone] .bookTap')).toMatch(/\bheight: 48px/);
    expect(rule('.sheet[data-phone] .message')).toMatch(/font-size: 15px/);
    expect(rule('.sheet[data-phone] .sheetTitle')).toMatch(/font-size: 20px/);
  });
});
