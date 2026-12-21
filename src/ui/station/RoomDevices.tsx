/**
 * The station's radio and record player (36-phase-12b.md, section 6, and
 * 43-phase-12f.md, section 3; the radio's art is
 * `public/assets/ui/station-radio.svg`, drawn here so its dial can glow).
 * Both are on when the party arrives; a click turns each off and on,
 * remembered on the device.
 *
 * - The radio sits on the mantel and plays `station.radio` quietly on the
 *   ambience bus; when on, its dial glows and little waves rise.
 * - The record player stands right of the shopkeeper, under Rest & Go,
 *   and plays the station's music; turned off, the music fades over [1 s];
 *   turned on, it starts [0.9 s] later.
 *
 * Neither starts until the check-in's spotlight is done (`arrived`), so the
 * sign and the clock wipe have the room to themselves.
 */
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { loop, sfx } from '../../audio/engine';
import { music } from '../../audio/musicPlayer';
import { musicHold } from '../app/musicHoldApp';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { BALANCE } from '../../config/balance';
import { useDeviceSetting } from '../app/deviceSetting';
import {
  ROOM_DEVICE_SETTING,
  setRoomDevice,
  recordLabel,
  stationPiece,
  type RoomDevice,
} from './stationDevices';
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
      <svg width="104" height="74" viewBox="0 0 104 74" overflow="visible" aria-hidden="true">
        {/* The shadow under its feet where the drop-shadow is off (75, section 4). */}
        <ellipse className={styles.shadow} cx="52" cy="71" rx="52" ry="5" fill="rgba(0,0,0,0.35)" />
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
        <i style={{ width: 24, height: 24, left: 4, top: 2 }} />
        <i style={{ width: 34, height: 34, left: 8, top: -6 }} />
      </span>
    </DeviceButton>
  );
}

/**
 * The record player on its little table, right of the shopkeeper (43-phase-
 * 12f.md, section 3; the art is the prototype's): a red case, a black record
 * with a gold label, a tone arm and a brass horn, with the track underneath.
 * It does what the jukebox did: a click turns the station's music off and
 * on. When on, the record turns, the arm is down and notes float up.
 */
export function RecordPlayer({ arrived }: { arrived: boolean }) {
  const on = useOn('recordPlayer');
  // The music starts [0.9 s] after it's turned on.
  const [playing, setPlaying] = useState(on);
  const starting = useRef(0);
  useEffect(() => () => window.clearTimeout(starting.current), []);
  // The station's music, or silence fading over [1 s] (also while checking in).
  useMusic(
    arrived && playing ? { place: 'station' } : { place: 'none', stopSec: S.recordPlayerFadeSec },
    MUSIC_LAYER.hike,
  );
  const toggle = () => {
    window.clearTimeout(starting.current);
    // After a sudden ending the music waits: the record player brings it back, and stays on (75, section 6).
    if (musicHold.held) {
      musicHold.release();
      if (on) return;
    }
    setRoomDevice('recordPlayer', !on, sfx);
    if (on) setPlaying(false);
    else starting.current = window.setTimeout(() => setPlaying(true), S.recordPlayerStartMs);
  };
  // The label names the song only when its file is there (44-phase-12g.md, section 12).
  const piece = stationPiece((p) => music.has(p));
  const canPlay = useSyncExternalStore(
    (l) => music.subscribe(l),
    () => music.canPlay(piece),
  );
  useEffect(() => {
    music.check(piece);
  }, [piece]);
  const track = recordLabel(piece, canPlay);
  const noRecord = canPlay === false;
  return (
    <DeviceButton
      device="recordPlayer"
      label="RECORD PLAYER"
      on={on && !noRecord}
      className={styles.recordPlayer}
      onToggle={toggle}
    >
      <svg width="184" height="152" viewBox="0 0 184 152" overflow="visible" aria-hidden="true">
        <ellipse
          className={styles.shadow}
          cx="93"
          cy="149"
          rx="75"
          ry="5"
          fill="rgba(0,0,0,0.35)"
        />
        <rect x="18" y="104" width="150" height="12" rx="3" fill="#B88352" />
        <rect x="30" y="116" width="10" height="36" fill="#8A5A34" />
        <rect x="146" y="116" width="10" height="36" fill="#8A5A34" />
        <rect x="24" y="58" width="138" height="46" rx="8" fill="#9A3B2E" />
        <rect x="24" y="58" width="138" height="12" rx="6" fill="#B5483A" />
        <g transform="translate(82 64) scale(1 0.174)">
          <g className={styles.record}>
            <circle r="46" fill="#1A1210" />
            <circle r="34" fill="none" stroke="#3A2A24" strokeWidth="2" />
            <circle r="24" fill="none" stroke="#3A2A24" strokeWidth="2" />
            <path d="M-40 -18A44 44 0 0 1 -18 -40" stroke="#6E5A50" strokeWidth="4" fill="none" />
            <circle r="13" fill="#E2B35A" />
          </g>
        </g>
        <path
          className={styles.arm}
          d="M140 52L110 64"
          stroke="#E8E2D2"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M122 60C138 26 150 10 176 2L182 40C162 40 148 52 136 66Z"
          fill="#E2B35A"
          stroke="#8A5A34"
          strokeWidth="2"
        />
        <text x="40" y="94" className={styles.track}>
          ♪ {track}
        </text>
      </svg>
      <span className={styles.notes} aria-hidden="true">
        <b style={{ left: 0, '--nx': '-16px' } as CSSProperties}>♪</b>
        <b style={{ left: 22, '--nx': '14px' } as CSSProperties}>♫</b>
        <b style={{ left: 40, '--nx': '22px' } as CSSProperties}>♪</b>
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
