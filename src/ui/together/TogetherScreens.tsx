/**
 * Play Together's screens (61-play-together-test.md, sections 6.2–6.6),
 * drawn from the session's state: HOST or JOIN, Hosting, Joining, the
 * lobby, Lost the connection and The host left. The test itself is
 * `TogetherTest`, passed in, so Lost the connection can sit over it.
 *
 * It fills the window at the window's own size, like How are you playing?,
 * over the Who's Hiking backdrop.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { signalBars } from '../../net/ping';
import { formatRoomCode, readRoomCode } from '../../net/roomCode';
import { canStartHike, type Seat, type SessionAction, type SessionState } from '../../net/session';
import { BALANCE } from '../../config/balance';
import { playerColor } from '../../content/playerColors';
import { useIsPhone } from '../app/device';
import { colorBar } from '../cosmetics/playerColorBar';
import { PixelIcon } from '../device/PixelIcon';
import { SelectBackground } from '../select/background/SelectBackground';
import { portraitSrc } from '../who/passWords';
import { paintHiker, paintTent, walkerOf } from './pixelArt';
import { showsTest } from './togetherState';
import { DetailsPanel } from './Details';
import { useDetails, type CannedDetails, type DetailsBox } from './useDetails';
import {
  hostLeftWhy,
  joinErrorLine,
  joiningHeading,
  linkLine,
  lostWhy,
  openLine,
  playerName,
  ribbonWords,
  ROOM_LINES,
  roomLine,
  STEP_LINES,
  TOGETHER_WORDS as W,
  waitingFor,
} from './togetherWords';
import styles from './Together.module.css';

const TENT = paintTent();
const HIKER = paintHiker();
const WALKER = walkerOf(HIKER);

export interface TogetherScreensProps {
  state: SessionState;
  /** Where the debug tools are on: TRY IT WITH A PRETEND PLAYER. */
  debug: boolean;
  /** Where the other computer opens the game, or null (localhost). */
  address: string | null;
  /** A lit half of HOST or JOIN without a pointer over it (screenshots). */
  hover?: 'host' | 'join' | null;
  act(a: SessionAction): void;
  type(text: string): void;
  /** BACK on the first screen. */
  onClose(): void;
  /** The lobby's GALLERY (88-minigames-online.md, section 8). */
  onGallery?(): void;
  /** The test, when it's showing (and under Lost the connection when it was lost there). */
  test?: ReactNode;
  /** The Details panel as it looks, with nothing asked (canned.ts). */
  cannedDetails?: CannedDetails | null;
}

/** A panel's: the screens', and the Details panel at its bottom. */
type PanelProps = TogetherScreensProps & { box: DetailsBox };

export function TogetherScreens(props: TogetherScreensProps) {
  const { state } = props;
  const box = useDetails(state, props.cannedDetails ?? null);
  return (
    <div className={styles.screen} data-together={state.screen}>
      {showsTest(state) ? props.test : <SelectBackground preset="who" />}
      {state.screen === 'pick' ? (
        <Pick {...props} />
      ) : state.screen === 'test' ? (
        <TestDetails box={box} />
      ) : (
        <>
          <div className={styles.dim} />
          <div className={styles.center}>
            <Panel {...props} box={box} />
          </div>
        </>
      )}
    </div>
  );
}

/** HOST or JOIN (§6.2). */
function Pick({ debug, hover: shown = null, act, onClose }: TogetherScreensProps) {
  const [hover, setHover] = useState<'host' | 'join' | null>(null);
  const lit = hover ?? shown;
  const halves = [
    { id: 'host' as const, ...W.pick.host, rows: TENT },
    { id: 'join' as const, ...W.pick.join, rows: HIKER },
  ];
  return (
    <>
      <div className={styles.tint} />
      <div className={styles.split} data-has-hover={lit ? '' : undefined}>
        {halves.map((h) => (
          <button
            key={h.id}
            type="button"
            className={styles.half}
            data-hover={lit === h.id ? '' : undefined}
            data-sound="ui.confirm"
            onPointerEnter={() => setHover(h.id)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(h.id)}
            onBlur={() => setHover(null)}
            onClick={() => act(h.id)}
          >
            <PixelIcon rows={h.rows} className={styles.icon} />
            <b>{h.name}</b>
            <span>{h.sub}</span>
          </button>
        ))}
      </div>
      <div className={styles.mid} />
      <div className={styles.or}>{W.pick.or}</div>
      <div className={styles.top}>
        <span>{W.pick.chip}</span>
      </div>
      <button type="button" className={styles.back} data-sound="ui.cancel" onClick={onClose}>
        {W.pick.back}
      </button>
      <div className={styles.foot}>
        <span>{W.pick.foot}</span>
        {debug && (
          <button
            type="button"
            className={styles.pretend}
            data-sound="ui.confirm"
            onClick={() => act('pretend')}
          >
            {W.pick.pretend}
          </button>
        )}
      </div>
    </>
  );
}

