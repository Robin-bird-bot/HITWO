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
import type { TrailPass } from '../../store/passes';
import { PLAYER_COLOR_BY_ID } from '../../content/playerColors';
import { NewStampsWindow } from '../stamps/NewStampsWindow';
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
  const past = active?.record.pastHikes.find((h) => h.seed === state.seed);
  const earned = past?.earned;
  // A daily's bonus (74, section 4.7), kept on its Past Hike: paid now, or why not.
  const daily = past?.daily?.bonus;
  const [before] = useState(() => (active ? passStore.paidBefore(active.id, state.seed) : null));
  return useMemo(
    () =>
      earned ? { earned, ...(before ? { before } : {}), ...(daily ? { daily } : {}) } : undefined,
    [earned, before, daily],
  );
}

/** The hike graph (54, section 9.2) from the hike's history, dated when the screen opened. */
function useGraph(state: GameState) {
  const [ended] = useState(() => new Date().toISOString());
  return useMemo(() => ({ history: state.history ?? [], ended }), [state, ended]);
}

/**
 * The passes whose New stamps! window waits (74, section 3.10): this hike's,
 * player 1's then player 2's in pass and play, each once it has new tiers
 * from a hike it recorded. None in a sandbox.
 */
function useStampWindows(state: GameState) {
  const { active, list } = usePasses();
  const recorded = (p: TrailPass | null | undefined): p is TrailPass =>
    !!p?.stamps.fresh?.length && p.record.pastHikes.some((h) => h.seed === state.seed);
  const coop = state.coop;
  const passes = coop
    ? coop.players.map((pl) => ({
        pass: list.passes.find((p) => p.id === pl.passId),
        player: { name: pl.name, color: PLAYER_COLOR_BY_ID[pl.colorId]?.shade ?? '#2e7d6b' },
      }))
    : [{ pass: active, player: undefined }];
  return passes.filter((w) => recorded(w.pass)) as {
    pass: TrailPass;
    player?: { name: string; color: string };
  }[];
}

/**
 * The end screen's NEW HIKE / TRY AGAIN / MAIN MENU: first each pass's New
 * stamps! window, then where it was going (`going`, set when one is pressed).
 * See stamps marks them all seen. GameScreen draws it beside the end screen,
 * not in it, so on the phone stage it has its own phone layout while the end
 * screen stays in its computer box.
 */
export function HikeEndStamps({
  state,
  going,
  onSeeStamps,
}: {
  state: GameState;
  going: (() => void) | null;
  onSeeStamps?: (() => void) | undefined;
}) {
  const waiting = useStampWindows(state);
  const first = waiting[0];
  useEffect(() => {
    if (going && !first) going();
  }, [going, first]);
  if (!going || !first) return null;
  return (
    <NewStampsWindow
      key={first.pass.id}
      pass={first.pass}
      summit={summitReached(state)}
      {...(first.player ? { player: first.player } : {})}
      onContinue={() => passStore.seenFreshStamps(first.pass.id)}
      onSee={() => {
        for (const w of waiting) passStore.seenFreshStamps(w.pass.id);
        (onSeeStamps ?? going)();
      }}
    />
  );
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
    <>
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
    </>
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
