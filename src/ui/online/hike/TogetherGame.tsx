/**
 * What the turned GPS plays when a game's way is built (88-minigames-online.md,
 * section 1), on this player's device:
 *
 * - **Everyone at once** (`each`: live and side by side): this player lines
 *   up their own hikers and waits for the others; it starts for everyone at
 *   once; they play their own hikers, and send the result. Then they see who's
 *   still playing. A player who's gone, or whose result comes late, has the
 *   game's bot play for them on the host's screen.
 * - **Everyone in one game** (`one`: watched): one line for all, where each
 *   player moves their own hikers. The game has every hiker; the one who's up
 *   is played on their player's device, and drawn live on the others. The
 *   host's copy gives the result.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { placesOf, playedAlone } from '../../../minigames/coopGames/frame';
import { needsLineUp } from '../../../minigames/lineup';
import { hasBot, showsPointers, wayOf } from '../../../minigames/online';
import {
  isOpportunityGame,
  type MinigameHiker,
  type MinigameInfo,
  type MinigameResult,
  type MinigameSettings,
} from '../../../minigames/types';
import { turnOf, type MgFrame } from '../../../net/mg';
import type { ClockIntro } from '../../minigames/AbundanceClock';
import { DemoContext } from '../../minigames/demo';
import { LineUp } from '../../minigames/LineUp';
import { LineUpJobs } from '../../minigames/LineUpJobs';
import { OnlinePlay, type OnlinePlayContext, type OnlinePlayer } from '../../minigames/onlinePlay';
import { PixelScreen } from '../../minigames/PixelScreen';
import { PlayStage } from '../../minigames/PlayStage';
import { beforeGameMs } from '../../minigames/startTogether';
import { isPlaying, waitingFor } from '../onlineWords';
import { onlineStore, useHostUp } from '../onlineStore';
import { MarkedFace } from './CornerStrip';
import { goneSeats, lateTurn, type LateClock } from './late';
import { botInfo, mgSeed, oneTeam, playSeed, type MgRoom } from './mgFrame';
import type { SeatMarks } from './seatMarks';
import ui from '../../minigames/gpsUi.module.css';
import styles from './onlineGame.module.css';

/** What this device owes the host is said again until it's heard (ms): a message can go missing as a link drops. */
const AGAIN_MS = 1500;

const send: OnlinePlayContext['send'] = (kind, data) => onlineStore.live(kind, data);
const hear: OnlinePlayContext['hear'] = (fn) => onlineStore.onLive(fn);

