/**
 * Hiker Select on the phone stage (71-phone-select-and-audit.md, section
 * 10.7): the columns, the party tiles, the lifted panel, the SORT drawer, and
 * Phone layout OLD. Rendered ahead of time with every element's props kept,
 * so a button's handler can be pressed here; the scrolling, the slide and
 * the drag itself were checked in the browser at 852 × 393.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { lockOf } from '../../../content/hikerLocks';
import { ROSTER } from '../../../content/roster';
import { passStore } from '../../app/gameStore';
import { phoneLayoutOn } from '../../app/device';
import { StageContext, StageLayoutContext } from '../../stage/StageContext';
import { HikerSelect } from '../HikerSelect';
import { addFromLift, liftButtonFor, TAKE_OUT } from '../liftButton';
import { PartyButton } from '../PartyButton';
import { canPlace, place, type Party } from '../selection';
import { hiddenFor, listHikers, toggleHidden } from '../sorting';
import { phoneColumns, sortWords, tileTap } from './layout';
import { LiftPanel } from './LiftPanel';
import { PartyTiles } from './PartyTiles';
import { SortBody, SortDrawer, type SortProps } from './SortDrawer';
import { TAP_A_HIKER } from './words';

const rec = vi.hoisted(() => ({
  all: [] as { type: unknown; props: Record<string, unknown> }[],
}));

// Keeps every element's props as it's made (the handlers included).
function recording(rt: Record<string, unknown>, names: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...rt };
  for (const name of names) {
    const make = rt[name] as
      ((type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => unknown) | undefined;
    if (!make) continue;
    out[name] = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => {
      rec.all.push({ type, props });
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

// Settings and the passes read through useSyncExternalStore: ahead of time, the client's value.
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

/** The phone stage at 852 × 393 with the notch at 59 and the home bar at 21: 868 × 440. */
const phoneFit = (width: number) => ({ scale: 393 / 440, left: 59, top: 0, width, height: 440 });

function render(node: ReactElement, width: number | null = 868) {
  rec.all.length = 0;
  const html = renderToStaticMarkup(
    width === null
      ? node
      : createElement(
          StageContext.Provider,
          { value: phoneFit(width) },
          createElement(StageLayoutContext.Provider, { value: 'phone' }, node),
        ),
  );
  return { html, els: [...rec.all] };
}

type El = (typeof rec.all)[number];
const hosts = (els: readonly El[], tag: string) => els.filter((e) => e.type === tag);
const withProp = (els: readonly El[], prop: string, value?: unknown) =>
  els.filter((e) => (value === undefined ? prop in e.props : e.props[prop] === value));
const press = (e: El | undefined) => {
  expect(e, 'the button').toBeDefined();
  (e!.props.onClick as () => void)();
};

const screen = (remembered: { party: Party; starts: Record<string, string> } | null = null) =>
  createElement(HikerSelect, { remembered, onStart: () => {}, onBack: () => {} });

const party = (...ids: (string | null)[]): Party => [...ids, null, null, null, null].slice(0, 4);

// Rendered ahead of time, the cards' fitted lines can't measure: React says so for each, quietly here.
beforeAll(() => {
  const error = console.error;
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    if (String(args[0]).includes('useLayoutEffect does nothing on the server')) return;
    error(...args);
  });
});

afterEach(() => {
  for (const p of passStore.getSnapshot().list.passes) passStore.remove(p.id);
});

