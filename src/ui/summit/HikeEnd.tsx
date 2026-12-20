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
import { useEffect, useMemo, useState } from 'react';
import { summitReached, type GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import type { PastBlackDiamond } from '../../store/pastHikes';
import { busyGuard, recoveredIn } from '../app/busyMarker';
import { gameStore, passStore, usePasses } from '../app/gameStore';
import type { CapsOnBoard } from './CapsEarned';
import { SafeBoard } from './SafeBoard';
import { SummitBoundary } from './SummitBoundary';
import { summitViewOf, summitWords } from './summitParty';
import {
  previewCard,
  previewEarned,
  previewHistory,
  recordHike,
  type SummitPreview,
} from './summitPreview';
import { SummitScreen } from './SummitScreen';
import styles from './SummitScreen.module.css';
import { OPENED_TOAST } from '../levels/howHard';

interface EndProps {
  state: GameState;
  onNewHike?: (() => void) | undefined;
  onTitle(): void;
}

export function HikeEnd({ levelOpened = false, ...props }: EndProps & { levelOpened?: boolean }) {
  const toast = levelOpened && <LevelOpenedToast />;
  return (
    <SummitBoundary
      fallback={
        <>
          <SafeHikeEnd {...props} />
          {toast}
        </>
      }
    >
      <HikeEndScreen {...props} />
      {toast}
    </SummitBoundary>
  );
}

/** After the first summit on Hard (54-game-text.md): Black Diamond is open. */
function LevelOpenedToast() {
  return (
    <div className={styles.opened} role="status">
      <span className={styles.openedMark} aria-hidden="true">
        ◆
      </span>
      <span>
        <b>{OPENED_TOAST.title}</b>
        <small>{OPENED_TOAST.line}</small>
      </span>
    </div>
  );
}

/**
 * A Black Diamond hike's board as its pass kept it (54, section 7.2): the
 * best before this hike and NEW BEST. None in a sandbox.
 */
function useBlackDiamondRecord(state: GameState): PastBlackDiamond | undefined {
  const { active } = usePasses();
  if (state.difficulty !== 'blackDiamond') return undefined;
  return active?.record.pastHikes.find((h) => h.seed === state.seed)?.blackDiamond;
}

/**
 * The golden and prismatic caps the hike paid its pass (55, section 9.2), as
 * its Past Hike kept them, and the pass's caps before, when it paid this
 * launch (the caps fly to the wallet then). None in a sandbox.
 */
function useCaps(state: GameState): CapsOnBoard | undefined {
  const { active } = usePasses();
  const earned = active?.record.pastHikes.find((h) => h.seed === state.seed)?.earned;
  const [before] = useState(() => (active ? passStore.paidBefore(active.id, state.seed) : null));
  return useMemo(
    () => (earned ? { earned, ...(before ? { before } : {}) } : undefined),
    [earned, before],
  );
}

/** The hike graph (54, section 9.2) from the hike's history, dated when the screen opened. */
function useGraph(state: GameState) {
  const [ended] = useState(() => new Date().toISOString());
  return useMemo(() => ({ history: state.history ?? [], ended }), [state, ended]);
}

function HikeEndScreen({ state, onNewHike, onTitle }: EndProps) {
  const score = useMemo(() => hikeScore(state), [state]);
  const record = useBlackDiamondRecord(state);
  const view = useMemo(() => summitViewOf(state, state.day, record), [state, record]);
  const graph = useGraph(state);
  const caps = useCaps(state);
  useEffect(() => recordHike(state, score), [state, score]);
  // The crash guard (68-hike-lag-and-crashes.md, section 5): this end closed the game last time.
  const [pickedUp] = useState(
    () => !!recoveredIn(busyGuard.recovered(), ['summit'], gameStore.where()),
  );
  return (
    <SummitScreen
      guarded
      pickedUp={pickedUp}
      caps={caps}
      view={view}
      card={score}
      abandoned={!summitReached(state)}
      partial={score.partial}
      {...(onNewHike ? { onNewHike } : {})}
      onTitle={onTitle}
      graph={graph}
    />
  );
}

/** The safe board for a finished hike: still scored, and still kept. */
function SafeHikeEnd({ state, onNewHike, onTitle }: EndProps) {
  const abandoned = !summitReached(state);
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
  const record = useBlackDiamondRecord(state);
  const view = summitViewOf(state, state.day, record);
  const graph = useGraph(state);
  const caps = useCaps(state);
  const { title, sub, difficulty } = summitWords(view, abandoned);
  return (
    <SafeBoard
      caps={caps}
      card={score}
      blackDiamond={view.blackDiamond}
      abandoned={abandoned}
      title={title}
      sub={sub}
      difficulty={difficulty}
      partial={score?.partial}
      onNewHike={onNewHike}
      onTitle={onTitle}
      graph={graph}
      party={view.party}
      coop={view.blackDiamond ? undefined : view.coop}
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
  // The graph with this hike's history, or sample data (debug).
  const [ended] = useState(() => new Date().toISOString());
  const graph = useMemo(
    () => ({ history: previewHistory(state, preview), ended }),
    [state, preview, ended],
  );
  // What it would pay, flying to the pass's caps as they are (nothing is paid).
  const { active } = usePasses();
  const [before] = useState(() => active?.caps ?? { gold: 0, prism: 0 });
  const caps = useMemo(
    () => ({ earned: previewEarned(state, preview), before }),
    [state, preview, before],
  );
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
          graph={graph}
          party={view.party}
          caps={caps}
          coop={view.coop}
        />
      }
    >
      <SummitScreen
        view={view}
        card={card}
        abandoned={preview.abandoned}
        caps={caps}
        onTitle={onClose}
        onClose={onClose}
        graph={graph}
      />
    </SummitBoundary>
  );
}
