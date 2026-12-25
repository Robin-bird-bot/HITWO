/** Line up with jobs, in a co-op game (89-co-op-games.md, section 2). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { placesOf } from '../../minigames/coopGames/frame';
import { minigameHiker } from '../../minigames/hikers';
import { JOBS_LINE, LineUpJobs } from './LineUpJobs';

const JOBS = ['UP AND DOWN', 'LEFT AND RIGHT'];
const players = [
  { seat: 0, hikers: ['wyatt', 'finn'] },
  { seat: 1, hikers: ['mom'] },
];
const places = placesOf(
  ['mom', 'wyatt', 'finn'].map((id) => minigameHiker(id)),
  players,
);
const markup = (props: Partial<Parameters<typeof LineUpJobs>[0]> = {}) =>
  renderToStaticMarkup(
    <LineUpJobs places={places} jobs={JOBS} onSwap={() => {}} onGo={() => {}} {...props} />,
  );

describe('Line up with jobs', () => {
  it('a row for each player, the jobs by place in line', () => {
    const html = markup();
    expect(html).toContain(JOBS_LINE);
    expect(html).toContain('1: Mom, UP AND DOWN');
    expect(html).toContain('2: Wyatt, LEFT AND RIGHT');
    expect(html.match(/data-hiker-row/g)).toHaveLength(2);
    expect(html).toContain('>GO<');
  });

  it('online only their own row is theirs to move, and GO says who it waits for', () => {
    const html = markup({ mine: 0, waiting: 'WAITING FOR MOM' });
    expect(html.match(/data-theirs/g)).toHaveLength(1);
    expect(html).toContain('WAITING FOR MOM');
    expect(html).not.toContain('>GO<');
  });
});
