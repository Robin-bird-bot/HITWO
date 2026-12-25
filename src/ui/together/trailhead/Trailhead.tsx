/**
 * The Trailhead (87-online-co-op.md, section 2.3; mock-up 87-lobby.png): the
 * lobby, a small camp everyone walks around while players join. The clearing
 * on the left, the room on the right. The camp itself is `campRoom.ts`; this
 * draws it, and hands it the keys and the taps.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BALANCE } from '../../../config/balance';
import { RESOURCES } from '../../../content/resources';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import { keysToVector } from '../../../minigames/dodge/logic';
import type { Camp, CampToast } from '../../../net/campRoom';
import { formatRoomCode } from '../../../net/roomCode';
import type { BoardChange } from '../../../net/roomSettings';
import { canStartHike, noHiker, type SessionAction, type SessionState } from '../../../net/session';
import { underArch } from '../../../net/trailhead';
import { ownedColors, passColors } from '../../../store/playerColors';
import type { TrailPass } from '../../../store/passes';
import { useIsPhone } from '../../app/device';
import { passStore } from '../../app/gameStore';
import { ColorSwatch } from '../../cosmetics/playerColorLook';
import { debugEnabled } from '../../debug/debugEnabled';
import { ShopBackground } from '../../shop/ShopBackground';
import { TradingPost } from '../../shop/TradingPost';
import { Stage } from '../../stage/Stage';
import { DetailsPanel } from '../Details';
import { Bars } from '../Bars';
import { unlockedOf } from '../togetherState';
import { linkLine, playerName, TOGETHER_WORDS } from '../togetherWords';
import type { DetailsBox } from '../useDetails';
import { useCampSounds } from './campSounds';
import { CampCraft, Finds } from './CampCraft';
import { CampPouch } from './CampPouch';
import { CampTent } from './CampTent';
import { pickedNew, pickedSaved, tooMany } from './continueWords';
import { Scene } from './Scene';
import { SettingsBoard } from './SettingsBoard';
import {
  bestSkip,
  boardLines,
  CAMP_WORDS as W,
  goalsLine,
  hasThatColor,
  HELP_LINES,
  joinedLine,
  leftLine,
  madeCount,
  needsHiker,
  PHONE_HELP,
  setBox,
  setLength,
  setLevel,
  setPreset,
  startsTheHike,
} from './trailheadWords';
import styles from './Trailhead.module.css';

const T = BALANCE.online.trailhead;
const MOVES = /^(Arrow(Up|Down|Left|Right)|[wasd])$/i;

export interface TrailheadProps {
  state: SessionState;
  camp: Camp;
  /** This device's pass; none in debug. */
  pass: TrailPass | null;
  box: DetailsBox;
  act(a: SessionAction): void;
  onBoard(change: BoardChange): void;
  onColor(id: string): void;
  /** After the Trading Post: what the pass has now. */
  onPass(unlocked: readonly string[], colors: readonly string[]): void;
  onGallery?(): void;
}

/** The top line's words for the room's news. */
function toastWords(toast: CampToast, names: readonly string[]): string {
  const host = names[0] ?? '';
  switch (toast.k) {
    case 'joined':
      return joinedLine(toast.name || playerName({ name: '' }, toast.seat + 1));
    case 'left':
      return leftLine(toast.name || playerName({ name: '' }, toast.seat + 1));
    case 'clash':
      return hasThatColor(names[toast.seat] ?? '');
    case 'board': {
      const { news } = toast;
      if (news.kind === 'level') return setLevel(host, news.level);
      if (news.kind === 'length') return setLength(host, news.length);
      if (news.kind === 'preset') return setPreset(host, news.name);
      if (news.kind === 'saved') return pickedSaved(host, news.level, news.day);
      if (news.kind === 'new') return pickedNew(host);
      if (news.kind === 'tooMany') return tooMany(news.name, news.places);
      return setBox(host, news.box, news.to === null ? null : (names[news.to] ?? ''));
    }
  }
}