describe('71 section 10.7: Hiker Select on the phone stage', () => {
  it('the columns: 4 at W 868, 3 at W 783 (cards at 0.52, 12 apart)', () => {
    expect(phoneColumns(868)).toBe(4);
    expect(phoneColumns(783)).toBe(3);
    expect(phoneColumns(760)).toBe(3);
    for (const [w, cols] of [
      [868, 4],
      [783, 3],
    ] as const) {
      const { els } = render(screen(), w);
      const list = withProp(els, 'data-near-root').find((e) => e.props['data-layout'] === 'phone');
      expect(list, `the list at ${w}`).toBeDefined();
      expect((list!.props.style as Record<string, unknown>)['--cols']).toBe(cols);
    }
  });

  it('the party tiles: a tap on a picked one lifts it with TAKE OUT; an empty one takes a drop', () => {
    const q = party('mom');
    const { html, els } = render(screen({ party: q, starts: {} }));
    // Mom's tile is a button that lifts her card from her spot.
    const tile = withProp(els, 'data-lift-key', 'spot-0').find((e) => e.type === 'button');
    expect(tile).toBeDefined();
    expect(tileTap(q, 0)).toEqual({ key: 'spot-0', hikerId: 'mom' });
    expect(tileTap(q, 1)).toBeNull();
    // Lifted from her spot, the button is TAKE OUT.
    const b = liftButtonFor(q, 'mom', 'open');
    expect(b).toEqual({ kind: 'out', spot: 0 });
    const out = renderToStaticMarkup(
      createElement(PartyButton, { button: b, minWidth: 0, onAdd: () => {}, onTakeOut: () => {} }),
    );
    expect(out).toContain(TAKE_OUT);
    // The three empty tiles say TAP A HIKER and are the spots' drop targets.
    expect(html.split(TAP_A_HIKER).length - 1).toBe(3);
    for (const i of [1, 2, 3]) {
      const spot = withProp(els, 'data-spot', i).find((e) => e.type === 'div');
      expect(spot?.props['data-drop-id']).toBe('spot');
      expect(spot?.props['data-drop-arg']).toBe(String(i));
    }
    // A card dropped there goes in.
    expect(canPlace(q, 'ellie', 1)).toBe(true);
    expect(place(q, 'ellie', 1)).toEqual(party('mom', 'ellie'));
  });

  it('a tile calls its tap with its spot', () => {
    const onTap = vi.fn();
    const { els } = render(
      createElement(PartyTiles, {
        party: party(null, 'finn'),
        starts: {},
        colors: ['orange', 'blue', 'yellow', 'purple'],
        owned: [],
        onPickColor: () => {},
        dragging: false,
        leaving: null,
        hovered: null,
        dropProps: (i: number) => ({ 'data-drop-id': 'spot', 'data-drop-arg': String(i) }),
        up: undefined,
        swept: null,
        onTap,
      }),
    );
    press(withProp(els, 'data-lift-key', 'spot-1').find((e) => e.type === 'button'));
    expect(onTap).toHaveBeenCalledWith(1);
  });

  it('the lifted panel: a row’s tap picks its path; ADD TO PARTY adds; ✕ puts it back', () => {
    const onPick = vi.fn();
    const onAdd = vi.fn();
    const onClose = vi.fn();
    const q = party('ellie');
    const button = liftButtonFor(q, 'mom', 'open');
    expect(button).toEqual({ kind: 'add', spot: 1 });
    const { html, els } = render(
      createElement(LiftPanel, {
        width: 868,
        hikerId: 'mom',
        picked: undefined,
        canPick: true,
        onPick,
        button,
        onAdd,
        onTakeOut: () => {},
        onTurn: () => {},
        onPaths: () => {},
        onClose,
        ask: null,
        wip: null,
      }),
    );
    expect(html).toContain('PICK A PATH');
    // A row per path; a tap on MBA's picks it.
    const rows = withProp(els, 'data-pick-path').filter((e) => e.type === 'button');
    expect(rows.map((r) => r.props['data-pick-path'])).toEqual([
      'mom-support',
      'mom-merchant',
      'mom-packer',
    ]);
    press(rows[1]);
    expect(onPick).toHaveBeenCalledWith('mom-merchant');
    // ⓘ on each row, named for its path.
    expect(withProp(els, 'aria-label', 'Read MBA')).toHaveLength(1);
    // ADD TO PARTY, then the party has Mom in the first open spot.
    expect(html).toContain('ADD TO PARTY');
    press(withProp(els, 'data-party-button', 'add').find((e) => e.type === 'button'));
    expect(onAdd).toHaveBeenCalledTimes(1);
    const added = addFromLift(q, {}, 'mom', undefined, false);
    expect(added.party).toEqual(party('ellie', 'mom'));
    expect(added.spot).toBe(1);
    // ✕ puts it back.
    press(hosts(els, 'button').find((e) => e.props['aria-label'] === 'Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a Locked or WIP hiker’s panel: rows can’t pick, and the bottom row asks or says why', () => {
    const locked = ROSTER.find((h) => !h.wip && lockOf(h.id, [], false) === 'locked');
    expect(locked).toBeDefined();
    const confirm = vi.fn();
    const { html, els } = render(
      createElement(LiftPanel, {
        width: 868,
        hikerId: locked!.id,
        picked: undefined,
        canPick: false,
        onPick: () => {},
        button: null,
        onAdd: () => {},
        onTakeOut: () => {},
        onTurn: () => {},
        onPaths: null,
        onClose: () => {},
        ask: {
          title: `Unlock ${locked!.name}?`,
          confirm: { label: 'UNLOCK', color: '#2E7D6B', onClick: confirm },
        },
        wip: null,
      }),
    );
    expect(withProp(els, 'data-pick-path').every((e) => e.props.disabled === true)).toBe(true);
    expect(html).toContain(`Unlock ${locked!.name}?`);
    expect(html).not.toContain('ADD TO PARTY');
    press(withProp(els, 'data-ask-confirm').find((e) => e.type === 'button'));
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});

describe('71 section 10.7: the SORT drawer', () => {
  const sortProps = (over: Partial<SortProps> = {}): SortProps => {
    const { categories } = listHikers(ROSTER, { order: 'unlock', group: 'class', perPath: false });
    return {
      order: 'unlock',
      group: 'class',
      perPath: false,
      showLocked: true,
      categories,
      hidden: new Set(),
      onOrder: vi.fn(),
      onGroup: vi.fn(),
      onPerPath: vi.fn(),
      onShowLocked: vi.fn(),
      onToggleRow: vi.fn(),
      onGoRow: vi.fn(),
      ...over,
    };
  };

  it('changing GROUP BY regroups the list and saves to the pass', () => {
    const made = passStore.make({ name: 'Test', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('pass');
    expect(passStore.getSnapshot().active?.select?.group).toBe('none');
    // Grouped by NONE: one grid, and the bar says the order.
    const before = render(screen());
    expect(before.html).toContain(sortWords('none', 'unlock'));
    expect(withProp(before.els, 'data-group').filter((e) => e.type === 'section')).toHaveLength(1);
    // GROUP BY → CLASS in the drawer.
    const body = sortProps({ group: 'none' });
    const drawn = render(createElement(SortBody, body));
    press(withProp(drawn.els, 'data-group-by', 'class').find((e) => e.type === 'button'));
    expect(body.onGroup).toHaveBeenCalledWith('class');
    // The screen's handler for it saves to the pass…
    const drawer = before.els.find((e) => e.type === SortDrawer);
    (drawer!.props.onGroup as SortProps['onGroup'])('class');
    expect(passStore.getSnapshot().active?.select?.group).toBe('class');
    // …and the list comes back in a row per class.
    const after = render(screen());
    const { groups } = listHikers(ROSTER, { order: 'unlock', group: 'class', perPath: false });
    const rows = withProp(after.els, 'data-group').filter((e) => e.type === 'section');
    expect(rows.map((r) => r.props['data-group'])).toEqual(groups.map((g) => g.key));
    expect(after.html).toContain(sortWords('class', 'unlock'));
  });

  it('a row’s name goes to it (and shows it if hidden), then the drawer closes', () => {
    const go = vi.fn();
    const close = vi.fn();
    const props = sortProps({ onGoRow: go });
    const { els } = render(
      createElement(SortDrawer, { ...props, open: true, width: 868, height: 440, onClose: close }),
    );
    const leader = withProp(els, 'data-row', 'leader').find((e) => e.type === 'li');
    expect(leader).toBeDefined();
    const name = hosts(els, 'button').find(
      (e) =>
        typeof e.props.onClick === 'function' &&
        !e.props['aria-label'] &&
        JSON.stringify(e.props.children ?? '').includes('LEADER'),
    );
    press(name);
    expect(go).toHaveBeenCalledWith('leader');
    expect(close).toHaveBeenCalledTimes(1);
    // On the screen, going to a hidden row shows it.
    const made = passStore.make({ name: 'Test', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('pass');
    passStore.setSelect(made.pass.id, { group: 'class', hidden: { class: ['leader'] } });
    const shown = render(screen());
    expect(withProp(shown.els, 'data-group', 'leader')).toHaveLength(0);
    const drawer = shown.els.find((e) => e.type === SortDrawer);
    (drawer!.props.onGoRow as SortProps['onGoRow'])('leader');
    expect(passStore.getSnapshot().active?.select?.hidden).toEqual({ class: [] });
    expect(withProp(render(screen()).els, 'data-group', 'leader').length).toBeGreaterThan(0);
  });

  it('HIDE hides a row, SHOW brings it back, kept per GROUP BY', () => {
    const toggle = vi.fn();
    const { els } = render(createElement(SortBody, sortProps({ onToggleRow: toggle })));
    press(withProp(els, 'aria-label', 'HIDE Leader')[0]);
    expect(toggle).toHaveBeenCalledWith('leader');
    const json = toggleHidden('{}', 'class', 'leader');
    expect([...hiddenFor(json, 'class')]).toEqual(['leader']);
    expect([...hiddenFor(json, 'family')]).toEqual([]);
    const { groups } = listHikers(ROSTER, {
      order: 'unlock',
      group: 'class',
      perPath: false,
      hidden: hiddenFor(json, 'class'),
    });
    expect(groups.some((g) => g.key === 'leader')).toBe(false);
    // Hidden: its button says SHOW.
    const again = render(createElement(SortBody, sortProps({ hidden: hiddenFor(json, 'class') })));
    expect(withProp(again.els, 'aria-label', 'SHOW Leader')).toHaveLength(1);
    // With GROUP BY NONE there are no rows to list.
    expect(render(createElement(SortBody, sortProps({ group: 'none' }))).html).not.toContain(
      'data-row',
    );
  });
});

describe('71 section 10.7: Phone layout OLD', () => {
  it('OLD (or a computer) keeps today’s Hiker Select', () => {
    expect(phoneLayoutOn('new', 'phone')).toBe(true);
    expect(phoneLayoutOn('old', 'phone')).toBe(false);
    expect(phoneLayoutOn('new', 'computer')).toBe(false);
    const today = render(screen(), null);
    expect(today.html).not.toContain('data-layout="phone"');
    expect(today.html).toContain('CHOOSE YOUR HIKERS');
    expect(withProp(today.els, 'data-sort-button')).toHaveLength(0);
    expect(today.els.some((e) => e.type === PartyTiles)).toBe(false);
    // NEW on a phone: the tiles, the bar's SORT and the phone list.
    const phone = render(screen());
    expect(phone.html).toContain('data-layout="phone"');
    expect(withProp(phone.els, 'data-sort-button')).toHaveLength(1);
    expect(phone.els.some((e) => e.type === PartyTiles)).toBe(true);
  });
});
