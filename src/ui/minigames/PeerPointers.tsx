/**
 * The other players' pointers over a game everyone's in
 * (88-minigames-online.md, section 6): a small arrow in their color with
 * their name, or a ring where their finger is. This device's goes to them a
 * few times a second.
 */
import { useEffect, useState, type RefObject } from 'react';
import { BALANCE } from '../../config/balance';
import { SCENE } from '../../minigames/screen';
import { addPlace, emptySmooth, placeAt, type Smooth } from '../../net/smooth';
import { useOnlinePlay, type OnlinePlayer } from './onlinePlay';
import { parsePointer, type PointerAt } from './peerPointer';
import { toScene } from './sceneCoords';
import styles from './PeerPointers.module.css';

const N = BALANCE.online.minigames;

export function PeerPointers({ scene }: { scene: RefObject<HTMLDivElement | null> }) {
  const play = useOnlinePlay();
  const on = !!play?.pointers;
  const send = on ? play.send : undefined;
  const hear = on ? play.hear : undefined;
  const [seen, setSeen] = useState<Readonly<Record<number, PointerAt>>>({});

  // This player's.
  useEffect(() => {
    if (!send) return;
    let at: Omit<PointerAt, 'seq'> | null = null;
    let told = '';
    // real time: from the time, so a device that comes back carries on after its last.
    let seq = Date.now();
    const move = (e: PointerEvent) => {
      const p = toScene(scene.current, e.clientX, e.clientY);
      const inside = p.x >= 0 && p.y >= 0 && p.x <= SCENE.width && p.y <= SCENE.height;
      const touch = e.pointerType !== 'mouse';
      at =
        inside && !(touch && e.type !== 'pointermove' && e.type !== 'pointerdown')
          ? { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, touch }
          : null;
    };
    const kinds = ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'] as const;
    for (const k of kinds) window.addEventListener(k, move, { capture: true, passive: true });
    const tell = () => {
      const key = JSON.stringify(at);
      if (key === told) return;
      told = key;
      send('pos', at ? { ...at, seq: ++seq } : { off: true, seq: ++seq });
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / N.cursorPerSec);
    return () => {
      window.clearInterval(t);
      for (const k of kinds) window.removeEventListener(k, move, { capture: true });
    };
  }, [send, scene]);

  // The others', smoothed.
  useEffect(() => {
    if (!hear) return;
    const heard = new Map<number, { smooth: Smooth; last: PointerAt }>();
    const off = hear((kind, data, seat, at) => {
      if (kind !== 'pos') return;
      const p = parsePointer(data);
      if (!p) return;
      if ('off' in p) {
        heard.delete(seat);
        return;
      }
      const was = heard.get(seat);
      const smooth = addPlace(was?.smooth ?? emptySmooth(), { ...p, moving: true }, at);
      heard.set(seat, { smooth, last: p });
    });
    let shown = '';
    // real time: other people's pointers.
    let frame = requestAnimationFrame(function loop() {
      const next: Record<number, PointerAt> = {};
      for (const [seat, h] of heard) {
        const p = placeAt(h.smooth, Date.now());
        if (p) next[seat] = { ...h.last, x: p.x, y: p.y };
      }
      const key = JSON.stringify(next);
      if (key !== shown) {
        shown = key;
        setSeen(next);
      }
      // real time: as above.
      frame = requestAnimationFrame(loop);
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [hear]);

  if (!play || !on) return null;
  return play.players.map((p) => {
    const at = p.seat === play.me || play.gone.includes(p.seat) ? undefined : seen[p.seat];
    return at ? <PointerMark key={p.seat} at={at} player={p} /> : null;
  });
}

export function PointerMark({ at, player }: { at: PointerAt; player: OnlinePlayer }) {
  const { name, color, light } = player;
  return (
    <span className={styles.at} style={{ left: at.x, top: at.y }} aria-hidden="true">
      {at.touch ? (
        <span className={styles.finger} style={{ borderColor: color }} />
      ) : (
        <svg className={styles.arrow} viewBox="0 0 9 12">
          <path d="M1 1v9l2.4-2 1.6 3.2 1.6-.8L5 7.3h3z" fill={color} stroke="#1d2820" />
        </svg>
      )}
      <span className={styles.name} data-light={light || undefined} style={{ background: color }}>
        {name.toUpperCase()}
      </span>
    </span>
  );
}
