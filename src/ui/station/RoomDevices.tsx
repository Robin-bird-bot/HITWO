/**
 * The station's radio and jukebox (36-phase-12b.md, section 6; the art is
 * `public/assets/ui/station-radio.svg` and `station-jukebox.svg`, drawn
 * here so their dial and tubes can glow). Both are on when the party
 * arrives; a click turns each off and on, remembered on the device.
 *
 * - The radio sits on the mantel and plays `station.radio` quietly on the
 *   ambience bus; when on, its dial glows and little waves rise.
 * - The jukebox stands at the counter's right end, under Rest & Go (the
 *   prototype put it under the bubble, but the bubble grows over it when
 *   the trail's chips show), and plays the station's music; turned off, the
 *   music fades over [1 s]; turned on, it starts [0.9 s] later. When on,
 *   its tubes glow and notes float up.
 *
 * Neither starts until the check-in's spotlight is done (`arrived`), so the
 * sign and the clock wipe have the room to themselves.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { loop, sfx } from '../../audio/engine';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { BALANCE } from '../../config/balance';
import { useDeviceSetting } from '../app/deviceSetting';
import { ROOM_DEVICE_SETTING, setRoomDevice, type RoomDevice } from './stationDevices';
import styles from './RoomDevices.module.css';

const S = BALANCE.ui.overhaul.station;

const useOn = (device: RoomDevice) => useDeviceSetting(ROOM_DEVICE_SETTING[device]) === 'on';

export function Radio({ arrived }: { arrived: boolean }) {
  const on = useOn('radio');
  useEffect(() => {
    if (!on || !arrived) return;
    const radio = loop('station.radio', { fadeIn: S.radioFadeSec, volume: S.radioVolume });
    return () => radio.fadeOut(S.radioFadeSec);
  }, [on, arrived]);
  return (
    <DeviceButton
      device="radio"
      label="RADIO"
      on={on}
      className={styles.radio}
      onToggle={() => setRoomDevice('radio', !on, sfx)}
    >
      <svg width="104" height="74" viewBox="0 0 104 74" aria-hidden="true">
        <path d="M6 70V30Q6 4 52 4t46 26v40z" fill="#8c5a30" stroke="#2e1909" strokeWidth="3" />
        <path d="M14 66V32q0-20 38-20t38 20v34z" fill="#6b3f1f" />
        <path d="M20 62V36q0-15 32-15t32 15v26z" fill="#e8d6ae" stroke="#2e1909" strokeWidth="2" />
        {[26, 34, 42, 50, 58, 66, 74, 82].map((x) => (
          <path
            key={x}
            d={`M${x} ${x < 30 || x > 78 ? 40 : 26}V60`}
            stroke="#b49a6c"
            strokeWidth="2"
          />
        ))}
        <rect
          className={styles.dial}
          x="30"
          y="44"
          width="44"
          height="10"
          rx="5"
          fill={on ? '#ffcf6a' : '#3b2a1a'}
          stroke="#2e1909"
          strokeWidth="2"
        />
        <circle cx="18" cy="60" r="5" fill="#c99a3a" stroke="#2e1909" strokeWidth="2" />
        <circle cx="86" cy="60" r="5" fill="#c99a3a" stroke="#2e1909" strokeWidth="2" />
      </svg>
      <span className={styles.waves} aria-hidden="true">
        <i style={{ width: 14, height: 14, left: 0, top: 10 }} />
        <i style={{ width: 24, height: 24, left: 4, top: 2, animationDelay: '0.45s' }} />
        <i style={{ width: 34, height: 34, left: 8, top: -6, animationDelay: '0.9s' }} />
      </span>
    </DeviceButton>
  );
}

/** The tubes, in the party colors. */
const TUBES = [
  { color: '#E2683C', x: 15, tall: false },
  { color: '#E9B44C', x: 27, tall: true },
  { color: '#9466C4', x: 63, tall: true },
  { color: '#4A8FD4', x: 75, tall: false },
];

