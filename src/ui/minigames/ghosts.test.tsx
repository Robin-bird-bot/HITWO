/** The others' hikers on this device's map (96-online-movement-games.md, section 1). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Ghost } from '../../minigames/ghosts';
import { GhostMarks } from './Ghosts';
import source from './Ghosts.tsx?raw';
import hook from './useGhosts.ts?raw';
import { ghostRows } from './ghostNames';
import type { OnlinePlayer } from './onlinePlay';

const player = (seat: number, name: string, color: string): OnlinePlayer => ({
  seat,
  name,
  color,
  hikers: [`h${seat}`],
});
const MOM = player(1, 'Mom', '#c9463d');
const LEAH = player(2, 'Leah', '#4d8fd6');
const draw = (seen: Record<number, Ghost>, players = [MOM, LEAH]) =>
  renderToStaticMarkup(
    <svg>
      <GhostMarks
        players={players}
        seen={seen}
        nameAt={(g) => (g.x < 0 ? null : { x: g.x, y: g.y - 5 })}
        draw={(g, color) => <circle cx={g.x} cy={g.y} r={4} fill={color} />}
      />
    </svg>,
  );

describe('a ghost', () => {
  it('is the game’s hiker in the player’s color at 40%, with their name small over it', () => {
    const html = draw({ 1: { id: 'h1', x: 40, y: 90 } });
    expect(html).toContain('<g opacity="0.4"><circle cx="40" cy="90" r="4" fill="#c9463d">');
    expect(html).toContain('>MOM</text>');
    expect(html).not.toContain('LEAH');
  });

  it('isn’t there between turns, or off the screen', () => {
    expect(draw({})).toBe('<svg><g data-ghosts="0"></g></svg>');
    expect(draw({ 1: { id: 'h1', x: -5, y: 90 } })).toContain('data-ghosts="0"');
  });

  it('changes nothing here: the layer only gets where this hiker is', () => {
    for (const s of [source, hook]) expect(s).not.toMatch(/setGame|mgSfx|playSound/);
  });
});

describe('the names', () => {
  it('go one over another when everyone’s at the start', () => {
    expect(
      ghostRows([
        { x: 20, y: 80 },
        { x: 20, y: 80 },
        { x: 24, y: 80 },
        { x: 90, y: 80 },
      ]),
    ).toEqual([80, 74.5, 69, 80]);
  });
});
