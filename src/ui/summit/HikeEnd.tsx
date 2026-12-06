/**
 * The hike is over (43-phase-12f.md, sections 11 to 13): Summit Reached when
 * the party made it, Hike Abandoned when no one is left who can keep hiking,
 * scored from the hike's tally. The finished hike's record is kept on the
 * device once.
 *
 * It can't lose a score (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 1.5): if the screen throws while rendering, the safe board shows
 * the same score, and the hike is still kept.
 */
import { useEffect, useMemo } from 'react';
import type { GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import { SafeBoard } from './SafeBoard';
import { SummitBoundary } from './SummitBoundary';
import { summitViewOf, summitWords } from './summitParty';
import { previewCard, recordHike, type SummitPreview } from './summitPreview';
import { SummitScreen } from './SummitScreen';

interface EndProps {
  state: GameState;
  onNewHike?: (() => void) | undefined;
  onTitle(): void;
}

export function HikeEnd(props: EndProps) {
  return (
    <SummitBoundary fallback={<SafeHikeEnd {...props} />}>
      <HikeEndScreen {...props} />
    </SummitBoundary>
  );
}

function HikeEndScreen({ state, onNewHike, onTitle }: EndProps) {
  const score = useMemo(() => hikeScore(state), [state]);
  const view = useMemo(() => summitViewOf(state), [state]);
  useEffect(() => recordHike(state, score), [state, score]);
  return (
    <SummitScreen
      view={view}
      card={score}
      abandoned={!state.summit}
      partial={score.partial}
      {...(onNewHike ? { onNewHike } : {})}
      onTitle={onTitle}
    />
  );
}

/** The safe board for a finished hike: still scored, and still kept. */
function SafeHikeEnd({ state, onNewHike, onTitle }: EndProps) {
  const abandoned = !state.summit;
  const score = useMemo(() => {
    try {
      return hikeScore(state);
    } catch {
      return null;
    }
  }, [state]);
  useEffect(() => {
    if (score) recordHike(state, score);
  }, [state, score]);
  const { title, sub, difficulty } = summitWords(summitViewOf(state), abandoned);
  return (
    <SafeBoard
      card={score}
      abandoned={abandoned}
      title={title}
      sub={sub}
      difficulty={difficulty}
      partial={score?.partial}
      onNewHike={onNewHike}
      onTitle={onTitle}
    />
  );
}

/** Debug: the panel's end screens over the hike, with the same safe board. */
export function PreviewEnd({
  state,
  preview,
  onClose,
}: {
  state: GameState;
  preview: SummitPreview;
  onClose(): void;
}) {
  const { card, day } = previewCard(state, preview);
  const view = summitViewOf(state, day);
  const { title, sub, difficulty } = summitWords(view, preview.abandoned);
  return (
    <SummitBoundary
      fallback={
        <SafeBoard
          card={card}
          abandoned={preview.abandoned}
          title={title}
          sub={sub}
          difficulty={difficulty}
          onTitle={onClose}
          onClose={onClose}
        />
      }
    >
      <SummitScreen
        view={view}
        card={card}
        abandoned={preview.abandoned}
        onTitle={onClose}
        onClose={onClose}
      />
    </SummitBoundary>
  );
}
