/**
 * What an online hike puts over the game screen (87-online-co-op.md, sections
 * 4.6 to 5.4), above every window: toasts, the other player's request to
 * bring a hiker, votes, who's still reading, a lost connection, and leaving.
 * The planning goes on around the small ones; only a lost host stops the hike.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { playerColor } from '../../../content/playerColors';
import type { Action, GameState } from '../../../engine';
import { ownerOf, playerAt, type PlayerIndex } from '../../../engine/coop';
import { isHikeOver } from '../../../engine/health';
import { requestsFor, roundKey } from '../../../engine/online';
import { gameStore } from '../../app/gameStore';
import { abandonMessage } from '../../game/abandonMessage';
import { ConfirmDialog } from '../../game/ConfirmDialog';
import { tileName } from '../../panels/hikerInfo';
import { DROP, LEAVE, nudgeLine, REQUEST, stillWaitingFor, VOTE, voteKind } from '../onlineWords';
import { onlineStore, useHostUp, useOnlineRoom } from '../onlineStore';
import { useIsPhone } from '../../app/device';
import { usePhoneScreen } from '../../minigames/phone/screen';
import { hasContinued, meOf, nameOfPlayer, openWindow, playersOn } from '../trail';
import { shopKey, soldOutToast, toastsFor, type OnlineToast } from './hikeNews';
import { ReadyStrip, type ReadyChip } from './ReadyStrip';
import styles from './onlineHike.module.css';

/** How long a plain toast stays (s). */
const TOAST_SEC = 4;

interface Shown extends OnlineToast {
  key: number;
}

/** Actions every device sends for itself, where only the first counts. */
const QUIET_REFUSALS: ReadonlySet<Action['type']> = new Set(['foundPlace', 'rollLevel']);

/** The toasts on screen: what the others did, and what the host said. */
function useOnlineToasts(onNote: (text: string) => void): Shown[] {
  const [shown, setShown] = useState<Shown[]>([]);
  const key = useRef(0);
  /** Who bought what, so a refusal can say who got the last one. */
  const bought = useRef(new Map<string, PlayerIndex>());
  const noteRef = useRef(onNote);
  useEffect(() => {
    noteRef.current = onNote;
  });
  useEffect(() => {
    const timers = new Set<number>();
    const say = (toast: OnlineToast) => {
      key.current += 1;
      const one = { ...toast, key: key.current };
      setShown((all) => [...all.slice(-2), one]);
      const sec = toast.big ? BALANCE.online.hereWeGoSec : TOAST_SEC;
      const t = window.setTimeout(() => {
        timers.delete(t);
        setShown((all) => all.filter((x) => x.key !== one.key));
      }, sec * 1000);
      timers.add(t);
    };
    const offGame = gameStore.listen((action, before, after, by) => {
      if (!before || !after || !after.coop) return;
      const buying = shopKey(action, before);
      if (buying) bought.current.set(buying, by);
      for (const toast of toastsFor(action, before, after, by)) {
        if (!toast.big) sfx('ui.toast');
        say(toast);
      }
    });
    const offNews = onlineStore.onNews((n) => {
      const now = gameStore.getState();
      if (n.news === 'nudged') {
        sfx('ui.allActed');
        if (now?.coop) say({ text: nudgeLine(playerAt(now.coop, 0).name) });
      } else if (n.news === 'refused') {
        // Two devices saw the same place, or both pressed STOP: nothing to say.
        if (QUIET_REFUSALS.has(n.action.type)) return;
        // DONE or END for a round that's over.
        if (now && 'round' in n.action && n.action.round !== roundKey(now)) return;
        const wanted = now && shopKey(n.action, now);
        const by = wanted ? bought.current.get(wanted) : undefined;
        if (now?.coop && by !== undefined && by !== meOf(now)) say(soldOutToast(now, by));
        else noteRef.current(n.why);
      }
    });
    return () => {
      offGame();
      offNews();
      for (const t of timers) window.clearTimeout(t);
    };
  }, []);
  // A player whose link came back.
  const room = useOnlineRoom();
  const seats = room?.screen === 'hike' ? room.seats : null;
  const awayNow = seats?.map((s) => (s.away && !s.gone ? s.card.name : '')).join('|') ?? '';
  const awayWas = useRef(awayNow);
  useEffect(() => {
    const was = awayWas.current.split('|');
    awayWas.current = awayNow;
    const now = awayNow.split('|');
    const back = was.filter((name, i) => name && !now[i] && now.length === was.length);
    if (!back.length) return;
    const t = window.setTimeout(() => {
      setShown((all) => [
        ...all.slice(-2),
        ...back.map((name) => ({ key: ++key.current, text: DROP.back(name) })),
      ]);
      window.setTimeout(
        () => setShown((all) => all.filter((x) => !back.some((n) => x.text === DROP.back(n)))),
        TOAST_SEC * 1000,
      );
    }, 0);
    return () => window.clearTimeout(t);
  }, [awayNow]);
  return shown;
}

