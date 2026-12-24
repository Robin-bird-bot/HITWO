/**
 * Setting up an online hike (87-online-co-op.md, section 3), on every device
 * at once: Hiker Select, then the host's How Hard? while the others wait,
 * then the hike getting ready. The host's hike goes in their next free slot
 * (with none free, Pick a Trail Slot asks which to replace).
 */
import { useEffect, useMemo, useState } from 'react';
import { BALANCE } from '../../config/balance';
import type { PlayerColorId } from '../../content/playerColors';
import { shownSelect, type Session, type SessionState } from '../../net/session';
import type { SlotIndex, TrailPass } from '../../store/passes';
import { ownedColors } from '../../store/playerColors';
import { gameStore, passStore } from '../app/gameStore';
import { loadAllMetas, MAP_STILLS } from '../menu/menuMaps';
import type { MapMeta } from '../menu/menuPlan';
import { slotViews } from '../menu/menuFlow';
import { SlotsWindow } from '../menu/SlotsWindow';
import { debugEnabled } from '../debug/debugEnabled';
import { trackerOf, type LevelPick } from '../levels/howHard';
import { HowHardWindow } from '../levels/HowHardWindow';
import { OPEN_LEVELS_SETTING, useOpenLevels } from '../levels/openLevels';
import { SelectBackground } from '../select/background/SelectBackground';
import { HikerSelect } from '../select/HikerSelect';
import { SelectStage } from '../select/SelectStage';
import { Stage } from '../stage/Stage';
import { EMPTY_BUILDS } from '../select/teamBuilder';
import { playerName } from '../together/togetherWords';
import { hikersOf, playersOf, type OnlineHike } from './onlineHike';
import { pickingHowHard, waitingForName, type OnlineSelect } from './onlineSelect';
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
  if (state.role === 'host' && shared.stage === 'level' && pass) {
    return (
      <Stage backdrop={<SelectBackground />}>
        <HostLevel
          pass={pass}
          onBack={() => session.select({ op: 'stage', stage: 'hikers' })}
          onPick={(slot, level, timer) => {
            session.select({ op: 'stage', stage: 'going' });
            onHike({
              hikers: hikersOf(shared),
              level: {
                ...level,
                online: {
                  slot,
                  players: playersOf(state, shared, pass.id),
                  ...(timer ? { timer } : {}),
                },
              },
            });
          }}
        />
      </Stage>
    );
  }
  return (
    <Stage backdrop={<SelectBackground />}>
      <div className={styles.waiting} role="status" data-online-waiting="">
        {shared.stage === 'level' ? pickingHowHard(hostName) : waitingForName(hostName)}
      </div>
    </Stage>
  );
}

/** The host's How Hard? for the next free slot; with none free, the slots first. */
function HostLevel({
  pass,
  onPick,
  onBack,
}: {
  pass: TrailPass;
  /** `timer`: TURN TIMER's seconds, 0 for OFF. */
  onPick(slot: SlotIndex, level: LevelPick, timer: number): void;
  onBack(): void;
}) {
  const openAll = useOpenLevels();
  const views = slotViews(pass, (slot) => passStore.peekSlot(pass.id, slot));
  const free = views.find((v) => v.kind === 'empty')?.slot ?? null;
  const [picked, setPicked] = useState<SlotIndex | null>(null);
  const [timer, setTimer] = useState<number>(BALANCE.online.timers[0]);
  const [now] = useState(() => new Date());
  const [metas, setMetas] = useState<ReadonlyMap<string, MapMeta>>(new Map());
  const slot = picked ?? free;
  const asks = slot === null;
  useEffect(() => {
    if (!asks) return;
    let live = true;
    void loadAllMetas(MAP_STILLS).then(
      (all) => live && setMetas(new Map(all.map((m) => [m.biome, m]))),
    );
    return () => {
      live = false;
    };
  }, [asks]);
  if (slot === null) {
    return (
      <SlotsWindow
        pass={pass}
        views={views}
        mode="new"
        newMode="online"
        metas={metas}
        now={now}
        onBack={onBack}
        onClose={onBack}
        onContinue={() => undefined}
        onStart={setPicked}
        onDelete={(at) => {
          const open = gameStore.where();
          if (open?.passId === pass.id && open.slot === at) gameStore.close();
          passStore.clearSlot(pass.id, at);
        }}
      />
    );
  }
  return (
    <HowHardWindow
      slot={slot}
      mode="ONLINE"
      record={pass.record}
      tracker={trackerOf(pass.record)}
      openAll={openAll}
      dev={
        debugEnabled()
          ? { on: openAll, toggle: () => OPEN_LEVELS_SETTING.set(openAll ? 'off' : 'on') }
          : undefined
      }
      timer={{ sec: timer, onPick: setTimer }}
      onStart={(difficulty, length) => {
        passStore.setLastLevel(pass.id, difficulty, length);
        onPick(slot, { difficulty, length }, timer);
      }}
      onBack={picked !== null ? () => setPicked(null) : onBack}
      onClose={onBack}
    />
  );
}