export function Trailhead({
  state,
  camp,
  pass,
  box,
  act,
  onBoard,
  onColor,
  onPass,
  onGallery,
}: TrailheadProps) {
  useSyncExternalStore(camp.subscribe, camp.version, camp.version);
  const phone = useIsPhone();
  const [shop, setShop] = useState(false);
  const seat = state.mySeat;
  const host = state.role === 'host';
  const names = state.seats.map((s, i) => playerName(s.card, i + 1));
  const colors = state.seats.map((s) => s.card.colorId);
  const win = camp.window;
  useCampSounds(camp, seat);
  useCampKeys(camp, shop);

  // A color picked in the tent is kept on the pass once the room has it.
  const chosen = useRef<string | null>(null);
  const mine = colors[seat];
  useEffect(() => {
    if (!pass || !mine || chosen.current !== mine) return;
    chosen.current = null;
    passStore.setStyle(pass.id, (style) =>
      style.roomColor === mine ? style : { ...style, roomColor: mine as PlayerColorId },
    );
  }, [pass, mine]);

  const leaveShop = useCallback(() => {
    setShop(false);
    const now = passStore.getSnapshot().active;
    onPass(unlockedOf(now, debugEnabled()), passColors(now));
  }, [onPass]);

  const fresh = camp.toast && camp.time() - camp.toast.at < T.toastSec ? camp.toast.what : null;
  return (
    <>
      <div className={styles.camp} data-phone={phone || undefined}>
        <Scene
          camp={camp}
          seat={seat}
          host={host}
          names={names}
          colors={colors}
          board={state.board ? boardLines(state.board, names) : []}
          toast={fresh && toastWords(fresh, names)}
          phone={phone}
          covered={shop}
        >
          <PouchChip camp={camp} />
          {phone && !win && <TouchButtons camp={camp} />}
          {win === 'tent' && !shop && (
            <CampTent
              seat={seat}
              names={names}
              colors={colors}
              owned={ownedColors(pass).map((c) => c.id)}
              onColor={(id) => {
                chosen.current = id;
                onColor(id);
              }}
              onShop={pass ? () => setShop(true) : null}
              onClose={camp.close}
            />
          )}
          {win === 'pouch' && <CampPouch camp={camp} names={names} onClose={camp.close} />}
          {(win === 'kitchen' || win === 'bench') && (
            <CampCraft
              key={win}
              camp={camp}
              at={win}
              seenItems={pass?.record.seenItems ?? []}
              all={debugEnabled()}
              onClose={camp.close}
            />
          )}
        </Scene>
        <Side state={state} camp={camp} names={names} phone={phone} {...{ box, act, onGallery }} />
      </div>
      {win === 'board' && state.board && (
        <SettingsBoard
          board={state.board}
          code={state.code ? formatRoomCode(state.code) : ''}
          names={names}
          colors={colors}
          pass={pass}
          host={host}
          onBoard={onBoard}
          onClose={camp.close}
        />
      )}
      {shop && pass && (
        <div className={styles.shop}>
          <Stage backdrop={<ShopBackground />}>
            <TradingPost pass={pass} onExit={leaveShop} />
          </Stage>
        </div>
      )}
    </>
  );
}

/** WASD and the arrows, E, P and 1 to 4; Esc shuts a window. */
function useCampKeys(camp: Camp, shop: boolean): void {
  useEffect(() => {
    if (shop) return;
    const down = new Set<string>();
    const go = () => {
      const v = keysToVector(down);
      camp.keys(v.x, v.y);
    };
    const letAllGo = () => {
      down.clear();
      go();
      camp.release();
    };
    const onDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('input, textarea')) return;
      const own = camp.window && camp.window !== 'board';
      if (own && (e.key === 'Escape' || ((e.key === 'e' || e.key === 'E') && !e.repeat))) {
        e.preventDefault();
        e.stopPropagation();
        camp.close();
        return;
      }
      if (camp.window || e.metaKey || e.ctrlKey || e.altKey) return;
      if (MOVES.test(e.key)) {
        e.preventDefault();
        down.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
        go();
      } else if (e.repeat) return;
      else if (e.key === 'e' || e.key === 'E') camp.press();
      else if (e.key === 'p' || e.key === 'P') camp.open('pouch');
      else if (/^[1-4]$/.test(e.key)) camp.say(Number(e.key) - 1);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'e' || e.key === 'E') camp.release();
      if (down.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)) go();
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', letAllGo);
    return () => {
      letAllGo();
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', letAllGo);
    };
  }, [camp, shop]);
}

/** The pouch at the top left: what's in it, and a way into its window. */
function PouchChip({ camp }: { camp: Camp }) {
  const { pouch } = camp;
  const any = RESOURCES.some((r) => pouch.finds[r.id]);
  return (
    <button
      type="button"
      className={styles.pouch}
      disabled={camp.window !== null}
      data-sound="none"
      // Focus stays off it, so E and the arrows go on being the camp's.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => camp.open('pouch')}
    >
      <b>{W.pouch.chip}</b>
      {any && <Finds pouch={pouch} />}
      {!any && !pouch.made.length && <small>{W.pouch.empty}</small>}
      {pouch.made.length > 0 && <em>{madeCount(pouch.made.length)}</em>}
    </button>
  );
}

