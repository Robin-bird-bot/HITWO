/**
 * The hike is over (43-phase-12f.md, sections 11 to 13): Summit Reached when
 * the party made it, Hike Abandoned when no one is left who can keep hiking,
 * scored from the hike's tally. The finished hike's record is kept on the
 * device once.
 */
import { useEffect, useMemo } from 'react';
import type { GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import { SummitScreen } from './SummitScreen';
import { recordHike } from './summitPreview';

export function HikeEnd({
  state,
  onNewHike,
  onTitle,
}: {
  state: GameState;
  onNewHike?: (() => void) | undefined;
  onTitle(): void;
}) {
  const score = useMemo(() => hikeScore(state), [state]);
  useEffect(() => recordHike(state, score), [state, score]);
  return (
    <SummitScreen
      state={state}
      card={score}
      abandoned={!state.summit}
      partial={score.partial}
      {...(onNewHike ? { onNewHike } : {})}
      onTitle={onTitle}
    />
  );
}