/** DETAILS in the test: in the corner, and on a phone over the controls, which cover the screen. */
function TestDetails({ box }: { box: DetailsBox }) {
  const phone = useIsPhone();
  const corner = (
    <div className={styles.corner} data-phone={phone ? '' : undefined}>
      <DetailsPanel box={box} />
    </div>
  );
  return phone ? createPortal(corner, document.body) : corner;
}

function Panel(props: PanelProps) {
  switch (props.state.screen) {
    case 'hosting':
      return <Hosting {...props} />;
    case 'joining':
    case 'connecting':
      return <Joining {...props} />;
    case 'lobby':
      return <Lobby {...props} />;
    case 'lost':
    case 'hostLeft':
      return <Lost {...props} />;
    default:
      return null;
  }
}

/** The code in big tiles, a gap between the word and the number. */
function CodeTiles({ code }: { code: string }) {
  return (
    <div className={styles.code} aria-label={code}>
      {[...code].map((ch, i) => (ch === ' ' ? <i key={i} data-gap="" /> : <i key={i}>{ch}</i>))}
    </div>
  );
}

/** WAITING FOR PLAYER 2..., the dots blinking in turn. */
function Waiting() {
  return (
    <div className={styles.wait}>
      <PixelIcon rows={WALKER} className={styles.walker} />
      <span>
        {W.hosting.waiting}
        <span className={styles.dots}>
          {[...W.hosting.dots].map((d, i) => (
            <i key={i}>{d}</i>
          ))}
        </span>
      </span>
    </div>
  );
}

/** Hosting (§6.3): the code, the steps for the other computer, and waiting. */
function Hosting({ state, address, act, box }: PanelProps) {
  return (
    <div className={styles.panel}>
      <small>{W.hosting.small}</small>
      <h1>{W.hosting.heading}</h1>
      {state.code && <CodeTiles code={formatRoomCode(state.code)} />}
      <div className={styles.room} data-room={state.room ?? 'starting'} role="status">
        {ROOM_LINES[state.room ?? 'starting']}
      </div>
      <p>
        {W.hosting.stepsBefore}
        <b>{W.hosting.stepsPath}</b>
        {W.hosting.stepsAfter}
      </p>
      {address && <div className={styles.open}>{openLine(address)}</div>}
      <Waiting />
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          data-sound="ui.cancel"
          onClick={() => act('leave')}
        >
          {W.hosting.cancel}
        </button>
      </div>
      <div className={styles.note}>{W.hosting.note}</div>
      <DetailsPanel box={box} />
    </div>
  );
}

/** Joining (§6.4): the box, then Joining MAPLE 42 with a spinner; a red line when it fails. */
function Joining({ state, act, type, box }: PanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const typing = state.screen === 'joining';
  useEffect(() => {
    if (typing) input.current?.focus();
  }, [typing]);
  if (!typing) {
    return (
      <div className={styles.panel}>
        <small>{W.joining.small}</small>
        <h1>{joiningHeading(state.code ? formatRoomCode(state.code) : state.typed)}</h1>
        <div className={styles.spin} />
        <div className={styles.room} role="status">
          {STEP_LINES[state.joinStep]}
        </div>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.button}
            data-sound="ui.cancel"
            onClick={() => act('leave')}
          >
            {W.joining.cancel}
          </button>
        </div>
        <DetailsPanel box={box} />
      </div>
    );
  }
  const ready = readRoomCode(state.typed) !== null;
  const tried = state.code ? formatRoomCode(state.code) : state.typed.trim().toUpperCase();
  return (
    <form
      className={styles.panel}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) act('submit');
      }}
    >
      <small>{W.joining.small}</small>
      <h1>{W.joining.heading}</h1>
      <p>{W.joining.under}</p>
      <div className={styles.field} data-bad={state.joinError ? '' : undefined}>
        <input
          ref={input}
          value={state.typed}
          onChange={(e) => type(e.target.value.toUpperCase())}
          aria-label={W.joining.heading}
          aria-invalid={state.joinError ? true : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={16}
          enterKeyHint="go"
        />
      </div>
      {state.joinError && (
        <div className={styles.error} role="alert">
          <b>{W.joining.bang}</b>
          <span>{joinErrorLine(state.joinError, tried, state.details.relay === 'set')}</span>
        </div>
      )}
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          data-sound="ui.cancel"
          onClick={() => act('leave')}
        >
          {W.joining.back}
        </button>
        <button
          type="submit"
          className={styles.button}
          data-go=""
          data-sound="ui.confirm"
          disabled={!ready}
        >
          {W.joining.join}
        </button>
      </div>
      <DetailsPanel box={box} />
    </form>
  );
}

/** Signal bars: as many lit as the ping earns (§4). */
export function Bars({ ms, className }: { ms: number | null; className?: string }) {
  const lit = signalBars(ms);
  return (
    <span className={className ?? styles.bars} aria-hidden="true">
      {[5, 9, 13, 17].map((h, i) => (
        <i key={h} style={{ height: `${(h / 17) * 100}%` }} data-lit={i < lit ? '' : undefined} />
      ))}
    </span>
  );
}