/** A phone's USE (held like E) and SAY with its four. */
function TouchButtons({ camp }: { camp: Camp }) {
  const [saying, setSaying] = useState(false);
  const usable =
    camp.near !== null && camp.near.at !== 'theirTent' ? true : camp.hold !== null || !!camp.line;
  return (
    <div className={styles.touch}>
      {saying && (
        <div className={styles.says}>
          {W.says.map((s, i) => (
            <button
              key={s}
              type="button"
              data-sound="none"
              onClick={() => {
                camp.say(i);
                setSaying(false);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        data-sound="none"
        aria-expanded={saying}
        onClick={() => setSaying((on) => !on)}
      >
        {W.sayButton}
      </button>
      {usable && (
        <button
          type="button"
          className={styles.use}
          data-sound="none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            camp.press();
          }}
          onPointerUp={camp.release}
          onPointerCancel={camp.release}
          onContextMenu={(e) => e.preventDefault()}
        >
          {W.use}
        </button>
      )}
    </div>
  );
}

/** **bold** in a help line. */
const Bold = ({ text }: { text: string }) => (
  <p>{text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</p>
);

/** The room: its code, the four spots, what the camp has scored, and the way on. */
function Side({
  state,
  camp,
  names,
  phone,
  box,
  act,
  onGallery,
}: {
  state: SessionState;
  camp: Camp;
  names: readonly string[];
  phone: boolean;
  box: DetailsBox;
  act(a: SessionAction): void;
  onGallery?(): void;
}) {
  const host = state.role === 'host';
  const without = needsHiker(noHiker(state).map((i) => names[i] ?? ''));
  const alone = state.seats.length < 2;
  const ready = canStartHike(state) && !without;
  const spots = Array.from({ length: BALANCE.online.players }, (_, i) => state.seats[i] ?? null);
  const stateOf = (i: number): string => {
    const h = camp.hikers[i];
    if (!h?.here) return W.joining;
    if (h.doing.tent) return W.inTent;
    return underArch(h) ? W.atArch : W.here;
  };
  const [l, r] = camp.score;
  return (
    <aside className={styles.side}>
      <div className={styles.code}>
        <span>{W.code}</span>
        <b>{state.code ? formatRoomCode(state.code) : ''}</b>
      </div>
      <ul className={styles.spots}>
        {spots.map((s, i) => {
          if (!s) {
            return (
              <li key={i} data-empty="">
                {W.empty}
              </li>
            );
          }
          const now = stateOf(i);
          const link = linkLine(s.kind, s.ping);
          return (
            <li key={i} data-player={i + 1}>
              <ColorSwatch colorId={playerColor(s.card.colorId).id} size={16} />
              <b>{names[i]!.toUpperCase()}</b>
              <em data-ready={now === W.atArch || undefined}>{now}</em>
              <small>
                {i === 0 ? (
                  W.host
                ) : link ? (
                  <>
                    <Bars ms={s.ping} className={styles.bars} />
                    {link}
                  </>
                ) : null}
              </small>
            </li>
          );
        })}
      </ul>
      {(l > 0 || r > 0 || camp.best > 0) && (
        <p className={styles.best}>
          {(l > 0 || r > 0) && <span>{goalsLine(l, r)}</span>}
          {camp.best > 0 && <span>{bestSkip(camp.best)}</span>}
        </p>
      )}
      <button
        type="button"
        className={styles.start}
        data-sound="ui.confirm"
        disabled={!host || !ready}
        onClick={() => act('startHike')}
      >
        {host
          ? state.board?.resume == null
            ? W.start
            : W.continue
          : startsTheHike(names[0] ?? '')}
      </button>
      {host && alone && <p className={styles.why}>{W.alone}</p>}
      {host && !alone && without && <p className={styles.bad}>{without}</p>}
      <div className={styles.buttons}>
        <button type="button" data-sound="ui.confirm" disabled={alone} onClick={onGallery}>
          {TOGETHER_WORDS.lobby.gallery}
        </button>
        {host && (
          <button
            type="button"
            data-sound="ui.confirm"
            disabled={!canStartHike(state)}
            title={TOGETHER_WORDS.lobby.test}
            onClick={() => act('start')}
          >
            {W.test}
          </button>
        )}
        <button type="button" data-sound="ui.cancel" onClick={() => act('leave')}>
          {TOGETHER_WORDS.lobby.leave}
        </button>
      </div>
      {/* Over the help, so a long panel never hides the way to them. */}
      <DetailsPanel box={box} />
      <div className={styles.help}>
        {(phone ? PHONE_HELP : HELP_LINES).map((line) => (
          <Bold key={line} text={line} />
        ))}
      </div>
    </aside>
  );
}