export function TogetherGame({
  room,
  frame,
  info,
  settings,
  hikers,
  players,
  me,
  host,
  away,
  marks,
  straight,
  unready,
  onUp,
}: {
  room: MgRoom;
  frame: MgFrame;
  info: MinigameInfo;
  /** With Prepare's. */
  settings: MinigameSettings;
  /** Everyone's in the game. */
  hikers: readonly MinigameHiker[];
  /** Who has hikers in it, in seat order. */
  players: readonly OnlinePlayer[];
  me: number;
  host: boolean;
  /** The seats whose players are gone. */
  away: readonly number[];
  marks: SeatMarks;
  straight?: ClockIntro;
  /** Before anyone knows who plays (the Woods Monster): who it's waiting for. */
  unready: readonly string[];
  /** One game for all: the seat of the hiker who's up. */
  onUp(seat: number | null): void;
}) {
  const one = frame.mode === 'one';
  const mine = turnOf(frame, me);
  const byId = (id: string) => hikers.find((h) => h.id === id);
  const team = (ids: readonly string[]) => ids.flatMap((id) => byId(id) ?? []);
  const startAt = frame.goAt;
  const clock = useLateClock(frame, away, host, wayOf(info) === 'live');

  // ── Line up ──
  const own = useMemo(() => players.find((p) => p.seat === me)?.hikers ?? [], [players, me]);
  const lines =
    !straight &&
    !!info.lineUp &&
    needsLineUp(one ? frame.line.length : own.length) &&
    !playedAlone(info, settings, players);
  // Everyone at once: this player's own line. (Back in a game that's on, it's as it was.)
  // The Woods Monster's screen is up before the host has said who plays, so nothing's kept till then.
  const amSet = frame.set.includes(me);
  const [back] = useState(() => startAt !== null || amSet);
  const [line, setLined] = useState<readonly string[] | null>(null);
  const lined = line ?? (lines && !back ? null : own);
  // Their game's up and their line's done: said until the host has it.
  const saySet = !one && mine >= 0 && !!lined && !amSet && startAt === null;
  useEffect(() => {
    if (!saySet) return;
    onlineStore.mg({ k: 'set' });
    const t = window.setInterval(() => onlineStore.mg({ k: 'set' }), AGAIN_MS);
    return () => window.clearInterval(t);
  }, [saySet]);
  // One game for all, with nobody to line up.
  const setNow = one && !lines && mine >= 0 && !amSet && startAt === null;
  useEffect(() => {
    if (setNow) onlineStore.mg({ k: 'set' });
  }, [setNow]);
  const waits = players
    .filter((p) => p.seat !== me && !frame.set.includes(p.seat) && !away.includes(p.seat))
    .map((p) => p.name);

  // ── The result, sent until the host has it ──
  const [done, setDone] = useState<{ turn: number; result: MinigameResult; late: boolean } | null>(
    null,
  );
  const owed = done && frame.results[done.turn] === null ? done : null;
  useEffect(() => {
    if (!owed) return;
    const say = () =>
      onlineStore.mg({
        k: 'result',
        turn: owed.turn,
        result: owed.result,
        ...(owed.late ? { late: true } : {}),
      });
    say();
    const t = window.setInterval(say, AGAIN_MS);
    return () => window.clearInterval(t);
  }, [owed]);

  // ── What the game hears of the others ──
  const hostUp = useHostUp();
  const gone = useMemo(() => goneSeats(clock, clock.now), [clock]);
  const [up, setUp] = useState<string | undefined>(undefined);
  const before = beforeGameMs(info, straight);
  const [late] = useState(() => startAt !== null && Date.now() > startAt + before);
  const ctx = useMemo<OnlinePlayContext | null>(() => {
    if (frame.mode === 'queue' || startAt === null) return null;
    const seatOf = (id: string) => players.find((p) => p.hikers.includes(id))?.seat;
    return {
      mode: frame.mode,
      me,
      host,
      players,
      roles: frame.roles,
      gone: away,
      late,
      oneMap: wayOf(info) === 'ghost',
      pointers: showsPointers(info),
      runsAt: startAt + before,
      plays: (id) => {
        const seat = seatOf(id);
        if (seat === undefined || !hostUp) return false;
        return seat === me || (host && gone.includes(seat));
      },
      send,
      hear,
      up: setUp,
    };
  }, [frame.mode, frame.roles, startAt, players, me, away, late, before, hostUp, host, gone, info]);

  const upSeat = players.find((p) => up !== undefined && p.hikers.includes(up))?.seat ?? null;
  const onUpRef = useRef(onUp);
  useEffect(() => {
    onUpRef.current = onUp;
  });
  useEffect(() => onUpRef.current(upSeat), [upSeat]);

  // ── The screen ──
  if (one) {
    // A co-op game's jobs go by place in line (89-co-op-games.md, section 2).
    if (startAt === null && lines && info.jobs) {
      const places = placesOf(team(frame.line), players);
      return (
        <LineUpJobs
          places={places}
          jobs={info.jobs(places.length)}
          mine={me}
          waiting={amSet || mine < 0 ? waitingFor(waits) : null}
          onSwap={(_, to) => onlineStore.mg({ k: 'job', to })}
          onGo={() => onlineStore.mg({ k: 'set' })}
        />
      );
    }
    if (startAt === null) {
      return lines ? (
        <LineUp
          hikers={hikers}
          shared={{
            order: frame.line,
            mine: new Set(own),
            onPlace: (hiker, to) => onlineStore.mg({ k: 'place', hiker, to }),
            waiting: amSet || mine < 0 ? waitingFor(waits) : null,
            ...(info.roles && players.length > 1
              ? {
                  roles: {
                    players,
                    me,
                    roles: frame.roles,
                    onPick: (role) => onlineStore.mg({ k: 'role', role }),
                  },
                }
              : {}),
          }}
          {...(isOpportunityGame(info) ? { why: 'Everyone gets a turn.' } : {})}
          onGo={() => onlineStore.mg({ k: 'set' })}
        />
      ) : (
        <Waiting names={waits} />
      );
    }
    // Their player's gone: the host's bot plays them, or the host does.
    const bot =
      host && upSeat !== null && upSeat !== me && gone.includes(upSeat) && hasBot(info.id);
    return (
      <OnlinePlay.Provider value={ctx}>
        <DemoContext.Provider value={bot}>
          <PlayStage
            key="one"
            // Everyone's in it at once, and the count-in says so (a watched one goes by turns).
            info={wayOf(info) === 'watch' ? unlined(info) : { ...unlined(info), atOnce: true }}
            settings={settings}
            hikers={team(frame.line)}
            seed={mgSeed(frame.id, room.seed)}
            startAt={startAt}
            onDone={() => {}}
            onEnd={(result) => {
              if (host) setDone({ turn: 0, result, late: false });
            }}
          />
        </DemoContext.Provider>
      </OnlinePlay.Provider>
    );
  }

  // The Woods Monster: not everyone's past his words yet.
  if (!frame.turns) return <Waiting names={unready} />;
  const finished = mine < 0 || frame.results[mine] !== null || done?.turn === mine;
  if (!finished) {
    if (!lined) {
      return (
        <LineUp
          hikers={team(own)}
          {...(isOpportunityGame(info) ? { why: 'Everyone gets a turn.' } : {})}
          {...(info.sitOut ? { sitOut: true } : {})}
          onGo={(order, out) => setLined(order.filter((id) => !out.includes(id)))}
        />
      );
    }
    if (startAt === null) return <Waiting names={waits} />;
    return (
      <OnlinePlay.Provider value={ctx}>
        <PlayStage
          key={`mine-${mine}`}
          // Live, everyone's in it at once, and the count-in says so.
          info={wayOf(info) === 'live' ? { ...unlined(info), atOnce: true } : unlined(info)}
          settings={settings}
          hikers={team(lined)}
          coop={oneTeam(room, me, own)}
          seed={playSeed(info, frame.id, room.seed, mine)}
          startAt={startAt}
          {...(straight ? { intro: straight } : {})}
          onDone={() => {}}
          onEnd={(result) => setDone({ turn: mine, result, late: false })}
        />
      </OnlinePlay.Provider>
    );
  }
  // The host's own is in: its bot finishes for whoever's gone, or late.
  const botTurn = host ? lateTurn(frame, clock, clock.now) : -1;
  const turn = botTurn >= 0 ? frame.turns![botTurn]! : null;
  if (turn) {
    const bot = hasBot(info.id);
    return (
      <DemoContext.Provider value={bot}>
        <PlayStage
          key={`bot-${botTurn}`}
          info={bot ? botInfo(info) : info}
          settings={settings}
          hikers={team(turn.hikers)}
          coop={oneTeam(room, turn.seat, turn.hikers)}
          seed={playSeed(info, frame.id, room.seed, botTurn)}
          onDone={() => {}}
          onEnd={(result) => setDone({ turn: botTurn, result, late: bot })}
        />
      </DemoContext.Provider>
    );
  }
  return (
    <StillPlaying
      players={players.filter((_, i) => frame.results[i] === null && i !== done?.turn)}
      marks={marks}
      nameOf={(id) => byId(id)?.name ?? ''}
    />
  );
}