export function Jukebox({ arrived }: { arrived: boolean }) {
  const on = useOn('jukebox');
  // The music starts [0.9 s] after it's turned on.
  const [playing, setPlaying] = useState(on);
  const starting = useRef(0);
  useEffect(() => () => window.clearTimeout(starting.current), []);
  // The station's music, or silence fading over [1 s] (also while checking in).
  useMusic(
    arrived && playing ? { place: 'station' } : { place: 'none', stopSec: S.jukeboxFadeSec },
    MUSIC_LAYER.hike,
  );
  const toggle = () => {
    window.clearTimeout(starting.current);
    setRoomDevice('jukebox', !on, sfx);
    if (on) setPlaying(false);
    else starting.current = window.setTimeout(() => setPlaying(true), S.jukeboxStartMs);
  };
  return (
    <DeviceButton
      device="jukebox"
      label="JUKEBOX"
      on={on}
      className={styles.jukebox}
      onToggle={toggle}
    >
      <svg width="96" height="140" viewBox="0 0 96 140" aria-hidden="true">
        <path d="M6 136V52Q6 4 48 4t42 48v84z" fill="#7a2f22" stroke="#2e1909" strokeWidth="3" />
        <path d="M14 132V54q0-40 34-40t34 40v78z" fill="#3a1d14" />
        {TUBES.map((t, k) => (
          <rect
            key={t.color}
            className={styles.tube}
            style={{ animationDelay: `${k * 0.25}s` }}
            x={t.x}
            y={t.tall ? 40 : 46}
            width="6"
            height={t.tall ? 86 : 80}
            rx="3"
            fill={t.color}
          />
        ))}
        <path d="M30 60q0-26 18-26t18 26v8H30z" fill="#e8d6ae" stroke="#2e1909" strokeWidth="2" />
        <circle cx="48" cy="58" r="9" fill="#1b1b1b" />
        <circle cx="48" cy="58" r="2.5" fill="#E9B44C" />
        <rect
          x="30"
          y="74"
          width="36"
          height="22"
          rx="3"
          fill="#c9c3b5"
          stroke="#2e1909"
          strokeWidth="2"
        />
        {[0, 1, 2, 3].map((k) => (
          <rect key={k} x="34" y={78 + k * 4.5} width="28" height="2" fill="#7d776a" />
        ))}
        <rect
          x="30"
          y="102"
          width="36"
          height="26"
          rx="3"
          fill="#2a1610"
          stroke="#2e1909"
          strokeWidth="2"
        />
        {[0, 1, 2, 3, 4].map((k) => (
          <path key={k} d={`M33 ${106 + k * 4.5}h30`} stroke="#5a3a2a" strokeWidth="2" />
        ))}
      </svg>
      <span className={styles.notes} aria-hidden="true">
        <b style={{ left: 0, '--nx': '-16px' } as CSSProperties}>♪</b>
        <b style={{ left: 22, '--nx': '14px', animationDelay: '0.8s' } as CSSProperties}>♫</b>
        <b style={{ left: 40, '--nx': '22px', animationDelay: '1.6s' } as CSSProperties}>♪</b>
      </span>
    </DeviceButton>
  );
}

/** A thing in the room to click: a hint on hover, focus or a long-press (which doesn't toggle it). */
function DeviceButton({
  device,
  label,
  on,
  className,
  onToggle,
  children,
}: {
  device: RoomDevice;
  label: string;
  on: boolean;
  className?: string;
  onToggle(): void;
  children: ReactNode;
}) {
  const [hint, setHint] = useState(false);
  const holding = useRef<{ timer: number; shown: boolean } | null>(null);
  const holdEnd = () => {
    if (holding.current) window.clearTimeout(holding.current.timer);
  };
  return (
    <button
      type="button"
      className={`${styles.device} ${className}`}
      data-device={device}
      data-on={on || undefined}
      data-hint={hint || undefined}
      data-sound="none"
      aria-label={label.charAt(0) + label.slice(1).toLowerCase()}
      aria-pressed={on}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse') return;
        const h = { timer: 0, shown: false };
        h.timer = window.setTimeout(() => {
          h.shown = true;
          setHint(true);
        }, BALANCE.ui.longPressMs);
        holding.current = h;
      }}
      onPointerUp={holdEnd}
      onPointerCancel={holdEnd}
      onPointerLeave={() => {
        holdEnd();
        setHint(false);
      }}
      onClick={() => {
        // A long-press showed the hint: that press doesn't toggle it.
        if (holding.current?.shown) {
          holding.current = null;
          return;
        }
        onToggle();
      }}
    >
      {children}
      <span className={styles.hint} aria-hidden="true">
        {label}
      </span>
    </button>
  );
}
