/** Line up's STATION | CAMERAS (docs/design/96-online-movement-games.md, section 3.1). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MgFrame } from '../../net/mg';
import { LineUp } from './LineUp';
import { LineUpRoles } from './LineUpRoles';

const PLAYERS = [
  { seat: 0, name: 'Wyatt', color: '#d8623a' },
  { seat: 1, name: 'Mom', color: '#4a8fd8' },
  { seat: 2, name: 'Finn', color: '#7fc29b' },
];
const box = (roles: MgFrame['roles'], me = 0, n = 2) =>
  renderToStaticMarkup(
    <LineUpRoles players={PLAYERS.slice(0, n)} me={me} roles={roles} onPick={() => {}} />,
  );
/** Each row's picks: which side is pressed, and whether it can be changed. */
const rows = (html: string) =>
  html
    .split('role="group"')
    .slice(1)
    .map((row) =>
      [...row.matchAll(/<button[^>]*>/g)]
        .map(
          ([b]) =>
            (b.includes('aria-pressed="true"') ? 'X' : '-') + (b.includes('disabled') ? '' : '*'),
        )
        .join(' '),
    );

describe('who goes in', () => {
  it('everyone starts in the station, and changes only their own', () => {
    expect(rows(box({}))).toEqual(['X* -*', 'X -']);
    expect(rows(box({}, 1))).toEqual(['X -', 'X* -*']);
    expect(rows(box({ 1: 'cameras' }, 0, 3))).toEqual(['X* -*', '- X', 'X -']);
    expect(box({})).toContain('ONE PLAYER CAN WATCH THE CAMERAS.');
  });

  it('it’s in the shared Line up only when the game asks', () => {
    const hikers = ['ash', 'birch'].map((id) => ({ id, name: id, color: '#fff', art: 'x' }));
    const line = {
      order: ['ash', 'birch'],
      mine: new Set(['ash']),
      onPlace() {},
      waiting: null,
    };
    const draw = (roles: boolean) =>
      renderToStaticMarkup(
        <LineUp
          hikers={hikers}
          shared={{
            ...line,
            ...(roles
              ? { roles: { players: PLAYERS.slice(0, 2), me: 0, roles: {}, onPick() {} } }
              : {}),
          }}
          onGo={() => {}}
        />,
      );
    expect(draw(true)).toContain('WHO GOES IN?');
    expect(draw(false)).not.toContain('WHO GOES IN?');
  });
});
