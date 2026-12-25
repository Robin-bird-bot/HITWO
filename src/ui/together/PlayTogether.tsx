/**
 * Play Together (61-play-together-test.md; 87-online-co-op.md): HOST or JOIN,
 * the lobby, setting the hike up, and the connection test, at
 * `#play-together`, opened from the menu's Multiplayer. It fills the
 * window, not the stage. BACK or Esc on the first screen closes it (the
 * route comes off the address, and the menu is back); elsewhere Esc is a
 * step back (LEAVE, CANCEL, ‹ BACK, OK).
 *
 * Each computer brings its pass: the name, the favorite hiker and the
 * first spot's color, read when it opens. No pass: `Player 1` or
 * `Player 2`, and Finn. Nothing is saved.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerCard } from '../../net/protocol';
import { formatRoomCode } from '../../net/roomCode';
import {
  canStartHike,
  initialSession,
  type Session,
  type SessionAction,
  type SessionState,
} from '../../net/session';
import type { TrailPass } from '../../store/passes';
import { usePasses } from '../app/gameStore';
import { debugEnabled } from '../debug/debugEnabled';
import { openLevelsNow } from '../levels/openLevels';
import type { OnlineHike } from '../online/onlineHike';
import { OnlineSetup } from '../online/OnlineSetup';
import { onlineStore, useOnlineRoom } from '../online/onlineStore';
import { wayBack } from '../online/wayBack';
import { CANNED_DETAILS, cannedState, isCanned, type Canned } from './canned';
import { openAddress, togetherParams, type TogetherParams } from './togetherRoute';
import { cardOf, PRETEND_COLORS, showsTest, unlockedOf } from './togetherState';
import { TogetherScreens } from './TogetherScreens';
import { TogetherTest } from './TogetherTest';
import { CannedTrailhead } from './trailhead/CannedTrailhead';
import { hostSetup } from './trailhead/hostSetup';
import { Trailhead } from './trailhead/Trailhead';

const here = () => (typeof window === 'undefined' ? null : openAddress(window.location));

export function PlayTogether({
  hash,
  onClose,
  onHike,
  onGallery,
}: {
  hash: string;
  onClose(): void;
  /** The host's: an online hike to start (87-online-co-op.md, section 3). */
  onHike(hike: OnlineHike): void;
  /** The lobby's GALLERY: to the Minigame Gallery, with the link still up (88, section 8). */
  onGallery(): void;
}) {
  const params = useMemo(() => togetherParams(hash), [hash]);
  const { active } = usePasses();
  // Read when it opens: switching passes isn't possible from here anyway.
  const [me] = useState(() => cardOf(active));
  const debug = debugEnabled();
  const address = here();
  if (debug && isCanned(params.show)) {
    return (
      <CannedTogether
        show={params.show}
        me={me}
        debug={debug}
        address={address}
        lit={params.hover}
        pass={active}
        details={params.details}
        onClose={onClose}
      />
    );
  }
  return (
    <LiveTogether
      me={me}
      pass={active}
      debug={debug}
      address={address}
      params={params}
      onClose={onClose}
      onHike={onHike}
      onGallery={onGallery}
    />
  );
}

function LiveTogether({
  me,
  pass,
  debug,
  address,
  params,
  onClose,
  onHike,
  onGallery,
}: {
  me: { card: PlayerCard; colors: readonly string[] };
  pass: TrailPass | null;
  debug: boolean;
  address: string | null;
  params: TogetherParams;
  onClose(): void;
  onHike(hike: OnlineHike): void;
  onGallery(): void;
}) {
  const [pretend] = useState(() =>
    debug
      ? {
          colors: PRETEND_COLORS,
          ...(params.quiet !== null ? { quietAfterSec: params.quiet } : {}),
        }
      : null,
  );
  const [unlocked] = useState(() => unlockedOf(pass, debug));
  // The Gallery's own hikers as they are now (the Gallery says when they change).
  const [picks] = useState(() => pass?.record.galleryHikers ?? []);
  const [setup] = useState(() => (pass ? hostSetup(pass, openLevelsNow()) : undefined));
  // The room is the app's (onlineStore.ts): it goes on into the hike when these screens close.
  useEffect(() => {
    onlineStore.open({
      card: me.card,
      colors: me.colors,
      unlocked,
      pass: pass?.id ?? '',
      picks,
      ...(setup ? { setup } : {}),
      pretend,
    });
    return () => onlineStore.release();
  }, [me, unlocked, picks, setup, pretend, pass?.id]);
  const state = useOnlineRoom();
  const session = onlineStore.get();
  if (!state || !session) {
    // The first draw, before the room opens: HOST or JOIN already.
    return (
      <TogetherScreens
        state={initialSession(me.card, me.colors)}
        debug={debug}
        address={address}
        act={() => undefined}
        type={() => undefined}
        onClose={onClose}
      />
    );
  }
  return (
    <LiveRoom
      state={state}
      session={session}
      pass={pass}
      debug={debug}
      address={address}
      params={params}
      onClose={onClose}
      onHike={onHike}
      onGallery={onGallery}
    />
  );
}