/** A paper card at the top, in a player's color, for something they ask. */
function AskCard({
  color,
  title,
  lines = [],
  children,
  label,
}: {
  color: string;
  title: string;
  lines?: readonly string[];
  children?: ReactNode;
  label: string;
}) {
  return (
    <div
      className={styles.askCard}
      style={{ '--c': color } as CSSProperties}
      role="dialog"
      aria-label={label}
    >
      <p className={styles.askTitle}>{title}</p>
      {lines.map((l) => (
        <p key={l} className={styles.askLine}>
          {l}
        </p>
      ))}
      {children && <div className={styles.askButtons}>{children}</div>}
    </div>
  );
}

const Button = ({
  children,
  onClick,
  plain,
  sound,
}: {
  children: ReactNode;
  onClick(): void;
  plain?: boolean;
  sound?: string;
}) => (
  <button
    type="button"
    className={styles.askButton}
    data-plain={plain || undefined}
    data-sound={sound}
    onClick={onClick}
  >
    {children}
  </button>
);

export function OnlineLayer({
  state,
  send,
  onNote,
  away,
  quiet,
  leaving,
  onLeaving,
  onQuit,
  frameStrip,
  game,
  phone,
}: {
  state: GameState;
  /** Sends an action (87, section 5.2). */
  send(action: Action): void;
  /** The host's no to a tap: the game screen's own note. */
  onNote(text: string): void;
  away: readonly number[];
  /** The screen is changing or loading: nothing asks now. */
  quiet: boolean;
  /** A joiner pressed LEAVE HIKE. */
  leaving: boolean;
  onLeaving(on: boolean): void;
  /** Back to the main menu. */
  onQuit(): void;
  /** The minigame's own strip, in place of a party window's. */
  frameStrip?: ReadyChip[] | null;
  /** A minigame is up: its pop-up, the game or its end screen. */
  game: boolean;
  phone: boolean;
}) {
  const toasts = useOnlineToasts(onNote);
  const hostUp = useHostUp();
  const room = useOnlineRoom();
  const host = room?.role !== 'joiner';
  const me = meOf(state);
  const c = state.coop!;
  const over = isHikeOver(state);
  /** The lost players the host chose to wait for: their card is a line now. */
  const [waiting, setWaiting] = useState<readonly number[]>([]);
  const stillAway = waiting.filter((p) => away.includes(p));
  if (stillAway.length !== waiting.length) setWaiting(stillAway);

  const asked = over ? undefined : requestsFor(state, me)[0];
  const request = asked ? c.requests?.[asked] : undefined;
  const vote = over ? undefined : c.vote;
  const abandoned =
    vote?.action.type === 'abandon'
      ? state.hikers.find((h) => vote.action.type === 'abandon' && h.id === vote.action.hikerId)
      : undefined;
  const window_ = over ? null : openWindow(state);
  const strip: ReadyChip[] | null =
    frameStrip ??
    (window_
      ? playersOn(state)
          .filter((p) => !c.out?.includes(p))
          .map((p) => ({
            name: playerAt(c, p).name,
            colorId: playerAt(c, p).colorId,
            ready: hasContinued(state, p, window_),
            me: p === me,
          }))
      : null);
  const colorOf = (p: PlayerIndex) => playerColor(playerAt(c, p).colorId).shade;
  // Someone the host already plays for isn't news anymore.
  const lost = over ? [] : away.filter((p) => !c.out?.includes(p as PlayerIndex));

  return (
    <Layer phone={phone} game={game}>
      {!quiet && strip && (
        <ReadyStrip
          chips={strip}
          phone={phone}
          inGame={game}
          station={!game && !!window_?.startsWith('station:')}
        />
      )}
      {/* At Black Diamond's summit, a vote goes under the window's question and buttons. */}
      <div className={styles.asks} data-summit={state.summitChoice || undefined}>
        {lost.map((p) => (
          <AskCard
            key={`lost-${p}`}
            color={colorOf(p as PlayerIndex)}
            label="Lost connection"
            title={DROP.lost(nameOfPlayer(state, p as PlayerIndex))}
            lines={c.room ? [DROP.room(c.room)] : []}
          >
            {host && !waiting.includes(p) && (
              <>
                <Button plain sound="cancel" onClick={() => setWaiting((w) => [...w, p])}>
                  {DROP.wait}
                </Button>
                <Button onClick={() => send({ type: 'playFor', player: p as PlayerIndex })}>
                  {DROP.play(nameOfPlayer(state, p as PlayerIndex))}
                </Button>
              </>
            )}
          </AskCard>
        ))}
        {!quiet && vote && (
          <AskCard
            color={colorOf(vote.by)}
            label="A vote"
            title={VOTE.wants(nameOfPlayer(state, vote.by), voteKind(vote.action))}
            lines={
              vote.yes.includes(me)
                ? [
                    stillWaitingFor(
                      playersOn(state)
                        .filter((p) => !vote.yes.includes(p) && !c.out?.includes(p))
                        .map((p) => nameOfPlayer(state, p)),
                    ),
                  ]
                : abandoned
                  ? // Which hiker, and what they take: nobody agrees to it blind.
                    [abandonMessage(state, abandoned)]
                  : []
            }
          >
            <Button
              plain
              sound="cancel"
              onClick={() => send({ type: 'vote', player: me, yes: false })}
            >
              {VOTE.notYet}
            </Button>
            {!vote.yes.includes(me) && (
              <Button onClick={() => send({ type: 'vote', player: me, yes: true })}>
                {VOTE.agree}
              </Button>
            )}
          </AskCard>
        )}
        {!quiet && asked && request && (
          <Request
            state={state}
            hikerId={asked}
            by={request.by}
            to={request.path[request.path.length - 1]!}
            onAnswer={(yes) => send({ type: 'answerRequest', hikerId: asked, yes })}
          />
        )}
      </div>
      <div className={styles.toasts} aria-live="polite">
        {toasts.map((t) => (
          <p key={t.key} className={t.big ? styles.big : styles.toast}>
            {t.title && <b>{t.title}</b>}
            {t.text}
          </p>
        ))}
      </div>
      {!hostUp && !over && (
        <div className={styles.hostGone} role="alertdialog" aria-label="The host is away">
          <div className={styles.hostCard}>
            <p className={styles.askTitle}>{DROP.hostGone(playerAt(c, 0).name)}</p>
            <p className={styles.askLine}>{DROP.hostSafe}</p>
            {c.room && <p className={styles.roomCode}>{DROP.room(c.room)}</p>}
            <div className={styles.askButtons}>
              <Button plain onClick={onQuit}>
                MAIN MENU
              </Button>
            </div>
          </div>
        </div>
      )}
      {leaving && (
        <ConfirmDialog
          title={LEAVE.title(playerAt(c, 0).name)}
          message=""
          confirmLabel={LEAVE.leave}
          cancelLabel={LEAVE.stay}
          focusCancel
          onConfirm={() => {
            onLeaving(false);
            send({ type: 'leaveHike', player: me });
          }}
          onCancel={() => onLeaving(false)}
        />
      )}
    </Layer>
  );
}

