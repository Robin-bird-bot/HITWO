/**
 * Packing with everyone in the room, each on their own device
 * (87-online-co-op.md, section 3.2): the packing screen on the room's
 * packing (net/packRoom.ts), with what's said of the other players over it.
 */
import { useEffect, useMemo, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { playerColor } from '../../content/playerColors';
import type { Packed } from '../../packing/logic';
import { AskButton, AskCard } from '../online/hike/AskCard';
import { OverLayer } from '../online/hike/OverLayer';
import { onlineStore, useAway, useMySeat, usePackers } from '../online/onlineStore';
import { DROP } from '../online/onlineWords';
import { formatRoomCode } from '../../net/roomCode';
import { ColorSwatch } from '../cosmetics/playerColorLook';
import { useIsPhone } from '../app/device';
import { PackingTable } from './PackingScreen';
import type { MachineView, Skin } from './machine';
import type { PackingState } from '../../packing/logic';
import { OnlineDirector } from './onlineDirector';
import { gotItFirst, scanWaits, stripChips, stripLine, type Together } from './together';
import styles from './PackingScreen.module.css';

export function PackingOnline({
  onBack,
  onTitle,
  onDone,
}: {
  /** The host: everyone back to Hiker Select. A joiner: out of the room. */
  onBack(): void;
  onTitle(): void;
  /** The host's: the hike starts with these. */
  onDone(packed: Packed[]): void;
}) {
  const me = useMySeat();
  const players = usePackers();
  const together = useMemo<Together>(() => ({ me, players }), [me, players]);
  const [room] = useState(() => onlineStore.packing()!);
  return (
    <PackingTable
      make={() => new OnlineDirector(room, me)}
      together={together}
      onBack={onBack}
      onTitle={onTitle}
      onDone={(packed) => {
        // The others' hike comes from the host's device.
        if (me === 0) onDone(packed);
      }}
      over={(state, view) => <Over state={state} view={view} together={together} />}
      strip={(state, view, skin) =>
        scanWaits(state) && !view.busy ? (
          <ScanStrip state={state} together={together} skin={skin} />
        ) : null
      }
    />
  );
}

/** Who has pressed SCAN: a chip each, dim once they have, and who it waits for. */
function ScanStrip({
  state,
  together,
  skin,
}: {
  state: PackingState;
  together: Together;
  skin: Skin;
}) {
  const phone = useIsPhone();
  return (
    <div
      className={styles.scanStrip}
      role="status"
      data-scan-strip=""
      data-phone={phone || undefined}
    >
      <div className={styles.scanChips}>
        {stripChips(state, together).map((c) => (
          <span
            key={c.name}
            className={styles.scanChip}
            style={{ '--c': playerColor(c.colorId).shade } as React.CSSProperties}
            data-pressed={c.pressed || undefined}
          >
            <ColorSwatch colorId={c.colorId} size={14} />
            {c.name.toUpperCase()}
          </span>
        ))}
      </div>
      {stripLine(state, together, skin.reelWord)}
    </div>
  );
}

/** Over the machine: who got there first, and who has lost their connection. */
function Over({
  state,
  view,
  together,
}: {
  state: PackingState;
  view: MachineView;
  together: Together;
}) {
  const phone = useIsPhone();
  const away = useAway();
  const [seen, setSeen] = useState(0);
  const { first } = view;
  useEffect(() => {
    if (!first) return;
    const t = window.setTimeout(() => setSeen(first.id), BALANCE.online.packing.firstSec * 1000);
    return () => clearTimeout(t);
  }, [first]);
  // Someone the host already packs for isn't news anymore.
  const lost =
    state.step === 'done' ? [] : away.filter((p) => state.online?.playerOf.includes(p) ?? false);
  return (
    <>
      {first && first.id > seen && (
        <p
          key={first.id}
          className={styles.first}
          data-phone={phone || undefined}
          style={{ '--c': colorOf(together, first.player) } as React.CSSProperties}
          role="status"
        >
          {gotItFirst(nameOf(together, first.player))}
        </p>
      )}
      {lost.length > 0 && <Lost players={lost} together={together} phone={phone} />}
    </>
  );
}

const nameOf = (t: Together, p: number) => t.players[p]?.name ?? '';
const colorOf = (t: Together, p: number) => {
  const player = t.players[p];
  return player ? playerColor(player.colorId).shade : '#E9B44C';
};

/**
 * Whoever lost their connection: a card each until it's put away with WAIT,
 * then a small one by the machine, clear of the screens, that opens it again.
 */
function Lost({
  players,
  together,
  phone,
}: {
  players: readonly number[];
  together: Together;
  phone: boolean;
}) {
  const [waiting, setWaiting] = useState<readonly number[]>([]);
  const code = onlineStore.get()?.get().code;
  const asked = players.filter((p) => !waiting.includes(p));
  const put = players.filter((p) => waiting.includes(p));
  return (
    <>
      <OverLayer phone={false} game={false}>
        <div className={styles.lost} data-phone={phone || undefined}>
          {asked.map((p) => (
            <AskCard
              key={p}
              color={colorOf(together, p)}
              label="Lost connection"
              title={DROP.lost(nameOf(together, p))}
              lines={code ? [DROP.room(formatRoomCode(code))] : []}
            >
              <AskButton plain sound="cancel" onClick={() => setWaiting((w) => [...w, p])}>
                {DROP.wait}
              </AskButton>
              {together.me === 0 && (
                <AskButton onClick={() => onlineStore.packing()?.act({ do: 'hand', player: p })}>
                  {DROP.play(nameOf(together, p))}
                </AskButton>
              )}
            </AskCard>
          ))}
        </div>
      </OverLayer>
      {put.length > 0 && (
        <div className={styles.lostChips} data-phone={phone || undefined}>
          {put.map((p) => (
            <button
              key={p}
              type="button"
              className={styles.lostChip}
              style={{ '--c': colorOf(together, p) } as React.CSSProperties}
              onClick={() => setWaiting((w) => w.filter((x) => x !== p))}
            >
              {DROP.lost(nameOf(together, p))}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