function LiveRoom({
  state,
  session,
  pass,
  debug,
  address,
  params,
  onClose,
  onHike,
  onGallery,
}: {
  state: SessionState;
  session: Session;
  pass: TrailPass | null;
  debug: boolean;
  address: string | null;
  params: TogetherParams;
  onClose(): void;
  onHike(hike: OnlineHike): void;
  onGallery(): void;
}) {
  // Esc: a step back; on the first screen, back to the menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Hiker Select has its own Esc; at the Trailhead it only shuts windows
      // (one press too many mustn't close the room: LEAVE does that).
      const at = session.get().screen;
      if (e.key !== 'Escape' || at === 'select' || at === 'lobby') return;
      e.preventDefault();
      if (session.get().screen === 'pick') onClose();
      else session.act('leave');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, onClose]);

  // Testing (§11): straight to the pretend player as it opens…
  const withPretend = debug && params.pretend;
  useEffect(() => {
    if (withPretend) session.act('pretend');
  }, [session, withPretend]);
  // …and into the test the first time the lobby is full.
  const tested = useRef(false);
  const full = state.screen === 'lobby' && state.role === 'host' && canStartHike(state);
  useEffect(() => {
    if (!params.test || !full || tested.current) return;
    tested.current = true;
    session.act('start');
  }, [params.test, full, session]);

  // JOIN fills in the code of the hike this pass was in today (87, section 7).
  const act = useCallback(
    (a: SessionAction) => {
      session.act(a);
      const code = a === 'join' && pass ? wayBack(pass.id) : null;
      if (code) session.type(formatRoomCode(code));
    },
    [session, pass],
  );

  const camp = onlineStore.camp();
  if (state.screen === 'select') {
    return <OnlineSetup state={state} session={session} pass={pass} onHike={onHike} />;
  }
  return (
    <TogetherScreens
      state={state}
      debug={debug}
      address={address}
      act={act}
      type={session.type}
      onClose={onClose}
      trailhead={(box) =>
        camp && (
          <Trailhead
            state={state}
            camp={camp}
            pass={pass}
            box={box}
            act={act}
            onBoard={session.board}
            onColor={session.color}
            onPass={session.pass}
            onGallery={onGallery}
          />
        )
      }
      test={
        showsTest(state) ? (
          <TogetherTest
            state={state}
            link={session}
            live={state.screen === 'test'}
            numbersOpen={params.numbers}
            onLeave={() => session.act('leave')}
          />
        ) : undefined
      }
    />
  );
}

/** `show=…`: one screen as it looks, with made-up players and no link (canned.ts). */
function CannedTogether({
  show,
  me,
  debug,
  address,
  lit,
  details,
  pass,
  onClose,
}: {
  show: Canned;
  me: { card: PlayerCard; colors: readonly string[] };
  debug: boolean;
  address: string | null;
  /** HOST or JOIN's lit half (`hover=`). */
  lit: 'host' | 'join' | null;
  /** The Details panel open (`details=1`). */
  details: boolean;
  pass: TrailPass | null;
  onClose(): void;
}) {
  const state = cannedState(show, me.card, me.colors);
  const [typed, setTyped] = useState(state.typed);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <TogetherScreens
      state={{ ...state, typed }}
      debug={debug}
      address={address}
      hover={lit}
      cannedDetails={{ ...CANNED_DETAILS, open: details }}
      act={() => undefined}
      type={setTyped}
      onClose={onClose}
      trailhead={(box) => <CannedTrailhead state={state} pass={pass} box={box} />}
    />
  );
}
