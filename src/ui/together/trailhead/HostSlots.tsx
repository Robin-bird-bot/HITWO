/**
 * Pick a Trail Slot for the host's online hike, when no slot is free
 * (87-online-co-op.md, section 2.3): from the settings board's kicker, or
 * when the hike's about to start with none picked.
 */
import { useEffect, useState } from 'react';
import type { SlotIndex, TrailPass } from '../../../store/passes';
import { gameStore, passStore } from '../../app/gameStore';
import { slotViews } from '../../menu/menuFlow';
import { loadAllMetas, MAP_STILLS } from '../../menu/menuMaps';
import type { MapMeta } from '../../menu/menuPlan';
import { SlotsWindow } from '../../menu/SlotsWindow';

export function HostSlots({
  pass,
  onPick,
  onBack,
}: {
  pass: TrailPass;
  onPick(slot: SlotIndex): void;
  onBack(): void;
}) {
  const [now] = useState(() => new Date());
  const [metas, setMetas] = useState<ReadonlyMap<string, MapMeta>>(new Map());
  useEffect(() => {
    let live = true;
    void loadAllMetas(MAP_STILLS).then(
      (all) => live && setMetas(new Map(all.map((m) => [m.biome, m]))),
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <SlotsWindow
      pass={pass}
      views={slotViews(pass, (slot) => passStore.peekSlot(pass.id, slot))}
      mode="new"
      newMode="online"
      metas={metas}
      now={now}
      onBack={onBack}
      onClose={onBack}
      onContinue={() => undefined}
      onStart={onPick}
      onDelete={(at) => {
        const open = gameStore.where();
        if (open?.passId === pass.id && open.slot === at) gameStore.close();
        passStore.clearSlot(pass.id, at);
      }}
    />
  );
}
