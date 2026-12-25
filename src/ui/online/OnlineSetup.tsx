/**
 * Setting up an online hike (87-online-co-op.md, section 3), on every device
 * at once: Hiker Select, then the hike getting ready, with the level, the
 * rules and the slot from the Trailhead's settings board. With no slot free
 * and none picked there, Pick a Trail Slot asks the host which to replace.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { PlayerColorId } from '../../content/playerColors';
import { shownSelect, type Session, type SessionState } from '../../net/session';
import type { SlotIndex, TrailPass } from '../../store/passes';
import { ownedColors } from '../../store/playerColors';
import { passStore } from '../app/gameStore';
import { debugEnabled } from '../debug/debugEnabled';
import { preloadSheets } from '../packing/sheets';
import { SelectBackground } from '../select/background/SelectBackground';
import { HikerSelect } from '../select/HikerSelect';
import { SelectStage } from '../select/SelectStage';
import { Stage } from '../stage/Stage';
import { EMPTY_BUILDS } from '../select/teamBuilder';
import { playerName } from '../together/togetherWords';
import { HostSlots } from '../together/trailhead/HostSlots';
import { hikersOf, levelOf, playersOf, type OnlineHike } from './onlineHike';
import { waitingForName, type OnlineSelect } from './onlineSelect';
import styles from './Online.module.css';

export function OnlineSetup({
  state,
  session,
  pass,
  onHike,
}: {
  state: SessionState;
  session: Session;
  /** This device's pass; without one (debug only), its hikers are the starters. */
  pass: TrailPass | null;
  /** The host's: the hike is picked. */
  onHike(hike: OnlineHike): void;
}) {
  const shared = useMemo(() => shownSelect(state), [state]);
  const seat = state.mySeat;
  const hostName = playerName(state.seats[0]?.card ?? { name: '' }, 1);
  const online = useMemo<OnlineSelect | null>(
    () =>
      shared && {
        seat,
        shared,
        players: state.seats.map((x, i) => ({
          name: playerName(x.card, i + 1),
          colorId: (shared.colors[i] ?? x.card.colorId) as PlayerColorId,
          owned: i === seat ? ownedColors(pass).map((c) => c.id) : [],
        })),
        now: () => shownSelect(session.get()),
        send: session.select,
      },
    [shared, seat, state.seats, pass, session],
  );
  // The packing machine's sheets load meanwhile (59, section 7).
  useEffect(() => preloadSheets(), []);
  // The spots are full: the host's hike starts, on the board's settings.
  const { board } = state;
  const going = state.role === 'host' && shared?.stage === 'going';
  const started = useRef(false);
  const start = useCallback(
    (slot: SlotIndex) => {
      if (started.current || !board || !shared || !pass) return;
      started.current = true;
      const level = levelOf(board);
      // How Hard? and the Custom Hike window open on these next time.
      if (level.custom) passStore.setLastCustom(pass.id, level.custom.rules);
      else passStore.setLastLevel(pass.id, level.difficulty, level.length);
      onHike({
        hikers: hikersOf(shared),
        level: {
          ...level,
          online: {
            slot,
            players: playersOf(state, shared, pass.id),
            ...(level.custom && board.timer ? { timer: board.timer } : {}),
          },
        },
      });
    },
    [board, shared, pass, state, onHike],
  );
  const slot = board?.slot ?? null;
  useEffect(() => {
    if (going && slot !== null) start(slot as SlotIndex);
  }, [going, slot, start]);
  if (!online || !shared) return null;

  if (shared.stage === 'hikers') {
    return (
      <SelectStage>
        <HikerSelect
          online={online}
          keys={{
            unlocked: pass?.record.unlocked ?? [],
            dev: debugEnabled(),
            wallet: pass?.keys ?? null,
            onUnlock: (id, key) => {
              if (pass && key) passStore.unlockHiker(pass.id, id, key);
            },
          }}
          team={{
            builds: pass?.record.teamBuilds ?? EMPTY_BUILDS,
            onSave: (builds) => pass && passStore.setTeamBuilds(pass.id, builds),
          }}
          // Online the button is READY, or the host's GO (onlineSelect.ts).
          onStart={() => undefined}
          onBack={() => session.act('leave')}
        />
      </SelectStage>
    );
  }
  return (
    <Stage backdrop={<SelectBackground />}>
      {going && slot === null && pass ? (
        <HostSlots pass={pass} onPick={start} onBack={() => session.act('toLobby')} />
      ) : (
        <div className={styles.waiting} role="status" data-online-waiting="">
          {waitingForName(hostName)}
        </div>
      )}
    </Stage>
  );
}