/**
 * A player's spot (§6.5; 87, section 2): the ribbon in their color, their
 * favorite's portrait, their name, who they are, and their link to the host.
 */
function PlayerCardView({ n, seat, who }: { n: number; seat: Seat; who: string }) {
  const { card } = seat;
  const c = playerColor(card.colorId);
  const bar = colorBar(c.id);
  const ribbon = ribbonWords(n);
  return (
    <div className={styles.card} data-player={n}>
      <div
        {...bar}
        className={`${styles.ribbon} ${bar.className}`}
        style={{ ...bar.style, ...(c.look ? {} : { background: c.shade }) }}
      >
        <span>{ribbon.left}</span>
        <span>{ribbon.right}</span>
      </div>
      <div className={styles.body}>
        <img src={portraitSrc(card.portrait)} alt="" draggable={false} />
        <div>
          <div className={styles.name}>{playerName(card, n)}</div>
          <div className={styles.who}>{who}</div>
        </div>
      </div>
      {n > 1 && (seat.kind || seat.ping !== null) && (
        <div className={styles.link} data-kind={seat.kind ?? undefined}>
          <Bars ms={seat.ping} />
          <span>{linkLine(seat.kind, seat.ping)}</span>
        </div>
      )}
    </div>
  );
}

/**
 * The lobby (§6.5; 87, section 2): four spots, the host first, then START
 * HIKE and START TEST for the host.
 */
function Lobby({ state, act, onGallery, box }: PanelProps) {
  const host = state.role === 'host';
  const spots = Array.from({ length: BALANCE.online.players }, (_, i) => state.seats[i] ?? null);
  const who = (i: number): string => {
    const mine = i === state.mySeat;
    if (i === 0) return mine ? W.lobby.thisHost : W.lobby.host;
    return mine ? W.lobby.thisJoiner : W.lobby.joined;
  };
  const ready = canStartHike(state);
  return (
    <div className={styles.panel} data-lobby="">
      <small>{state.code ? roomLine(formatRoomCode(state.code)) : W.lost.small}</small>
      <h1>{W.lobby.heading}</h1>
      <div className={styles.players}>
        {spots.map((seat, i) =>
          seat ? (
            <PlayerCardView key={i} n={i + 1} seat={seat} who={who(i)} />
          ) : (
            <div key={i} className={styles.card} data-empty="">
              {W.lobby.empty}
            </div>
          ),
        )}
      </div>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          data-sound="ui.cancel"
          onClick={() => act('leave')}
        >
          {W.lobby.leave}
        </button>
        <button
          type="button"
          className={styles.button}
          data-sound="ui.confirm"
          disabled={state.seats.length < 2}
          onClick={onGallery}
        >
          {W.lobby.gallery}
        </button>
        {host ? (
          <>
            <button
              type="button"
              className={styles.button}
              data-sound="ui.confirm"
              disabled={!ready}
              title={W.lobby.test}
              onClick={() => act('start')}
            >
              {W.lobby.start}
            </button>
            <button
              type="button"
              className={styles.button}
              data-go=""
              data-sound="ui.confirm"
              disabled={!ready}
              onClick={() => act('startHike')}
            >
              {W.lobby.hike}
            </button>
          </>
        ) : (
          <button type="button" className={styles.button} disabled>
            {waitingFor(playerName(state.seats[0]?.card ?? { name: '' }, 1))}
          </button>
        )}
      </div>
      {host && !ready && <p className={styles.alone}>{W.lobby.alone}</p>}
      <DetailsPanel box={box} />
    </div>
  );
}

/** Lost the connection, or The host left (§6.6). */
function Lost({ state, act, box }: PanelProps) {
  const other = state.other ?? { name: '' };
  const theirs = playerName(other, state.role === 'host' ? 2 : 1);
  if (state.screen === 'hostLeft') {
    return (
      <div className={styles.panel}>
        <small>{W.lost.small}</small>
        <h1>{W.lost.hostLeft}</h1>
        <p>{hostLeftWhy(theirs)}</p>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.button}
            data-go=""
            data-sound="ui.confirm"
            onClick={() => act('leave')}
          >
            {W.lost.ok}
          </button>
        </div>
        <DetailsPanel box={box} />
      </div>
    );
  }
  return (
    <div className={styles.panel}>
      <small>{W.lost.small}</small>
      <h1>{W.lost.heading}</h1>
      <p>{lostWhy(theirs)}</p>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          data-go=""
          data-sound="ui.confirm"
          onClick={() => act('retry')}
        >
          {W.lost.again}
        </button>
        <button
          type="button"
          className={styles.button}
          data-sound="ui.cancel"
          onClick={() => act('leave')}
        >
          {W.lost.leave}
        </button>
      </div>
      <DetailsPanel box={box} />
    </div>
  );
}
