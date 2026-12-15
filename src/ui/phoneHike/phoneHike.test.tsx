/**
 * The hike's phone layout rendered ahead of time (70-phone-hike.md, sections
 * 3–7; words in 70-game-text.md): the drawers open with their exact header
 * words and render nothing shut; the turn card, the strip, the party chip,
 * the trail log's book; and the menu's body without Reset window layout.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine';
import { MenuBody } from '../panels/TopBar';
import { Drawer } from './Drawer';
import { BagHeader, DetailsHeader, LogBody, LogHeader, MenuHeader } from './DrawerBodies';
import { PartyStrip } from './PartyStrip';
import { LogButton, MenuSquare, PartyChip } from './TopRow';
import { MapToolButtons } from './BottomRow';
import { bottomRow } from './layout';
import { createCameraStore } from '../map/cameraStore';
import { TurnCard } from './TurnCard';

// Device settings read through useSyncExternalStore: ahead of time, use the client's value.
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

const html = (node: ReactNode) => renderToStaticMarkup(createElement('div', null, node));
const BOX = { left: 468, top: 0, width: 400, height: 368 };
const noop = () => {};

function drawer(open: boolean, header: ReactNode, side: 'left' | 'right' = 'right') {
  return html(
    <Drawer open={open} side={side} box={BOX} bleed label="Test" header={header} onClose={noop}>
      <p>inside</p>
    </Drawer>,
  );
}

describe('the drawers (sections 5–7)', () => {
  const state = fixtureGame();
  const ash = state.hikers[0]!;

  it('shut, a drawer renders nothing', () => {
    expect(drawer(false, <MenuHeader />)).toBe('<div></div>');
  });

  it('the bag drawer: `{NAME}’S TURN`, the phase, ✕ `Close`', () => {
    const out = drawer(true, <BagHeader state={state} hiker={ash} />);
    expect(out).toContain('ASH’S TURN');
    expect(out).toContain('>Morning<');
    expect(out).toContain('aria-label="Close"');
    expect(out).toContain('role="dialog"');
    expect(out).toContain('data-phone-drawer');
    expect(out).toContain('inside');
    // Slides from the right: its paper reaches the screen's edge there.
    expect(out).toContain('data-side="right"');
    expect(out).toContain('data-bleed');
  });

  it('the details drawer: the name, the injury diamonds, in the party color', () => {
    const out = html(
      <Drawer
        open
        side="left"
        box={{ left: 130, top: 8, width: 404, height: 424 }}
        label="Ash’s details"
        ribbon="#e07a3a"
        header={<DetailsHeader state={state} hiker={ash} />}
        onClose={noop}
      >
        <p>inside</p>
      </Drawer>,
    );
    expect(out).toContain('>ASH<');
    expect(out).toContain('Injuries: 0 of');
    expect(out).toContain('data-ribbon');
    expect(out).toContain('data-side="left"');
  });

  it('the trail log drawer: `TRAIL LOG` and `{n} NEW`', () => {
    const out = drawer(true, <LogHeader unread={6} />);
    expect(out).toContain('TRAIL LOG');
    expect(out).toContain('6 NEW');
    expect(drawer(true, <LogHeader unread={0} />)).not.toContain('NEW');
  });

  it('the menu drawer: `MENU`', () => {
    expect(drawer(true, <MenuHeader />)).toContain('>MENU<');
  });

  it('the log’s entries: headings for the day and phase, a face where one hiker is named', () => {
    const lines = [
      { id: 1, text: 'Day 1 · Morning', tone: 'phase' as const },
      { id: 2, text: 'Ash moved.', tone: 'move' as const, hikerId: 'ash' },
      { id: 3, text: 'Clear skies.', tone: 'rest' as const },
    ];
    const out = html(<LogBody state={state} lines={lines} />);
    expect(out).toContain('Day 1 · Morning');
    expect(out).toContain('Ash moved.');
    // One face (Ash's), and an empty spot for the line about no one.
    expect(out.match(/data-none/g)?.length).toBe(1);
  });
});

describe('the menu drawer’s body (section 7)', () => {
  it('has no Reset window layout on the phone, as a computer’s menu does', () => {
    const phone = html(<MenuBody onTitle={noop} onClose={noop} phone />);
    const computer = html(<MenuBody onTitle={noop} onClose={noop} />);
    expect(phone).not.toContain('Reset window layout');
    expect(computer).toContain('Reset window layout');
    expect(phone).toContain('Main menu');
    expect(phone).toContain('SETTINGS');
    expect(phone).toContain('data-phone');
  });
});

describe('the turn card (section 5)', () => {
  const state = fixtureGame();
  const ash = state.hikers[0]!;

  it('no hiker: `TAP A HIKER`', () => {
    expect(html(<TurnCard state={state} hiker={null} bagOpen={false} onOpen={noop} />)).toContain(
      'TAP A HIKER',
    );
  });

  it('the selected hiker: their name, `MORNING TURN`, `Open {name}’s bag`, the bag and resources', () => {
    const out = html(<TurnCard state={state} hiker={ash} bagOpen={false} onOpen={noop} />);
    expect(out).toContain('>ASH<');
    expect(out).toContain('MORNING TURN');
    expect(out).toContain('aria-label="Open Ash’s bag"');
    expect(out).toMatch(/0\/\d/);
    // While the drawer is shut, things flown to the bag land here.
    expect(out).toContain(`data-pack-of="${ash.id}"`);
    expect(out).toContain('data-pack="bag"');
    expect(out).toContain('data-pack="resources"');
  });

  it('with the bag drawer open, they land in the drawer instead', () => {
    const out = html(<TurnCard state={state} hiker={ash} bagOpen onOpen={noop} />);
    expect(out).not.toContain('data-pack-of');
  });

  it('a hiker who is out: their status', () => {
    const out = html(
      <TurnCard
        state={state}
        hiker={{ ...ash, status: 'passedOut' }}
        bagOpen={false}
        onOpen={noop}
      />,
    );
    expect(out).toContain('PASSED OUT');
    expect(out).not.toContain('MORNING TURN');
  });
});

describe('the party strip (section 4)', () => {
  const strip = (state: GameState, selectedId: string | null = null) =>
    html(<PartyStrip state={state} selectedId={selectedId} onTap={noop} onHold={noop} />);

  it('a tile per hiker, each a drop target with the tutorial’s names', () => {
    const state = fixtureGame();
    const out = strip(state, 'ash');
    for (const h of state.hikers) {
      expect(out).toContain(`data-frame="${h.id}"`);
      expect(out).toContain(`data-tut="frame-${h.id}"`);
      expect(out).toContain(`data-tut="energy-${h.id}"`);
      expect(out).toContain(`data-tut="appetite-${h.id}"`);
      expect(out).toContain(`data-tut="morale-${h.id}"`);
    }
    expect(out).toContain('data-tut="party-frames"');
    expect(out).toContain('data-drop-id="hiker"');
    expect(out.match(/data-selected/g)?.length).toBe(1);
    // Up to 4: 68 tall, the portrait 56, no scrolling.
    expect(out).toContain('--tile:68px');
    expect(out).toContain('--pic:56px');
    expect(out).not.toContain('data-scrolls');
  });

  it('acted: a ✓; out: a ribbon (`PASSED OUT`, `LEFT`, `CHECKED IN`)', () => {
    const state = fixtureGame();
    const hikers = state.hikers.map((h, i) =>
      i === 0
        ? { ...h, acted: true }
        : i === 1
          ? { ...h, status: 'passedOut' as const }
          : i === 2
            ? { ...h, status: 'abandoned' as const }
            : { ...h, status: 'checkedIn' as const },
    );
    const out = strip({ ...state, hikers });
    expect(out).toContain('data-acted');
    expect(out).toContain('(has acted)');
    expect(out).toContain('>PASSED OUT<');
    expect(out).toContain('>LEFT<');
    expect(out).toContain('>CHECKED IN<');
  });

  it('9 hikers: the strip scrolls, tiles 48 tall', () => {
    const state = fixtureGame();
    const hikers = Array.from({ length: 9 }, (_, i) => ({
      ...state.hikers[i % 4]!,
      id: `h${i}`,
    }));
    const out = strip({ ...state, hikers });
    expect(out).toContain('data-scrolls');
    expect(out).toContain('--tile:48px');
  });
});

describe('the top row (section 3)', () => {
  it('the party chip: `PARTY`, `{n} OF {m} ACTED`, the tutorial’s party-level', () => {
    const state = fixtureGame();
    const out = html(<PartyChip state={state} onOpen={noop} />);
    expect(out).toContain('PARTY');
    expect(out).toContain('0 OF 4 ACTED');
    expect(out).toContain('data-tut="party-level"');
  });

  it('the trail log’s book: `Trail log, {n} new`, with the count on its badge', () => {
    const out = html(<LogButton unread={3} open={false} onOpen={noop} />);
    expect(out).toContain('aria-label="Trail log, 3 new"');
    expect(out).toContain('>3<');
    expect(html(<LogButton unread={0} open={false} onOpen={noop} />)).toContain(
      'aria-label="Trail log, 0 new"',
    );
  });

  it('☰: `Menu`, the tutorial’s menu-button', () => {
    const out = html(<MenuSquare open={false} onOpen={noop} />);
    expect(out).toContain('aria-label="Menu"');
    expect(out).toContain('data-tut="menu-button"');
  });
});

describe('the map tools (section 3)', () => {
  it('the toolbar is the tools’ own box, so the tutorial’s map-tools highlight fits them', () => {
    const lefts = bottomRow(868).tools;
    const tools = {
      store: createCameraStore({ x: 0, y: 0, zoom: 1 }),
      bounds: { minX: 0, minY: 0, maxX: 1000, maxY: 1000 },
      onCamera: noop,
      onCenter: noop,
      routes: false,
      onRoutes: noop,
    };
    const B = BALANCE.phone.hike.bottom;
    const out = html(<MapToolButtons {...tools} legend={() => null} lefts={lefts} />);
    const first = lefts[0]!;
    const width = lefts[2]! + B.toolWidth - first;
    expect(out).toContain(
      `data-tut="map-tools" role="toolbar" aria-label="Map tools" style="left:${first}px;top:${B.rowTop}px;width:${width}px"`,
    );
    // The tools sit in it from its left.
    expect(out).toContain('style="left:0"');
    expect(out).toContain(`style="left:${lefts[1]! - first}px"`);
    expect(width).toBe(3 * B.toolWidth + 2 * (B.toolsStep - B.toolWidth));
  });
});
