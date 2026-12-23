/**
 * The Details panel's relay check (65-play-together-fix.md, section 5): does
 * the relay answer this device? It asks for a way through the relay only,
 * with nobody on the other end, so one device can check the setup alone.
 */
import { BALANCE } from '../config/balance';

/** What this uses of an `RTCPeerConnection` (a fake one in tests). */
export interface CheckConnection {
  onicecandidate: ((e: RTCPeerConnectionIceEvent) => void) | null;
  createDataChannel(label: string): unknown;
  createOffer(): Promise<RTCSessionDescriptionInit>;
  setLocalDescription(offer: RTCSessionDescriptionInit): Promise<void>;
  close(): void;
}

const real = (config: RTCConfiguration): CheckConnection =>
  new RTCPeerConnection(config) as CheckConnection;

/** True once the relay gives this device a way through; false after `relayCheckSec` or an error. */
export function checkRelay(
  servers: readonly RTCIceServer[],
  make: (config: RTCConfiguration) => CheckConnection = real,
): Promise<boolean> {
  return new Promise((resolve) => {
    let pc: CheckConnection | null = null;
    const end = (works: boolean) => {
      clearTimeout(timer);
      if (pc) pc.onicecandidate = null;
      pc?.close();
      pc = null;
      resolve(works);
    };
    const timer = setTimeout(() => end(false), BALANCE.together.relayCheckSec * 1000);
    try {
      const link = make({ iceServers: [...servers], iceTransportPolicy: 'relay' });
      pc = link;
      link.onicecandidate = (e) => {
        if (e.candidate && isRelay(e.candidate)) end(true);
      };
      link.createDataChannel('check');
      link
        .createOffer()
        .then((offer) => (pc === link ? link.setLocalDescription(offer) : undefined))
        .catch(() => {
          if (pc === link) end(false);
        });
    } catch {
      end(false);
    }
  });
}

/** `type`, or the candidate line's own `typ relay` where a browser leaves `type` out. */
const isRelay = (c: RTCIceCandidate): boolean =>
  c.type === 'relay' || / typ relay\b/.test(c.candidate);
