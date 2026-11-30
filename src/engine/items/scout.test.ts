import { describe, expect, it } from 'vitest';
import { validateAction } from '../applyAction';
import { besideTileIds, lineBetween } from '../map';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { rolledTier } from '../challenges/pick';
import { makeItem } from './make';

/** Puts a tool in Ash's bag; returns its uid. */
function tool(s: GameState, itemId: string, quality: 1 | 2 | 3 | 4 | 5 = 3): string {
  const item = makeItem(s, itemId, { quality });
  hiker(s, 'ash').inventory.bag.push(item);
  return item.uid;
}

const use = (itemUid: string, choice?: string): Action => ({
  type: 'useItem',
  hikerId: 'ash',
  itemUid,
  targetId: 'ash',
  ...(choice ? { choice } : {}),
});

/** Challenges on, everyone on the trailhead. */
const game = (seed = 3) => fixtureGame({ seed, challenges: true });

describe('quiet tiles', () => {
  it('a quiet tile opens nothing when someone lands there', () => {
    let s = game();
    s.section.tiles.L!.quiet = true;
    s = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(s.challenge).toBeUndefined();
  });
});

describe('scanning', () => {
  it('Scanner: a tile connected by a line holds a card or not', () => {
    let s = game();
    s.section.tiles.L!.quiet = true;
    s = run(s, use(tool(s, 'scanner'), 'M'), use(tool(s, 'scanner'), 'L'));
    expect(s.section.tiles.M?.scan).toEqual({ has: true });
    expect(s.section.tiles.L?.scan).toEqual({ has: false });
    expect(validateAction(s, use(tool(s, 'scanner'), 'C'))).toBe(
      'Pick a tile connected to this one by a line.',
    );
  });

  it('Trail Camera (was the Security Camera): looks at an adjacent challenge, and it opens on landing', () => {
    let s = game();
    s = run(s, use(tool(s, 'securityCamera'), 'M'));
    const picked = s.section.tiles.M?.revealedCard;
    expect(picked?.cardId).toBeTruthy();
    expect(picked?.hidden).toBeUndefined();
    s = run(s, { type: 'move', hikerId: 'ash', toTileId: 'M' });
    expect(s.challenge?.cardId).toBe(picked?.cardId);
  });

  it('Radar Scanner and Minesweeper: the tiles around, counted', () => {
    let s = game();
    s = run(s, use(tool(s, 'minesweeper')));
    const event = s.log.findLast((e) => e.kind === 'scouted');
    expect(event?.kind === 'scouted' && event.tileIds.length).toBeGreaterThan(0);
    const counts = event?.kind === 'scouted' ? event.counts : undefined;
    const total = (counts?.challenge ?? 0) + (counts?.opportunity ?? 0) + (counts?.trial ?? 0);
    expect(total).toBe(event?.kind === 'scouted' ? event.tileIds.length : -1);

    let t = game();
    t = run(t, use(tool(t, 'radarScanner')));
    const swept = t.log.findLast((e) => e.kind === 'scouted');
    for (const id of swept?.kind === 'scouted' ? swept.tileIds : []) {
      expect(t.section.tiles[id]?.scan?.has).toBe(true);
    }
  });

  it('Linescan: every challenge in a row is revealed', () => {
    let s = game();
    s = run(s, use(tool(s, 'linescan'), 'M'));
    const event = s.log.findLast((e) => e.kind === 'scouted');
    expect(event).toMatchObject({ row: 1 });
    expect(event?.kind === 'scouted' && [...event.tileIds].sort()).toEqual(['L', 'M', 'R']);
    for (const id of ['L', 'M', 'R']) {
      const t = s.section.tiles[id];
      if (t?.revealedCard) expect(t.revealedCard.hidden, id).toBeUndefined();
      else expect(t?.scan, id).toEqual({ has: false });
    }
  });
});