/**
 * On a phone a minigame has the whole screen, over everything (60, section
 * 5), so this goes in front of it there, inside the safe areas.
 */
function Layer({ phone, game, children }: { phone: boolean; game: boolean; children: ReactNode }) {
  const onPhone = useIsPhone();
  if (!onPhone || !game) {
    return (
      <div className={styles.layer} data-phone={phone || undefined}>
        {children}
      </div>
    );
  }
  return createPortal(<OverGame>{children}</OverGame>, document.body);
}

function OverGame({ children }: { children: ReactNode }) {
  const { safe } = usePhoneScreen();
  return (
    <div
      className={styles.layer}
      data-phone=""
      data-over-game=""
      style={{ left: safe.left, right: safe.right, top: safe.top, bottom: safe.bottom }}
    >
      {children}
    </div>
  );
}

/** `WYATT WANTS TO BRING ELLIE TO THE RIVER.`, in Wyatt's color (section 4.6). */
function Request({
  state,
  hikerId,
  by,
  to,
  onAnswer,
}: {
  state: GameState;
  hikerId: string;
  by: string;
  to: string;
  onAnswer(yes: boolean): void;
}) {
  const c = state.coop!;
  const from = ownerOf(state, by);
  const name = state.hikers.find((h) => h.id === hikerId)?.name ?? hikerId;
  const tile = state.section.tiles[to];
  const planned = !!c.plans?.[hikerId];
  return (
    <AskCard
      color={playerColor(playerAt(c, from).colorId).shade}
      label="A request"
      title={REQUEST.asks(playerAt(c, from).name, name, tile ? tileName(tile) : 'the next tile')}
      lines={planned ? [REQUEST.replaces(name)] : []}
    >
      <Button plain sound="cancel" onClick={() => onAnswer(false)}>
        {REQUEST.no}
      </Button>
      <Button onClick={() => onAnswer(true)}>{REQUEST.yes}</Button>
    </AskCard>
  );
}