/** The game without its own Line up: that's done here. */
function unlined(info: MinigameInfo): MinigameInfo {
  const out = { ...info };
  delete out.lineUp;
  return out;
}

/** `WAITING FOR MOM`, on the game's screen. */
function Waiting({ names }: { names: readonly string[] }) {
  return (
    <PixelScreen>
      {names.length > 0 && (
        <div className={styles.wait}>
          <p className={`${ui.box} ${styles.waitLine}`} role="status">
            {waitingFor(names)}
          </p>
        </div>
      )}
    </PixelScreen>
  );
}

/** This player's done: who's still playing, with how their hikers are doing. */
function StillPlaying({
  players,
  marks,
  nameOf,
}: {
  players: readonly OnlinePlayer[];
  marks: SeatMarks;
  nameOf(id: string): string;
}) {
  return (
    <div className={styles.rows} role="status">
      {players.map((p) => (
        <div key={p.seat} className={styles.row} style={{ '--c': p.color } as CSSProperties}>
          <span className={styles.rowFaces}>
            {p.hikers.map((id) => (
              <MarkedFace key={id} id={id} name={nameOf(id)} mark={marks[p.seat]?.[id]} size={96} />
            ))}
          </span>
          <p className={styles.line}>{isPlaying(p.name)}</p>
        </div>
      ))}
    </div>
  );
}

/** Since when each player's been gone and the first result's been in, checked each second. */
function useLateClock(
  frame: MgFrame,
  away: readonly number[],
  host: boolean,
  live: boolean,
): LateClock & { now: number } {
  const [clock, setClock] = useState<LateClock & { now: number }>(() => ({
    goneAt: {},
    firstAt: null,
    now: Date.now(),
  }));
  const latest = useRef({ frame, away, live });
  useEffect(() => {
    latest.current = { frame, away, live };
  });
  const on = host && !!frame.turns && frame.results.some((r) => r === null);
  useEffect(() => {
    if (!on) return;
    const look = () => {
      const { frame: f, away: a, live: l } = latest.current;
      setClock((c) => {
        const now = Date.now();
        const goneAt = Object.fromEntries(a.map((seat) => [seat, c.goneAt[seat] ?? now]));
        const firstAt = l && f.results.some((r) => r !== null) ? (c.firstAt ?? now) : null;
        const same =
          firstAt === c.firstAt && Object.keys(goneAt).join() === Object.keys(c.goneAt).join();
        // Nobody to wait out: nothing to redraw each second.
        return same && !a.length && firstAt === null ? c : { goneAt, firstAt, now };
      });
    };
    look();
    // real time: how long everyone's waited.
    const t = window.setInterval(look, 1000);
    return () => window.clearInterval(t);
  }, [on]);
  return clock;
}
