import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { addWipHiker, NEW_HIKER } from '../../content/wipHiker.testkit';
import { PathsContext } from '../hikers/pathsContext';
import { HikerCard } from '../hikers/HikerCard';
import { PathsWindow } from './PathsWindow';

const noop = () => {};

describe('the Paths window (41-phase-12d.md, section 2)', () => {
  const html = (hikerId: string) =>
    renderToStaticMarkup(
      createElement(PathsWindow, {
        hikerId,
        order: ['wyatt', 'finn', 'mom'],
        onShow: noop,
        onClose: noop,
      }),
    );

  it('shows the hiker’s card and their 3 paths, look only: no points, nothing to learn', () => {
    const out = html('finn');
    expect(out).toContain('Finn’s Skill Trails');
    expect(out).toContain('Look only: points are spent on the hike, at night.');
    for (const name of [
      'Leader Path',
      'Follower Path',
      'Scavenger Path',
      'Leash Puller',
      'Copydog',
    ])
      expect(out).toContain(name);
    // Gates show the party level each step waits for.
    expect(out).toContain('PARTY LEVEL');
    expect(out).not.toMatch(/\d PTS?</);
    expect(out).not.toContain('LEARN ');
    expect(out).toContain('CLOSE');
  });

  it('← and → name the previous and next hiker in the list’s order, wrapping around', () => {
    const out = html('wyatt');
    expect(out).toContain('Previous hiker: Mom');
    expect(out).toContain('Next hiker: Finn');
  });

  it('a card shows PATHS only for a designed hiker, inside the select screen', () => {
    const inSelect = (hikerId: string) =>
      renderToStaticMarkup(
        createElement(
          PathsContext.Provider,
          { value: { open: noop } },
          createElement(HikerCard, { hikerId }),
        ),
      );
    expect(inSelect('finn')).toContain('PATHS');
    addWipHiker();
    expect(inSelect(NEW_HIKER)).not.toContain('PATHS');
  });
});
