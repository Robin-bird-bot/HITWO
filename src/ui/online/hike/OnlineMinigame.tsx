/**
 * A challenge's minigame in an online hike (87-online-co-op.md, section 4.4;
 * 88-minigames-online.md, section 1). Every device has the same frame from
 * the host (`net/mg.ts`):
 *
 * - **The pop-up:** each player fills Prepare from their own hikers and
 *   presses READY; it starts once everyone who plays has. SKIP IT passes
 *   everyone, as it does alone.
 * - **Practice** (94-practice-postcards-and-version.md, section 2.5): the demo
 *   plays it on this device alone, with the hikers this player would have in
 *   the real game; it takes their READY back first, and closes if the game
 *   starts without them. The others can WATCH it on their own TrailMate
 *   (97-co-op-changes.md, section 4): that changes nothing for anyone.
 * - **The game:** its own way (`TogetherGame`): everyone at once, or in one
 *   game. One whose way isn't built yet is played one player at a time, on
 *   their own device, while the others see `{NAME} IS PLAYING`. A player
 *   who's gone has the game's bot play for them, on the host's screen.
 * - **The end screen** is everyone's together, and waits for everyone's
 *   CONTINUE. Then the host gives the hike its result, once.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { audio, sfx } from '../../../audio/engine';
import { useTmHum } from '../../../audio/useTmHum';
import { MUSIC_LAYER, useMusic } from '../../../audio/useMusic';
import { BALANCE } from '../../../config/balance';
import type { MinigameChallenge } from '../../../content/minigameChallenges';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import { endInfo } from '../../../minigames/catalog';
import type { MinigameMods } from '../../../minigames/customMods';
import { passFailResult } from '../../../minigames/lineup';
import { hasBot } from '../../../minigames/online';
import { mergeResults } from '../../../minigames/mergeResults';
import {
  emptySlot,
  fillSlot,
  freeKeys,
  spend,
  type Packs,
  type Spent,
} from '../../../minigames/prepare';
import type { MinigameHiker, MinigameResult, MinigameSettings } from '../../../minigames/types';
import { allIn, allSeen, turnNow, turnOf } from '../../../net/mg';
import { useIsPhone } from '../../app/device';
import { useBusy } from '../../app/busyMarker';
import type { ClockIntro } from '../../minigames/AbundanceClock';
import { ChallengePopup } from '../../minigames/ChallengePopup';
import { CoopSeats } from '../../minigames/coopGames/coopSeats';
import { DemoContext } from '../../minigames/demo';
import { DemoRunner } from '../../minigames/DemoRunner';
import { EndScreen, type ChangesByHiker } from '../../minigames/EndScreen';
import { boxInFlow, NO_SLOT, useFlowSettings } from '../../minigames/flowSettings';
import { gpsTurned, type Rect } from '../../minigames/gpsLayout';
import { flowSteps, stopFor, type FlowStage, type SideButtons } from '../../minigames/gpsStop';
import { HikerToken } from '../../minigames/HikerToken';
import flowStyles from '../../minigames/MinigameFlow.module.css';
import { PartyGps, type DemoPractice } from '../../minigames/PartyGps';
import { PhoneGameLayer } from '../../minigames/phone';
import type { OnlinePlayer } from '../../minigames/onlinePlay';
import { PlayStage, type PlayPractice } from '../../minigames/PlayStage';
import {
  BACK,
  EXIT,
  othersReady,
  practiceLabel,
  RESTART,
  type PracticePeer,
} from '../../minigames/practiceWords';
import { usePractice, type PracticeLimit } from '../../minigames/usePractice';
import { useStage } from '../../stage/StageContext';
import { isPlaying, resultLate, waitingFor } from '../onlineWords';
import { READY } from '../onlineSelect';
import { onlineStore } from '../onlineStore';
import { CornerStrip, WatchTag } from './CornerStrip';
import { botInfo, mgSeed, oneTeam, useFrame, type MgRoom } from './mgFrame';
import { withPlayers } from '../../../minigames/popups/together';
import { PracticeFeed, type Feed } from '../../minigames/fed';
import { PracticePeers } from '../../minigames/PracticePeers';
import { PixelScreen } from '../../minigames/PixelScreen';
import type { NamedPlayer } from '../../minigames/gpsStop';
import { createFeedOut } from '../../../minigames/practiceFeed';
import { useNoKeys, useWatchers, useWatchPractice } from './practiceWatch';
import { useSayPractice } from './practicing';
import { useSeatMarks } from './seatMarks';
import { TogetherGame } from './TogetherGame';
import styles from './onlineHike.module.css';

const G = BALANCE.minigames.gps;

export function OnlineMinigame({
  room,
  challenge,
  hikers,
  settings,
  mods,
  away,
  host,
  lightDemo,
  straight,
  onFinish,
  changesFor,
  onPlaying,
  practices,
  peers,
  friends,
}: {
  /** Who's in it: the hike's players, or the Gallery's friends. */
  room: MgRoom;
  challenge: MinigameChallenge;
  hikers: readonly MinigameHiker[];
  settings: MinigameSettings;
  mods?: MinigameMods;
  /** The seats whose link is lost. */
  away: readonly number[];
  host: boolean;
  lightDemo?: 'still' | 'off';
  /** The Woods Monster: straight into his Dodge, with the Abundance as his clock (84, section 3). */
  straight?: ClockIntro;
  /** The host's: everyone has pressed CONTINUE. */
  onFinish(result: MinigameResult, spent: readonly Spent[], skipped: boolean): void;
  changesFor?(result: MinigameResult, spent: readonly Spent[], skipped: boolean): ChangesByHiker;
  onPlaying?(playing: boolean): void;
  /** The Gallery with friends: nothing's saved, and anyone can stop it for everyone. */
  friends?: { onStop(): void; backLabel: string };
  /** A hike's challenge: how often this player can practice it first (94, section 2). */
  practices?: PracticeLimit;
  /** A hike's: who else is practicing, whose practice this player watches, and watching another (97, section 4). */
  peers?: {
    practicing: readonly number[];
    watching: number | null;
    onWatch(seat: number | null): void;
  };
}) {
  const fit = useStage();
  const phone = useIsPhone();
  const layout = gpsTurned(fit.scale < G.phoneBelowScale);
  const { me, hike } = room;
  const frame = useFrame(hike);
  const nameOf = (seat: number) => room.players[seat]?.name ?? '';
  const seed = mgSeed(frame.id, room.seed);
  const ids = hikers.map((h) => h.id);
  const { info, popup, base, cards, slots, packs, prepared, skip } = useFlowSettings({
    challenge,
    settings,
    hikers,
    fills: frame.fills,
    seed,
    mods,
  });
  // The pop-up says how they play it together.
  const said = useMemo(
    () =>
      popup && info && hike
        ? withPlayers(popup, info, hike.turns, (seat) => room.players[seat]?.name ?? '')
        : popup,
    [popup, info, hike, room.players],
  );
  // Prepare offers only this player's own hikers' things.
  const mine = useMemo(() => {
    const seat = hike?.turns.find((t) => t.seat === me);
    return new Set(seat?.hikers ?? []);
  }, [hike, me]);
  const myPacks: Packs = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(packs).map(([id, p]) => [
          id,
          mine.has(id) ? p : { resources: {}, items: [] },
        ]),
      ),
    [packs, mine],
  );

  // A practice has the hikers this device would have in the real game: this player's own where
  // each plays theirs, everyone's where they share one. In a co-op game this player is their
  // own first hiker, and bots play the other places.
  const own = hikers.filter((h) => mine.has(h.id));
  const practiceHikers = frame.mode === 'one' ? hikers : own;
  const practiceSettings: MinigameSettings = {
    ...prepared,
    hikers: [...own, ...practiceHikers.filter((h) => !mine.has(h.id))].map((h) => h.id),
  };

  // ── Where this device's TrailMate is ──
  // Back in a hike whose game is on: straight to it.
  const [stage, setStage] = useState<FlowStage>(() =>
    straight || frame.turns ? 'playing' : 'popup',
  );
  const [moved, setMoved] = useState(false);
  const [slot, setSlot] = useState<Rect | null>(null);
  const slotRef = useCallback((el: HTMLDivElement | null) => {
    if (el) setSlot(boxInFlow(el));
  }, []);
  // Practice: this device's alone. A player who isn't in the game has none.
  const practice = usePractice(friends || straight || !mine.size ? undefined : practices, seed);
  const practicing = !!practice.on;
  useSayPractice(frame.id, practicing);
  const { close: closePractice } = practice;
  // What's on this practice's screen, for whoever watches.
  const practiceN = practice.on?.n ?? 0;
  const feedOut = useMemo(
    () =>
      practiceN
        ? createFeedOut(practiceN, {
            seed: practice.seed,
            settings: practiceSettings,
            hikers: practiceHikers.map((h) => h.id),
          })
        : null,
    // One for each practice: what it was made with stays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [practiceN],
  );
  const watcherSeats = useWatchers(frame.id, me, feedOut);
  // Someone else's, on this TrailMate.
  const watching = practicing ? null : (peers?.watching ?? null);
  const theirs = useWatchPractice(frame.id, watching);
  const onWatch = peers?.onWatch;
  const stopWatching = useCallback(() => {
    onWatch?.(null);
    setStage(flowSteps(phone).end);
  }, [onWatch, phone, setStage]);
  const theyStopped = watching !== null && !peers?.practicing.includes(watching);
  const opensWatch = watching !== null && !theyStopped && stage === 'popup' && !frame.turns;
  useEffect(() => {
    if (!opensWatch) return;
    const t = window.setTimeout(() => {
      setMoved(true);
      setStage(flowSteps(phone).play);
      sfx('chal.start');
    }, 0);
    return () => window.clearTimeout(t);
  }, [opensWatch, phone]);
  const watchCut = watching !== null && !!frame.turns;
  useEffect(() => {
    if (!watchCut && !theyStopped) return;
    const t = window.setTimeout(
      () => {
        if (!watchCut) {
          stopWatching();
          return;
        }
        onWatch?.(null);
        setStage('popup');
      },
      watchCut ? BALANCE.online.minigames.watchPractice.startingMs : 0,
    );
    return () => window.clearTimeout(t);
  }, [watchCut, theyStopped, stopWatching, onWatch]);
  useNoKeys(watching !== null && stage === 'playing');
  // The game (or SKIP IT) started without this player: back to what everyone sees.
  const cutShort = practicing && !!frame.turns;
  useEffect(() => {
    if (!cutShort) return;
    const t = window.setTimeout(() => {
      closePractice();
      setStage('popup');
    }, 0);
    return () => window.clearTimeout(t);
  }, [cutShort, closePractice]);
  const startedNow = !!frame.turns && !skip && !practicing && watching === null;
  useEffect(() => {
    if (!startedNow || stage !== 'popup') return;
    const steps = flowSteps(phone);
    const t = window.setTimeout(() => {
      setMoved(true);
      setStage(steps.play);
      sfx('chal.start');
    }, 0);
    return () => window.clearTimeout(t);
  }, [startedNow, stage, phone]);
  // The host has only just opened the hike again: this game starts over for everyone.
  const startsOver =
    !straight &&
    !frame.turns &&
    !practicing &&
    watching === null &&
    stage !== 'popup' &&
    stage !== 'returning';
  useEffect(() => {
    if (!startsOver) return;
    const t = window.setTimeout(() => setStage('popup'), 0);
    return () => window.clearTimeout(t);
  }, [startsOver]);
  useEffect(() => {
    if (stage !== 'turning') return;
    const t = window.setTimeout(() => setStage('playing'), flowSteps(phone).playingAfterMs);
    return () => window.clearTimeout(t);
  }, [stage, phone]);
  // A practice's EXIT: the TrailMate turns back to the pop-up.
  useEffect(() => {
    if (stage !== 'returning') return;
    const t = window.setTimeout(() => setStage('popup'), flowSteps(phone).popupAfterMs);
    return () => window.clearTimeout(t);
  }, [stage, phone]);

  // The Woods Monster has no pop-up: everyone's ready as he's let in.
  const autoReady = !!straight && !frame.turns && mine.size > 0 && !frame.ready.includes(me);
  useEffect(() => {
    if (!autoReady) return;
    const go = () => onlineStore.mg({ k: 'ready', on: true });
    go();
    const t = window.setInterval(go, 2000);
    return () => window.clearInterval(t);
  }, [autoReady, frame.id]);

  // ── A game everyone's in at once ──
  const together = frame.mode !== 'queue';
  const players = useMemo<OnlinePlayer[]>(
    () =>
      (frame.turns ?? []).map((t) => ({
        seat: t.seat,
        name: nameOf(t.seat),
        color: playerColor(room.players[t.seat]!.colorId).shade,
        light: playerColor(room.players[t.seat]!.colorId).light,
        hikers: t.hikers,
      })),
    // Who plays never changes mid-game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [frame.turns],
  );
  const { out } = room;
  const goneSeats = useMemo(() => [...new Set([...away, ...out])].sort(), [away, out]);
  const [upSeat, setUpSeat] = useState<number | null>(null);
  const marks = useSeatMarks(frame, frame.mode === 'each' && !!frame.turns);

  // ── Whose go it is ──
  const now = turnNow(frame);
  const turn = now >= 0 ? frame.turns![now]! : null;
  const myGo = !!turn && turn.seat === me;
  const sendResult = (result: MinigameResult, late = false) => {
    onlineStore.mg({ k: 'result', turn: now, result, ...(late ? { late: true } : {}) });
  };
  // SKIP IT: everyone passes without playing, and the host says so.
  const skipped = host && skip && !!turn;
  useEffect(() => {
    if (!skipped || !turn) return;
    const who = frame.mode === 'one' ? frame.line : turn.hikers;
    onlineStore.mg({ k: 'result', turn: now, result: passFailResult(who, () => true) });
  }, [skipped, turn, now, frame.mode, frame.line]);
  // A player who's gone for a while: the host's bot plays their hikers.
  const gone = !!turn && !myGo && (away.includes(turn.seat) || out.includes(turn.seat));
  const [botFor, setBotFor] = useState<number | null>(null);
  useEffect(() => {
    if (!host || !gone || skip || together) return;
    const t = window.setTimeout(() => setBotFor(now), BALANCE.online.minigames.lateSec * 1000);
    return () => window.clearTimeout(t);
  }, [host, gone, skip, together, now]);
  // Back before the bot is through: the game is theirs again.
  const bot = host && gone && botFor === now;

  const waiting = (hike?.turns ?? [])
    .filter((t) => t.seat !== me && !frame.ready.includes(t.seat))
    .map((t) => nameOf(t.seat));

  // ── The end ──
  const over = allIn(frame);
  const result = useMemo(
    () => (over ? mergeResults(frame.results.flatMap((r) => (r ? [r] : []))) : null),
    [over, frame.results],
  );
  const spent = useMemo(
    () => spend(packs, slots, frame.fills, freeKeys(frame.fills, challenge.free?.count ?? 0)).spent,
    [packs, slots, frame.fills, challenge.free],
  );
  const changes = useMemo(
    () => (result ? changesFor?.(result, spent, skip) : undefined),
    // Once, as it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [result],
  );
  const everyone = !!hike && allSeen(frame, hike);
  const finished = useRef(false);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  });
  useEffect(() => {
    if (!host || !everyone || !result || finished.current) return;
    finished.current = true;
    finishRef.current(result, spent, skip);
  }, [host, everyone, result, spent, skip]);

  // ── Around the game, as in the flow on one device ──
  useEffect(() => {
    if (stage !== 'playing') return;
    const { minigameDuck, minigameFadeSec } = BALANCE.audio.ambience;
    audio.duck('ambience', 'minigame', minigameDuck, minigameFadeSec);
    return () => audio.duck('ambience', 'minigame', 1, minigameFadeSec);
  }, [stage]);
  const turned = stage === 'turning' || stage === 'playing';
  const onPlayingRef = useRef(onPlaying);
  useEffect(() => {
    onPlayingRef.current = onPlaying;
  });
  useEffect(() => {
    onPlayingRef.current?.(turned);
  }, [turned]);
  useEffect(() => () => onPlayingRef.current?.(false), []);
  useBusy('minigame', !friends, { again: stage });
  useTmHum(stage === 'popup');
  useMusic(
    {
      place: 'minigame',
      game: challenge.minigame,
      tier: challenge.tier,
      ...(base.animal === 'monster' ? { boss: true } : {}),
    },
    MUSIC_LAYER.window,
  );

  /** One player's hikers, as a team of their own: they share a color, so they count together. */
  const go = useMemo(() => {
    if (!turn) return null;
    const own = hikers.filter((h) => turn.hikers.includes(h.id));
    return {
      own,
      teams: oneTeam(room, turn.seat, turn.hikers),
    };
    // Who plays never changes mid-game: a new hike state alone must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, hikers]);
  const end = info ? endInfo(info, prepared) : null;
  // This player has tapped: it says who hasn't.
  const unseen = (frame.seen.includes(me) ? (hike?.here ?? []) : [])
    .filter((p) => !frame.seen.includes(p))
    .map((p) => nameOf(p));
  const late = frame.late.map((i) => nameOf(frame.turns?.[i]?.seat ?? 0));
  const game =
    stage !== 'playing' || !info || skip ? null : result && end ? (
      <>
        <EndScreen
          key="end"
          result={result}
          hikers={result.order!.flatMap((id) => hikers.filter((h) => h.id === id))}
          subtitle={end.subtitle}
          thing={end.thing}
          seed={seed}
          {...(changes ? { changes } : {})}
          waiting={unseen.length ? waitingFor(unseen) : null}
          pressed={(hike?.here ?? []).map((p) => ({
            name: nameOf(p),
            color: playerColor(room.players[p]!.colorId).shade,
            done: frame.seen.includes(p),
          }))}
          onContinue={() => onlineStore.mg({ k: 'seen' })}
        />
        {late.length > 0 && <p className={styles.lateLine}>{resultLate(late[0]!)}</p>}
      </>
    ) : together ? (
      <TogetherGame
        key={frame.id}
        room={room}
        frame={frame}
        info={info}
        settings={prepared}
        hikers={hikers}
        players={players}
        me={me}
        host={host}
        away={goneSeats}
        marks={marks}
        {...(straight ? { straight } : {})}
        unready={waiting}
        onUp={setUpSeat}
      />
    ) : myGo && go ? (
      <PlayStage
        key={`go-${now}`}
        info={info}
        settings={prepared}
        hikers={go.own}
        coop={go.teams}
        seed={mgSeed(frame.id, room.seed, now)}
        {...(straight ? { intro: straight } : {})}
        onDone={(r) => sendResult(r)}
        onEnd={(r) => sendResult(r)}
      />
    ) : bot && go ? (
      <DemoContext.Provider value={hasBot(info.id)}>
        <PlayStage
          key={`bot-${now}`}
          info={hasBot(info.id) ? botInfo(info) : info}
          settings={prepared}
          hikers={go.own}
          coop={go.teams}
          seed={mgSeed(frame.id, room.seed, now)}
          onDone={(r) => sendResult(r, hasBot(info.id))}
          onEnd={(r) => sendResult(r, hasBot(info.id))}
        />
      </DemoContext.Provider>
    ) : turn && go ? (
      <Playing name={nameOf(turn.seat)} color={room.players[turn.seat]!.colorId} hikers={go.own} />
    ) : null;

  const demo =
    lightDemo === 'off' ? null : (
      // A co-op game's demo has the real players' places (89, section 2).
      <CoopSeats.Provider value={hike?.turns ?? null}>
        <DemoRunner
          gameId={challenge.minigame}
          settings={prepared}
          hikers={hikers}
          still={skip || lightDemo === 'still'}
        />
      </CoopSeats.Provider>
    );
  const amReady = frame.ready.includes(me);
  const startPractice = () => {
    if (stage !== 'popup' || frame.turns || skip || !practice.open()) return;
    // Practicing isn't READY: that goes back first.
    if (amReady) onlineStore.mg({ k: 'ready', on: false });
    const steps = flowSteps(phone);
    setMoved(true);
    setStage(steps.play);
    sfx('chal.start');
  };
  const exitPractice = () => {
    practice.close();
    setStage(flowSteps(phone).end);
  };
  const demoPractice: DemoPractice | undefined =
    practice.has && info && demo && !skip && !frame.turns
      ? { label: practiceLabel(info.name), left: practice.left, onStart: startPractice }
      : undefined;
  // The other players, while this one practices or watches (97, section 4.1).
  const named = (seat: number): NamedPlayer => ({
    name: nameOf(seat),
    color: playerColor(room.players[seat]!.colorId).shade,
  });
  const others: PracticePeer[] =
    peers && !frame.turns
      ? (hike?.turns ?? [])
          .filter((t) => t.seat !== me)
          .map((t) => ({
            ...named(t.seat),
            state: frame.ready.includes(t.seat)
              ? 'ready'
              : peers.practicing.includes(t.seat)
                ? 'practicing'
                : 'choosing',
          }))
      : [];
  // Once a practice: everyone else is READY.
  const allReady = practicing && othersReady(others);
  const chimed = useRef(false);
  useEffect(() => {
    if (!practicing) chimed.current = false;
    else if (allReady && !chimed.current) {
      chimed.current = true;
      sfx('cond.cured');
    }
  }, [practicing, allReady]);
  // RESTART and EXIT, from Line up to its end screen, which has its own two buttons (94, section 2.2).
  // Watching someone else's, only BACK.
  const says =
    watching !== null
      ? { watching: named(watching), starting: watchCut }
      : { watchers: watcherSeats.map(named) };
  const sides: SideButtons | undefined =
    stage !== 'playing'
      ? undefined
      : watching !== null
        ? { top: null, bottom: { label: BACK, onPress: stopWatching }, left: null, says }
        : practice.on && !practice.on.over
          ? {
              top: { label: RESTART, onPress: practice.canRestart ? practice.again : null },
              bottom: { label: EXIT, onPress: exitPractice, glow: allReady },
              left: practice.left,
              says,
            }
          : undefined;
  const feed = useMemo<Feed | null>(
    () => (feedOut ? { out: feedOut } : theirs ? { seen: theirs.feed } : null),
    [feedOut, theirs],
  );
  const watched$ = theirs?.up ?? null;
  const watchStage =
    watching !== null && info ? (
      <>
        {watched$ && (
          <PlayStage
            key={`watch-${watched$.run}`}
            info={info}
            settings={watched$.open.settings}
            hikers={watched$.open.hikers.flatMap((id) => hikers.filter((h) => h.id === id))}
            seed={watched$.open.seed}
            practice={{ ...ONLY_WATCHING, seats: hike?.turns, says }}
            onDone={() => {}}
          />
        )}
        {!watched$ && <PixelScreen>{null}</PixelScreen>}
        {/* Nothing here plays it. */}
        <div className={styles.watchCover} data-watching="" />
      </>
    ) : null;
  const practiceStage =
    practice.on && info && !frame.turns ? (
      <PlayStage
        key={`practice-${practice.on.n}`}
        info={info}
        settings={practiceSettings}
        hikers={practiceHikers}
        seed={practice.seed}
        practice={{
          left: practice.left,
          order: practice.on.order,
          sitting: practice.on.sitting,
          seats: hike?.turns,
          onLined: practice.lined,
          onBegan: practice.began,
          onOver: practice.over,
          onAgain: practice.canRestart ? practice.again : null,
          onBack: exitPractice,
          says,
        }}
        onDone={() => {}}
      />
    ) : null;
  // A practice's screen, this player's or the one they watch, with the others at its top right.
  const practiced = (practiceStage ?? watchStage) && (
    <PracticeFeed.Provider value={feed}>
      {practiceStage ?? watchStage}
      {!phone && <PracticePeers peers={others} />}
    </PracticeFeed.Provider>
  );
  // In the corner: how the others are doing while everyone plays at once (its own screen
  // says so once this player's done), or who this player watches.
  const on = stage === 'playing' && frame.goAt !== null && !result;
  const watched = upSeat === null || upSeat === me ? null : players.find((p) => p.seat === upSeat);
  const corner =
    practiced && stage === 'playing' ? (
      phone && <PracticePeers peers={others} beside />
    ) : on && frame.mode === 'one' && watched ? (
      <WatchTag player={watched} phone={phone} />
    ) : on && frame.mode === 'each' && frame.results[turnOf(frame, me)] === null ? (
      <CornerStrip
        players={players.filter((p) => p.seat !== me)}
        marks={marks}
        nameOf={(id) => hikers.find((h) => h.id === id)?.name ?? ''}
        phone={phone}
      />
    ) : null;
  // SKIP IT's result is read in the pop-up, like one device's.
  const popupResult = skip && result ? result : undefined;
  return (
    <div className={flowStyles.flow} data-flow-root="" style={{ '--dim': G.dim } as CSSProperties}>
      {straight ? (
        <div className={flowStyles.straight} />
      ) : (
        <ChallengePopup
          challenge={challenge}
          info={info}
          popup={said}
          base={base}
          settings={prepared}
          hikers={hikers}
          cards={cards}
          slots={slots}
          fills={frame.fills}
          packs={myPacks}
          onFill={(key, tile, effect, target) => {
            const s = slots.find((x) => x.key === key);
            if (!s) return;
            sfx('chal.prepareSlot');
            const next = fillSlot(frame.fills, s, tile, effect, ids, target);
            onlineStore.mg({ k: 'fill', slot: key, fill: next[key] ?? null });
          }}
          onEmpty={(key) => {
            sfx('chal.prepareRemove');
            const next = emptySlot(frame.fills, key);
            onlineStore.mg({ k: 'fill', slot: key, fill: next[key] ?? null });
          }}
          skip={skip}
          result={stage === 'popup' ? popupResult : undefined}
          dimmed={stage !== 'popup'}
          gpsSlotRef={slotRef}
          ready={
            mine.size
              ? { label: READY, pressed: amReady, off: false }
              : { label: waitingFor(waiting), pressed: false, off: true }
          }
          onStart={() => onlineStore.mg({ k: 'ready', on: !amReady })}
          onContinue={() => onlineStore.mg({ k: 'seen' })}
          {...(friends ? { onBack: friends.onStop, backLabel: friends.backLabel } : {})}
          {...(phone ? { demo: stage === 'popup' ? demo : null, practice: demoPractice } : {})}
        />
      )}
      {phone && turned && (
        <PhoneGameLayer
          corner={corner}
          {...stopFor(!!friends, stage, friends?.onStop)}
          sides={sides}
        >
          {practiced ?? game}
        </PhoneGameLayer>
      )}
      {!phone && (slot || straight) && (
        <PartyGps
          turned={turned}
          slot={slot ?? NO_SLOT}
          layout={layout}
          mode={stage === 'playing' ? 'game' : 'demo'}
          showContent={(stage === 'popup' && !!demo) || stage === 'playing'}
          moved={moved}
          playing={stage === 'playing'}
          skipped={skip}
          {...stopFor(!!friends, stage, friends?.onStop)}
          sides={sides}
          practice={stage === 'popup' ? demoPractice : undefined}
          content={stage === 'playing' ? (practiced ?? game) : demo}
        />
      )}
      {!phone && corner}
    </div>
  );
}

/** Someone else's practice: nothing in it is this player's to do. */
const ONLY_WATCHING: PlayPractice = {
  left: null,
  order: null,
  sitting: [],
  onLined: () => {},
  onBegan: () => {},
  onOver: () => {},
  onAgain: null,
  onBack: () => {},
};

/** Another player's go: `MOM IS PLAYING`, with their hikers. */
function Playing({
  name,
  color,
  hikers,
}: {
  name: string;
  color: PlayerColorId;
  hikers: readonly MinigameHiker[];
}) {
  return (
    <div
      className={styles.playing}
      role="status"
      style={{ '--c': playerColor(color).shade } as CSSProperties}
    >
      <div className={styles.playingHikers}>
        {hikers.map((h) => (
          <HikerToken key={h.id} hiker={h} size={120} />
        ))}
      </div>
      <p>{isPlaying(name)}</p>
    </div>
  );
}