describe('looking and revealing', () => {
  it('Binoculars: 3 challenges it could be, the real one among them (2 at Quality 5)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let s = game(seed);
      s = run(s, use(tool(s, 'binoculars'), 'M'));
      const tile = s.section.tiles.M!;
      if (!tile.guess) {
        // No challenge there: it says so.
        expect(tile.scan).toEqual({ has: false });
        continue;
      }
      expect(tile.guess).toHaveLength(3);
      expect(new Set(tile.guess).size).toBe(3);
      expect(tile.guess).toContain(tile.revealedCard?.cardId);
      // The card itself stays hidden.
      expect(tile.revealedCard?.hidden).toBe(true);
      expect(validateAction(s, use(tool(s, 'binoculars'), 'M'))).toBe(
        'Binoculars already looked there.',
      );
      let t = game(seed);
      t = run(t, use(tool(t, 'binoculars', 5), 'M'));
      expect(t.section.tiles.M?.guess).toHaveLength(2);
    }
  });

  it('a Camera reveals the challenge and the nodes', () => {
    let s = game();
    s.section.tiles.M!.nodes = [{ type: 'river', revealed: false }];
    s = run(s, use(tool(s, 'camera'), 'M'));
    expect(s.section.tiles.M?.nodes[0]?.revealed).toBe(true);
    expect(validateAction(s, use(tool(s, 'securityCamera'), 'M'))).toMatch(
      /Its card is already showing|Someone has already been there/,
    );
  });

  it('a Drone Camera reveals a tile and every tile around it', () => {
    let s = game();
    s = run(s, use(tool(s, 'droneCamera'), 'M'));
    const event = s.log.findLast((e) => e.kind === 'scouted');
    const ids = event?.kind === 'scouted' ? event.tileIds : [];
    expect(ids).toContain('M');
    // Every tile around M nobody has reached is in it.
    for (const id of besideTileIds(s.section, 'M')) {
      const t = s.section.tiles[id];
      if (t && !t.visited && t.kind === 'normal') expect(ids, id).toContain(id);
    }
    for (const id of ids) {
      const t = s.section.tiles[id];
      if (t?.revealedCard) expect(t.revealedCard.hidden, id).toBeUndefined();
    }
  });

  it('a Telescope reaches any tile nobody has been to, and shows a picked card', () => {
    let s = game();
    s = run(s, use(tool(s, 'binoculars'), 'M'));
    place(s, 'ash', 'L');
    s.section.tiles.L!.visited = true;
    s = run(s, use(tool(s, 'telescope'), 'R'), use(tool(s, 'telescope'), 'M'));
    expect(s.section.tiles.M?.revealedCard?.hidden).toBeUndefined();
    expect(validateAction(s, use(tool(s, 'telescope'), 'L'))).toBe('Pick a tile on the trail.');
  });
});

describe('changing the trail', () => {
  it('Paver: a line one step better; Paved stays Paved', () => {
    let s = game();
    s = run(s, use(tool(s, 'paver'), 'M'));
    expect(lineBetween(s.section, 'T', 'M')?.kind).toBe('normal');
    expect(validateAction(s, use(tool(s, 'paver'), 'R'))).toBe('That line is already Paved.');
  });

  it('Trampoline: hop beside, no line needed, no Appetite, no action', () => {
    let s = fixtureGame();
    s = run(s, use(tool(s, 'trampoline'), 'R'));
    expect(hiker(s, 'ash')).toMatchObject({ tileId: 'R', acted: false });
    expect(hiker(s, 'ash').stats.appetite).toBe(10);
  });

  it('Fire Flower: the card there is gone', () => {
    let s = game();
    s = run(s, use(tool(s, 'fireFlower'), 'L'));
    expect(s.section.tiles.L?.quiet).toBe(true);
    s = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(s.challenge).toBeUndefined();
  });

  it('Poo Bag: a tier lower, not below Tier I', () => {
    let s = game();
    const L = s.section.tiles.L!;
    L.tierBonus = 1 - rolledTier(s, L);
    expect(validateAction(s, use(tool(s, 'pooBag'), 'L'))).toBe(
      'The challenge there is already Tier I.',
    );
    L.tierBonus = 2 - rolledTier(s, L);
    const bonus = L.tierBonus;
    s = run(s, use(tool(s, 'pooBag'), 'L'));
    expect(s.section.tiles.L?.tierBonus).toBe(bonus - 1);
  });

  it('nothing to do on a tile someone has been to', () => {
    const s = game();
    s.section.tiles.L!.visited = true;
    expect(validateAction(s, use(tool(s, 'scanner'), 'L'))).toBe('Someone has already been there.');
  });
});
